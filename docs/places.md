# Places in Ghent

`PLACES` in `talk/content.js` holds `name: [x, z]` in metres: **x = east, z = south**, origin = the Belfort (51.0537 N, 3.7249 E).

## From latitude/longitude (accurate to ~15 m)

```
x = (longitude − 3.72489) × 69 980
z = (51.05369 − latitude) × 111 200
```

Example: a building at (51.04448, 3.70805) → x = −1 177, z = 1 024.

## What is on the map

The baked mesh covers roughly **x −1 850 … +2 850 m, z −780 … +1 620 m** around the Belfort: the whole historic centre, Sint-Pietersstation
and the Watersportbaan side to the south, the Coupure and Dampoort to the east and north-east. Outside that the ground is flat and empty.
Buildings and trees come from Stad Gent 3D data and the city's tree inventory at 4 m voxels, so a building is recognisable, not exact.

## Adding a place and a camera

1. Add `mijnplek: [x, z]` to `PLACES`.
2. In the slide: `place: 'mijnplek'`, `view: { pos: [x + 250, 180, z + 300], target: [x, 50, z] }`. Raise `y` for an overview (400-900), lower it for a street feel (80-120).
3. Reload and look. Adjust `pos` until the tower/scene sits right of the panel (the panel covers the left third of the screen).

Famous reference points already in the starter: `belfort`, `graslei`, `michiel` (Sint-Michielsbrug), `gravensteen`, `stadhuis`, `vrijdagmarkt`, `krook`.
A privacy note: do not put a private home address on screen. The reference talk marks a home location as a place but shows no address.
