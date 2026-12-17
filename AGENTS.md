# AGENTS.md: build a presentation in the voxel city of Ghent

You are an AI coding agent. A colleague gave you the link to this repository and asked you to set up and build a
presentation with it. This kit turns a **script** into an interactive talk that plays in a browser: every slide is a place in
a 3D voxel model of Ghent (the historic centre, baked from Stad Gent 3D data), the camera flies from place to place, and the
speaker clicks through steps while the 3D scenes react. There is a presenter view with the spoken text and a timer, and the
speaker's phone works as a remote.

**Talk to the user in Dutch** (unless they write in another language). They are most likely not a developer: explain in plain words,
never ask them to run commands you can run yourself, and keep your questions short and few.

## 0. What is already here (nothing to install)

- **No Python, no Node, no npm, no Docker.** The server is a prebuilt single executable in `bin/`
  (`talk-windows-amd64.exe`, `talk-darwin-arm64`, `talk-darwin-amd64`, `talk-linux-amd64`). `start.bat` (Windows), `start.command`
  (macOS) and `start.sh` (Linux/macOS) pick the right one. Three.js, GSAP, fonts, the city mesh (`app/media/city.bin.gz`),
  the dragon model (`app/dragon.stl`) and the robots/people scenes are all in the repo. It works offline.
- The only thing the user needs is a browser: **Chrome or Edge** (best: the launcher opens them with sound allowed); Firefox/Safari work
  too but then the user must click once on the page before any video plays with sound.
- If you cannot run programs on this machine (no shell), tell the user to double-click `start.bat` / `start.command`
  after you finished editing the files. That is the whole "installation".
- Do not `pip install`, `npm install` or download anything. Do not add CDN links; the talk must work without internet.
- If the repo came as a ZIP and the launcher is refused: Windows SmartScreen → "Meer informatie" → "Toch uitvoeren";
  macOS → right-click `start.command` → Open. More in `docs/troubleshooting.md`.

## 1. STOP: ask for the script first (mandatory, before you build anything)

You build **nothing** (no slides, no scenes, no edits to `talk/content.js`) until `talk/SCRIPT.md` contains the user's real script.
`bin/talk check` enforces this: it exits with code 2 and prints `GEEN SCRIPT` while the file is missing, still the template, or under 80 words.

Ask the user, in one short message:

1. **"Heb je een script?"** The written-out talk, or a detailed outline, or speaker notes. A pasted text, a Word/Markdown/PDF file path, or a
   transcript all work. If they only have an idea, offer to write the script *together* first, in chat, and get their approval on the text.
   Do not invent claims, numbers, quotes or names; mark gaps with `[nog in te vullen]` and ask.
2. **How long** is the slot (minutes), **who** is the audience, and **which language** is spoken?
3. Is there **material** that must appear: images, videos, logos, documents? Have them put the files in `talk/media/`.
4. Any **places in Ghent** that matter (their office, a landmark, where a story happened)? Otherwise you choose from `PLACES`.

Save the script verbatim to `talk/SCRIPT.md` (replace the template, keep the user's own wording, add a short header with duration,
audience, language). Only then continue. If the user has nothing yet and does not want to write it together: stop and say what you need.

## 2. Plan, then confirm

Read `docs/content-format.md` (the slide format), `docs/scenes.md` (the ready-made 3D scenes) and `docs/places.md` (places and coordinates).
Use `talk/content.js` (the Pierlala starter) and `docs/content-format.md` as the model for a good result.

Then show the user a **table** (not code): slide number, title, place in Ghent, minutes, number of clicks, which scene or visual.
Rules of thumb: one idea per slide; at most 5-6 clicks per slide; the planned minutes add up to the slot; the spoken text stays
close to the user's script. Ask one question: "Zo bouwen?". Build after a yes.

## 3. Build

Edit only what belongs to the talk:

| File | What you do |
| --- | --- |
| `talk/content.js` | **Main file.** `TALK` (title, brand, duration, optional curve labels, optional finale), `PLACES`, `COVER_NOTES`, `ALL_SLIDES`. Replace the starter slides. |
| `talk/SCRIPT.md` | The user's script (step 1). Keep it up to date when the user changes the text. |
| `talk/media/` | The user's images/videos. Reference them as `media/<file>` (relative, no leading slash). |
| anything else in `talk/` | A file in `talk/` **shadows** the same path in `app/`, so `talk/style.css` replaces the stylesheet. Prefer small overrides. |

Do **not** edit `app/` (the engine) unless a new 3D scene is really needed. If you do: add it as a new `layers.<name>` in
`app/world.js` modelled on an existing one, note it in `docs/scenes.md`, tell the user. Never edit `bin/` or `server/`.

Content rules that the engine depends on (details in `docs/content-format.md`):

- `steps` = number of clicks inside the slide = number of `.step` blocks in `panel` = number of `<b>[→]</b>` markers in `notes`. Keep these equal.
- Every `panel` has one `<h2>`; the phone remote shows it as the title.
- A slide's `id` selects a 3D scene of the same name if one exists (`wakeup`, `keten`, `slot`, ...). Use a fresh `id` or set `layer: 'none'`
  to get the default voxel tower instead. The built-in scenes carry their original (Dutch) labels; see `TALK.labels`
  in `docs/scenes.md` to relabel without code.
- Keep `PLACES` complete (all entries from the starter must remain): the scenes in `app/world.js` use them.
- Dutch in, Dutch out: write on-screen text in the spoken language. Short phrases; the speaker supplies the rest.

## 4. Check

```
bin/talk check            # or ./start.sh check, or start.bat check
```

Exit 0 = good (warnings allowed), 1 = errors, 2 = no script yet. It loads `talk/content.js` with an embedded JavaScript engine, verifies
slide ids, places, camera views, step counts against panel and notes, media files, and that every place `app/world.js` needs exists.
Fix every `FOUT`. Read every `let op`.

## 5. Run it and look at it

Start the server without blocking your shell. Examples:

```
# Linux/macOS
bin/talk-linux-amd64 &            # or bin/talk-darwin-arm64 &
# Windows PowerShell
Start-Process bin\talk-windows-amd64.exe
```

Then open http://127.0.0.1:4790/ . If you have browser tooling, load it, wait about 6 seconds for "Gent wordt opgebouwd" to finish,
press → through every slide and look at screenshots and the browser console (no red errors). If you cannot look yourself, say so plainly
and ask the user to click through it ("start.bat" / "start.command" opens it with sound). Never claim it looks right without looking.
If port 4790 is busy: `--port 4791`. Stop the server when you are done testing (kill the process you started).

Tell the user how to present: `→`/space next, `←` back, `1`-`9` jump, `F` full screen, `N` speaker text, `P` presenter window on the second
screen (text, timer, next click), `R` QR code so the phone becomes a remote, `T` clock, `D` dossier, `Esc` back to the overview.
More in `docs/presenting.md`.

## 6. Hand over

End with a short report in Dutch: what you built (slide table), what you checked (`check` result, what you saw), what you could **not**
check (for example sound, the phone remote, a second screen), and the one command to start (`start.bat` / `start.command`).
Do not commit or push unless the user asks. Their talk is in `talk/`; to share it, they zip the whole folder.

## Do and don't

- Do keep the user's wording and facts. Do flag claims you could not verify. Do keep the on-screen text short.
- Do not use `--tunnel` unless asked: it exposes the remote (only the remote, with a secret token) through a Cloudflare tunnel.
- Do not weaken the server's local-only rule (everything is only reachable from this laptop, except `/remote` with its token).
- Do not add external requests (CDNs, analytics, fonts). The talk must run offline.
- Never edit `bin/` binaries; to change the server edit `server/` and run `server/build.sh` (needs Go; normal users never do this).
