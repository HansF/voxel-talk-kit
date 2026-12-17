"""Bake a light, static mesh of central Ghent from the source tiles.

Reads the 4 m level of the source tiles, keeps the
historic centre and writes media/city.bin: one merged heightfield mesh
(top faces merged along x, walls only where a neighbour is lower).

Format (little endian):
  uint32 quads, int16[quads*4*3] positions (x, y, z in metres, y up,
  origin = CENTER), uint8[quads*4*3] colours.
"""
import gzip, json, struct, sys
from pathlib import Path
import numpy as np

SRC = Path('source-tiles/ghent')
OUT = Path(__file__).resolve().parent.parent / 'media/city.bin'
N, S = 128, 4
X0, X1, Y0, Y1 = 2000, 6700, 3300, 5700          # metres in the map grid (y runs south); widened west and south, and east
CENTER = (3849, 4082)                             # Belfort

meta = json.loads((SRC / 'meta.json').read_text())
pal = np.array(meta['palette'], dtype=np.float32)[:, :3]
base = meta.get('base', 0)

w, h = (X1 - X0) // S, (Y1 - Y0) // S
H = np.zeros((h, w), np.int32)        # top in voxel units
TOP = np.zeros((h, w), np.int32)      # palette of top run
WALL = np.zeros((h, w), np.int32)     # palette of the tallest run (facade)
GR = np.zeros((h, w), np.int32)

for ty in range(Y0 // (N * S), (Y1 - 1) // (N * S) + 1):
    for tx in range(X0 // (N * S), (X1 - 1) // (N * S) + 1):
        b = gzip.open(SRC / f'tiles/{S}/{tx}_{ty}.bin').read()
        n2 = (N + 2) ** 2
        counts = np.frombuffer(b, np.uint16, n2)
        nr = int(counts.sum())
        runs = np.frombuffer(b, np.uint16, nr * 3, n2 * 3).reshape(-1, 3)
        off = np.concatenate([[0], np.cumsum(counts.astype(np.int64))])
        for cy in range(N):
            gy = ty * N * S + cy * S
            if not (Y0 <= gy < Y1):
                continue
            for cx in range(N):
                gx = tx * N * S + cx * S
                if not (X0 <= gx < X1):
                    continue
                i = (cx + 1) + (N + 2) * (cy + 1)
                rr = runs[off[i]:off[i + 1]]
                if not len(rr):
                    continue
                r = rr[-1]
                X, Y = (gx - X0) // S, (gy - Y0) // S
                H[Y, X] = int(r[0]) + int(r[1])
                TOP[Y, X] = int(r[2])
                tall = rr[np.argmax(rr[:, 1])] if len(rr) > 1 else r
                WALL[Y, X] = int(tall[2])
                GR[Y, X] = int(rr[0][0] + rr[0][1])

pos, col = [], []
cx0, cy0 = (CENTER[0] - X0) / S, (CENTER[1] - Y0) / S


def P(x, y, z):  # grid x, grid y (south), voxel z -> metres, y up
    return [round((x - cx0) * S), round(z * S + base), round((y - cy0) * S)]


def quad(a, b, c, d, rgb, shade=(1, 1, 1, 1)):
    pos.extend(a + b + c + d)
    for s in shade:
        col.extend(np.clip(rgb * s, 0, 255).astype(np.uint8).tolist())


# top faces, merged along x where height and colour match
for y in range(h):
    x = 0
    while x < w:
        z, c = H[y, x], TOP[y, x]
        e = x + 1
        while e < w and H[y, e] == z and TOP[y, e] == c and e - x < 64:
            e += 1
        if z > 0:
            quad(P(x, y, z), P(x, y + 1, z), P(e, y + 1, z), P(e, y, z), pal[c] * 1.06)
        x = e

# walls: per cell edge where the neighbour is lower; darker at the foot (cheap AO)
def walls(axis):
    for y in range(h):
        for x in range(w):
            z = H[y, x]
            if z <= GR[y, x] + 0:
                pass
            for d in (-1, 1):
                nx, ny = (x + d, y) if axis == 0 else (x, y + d)
                nz = H[ny, nx] if 0 <= nx < w and 0 <= ny < h else 0
                if nz >= z:
                    continue
                rgb = pal[WALL[y, x]] * (0.82 if axis == 0 else 0.92)
                if axis == 0:
                    ex = x + (1 if d > 0 else 0)
                    a, b = P(ex, y, nz), P(ex, y + 1, nz)
                    c, dd = P(ex, y + 1, z), P(ex, y, z)
                else:
                    ey = y + (1 if d > 0 else 0)
                    a, b = P(x, ey, nz), P(x + 1, ey, nz)
                    c, dd = P(x + 1, ey, z), P(x, ey, z)
                foot = 0.62 if z - nz > 2 else 0.8
                quad(a, b, c, dd, rgb, (foot, foot, 1.0, 1.0))


walls(0)
walls(1)

q = len(pos) // 12
OUT.parent.mkdir(parents=True, exist_ok=True)
with open(OUT, 'wb') as f:
    f.write(struct.pack('<I', q))
    f.write(np.array(pos, np.int16).tobytes())
    f.write(np.array(col, np.uint8).tobytes())
print(f'{w}x{h} cells, {q} quads, {OUT.stat().st_size/1e6:.1f} MB -> {OUT}', file=sys.stderr)
