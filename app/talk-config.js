// De instellingen van de presentatie (TALK uit talk/content.js, met standaardwaarden) en het invullen van de vaste teksten in index.html.
import * as content from './content.js';

export const DEFAULTS = {
  title: 'Mijn presentatie',
  brand: ['mijn', 'talk'],           // linksboven: [gewone tekst, gekleurd deel]
  kicker: '',                        // klein bovenschrift op het titelscherm
  subtitle: '',
  startLabel: 'Start',
  totalMinutes: 20,                  // geplande spreektijd: klok en presentatorscherm
  marker: 'toren',                   // herkenningsteken op de straal en in de standaardlaag: 'toren' (voxeltoren) of 'hoed' (Pierlala's hoed)
  homeName: 'Startplek',    // naam van de startplek (PLACES.campus)
  loadingText: 'Gent wordt opgebouwd…',
  phases: null,                      // vier labels onderaan op de verandercurve, of null: dan is het gewoon een voortgangslijn
  dossierTitle: 'Dossier',
  finale: null,                      // null = geen finale; of { text:'sa sa!', lead:'Zei Pierlala', thanks:'Bedankt.', question:'Vragen?', wink:'' }
  labels: {},                        // pintekst van een bestaande scène vervangen: { 'Agent bouwt': 'Model schrijft' }
  screens: [null, null],             // beelden op de twee zwevende schermen (lagen praktijk en support), bv. ['media/a.jpg', 'media/b.jpg']
  candidates: [],                    // beginwaarden voor de voorstellen uit de zaal (laag proef)
};
export const TALK = { ...DEFAULTS, ...(content.TALK || {}) };

export function applyTalk(doc, slides) {
  const $ = s => doc.querySelector(s);
  // curve en phase weglaten mag: dan volgt de lijn de geplande minuten
  const totaal = slides.reduce((m, s) => m + s.minutes, 0) || 1; let acc = 0;
  slides.forEach(s => { acc += s.minutes; if (s.curve == null) s.curve = Math.min(.96, .08 + .88 * (acc / totaal)); if (s.phase == null) s.phase = Math.min(3, Math.floor(s.curve * 4)); });
  doc.title = TALK.title;
  $('#brand').innerHTML = `${TALK.brand[0]}<span>${TALK.brand[1]}</span>`;
  $('#cover .kicker').textContent = TALK.kicker; $('#cover .kicker').hidden = !TALK.kicker;
  $('#cover h1').textContent = TALK.title;
  $('#cover .sub').textContent = TALK.subtitle; $('#cover .sub').hidden = !TALK.subtitle;
  $('#cover .go').textContent = TALK.startLabel;
  $('#loading-text').textContent = TALK.loadingText;
  // curve: labels of een stille voortgangslijn
  doc.querySelectorAll('#curve .phase').forEach((g, i) => {
    if (!TALK.phases) { g.remove(); return; }
    g.querySelector('text').textContent = TALK.phases[i] || '';
  });
  // zonder dossier geen D-toets in de hint
  if (!content.DOSSIER?.length) doc.querySelectorAll('.hint span').forEach(x => { if (x.textContent.includes('dossier')) x.remove(); });
}
