# `talk/content.js`: the format

One ES module with named exports. Plain data, no build step. The engine (`app/`) reads it; `bin/talk check` validates it.
Reference: `talk/content.js` (starter).

## `TALK` (all optional, defaults in `app/talk-config.js`)

| Key | Meaning |
| --- | --- |
| `title` | Title on the cover, in the tab, in the presenter window and on the phone. |
| `brand` | `['gewone tekst', 'gekleurd deel']`, top left. |
| `kicker`, `subtitle` | Small line above and line below the title on the cover. |
| `totalMinutes` | Planned talk length. Drives the clock (`mm:ss / 20:00`) and the presenter's schedule bar. |
| `marker` | `'toren'` (default voxel tower) or `'hoed'` (Pierlala's 3D hat): the marker on the cover beam and in slides without own scene. |
| `homeName` | Name of the start place (`PLACES.campus`) shown in the label and in the cover click hints. |
| `phases` | `null` = the line at the bottom is a plain progress line. Or four labels, e.g. `['Begin','Midden','Einde','Actie']`. |
| `finale` | `null` = no finale. Or `{ text:'sa sa!', lead:'Zei Pierlala', thanks:'Bedankt.', question:'Vragen?', wink:'' }`. About 9 s, calm: dusk falls, a sky of Pierlala's hats drifts down, two lines of text (`lead`, then `text`) and a chime; then the end card. Press → on the end card and Pierke kicks `question` off the screen. |
| `labels` | `{ 'Agent bouwt': 'Model schrijft' }` replaces the text of a pin in an existing scene without touching code. |
| `screens` | `['media/a.jpg','media/b.jpg']`: images on the two floating screens of the `praktijk` and `support` scenes. |
| `candidates` | Starting list for the audience-suggestions scene `proef`. |
| `dossierTitle` | Title of the `D` panel. |

## `PLACES`

`name: [x, z]` in metres relative to the Belfort (x = east, z = south). `campus` is mandatory: it is the cover's start place.
Keep every place of the starter (`thuis, belfort, krook, graslei, michiel, gravensteen, stadhuis, vrijdagmarkt`): the ready-made scenes use them.
Add your own; see `docs/places.md`.

## `COVER_NOTES`, `COVER_VIDEO`, `DOSSIER`

- `COVER_NOTES = [titel, intro, naVideo]`: HTML strings with the speaker text for the cover (titel = before the first click; intro = after zooming in; naVideo only if there is a cover video, else `''`).
- `COVER_VIDEO = null`, or `{ src:'media/x.mp4', poster:'media/x.jpg', after:'<p>…</p><p class="big">…</p>' }`: a film that opens on the second click of the cover. `after` is the end card.
- `DOSSIER = []`, or rows `[id, title, path, one-line, [slide numbers]]` for the `D` key. Use `${chips(['id'])}` in a panel (see the reference) for buttons that open an entry.
  Note: in your own `content.js` you must define `chips` yourself if you want them (copy it from the reference).

## `ALL_SLIDES` and `SLIDES`

`export const SLIDES = ALL_SLIDES.filter(s => !s.skip);` keep that line. Set `skip: true` to hide a slide without deleting it.

```js
{
  id: 'keten',                     // unique. Also selects the 3D scene of the same name, if one exists (docs/scenes.md)
  layer: 'none',                   // optional: force another scene or none (unknown name = default marker). 'pierlala' / 'hoed' = the character scenes
  poses: ['staan','juich'],        // only for layer 'pierlala': pose per click (0 = on arrival); coffin: true adds the coffin
  place: 'graslei',                // key of PLACES: where the scene stands and where the label goes
  where: 'Graslei',                // place name shown top right and on the phone
  pin: 'De keten',                 // optional: label on the default tower (default: where)
  minutes: 3,                      // planned minutes, for the clock and the presenter's schedule
  phase: 1, curve: .42,            // optional. curve (0..1) = position of the dot on the bottom line; phase (0..3) = which label lights up. Default: follows the minutes.
  view: { pos: [x,y,z], target: [x,y,z] },        // camera, metres, y = up. Start with pos = place + [250,180,300], target = place + [0,50,0]
  stepViews: { 2: { view: {...}, where: 'Elders' } },   // optional: from click 2 on, fly somewhere else
  panel: `…HTML…`,                 // the card on the left, see below
  steps: 3,                        // number of clicks = number of .step blocks = number of <b>[→]</b> in notes
  videos: [{ at: 2, src:'media/x.mp4', poster:'media/x.jpg', after:'<p>…</p>' }],   // optional: click `at` opens a film
  notes: `…HTML…`,                 // speaker text, see below
}
```

### `panel`

```html
<p class="kicker">02 · Het kantelpunt</p>      <!-- small line above the title -->
<h2>Titel van de slide</h2>                      <!-- exactly one; also the phone's title -->
<p class="lead">Eén zin die het punt maakt.</p>
<div class="step card">…</div>                  <!-- appears on click 1 -->
<div class="step card purple"><b>Kop</b><p>Tekst</p></div>   <!-- click 2 -->
```

Everything with class `step` is hidden until its click. Ready-made looks:
`card` (+ `purple`, `warm`/`warn`, `red`, `green`), `facts` (`<div><strong>76</strong><span>minuten</span></div>` ×n),
`big-q` (a large closing sentence), `vs` (two columns), `grid3`, `steps4`, `meter`, `price`, `take` (checklist `ul`), `small`,
`chips`/`chip`. All in `app/style.css`. You can put a slide-specific `<style>` in the panel or override `talk/style.css`.

### `notes` (speaker text)

HTML paragraphs. A `<b>[→]</b>` at the start of a paragraph marks "here the speaker clicks": the presenter window and `N` panel show a
`▶ KLIK n` bar there, highlight the part you are on and show the next click. Paragraph before the first marker = said on arrival. Write the speaker
text close to the user's script; bold (`<b>`) the phrases that should land. Count the markers: it must equal `steps`.

## Media

Files go in `talk/media/` and are referenced as `media/<name>`. `bin/talk check` fails on missing files. Videos: `.mp4` (H.264/AAC) play
everywhere and can be scrubbed from the phone. Large films are fine (they are not loaded until used).

## Typical edit loop

1. edit `talk/content.js` → 2. `bin/talk check` → 3. refresh the browser tab (the server sends no-cache headers) → 4. press `→` through the slide.
