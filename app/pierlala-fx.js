// Effecten voor de Pierlala-slides, overgenomen en vereenvoudigd uit de oude scènes van app/world.js:
//   'draak'    de draak (dragon.stl) cirkelt en spuwt voxelvuur            (uit scène wakeup: "den duyvel of zyn moer")
//   'klokken'  schokgolven die uitdijen, bim, bom, bom                      (uit scène wakeup: de ringen)
//   'regen'    gouden schijven die naar beneden vallen                      (uit scène rollen: de vallende bladen)
//   'weg'      dezelfde schijven die omhoog en weg vliegen
//   'vlucht'   kleine mensen die van de bezem wegrennen                     (uit scène rollen: de mensen)
// Gebruik in een slide: fx: [null, 'regen', 'regen']  (index = klik, 0 = bij aankomst).
import * as T from 'three';

const mat = (color, o = {}) => new T.MeshLambertMaterial({ color, ...o });
const rnd = (a, b) => a + Math.random() * (b - a);
const DRAGON_YAW = -Math.PI / 2;     // de kop van de draak wijst na het omdraaien in loadSTL naar +X

export function makeFx(g, getDragon, S = 1) {
  const root = new T.Group(); g.add(root);
  const fx = {};

  // ---- draak met vuur ----
  {
    const dragon = typeof getDragon === 'function' ? getDragon() : getDragon;     // staat er al (dragon.stl geladen door slide 1)? dan echte draak, anders een bol
    const grp = new T.Group(); grp.visible = false; root.add(grp);
    const inner = new T.Group(), wings = [];
    const mt = mat(0xe5484d, { emissive: 0xe5484d, emissiveIntensity: .25, vertexColors: !!dragon });
    if (dragon) {
      inner.add(new T.Mesh(dragon.body, mt));
      for (const [geo, side] of [[dragon.left, 1], [dragon.right, -1]]) {
        const hinge = new T.Group(); hinge.position.set(0, dragon.hinge.y, side * dragon.hinge.z);
        hinge.add(new T.Mesh(geo, mt)); hinge.userData.side = side; inner.add(hinge); wings.push(hinge);
      }
    } else inner.add(new T.Mesh(new T.IcosahedronGeometry(9, 2), mt));
    grp.add(inner); grp.scale.setScalar(1.3 * S);
    const N = 700, fire = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffffff }), N);
    fire.instanceMatrix.setUsage(T.DynamicDrawUsage); fire.frustumCulled = false; root.add(fire);
    const parts = Array.from({ length: N }, () => ({ age: 1, life: 0, p: new T.Vector3(), v: new T.Vector3(), s: 1 }));
    const cols = [new T.Color(0xfff3a0), new T.Color(0xffb020), new T.Color(0xff4a12), new T.Color(0x5a4a44)];
    const c = new T.Color(), d = new T.Object3D(), mouth = dragon?.mouth || new T.Vector3(9, 0, 0), MW = new T.Vector3(), FW = new T.Vector3();
    let next = 0, on = false;
    const emit = n => {
      inner.updateWorldMatrix(true, false); MW.copy(mouth).applyMatrix4(inner.matrixWorld); root.worldToLocal(MW);
      FW.set(1, 0, 0).transformDirection(inner.matrixWorld);
      for (let j = 0; j < n; j++) {
        const q = parts[next = (next + 1) % N]; q.p.copy(MW); q.age = 0; q.life = 1 + Math.random() * .7; q.s = (1.6 + Math.random() * 1.8) * S * 1.4;
        q.v.copy(FW).multiplyScalar((75 + Math.random() * 35) * S).add({ x: rnd(-9, 9) * S, y: rnd(-5, 7) * S, z: rnd(-9, 9) * S });
      }
    };
    fx.draak = {
      on(v) { on = v; grp.visible = v; },
      tick(t, dt) {
        if (on) {
          const a = t * .45, R = 90 * S;
          grp.position.set(Math.cos(a) * R, 78 * S + Math.sin(t * 1.3) * 8, Math.sin(a) * R); grp.rotation.set(0, -a + DRAGON_YAW, 0);
          inner.rotation.x = .35 + Math.sin(t * 2) * .08;
          const flap = Math.sin(t * 5); wings.forEach(w => { w.rotation.x = -w.userData.side * (.12 + flap * .6); }); inner.position.y = -flap * 1.4;
          if ((t * .4) % 1 < .45) emit(Math.ceil(dt * 220));
        }
        for (let j = 0; j < N; j++) {
          const q = parts[j];
          if (q.age < q.life) {
            q.age += dt; const k = Math.min(1, q.age / q.life);
            q.v.multiplyScalar(1 - dt * 1.3); q.v.y += dt * 12 * S; q.p.addScaledVector(q.v, dt);
            d.position.copy(q.p); d.rotation.set(0, 0, 0); d.scale.setScalar(q.s * (k < .2 ? .7 + k * 10 : 2.7 * (1 - k) + .3));
            const cc = k * 3, a = Math.min(2, Math.floor(cc)); c.copy(cols[a]).lerp(cols[a + 1], cc - a); fire.setColorAt(j, c);
          } else d.scale.setScalar(0);
          d.updateMatrix(); fire.setMatrixAt(j, d.matrix);
        }
        fire.instanceMatrix.needsUpdate = true; if (fire.instanceColor) fire.instanceColor.needsUpdate = true;
      },
    };
  }

  // ---- schokgolven bij het luiden: drie slagen, pauze ----
  {
    const rings = [0, 1, 2].map(() => {
      const m = new T.Mesh(new T.RingGeometry(.92, 1, 96), new T.MeshBasicMaterial({ color: 0xfab600, transparent: true, side: T.DoubleSide, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.y = 70 * S; m.visible = false; root.add(m); return m;
    });
    let on = false, t0 = 0;
    fx.klokken = {
      on(v, t) { on = v; t0 = t; if (!v) rings.forEach(r => r.visible = false); },
      tick(t) {
        if (!on) return;
        const cycle = (t - t0) % 3.2;                          // bim (0) · bom (.6) · bom (1.2) · rust
        rings.forEach((r, i) => {
          const k = (cycle - i * .6) / 1.4;
          r.visible = k >= 0 && k <= 1;
          if (r.visible) { r.scale.setScalar((20 + k * 300) * S); r.material.opacity = (1 - k) * .8; }
        });
      },
    };
  }

  // ---- gouden schijven: regen of wegvliegen ----
  {
    const N = 120, coins = new T.InstancedMesh(new T.CylinderGeometry(3.2 * S, 3.2 * S, .9 * S, 14), mat(0xf2b705, { emissive: 0xf2b705, emissiveIntensity: .35 }), N);
    coins.frustumCulled = false; coins.visible = false; root.add(coins);
    const cs = Array.from({ length: N }, () => ({ p: new T.Vector3(), v: new T.Vector3(), r: new T.Vector3(), a: 0 }));
    const d = new T.Object3D(); let mode = null;
    const spawn = (q, first) => {
      if (mode === 'regen') { q.p.set(rnd(-70, 70) * S, (first ? rnd(0, 220) : 230) * S, rnd(-70, 70) * S); q.v.set(0, -rnd(50, 110) * S, 0); }
      else { q.p.set(rnd(-14, 14) * S, rnd(40, 80) * S, rnd(-14, 14) * S); q.v.set(rnd(-50, 50) * S, rnd(60, 130) * S, rnd(-50, 50) * S); }
      q.r.set(rnd(2, 7), rnd(-3, 3), rnd(2, 7)); q.a = 0;
    };
    fx.regen = { on(v) { mode = v ? 'regen' : mode === 'regen' ? null : mode; coins.visible = !!mode; if (v) cs.forEach(q => spawn(q, true)); }, tick: tickCoins };
    fx.weg = { on(v) { mode = v ? 'weg' : mode === 'weg' ? null : mode; coins.visible = !!mode; if (v) cs.forEach(q => { spawn(q, true); q.p.y += rnd(0, 120) * S; }); }, tick() {} };
    function tickCoins(t, dt) {
      if (!coins.visible) return;
      cs.forEach((q, i) => {
        q.p.addScaledVector(q.v, dt); q.a += dt;
        if (mode === 'weg') q.v.y -= 20 * S * dt;
        if ((mode === 'regen' && q.p.y < 0) || (mode === 'weg' && q.p.y > 360 * S)) spawn(q, false);
        d.position.copy(q.p); d.rotation.set(q.a * q.r.x, q.a * q.r.y, q.a * q.r.z); d.scale.setScalar(1); d.updateMatrix(); coins.setMatrixAt(i, d.matrix);
      });
      coins.instanceMatrix.needsUpdate = true;
    }
    fx.coins = { tick(t, dt) { tickCoins(t, dt); } };   // één keer tikken voor beide standen
    delete fx.regen.tick;
  }

  // ---- kleine mensen die wegrennen (erfgenamen) ----
  {
    const N = 8, tints = [0x409ec6, 0x5a0ec4, 0xf95706, 0x38ab30, 0xfab600, 0xee6a8f, 0x007db3, 0x2d0762];
    const people = Array.from({ length: N }, (_, i) => {
      const h = new T.Group(), s = S * 1.6;
      const b = new T.Mesh(new T.CylinderGeometry(2.2 * s, 3.2 * s, 9 * s, 10), mat(tints[i % tints.length])); b.position.y = 6 * s; h.add(b);
      const hd = new T.Mesh(new T.SphereGeometry(2.6 * s, 12, 9), mat(0xf4d7c0)); hd.position.y = 12.5 * s; h.add(hd);
      h.userData = { ang: i / N * Math.PI * 2 + rnd(-.2, .2), r: 60 * S, sp: rnd(70, 110) * S }; h.visible = false; root.add(h); return h;
    });
    let on = false;
    fx.vlucht = {
      on(v) { on = v; people.forEach(h => { h.visible = v; h.userData.r = 55 * S; }); },
      tick(t, dt) {
        if (!on) return;
        people.forEach((h, i) => {
          const u = h.userData; u.r += u.sp * dt; if (u.r > 420 * S) u.r = 55 * S;
          h.position.set(Math.cos(u.ang) * u.r, Math.abs(Math.sin(t * 9 + i)) * 4 * S, Math.sin(u.ang) * u.r); h.rotation.y = -u.ang + Math.PI / 2;
          h.rotation.z = Math.sin(t * 9 + i) * .15;
        });
      },
    };
  }

  const ticks = [fx.draak, fx.klokken, fx.coins, fx.vlucht];
  return {
    set(name, t) {
      ['draak', 'klokken', 'regen', 'weg', 'vlucht'].forEach(k => { if (k !== name) fx[k].on(false); });
      if (name && fx[name]) fx[name].on(true, t);
    },
    tick(t, dt) { ticks.forEach(f => f.tick(t, dt)); },
    group: root,
  };
}
