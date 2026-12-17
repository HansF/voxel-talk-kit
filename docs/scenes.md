# Ready-made 3D scenes (`app/world.js`)

A scene is a `layers.<name> = { enter, leave, tick, step }` block. A slide uses the scene whose name equals its `id`, or whatever you
put in `layer:`. A slide without a scene gets the **default voxel tower** (five stacked, slowly turning coloured blocks with a label) at its `place`.
All scenes are driven by the click number `step` (0 = just arrived). They are **illustrations from an earlier talk**, in Dutch, with
their own pin labels; use them as recipes: copy one, change the text/numbers, rename the layer.

| Scene (`layer`) | Place it stands at | What it shows | Clicks / DOM it expects in the panel |
| --- | --- | --- | --- |
| `home` | `campus` | Cover: a purple beam and pulsing rings over the start place. Used automatically on the cover. | none |
| `slot` | `campus` | Closing scene: three thoughts → a bot → a long e-mail → a bot → three thoughts (people and robots), and in click 4 the beam grows. | steps 1-4; `.loop span` elements light up in turn (`<div class="loop"><span>…</span><i>AI</i>…</div>`) |
| `wakeup` | `belfort` | Three dragons (`dragon.stl`) breathing voxel fire, shock waves, three "realities" as orbs that appear per click. | one orb + label per click (up to 3-4) |
| `praktijk`, `support` | `thuis` and `krook` | Two floating screens with an image each (`TALK.screens`); the active one gets the label. | none |
| `keten` | `graslei` | A delivery chain as five coloured blocks along the guild houses; click 1 shrinks the lead time, click 2 highlights the bottleneck. | `#lead-time` element with a number (counts 100 → 72) |
| `parcours` | `michiel` → `gravensteen` | Two tracks (long escalation route vs. direct route) as parallel lanes with runners; click 4 starts a race. | steps 1-4+ |
| `rollen` | `stadhuis` | Two plates: people (direction) above, agents (execution) below; click 3 falling documents, click 4 the agent blocks become robots that catch and pile up the sheets. | steps 1-4+ |
| `proef` | `vrijdagmarkt` | Four stepping stones (choose, try, measure, decide) and beacons for suggestions from the audience, stored in the browser. | `#four div` ×4, form `#add` / `#cand`, list `#cands` (see the reference slide) |
| `hoed` | any place | Pierlala's hat (`app/pierlala.js`, 3D: tapered white cone, red band, red top rim, three red dots) floating and turning over the place, with a pulsing ring and a label (`pin`). | none |
| `pierlala` | any place | Full-size Pierlala (about 120 m tall, wearing the hat) facing the slide's camera. `poses: [...]` on the slide gives the pose per click (index = click number; the last one stays). Poses: `staan`, `juich` (arms up, hopping, hat lifts), `schrik` (arms forward, leaning back), `krank` (hand on the heart), `slapen` (lying down; with `coffin: true` a coffin and a lid), `bezem` (broom in the right hand). When a pose changes away from `slapen` the lid flies off. | none |
| `valkuil` | `vrijdagmarkt` | Two pitfalls: (1) an agent builds, a second tests, another model evaluates, rejected work loops back; (2) a "doorman" robot receives all tickets and the unnamed tasks light up. | steps 1-2 |

Shared building blocks inside `app/world.js` (reuse them when you write a new scene): `mat(color)`, `at(place, y)` (a `Vector3` at a place), `pin(text, [x,y,z], 'lab purple')`
(a label that follows a 3D point and avoids collisions), `show(pin, on)`, the person and robot builders near the top (search `rbM`, `RBs`), the dragon
loader `loadSTL('dragon.stl', size)` (binary STL, Z-up), `voxelize(geo, res)` (turns any mesh into voxel blocks), and the fire emitter in `wakeup`.

## Changing text without changing code

`TALK.labels = { 'Agent bouwt': 'Model schrijft' }` replaces any pin text by exact match. For deeper changes copy the layer.

## Writing a new scene

1. Copy the closest `layers.<name> = {…}` block, rename it, put its group at `at('<place>', 0)`.
2. `enter()` shows the group and pins; `leave()` hides them; `step(n)` reacts to click n; `tick(t)` animates (t in seconds).
3. Set the slide's `id` (or `layer`) to the new name, run `bin/talk check`, reload, press → through the slide, and look at the console.
4. Add a row to the table above.
Keep the geometry cheap: the city is a single draw call and should stay at 60 fps on a normal laptop; use `InstancedMesh` for hundreds of objects.

## Pierlala (hat and figure)

`TALK.marker = 'hoed'` makes the hat the recognisable marker everywhere: on top of the beam on the cover, and as the default scene for slides without a scene of their own.
`layer: 'pierlala'` plus `poses: ['staan', 'juich']` and optionally `coffin: true` shows the full figure. `buildHat()` and `buildPierlala()` in `app/pierlala.js` are plain Three.js
(boxes, cones, cylinders, tori: no files), so they are easy to restyle: colours are the three constants at the top (`WHITE`, `RED`, `SKIN`).
To give another character the same treatment, copy `pierlala.js`, change the parts and the poses, and add a factory next to `'pierlala'` in `app/world.js` (search `function factory`).


## Effects on Pierlala slides (`fx`)

On a slide with `layer: 'pierlala'` you can add `fx: [...]`, one entry per click (index 0 = on arrival, `null` = nothing).
They are lifted from the original scenes:

| fx | what | origin |
|---|---|---|
| `'draak'` | the dragon circles and breathes voxel fire | scene `wakeup` |
| `'klokken'` | golden shock-wave rings, bim, bom, bom | scene `wakeup` |
| `'regen'` | gold coins fall from the sky | scene `rollen` (falling documents) |
| `'weg'` | the coins fly up and away | scene `rollen` |
| `'vlucht'` | small people run away from Pierlala | scene `rollen` (the people) |

Pierlala's face reacts to his pose: wide smile on `juich`, open mouth and raised brows on `schrik`, closed eyes on `slapen`, frown on `bezem`, worried on `krank`; he blinks by himself.
