# The 3D assets

| Asset | Where | What |
| --- | --- | --- |
| City | `app/media/city.bin.gz` (7.8 MB) | One merged mesh of the historic centre at 4 m voxels, from Stad Gent 3D (buildings, terrain), the city's tree inventory and OpenStreetMap, baked into one file. Loaded in one draw call. |
| Dragon | `app/dragon.stl` | Binary STL (Z-up), loaded and scaled by `loadSTL`. Drives the fire scene in `wakeup` and the finale. |
| People and robots | `app/world.js` (`RBs`, `rbM`, person builders) | Built from boxes, spheres and cylinders in code: no files. |
| Pierlala | `app/pierlala.js` | The hat and the full figure, built from primitives in code, with six poses. See `docs/scenes.md`. |
| Scenes | `app/world.js` | See `docs/scenes.md`. |
| Finale | `app/finale.js` | Robots forming a word over the city, music by Web Audio (no audio files). |
| Libraries | `app/vendor/` | Three.js 0.187 (MIT), GSAP (standard no-charge licence), `uqr` QR generator (MIT). |
| Font | `app/fonts/` | Fira Sans (SIL OFL). |

`city.bin` format (little endian): `uint32 quads`, then `int16[quads*4*3]` positions (x, y, z in metres, y up, origin = Belfort),
then `uint8[quads*4*3]` colours; gzip-compressed. `tools/bake_city.py` produced it from the source tiles
(Python + numpy, needs the original tile set, which is not in this repo). Normal users never run it.

Data credits: Stad Gent (3D buildings and terrain, open data), Digitaal Vlaanderen DHMV II, OpenStreetMap contributors (ODbL).
