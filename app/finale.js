// Finale na de laatste stap van de laatste slide: ±9 seconden, rustig. De avond valt, een hoedenhemel zweeft naar beneden,
// twee zinnen, een klokje. Op de eindkaart trapt Pierke met → het woord 'Vragen?' van het scherm.
// Alles live: Three.js in dezelfde stad, GSAP voor de regie, Web Audio voor het geluid (geen bestanden).
// Esc of ← stopt en zet alles terug zoals het was.
import * as T from 'three';
import { TALK } from './talk-config.js';
import { PLACES } from './content.js';
import { buildHat, buildPierlala } from './pierlala.js';

const END = 8.2;                                 // seconden tot de eindkaart
const rnd = (a, b) => a + Math.random() * (b - a);
const FIN = () => ({ text: 'sa sa!', lead: 'Zei Pierlala', thanks: 'Bedankt.', question: 'Vragen?', wink: '', ...(TALK.finale || {}) });

export function startFinale(world, onExit) {
  const fin = FIN();
  const fx = world.fx; if (!fx) return null;
  const { scene, camera, eye, look } = fx;
  fx.stop(); world.activate('finale');
  gsap.killTweensOf(scene.fog);
  const lights = scene.children.filter(o => o.isLight);
  const canvas = document.getElementById('city');
  const saved = { bg: scene.background.clone(), fog: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far, li: lights.map(l => l.intensity), filter: canvas.style.filter };
  document.body.classList.add('finale');
  const [cx, cz] = PLACES.campus;

  // ------------------------------------------------------------ DOM-laag
  const ov = document.createElement('div'); ov.id = 'finale';
  ov.innerHTML = `<div class="words"></div>
    <div class="end"><h1>${fin.thanks}</h1><p class="q">${fin.question}</p><p class="wink">${fin.wink}</p><p class="keys"><kbd>Esc</kbd> terug</p></div>`;
  document.getElementById('stage').append(ov);
  const words = ov.querySelector('.words'), endEl = ov.querySelector('.end');
  const tl = gsap.timeline();
  const T0 = performance.now() / 1000, now = () => performance.now() / 1000 - T0;
  let stopped = false, last = 0;

  function word(t, text, cls, dur) {
    tl.call(() => {
      const el = document.createElement('div'); el.className = 'w calm ' + cls; el.textContent = text; words.append(el);
      gsap.fromTo(el, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .9, ease: 'power2.out' });
      gsap.to(el, { opacity: 0, duration: .8, delay: dur - .8, onComplete: () => el.remove() });
    }, null, t);
  }
  word(1.6, fin.lead, '', 3.0);
  word(4.4, fin.text, 'big', 3.4);
  tl.call(() => endEl.classList.add('show'), null, END);

  // ------------------------------------------------------------ avond: lucht, mist en licht zakken zachtjes naar donkerblauw
  const dusk = new T.Color(0x2b3a58), bgC = new T.Color(), sky = { k: 0 };
  tl.to(sky, { k: 1, duration: 4.5, ease: 'sine.inOut' }, 0);
  tl.to(scene.fog, { near: 600, far: 1900, duration: 3 }, 0);
  lights.forEach((l, i) => tl.to(l, { intensity: saved.li[i] * .72, duration: 4 }, 0));
  tl.to(canvas.style, { filter: 'saturate(.9) brightness(.88)', duration: 4 }, 0);
  function skyTick() { bgC.copy(saved.bg).lerp(dusk, sky.k); scene.background.copy(bgC); scene.fog.color.copy(bgC); }

  // ------------------------------------------------------------ camera: langzaam omhoog en wat verder weg, de hoeden in beeld
  const root = new T.Group(); scene.add(root);
  tl.to(eye, { x: cx + 560, y: 360, z: cz + 700, duration: END + 1, ease: 'sine.inOut' }, 0);
  tl.to(look, { x: cx, y: 120, z: cz, duration: END + 1, ease: 'sine.inOut' }, 0);

  // ------------------------------------------------------------ hoedenhemel: 44 hoeden dalen zachtjes en blijven hangen
  const proto = buildHat(); proto.traverse(o => { if (o.isMesh) o.userData.shared = false; });
  const hats = Array.from({ length: 44 }, (_, i) => {
    const h = proto.clone(); h.scale.setScalar(rnd(1.8, 2.8)); root.add(h);
    const a = rnd(0, Math.PI * 2), r = 60 + 420 * Math.sqrt(Math.random());
    const rest = rnd(70, 260);
    h.position.set(cx + Math.cos(a) * r, rest + rnd(320, 520), cz + Math.sin(a) * r);
    h.userData = { rest, start: rnd(.3, 4.2), fall: rnd(4, 6), y0: h.position.y, ph: rnd(0, 6.28), spin: rnd(-.5, .5), tilt: rnd(-.25, .25) };
    h.rotation.z = h.userData.tilt; return h;
  });
  function hatsTick(t) {
    hats.forEach(h => {
      const u = h.userData, k = Math.min(1, Math.max(0, (t - u.start) / u.fall)), e = 1 - Math.pow(1 - k, 3);   // zacht uitlopen
      h.position.y = u.y0 + (u.rest - u.y0) * e + (k >= 1 ? Math.sin(t * 1.2 + u.ph) * 3 : 0);
      h.rotation.y += u.spin * .016;
    });
  }

  // ------------------------------------------------------------ geluid
  const audio = makeAudio();
  fx.setTick(() => { const t = now(); last = t; skyTick(); hatsTick(t); });

  function stop() {
    if (stopped) return; stopped = true;
    fx.setTick(null); tl.kill(); gsap.killTweensOf([eye, look, scene.fog, sky, canvas.style, ...lights]);
    audio?.stop(); kicker?.dispose();
    root.traverse(o => { o.geometry?.dispose?.(); });
    scene.remove(root); ov.remove();
    scene.background.copy(saved.bg); scene.fog.color.copy(saved.fog); scene.fog.near = saved.near; scene.fog.far = saved.far;
    lights.forEach((l, i) => l.intensity = saved.li[i]);
    canvas.style.filter = saved.filter; camera.rotation.z = 0;
    document.body.classList.remove('finale');
    onExit?.();
  }
  // ------------------------------------------------------------ eindkaart: → laat Pierke 'Vragen?' van het scherm trappen
  let kicker = null;
  function next() {
    if (now() < END + 1.5 || kicker) return;
    kicker = makeKicker(endEl, endEl.querySelector('.q'), audio);
  }
  return { stop, next, get atEnd() { return now() > END; } };
}

// ---------------------------------------------------------------- geluid: een klokje, drie slagen (bim, bom, bom) en een zacht akkoord
function makeAudio() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  const ac = new AC(); ac.resume?.();
  const master = ac.createGain(); master.gain.value = .5; master.connect(ac.destination);
  const t0 = ac.currentTime + .05, at = s => t0 + s;
  const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); { const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const env = (g, t, a, peak, dur) => { g.gain.setValueAtTime(0.0001, at(t)); g.gain.exponentialRampToValueAtTime(peak, at(t + a)); g.gain.exponentialRampToValueAtTime(0.0001, at(t + dur)); };
  function tone(t, dur, type, f, peak, { f2, a = .005 } = {}) {
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at(t)); if (f2) o.frequency.exponentialRampToValueAtTime(f2, at(t + dur));
    const g = ac.createGain(); env(g, t, a, peak, dur); o.connect(g).connect(master); o.start(at(t)); o.stop(at(t + dur + .05));
  }
  function noise(t, dur, f, peak) {
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; const g = ac.createGain(); env(g, t, .002, peak, dur);
    s.connect(fl).connect(g).connect(master); s.start(at(t)); s.stop(at(t + dur + .05));
  }
  const bell = (t, f) => { tone(t, 2.2, 'sine', f, .22, { a: .01 }); tone(t, 1.2, 'sine', f * 2.76, .06, { a: .01 }); };
  [[1.6, 392], [2.2, 330], [2.8, 330]].forEach(([t, f]) => bell(t, f));                    // bim, bom, bom
  [196, 247, 294].forEach(f => tone(END, 4, 'sine', f, .05, { a: .6 }));                  // zacht slotakkoord
  return {
    stop() { master.gain.setTargetAtTime(0, ac.currentTime, .05); setTimeout(() => ac.close(), 300); },
    sfx(name, vol = 1) {
      const n = ac.currentTime - t0;
      if (name === 'step') tone(n, .06, 'triangle', 170 + Math.random() * 50, .07 * vol, { f2: 90 });
      if (name === 'kick') { tone(n, .22, 'sine', 120, .8, { f2: 45 }); noise(n, .12, 1200, .4); tone(n + .02, .6, 'sine', 300, .25, { f2: 1300 }); }
      if (name === 'yay') [523, 659, 784].forEach((f, i) => tone(n + i * .09, .3, 'triangle', f, .09));
    },
  };
}

// ---------------------------------------------------------------- Pierke loopt over de eindkaart en trapt 'Vragen?' van het scherm
function makeKicker(host, target, audio) {
  const w = innerWidth, h = innerHeight;
  const cv = document.createElement('canvas'); cv.className = 'kicker'; host.append(cv);
  const renderer = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(), cam = new T.OrthographicCamera(0, w, h, 0, -2000, 2000);   // 1 eenheid = 1 pixel, y omhoog
  scene.add(new T.HemisphereLight(0xffffff, 0x554466, 2.4)); const sun = new T.DirectionalLight(0xffffff, 1.8); sun.position.set(-1, 2, 3); scene.add(sun);

  const P = buildPierlala(), bot = new T.Group(); bot.add(P.g); scene.add(bot);        // dezelfde Pierke als in de stad
  const r = target.getBoundingClientRect(), S = Math.max(1.6, r.height * 5.5 / 90);   // ± vijf keer zo hoog als het woord
  const floor = h - r.bottom + 2, stopX = r.right + 22 * S;                            // de trapvoet raakt net de rechterkant van het woord
  bot.scale.setScalar(S); bot.position.set(w + 40 * S, floor, 0);
  const st = { walk: 1, ph: 0, face: -Math.PI / 2 + .35, kick: 0, hop: 0, lean: 0 };
  bot.rotation.set(.18, st.face, 0, 'YXZ');

  const tl = gsap.timeline();
  tl.to(bot.position, { x: stopX, duration: 1.1, ease: 'power1.in' })
    .to(st, { walk: 0, duration: .12 })
    .to(st, { kick: -1, lean: -.12, duration: .25, ease: 'power2.out' })                 // aanloop: been naar achter
    .to(st, { kick: 1.5, lean: .1, duration: .1, ease: 'power4.in' })                    // trap
    .call(() => {
      audio?.sfx('kick');
      gsap.to(target, { x: -w * .9, y: -h * .55, rotation: -1080, scale: .6, duration: 1.15, ease: 'power2.out' });
      gsap.to(target, { opacity: 0, duration: .3, delay: .9 });
      gsap.fromTo(host, { x: -10 }, { x: 0, duration: .35, ease: 'elastic.out(1,.3)' });
    })
    .to(st, { kick: 0, lean: 0, duration: .4, ease: 'power2.inOut' }, '+=.15')
    .to(st, { face: .45, duration: .4, ease: 'back.out(2)' })                            // naar de zaal draaien
    .call(() => { audio?.sfx('yay'); P.setPose('juich'); })                              // armen omhoog, lach, hoed op
    .to({}, { duration: 2.2 })                                                           // even zwaaien
    .call(() => P.setPose('staan'))
    .to(st, { face: Math.PI / 2 - .35, duration: .35, ease: 'power2.inOut' })
    .set(st, { walk: 1 })
    .to(bot.position, { x: w + 40 * S, duration: 1.3, ease: 'power1.in' })
    .call(() => { st.walk = 0; cancelAnimationFrame(raf); cv.style.display = 'none'; });

  let raf = 0, t0 = performance.now(), lastStep = 0;
  (function loop() {
    raf = requestAnimationFrame(loop);
    const t = (performance.now() - t0) / 1000;
    st.ph = t * 11;
    const sw = Math.sin(st.ph) * .7 * st.walk;
    if (st.walk > .5 && Math.floor(st.ph / Math.PI) !== lastStep) { lastStep = Math.floor(st.ph / Math.PI);
      const near = Math.min(1, (w + 40 * S - bot.position.x) / (w + 40 * S - stopX));
      if (near > .05) audio?.sfx('step', near * near);
    }
    P.hips.l.rotation.x = sw; P.hips.r.rotation.x = -sw - st.kick;          // rechterbeen trapt (negatief = naar voren)
    if (st.walk > .5) { P.arms.l.rotation.x = -sw * .9; P.arms.r.rotation.x = sw * .9; }
    P.g.rotation.x = st.lean;
    P.tick(t);
    bot.rotation.set(.18, st.face, 0, 'YXZ');
    renderer.render(scene, cam);
  })();
  return { dispose() { cancelAnimationFrame(raf); tl.kill(); renderer.dispose(); cv.remove(); } };
}
