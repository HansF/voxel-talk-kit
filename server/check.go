package main

// `talk check`: leest talk/content.js met een ingebouwde JavaScript-motor (geen Node nodig) en controleert de presentatie.
// Exitcode 0 = goed (waarschuwingen mogen), 1 = fouten, 2 = het script van de gebruiker ontbreekt.

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"

	"github.com/dop251/goja"
)

const templateMarker = "<!-- TEMPLATE: vervang dit bestand door het script van de gebruiker -->"

func runCheck(root string) int {
	errs, warns := 0, 0
	bad := func(f string, a ...any) { errs++; fmt.Printf("FOUT      "+f+"\n", a...) }
	warn := func(f string, a ...any) { warns++; fmt.Printf("let op    "+f+"\n", a...) }
	info := func(f string, a ...any) { fmt.Printf("          "+f+"\n", a...) }

	// 1. het script van de gebruiker: zonder script bouwen we niet
	scriptPath := filepath.Join(root, "talk", "SCRIPT.md")
	script, err := os.ReadFile(scriptPath)
	noScript := err != nil || strings.Contains(string(script), "TEMPLATE:") || len(strings.Fields(string(script))) < 80
	if noScript {
		fmt.Println("GEEN SCRIPT  talk/SCRIPT.md ontbreekt, is nog de sjabloontekst of is te kort (<80 woorden).")
		fmt.Println("             Vraag de gebruiker om zijn script, tekst of uitgeschreven verhaal, en bewaar het in talk/SCRIPT.md,")
		fmt.Println("             vóór je slides bouwt. Zie AGENTS.md, stap 1.")
	}

	// 2. content.js laden
	src, err := os.ReadFile(filepath.Join(root, "talk", "content.js"))
	if err != nil {
		bad("talk/content.js kan niet gelezen worden: %v", err)
		return 1
	}
	code := regexp.MustCompile(`(?m)^export\s+`).ReplaceAllString(string(src), "")
	vm := goja.New()
	val, err := vm.RunString("(function(){\n" + code + "\n;return {TALK: typeof TALK==='undefined'?undefined:TALK, PLACES: PLACES, SLIDES: SLIDES, ALL_SLIDES: ALL_SLIDES, DOSSIER: typeof DOSSIER==='undefined'?[]:DOSSIER, COVER_NOTES: COVER_NOTES, COVER_VIDEO: typeof COVER_VIDEO==='undefined'?null:COVER_VIDEO};\n})()")
	if err != nil {
		bad("talk/content.js laadt niet: %v", err)
		return 1
	}
	o := val.ToObject(vm)
	exp := func(name string, into any) bool {
		if err := vm.ExportTo(o.Get(name), into); err != nil {
			bad("export %s ontbreekt of heeft het verkeerde type: %v", name, err)
			return false
		}
		return true
	}
	var places map[string][]float64
	var slides []map[string]any
	var all []map[string]any
	var cover []string
	var dossier [][]any
	var talk map[string]any
	var coverVideo map[string]any
	exp("PLACES", &places)
	exp("ALL_SLIDES", &all)
	exp("SLIDES", &slides)
	exp("COVER_NOTES", &cover)
	vm.ExportTo(o.Get("DOSSIER"), &dossier)
	if t := o.Get("TALK"); t != nil && !goja.IsUndefined(t) {
		vm.ExportTo(t, &talk)
	}
	if cv := o.Get("COVER_VIDEO"); cv != nil && !goja.IsNull(cv) && !goja.IsUndefined(cv) {
		vm.ExportTo(cv, &coverVideo)
	}
	if errs > 0 {
		return 1
	}

	if talk == nil {
		warn("geen export TALK: titel, merk en klok krijgen standaardwaarden (zie docs/content-format.md)")
	} else if t, _ := talk["title"].(string); t == "" || t == "Mijn presentatie" {
		warn("TALK.title is nog de standaardtitel")
	}
	if len(cover) < 3 {
		bad("COVER_NOTES moet 3 teksten hebben (titelscherm, intro, na de video); nu %d", len(cover))
	}
	for k, v := range places {
		if len(v) != 2 {
			bad("PLACES.%s moet [x, z] zijn", k)
		}
	}
	if _, ok := places["campus"]; !ok {
		bad("PLACES.campus ontbreekt: dat is de startplek op het titelscherm")
	}

	// 3. bekende scènes uit app/world.js
	known := map[string]bool{}
	if w, err := os.ReadFile(filepath.Join(root, "app", "world.js")); err == nil {
		for _, m := range regexp.MustCompile(`layers\.(\w+) =`).FindAllStringSubmatch(string(w), -1) {
			known[m[1]] = true
		}
	}

	if w, err := os.ReadFile(filepath.Join(root, "app", "world.js")); err == nil {
		need := map[string]bool{}
		for _, m := range regexp.MustCompile(`\bat\('(\w+)'|PLACES\.(\w+)`).FindAllStringSubmatch(string(w), -1) {
			n := m[1] + m[2]
			need[n] = true
		}
		var names []string
		for n := range need {
			if _, ok := places[n]; !ok {
				names = append(names, n)
			}
		}
		sort.Strings(names)
		if len(names) > 0 {
			bad("PLACES mist %s: app/world.js gebruikt die plekken (de 3D-scènes crashen anders)", strings.Join(names, ", "))
		}
	}

	known["hoed"], known["pierlala"] = true, true // fabrieken in app/world.js

	exists := func(p string) bool {
		p = strings.TrimPrefix(p, "/")
		for _, d := range []string{"talk", "app"} {
			if st, err := os.Stat(filepath.Join(root, d, filepath.FromSlash(p))); err == nil && !st.IsDir() {
				return true
			}
		}
		return false
	}
	num := func(v any) (float64, bool) { f, ok := v.(float64); if !ok { if i, ok2 := v.(int64); ok2 { return float64(i), true } }; return f, ok }
	seen := map[string]bool{}
	var sum float64
	stepRe := regexp.MustCompile(`class="step[ "]`)
	clickRe := regexp.MustCompile(`<b>\[→[^\]]*\]</b>`)
	for i, s := range all {
		id, _ := s["id"].(string)
		tag := fmt.Sprintf("slide %d (%s)", i+1, id)
		if id == "" {
			bad("slide %d heeft geen id", i+1)
			continue
		}
		if seen[id] {
			bad("%s: id komt twee keer voor", tag)
		}
		seen[id] = true
		pl, _ := s["place"].(string)
		if _, ok := places[pl]; !ok {
			bad("%s: place '%s' staat niet in PLACES", tag, pl)
		}
		if w, _ := s["where"].(string); w == "" {
			bad("%s: where (plaatsnaam in beeld) ontbreekt", tag)
		}
		checkView := func(v any, what string) {
			m, _ := v.(map[string]any)
			for _, k := range []string{"pos", "target"} {
				a, _ := m[k].([]any)
				if len(a) != 3 {
					bad("%s: %s.%s moet [x, y, z] zijn", tag, what, k)
				}
			}
		}
		checkView(s["view"], "view")
		if sv, ok := s["stepViews"].(map[string]any); ok {
			for k, v := range sv {
				if m, ok := v.(map[string]any); ok {
					checkView(m["view"], "stepViews."+k+".view")
				}
			}
		}
		panel, _ := s["panel"].(string)
		notes, _ := s["notes"].(string)
		steps, ok := num(s["steps"])
		if !ok {
			bad("%s: steps (aantal klikken) ontbreekt", tag)
		}
		if skip, _ := s["skip"].(bool); skip {
			continue // overgeslagen slide: niet controleren
		}
		if n := len(stepRe.FindAllString(panel, -1)); n != int(steps) {
			warn("%s: steps = %d maar het paneel heeft %d .step-blokken", tag, int(steps), n)
		}
		if n := len(clickRe.FindAllString(notes, -1)); n != int(steps) {
			warn("%s: steps = %d maar de spreektekst heeft %d klikmarkeringen <b>[→]</b>", tag, int(steps), n)
		}
		if !strings.Contains(panel, "<h2>") {
			warn("%s: het paneel heeft geen <h2> (de afstandsbediening toont die als titel)", tag)
		}
		if m, ok := num(s["minutes"]); !ok || m <= 0 {
			bad("%s: minutes ontbreekt", tag)
		} else if skip, _ := s["skip"].(bool); !skip {
			sum += m
		}
		if c, ok := num(s["curve"]); ok && (c < 0 || c > 1) {
			bad("%s: curve moet tussen 0 en 1 liggen", tag)
		}
		layer, _ := s["layer"].(string)
		if layer == "" {
			layer = id
		}
		if !known[layer] {
			info("%s: standaard 3D-toren met label (geen scène '%s'; eigen scène kiezen met layer: zie docs/scenes.md)", tag, layer)
		}
		if vids, ok := s["videos"].([]any); ok {
			for _, v := range vids {
				m, _ := v.(map[string]any)
				if src, _ := m["src"].(string); !exists(src) {
					bad("%s: video %s bestaat niet in talk/media/", tag, src)
				}
				if at, ok := num(m["at"]); ok && at > steps {
					bad("%s: video 'at' %d is groter dan steps", tag, int(at))
				}
			}
		}
	}
	if len(slides) == 0 {
		bad("SLIDES is leeg")
	}
	for _, d := range dossier {
		if len(d) > 2 {
			if p, _ := d[2].(string); p != "" && !exists(p) {
				bad("dossier: %s bestaat niet", p)
			}
		}
	}
	if coverVideo != nil {
		if p, _ := coverVideo["src"].(string); !exists(p) {
			bad("COVER_VIDEO: %s bestaat niet", p)
		}
	}
	// alle media/-verwijzingen in de tekst
	var missing []string
	noComments := regexp.MustCompile(`(?m)(^|\s)//[^\n]*`).ReplaceAllString(string(src), "")
	for _, m := range regexp.MustCompile(`media/[A-Za-z0-9_\-./ ]+\.(?:mp4|webm|jpg|jpeg|png|webp|m4a|mp3|html)`).FindAllString(noComments, -1) {
		if !exists(m) {
			missing = append(missing, m)
		}
	}
	sort.Strings(missing)
	for i, m := range missing {
		if i == 0 || missing[i-1] != m {
			bad("verwijzing naar %s, maar dat bestand staat niet in talk/media/", m)
		}
	}
	total := 20.0
	if t, ok := num(talk["totalMinutes"]); ok {
		total = t
	}
	if sum > 0 && (sum < total*.6 || sum > total*1.4) {
		warn("de slides plannen samen %.1f min, maar TALK.totalMinutes is %.0f", sum, total)
	}
	info("%d slides, samen %.1f min, %d plekken in PLACES", len(slides), sum, len(places))
	if errs > 0 {
		fmt.Printf("\n%d fout(en), %d waarschuwing(en).\n", errs, warns)
		return 1
	}
	if noScript {
		return 2
	}
	fmt.Printf("\nGoed: 0 fouten, %d waarschuwing(en).\n", warns)
	return 0
}
