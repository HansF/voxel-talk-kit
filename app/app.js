import { SLIDES, ALL_SLIDES, DOSSIER, COVER_NOTES, COVER_VIDEO } from './content.js';
import { TALK, applyTalk } from './talk-config.js';
import { runSpeaker } from './speaker.js';
import { startFinale } from './finale.js';

const $ = s => document.querySelector(s);
const chan = new BroadcastChannel('voxel-talk-deck');
const presenter = new URLSearchParams(location.search).has('presenter');
const state = { slide: 0, step: 0 };          // slide 0 = titel/overzicht, 1..6
const START = Date.now();
let startedAt = null;

if (presenter) runPresenter(); else runDeck();

// ------------------------------------------------------------------ zaalscherm
async function runDeck() {
  applyTalk(document, SLIDES);
  const { makeWorld } = await import('./world.js');
  const bar = $('#loading .bar i');
  let world;
  try {
    world = await makeWorld($('#city'), $('#pins'), p => bar.style.width = (p * 100) + '%');
  } catch (e) {
    console.warn('3D niet beschikbaar', e);
    world = { layers: {}, fly() {}, activate() {}, step() {}, cover() {} };
  }
  $('#loading').classList.add('done');
  world.layers.overview && (world.layers.overview.go = i => go(i, 0));

  // bolletjes
  const dots = $('#dots');
  SLIDES.forEach((s, i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.textContent = i + 1; b.title = s.where; b.onclick = () => go(i + 1, 0); li.append(b); dots.append(li);
  });
  $('#cover .go').onclick = () => go(0, 1);

  // verandercurve
  const done = $('#curve .done'), you = $('#curve #you'), L = done.getTotalLength();
  done.style.strokeDasharray = L;
  function curveTo(f, phase) {
    gsap.to(done, { strokeDashoffset: L * (1 - f), duration: 1.2, ease: 'power2.inOut' });
    const o = { f: +(you.dataset.f || 0) };
    gsap.to(o, { f, duration: 1.2, ease: 'power2.inOut', onUpdate() { const p = done.getPointAtLength(L * o.f); you.setAttribute('cx', p.x); you.setAttribute('cy', p.y); you.dataset.f = o.f; } });
    document.querySelectorAll('#curve .phase').forEach(g => g.classList.toggle('lit', +g.dataset.p <= phase));
  }

  // klok
  setInterval(() => {
    const s = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0;
    $('#clock').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')} / ${String(TALK.totalMinutes).padStart(2, '0')}:00`;
  }, 500);

  // dossier
  const dos = $('#dossier');
  dos.innerHTML = `<h2>${TALK.dossierTitle}</h2><dl>` + (DOSSIER || []).map(([id, t, path, line, sl]) =>
    { const nr = sl.map(n => SLIDES.indexOf(ALL_SLIDES[n - 1]) + 1).filter(n => n > 0);   // nummers in DOSSIER tellen alle slides, ook overgeslagen
    return `<dt data-id="${id}">${t}${nr.length ? ` <span class="small">· slide ${nr.join(', ')}</span>` : ''}</dt><dd>${line}<br><a href="${path}" target="_blank"><code>${path}</code></a></dd>`; }).join('') + '</dl>';
  function openDoc(id) {
    dos.hidden = false; $('#notes').hidden = true;
    dos.querySelectorAll('dt').forEach(dt => dt.classList.toggle('hl', dt.dataset.id === id));
    dos.querySelector(`dt[data-id="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  // kandidaten (slide 6)
  const KEY = 'voxel-talk-kandidaten';
  const cands = () => JSON.parse(localStorage.getItem(KEY) || JSON.stringify(TALK.candidates));
  function renderCands() {
    const box = $('#cands'); const list = cands();
    if (box) box.innerHTML = list.map((c, i) => `<span>${c.replace(/</g, '&lt;')}<button data-del="${i}" aria-label="Verwijder">×</button></span>`).join('');
    world.layers.proef?.setCandidates(list);
  }

  const panel = $('#panel');
  function render(fromRemote) {
    const { slide, step } = state;
    document.querySelectorAll('#dots button').forEach((b, i) => b.toggleAttribute('aria-current', i + 1 === slide));
    const nb = $('#notes .body'), nf = notesFor(slide, step);
    if (nb.dataset.k !== nf.key) { nb.innerHTML = nf.html; nb.dataset.k = nf.key; }
    state.na = naFilm(slide, step);
    focusCue(nb, nf.cue, $('#notes').hidden ? null : $('#notes'), state.na);
    if (!fromRemote) naarSpreker();
    pushRemote();
  }

  // staat deze klik op een film die niet (meer) speelt? 'kaart' = eindkaart staat er, 'klaar' = weg; anders null
  function naFilm(slide, step) {
    const s = SLIDES[slide - 1];
    if (!(s ? s.videos?.some(v => v.at === step) : step === 2)) return null;
    return $('#theatre').hidden ? 'klaar' : $('#after').classList.contains('show') ? 'kaart' : null;
  }

  // toestand (en filmpositie) naar het sprekersscherm
  function naarSpreker() {
    const f = $('#film');
    chan.postMessage({ ...state, startedAt, video: { t: f.currentTime || 0, d: f.duration || 0, paused: f.paused } });
  }
  ['timeupdate', 'play', 'pause', 'loadedmetadata'].forEach(ev => $('#film').addEventListener(ev, naarSpreker));

  let shown = -1, coverStep = -1;
  function go(slide, step) {
    slide = Math.max(0, Math.min(SLIDES.length, slide));
    if (slide > 0 && !startedAt) startedAt = Date.now();
    const s = SLIDES[slide - 1];
    if (slide !== shown) {
      shown = slide;
      closeTheatre();
      if (!s) {
        panel.classList.remove('show');
        world.activate('overview'); curveTo(0, 0);
      } else {
        $('#cover').classList.remove('show');
        panel.classList.remove('show');
        setTimeout(() => { panel.innerHTML = s.panel; panel.scrollTop = 0; wirePanel(); applyStep(); panel.classList.add('show'); }, 250);
        world.activate(s.layer || s.id, s); flown = null; curveTo(s.curve, s.phase);
      }
    }
    if (!s && (step !== state.step || slide !== state.slide || coverStep !== step)) {
      // titel: stap 0 = heel Gent met de titel, stap 1 = inzoomen op de startplek (camera blijft daarna)
      const fly = slide !== state.slide || coverStep < 0 || !step !== !coverStep;
      coverStep = step;
      $('#cover').classList.toggle('show', step === 0);
      $('#where').textContent = step ? '📍 ' + TALK.homeName : '';
      if (fly) world.cover(step);
    }
    state.slide = slide; state.step = step;
    applyStep(); render();
  }
  let flown = null;
  function stepView(s, step) {        // camera en plaatsnaam per stap (stepViews), anders die van de slide
    let v = { view: s.view, where: s.where };
    for (const [k, sv] of Object.entries(s.stepViews || {})) if (step >= +k) v = sv;
    return v;
  }
  function applyStep() {
    const s = SLIDES[state.slide - 1]; if (!s) return;
    const sv = stepView(s, state.step);
    if (sv.view !== flown) { flown = sv.view; world.fly(sv.view); $('#where').textContent = '📍 ' + sv.where; }
    panel.querySelectorAll('.step').forEach((el, i) => {
      const on = i < state.step, fresh = on && !el.classList.contains('on') && i === state.step - 1 && state.step > 0;
      el.classList.toggle('on', on);
      if (fresh && panel.classList.contains('show')) { el.classList.remove('fresh'); void el.offsetWidth; el.classList.add('fresh'); setTimeout(() => el.classList.remove('fresh'), 1700); }
    });
    world.step(state.step);
    if (s.id === 'proef') renderCands();
    const last = panel.querySelectorAll('.step.on'); last[last.length - 1]?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }
  function wirePanel() {
    panel.querySelectorAll('[data-doc]').forEach(b => b.onclick = () => openDoc(b.dataset.doc));
    const p90 = $('#play90'); if (p90) p90.onclick = () => { const a = $('#ninety'); a.currentTime = 0; a.play(); };
    const f = $('#add');
    if (f) f.onsubmit = e => { e.preventDefault(); const v = $('#cand').value.trim(); if (!v) return; localStorage.setItem(KEY, JSON.stringify([...cands(), v].slice(-12))); $('#cand').value = ''; renderCands(); };
    const box = $('#cands'); if (box) box.onclick = e => { const i = e.target.dataset.del; if (i == null) return; const l = cands(); l.splice(+i, 1); localStorage.setItem(KEY, JSON.stringify(l)); renderCands(); };
  }

  // video (slide 2)
  const film = $('#film'), th = $('#theatre');
  function openTheatre(v) {
    if (film.getAttribute('src') !== v.src) { film.src = v.src; film.poster = v.poster || ''; }
    $('#after').innerHTML = v.after || '';
    th.hidden = false; $('#after').classList.remove('show'); film.currentTime = 0; film.controls = true; playFilm();
  }
  let blocked = false;                                   // Chrome laat geen geluid toe vóór een klik/toets op deze pagina
  function playFilm() {
    film.muted = false;
    film.play().then(() => { blocked = false; $('#unlock').hidden = true; pushRemote(); })
      .catch(e => {
        if (e.name !== 'NotAllowedError') return;
        blocked = true; $('#unlock').hidden = false; film.muted = true; film.play().catch(() => {}); pushRemote();
      });
  }
  function geefGeluid() {
    if (!blocked) return;
    blocked = false; $('#unlock').hidden = true;
    if (film.muted && !th.hidden && !$('#after').classList.contains('show')) { film.currentTime = 0; playFilm(); }
    film.muted = false; pushRemote();
  }
  addEventListener('pointerdown', geefGeluid, true);
  addEventListener('keydown', e => { if (e.key !== 'Escape') geefGeluid(); }, true);   // Escape telt niet als gebaar
  function closeTheatre() { if (!th.hidden) { film.pause(); th.hidden = true; } }
  film.onended = () => $('#after').classList.add('show');

  function next() {
    if (finale) return finale.next();                    // tijdens de finale niets; op de eindkaart: de trappende robot
    if (!th.hidden) { if (!$('#after').classList.contains('show')) { film.pause(); $('#after').classList.add('show'); return; } th.hidden = true; return; }
    const s = SLIDES[state.slide - 1];
    if (!s) { if (state.step === 1) { if (!COVER_VIDEO) return go(1, 0); go(0, 2); return openTheatre(COVER_VIDEO); } return state.step === 0 ? go(0, 1) : go(1, 0); }
    if (state.step < s.steps) { go(state.slide, state.step + 1); const v = s.videos?.find(v => v.at === state.step); if (v) openTheatre(v); return; }
    if (state.slide < SLIDES.length) go(state.slide + 1, 0);
    else if (!finale && TALK.finale) finale = startFinale(world, () => { finale = null; shown = -1; go(state.slide, state.step); });   // na de allerlaatste stap
  }
  let finale = null;

  // ---------------------------------------------------------------- slot op het geluid: niets speelt als het niet in beeld is
  // Geldt voor elke weg naar play() (knoppen, gsm, mediatoetsen, videobediening onder de eindkaart, achtergrondtab).
  const inBeeld = el => el === film && !th.hidden && !$('#after').classList.contains('show') && document.visibilityState === 'visible';
  const bewaak = el => { if (!el.paused && !inBeeld(el)) el.pause(); };
  ['play', 'playing', 'timeupdate'].forEach(ev => document.addEventListener(ev, e => bewaak(e.target), true));   // media-events bubbelen niet: capture
  const zicht = new MutationObserver(() => { bewaak(film); render(); });   // theater dicht of eindkaart erover: meteen stil, en de spreektekst schuift mee
  zicht.observe(th, { attributeFilter: ['hidden'] });
  zicht.observe($('#after'), { attributeFilter: ['class'] });
  film.disablePictureInPicture = true; film.disableRemotePlayback = true;
  let hervat = false;                                           // door het wegklikken gepauzeerd: bij terugkeer verder
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { if (hervat && !th.hidden && !$('#after').classList.contains('show')) playFilm(); hervat = false; return; }
    hervat = !th.hidden && !film.paused; film.pause();
    finale?.stop();                                             // de finalemuziek loopt anders door in een onzichtbare tab
  });
  // films uit het dossier spelen in dit venster, niet in een los tabblad dat op de achtergrond doorloopt
  dos.addEventListener('click', e => {
    const a = e.target.closest('a[href$=".mp4"]'); if (!a) return;
    e.preventDefault(); dos.hidden = true; openTheatre({ src: a.getAttribute('href') });
  });

  function prev() {
    if (finale) return finale.stop();
    if (!th.hidden) { closeTheatre(); return go(state.slide, Math.max(0, state.step - 1)); }
    if (state.step > 0) return go(state.slide, state.step - 1);
    if (state.slide > 0) go(state.slide - 1, state.slide > 1 ? SLIDES[state.slide - 2].steps : 2);
  }

  addEventListener('keydown', e => {
    if (finale) { if (e.key === 'Escape' || e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); finale.stop(); } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); finale.next(); } return; }
    if (e.target.matches('input')) { if (e.key === 'Escape') e.target.blur(); return; }
    if (e.target === film && e.key === ' ') { e.preventDefault(); film.paused ? film.play() : film.pause(); return; }  // na klikken op de videoschuif
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (readKey(e)) return;
    const k = e.key;
    if (k === 'ArrowRight' || k === ' ' || k === 'PageDown') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); prev(); }
    else if (k === 'Escape' && !$('#theatre').hidden) { closeTheatre(); }
    else if (k === 'Escape') { if (!$('#dossier').hidden || !$('#notes').hidden) { $('#dossier').hidden = $('#notes').hidden = true; } else go(0, 0); }
    else if (k >= '1' && k <= '9') go(Math.min(+k, SLIDES.length), 0);
    else if (k === 'n' || k === 'N') { $('#notes').hidden = !$('#notes').hidden; $('#dossier').hidden = true; if (!$('#notes').hidden) focusCue($('#notes .body'), notesFor(state.slide, state.step).cue, $('#notes'), state.na); }
    else if (k === 'd' || k === 'D') { $('#dossier').hidden = !$('#dossier').hidden; $('#notes').hidden = true; }
    else if (k === 'p' || k === 'P') window.open('?presenter', 'presenter', 'width=1200,height=800');
    else if (k === 'f' || k === 'F') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    else if (k === 't' || k === 'T') $('#clock').classList.toggle('hide');
    else if (k === 'r' || k === 'R') toggleQR();
  });
  chan.onmessage = ({ data }) => {
    if (data.cmd === 'next') next(); else if (data.cmd === 'prev') prev(); else if (data.cmd === 'go') go(data.slide, 0);
    else if (data.cmd === 'hello') render();
  };
  $('#brand').onclick = e => { e.preventDefault(); go(0, 0); };

  // ---------------------------------------------------------------- gsm-afstandsbediening (serve.py)
  let remoteOn = false, lastPush = 0, pushTimer = null;
  function remoteState() {
    const s = SLIDES[state.slide - 1];
    return {
      slide: state.slide, step: state.step, steps: s ? s.steps : 2, total: SLIDES.length, startedAt, title0: TALK.title,
      where: s ? stepView(s, state.step).where : (state.step ? TALK.homeName : 'Titelscherm'),
      title: s ? (s.panel.match(/<h2>(.*?)<\/h2>/) || [])[1] : TALK.title,
      notes: notesFor(state.slide, state.step).html, cue: notesFor(state.slide, state.step).cue, na: state.na,
      nextVideo: s ? !!s.videos?.some(v => v.at === state.step) : (state.step === 1 && !!COVER_VIDEO),
      blocked, video: { open: !th.hidden, paused: film.paused, t: film.currentTime || 0, d: film.duration || 0, after: $('#after').classList.contains('show') },
    };
  }
  function pushRemote() {
    if (!remoteOn) return;
    const now = Date.now(); clearTimeout(pushTimer);
    if (now - lastPush < 250) { pushTimer = setTimeout(pushRemote, 260); return; }
    lastPush = now;
    fetch('/api/deck/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(remoteState()) }).catch(() => {});
  }
  let lastTU = 0;
  ['play', 'pause', 'seeked', 'loadedmetadata', 'ended'].forEach(ev => film.addEventListener(ev, pushRemote));
  film.addEventListener('timeupdate', () => { if (Date.now() - lastTU > 1000) { lastTU = Date.now(); pushRemote(); } });
  function remoteCmd(d) {
    const c = d.cmd;
    if (c === 'next') next(); else if (c === 'prev') prev(); else if (c === 'go') go(d.slide, 0);
    else if (c === 'close') { closeTheatre(); pushRemote(); }
    else if (!th.hidden && (c === 'toggle' || c === 'play' || c === 'pause')) {
      if (c === 'toggle' ? film.paused : c === 'play') { $('#after').classList.remove('show'); playFilm(); } else film.pause();
    }
    else if (!th.hidden && c === 'seek' && isFinite(d.t)) { $('#after').classList.remove('show'); film.currentTime = Math.max(0, Math.min(film.duration || 0, d.t)); }
    else if (!th.hidden && c === 'seekBy' && isFinite(d.by)) { $('#after').classList.remove('show'); film.currentTime = Math.max(0, Math.min(film.duration || 0, film.currentTime + d.by)); }
    else if (c === 'hello') pushRemote();
  }
  fetch('/api/remote/info').then(r => r.ok ? r.json() : null).then(info => {
    if (!info) return;                                   // gewone http.server: geen afstandsbediening
    remoteOn = true;
    const es = new EventSource('/api/deck/events');
    es.onmessage = e => { try { remoteCmd(JSON.parse(e.data)); } catch {} };
    es.onopen = pushRemote;
  }).catch(() => {});
  let qrTimer = null;
  async function drawQR() {                              // QR-code in de browser (geen qrencode nodig, ook op Windows)
    const box = $('#qr'), p = box.querySelector('p'), out = box.querySelector('.code');
    let info; try { info = await (await fetch('/api/remote/info', { cache: 'no-store' })).json(); } catch { info = null; }
    if (!info) { out.innerHTML = ''; p.textContent = 'Start de presentatie met start.bat of ./start.sh om de gsm-afstandsbediening te gebruiken.'; return; }
    if (!info.ready) { out.innerHTML = ''; p.textContent = 'Tunnel van Cloudflare wordt opgezet…'; qrTimer = setTimeout(drawQR, 1000); return; }
    const { renderSVG } = await import('./vendor/uqr.mjs');
    out.innerHTML = renderSVG(info.url, { ecc: 'M', border: 2 });
    $('#qrurl').textContent = info.url;
    p.textContent = info.phone ? 'Gsm verbonden ✓' : info.tunnel ? 'Scan met je gsm (wifi of 4G) om de presentatie te bedienen.' : 'Scan met je gsm (zelfde wifi) om de presentatie te bedienen.';
    qrTimer = setTimeout(drawQR, 2000);
  }
  function toggleQR() {
    const box = $('#qr'); box.hidden = !box.hidden; clearTimeout(qrTimer);
    if (!box.hidden) drawQR();
  }
  $('#qr').onclick = () => { $('#qr').hidden = true; clearTimeout(qrTimer); };

  const h = location.hash.match(/^#(\d+)$/);
  go(h ? +h[1] : 0, 0);
  addEventListener('hashchange', () => { const m = location.hash.match(/^#(\d+)$/); if (m) go(+m[1], 0); });
}

// ------------------------------------------------------------------ spreeknotities volgen de klikken
// Welke notities en welke cue bij een stand horen. Titelscherm: vanaf de intro staan intro en
// na-de-video samen, zodat de huidige alinea bovenaan komt met de vervolgtekst eronder.
// Zet op elke plek waar geklikt moet worden een duidelijke KLIK-balk, met wat er dan verschijnt.
function metKlikken(html, wat, films = [], einde = '') {
  const t = document.createElement('template'); t.innerHTML = html;
  const balk = (tekst, extra, n) => { const d = document.createElement('div'); d.className = 'klik' + (extra ? ' ' + extra : ''); if (n) d.dataset.n = n; d.textContent = tekst; return d; };
  let n = 0;
  for (const el of [...t.content.children]) {
    const b = [...el.querySelectorAll('b')].find(x => x.textContent.trim().startsWith('[→'));
    if (!b) continue;
    n++;
    const film = films.includes(n), duur = (b.textContent.match(/\d+:\d\d/) || [])[0];
    const marker = balk(`▶ KLIK ${n} · ${film ? `film start${duur ? ` (${duur})` : ''}` : wat[n - 1] || ''}`, '', n);
    el.before(marker);
    if (film) marker.after(balk('▶ KLIK na de film · eindkaart weg', 'sluit'));
    b.remove();
    if (!el.textContent.trim()) el.remove();
  }
  if (einde) t.content.append(balk(`▶ KLIK ${n + 1} · ${einde}`, '', n + 1));
  return t.innerHTML;
}
function kaartNamen(s) { const t = document.createElement('template'); t.innerHTML = s.panel; return [...t.content.querySelectorAll('.step')].map(el => (el.querySelector('b, .big-q, span')?.textContent || '').replace('▶', '').trim()); }
function notesFor(slide, step) {
  if (slide) {
    const s = SLIDES[slide - 1], nx = SLIDES[slide];
    const films = (s.videos || []).map(v => v.at);
    return { html: metKlikken(s.notes, kaartNamen(s), films, nx ? `volgende slide: ${nx.where}` : 'finale'), key: `s${slide}`, cue: step };
  }
  const eerste = SLIDES[0]?.where || 'slide 1';
  return step
    ? { html: COVER_VIDEO ? metKlikken(COVER_NOTES[1] + COVER_NOTES[2], ['', `naar ${eerste}`], [1]) : metKlikken(COVER_NOTES[1], [], [], `naar ${eerste}`), key: 'c1', cue: step - 1 }
    : { html: metKlikken(COVER_NOTES[0], [], [], `naar ${TALK.homeName}`), key: 'c0', cue: 0 };
}
// Het stuk van KLIK n tot de volgende balk licht op; de balk die hierna komt knippert.
// Na (of bij het overslaan van) een film springt de tekst naar wat je daarna vertelt.
function focusCue(box, step, scroller, na) {
  let cur = null, n = 0;
  const film = !!box.querySelector(`.klik[data-n="${step}"] + .sluit`);
  for (const el of box.children) {
    if (el.dataset.n) n = +el.dataset.n;
    const marker = +el.dataset.n === step, sluit = n === step && el.classList.contains('sluit');
    el.classList.toggle('cue-now', n === step && !(na && marker));
    el.classList.toggle('cue-read', n < step || !!(na && marker) || (na === 'klaar' && sluit));
    el.classList.toggle('volgende', film && na !== 'klaar' ? sluit : +el.dataset.n === step + 1);
    if (na ? sluit : marker) cur = el;
  }
  if (!scroller) return;
  const top = cur ? cur.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 16 : 0;
  scroller.scrollTo({ top: Math.max(0, top), behavior: document.visibilityState === 'visible' ? 'smooth' : 'instant' });
}

// ------------------------------------------------------------------ leesgrootte spreeknotities (+ / −), onthouden en gedeeld tussen vensters
const READ_KEY = 'voxel-talk-leesgrootte';
const applyRead = () => document.documentElement.style.setProperty('--read', localStorage.getItem(READ_KEY) || 1);
function readKey(e) {
  const up = e.key === '+' || e.key === '=' || e.code === 'NumpadAdd', down = e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract';
  if (!up && !down) return false;
  const v = Math.min(3, Math.max(.6, (+localStorage.getItem(READ_KEY) || 1) * (up ? 1.12 : 1 / 1.12)));
  localStorage.setItem(READ_KEY, v.toFixed(3)); applyRead(); e.preventDefault(); return true;
}
applyRead(); addEventListener('storage', e => { if (e.key === READ_KEY) applyRead(); });

// ------------------------------------------------------------------ presentatorscherm
function runPresenter() { runSpeaker({ SLIDES, notesFor, chan, readKey }); }
