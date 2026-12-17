// Sprekersscherm (toets P, of ?presenter): wat zeg je nu, wat doet je volgende klik, en lig je op schema.
import { TALK } from './talk-config.js';
const DUUR = TALK.totalMinutes;   // minuten voor de hele presentatie
const el = (sel, root = document) => root.querySelector(sel);
const mm = m => { const s = Math.max(0, Math.round(m * 60)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const titel = s => (s.panel.match(/<h2>(.*?)<\/h2>/) || [])[1] || s.where;

// De spreektekst opknippen per klik: stuk 0 is vóór de eerste klik, stuk n hoort na klik n.
function knip(html) {
  const t = document.createElement('template'); t.innerHTML = html;
  const stuk = () => ({ voor: '', na: '', film: false, label: '' });
  const stukken = [stuk()];
  for (const node of t.content.children) {
    const s = stukken[stukken.length - 1];
    if (node.classList.contains('klik')) {
      if (node.dataset.n) stukken.push({ ...stuk(), label: node.textContent.replace(/^▶ KLIK \d+ · /, '') });
      else s.film = true;
    } else s[s.film ? 'na' : 'voor'] += node.outerHTML;
  }
  return stukken;
}

export function runSpeaker({ SLIDES, notesFor, chan, readKey }) {
  document.body.classList.add('presenter');
  document.title = 'Spreker · ' + TALK.title;
  const pv = document.createElement('div'); pv.id = 'pv'; document.body.append(pv);
  // de geplande minuten per slide, herschaald zodat het totaal precies DUUR is
  const schaal = DUUR / SLIDES.reduce((m, s) => m + s.minutes, 0);
  const plan = []; SLIDES.reduce((m, s, i) => { plan[i] = [m, m + s.minutes * schaal]; return plan[i][1]; }, 0);

  pv.innerHTML = `
    <header>
      <div class="klok"><b id="s-tijd">0:00</b><span>/ ${DUUR}:00</span></div>
      <div id="s-baan">${SLIDES.map((s, i) => `<button data-go="${i + 1}" style="flex:${s.minutes}"><i></i><span>${i + 1} · ${s.where.split(' → ')[0]}</span></button>`).join('')}<em id="s-nu"></em></div>
      <div id="s-tempo">klaar om te starten</div>
    </header>
    <main>
      <div class="kop"><div><small id="s-waar"></small><h1 id="s-titel"></h1></div><ol id="s-stappen"></ol></div>
      <section id="s-zeg"><label></label><div class="tekst"></div></section>
      <div id="s-film"><span></span><div><i></i></div></div>
      <button id="s-klik" data-c="next"><small>KLIK →</small><b></b></button>
    </main>
    <aside>
      <section><label>Op het scherm</label><ul id="s-scherm"></ul></section>
      <section id="s-straks"><label>Daarna zeg je</label><div></div></section>
      <nav><button data-c="prev">← Terug</button><button data-c="next">Verder →</button></nav>
      <p>→ verder · ← terug · 1–8 springen · + − tekstgrootte</p>
    </aside>`;

  let st = { slide: 0, step: 0, startedAt: null, video: {} }, vorige = '';
  const stuur = msg => chan.postMessage(msg);

  function tekenTekst(nf, stukken, k, fase) {
    const s = SLIDES[st.slide - 1];
    const nu = stukken[k] || stukken[0];
    const speelt = fase === 'speelt';
    const tekst = nu.film ? nu.na : nu.voor;
    const zeg = el('#s-zeg'), box = el('.tekst', zeg);
    zeg.className = speelt ? 'wacht' : '';
    el('label', zeg).textContent = speelt ? 'Film speelt · dit zeg je erna' : 'Nu zeg je';
    box.innerHTML = tekst || '<p class="stil">Klik meteen door.</p>';
    // zo groot mogelijk, maar altijd in zijn geheel zichtbaar
    let px = 36 * (+localStorage.getItem('voxel-talk-leesgrootte') || 1);
    box.style.fontSize = `${px}px`;
    while (box.scrollHeight > box.clientHeight && px > 17) box.style.fontSize = `${--px}px`;
    box.scrollTop = 0;

    const volgend = stukken[k + 1];
    const knop = el('#s-klik');
    const actie = speelt ? 'film overslaan' : fase === 'kaart' ? 'eindkaart weg' : volgend?.label || 'einde';
    knop.className = speelt ? 'zacht' : '';
    el('b', knop).textContent = actie;
    // wat komt er na dit stuk; aan het eind van een slide is dat het begin van de volgende
    let straks = volgend && (volgend.voor || volgend.na);
    if (!straks && st.slide < SLIDES.length) {
      const [a, b] = knip(notesFor(st.slide + 1, 0).html);
      straks = `<p><b>${titel(SLIDES[st.slide])}</b></p>${a.voor || b?.voor || ''}`;
    }
    el('#s-straks div').innerHTML = straks || '<p class="stil">—</p>';

    el('#s-waar').textContent = s ? `Slide ${st.slide} van ${SLIDES.length} · ${s.where}` : 'Titelscherm';
    el('#s-titel').textContent = s ? titel(s) : TALK.title;
    el('#s-stappen').innerHTML = stukken.slice(1).map((_, i) => `<li class="${i < k ? 'gedaan' : i === k ? 'straks' : ''}"></li>`).join('');
    el('#s-scherm').innerHTML = stukken.slice(1).map((x, i) => `<li class="${i + 1 < k ? 'gedaan' : i + 1 === k ? 'nu' : ''}">${x.label}</li>`).join('');
  }

  function draw() {
    const s = SLIDES[st.slide - 1], nf = notesFor(st.slide, st.step), stukken = knip(nf.html), k = Math.max(0, nf.cue);
    const film = !!stukken[k]?.film;
    const fase = !film ? '' : st.na || 'speelt';
    const sleutel = [nf.key, k, fase, localStorage.getItem('voxel-talk-leesgrootte'), innerWidth, innerHeight].join('|');
    if (sleutel !== vorige) { vorige = sleutel; tekenTekst(nf, stukken, k, fase); }

    const v = st.video || {}, balk = el('#s-film');
    balk.classList.toggle('aan', fase === 'speelt');
    if (fase === 'speelt' && v.d) {
      el('span', balk).textContent = `${v.paused ? 'Gepauzeerd' : 'Nog'} ${mm((v.d - v.t) / 60)}`;
      el('i', balk).style.width = `${(v.t / v.d) * 100}%`;
    }

    const t = st.startedAt ? (Date.now() - st.startedAt) / 60000 : 0;
    el('#s-tijd').textContent = mm(t);
    el('#s-nu').style.left = `${Math.min(1, t / DUUR) * 100}%`;
    el('#s-baan').querySelectorAll('button').forEach((b, i) => { b.className = i + 1 === st.slide ? 'nu' : i + 1 < st.slide ? 'gedaan' : ''; });
    const tempo = el('#s-tempo');
    let [tekst, soort] = ['klaar om te starten', ''];
    if (st.startedAt && s) {
      const [van, tot] = plan[st.slide - 1];
      [tekst, soort] = t > tot ? [`${mm(t - tot)} achter`, 'laat'] : t < van ? [`${mm(van - t)} voor`, 'vroeg'] : [`op schema · nog ${mm(tot - t)} voor deze slide`, 'goed'];
    }
    tempo.textContent = tekst; tempo.className = soort;
  }

  pv.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    b.blur();
    stuur(b.dataset.go ? { cmd: 'go', slide: +b.dataset.go } : { cmd: b.dataset.c });
  });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (readKey(e)) return draw();
    const cmd = ['ArrowRight', ' ', 'PageDown'].includes(e.key) ? { cmd: 'next' } : ['ArrowLeft', 'PageUp'].includes(e.key) ? { cmd: 'prev' }
      : e.key >= '1' && e.key <= String(SLIDES.length) ? { cmd: 'go', slide: +e.key } : null;
    if (cmd) { e.preventDefault(); stuur(cmd); }           // preventDefault: een knop met focus telt anders dubbel
  });
  addEventListener('resize', draw);
  chan.onmessage = ({ data }) => { if (data.cmd) return; st = data; draw(); };
  stuur({ cmd: 'hello' });
  setInterval(draw, 500); draw();
  document.fonts.ready.then(() => { vorige = ''; draw(); });
}
