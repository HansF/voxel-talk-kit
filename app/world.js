// De stad (één gebakken mesh, één draw call) en de lagen per slide.
import * as T from 'three';
import { PLACES, SLIDES } from './content.js';
import { TALK } from './talk-config.js';
import { buildHat, buildPierlala } from './pierlala.js';
import { makeFx } from './pierlala-fx.js';

const C = { sky: 0x409ec6, link: 0x0071a1, action: 0x5a0ec4, warm: 0xff9f43, red: 0xe5484d, green: 0x1f9d6b, white: 0xffffff };
const G = 12; // maaiveld ongeveer, in meter

export async function makeWorld(canvas, pinsHost, onProgress) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  const bg = new T.Color(0xdfeef4);
  scene.background = bg;
  scene.fog = new T.Fog(bg, 700, 1700);
  const camera = new T.PerspectiveCamera(38, 1, 5, 4000);
  scene.add(new T.HemisphereLight(0xf2f8ff, 0x8a7a66, 1.6));
  const sun = new T.DirectionalLight(0xfff1dc, 2.2);
  sun.position.set(-0.55, 0.8, 0.35); scene.add(sun);

  // ---- stad ----
  const city = await loadCity(onProgress);
  scene.add(city);
  const water = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshBasicMaterial({ color: 0xd7e7ee }));
  water.rotation.x = -Math.PI / 2; water.position.y = -2; scene.add(water);

  // ---- hulpjes ----
  const pins = [];
  function pin(text, pos, cls = '', onClick) {
    const el = document.createElement('div');
    el.className = 'pin ' + cls; el.textContent = TALK.labels?.[text] ?? text;   // TALK.labels: pintekst vervangen zonder de scène aan te passen
    if (onClick) { el.onclick = onClick; }
    pinsHost.append(el);
    const p = { el, pos: new T.Vector3(...pos), on: false };
    pins.push(p); return p;
  }
  const show = (p, on) => { p.on = on; p.el.classList.toggle('on', on); };
  const mat = (color, opts = {}) => new T.MeshLambertMaterial({ color, ...opts });
  const at = (place, y = G) => new T.Vector3(PLACES[place][0], y, PLACES[place][1]);

  const layers = {};
  let DRAGON = null, fxTick = null;   // voor de finale (finale.js)

  // 0 · overzicht: genummerde stops + route
  {
    const g = new T.Group(); scene.add(g);
    const order = SLIDES.map(s => s.place === 'thuis' ? 'krook' : s.place);   // volgt de slides (overgeslagen slides vallen weg); slide 2 staat op de kaart bij de Krook
    const pts = order.map(p => at(p, 70));
    const curve = new T.CatmullRomCurve3([at('campus', 70), ...pts], false, 'centripetal');
    g.add(new T.Mesh(new T.TubeGeometry(curve, 200, 2.2, 8), new T.MeshBasicMaterial({ color: C.action, transparent: true, opacity: .55 })));
    const nums = order.map((p, i) => pin(String(i + 1), [pts[i].x, 78, pts[i].z], 'num', () => layers.overview.go?.(i + 1)));
    layers.overview = { g, enter() { g.visible = true; nums.forEach(n => show(n, true)); }, leave() { g.visible = false; nums.forEach(n => show(n, false)); } };
    g.visible = false;
  }

  // mensen en robots zoals op het Stadhuis, voor de kleine scènes (slot, valkuilen)
  const mkHuman = (parent, x, y) => {
    const h = new T.Group(); const body = new T.Mesh(new T.CylinderGeometry(3, 4, 12, 12), mat(C.action)); body.position.y = 6;
    const head = new T.Mesh(new T.SphereGeometry(3.3, 14, 10), mat(0xf4d7c0)); head.position.y = 15; h.add(body, head);
    h.position.set(x, y, 0); parent.add(h); return h;
  };
  const RBs = { body: new T.BoxGeometry(6, 6, 4.4), head: new T.BoxGeometry(5, 4, 4.2), eye: new T.BoxGeometry(1.1, 1.1, .4),
    arm: new T.BoxGeometry(1.4, 4.6, 1.4).translate(0, -2, 0), leg: new T.BoxGeometry(1.8, 3.4, 1.8).translate(0, -1.7, 0),
    ant: new T.CylinderGeometry(.25, .25, 2.6, 6), tip: new T.SphereGeometry(.8, 10, 8), screen: new T.BoxGeometry(3.4, 2.4, .3) };
  const rbM = { shell: mat(0xe8eef2), dark: mat(0x2b3a44), eye: new T.MeshBasicMaterial({ color: 0x7fe3ff }) };
  const mkBot = (parent, x, y, tint) => {
    const r = new T.Group(), part = (geo, m, px, py, pz) => { const o = new T.Mesh(geo, m); o.position.set(px, py, pz); r.add(o); return o; };
    part(RBs.leg, rbM.dark, -1.5, 3.4, 0); part(RBs.leg, rbM.dark, 1.5, 3.4, 0);
    part(RBs.body, mat(tint), 0, 6.4, 0); part(RBs.screen, rbM.eye, 0, 6.8, 2.25);
    const armL = part(RBs.arm, rbM.shell, -3.8, 8.8, 0), armR = part(RBs.arm, rbM.shell, 3.8, 8.8, 0);
    const head = new T.Group(); head.position.y = 11.4; r.add(head); head.add(new T.Mesh(RBs.head, rbM.shell));
    [-1.1, 1.1].forEach(ex => { const e = new T.Mesh(RBs.eye, rbM.eye); e.position.set(ex, .3, 2.15); head.add(e); });
    const ant = new T.Mesh(RBs.ant, rbM.dark); ant.position.y = 3.2; head.add(ant);
    const tip = new T.Mesh(RBs.tip, new T.MeshBasicMaterial({ color: C.warm })); tip.position.y = 4.6; head.add(tip);
    r.position.set(x, y, 0); r.scale.setScalar(1.35); parent.add(r); return { r, head, armL, armR, tip };
  };
  const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), seg = (c, a, b) => sm((c - a) / (b - a));
  const work = (b, on, t) => { const w = on ? Math.sin(t * 14) * .9 : 0; b.armL.rotation.x = w; b.armR.rotation.x = -w; b.head.rotation.y = on ? Math.sin(t * 6) * .3 : 0; };

  // titel · de startplek: hier vertrekken we
  {
    const g = new T.Group(); g.position.copy(at('campus', 0)); scene.add(g);
    const rings = [0, 1].map(() => {
      const m = new T.Mesh(new T.RingGeometry(.9, 1, 96), new T.MeshBasicMaterial({ color: C.action, transparent: true, side: T.DoubleSide, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.y = G + 30; g.add(m); return m;
    });
    const beam = new T.Mesh(new T.CylinderGeometry(2.5, 2.5, 140, 12), new T.MeshBasicMaterial({ color: C.action, transparent: true, opacity: .5, depthWrite: false }));
    beam.position.y = 70; g.add(beam);
    let top;   // bovenaan de straal: een bol, of (TALK.marker = 'hoed') Pierlala's hoed
    if (TALK.marker === 'hoed') { top = buildHat(); top.scale.setScalar(1.7); g.add(top); }
    else { top = new T.Mesh(new T.SphereGeometry(7, 20, 14), mat(C.action, { emissive: C.action, emissiveIntensity: .7 })); g.add(top); }
    top.position.y = 142;
    const p = pin('📍 ' + TALK.homeName, [PLACES.campus[0], 160, PLACES.campus[1]], 'lab purple');
    layers.home = {
      g, enter() { g.visible = true; show(p, true); }, leave() { g.visible = false; show(p, false); },
      tick(t) {
        rings.forEach((r, i) => { const k = (t * .35 + i / 2) % 1; r.scale.setScalar(15 + k * 110); r.material.opacity = (1 - k) * .6; });
        top.position.y = 142 + Math.sin(t * 1.6) * 3; if (TALK.marker === 'hoed') top.rotation.y = t * .8;
      },
    };
    // 7 · slot: terug op de startplek. Stap 1-3: 3 gedachten → bot → lange e-mail → bot → 3 gedachten (dezelfde mensen en robots als op het Stadhuis);
    // stap 4: de straal groeit.
    const sg = new T.Group(); sg.position.set(0, 0, 70); sg.scale.setScalar(2); sg.visible = false; g.add(sg);
    { const pl = new T.Mesh(new T.BoxGeometry(190, 3, 46), mat(C.sky, { transparent: true, opacity: .35 })); pl.position.y = 24; sg.add(pl); }
    const Y = 25.5, AX = [-75, -27, 27, 75];   // mens A, bot A, bot B, mens B
    const hA = mkHuman(sg, AX[0], Y), bA = mkBot(sg, AX[1], Y, C.link), bB = mkBot(sg, AX[2], Y, C.sky), hB = mkHuman(sg, AX[3], Y);
    const thoughts = [0, 1, 2].map(() => { const m = new T.Mesh(new T.BoxGeometry(3.6, 3.6, 3.6), mat(C.action, { emissive: C.action, emissiveIntensity: .5 })); sg.add(m); return m; });
    const pages = Array.from({ length: 11 }, () => { const m = new T.Mesh(new T.BoxGeometry(11, .9, 8), mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: .15 })); sg.add(m); return m; });
    const CYC = 10; let t0 = null, lit = -1;
    function loopTick(t) {
      if (t0 === null) t0 = t;
      const c = (t - t0) % CYC;
      // drie gedachten: boven mens A → naar bot A → weg; bij bot B terug → naar mens B
      thoughts.forEach((m, k) => {
        const off = (k - 1) * 5, bob = Math.sin(t * 2.2 + k) * .8;
        let x, y, sc = 1;
        if (c < 1.6) { x = AX[0] + off; y = Y + 24 + bob; sc = seg(c, 0, .5); }
        else if (c < 3) { const f = seg(c, 1.6, 3); x = AX[0] + off + (AX[1] - AX[0]) * f; y = Y + 24 + Math.sin(f * Math.PI) * 8 - f * 2; }
        else if (c < 3.4) { x = AX[1] + off; y = Y + 22; sc = 1 - seg(c, 3, 3.4); }
        else if (c < 6.9) { x = AX[2]; y = Y + 22; sc = 0; }
        else if (c < 7.3) { x = AX[2] + off; y = Y + 22; sc = seg(c, 6.9, 7.3); }
        else if (c < 8.6) { const f = seg(c, 7.3, 8.6); x = AX[2] + off + (AX[3] - AX[2]) * f; y = Y + 22 + Math.sin(f * Math.PI) * 8 + f * 2; }
        else { x = AX[3] + off; y = Y + 24 + bob; sc = 1 - seg(c, 9.5, 9.95); }
        m.position.set(x, y, 0); m.scale.setScalar(Math.max(sc, 1e-3)); m.rotation.set(t + k, t * .7, 0);
      });
      // de lange e-mail: bot A blaast op tot een stapel bladen, de stapel vliegt naar bot B, die hem samenvat
      pages.forEach((m, k) => {
        const grow = seg(c, 3.2 + k * .09, 3.5 + k * .09), shrink = seg(c, 6 + k * .08, 6.25 + k * .08);
        const f = seg(c, 4.6, 6), x = AX[1] + (AX[2] - AX[1]) * f, y = Y + 22 + k * 1.15 + Math.sin(f * Math.PI) * 10;
        m.position.set(x, y, 0); m.rotation.y = Math.sin(k * 1.3) * .12;
        m.scale.setScalar(Math.max(grow * (1 - shrink), 1e-3));
      });
      // bots werken (armen) als ze aan het opblazen of samenvatten zijn
      [[bA, 3, 4.6], [bB, 6, 7.2]].forEach(([b, a, e]) => {
        const on = c > a && c < e, w = on ? Math.sin(t * 14) * .9 : 0;
        b.armL.rotation.x = w; b.armR.rotation.x = -w; b.head.rotation.y = on ? Math.sin(t * 6) * .3 : 0;
        b.tip.material.color.setHex(on && Math.sin(t * 20) > 0 ? 0xffffff : C.warm);
      });
      hA.rotation.y = Math.sin(t * .6) * .4; hB.rotation.y = c > 8.6 ? Math.sin(t * 5) * .5 : Math.sin(t * .6 + 1) * .4;   // mens B: en nu?
      // paneel: het woord dat nu in beeld is, oplichten
      const now = c < 3.3 ? 0 : c < 6.6 ? 1 : 2;
      if (now !== lit) { lit = now; document.querySelectorAll('#panel .loop span').forEach((el, k) => el.classList.toggle('lit', k === now)); }
    }
    layers.slot = {
      g, enter() { layers.home.enter(); },
      leave() { layers.home.leave(); sg.visible = false; t0 = null; lit = -1; gsap.killTweensOf([beam.scale, beam.position, top.material]); beam.scale.y = 1; beam.position.y = 70; top.material.emissiveIntensity = .7; },
      step(s) {
        const on = s >= 1 && s <= 3; if (on && !sg.visible) { t0 = null; lit = -1; } sg.visible = on;
        if (!on) { lit = -1; document.querySelectorAll('#panel .loop span').forEach(el => el.classList.remove('lit')); }
        const k = s >= 4 ? 2.6 : 1;
        gsap.to(beam.scale, { y: k, duration: 1.6, ease: 'power3.out' });
        gsap.to(beam.position, { y: 70 * k, duration: 1.6, ease: 'power3.out' });
        gsap.to(top.material, { emissiveIntensity: s >= 4 ? 1.4 : .7, duration: 1.2 });
      },
      tick(t) { layers.home.tick(t); top.position.y = beam.position.y * 2 + 2 + Math.sin(t * 1.6) * 3; if (sg.visible) loopTick(t); },
    };
    g.visible = false;
  }

  // 1 · Belfort: wake-upcall, schokgolven en drie realiteiten
  {
    const g = new T.Group(); g.position.copy(at('belfort', 0)); scene.add(g);
    const rings = [0, 1, 2].map(() => {
      const m = new T.Mesh(new T.RingGeometry(.92, 1, 96), new T.MeshBasicMaterial({ color: C.sky, transparent: true, side: T.DoubleSide, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.y = 96; g.add(m); return m;
    });
    // drie draken in plaats van bollen; valt terug op een bol als dragon.stl ontbreekt
    const dragon = await loadSTL('dragon.stl', 46).catch(e => (console.warn('dragon.stl', e), null));
    DRAGON = dragon;
    const orbs = [C.red, C.warm, C.action].map((c, i) => {
      const mt = mat(c, { emissive: c, emissiveIntensity: .25, vertexColors: !!dragon });
      const inner = new T.Group(), wings = [];
      if (dragon) {
        inner.add(new T.Mesh(dragon.body, mt));
        // vleugels hangen aan een scharnier langs de flank van het lijf (lokale X-as)
        for (const [geo, side] of [[dragon.left, 1], [dragon.right, -1]]) {
          const hinge = new T.Group(); hinge.position.set(0, dragon.hinge.y, side * dragon.hinge.z);
          hinge.add(new T.Mesh(geo, mt)); hinge.userData.side = side; inner.add(hinge); wings.push(hinge);
        }
      } else inner.add(new T.Mesh(new T.IcosahedronGeometry(9, 2), mt));
      const m = new T.Group(); m.add(inner); m.userData.inner = inner; m.userData.wings = wings;
      m.scale.setScalar(.001); g.add(m); return m;
    });
    const labels = ['Snellere dreigingen', 'Shadow AI', 'Budgetdruk'].map((t, i) => pin(t, [0, 0, 0], ['red', 'warm', 'purple'][i] + ' lab'));
    let t0 = 0, active = 0;

    // vuur: voxelblokjes uit de bek, geel -> oranje -> rood -> rook
    const FIRE = 1100, fire = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffffff }), FIRE);
    fire.instanceMatrix.setUsage(T.DynamicDrawUsage); fire.frustumCulled = false; g.add(fire);
    const parts = Array.from({ length: FIRE }, () => ({ life: 0, age: 1, p: new T.Vector3(), v: new T.Vector3(), s: 1 }));
    const fireCols = [new T.Color(0xfff3a0), new T.Color(0xffb020), new T.Color(0xff4a12), new T.Color(0x5a4a44)];
    const fc = new T.Color(), fd = new T.Object3D(), mouth = dragon?.mouth || new T.Vector3(9, 0, 0);
    const MW = new T.Vector3(), FW = new T.Vector3(); let nextPart = 0, lastT = 0;
    function emit(o, n) {
      const inner = o.userData.inner; inner.updateWorldMatrix(true, false);
      MW.copy(mouth).applyMatrix4(inner.matrixWorld); g.worldToLocal(MW);
      FW.set(1, 0, 0).transformDirection(inner.matrixWorld);
      for (let j = 0; j < n; j++) {
        const q = parts[nextPart = (nextPart + 1) % FIRE];
        q.p.copy(MW); q.age = 0; q.life = 1 + Math.random() * .7; q.s = 1.6 + Math.random() * 1.8;
        q.v.copy(FW).multiplyScalar(75 + Math.random() * 35).add({ x: (Math.random() - .5) * 18, y: (Math.random() - .4) * 14, z: (Math.random() - .5) * 18 });
      }
    }
    function tickFire(t, dt) {
      orbs.forEach((o, i) => {
        if (o.scale.x < .6) return;
        const ph = (t * .4 + i * .37) % 1;                  // elke 2,5 s een stoot van ~0,9 s
        if (ph < .36) emit(o, Math.ceil(dt * 200));
      });
      for (let j = 0; j < FIRE; j++) {
        const q = parts[j];
        if (q.age < q.life) {
          q.age += dt; const k = Math.min(1, q.age / q.life);
          q.v.multiplyScalar(1 - dt * 1.3); q.v.y += dt * 12;  // afremmen en opstijgen
          q.p.addScaledVector(q.v, dt);
          const sz = q.s * (k < .2 ? .7 + k * 10 : 2.7 * (1 - k) + .3);
          fd.position.copy(q.p); fd.rotation.set(0, 0, 0); fd.scale.setScalar(sz);
          const c = k * 3, a = Math.min(2, Math.floor(c)); fc.copy(fireCols[a]).lerp(fireCols[a + 1], c - a);
          fire.setColorAt(j, fc);
        } else { fd.scale.setScalar(0); }
        fd.updateMatrix(); fire.setMatrixAt(j, fd.matrix);
      }
      fire.instanceMatrix.needsUpdate = true; if (fire.instanceColor) fire.instanceColor.needsUpdate = true;
    }
    layers.wakeup = {
      g, enter() { g.visible = true; t0 = clock.elapsedTime; },
      step(s) {
        orbs.forEach((o, i) => { gsap.to(o.scale, { x: s > i ? 1 : .001, y: s > i ? 1 : .001, z: s > i ? 1 : .001, duration: .7, ease: 'back.out(2)' }); show(labels[i], s > i); });
        active = s;
      },
      leave() { g.visible = false; labels.forEach(l => show(l, false)); },
      tick(t) {
        rings.forEach((r, i) => { const k = ((t - t0) * .45 + i / 3) % 1; r.scale.setScalar(20 + k * 260); r.material.opacity = (1 - k) * .55; });
        orbs.forEach((o, i) => {
          const a = t * .35 + i * Math.PI * 2 / 3, R = 85;
          o.position.set(Math.cos(a) * R, 82 + Math.sin(t * 1.3 + i) * 6, Math.sin(a) * R);
          o.rotation.set(0, -a + DRAGON_YAW, 0);                       // neus langs de baan
          o.userData.inner.rotation.x = .35 + Math.sin(t * 2 + i) * .08;  // licht hellen in de bocht
          // vleugelslag: ~0,8 slagen per seconde, elke draak in een eigen ritme; het lijf deint mee
          const flap = Math.sin(t * 5 + i * 2.1);
          o.userData.wings.forEach(w => { w.rotation.x = -w.userData.side * (.12 + flap * .6); });
          o.userData.inner.position.y = -flap * 1.4;
          labels[i].pos.copy(o.position).add(g.position).setY(o.position.y + 16);
        });
        const dt = Math.min(.05, Math.max(0, t - lastT)); lastT = t; tickFire(t, dt);
      },
    };
    g.visible = false;
  }

  // 2 · twee zwevende schermen: thuis (stap 0-2) en De Krook (stap 3-6)
  {
    const g = new T.Group(); scene.add(g);
    const load = (u, label) => {
      if (!u) {   // geen beeld opgegeven: een stille plaatshouder
        const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360; const x = cv.getContext('2d');
        x.fillStyle = '#1a1f24'; x.fillRect(0, 0, 640, 360); x.fillStyle = '#409ec6'; x.font = '700 54px Fira, sans-serif'; x.textAlign = 'center'; x.fillText(label, 320, 200);
        const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
      }
      const x = new T.TextureLoader().load(u); x.colorSpace = T.SRGBColorSpace; return x;
    };
    const tex = load(TALK.screens?.[0], 'Scherm 1'), tex2 = load(TALK.screens?.[1], 'Scherm 2');
    function screenAt(place, map) {
      const h = new T.Group(); h.position.copy(at(place, 0)); g.add(h);
      const screen = new T.Mesh(new T.PlaneGeometry(160, 90), new T.MeshBasicMaterial({ map, side: T.DoubleSide }));
      screen.position.set(0, 95, 0); screen.rotation.y = .55; h.add(screen);
      const frame = new T.Mesh(new T.BoxGeometry(168, 98, 3), mat(0x1a1f24)); frame.position.copy(screen.position); frame.rotation.copy(screen.rotation); frame.translateZ(-2); h.add(frame);
      const beam = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 50, 8), mat(0x1a1f24)); beam.position.set(0, 30, 0); h.add(beam);
      return { h, screen };
    }
    const home = screenAt('thuis', tex), krook = screenAt('krook', tex2);
    const pHome = pin('Hier gebouwd · één avond, 76 minuten', [PLACES.thuis[0], 150, PLACES.thuis[1]], 'lab purple');
    const pKrook = pin('Supportshift · 10/10', [PLACES.krook[0], 150, PLACES.krook[1]], 'lab green');
    // dezelfde twee schermen, twee slides: thuis en De Krook
    const scherm = (label, ander) => ({
      g, enter() { g.visible = true; show(label, true); show(ander, false); },
      leave() { g.visible = false; show(label, false); },
      tick(t) { home.h.position.y = krook.h.position.y = Math.sin(t * .8) * 3; },
    });
    layers.praktijk = scherm(pHome, pKrook);
    layers.support = scherm(pKrook, pHome);
    g.visible = false;
  }

  // 3 · Graslei: de leveringsketen als vijf blokken langs de gildehuizen
  {
    const g = new T.Group(); scene.add(g);
    const names = ['Behoefte', 'Analyse', 'Architectuur & security', 'Bouw', 'Beheer'];
    const len = [15, 20, 20, 35, 10];   // hypothetische verdeling, totaal 100
    const cols = [C.sky, C.link, C.action, C.warm, C.green];
    const z0 = -320; let z = z0;
    const blocks = names.map((n, i) => {
      const L = len[i] * 2.6;
      const m = new T.Mesh(new T.BoxGeometry(26, 26, 1), mat(cols[i], { emissive: cols[i], emissiveIntensity: .15 }));
      m.scale.z = L; m.position.set(-250, 58, z + L / 2); g.add(m); z += L + 6; return m;
    });
    const labels = names.map((n, i) => { const p = pin(n, [0, 0, 0], 'lab wrap'); p.below = i % 2 === 1; return p; });   // om en om boven en onder: past ook als Bouw krimpt
    function layout(shrink) {
      let z = z0;
      blocks.forEach((b, i) => {
        const L = (i === 3 && shrink ? 7 : len[i]) * 2.6;
        gsap.to(b.scale, { z: L, duration: 1.4, ease: 'power3.inOut' });
        gsap.to(b.position, { z: z + L / 2, duration: 1.4, ease: 'power3.inOut' });
        z += L + 6;
      });
    }
    layers.keten = {
      g, enter() { g.visible = true; labels.forEach(l => show(l, true)); },
      step(s) {
        layout(s >= 1);
        const el = document.getElementById('lead-time');
        if (el) { const o = { v: +el.textContent }; gsap.to(o, { v: s >= 1 ? 72 : 100, duration: 1.4, ease: 'power3.inOut', onUpdate: () => el.textContent = Math.round(o.v) }); }
        blocks.forEach((b, i) => { b.material.emissiveIntensity = s === 2 && i !== 3 ? .55 : .15; });
      },
      leave() { g.visible = false; labels.forEach(l => show(l, false)); },
      tick() { blocks.forEach((b, i) => labels[i].pos.set(b.position.x, b.position.y + (labels[i].below ? -20 : 20), b.position.z)); },
    };
    g.visible = false;
  }

  // 4 · Dubbel parcours: lange escalatieroute tegenover de directe route
  {
    const g = new T.Group(); scene.add(g);
    const A = at('michiel', 48), B = at('gravensteen', 48);
    const longPts = [A, new T.Vector3(-150, 48, -40), new T.Vector3(-60, 48, -150), new T.Vector3(-170, 48, -250), new T.Vector3(-110, 48, -360), new T.Vector3(-200, 48, -440), B];
    const longC = new T.CatmullRomCurve3(longPts, false, 'centripetal');
    const shortC = new T.CatmullRomCurve3([A, new T.Vector3(-300, 60, -210), B]);
    const tube = (c, col) => new T.Mesh(new T.TubeGeometry(c, 240, 3, 8), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .8 }));
    const tl = tube(longC, C.red), ts = tube(shortC, C.green); g.add(tl, ts);
    const gates = ['Google', 'Ticket', '1e lijn', '2e lijn', '3e lijn', 'Ontwikkelaars'];
    const gatePins = gates.map((n, i) => { const p = longC.getPoint((i + 1) / (gates.length + 1)); const post = new T.Mesh(new T.CylinderGeometry(4, 4, 30, 10), mat(C.red)); post.position.copy(p).setY(p.y - 15); g.add(post); return pin(n, [p.x, p.y + 18, p.z], 'red'); });
    const directPins = [['Broncode', .35], ['Installatie', .7]].map(([n, k]) => { const p = shortC.getPoint(k); return pin(n, [p.x, p.y + 18, p.z], 'green'); });
    const runner = (col) => { const m = new T.Mesh(new T.SphereGeometry(8, 20, 14), mat(col, { emissive: col, emissiveIntensity: .6 })); g.add(m); return m; };
    const rl = runner(C.red), rs = runner(C.green);
    const end = pin('Gravensteen · oorzaak gevonden', [B.x, B.y + 40, B.z], 'lab green');
    // stap 1-3: de twee sporen als parallelle banen van de brug naar het Gravensteen (stap 2-3); de race komt pas in stap 4
    const race3d = [...g.children];
    const lanes = new T.Group(); g.add(lanes);
    const dir = new T.Vector3().subVectors(B, A).setY(0).normalize(), side = new T.Vector3(-dir.z, 0, dir.x);
    const lane = (off, col) => {
      const c = new T.CatmullRomCurve3([A.clone().addScaledVector(side, off), new T.Vector3().lerpVectors(A, B, .5).addScaledVector(side, off * 1.6).setY(62), B.clone().addScaledVector(side, off)]);
      lanes.add(new T.Mesh(new T.TubeGeometry(c, 120, 4, 10), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .85 })));
      return c;
    };
    const l1 = lane(-34, C.action), l2 = lane(34, C.sky);
    const p1 = pin('Spoor 1 · Zelf iets uitproberen', (v => [v.x, v.y + 22, v.z])(l1.getPoint(.5)), 'lab purple');
    const p2 = pin('Spoor 2 · Voortbouwen op open source', (v => [v.x, v.y + 22, v.z])(l2.getPoint(.5)), 'lab');
    const st = { l: 0, s: 0 }; let race;
    function showRace(on) { race3d.forEach(o => o.visible = on); gatePins.concat(directPins).forEach(p => show(p, on)); }
    const place = () => { rl.position.copy(longC.getPoint(st.l)); rs.position.copy(shortC.getPoint(st.s)); };
    layers.parcours = {
      g, enter() { g.visible = true; st.l = st.s = 0; place(); },
      step(s) {
        const RACE = 4;                       // stap waarop de race start
        const lanesOn = s >= 1 && s < RACE;
        lanes.visible = lanesOn; show(p1, lanesOn); show(p2, lanesOn);
        showRace(s >= RACE);
        if (s >= RACE && !race) {
          race = gsap.timeline({ onUpdate: place })
            .to(st, { s: 1, duration: 2.4, ease: 'power2.inOut' }, 0)
            .add(() => show(end, true), 2.4)
            .to(st, { l: 1, duration: 9, ease: 'none' }, 0);
        }
        if (s < RACE) { race?.kill(); race = null; st.l = st.s = 0; place(); show(end, false); }
      },
      leave() { g.visible = false; race?.kill(); race = null; showRace(false); show(p1, false); show(p2, false); show(end, false); },
    };
    g.visible = false;
  }

  // 5 · Stadhuis: uitvoering (agents) onder, richting (mensen) boven; stap 3 vallende specs, stap 4 robots
  {
    const g = new T.Group(); g.position.copy(at('stadhuis', 0)); scene.add(g);
    const plate = (y, col, op) => { const m = new T.Mesh(new T.BoxGeometry(170, 3, 110), mat(col, { transparent: true, opacity: op })); m.position.y = y; g.add(m); return m; };
    plate(62, C.sky, .35); plate(112, C.action, .3);
    const agentGeo = new T.BoxGeometry(5, 5, 5), agents = new T.InstancedMesh(agentGeo, mat(C.link, { emissive: C.sky, emissiveIntensity: .4 }), 48);
    g.add(agents);
    const humans = [];
    for (let i = 0; i < 5; i++) {
      const h = new T.Group(); const body = new T.Mesh(new T.CylinderGeometry(3, 4, 12, 12), mat(C.action)); body.position.y = 6;
      const head = new T.Mesh(new T.SphereGeometry(3.3, 14, 10), mat(0xf4d7c0)); head.position.y = 15; h.add(body, head);
      h.position.set(-60 + i * 30, 114, (i % 2 ? 18 : -18)); g.add(h); humans.push(h);
    }
    const pTop = pin('Richting & verantwoordelijkheid · mensen', [34, 150, -96], 'lab purple');
    const pBot = pin('Uitvoering · agents', [34 - 70, 72, -96 + 60], 'lab');
    const lines = new T.Group(); g.add(lines);
    for (let i = 0; i < 5; i++) { const l = new T.Mesh(new T.CylinderGeometry(.6, .6, 48, 6), new T.MeshBasicMaterial({ color: C.action, transparent: true, opacity: .45 })); l.position.set(-60 + i * 30, 88, (i % 2 ? 18 : -18)); lines.add(l); }
    const dummy = new T.Object3D();

    // stap 3 (voorkant): mensen geven elkaar documenten en specs door, die naar beneden vallen
    const pageTex = (() => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 84; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 84); x.fillStyle = '#0071a1'; x.fillRect(8, 8, 34, 6);
      x.fillStyle = '#9aa7b0'; for (let y = 22; y < 78; y += 8) x.fillRect(8, y, y % 16 ? 48 : 36, 3);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
    })();
    const doneTex = (() => {                                // hetzelfde blad, met een groen vinkje van de robots
      const c = document.createElement('canvas'); c.width = 64; c.height = 84; const x = c.getContext('2d');
      x.drawImage(pageTex.image, 0, 0); x.strokeStyle = '#1f9d6b'; x.lineWidth = 7; x.lineCap = 'round';
      x.beginPath(); x.moveTo(30, 58); x.lineTo(40, 70); x.lineTo(58, 40); x.stroke();
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
    })();
    const docs = [], hp = i => new T.Vector3(-60 + i * 30, 132, i % 2 ? 18 : -18);
    for (let i = 0; i < 12; i++) {
      const d = new T.Mesh(new T.PlaneGeometry(9, 12), new T.MeshBasicMaterial({ map: pageTex, side: T.DoubleSide, transparent: true }));
      d.visible = false; g.add(d); docs.push({ d, a: i % 5, b: (i % 5 + 1 + (i % 3)) % 5, off: i * .37, spin: (i % 2 ? 1 : -1) * (2 + (i % 4)) });
    }
    let docsOn = false, docsT0 = 0;

    // stap 4 (achterkant): de agentblokjes worden kleine robots die op het uitvoeringsplateau aan het werk gaan
    const RB = {
      body: new T.BoxGeometry(6, 6, 4.4), head: new T.BoxGeometry(5, 4, 4.2), eye: new T.BoxGeometry(1.1, 1.1, .4),
      arm: new T.BoxGeometry(1.4, 4.6, 1.4).translate(0, -2, 0), leg: new T.BoxGeometry(1.8, 3.4, 1.8).translate(0, -1.7, 0), ant: new T.CylinderGeometry(.25, .25, 2.6, 6), tip: new T.SphereGeometry(.8, 10, 8),
      screen: new T.BoxGeometry(3.4, 2.4, .3),
    };
    const rbMat = { shell: mat(0xe8eef2), dark: mat(0x2b3a44), eye: new T.MeshBasicMaterial({ color: 0x7fe3ff }), tip: new T.MeshBasicMaterial({ color: C.warm }) };
    const tints = [C.link, C.sky, C.green, C.action].map(c => mat(c));
    const robotsG = new T.Group(); robotsG.visible = false; g.add(robotsG);
    const robots = [];
    for (let i = 0; i < 20; i++) {
      const r = new T.Group(), part = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); r.add(o); return o; };
      const legL = part(RB.leg, rbMat.dark, -1.5, 3.4, 0), legR = part(RB.leg, rbMat.dark, 1.5, 3.4, 0);
      part(RB.body, tints[i % 4], 0, 6.4, 0); part(RB.screen, rbMat.eye, 0, 6.8, 2.25);
      const armL = part(RB.arm, rbMat.shell, -3.8, 8.8, 0), armR = part(RB.arm, rbMat.shell, 3.8, 8.8, 0);
      const head = new T.Group(); head.position.y = 11.4; r.add(head);
      head.add(new T.Mesh(RB.head, rbMat.shell));
      [-1.1, 1.1].forEach(x => { const e = new T.Mesh(RB.eye, rbMat.eye); e.position.set(x, .3, 2.15); head.add(e); });
      const ant = new T.Mesh(RB.ant, rbMat.dark); ant.position.y = 3.2; head.add(ant);
      const tip = new T.Mesh(RB.tip, rbMat.tip); tip.position.y = 4.6; head.add(tip);
      const col = i % 5, row = Math.floor(i / 5);
      robotsG.add(r);
      robots.push({ r, head, tip, armL, armR, legL, legR, cx: -64 + col * 32, cz: -36 + row * 24, rad: 5 + (i % 3) * 2.5, sp: (.5 + (i % 4) * .12) * (i % 2 ? 1 : -1), ph: i * 1.7, drop: { y: 0, s: 1 } });
    }
    // emmerketting: vijf robots vooraan vangen de vallende bladen en geven ze door naar een stapel
    const BX = [-56, -28, 0, 28, 56], BZ = 44, PILE = new T.Vector3(80, 64.5, BZ), HOP = .42;
    robots.slice(15).forEach((b, j) => { b.brig = true; b.cx = BX[j]; b.cz = BZ; b.rad = 0; });
    const pile = new T.InstancedMesh(new T.BoxGeometry(9, .7, 12), mat(0xffffff), 70); pile.count = 0; g.add(pile);
    const doneTop = new T.Mesh(new T.PlaneGeometry(9, 12), new T.MeshBasicMaterial({ map: doneTex })); doneTop.rotation.x = -Math.PI / 2; doneTop.visible = false; g.add(doneTop);
    function addToPile() {
      if (pile.count >= 36) return;                     // niet tot in het mensenplateau
      const k = pile.count++; dummy.position.set(PILE.x + Math.sin(k * 2.3) * .8, PILE.y + k * .7, PILE.z + Math.cos(k * 1.7) * .8);
      dummy.rotation.set(0, Math.sin(k * 3.1) * .25, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); pile.setMatrixAt(k, dummy.matrix); pile.instanceMatrix.needsUpdate = true;
      doneTop.visible = true; doneTop.position.set(dummy.position.x, dummy.position.y + .4, dummy.position.z); doneTop.rotation.z = -dummy.rotation.y;
    }
    const work = docs.map((o, i) => ({ o, ph: 'wait', t0: i * .55 }));   // toestand per blad in stap 4
    let workT0 = 0;
    const sw = { cubes: 1 };      // schaal van de oude agentblokjes (wolk), krimpt als de aliens landen
    let botsOn = false;

    layers.rollen = {
      g, enter() { g.visible = true; show(pTop, true); show(pBot, true); },
      step(s) {
        lines.visible = s >= 1;
        const d = s === 3;
        if (d && !docsOn) docsT0 = performance.now() / 1000;
        docsOn = d; if (!d) docs.forEach(o => o.d.visible = false);
        const v = s >= 4;
        if (v && !botsOn) { workT0 = performance.now() / 1000 + 1.6; work.forEach((w, i) => { w.ph = 'wait'; w.t0 = i * .55; w.o.d.material.map = pageTex; }); pile.count = 0; doneTop.visible = false; }
        if (!v) { pile.count = 0; doneTop.visible = false; }
        if (v !== botsOn) {
          botsOn = v; gsap.killTweensOf(sw); robots.forEach(b => gsap.killTweensOf(b.drop));
          if (v) {
            robotsG.visible = true; gsap.to(sw, { cubes: 0, duration: .6 });
            robots.forEach((b, i) => {                  // uit het niets, net onder het mensenplateau
              const delay = .25 + i * .06; b.drop.y = 30; b.drop.s = 0; b.r.scale.setScalar(0);
              gsap.to(b.drop, { s: 1, duration: .3, delay, ease: 'back.out(2.5)' });
              gsap.to(b.drop, { y: 0, duration: .9, delay: delay + .15, ease: 'bounce.out' });
            });
          } else { robotsG.visible = false; sw.cubes = 1; }
        }
      },
      leave() { g.visible = false; show(pTop, false); show(pBot, false); docsOn = false; docs.forEach(o => o.d.visible = false); botsOn = false; robotsG.visible = false; sw.cubes = 1; pile.count = 0; doneTop.visible = false; },
      tick(t) {
        if (docsOn) {
          const now = performance.now() / 1000 - docsT0;
          docs.forEach(o => {
            const u = now - o.off; if (u < 0) { o.d.visible = false; return; }
            const q = u % 3.8, A = hp(o.a), B = hp(o.b); o.d.visible = true;
            if (q < 1.3) {                                     // doorgeven: boog van mens a naar mens b
              const k = q / 1.3; o.d.position.lerpVectors(A, B, k); o.d.position.y += Math.sin(k * Math.PI) * 20;
              o.d.rotation.set(-.3, k * 3, Math.sin(k * 6) * .2); o.d.material.opacity = 1;
            } else {                                           // en weer naar beneden: tuimelend vallen
              const f = q - 1.3, side = o.b % 2 ? 1 : -1;
              o.d.position.set(B.x + f * 6 * side, B.y - 22 * f * f, B.z + f * 14 * side);
              o.d.rotation.set(f * o.spin, f * 1.7, f * o.spin * .6); o.d.material.opacity = Math.max(0, 1 - Math.max(0, f - 1.6) / .9);
            }
          });
        }
        const busy = [0, 0, 0, 0, 0];                              // welke ketting-robot heeft nu een blad vast
        if (botsOn) {
          const now = performance.now() / 1000 - workT0;
          work.forEach((w, i) => {
            const o = w.o, d = o.d, A = hp(o.a), B = hp(o.b), m = d.material;
            if (w.ph === 'wait') { d.visible = false; if (now >= w.t0) { w.ph = 'toss'; w.s = now; m.map = pageTex; m.needsUpdate = true; } return; }
            const q = now - w.s; d.visible = true; m.opacity = 1;
            if (w.ph === 'toss') {                               // mensen gooien het blad nog altijd naar elkaar
              const k = Math.min(1, q / 1.3); d.position.lerpVectors(A, B, k); d.position.y += Math.sin(k * Math.PI) * 20; d.rotation.set(-.3, k * 3, Math.sin(k * 6) * .2);
              if (k >= 1) { w.ph = 'fall'; w.s = now; w.k = BX.reduce((bi, x, j) => Math.abs(x - B.x) < Math.abs(BX[bi] - B.x) ? j : bi, 0); }
            } else if (w.ph === 'fall') {                        // ... en het valt, recht in de armen van een robot
              const k = Math.min(1, q / .9), e = k * k; d.position.set(B.x + (BX[w.k] - B.x) * k, B.y + (79 - B.y) * e, B.z + (BZ - B.z) * k);
              d.rotation.set(k * o.spin, k * 2, 0);
              if (k >= 1) { w.ph = 'hop'; w.s = now; }
            } else if (w.ph === 'hop') {                         // doorgeven naar rechts, robot na robot
              const last = w.k === BX.length - 1, k = Math.min(1, q / HOP);
              const x0 = BX[w.k], x1 = last ? PILE.x : BX[w.k + 1], y1 = last ? PILE.y + pile.count * .7 + .5 : 79;
              if (k < .35) { busy[w.k] = 1; d.position.set(x0, 79, BZ); d.rotation.set(-.2, 0, 0); }   // even vasthouden
              else { const h = (k - .35) / .65; d.position.set(x0 + (x1 - x0) * h, 79 + (y1 - 79) * h + Math.sin(h * Math.PI) * 9, BZ); d.rotation.set(-.2 - (last ? h * 1.37 : Math.sin(h * Math.PI) * .6), 0, h * (last ? 0 : 6.28));
                if (last && h > .3 && m.map !== doneTex) { m.map = doneTex; m.needsUpdate = true; } }   // de laatste zet er een vinkje op
              if (k >= 1) { if (last) { addToPile(); w.ph = 'wait'; w.t0 = now + .3 + (i % 4) * .4; d.visible = false; } else { w.k++; w.s = now; } }
            }
          });
        }
        if (robotsG.visible) robots.forEach((b, i) => {        // rondlopen, met zwaaiende armen en benen
          b.r.scale.setScalar(b.drop.s);
          if (b.brig) {                                          // kettingrobots staan stil, armen omhoog bij een blad
            const j = i - 15, up = busy[j];
            b.r.position.set(b.cx, 63.5 + b.drop.y + (up ? .8 : 0), b.cz); b.r.rotation.y = .5;
            b.armL.rotation.x = b.armR.rotation.x = up ? -2.9 : Math.sin(t * 2 + j) * .1; b.legL.rotation.x = b.legR.rotation.x = 0;
            b.head.rotation.y = Math.sin(t * 1.3 + i) * .2; b.tip.scale.setScalar(up ? 1.6 : 1); return;
          }
          const a = t * b.sp + b.ph, w = Math.sin(t * 7 + i) * .55;
          b.r.position.set(b.cx + Math.cos(a) * b.rad, 63.5 + b.drop.y + Math.abs(Math.sin(t * 7 + i)) * .5, b.cz + Math.sin(a) * b.rad);
          b.r.rotation.y = -a + (b.sp > 0 ? 0 : Math.PI);
          b.legL.rotation.x = w; b.legR.rotation.x = -w; b.armL.rotation.x = -w * .8; b.armR.rotation.x = w * .8;
          b.head.rotation.y = Math.sin(t * 1.3 + i) * .35;
          b.tip.scale.setScalar(Math.sin(t * 5 + i * 2) > .6 ? 1.4 : 1);
        });
        for (let i = 0; i < 48; i++) {
          const a = t * (.4 + (i % 5) * .08) + i * 2.1;
          dummy.position.set(Math.cos(a) * (30 + (i % 7) * 7), 67, Math.sin(a * 1.3) * (18 + (i % 4) * 8));
          dummy.rotation.set(t + i, t * .7, 0); dummy.scale.setScalar(sw.cubes + 1e-3); dummy.updateMatrix(); agents.setMatrixAt(i, dummy.matrix);
        }
        agents.instanceMatrix.needsUpdate = true;
        humans.forEach((h, i) => { h.rotation.y = Math.sin(t * .6 + i) * .6; });
      },
    };
    g.visible = false;
  }

  // 6 · Vrijdagmarkt: vier stapstenen en bakens voor voorstellen uit de zaal
  {
    const g = new T.Group(); g.position.copy(at('vrijdagmarkt', 0)); scene.add(g);
    const names = ['Kiezen', 'Beproeven', 'Meten', 'Beslissen'];
    const stones = names.map((n, i) => { const m = new T.Mesh(new T.CylinderGeometry(15, 17, 8, 28), mat(0xd5e3e9, { emissive: C.action, emissiveIntensity: 0 })); m.position.set(-75 + i * 50, 30 + i * 6, 20); g.add(m); return m; });
    const sp = names.map((n, i) => pin(`${i + 1} · ${n}`, [93 - 75 + i * 50, 50 + i * 6, -300 + 20], 'lab'));
    const beacons = new T.Group(); g.add(beacons);
    const beaconPins = [];
    layers.proef = {
      g, enter() { g.visible = true; sp.forEach(p => show(p, true)); beaconPins.forEach(p => show(p, true)); },
      step(s) {
        stones.forEach((st, i) => gsap.to(st.material, { emissiveIntensity: s >= 1 ? .6 : 0, delay: s >= 1 ? i * .45 : 0, duration: .5 }));
        document.querySelectorAll('#four div').forEach((d, i) => setTimeout(() => d.classList.toggle('lit', s >= 1), s >= 1 ? i * 450 : 0));
      },
      setCandidates(list) {
        beacons.clear(); beaconPins.splice(0).forEach(p => { p.el.remove(); pins.splice(pins.indexOf(p), 1); });
        list.forEach((name, i) => {
          const a = i * 2.4, r = 55 + (i % 3) * 22, x = Math.cos(a) * r, z = -40 + Math.sin(a) * r * .7;
          const beam = new T.Mesh(new T.CylinderGeometry(2.5, 2.5, 120, 10), new T.MeshBasicMaterial({ color: C.action, transparent: true, opacity: .55, depthWrite: false }));
          beam.position.set(x, 60, z); beacons.add(beam);
          const top = new T.Mesh(new T.SphereGeometry(6, 16, 12), mat(C.action, { emissive: C.action, emissiveIntensity: .7 })); top.position.set(x, 122, z); beacons.add(top);
          beam.scale.y = .01; gsap.to(beam.scale, { y: 1, duration: .9, ease: 'power3.out' });
          const p = pin(name, [93 + x, 132, -300 + z], 'purple'); beaconPins.push(p); show(p, g.visible);
        });
      },
      leave() { g.visible = false; sp.forEach(p => show(p, false)); beaconPins.forEach(p => show(p, false)); },
      tick(t) { beacons.children.forEach((b, i) => { if (b.geometry.type === 'SphereGeometry') b.position.y = 122 + Math.sin(t * 2 + i) * 3; }); },
    };
    g.visible = false;
  }

  // 6 · Twee valkuilen (Vrijdagmarkt). Stap 1: geen 'trust the bot' — een agent bouwt, een tweede test, een andere LLM evalueert,
  // afgekeurd werk gaat terug. Stap 2: de doorman fallacy — de tickets gaan naar een robot, de taken die niemand benoemt lichten op.
  {
    const P = PLACES.vrijdagmarkt, S = 2, wp = (x, y, z = 0) => [P[0] + x * S, y * S, P[1] + z * S];
    const g = new T.Group(); g.position.set(P[0], 0, P[1]); g.scale.setScalar(S); scene.add(g);
    { const pl = new T.Mesh(new T.BoxGeometry(180, 3, 46), mat(C.sky, { transparent: true, opacity: .35 })); pl.position.y = 24; g.add(pl); }
    const Y = 25.5;
    // stap 1
    const s1 = new T.Group(); g.add(s1);
    const X1 = [-62, -12, 38, 72];   // bouwer, tester, evaluator, stapel
    const builder = mkBot(s1, X1[0], Y, C.link), tester = mkBot(s1, X1[1], Y, C.sky), judge = mkBot(s1, X1[2], Y, C.action);
    const pageMat = mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: .15 });
    const page = new T.Mesh(new T.BoxGeometry(8, 1, 6), pageMat); s1.add(page);
    const stack = Array.from({ length: 8 }, (_, i) => { const m = new T.Mesh(new T.BoxGeometry(8, .9, 6), mat(0xffffff)); m.position.set(X1[3], Y + .5 + i * 1, 0); m.visible = false; s1.add(m); return m; });
    const check = new T.Mesh(new T.SphereGeometry(2.2, 14, 10), new T.MeshBasicMaterial({ color: C.green })); check.position.set(X1[3], Y + 14, 0); s1.add(check);
    const p1 = [pin('Agent bouwt', wp(X1[0], 52), 'lab'), pin('Tests', wp(X1[1], 52), 'lab'), pin('Andere LLM evalueert', wp(X1[2], 52), 'lab purple')];
    // stap 2
    const s2 = new T.Group(); g.add(s2);
    const door = new T.Group(); door.position.set(-30, Y, -10); s2.add(door);
    [[-9, 13, .8], [9, 13, .8]].forEach(([x, y]) => { const m = new T.Mesh(new T.BoxGeometry(2, 26, 2), mat(0x8a6a4a)); m.position.set(x, y, 0); door.add(m); });
    { const m = new T.Mesh(new T.BoxGeometry(20, 2, 2), mat(0x8a6a4a)); m.position.set(0, 27, 0); door.add(m); }
    { const m = new T.Mesh(new T.BoxGeometry(16, 24, .6), mat(0x9fd3e8, { transparent: true, opacity: .45 })); m.position.set(0, 12, 0); door.add(m); }
    const desk = mkHuman(s2, -30, Y); desk.position.z = 6;
    const helper = mkBot(s2, 52, Y, C.sky);
    const tickets = Array.from({ length: 5 }, () => { const m = new T.Mesh(new T.BoxGeometry(3, 3, 3), mat(C.link, { emissive: C.sky, emissiveIntensity: .4 })); s2.add(m); return m; });
    const halo = new T.Mesh(new T.RingGeometry(14, 15.2, 64), new T.MeshBasicMaterial({ color: C.action, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false }));
    halo.rotation.x = -Math.PI / 2; halo.position.set(-30, Y + 1, 6); s2.add(halo);
    const pTix = pin('Tickets → automatiseren', wp(52, 52), 'lab');
    const hidden = [['kent de gebruikers', -78, 40], ['ziet het patroon', -62, 56], ['kalmeert bij paniek', 2, 56], ['weet wie je moet bellen', 16, 40]]
      .map(([t, x, y]) => pin(t, wp(x, y, 6), 'lab purple'));
    let step = 0, t1 = null, t2 = null, shownHidden = 0;
    const showStep = () => {
      s1.visible = step === 1; s2.visible = step >= 2;
      p1.forEach(p => show(p, g.visible && step === 1)); show(pTix, g.visible && step >= 2);
      hidden.forEach((p, i) => show(p, g.visible && step >= 2 && i < shownHidden));
    };
    layers.valkuil = {
      g, enter() { g.visible = true; showStep(); },
      leave() { g.visible = false; t1 = t2 = null; shownHidden = 0; showStep(); },
      step(s) { if (s === 1 && step !== 1) t1 = null; if (s >= 2 && step < 2) { t2 = null; shownHidden = 0; } step = s; showStep(); },
      tick(t) {
        if (step === 1) {
          if (t1 === null) { t1 = t; stack.forEach(m => m.visible = false); }
          const CY = 5, n = Math.floor((t - t1) / CY), c = (t - t1) % CY, bad = n % 3 === 1;
          let x = X1[0], y = Y + 22, sc = 1;
          if (c < .8) sc = seg(c, 0, .8);
          else if (c < 1.8) { const f = seg(c, .8, 1.8); x = X1[0] + (X1[1] - X1[0]) * f; y += Math.sin(f * Math.PI) * 7; }
          else if (c < 2.4) x = X1[1];
          else if (bad) { const f = seg(c, 2.4, 3.4); x = X1[1] + (X1[0] - X1[1]) * f; y += Math.sin(f * Math.PI) * 7; sc = 1 - seg(c, 3.2, 3.6); }
          else if (c < 3.4) { const f = seg(c, 2.4, 3.4); x = X1[1] + (X1[2] - X1[1]) * f; y += Math.sin(f * Math.PI) * 7; }
          else if (c < 4) x = X1[2];
          else { const f = seg(c, 4, 4.8); x = X1[2] + (X1[3] - X1[2]) * f; y = Y + 22 + (Y + 1 + (n % 8) - Y - 22) * f; sc = 1 - seg(c, 4.75, 4.8); }
          page.position.set(x, y, 0); page.scale.setScalar(Math.max(sc, 1e-3)); page.rotation.y = c * .8;
          pageMat.color.setHex(bad && c > 2.1 ? C.red : 0xffffff);
          if (c > 4.8 - .05 && !bad) stack.forEach((m, i) => m.visible = i <= n % 8);
          if (n % 8 === 0 && c < .1) stack.forEach(m => m.visible = false);
          work(builder, c < .8 || (bad && c > 3.2 && c < 4), t); work(tester, c > 1.8 && c < 2.4, t); work(judge, !bad && c > 3.4 && c < 4, t);
          tester.tip.material.color.setHex(c > 2.1 && c < 2.9 ? (bad ? C.red : C.green) : C.warm);
          judge.tip.material.color.setHex(!bad && c > 3.7 && c < 4.4 ? C.green : C.warm);
          check.scale.setScalar(!bad && c > 4.6 ? 1 : .001);
        }
        if (step >= 2) {
          if (t2 === null) t2 = t;
          const e = t - t2;
          tickets.forEach((m, i) => {
            const f = ((e * .45 + i / tickets.length) % 1);
            m.position.set(-30 + (52 - -30) * f, Y + 18 + Math.sin(f * Math.PI) * 10, 6 * (1 - f)); m.rotation.set(e + i, e * .7, 0);
            m.scale.setScalar(Math.min(1, f * 8, (1 - f) * 8) + 1e-3);
          });
          work(helper, true, t);
          desk.rotation.y = Math.sin(t * .8) * .5;
          const want = Math.min(hidden.length, Math.floor((e - 1.2) / .9) + 1);
          if (want !== shownHidden && want >= 0) { shownHidden = want; showStep(); }
          halo.material.opacity = e > 1 ? .35 + Math.sin(t * 2) * .15 : 0; halo.scale.setScalar(1 + Math.sin(t * 2) * .05);
        }
      },
    };
    g.visible = false;
  }

  // ---- Pierlala-lagen: 'hoed' (een zwevende, draaiende hoed) en 'pierlala' (het hele poppetje, houdingen per klik via slide.poses) ----
  const made = {};
  function factory(name, slide) {
    if (name !== 'hoed' && name !== 'pierlala') return null;
    const key = name + '|' + slide.id;
    if (made[key]) return made[key];
    const g = new T.Group(); g.position.copy(at(slide.place, G)); g.visible = false; scene.add(g);
    const [px, pz] = PLACES[slide.place];
    const SC = 1.7;   // Pierlala is ±120 m hoog: een reus tussen de huizen
    const pinAt = [px, G + (name === 'hoed' ? 120 : 92 * SC), pz];
    const p = pin(slide.pin || slide.where, pinAt, 'lab purple');
    if (name === 'hoed') {
      const hat = buildHat(); hat.scale.setScalar(2.6); g.add(hat);
      const ring = new T.Mesh(new T.RingGeometry(.9, 1, 96), new T.MeshBasicMaterial({ color: C.action, transparent: true, side: T.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = .5; g.add(ring);
      return made[key] = {
        g, enter() { g.visible = true; show(p, true); }, leave() { g.visible = false; show(p, false); },
        tick(t) { hat.position.y = 40 + Math.sin(t * 1.4) * 4; hat.rotation.y = t * .7; const k = (t * .35) % 1; ring.scale.setScalar(15 + k * 90); ring.material.opacity = (1 - k) * .6; },
      };
    }
    const P = buildPierlala(); P.g.scale.setScalar(SC); g.add(P.g);
    const cam = [250, 300];                          // hij kijkt naar de camera van de slide
    P.g.rotation.y = Math.atan2(slide.view ? slide.view.pos[0] - px : cam[0], slide.view ? slide.view.pos[2] - pz : cam[1]);
    const FX = makeFx(g, () => DRAGON, SC); let lastT = 0, curFx;
    const setFx = (s, t) => { const l = slide.fx || [], f = l.length ? l[Math.min(s, l.length - 1)] || null : null; if (f !== curFx) { curFx = f; FX.set(f, t); } };
    P.setCoffin(!!slide.coffin); P.setPose((slide.poses || [])[0] || 'staan', 0);
    return made[key] = {
      g, enter() { g.visible = true; show(p, true); curFx = undefined; setFx(0, clock.elapsedTime); },
      leave() { g.visible = false; show(p, false); FX.set(null); curFx = undefined; },
      step(s) { const poses = slide.poses || []; P.setPose(poses[Math.min(s, poses.length - 1)] || 'staan'); setFx(s, clock.elapsedTime); },
      tick(t) { P.tick(t); const dt = Math.min(.05, Math.max(0, t - lastT)); lastT = t; FX.tick(t, dt); },
    };
  }

  // ---- standaardlaag voor slides zonder eigen scène: een voxeltoren op de plek van de slide ----
  const beacons = {};
  function beacon(slide) {
    const key = slide.place + '|' + (slide.pin || slide.where);
    if (beacons[key]) return beacons[key];
    const g = new T.Group(); g.position.copy(at(slide.place, 0)); g.visible = false; scene.add(g);
    const cols = [C.link, C.sky, C.action, C.warm, C.green];
    const blocks = cols.map((c, i) => {
      const m = new T.Mesh(new T.BoxGeometry(26 - i * 3, 22, 26 - i * 3), mat(c, { emissive: c, emissiveIntensity: .12 }));
      m.position.y = G + 11 + i * 22; m.rotation.y = i * .3; g.add(m); return m;
    });
    const ring = new T.Mesh(new T.RingGeometry(.9, 1, 96), new T.MeshBasicMaterial({ color: C.action, transparent: true, side: T.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = G + 1; g.add(ring);
    const p = pin(slide.pin || slide.where, [PLACES[slide.place][0], G + 5 * 22 + 30, PLACES[slide.place][1]], 'lab purple');
    return beacons[key] = {
      g, enter() { g.visible = true; show(p, true); }, leave() { g.visible = false; show(p, false); },
      tick(t) { blocks.forEach((b, i) => { b.rotation.y = i * .3 + t * .25 * (i % 2 ? 1 : -1); b.position.y = G + 11 + i * 22 + Math.sin(t * 1.4 + i) * 1.5; }); const k = (t * .35) % 1; ring.scale.setScalar(15 + k * 90); ring.material.opacity = (1 - k) * .6; },
    };
  }

  // ---- camera ----
  const eye = new T.Vector3(900, 700, 900), look = new T.Vector3(0, 0, 0);
  let flight, drift = 0;
  function fly(view, dur = 2.6) {
    flight?.kill(); drift = 0;
    const [px, py, pz] = view.pos, [tx, ty, tz] = view.target;
    const mid = new T.Vector3().lerpVectors(eye, new T.Vector3(px, py, pz), .5);
    const lift = Math.min(260, eye.distanceTo(new T.Vector3(px, py, pz)) * .25);
    const p = { k: 0 }, e0 = eye.clone(), l0 = look.clone(), e1 = new T.Vector3(px, py, pz), l1 = new T.Vector3(tx, ty, tz);
    flight = gsap.to(p, {
      k: 1, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : dur, ease: 'power2.inOut',
      onUpdate() { const k = p.k; eye.lerpVectors(e0, e1, k); eye.y += Math.sin(k * Math.PI) * lift; look.lerpVectors(l0, l1, k); },
    });
  }

  // ---- loop ----
  const clock = new T.Clock(), proj = new T.Vector3();
  let current = null;
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // smaller dan 16:9 (4:3, 16:10): verticale kijkhoek ruimer, zodat links-rechts hetzelfde in beeld blijft
    camera.fov = w / h < 16 / 9 ? 2 * Math.atan(Math.tan(T.MathUtils.degToRad(38) / 2) * (16 / 9) / (w / h)) * 180 / Math.PI : 38;
    // onderwerp in het midden van het open deel rechts van het paneel (gemeten, niet geschat)
    const pr = document.getElementById('panel')?.getBoundingClientRect(), right = pr && pr.width ? pr.right : w * .34;
    camera.setViewOffset(w, h, current && current !== layers.overview ? -Math.min(w * .25, right / 2) : 0, 0, w, h);
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime(), dt = clock.getDelta();
    if (!flight?.isActive()) { drift += 0.016; }
    // trage zweefbeweging rond het onderwerp
    const sway = Math.sin(drift * .12) * 14;
    camera.position.set(eye.x + sway, eye.y + Math.sin(drift * .09) * 5, eye.z - sway * .6);
    camera.lookAt(look);
    current?.tick?.(t);
    fxTick?.(t);
    renderer.render(scene, camera);
    const w = innerWidth, h = innerHeight;
    // labels: projecteren, dan botsingen wegduwen (naar boven) en binnen het beeld houden
    const placed = [], top = h * .08, bottom = h - h * .12, gap = 4;
    const pe = document.getElementById('panel'), minX = pe?.classList.contains('show') ? pe.getBoundingClientRect().right + 10 : 8;   // niet onder het paneel
    const live = [];
    for (const p of pins) {
      if (!p.on) continue;
      proj.copy(p.pos).project(camera);
      if (proj.z >= 1) { p.el.style.visibility = 'hidden'; continue; }
      if (!p.w || p.txt !== p.el.textContent) { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; p.txt = p.el.textContent; }
      live.push({ p, x: (proj.x * .5 + .5) * w - p.w / 2, y: (-proj.y * .5 + .5) * h - (p.below ? 0 : p.h) });   // below: label hangt onder het punt
    }
    live.sort((a, b) => b.y - a.y);                          // onderaan eerst; wie botst schuift omhoog
    for (const L of live) {
      L.x = Math.min(Math.max(L.x, minX), w - L.p.w - 8); L.y = Math.min(Math.max(L.y, top), bottom - L.p.h);
      for (let guard = 0; guard < 12; guard++) {
        const hit = placed.find(o => L.x < o.x + o.p.w + gap && L.x + L.p.w + gap > o.x && L.y < o.y + o.p.h + gap && L.y + L.p.h + gap > o.y);
        if (!hit) break;
        L.y = hit.y - L.p.h - gap;
        if (L.y < top) { L.y = hit.y + hit.p.h + gap; }       // geen plaats meer boven: eronder
      }
      placed.push(L);
      L.p.el.style.visibility = '';
      L.p.el.style.transform = `translate(${L.x}px,${L.y}px)`;
    }
  });

  return {
    layers,
    fly,
    fx: { scene, camera, eye, look, stop() { flight?.kill(); drift = 0; }, setTick(fn) { fxTick = fn; }, get dragon() { return DRAGON; } },
    activate(name, slide) {
      const layer = layers[name] || (slide && (factory(name, slide) || (TALK.marker === 'hoed' ? factory('hoed', slide) : beacon(slide)))) || null;   // onbekende laag: een voxeltoren met het label van de slide
      if (current && current !== layer) current.leave();
      current = layer; current?.enter(); resize();
      if (name !== 'overview') gsap.to(scene.fog, { near: 700, far: 1700, duration: 2 });
    },
    step(s) { current?.step?.(s); },
    cover(step = 0) {
      if (current && current !== layers.home) current.leave();
      current = layers.home; current.enter(); resize();
      // stap 0: heel Gent van hoog, mist ver weg; stap 1: inzoomen op de startplek
      gsap.to(scene.fog, step ? { near: 700, far: 1700, duration: 2.5 } : { near: 1500, far: 3400, duration: 2.5 });
      const [cx, cz] = PLACES.campus;   // inzoomen: vanaf het zuidoosten, 330 m ernaast en 230 m hoog
      fly(step ? { pos: [cx + 330, 230, cz + 380], target: [cx, 40, cz] } : { pos: [-250, 950, -1450], target: [-600, 0, 550] }, step ? 3.4 : 3.2);
    },
  };
}

// Binaire STL (Z-up) -> gecentreerde geometrie (Y-up), langste zijde = size meter.
const DRAGON_YAW = -Math.PI / 2;   // na het omdraaien in loadSTL wijst de kop naar +X
async function loadSTL(url, size) {
  const res = await fetch(url); if (!res.ok) throw new Error(res.status);
  const dv = new DataView(await res.arrayBuffer()), n = dv.getUint32(80, true);
  const pos = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) { const o = 84 + i * 50 + 12; for (let j = 0; j < 9; j++) pos[i * 9 + j] = dv.getFloat32(o + j * 4, true); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI); geo.center();   // Y-up, en de kop (in het STL op -X) naar +X
  geo.computeBoundingBox(); const d = new T.Vector3(); geo.boundingBox.getSize(d);
  geo.scale(size / Math.max(d.x, d.y, d.z), size / Math.max(d.x, d.y, d.z), size / Math.max(d.x, d.y, d.z));
  return voxelize(geo, VOXELS);
}

// Oppervlak bemonsteren in een rooster en alleen zichtbare kubusvlakken houden (zoals de stad).
const VOXELS = 46;      // kubussen langs de langste zijde
function voxelize(geo, res) {
  geo.computeBoundingBox(); const bb = geo.boundingBox, d = new T.Vector3(); bb.getSize(d);
  const cell = Math.max(d.x, d.y, d.z) / res, min = bb.min;
  const nx = Math.ceil(d.x / cell) + 1, ny = Math.ceil(d.y / cell) + 1, nz = Math.ceil(d.z / cell) + 1;
  const grid = new Uint8Array(nx * ny * nz), id = (x, y, z) => x + nx * (y + ny * z);
  const p = geo.attributes.position.array, A = new T.Vector3(), B = new T.Vector3(), Cc = new T.Vector3(), P = new T.Vector3();
  for (let t = 0; t < p.length; t += 9) {
    A.fromArray(p, t); B.fromArray(p, t + 3); Cc.fromArray(p, t + 6);
    const steps = Math.max(1, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(Cc), Cc.distanceTo(A)) / (cell * .5)));
    for (let u = 0; u <= steps; u++) for (let v = 0; v <= steps - u; v++) {
      P.copy(A).addScaledVector(B.clone().sub(A), u / steps).addScaledVector(Cc.clone().sub(A), v / steps);
      const x = Math.min(nx - 1, Math.floor((P.x - min.x) / cell)), y = Math.min(ny - 1, Math.floor((P.y - min.y) / cell)), z = Math.min(nz - 1, Math.floor((P.z - min.z) / cell));
      grid[id(x, y, z)] = 1;
    }
  }
  const has = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz && grid[id(x, y, z)];
  // per richting: normaal en de vier hoeken van het vlak (eenheidskubus)
  const F = [
    [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
    [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]]], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]],
  ];
  // in drie delen: lijf (|z| < HZ), linker- en rechtervleugel. Het lijf is in het model ~9% van de spanwijdte breed.
  const HZ = d.z * .045, cz = z => min.z + (z + .5) * cell;
  const part = new Uint8Array(grid.length);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const c = cz(z); part[id(x, y, z)] = c > HZ ? 1 : c < -HZ ? 2 : 0; }
  // scharnierhoogte: gemiddelde hoogte van de vleugelblokken vlak naast het lijf
  let hy = 0, hn = 0;
  for (let z = 0; z < nz; z++) { const c = Math.abs(cz(z)); if (c <= HZ || c > HZ + cell * 2) continue;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (grid[id(x, y, z)]) { hy += min.y + (y + .5) * cell; hn++; } }
  hy = hn ? hy / hn : 0;
  const bufs = [0, 1, 2].map(() => ({ pos: [], nor: [], col: [] }));
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const i = id(x, y, z); if (!grid[i]) continue;
    const pt = part[i], b = bufs[pt];
    const tone = .82 + ((x * 7 + y * 13 + z * 5) % 5) * .045;     // lichte ruis per blok, zoals de stad
    for (const [n, q] of F) {
      const X = x + n[0], Y = y + n[1], Z = z + n[2];
      if (has(X, Y, Z) && part[id(X, Y, Z)] === pt) continue;      // naad tussen lijf en vleugel blijft dicht als de vleugel draait
      for (const k of [0, 1, 2, 0, 2, 3]) {
        b.pos.push(min.x + (x + q[k][0]) * cell, min.y + (y + q[k][1]) * cell, min.z + (z + q[k][2]) * cell);
        b.nor.push(...n); b.col.push(tone, tone, tone);
      }
    }
  }
  const [body, left, right] = bufs.map(b => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(b.nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
    return g;
  });
  left.translate(0, -hy, -HZ); right.translate(0, -hy, HZ);      // vleugels rond hun scharnier
  body.computeBoundingBox(); const mx = body.boundingBox.max.x, pa = body.attributes.position.array, m = new T.Vector3(); let k = 0;
  for (let i = 0; i < pa.length; i += 3) if (pa[i] > mx - cell * 2) { m.x += pa[i]; m.y += pa[i + 1]; m.z += pa[i + 2]; k++; }
  return { body, left, right, hinge: { y: hy, z: HZ }, mouth: k ? m.divideScalar(k).setX(mx) : new T.Vector3(mx, 0, 0) };
}

async function loadCity(onProgress) {
  const res = await fetch('media/city.bin.gz');
  const total = +res.headers.get('content-length') || 2.6e6;
  const reader = res.body.getReader(); const parts = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onProgress?.(Math.min(.95, got / total)); }
  let buf = await new Blob(parts).arrayBuffer();
  const head = new Uint8Array(buf, 0, 2);
  if (head[0] === 0x1f && head[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const q = new Uint32Array(buf, 0, 1)[0], nv = q * 4;
  const pos16 = new Int16Array(buf, 4, nv * 3), col8 = new Uint8Array(buf, 4 + nv * 6, nv * 3);
  const pos = new Float32Array(pos16), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }
  for (let i = 0; i < nv * 3; i++) col[i] = lin[col8[i]];
  for (let k = 0; k < q; k++) {
    const o = k * 12, ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2], bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let v = 0; v < 4; v++) { nor[o + v * 3] = nx; nor[o + v * 3 + 1] = ny; nor[o + v * 3 + 2] = nz; }
  }
  const idx = new Uint32Array(q * 6);
  for (let k = 0; k < q; k++) { const v = k * 4, o = k * 6; idx[o] = v; idx[o + 1] = v + 1; idx[o + 2] = v + 2; idx[o + 3] = v; idx[o + 4] = v + 2; idx[o + 5] = v + 3; }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  onProgress?.(1);
  return new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
}
