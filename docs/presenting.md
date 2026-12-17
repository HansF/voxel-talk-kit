# Presenting

Start with `start.bat` / `start.command` / `./start.sh`. The talk opens at http://127.0.0.1:4790/ in Chrome or Edge with sound allowed.
Keep the black/terminal window open while you present: closing it stops the server.

| Key | Action |
| --- | --- |
| → or space | next click (cover: world → zoom to start place → slide 1) |
| ← | back |
| 1 … 9 | jump to slide n |
| Esc | close film / panels, or back to the overview |
| N | speaker text in the page |
| P | **presenter window**: drag it to the laptop screen; speaker text split per click, timer per slide, next click |
| R | QR code: the phone becomes a remote with big Next/Back, the text, the clock and film controls |
| F | full screen |
| T | show/hide the clock |
| D | dossier (only if `DOSSIER` has rows) |
| + / − | text size of the speaker text |

**Phone remote.** `start` (same wifi): scan the QR code with the phone. On a guest wifi that isolates devices, use `start.bat --tunnel` /
`./start.sh --tunnel` (needs Cloudflare's `cloudflared`: `winget install --id Cloudflare.cloudflared`); the tunnel exposes only `/remote`,
protected by a secret token that changes at every start, and disappears when you stop.

**Before the talk:** run it once on the actual projector/laptop. Click the page once (or press F) so the browser allows sound. Press → through everything.
The first load takes a few seconds ("Gent wordt opgebouwd").

**Without 3D** (old graphics): the slides and text still work; the city is replaced by an empty background.

## Huisstijl

`app/huisstijl.css` legt een Gentse overheidshuisstijl over de basis: kleurtokens (`--ink #23333a`, `--link #0071a1`, `--brand #007db3`, `--action #5a0ec4`, hover `#440b92`),
pilvormige knoppen met pijl, vlakke kaarten, vette onderstreepte links en de band van gekleurde vormen (`tiles.svg`) boven het paneel en op het titelscherm.
Andere huisstijl nodig? Zet een eigen `talk/huisstijl.css` neer: bestanden in `talk/` gaan voor op die in `app/`. Een leeg bestand schakelt de huisstijl uit.
