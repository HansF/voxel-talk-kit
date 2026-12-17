// talk: de server van de voxel-presentatie. Eén uitvoerbaar bestand, geen Python of Node nodig.
//
//	talk                 start de presentatie op http://127.0.0.1:4790 (gsm via dezelfde wifi)
//	talk --open          en open de browser (Chrome/Edge met geluid-zonder-klik, anders de standaardbrowser)
//	talk --tunnel        gsm via een wegwerp-tunnel van Cloudflare (vereist cloudflared)
//	talk check           controleer talk/content.js en talk/SCRIPT.md (voor agents)
//
// Bestanden uit talk/ gaan voor op die uit app/: zo overschrijft jouw presentatie de motor zonder hem te wijzigen.
// Alles is alleen bereikbaar vanaf deze laptop; via het netwerk enkel /remote met het geheime token uit de QR-code.
package main

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"
)

var (
	port     = 4790
	token    string
	tunnel   bool
	publicURL string
	pubMu    sync.Mutex
	kitRoot  string
	lastPoll int64
	lastPollMu sync.Mutex
)

func main() {
	args := os.Args[1:]
	kitRoot = findRoot()
	if len(args) > 0 && args[0] == "check" {
		os.Exit(runCheck(kitRoot))
	}
	open := false
	for i := 0; i < len(args); i++ {
		switch args[i] {
		case "--open":
			open = true
		case "--tunnel":
			tunnel = true
		case "--port":
			if i+1 < len(args) {
				if p, err := strconv.Atoi(args[i+1]); err == nil {
					port = p
				}
				i++
			}
		case "-h", "--help", "help":
			fmt.Println("talk [--open] [--tunnel] [--port N]   |   talk check")
			return
		}
	}
	if v := os.Getenv("PORT"); v != "" {
		if p, err := strconv.Atoi(v); err == nil {
			port = p
		}
	}
	token = os.Getenv("REMOTE_TOKEN")
	if token == "" {
		b := make([]byte, 9)
		rand.Read(b)
		token = base64.RawURLEncoding.EncodeToString(b)
	}
	mimeFix()

	mux := http.NewServeMux()
	mux.HandleFunc("/", handle)
	host := "0.0.0.0"
	if tunnel {
		host = "127.0.0.1" // met tunnel luistert niets op het netwerk (en de Windows-firewall vraagt niets)
	}
	ln, err := net.Listen("tcp", fmt.Sprintf("%s:%d", host, port))
	if err != nil {
		fmt.Printf("Poort %d is al in gebruik: draait de presentatie al in een ander venster?\n", port)
		fmt.Printf("Open dan gewoon http://127.0.0.1:%d/  (of sluit dat venster eerst, of start met --port 4791).\n", port)
		os.Exit(1)
	}
	fmt.Printf("Presentatie:       http://127.0.0.1:%d/\n", port)
	var tun *exec.Cmd
	if tunnel {
		tun = startTunnel()
	} else {
		fmt.Printf("Afstandsbediening: %s\n", remoteURL())
	}
	fmt.Println("Druk R in de presentatie voor de QR-code. Stoppen: Ctrl+C of dit venster sluiten.")
	if open {
		go func() { time.Sleep(600 * time.Millisecond); openBrowser(fmt.Sprintf("http://127.0.0.1:%d/", port)) }()
	}
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt)
	go func() {
		<-sig
		if tun != nil && tun.Process != nil {
			tun.Process.Kill()
		}
		os.Exit(0)
	}()
	srv := &http.Server{Handler: mux}
	srv.Serve(ln)
}

// ---------------------------------------------------------------- map van de kit vinden
func findRoot() string {
	var starts []string
	if exe, err := os.Executable(); err == nil {
		starts = append(starts, filepath.Dir(exe))
	}
	if wd, err := os.Getwd(); err == nil {
		starts = append(starts, wd)
	}
	for _, s := range starts {
		d := s
		for i := 0; i < 5; i++ {
			if st, err := os.Stat(filepath.Join(d, "app", "index.html")); err == nil && !st.IsDir() {
				return d
			}
			d = filepath.Dir(d)
		}
	}
	fmt.Println("Kan de map app/ niet vinden. Start talk vanuit de map van de kit (of via start.bat / start.sh).")
	os.Exit(1)
	return ""
}

func mimeFix() {
	for ext, t := range map[string]string{".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".html": "text/html",
		".svg": "image/svg+xml", ".json": "application/json", ".md": "text/markdown", ".mp4": "video/mp4", ".webm": "video/webm",
		".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
		".woff2": "font/woff2", ".ttf": "font/ttf", ".gz": "application/gzip", ".stl": "application/octet-stream"} {
		mime.AddExtensionType(ext, t) // vast: Windows haalt ze anders uit het register, en dat is soms fout
	}
}

// ---------------------------------------------------------------- netwerk
func lanIP() string {
	c, err := net.Dial("udp", "10.255.255.255:1") // stuurt niets
	if err != nil {
		return "127.0.0.1"
	}
	defer c.Close()
	return c.LocalAddr().(*net.UDPAddr).IP.String()
}

func remoteURL() string {
	pubMu.Lock()
	p := publicURL
	pubMu.Unlock()
	if p == "" {
		p = fmt.Sprintf("http://%s:%d", lanIP(), port)
	}
	return p + "/remote?t=" + token
}

func startTunnel() *exec.Cmd {
	exe, err := exec.LookPath("cloudflared")
	if err != nil {
		fmt.Println("cloudflared niet gevonden. Installeer met:  winget install --id Cloudflare.cloudflared")
		fmt.Println("(of zonder tunnel: start.bat / start.sh, dan via dezelfde wifi)")
		return nil
	}
	cmd := exec.Command(exe, "tunnel", "--no-autoupdate", "--url", fmt.Sprintf("http://127.0.0.1:%d", port))
	stderr, _ := cmd.StderrPipe()
	if err := cmd.Start(); err != nil {
		fmt.Println("Tunnel starten mislukt:", err)
		return nil
	}
	re := regexp.MustCompile(`https://[a-z0-9-]+\.trycloudflare\.com`)
	go func() {
		buf := make([]byte, 4096)
		for {
			n, err := stderr.Read(buf)
			if m := re.Find(buf[:n]); m != nil {
				pubMu.Lock()
				if publicURL == "" {
					publicURL = string(m)
					fmt.Printf("Tunnel klaar. Afstandsbediening: %s\n", remoteURL())
				}
				pubMu.Unlock()
			}
			if err != nil {
				return
			}
		}
	}()
	return cmd
}

// ---------------------------------------------------------------- browser openen
func openBrowser(u string) {
	var exe string
	for _, n := range []string{"google-chrome-stable", "google-chrome", "chromium", "chromium-browser", "chrome", "msedge", "microsoft-edge"} {
		if p, err := exec.LookPath(n); err == nil {
			exe = p
			break
		}
	}
	if exe == "" && runtime.GOOS == "windows" {
		for _, v := range []string{"PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"} {
			root := os.Getenv(v)
			if root == "" {
				continue
			}
			for _, rel := range []string{`Google\Chrome\Application\chrome.exe`, `Microsoft\Edge\Application\msedge.exe`} {
				if st, err := os.Stat(filepath.Join(root, rel)); err == nil && !st.IsDir() {
					exe = filepath.Join(root, rel)
				}
			}
			if exe != "" {
				break
			}
		}
	}
	if exe == "" && runtime.GOOS == "darwin" {
		for _, p := range []string{"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"} {
			if _, err := os.Stat(p); err == nil {
				exe = p
				break
			}
		}
	}
	if exe != "" {
		home, _ := os.UserHomeDir()
		// eigen profiel: een al draaiende browser negeert anders de autoplay-vlag
		c := exec.Command(exe, "--user-data-dir="+filepath.Join(home, ".voxel-talk-profile"), "--autoplay-policy=no-user-gesture-required",
			"--no-first-run", "--no-default-browser-check", "--new-window", u)
		if c.Start() == nil {
			return
		}
	}
	var c *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		c = exec.Command("rundll32", "url.dll,FileProtocolHandler", u)
	case "darwin":
		c = exec.Command("open", u)
	default:
		c = exec.Command("xdg-open", u)
	}
	if c.Start() != nil {
		fmt.Println("Open zelf:", u)
	}
}

// ---------------------------------------------------------------- hub: commando's gsm -> zaal, toestand zaal -> gsm
type hub struct {
	mu    sync.Mutex
	subs  map[chan string]bool
	state string
}

var cmdHub = &hub{subs: map[chan string]bool{}}
var stateJSON = struct {
	sync.Mutex
	v string
}{v: "{}"}

func (h *hub) sub() chan string {
	c := make(chan string, 200)
	h.mu.Lock()
	h.subs[c] = true
	h.mu.Unlock()
	return c
}
func (h *hub) unsub(c chan string) { h.mu.Lock(); delete(h.subs, c); h.mu.Unlock() }
func (h *hub) pub(s string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for c := range h.subs {
		select {
		case c <- s:
		default:
		}
	}
}

// ---------------------------------------------------------------- http
func isLocal(r *http.Request) bool {
	// verkeer via de tunnel komt ook van 127.0.0.1 binnen, maar draagt Cloudflare-headers: dat is extern
	for _, h := range []string{"Cf-Connecting-Ip", "Cf-Ray", "X-Forwarded-For", "Cdn-Loop"} {
		if r.Header.Get(h) != "" {
			return false
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return false
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

func tokenOK(r *http.Request) bool {
	return subtle.ConstantTimeCompare([]byte(r.URL.Query().Get("t")), []byte(token)) == 1
}

func send(w http.ResponseWriter, code int, body, ctype string) {
	w.Header().Set("Content-Type", ctype)
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	io.WriteString(w, body)
}

func handle(w http.ResponseWriter, r *http.Request) {
	path := r.URL.Path
	local := isLocal(r)
	switch {
	case path == "/remote":
		if !(local || tokenOK(r)) {
			send(w, 403, "Scan de QR-code opnieuw.", "text/plain; charset=utf-8")
			return
		}
		serveFile(w, r, filepath.Join(kitRoot, "app", "remote.html"))
		return
	case path == "/api/remote/state":
		if !(local || tokenOK(r)) {
			send(w, 403, "", "text/plain")
			return
		}
		lastPollMu.Lock()
		stale := time.Now().Unix()-lastPoll > 5
		lastPoll = time.Now().Unix()
		lastPollMu.Unlock()
		if stale {
			cmdHub.pub(`{"cmd":"hello"}`)
		}
		stateJSON.Lock()
		s := stateJSON.v
		stateJSON.Unlock()
		send(w, 200, s, "application/json")
		return
	case path == "/api/remote/cmd" && r.Method == "POST":
		raw, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		if !(local || tokenOK(r)) {
			send(w, 403, "", "text/plain")
			return
		}
		var msg map[string]any
		if json.Unmarshal(raw, &msg) != nil {
			send(w, 400, "", "text/plain")
			return
		}
		cmd, _ := msg["cmd"].(string)
		ok := false
		for _, a := range []string{"next", "prev", "go", "play", "pause", "toggle", "seek", "seekBy", "close"} {
			ok = ok || a == cmd
		}
		if !ok {
			send(w, 400, "", "text/plain")
			return
		}
		clean := map[string]any{"cmd": cmd}
		for _, k := range []string{"slide", "t", "by"} {
			if v, isNum := msg[k].(float64); isNum {
				clean[k] = v
			}
		}
		b, _ := json.Marshal(clean)
		cmdHub.pub(string(b))
		w.WriteHeader(204)
		return
	}
	if !local {
		send(w, 403, "Alleen de afstandsbediening is bereikbaar via het netwerk.", "text/plain; charset=utf-8")
		return
	}
	switch {
	case path == "/api/deck/events":
		sse(w, r)
		return
	case path == "/api/deck/state" && r.Method == "POST":
		raw, _ := io.ReadAll(io.LimitReader(r.Body, 1<<20))
		if !json.Valid(raw) {
			send(w, 400, "", "text/plain")
			return
		}
		stateJSON.Lock()
		stateJSON.v = string(raw)
		stateJSON.Unlock()
		w.WriteHeader(204)
		return
	case path == "/api/remote/info":
		lastPollMu.Lock()
		phone := time.Now().Unix()-lastPoll < 5
		lastPollMu.Unlock()
		pubMu.Lock()
		ready := publicURL != "" || !tunnel
		pubMu.Unlock()
		b, _ := json.Marshal(map[string]any{"url": remoteURL(), "tunnel": tunnel, "ready": ready, "phone": phone})
		send(w, 200, string(b), "application/json")
		return
	}
	// bestanden: talk/ gaat voor op app/
	rel, err := url.PathUnescape(path)
	if err != nil || strings.Contains(rel, "..") || strings.Contains(rel, `\`) || strings.Contains(rel, ":") {
		send(w, 403, "", "text/plain")
		return
	}
	rel = strings.TrimPrefix(rel, "/")
	if rel == "" || strings.HasSuffix(rel, "/") {
		rel += "index.html"
	}
	for _, dir := range []string{"talk", "app"} {
		full := filepath.Join(kitRoot, dir, filepath.FromSlash(rel))
		if st, err := os.Stat(full); err == nil && !st.IsDir() {
			serveFile(w, r, full)
			return
		}
	}
	send(w, 404, "Niet gevonden", "text/plain; charset=utf-8")
}

func sse(w http.ResponseWriter, r *http.Request) {
	fl, ok := w.(http.Flusher)
	if !ok {
		send(w, 500, "", "text/plain")
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Connection", "keep-alive")
	w.WriteHeader(200)
	fl.Flush()
	c := cmdHub.sub()
	defer cmdHub.unsub(c)
	tick := time.NewTicker(15 * time.Second)
	defer tick.Stop()
	for {
		select {
		case m := <-c:
			fmt.Fprintf(w, "data: %s\n\n", m)
		case <-tick.C:
			io.WriteString(w, ": ping\n\n")
		case <-r.Context().Done():
			return
		}
		fl.Flush()
	}
}

// serveFile: http.ServeContent kent Range (voor de videoschuif) en If-Modified-Since.
func serveFile(w http.ResponseWriter, r *http.Request, full string) {
	f, err := os.Open(full)
	if err != nil {
		send(w, 404, "Niet gevonden", "text/plain; charset=utf-8")
		return
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || st.IsDir() {
		send(w, 404, "Niet gevonden", "text/plain; charset=utf-8")
		return
	}
	ct := mime.TypeByExtension(strings.ToLower(filepath.Ext(full)))
	if ct == "" {
		ct = "application/octet-stream"
	}
	if (strings.HasPrefix(ct, "text/") || strings.HasSuffix(ct, "javascript")) && !strings.Contains(ct, "charset") {
		ct += "; charset=utf-8"
	}
	w.Header().Set("Content-Type", ct)
	w.Header().Set("Cache-Control", "no-cache")
	http.ServeContent(w, r, "", st.ModTime(), f)
}

var _ = errors.New
