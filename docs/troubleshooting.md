# Troubleshooting

| Problem | Fix |
| --- | --- |
| Windows: "Windows heeft uw pc beveiligd" (SmartScreen) | Meer informatie → Toch uitvoeren. The exe is unsigned. |
| Windows firewall asks about network access | "Privénetwerken" if you want the phone remote over wifi; otherwise cancel, the talk still works. |
| macOS: "kan niet worden geopend omdat de ontwikkelaar niet kan worden geverifieerd" | Right-click `start.command` → Open; or run `xattr -dr com.apple.quarantine .` in the folder. |
| macOS/Linux: "Permission denied" | `chmod +x start.sh start.command bin/talk-*` (a ZIP loses the executable bit). |
| "Poort 4790 is al in gebruik" | The talk is already running in another window: open http://127.0.0.1:4790/. Or start with `--port 4791`. |
| Page stays on "Gent wordt opgebouwd" / blank city | WebGL is off or blocked: use Chrome/Edge, enable hardware acceleration, update the graphics driver. Console shows `3D niet beschikbaar`. |
| Film has no sound | Click the page once (browser autoplay rule), or start through the launcher (Chrome/Edge with the flag). |
| Edits do not show | Reload (Ctrl+R). Then run `bin/talk check`; a syntax error in `talk/content.js` shows up there. |
| `bin/talk check` says GEEN SCRIPT | Put the real script in `talk/SCRIPT.md` (AGENTS.md step 1). |
| Phone cannot connect | Same wifi? Else use `--tunnel`. Corporate wifi often isolates devices. |
| No binary for my platform | Install Go (https://go.dev/dl/) and run `server/build.sh`; or serve `app/` + `talk/` yourself (no remote control then). |

Re-baking the city mesh (`app/media/city.bin.gz`) is only needed to change the map area: see `docs/assets-3d.md`.
