// De presentatie. Dit is de enige plek waar je inhoud aanpast (samen met SCRIPT.md, het script van de spreker).
// Bestanden in talk/ gaan voor op die in app/. Handleiding: docs/content-format.md. Controle: `bin/talk check`.
//
// Dit is de STARTER: "Het wonderbaar leven en dood van den beroemden Pierlala", een zeventiende-eeuws Vlaams straatlied dat in
// Gent bij Van Paemel op losse bladen werd gedrukt, losjes naverteld als presentatie in zes slides. De liedtekst is eeuwen oud
// (vrij van rechten); de verwijzingen komen uit de Nederlandse Liederenbank (Meertens Instituut) en de uitgave van het Willems-Fonds, Gent 1892.
// Elke slide toont stiekem één trucje van de toolkit. Een agent vervangt ze door de slides van jouw script.

export const TALK = {
  title: 'Het wonderbaar leven en dood van Pierlala',
  brand: ['pier', 'lala'],
  kicker: 'Kluchtig liedeken · Gent, vóór 1700',
  subtitle: 'Een drollig ventjen vol genucht, nu in voxels',
  totalMinutes: 7,
  marker: 'hoed',                  // de hoed van Pierlala als herkenningsteken op de straal en in de lagen 'hoed' en 'pierlala' (standaard: 'toren')
  homeName: 'Het kantoor',   // naam van de startplek PLACES.campus
  phases: ['Geboren', 'Gezopen', 'Gestorven', 'Herrezen'],   // of null voor een gewone voortgangslijn
  finale: { text: 'sa sa!', lead: 'Zei Pierlala', thanks: 'Ik leef!', question: 'Vragen?', wink: 'Het deksel ging eraf.' },   // of null voor geen finale; → op de eindkaart: Pierke trapt "Vragen?" weg
};

// Plekken in meter t.o.v. het Belfort: x = oost, z = zuid. campus is de startplek op het titelscherm.
export const PLACES = {
  campus: [34, -96],       // startplek = het kantoor (hier: bij het Stadhuis). Verander dit naar je eigen gebouw: zie docs/places.md
  thuis: [2434, 410],      // (nodig voor de scènes in app/world.js: laat alle plekken staan, voeg er gerust bij)
  belfort: [0, 0], krook: [279, 512], graslei: [-249, -201], michiel: [-297, -25],
  gravensteen: [-279, -394], stadhuis: [34, -96], vrijdagmarkt: [93, -300],
};

export const DOSSIER = [];       // optioneel: documenten bij de D-toets [id, titel, pad, regel, [slidenummers]]
export const COVER_VIDEO = null; // optioneel: { src: 'media/x.mp4', poster: 'media/x.jpg', after: '<p>…</p>' }

// Spreektekst op het titelscherm: [0] titel, [1] intro, [2] na de openingsvideo (leeg zonder video).
// <b>[→]</b> markeert elke klik in de spreektekst.
export const COVER_NOTES = [
  `<p>Titelscherm. Heel Gent in blokjes. Druk → om in te zoomen op het kantoor, waar Pierlala zijn testament liet maken.</p>`,
  `<p>Komt hier al by en hoort een klucht. Het is van Pierlala, een drollig ventjen vol genucht, de vreugd van zijn papa. In de zeventiende eeuw werd zijn lied in Gent gedrukt, en het werd bij elke nieuwe gebeurtenis opnieuw gezongen: bij de Fransen, bij de verkiezingen, bij alles waar een mens het deksel van zijn kist wil schoppen.</p>`,
  ``,
];

// Elke slide: een plek in de stad, een camerastand, een paneel met stappen en de spreektekst.
//   steps  = aantal klikken binnen de slide (= aantal .step-blokken = aantal <b>[→]</b> in notes)
//   layer  = optioneel ('pierlala' = het poppetje met houdingen per klik in poses, 'hoed' = zwevende hoed): naam van een 3D-scène uit app/world.js (docs/scenes.md). Standaard geldt de id: een id als 'keten' of 'slot' kiest dus meteen die scène!
//            Een onbekende naam geeft de standaard voxeltoren met het label van de slide (pin).
export const ALL_SLIDES = [
  {
    id: 'ventje', layer: 'pierlala', poses: ['staan', 'juich', 'staan'], place: 'graslei', where: 'Graslei', pin: 'Pierlala, erfgenaam', minutes: 1, phase: 0, curve: 0.08,
    view: { pos: [1, 180, 99], target: [-249, 50, -201] },
    panel: `
      <p class="kicker">01 · Het ventjen</p>
      <h2>Een drollig ventjen vol genucht</h2>
      <p class="lead">Eigenaar van één papa, één mama en alle verwachtingen.</p>
      <div class="step card"><b>Het businessmodel</b><p>Papa en mama zeggen: "gij wordt haast meester van ons goed". Pierlala hoort alleen "haast".</p></div>
      <div class="step card purple"><b>Tip voor jouw presentatie</b><p>Eén idee per slide. Pierlala heeft er ook maar één: erven.</p></div>`,
    steps: 2,
    notes: `<p>Goedemorgen, dames en heren. Aan de Graslei woonde ooit een drollig ventjen vol genucht. Zijn naam: Pierlala, de vreugd van zijn papa.</p>
<p><b>[→]</b> Zijn ouders zijn lief en rijk, en zeggen: "Gij wordt haast meester van ons goed, dus zie wel toe wat gij doet." Het is de enige goede raad die Pierlala nooit heeft opgevolgd.</p>
<p><b>[→]</b> Hij heeft een plan. Het plan heet: papa moet van kant. Zo staat het er echt, in de derde strofe.</p>`,
  },
  {
    id: 'stoop', layer: 'pierlala', poses: ['staan', 'juich', 'juich', 'schrik'], fx: [null, 'regen', 'regen', null], place: 'vrijdagmarkt', where: 'Vrijdagmarkt', pin: 'Stoop bij stoop', minutes: 1, phase: 1, curve: 0.3,
    view: { pos: [343, 180, 0], target: [93, 50, -300] },
    panel: `
      <p class="kicker">02 · De erfenis</p>
      <h2>Stoop bij stoop</h2>
      <p class="lead">Papa sterft. Pierlala nodigt iedereen uit en serveert pap en brij.</p>
      <div class="step card warm"><b>Uitvaart, budgetvriendelijk</b><p>Hij hield niet veel van lekkernij en gaf de vrienden pap en brij. Dat is, ma foi, kostenbeheersing.</p></div>
      <div class="step card red"><b>Het huwelijk</b><p>Hij trouwt met een meisje "na den zwier". De crediteurs trouwen mee.</p></div>
      <div class="step card"><b>Schop in 't gat</b><p>Hij zuipt stoop bij stoop op de Vrijdagmarkt. Zijn wijf krijgt een schop. Dit onderdeel is niet exemplarisch.</p></div>`,
    steps: 3,
    notes: `<p>Papa is dood, och armen. Pierlala nodigt al zijn vrienden uit voor de uitvaart. En omdat hij niet veel van lekkernij hield, kregen ze pap en brij.</p>
<p><b>[→]</b> Daarna trouwt hij. Hij biedt geld courant, houdt een heel plaisante bruiloft, en dan komen de crediteurs van zijn vrouw. Dat is kael, zegt hij.</p>
<p><b>[→]</b> Hij wordt zo dul dat hij raakt op den loop, en met zijn makkers in den krul zuipt hij stoop bij stoop. Thuis krijgt zijn wijf een schop in 't gat.</p>
<p><b>[→]</b> Tip: een slide mag een paar klikken hebben. Meer dan vijf en je publiek wil ook naar huis.</p>`,
  },
  {
    id: 'schildwacht', layer: 'pierlala', poses: ['staan', 'schrik', 'schrik'], fx: [null, 'draak', 'draak'], place: 'gravensteen', where: 'Gravensteen', pin: 'Qui va là?', minutes: 1, phase: 1, curve: 0.46,
    view: { pos: [-29, 180, -94], target: [-279, 50, -394] },
    panel: `
      <p class="kicker">03 · Het leger</p>
      <h2>Wie is daar?</h2>
      <p class="lead">Het geld is op. Pierlala steekt zich soldaat. Dat gaat niet goed.</p>
      <div class="step card"><b>Op wacht</b><p>Nacht, geladen roer, Gravensteen. Hij ziet "den duyvel of zyn moer".</p></div>
      <div class="step card red"><b>Qui va là?</b><p>Het spook antwoordt niet. Pierlala klimt in een boom en valt eruit. Zo ziet een rampenplan eruit.</p></div>`,
    steps: 2,
    notes: `<p>Als zijn schijven op zijn, weet hij geen raad en steekt hij zich soldaat. Hij exerceert, en zijn eerste actie is: poef, paf.</p>
<p><b>[→]</b> Eén nacht staat hij op schildwacht aan het Gravensteen met zijn geladen roer. In het duister ziet hij den duyvel, of zijn moer. Hij roept: qui va là? Het spook vraagt er niet naar.</p>
<p><b>[→]</b> Hij klimt van angst in een boom en valt eruit. Daarna loopt hij naar de dichtstbijzijnde herberg. Een mens heeft zijn prioriteiten.</p>`,
  },
  {
    id: 'testament', layer: 'pierlala', poses: ['staan', 'krank', 'krank'], fx: [null, null, 'vlucht'], place: 'stadhuis', where: 'Stadhuis', pin: 'Het testament', minutes: 1, phase: 2, curve: 0.62,
    view: { pos: [284, 180, 204], target: [34, 50, -96] },
    panel: `
      <p class="kicker">04 · De list</p>
      <h2>Ik sterf (echt waar)</h2>
      <p class="lead">Hij drinkt een zuypken, wordt "nog meer krank" en maakt zijn testament.</p>
      <div class="step card warm"><b>Het zuypken</b><p>Een kandeel: warme drank met eieren en suiker. Medisch gezien onbewezen, sociaal erg effectief.</p></div>
      <div class="step card purple"><b>Het testament</b><p>Hij laat alles na aan "al de vrienden die hy kent". De vrienden komen nu opeens wel.</p></div>`,
    steps: 2,
    notes: `<p>Zijn moeie is intussen gestorven en Pierlala heeft weer geld. Maar hoe raakt hij nu vrij van de soldaterij? Hij weet raad.</p>
<p><b>[→]</b> Eerst een zuypken, dat is een kandeel. Dan: "Ik ben nog meer krank. 't Is aan mijn hart, ik weet niet wat. Ik leef geen ure lang."</p>
<p><b>[→]</b> Aan het Stadhuis laat hij zijn testament opmaken. Alle vrienden die hij kent staan erin. Ze zijn plots erg begaan.</p>`,
  },
  {
    id: 'kist', layer: 'pierlala', poses: ['slapen', 'slapen', 'slapen', 'juich'], coffin: true, fx: [null, null, 'klokken', 'klokken'], place: 'belfort', where: 'Belfort', pin: 'Bim, bom, bom', minutes: 1.5, phase: 2, curve: 0.78,
    view: { pos: [250, 180, 300], target: [0, 50, 0] },
    panel: `
      <p class="kicker">05 · Het hoogtepunt</p>
      <h2>Ik leef!</h2>
      <p class="lead">Gekist met beide billekens bloot, begraven met de trom, en dan toch.</p>
      <div class="step card"><b>Gekist</b><p>Met bey zyn billekens bloot, want niemand wist of dacht dat hij niet dood was. Zo staat het in het lied.</p></div>
      <div class="step card green"><b>Bim, bom, bom</b><p>De klokken van het Belfort luiden. Een halfuur later schopt hij het deksel van de kist.</p></div>
      <div class="step"><p class="big-q">"Ik wel!" zei Pierlala.</p></div>`,
    steps: 3,
    notes: `<p>Pierlala wordt gekist, met bey zijn billekens bloot. Niemand die wist of beter dacht of Pierlala was dood.</p>
<p><b>[→]</b> Hij wordt begraven met de trom, en de klokken luiden bim, bom, bom. Aan het Belfort kunnen we dat zelfs echt horen. Dat is, zei Pierlala, fraey.</p>
<p><b>[→]</b> De vrienden zeggen aan het graf: "Kom, kom. De dooden en komen niet wederom." Een halfuur later schopt hij het deksel van de kist.</p>
<p><b>[→]</b> "Ik wel!" Dat is de slide. Pauze, laat het bezinken, en klik dan pas.</p>`,
  },
  {
    id: 'moraal', layer: 'pierlala', poses: ['bezem', 'bezem', 'staan'], place: 'krook', where: 'De Krook', pin: 'De moraal', minutes: 1.5, phase: 3, curve: 0.92,
    view: { pos: [529, 180, 812], target: [279, 50, 512] },
    panel: `
      <p class="kicker">06 · De moraal</p>
      <h2>Hier uyt!</h2>
      <p class="lead">Pierlala grijpt den bessem en jaagt zijn erfgenamen de deur uit.</p>
      <div class="step card green"><b>Wat hij leerde</b><p>Geld is niet voor het kwisten, vrienden zijn niet voor het flatteren. "Foert, foert!"</p></div>
      <div class="step card purple"><b>Wat jij nu doet</b><p>Geef je script aan de agent. Hij vraagt het, jij antwoordt, en samen maken jullie dit tot jouw verhaal.</p></div>`,
    steps: 2,
    notes: `<p>Thuis vond Pierlala zijn naaste verwanten en vrienden twistend om zijn goed. Hij greep den bessem met haast, en al wie hem zag, stond zeer verbaest. "Hier uyt!"</p>
<p><b>[→]</b> Hij verzoende zich met zijn vrouw, kwistte niet meer, en leefde in liefde en trouw. En als de vrienden terugkwamen: "Foert, foert!" De moraal: volg hem in het goed doen, maar niet in het kwisten.</p>
<p><b>[→]</b> En nu ben jij aan de beurt: dit was de starter. Vervang Pierlala door jouw verhaal.</p>`,
  },
];

export const SLIDES = ALL_SLIDES.filter(s => !s.skip);
