// Pierlala in 3D: de hoge witte hoed (taps toelopend, rode band, drie rode stippen, rode bovenrand) en een volledig poppetje:
// wit hemd met rode linten, geplooide kraag, witte handschoenen, roze gezicht met donker haar en snor.
// Alles uit eenvoudige vormen (geen bestanden), in dezelfde stijl als de mensen en robots in world.js.
import * as T from 'three';

const WHITE = 0xf7f5ef, RED = 0xd92b2b, SKIN = 0xf0b09a, HAIR = 0x2b2220;
const M = (color, o = {}) => new T.MeshLambertMaterial({ color, ...o });

// De hoed. Hoogte 24, onderstraal 8,5, bovenstraal 6,3. Oorsprong: onderrand.
export function buildHat() {
  const hat = new T.Group();
  const Rb = 8.5, Rt = 6.3, H = 24, r = y => Rb + (Rt - Rb) * (y / H);
  const part = (geo, mat, y) => { const m = new T.Mesh(geo, mat); m.position.y = y; hat.add(m); return m; };
  part(new T.CylinderGeometry(Rt, Rb, H, 40, 1, true), M(WHITE, { side: T.DoubleSide }), H / 2);          // de kegelstomp
  part(new T.CircleGeometry(Rt, 40).rotateX(-Math.PI / 2), M(WHITE), H);                                   // dak
  part(new T.CylinderGeometry(r(5.2) + .12, Rb + .12, 4.2, 40, 1, true), M(RED, { side: T.DoubleSide }), 2.6);  // rode band onderaan
  part(new T.CylinderGeometry(Rt + .15, r(H - 2.2) + .15, 2.2, 40, 1, true), M(RED, { side: T.DoubleSide }), H - 1.1); // rode bovenrand
  const tilt = -Math.atan((Rb - Rt) / H);   // de kegel helt achterover: de stippen liggen vlak tegen het oppervlak
  const dot = new T.CircleGeometry(1.7, 24);
  [9.5, 14.5, 19.5].forEach(y => {            // drie rode stippen op de voorkant (+z)
    const d = new T.Mesh(dot, M(RED, { side: T.DoubleSide }));
    d.position.set(0, y, r(y) + .12); d.rotation.x = tilt; hat.add(d);
  });
  return hat;
}

// Pierlala zelf, ±70 hoog, kijkt naar +z. Oorsprong: voetzolen.
export function buildPierlala() {
  const g = new T.Group();            // buitenste groep (gier)
  const body = new T.Group(); g.add(body);   // alles wat kantelt: staan, liggen, schrikken
  const add = (parent, geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // benen en schoenen
  const hips = [-5, 5].map(x => {            // heupscharnieren (voor wandelen en trappen)
    const h = new T.Group(); h.position.set(x, 25.5, 0); body.add(h);
    add(h, new T.CylinderGeometry(3.6, 4.2, 23, 14), M(WHITE), 0, -11.5, 0);
    add(h, new T.BoxGeometry(6.5, 3, 10), M(0x2b2b30), 0, -23.9, 2);
    return h;
  });
  // hemd: een wijde klokvorm met rode linten
  add(body, new T.CylinderGeometry(10.5, 15.5, 28, 28), M(WHITE), 0, 36, 0);
  [[24.6, 15.4], [33, 13.3]].forEach(([y, r]) => add(body, new T.TorusGeometry(r, .75, 8, 40).rotateX(Math.PI / 2), M(RED), 0, y, 0));
  [30, 38, 46].forEach((y, i) => add(body, new T.SphereGeometry(2.1 - i * .25, 14, 10), M(RED), 0, y - 4, 11.6 - i * .8));   // rode pompons voorop
  // kraag: een geplooide kegel met rode rand
  const collar = add(body, new T.CylinderGeometry(8.5, 17, 7, 36, 1, true), M(WHITE, { side: T.DoubleSide }), 0, 53, 0);
  add(body, new T.TorusGeometry(17, .8, 8, 40).rotateX(Math.PI / 2), M(RED), 0, 49.6, 0);
  add(body, new T.TorusGeometry(12.8, .7, 8, 40).rotateX(Math.PI / 2), M(RED), 0, 52.4, 0);
  // hoofd: eivormig, naar het voorbeeld van de marionet: grote beschilderde ogen met eyeliner-strepen, geboogde wenkbrauwen, ronde wangen,
  // een rond neusje, snor, een brede lach, oren en donker krullend haar. Gezichtsuitdrukking per houding (zie face()).
  const head = new T.Group(); head.position.set(0, 61, 0); body.add(head);
  const SK = M(SKIN), DARK = M(0x1c1715), PINK = M(0xe9857a), BRN = M(0x3b2a20);
  const skull = add(head, new T.SphereGeometry(7.2, 32, 24), SK, 0, 0, 0); skull.scale.set(.96, 1.12, 1);
  add(head, new T.SphereGeometry(3.4, 20, 14), SK, 0, -5.2, 3.4).scale.set(1.1, .9, 1);   // kin
  [-1, 1].forEach(s => {
    add(head, new T.SphereGeometry(2.3, 16, 12), M(0xec9a8e, { transparent: true, opacity: .75 }), s * 4.5, -2.2, 4.6).scale.set(1, 1, .5);   // wangen
    const ear = add(head, new T.SphereGeometry(1.7, 14, 10), SK, s * 6.9, .2, -.3); ear.scale.set(.55, 1.15, .85);                              // oor
    add(head, new T.SphereGeometry(.9, 10, 8), M(0xe08b80), s * 7.15, .2, -.1).scale.set(.4, .9, .7);
  });
  // haar: krullen als kleine bolletjes achter en langs de oren, onder de rand van de hoed
  [[3.0, 7.4, 1.7], [.9, 7.6, 1.6], [-1.2, 7.1, 1.45]].forEach(([y, r, sz], row) => {
    for (let k = 0; k <= 14; k++) {
      const th = Math.PI * (.5 + k / 14) + (row % 2 ? .1 : 0);                     // van rechteroor via het achterhoofd naar het linkeroor
      if (row === 2 && Math.abs(Math.cos(th)) < .75 && Math.abs(Math.sin(th)) < .6) continue;
      add(head, new T.SphereGeometry(sz + (k % 3) * .15, 10, 8), BRN, Math.sin(th) * r * .96, y, Math.cos(th) * r - .6);
    }
  });
  [-1, 1].forEach(s => add(head, new T.BoxGeometry(1.1, 4, 1.4), DARK, s * 6.6, -1.2, 2.3));    // bakkebaarden
  // ogen
  const lids = [], brows = [];
  [-1, 1].forEach(s => {
    const x = s * 2.9, y = 1.5;
    add(head, new T.SphereGeometry(1.6, 18, 14), M(0xffffff), x, y, 6.15).scale.set(1.15, .95, .6);          // oogwit
    add(head, new T.CircleGeometry(.98, 20), M(0x3f78c8), x, y, 7.12);                                       // iris
    add(head, new T.CircleGeometry(.5, 16), DARK, x, y, 7.16);                                               // pupil
    add(head, new T.CircleGeometry(.2, 10), M(0xffffff), x + .3, y + .35, 7.2);                              // glans
    const lash = add(head, new T.TorusGeometry(1.75, .17, 6, 20, Math.PI * 1.05), DARK, x, y - .15, 7.1); lash.rotation.z = Math.PI * -.025;   // bovenste wimperlijn
    [-.8, 0, .8].forEach(k => add(head, new T.BoxGeometry(.13, 1.9 - Math.abs(k) * .4, .1), DARK, x + k * .9 + s * .1, y - 2.1, 7.0).rotation.z = k * -.12);  // eyeliner-strepen onder het oog
    const lg = new T.Group(); lg.position.set(x, y + 1.75, 7.3); head.add(lg);                                // ooglid: huidkleurig, klapt open en dicht
    const lid = new T.Mesh(new T.CircleGeometry(1.95, 20), SK); lid.position.y = -1.7; lid.scale.set(1.05, 1.1, 1); lg.add(lid); lg.scale.y = .001; lids.push(lg);
    const br = new T.Group(); br.position.set(x, y + 3.4, 6.4); head.add(br);                                 // wenkbrauw als boog
    const arc = new T.Mesh(new T.TorusGeometry(2.1, .28, 6, 18, Math.PI * .62), DARK); arc.rotation.z = Math.PI * .19; arc.position.y = -1.9; br.add(arc); brows.push([br, s]);
  });
  add(head, new T.SphereGeometry(1.3, 14, 12), M(0xe7957f), 0, -.9, 7.4).scale.set(1, 1.15, 1.05);           // neus
  [-1, 1].forEach(s => add(head, new T.SphereGeometry(.28, 8, 6), DARK, s * .55, -1.7, 8.15));              // neusgaten
  // snor: twee dikke krullende helften
  [-1, 1].forEach(s => {
    const m = add(head, new T.SphereGeometry(1.6, 14, 10), BRN, s * 1.9, -3.0, 7.0); m.scale.set(1.5, .55, .6); m.rotation.z = s * -.22;
    add(head, new T.SphereGeometry(.55, 8, 6), BRN, s * 4.2, -2.55, 6.8);
  });
  // mond: lach (boog), open mond (schrik) en lippen
  const mouth = new T.Group(); mouth.position.set(0, -4.3, 7.0); head.add(mouth);
  const smile = new T.Mesh(new T.TorusGeometry(2.3, .34, 8, 24, Math.PI * .85), M(0xc92f2f)); smile.rotation.z = Math.PI + Math.PI * .075; smile.position.y = 1.6; mouth.add(smile);
  const open = new T.Group(); open.visible = false; mouth.add(open);
  add(open, new T.CircleGeometry(1.5, 20), M(0x2a0d10), 0, -.3, .1).scale.set(1, 1.2, 1);
  add(open, new T.TorusGeometry(1.5, .3, 8, 22), M(0xc92f2f), 0, -.3, .1).scale.set(1, 1.2, 1);
  function face(mode) {
    const wide = mode === 'blij', ooh = mode === 'schrik', shut = mode === 'slaap', grim = mode === 'boos', worried = mode === 'krank';
    gsap.to(smile.scale, { x: wide ? 1.35 : grim ? .7 : 1, y: wide ? 1.25 : grim ? .3 : worried ? -.5 : 1, duration: .35 });
    smile.visible = !ooh; open.visible = ooh;
    lids.forEach(l => gsap.to(l.scale, { y: shut ? 1 : .001, duration: .3 }));
    brows.forEach(([b, s]) => {
      gsap.to(b.rotation, { z: s * (grim ? .45 : worried ? -.4 : 0), duration: .35 });
      gsap.to(b.position, { y: 4.9 + (ooh ? 1.1 : wide ? .35 : 0) - (grim ? .6 : 0), duration: .35 });
    });
  }
  face('neutraal');
  // hoed op het hoofd
  const hat = buildHat(); hat.position.y = 5.2; head.add(hat);
  // armen: draaipunt op de schouder, mouw wijd, rode manchet, witte handschoen
  const arm = side => {
    const a = new T.Group(); a.position.set(side * 12.5, 49, 0); body.add(a);
    add(a, new T.CylinderGeometry(3.4, 5.2, 20, 14), M(WHITE), 0, -10, 0);
    add(a, new T.TorusGeometry(5.1, .7, 8, 24).rotateX(Math.PI / 2), M(RED), 0, -19, 0);
    add(a, new T.SphereGeometry(3.1, 14, 10), M(0xfbeaf0), 0, -22.5, 0);
    return a;
  };
  const L = arm(-1), R = arm(1);
  // bezem (voor de slotscène) aan de rechterhand
  const broom = new T.Group(); broom.position.set(0, -22.5, 0); broom.visible = false; R.add(broom);
  add(broom, new T.CylinderGeometry(.6, .6, 52, 8), M(0x8a6a4a), 0, -8, 0);
  add(broom, new T.CylinderGeometry(1.2, 4.6, 12, 12), M(0xc9a15a), 0, -36, 0);
  // kist met deksel (naast hem, liggend langs -z)
  const coffin = new T.Group(); coffin.visible = false; g.add(coffin);
  add(coffin, new T.BoxGeometry(24, 9, 88), M(0x7a5233), 0, 3, -34);
  add(coffin, new T.BoxGeometry(20, 1, 84), M(0xefe6d6), 0, 7.6, -34);
  const lid = add(coffin, new T.BoxGeometry(25, 2, 89), M(0x6a4528), 0, 10, -34);

  // ---------------------------------------------------------------- houdingen
  const POSES = {
    staan:  { l: [0, .2], r: [0, -.2], lean: 0, lie: 0, hop: 0 },
    juich:  { l: [0, -2.8], r: [0, 2.8], lean: 0, lie: 0, hop: 1 },
    schrik: { l: [-1.5, -.3], r: [-1.5, .3], lean: -.22, lie: 0, hop: 0 },
    krank:  { l: [0, -.15], r: [-2.1, .5], lean: .16, lie: 0, hop: 0 },
    slapen: { l: [-.5, -.5], r: [-.5, .5], lean: 0, lie: 1, hop: 0 },
    bezem:  { l: [0, -.3], r: [-1.2, 1.9], lean: 0, lie: 0, hop: 0 },
  };
  let pose = 'staan', hop = 0, lie = 0;
  function setPose(name, dur = .7) {
    const p = POSES[name] || POSES.staan; pose = name; hop = p.hop;
    const e = { duration: dur, ease: 'power2.inOut' };
    gsap.to(L.rotation, { x: p.l[0], z: p.l[1], ...e });
    gsap.to(R.rotation, { x: p.r[0], z: p.r[1], ...e });
    gsap.to(body.rotation, { x: p.lie ? -Math.PI / 2 : p.lean, ...e });
    gsap.to(body.position, { y: p.lie ? 11 : 0, z: p.lie ? -2 : 0, ...e });
    broom.visible = name === 'bezem';
    coffin.userData.lidOn = !!p.lie;
    gsap.to(lid.position, { y: p.lie ? 10 : 24, x: p.lie ? 0 : 32, ...e });
    gsap.to(lid.rotation, { z: p.lie ? 0 : -.7, ...e });
    gsap.to(hat.position, { y: name === 'juich' ? 7 : 5.2, ...e });
    face({ juich: 'blij', schrik: 'schrik', krank: 'krank', slapen: 'slaap', bezem: 'boos' }[name] || 'neutraal');
  }
  let nextBlink = 2;
  function tick(t) {
    if (pose !== 'slapen' && t > nextBlink) { nextBlink = t + 2.5 + Math.random() * 2.5; lids.forEach(l => gsap.fromTo(l.scale, { y: 1 }, { y: .001, duration: .16, ease: 'power1.in' })); }
    const sway = Math.sin(t * 1.3) * .03;
    if (!lie) { g.rotation.z = sway; }
    head.rotation.z = Math.sin(t * 1.1) * .05 * (pose === 'slapen' ? 0 : 1);
    g.position.y = hop ? Math.abs(Math.sin(t * 5.5)) * 5 : 0;
  }
  return { g, hat, head, coffin, setPose, tick, hips: { l: hips[0], r: hips[1] }, arms: { l: L, r: R }, setCoffin: on => { coffin.visible = on; } };
}
