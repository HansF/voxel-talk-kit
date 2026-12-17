# Voxel-presentatie in Gent

Een toolkit om van een **script** een interactieve presentatie te maken in een 3D-voxelmodel van Gent. Elke slide is een plek in de stad,
de camera vliegt van plek naar plek, en 3D-scènes (draken, robots, routes) reageren op elke klik. Met sprekersscherm, timer en je gsm als afstandsbediening.
Alles draait lokaal in de browser, zonder internet en **zonder dat je Python of Node nodig hebt**.

## Voor wie een presentatie wil maken: laat je agent het doen

1. Open je AI-agent (Claude Code, Codex, Cursor, ...) in een lege map.
2. Plak dit, met de link van deze repository:

   > Download deze zip: **https://github.com/HansF/voxel-talk-kit/archive/refs/heads/main.zip**, pak ze uit in een lege map en volg AGENTS.md. Ik wil er een presentatie mee maken. Vraag me eerst naar mijn script.

3. De agent vraagt je script, bouwt de slides, controleert ze en start de presentatie. Je hoeft niets te installeren behalve een browser (Chrome of Edge is het best).

Geen agent bij de hand? [Download de zip](https://github.com/HansF/voxel-talk-kit/archive/refs/heads/main.zip), pak ze volledig uit en dubbelklik `start.bat` (Windows) of `start.command` (Mac). Je ziet dan de voorbeeldpresentatie.

## Wat zit erin

| Map | Inhoud |
| --- | --- |
| `AGENTS.md` | De instructies voor de agent: script eerst vragen, plannen, bouwen, controleren, tonen. |
| `talk/` | **Jouw presentatie**: `content.js` (slides), `SCRIPT.md` (jouw script), `media/` (beelden, films). |
| `app/` | De motor: stad (`media/city.bin.gz`), draak (`dragon.stl`), scènes (`world.js`), finale, sprekersscherm, huisstijl (`huisstijl.css`). |
| `bin/` | De server als los programma voor Windows, Mac (Apple en Intel) en Linux. |
| `docs/` | Slideformat, 3D-scènes, plaatsen in Gent, presenteren, problemen oplossen, 3D-assets. |
| `server/`, `tools/` | Bronnen voor wie de server of de stad opnieuw wil bouwen. Gewone gebruikers hebben dit niet nodig. |

## Presenteren

`→` volgende, `←` terug, `F` volledig scherm, `N` sprekerstekst, `P` presentatorvenster, `R` QR-code voor je gsm. Zie `docs/presenting.md`.

## Controle voor agents en makers

`start.bat check` / `./start.sh check` leest `talk/content.js` en `talk/SCRIPT.md` en meldt fouten (ontbrekend script, kapotte slides, ontbrekende bestanden).

## Bronnen en licenties

Zie `NOTICE.md`.
