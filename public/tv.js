'use strict';
const $ = s => document.querySelector(s);
const W = 1920, H = 1080, ui = $('#ui'), vid = $('#mains');
const R = (a, b) => a + Math.random() * (b - a), au = l => l[Math.random() * l.length | 0];
const LET = 'ABCDEFGHIJKL';

// petit constructeur DOM : le texte passe toujours par du texte brut
function h(tag, cls, ...enf) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const x of enf.flat()) if (x != null) e.append(x);
  return e;
}
const wa = (t, cls = '') => { const e = h('div', 'wa ' + cls, t); e.dataset.t = t; return e; };
function cadrer() {
  const k = Math.min(innerWidth / W, innerHeight / H);
  $('#scene').style.transform = `scale(${k}) translate(-50%,-50%)`;
}
addEventListener('resize', cadrer); cadrer();

const TROPHEE = `<svg viewBox="30 30 240 250" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="o" x1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff7c0"/><stop offset=".45" stop-color="#ffc928"/><stop offset="1" stop-color="#b86a00"/></linearGradient></defs>
<g stroke="#6d3200" stroke-width="6" stroke-linejoin="round"><path d="M85 272h130l-14-44H99z" fill="#5b1a8c"/><path d="M60 228h180v-20H60z" fill="url(#o)"/><path d="M48 208c0-74 42-122 84-128 0-34 36-34 36 0 42 6 84 54 84 128z" fill="url(#o)"/></g>
<g fill="#17120c" stroke="#fffdf0" stroke-width="10"><ellipse cx="112" cy="146" rx="27" ry="18"/><ellipse cx="188" cy="146" rx="27" ry="18"/></g><path d="M139 146h22" stroke="#fffdf0" stroke-width="9"/>
<path d="M150 178c-14-12-32-6-46 8 18 6 36 4 46-4 10 8 28 10 46 4-14-14-32-20-46-8z" fill="#3a1d00"/></svg>`;
const trophee = () => { const d = h('div', 'trophee'); d.innerHTML = TROPHEE; return d; };

// ---------- sons synthetises : clochettes douces + musique de Noel ----------
let ac, sortie, effets, musique, bruit, muet = false, sansMusique = false;
const hz = m => 440 * 2 ** ((m - 69) / 12);
// une clochette (fondamentale + harmoniques qui s'eteignent vite) : doux et festif
function cloche(f, t, d = .6, v = .1, bus = effets) {
  [[1, 1], [2, .35], [3.01, .12]].forEach(([k, a]) => {
    const g = ac.createGain(), s = ac.createOscillator();
    s.type = 'sine'; s.frequency.value = f * k;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * a, t + .008);
    g.gain.exponentialRampToValueAtTime(.0001, t + d / k ** .5);
    s.connect(g).connect(bus); s.start(t); s.stop(t + d + .05);
  });
}
function grelot(t, v = .05, bus = effets) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = bruit; f.type = 'highpass'; f.frequency.value = 7000;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .12);
  s.connect(f).connect(g).connect(bus); s.start(t); s.stop(t + .15);
}
// garde la signature historique (frequence, duree, options) mais en son de cloche, sans glissando grincant
function note(f, d = .2, o = {}) {
  if (!ac || muet) return;
  cloche(f, ac.currentTime + (o.q || 0), Math.max(d, .25), Math.min(o.v || .1, .1));
}
const gamme = (notes, ecart, d, v) => { if (!ac || muet) return; const t = ac.currentTime; notes.forEach((m, i) => cloche(hz(m), t + i * ecart, d, v)); };
const son = {
  fanfare() { if (!ac || muet) return; const t = ac.currentTime; gamme([72, 76, 79, 84, 79, 84, 88], .12, .9, .09); for (let i = 0; i < 12; i++) grelot(t + i * .07, .06); },
  boing() { gamme([79, 84], .07, .4, .06); },
  splash() { if (!ac || muet) return; const t = ac.currentTime; for (let i = 0; i < 6; i++) grelot(t + i * .04, .07); },
  tic() { if (!ac || muet) return; grelot(ac.currentTime, .035); },
  valide() { gamme([84, 91], .08, .45, .07); },
  suspense() { baisser(3); gamme([60, 63, 67, 63, 60, 63, 67, 70], .3, 1.2, .05); },
  gagne() { if (!ac || muet) return; const t = ac.currentTime; gamme([72, 76, 79, 84, 88, 91], .09, 1, .08); for (let i = 0; i < 8; i++) grelot(t + i * .08, .05); },
  trombone() { gamme([67, 66, 65, 64], .28, .7, .07); },
  erreur() { gamme([69, 65], .14, .45, .06); },
  // course eclair : souffle qui monte et retombe
  whoosh() {
    if (!ac || muet) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bruit; s.loop = true; f.type = 'bandpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(3500, t + .2); f.frequency.exponentialRampToValueAtTime(600, t + .4);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.4, t + .15); g.gain.exponentialRampToValueAtTime(.0001, t + .42);
    s.connect(f).connect(g).connect(effets); s.start(t); s.stop(t + .45);
  },
  // rire diabolique : des « ha » graves qui descendent
  rire() {
    if (!ac || muet) return; const t0 = ac.currentTime;
    [0, 1, 2, 3, 4, 5].forEach(i => {
      const t = t0 + i * .17, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(190 - i * 12, t); o.frequency.exponentialRampToValueAtTime(130 - i * 10, t + .13);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.07, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .14);
      o.connect(g).connect(effets); o.start(t); o.stop(t + .15);
    });
  },
  // explosion : grondement grave qui s'eteint lentement + coup sourd
  boum() {
    if (!ac || muet) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bruit; s.loop = true; f.type = 'lowpass';
    f.frequency.setValueAtTime(2500, t); f.frequency.exponentialRampToValueAtTime(80, t + 1.4);
    g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
    s.connect(f).connect(g).connect(effets); s.start(t); s.stop(t + 1.65);
    const o = ac.createOscillator(), go = ac.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(28, t + .5);
    go.gain.setValueAtTime(.6, t); go.gain.exponentialRampToValueAtTime(.0001, t + .6);
    o.connect(go).connect(effets); o.start(t); o.stop(t + .62);
  },
  // un public qui hue : plusieurs voix graves « houuu » qui descendent, filtrees
  huee(v = 1) {
    if (!ac || muet) return; const t = ac.currentTime, f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05 * v, t + .25); g.gain.setValueAtTime(.05 * v, t + 1.1); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
    f.connect(g).connect(effets);
    for (let i = 0; i < 7; i++) {
      const o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), f0 = R(130, 210);
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * .75, t + 1.5);
      lfo.frequency.value = R(4, 7); lg.gain.value = 4; lfo.connect(lg).connect(o.frequency);
      o.connect(f); o.start(t + R(0, .15)); lfo.start(t); o.stop(t + 1.65); lfo.stop(t + 1.65);
    }
  },
  // un ronflement : on inspire en raclant, puis on souffle
  ronfle() {
    if (!ac || muet) return; const t = ac.currentTime;
    for (const [d, l, f0, f1, vol] of [[0, .75, 55, 80, .09], [.95, .6, 45, 34, .04]]) {
      const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t + d); o.frequency.linearRampToValueAtTime(f1, t + d + l); f.type = 'lowpass'; f.frequency.value = 700;
      g.gain.setValueAtTime(.0001, t + d); g.gain.linearRampToValueAtTime(vol, t + d + l * .6); g.gain.exponentialRampToValueAtTime(.0001, t + d + l);
      o.connect(f).connect(g).connect(effets); o.start(t + d); o.stop(t + d + l + .02);
    }
  },
  // glou glou glou
  glou() {
    if (!ac || muet) return;
    for (let i = 0; i < 4; i++) {
      const t = ac.currentTime + i * .2, o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(420, t + .1); g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.0001, t + .13);
      o.connect(g).connect(effets); o.start(t); o.stop(t + .14);
    }
  },
  // la perceuse du docteur
  perceuse() {
    if (!ac || muet) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(90, t); for (let i = 0; i < 5; i++) o.frequency.linearRampToValueAtTime(i % 2 ? 190 : 270, t + .15 + i * .15);
    g.gain.setValueAtTime(.05, t); g.gain.setValueAtTime(.05, t + .75); g.gain.exponentialRampToValueAtTime(.0001, t + .95); o.connect(g).connect(effets); o.start(t); o.stop(t + 1);
  },
  // sonnerie de telephone : deux tons qui alternent, deux fois
  sonnerie() { if (!ac || muet) return; const t = ac.currentTime; for (let i = 0; i < 16; i++) cloche(i % 2 ? 1320 : 1760, t + i * .05 + (i >= 8 ? .25 : 0), .1, .05); },
  // reveil qui sonne : sonnerie metallique rapide
  dring() { if (!ac || muet) return; const t = ac.currentTime; for (let i = 0; i < 14; i++) { cloche(i % 2 ? 1900 : 2100, t + i * .055, .12, .05); grelot(t + i * .055, .03); } },
  // notification de SMS
  sms() { if (!ac || muet) return; const t = ac.currentTime; cloche(hz(88), t, .4, .08); cloche(hz(93), t + .13, .6, .08); },
  // choeur d'anges : accord tenu de voix qui vibrent
  choeur() {
    if (!ac || muet) return; const t = ac.currentTime, f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = 1800; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.035, t + .6); g.gain.setValueAtTime(.035, t + 2); g.gain.exponentialRampToValueAtTime(.0001, t + 3.2); f.connect(g).connect(effets);
    for (const m of [60, 67, 72, 76, 79, 84]) {
      const o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = 'triangle'; o.frequency.value = hz(m); lfo.frequency.value = R(4.5, 6); lg.gain.value = hz(m) * .012; lfo.connect(lg).connect(o.frequency);
      o.connect(f); o.start(t); lfo.start(t); o.stop(t + 3.25); lfo.stop(t + 3.25);
    }
  },
  // pneus qui crissent
  crisse() {
    if (!ac || muet) return; const t = ac.currentTime, g = ac.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.03, t + .05); g.gain.setValueAtTime(.03, t + .4); g.gain.exponentialRampToValueAtTime(.0001, t + .75); g.connect(effets);
    for (const f of [1150, 1420, 1730]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * .72, t + .75); o.connect(g); o.start(t); o.stop(t + .78); }
  },
  // cor de guerre : accord grave qui monte
  cor() {
    if (!ac || muet) return; const t = ac.currentTime, f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = 1200; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.07, t + .1); g.gain.setValueAtTime(.07, t + .7); g.gain.exponentialRampToValueAtTime(.0001, t + 1);
    f.connect(g).connect(effets);
    for (const m of [43, 50, 55]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz(m - 2), t); o.frequency.exponentialRampToValueAtTime(hz(m), t + .25); o.connect(f); o.start(t); o.stop(t + 1.05); }
  },
  // etoile gagnee : une note de plus en plus aigue
  etoile(i) { if (!ac || muet) return; const t = ac.currentTime; cloche(hz(79 + i * 5), t, .7, .1); cloche(hz(91 + i * 5), t + .05, .5, .05); for (let k = 0; k < 4; k++) grelot(t + k * .05, .05); },
  // pluie de butin : cascade de pieces
  tresor() { if (!ac || muet) return; const t = ac.currentTime; for (let i = 0; i < 30; i++) { cloche(R(2000, 3600), t + i * .07 + R(0, .04), .2, .035); } gamme([72, 76, 79, 84], .08, .5, .06); },
  // grognement de cochon : deux « groin » rapes
  groin() {
    if (!ac || muet) return;
    for (const d of [0, .28]) {
      const t = ac.currentTime + d, o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(150, t + .2); lfo.frequency.value = 38; lg.gain.value = 45; lfo.connect(lg).connect(o.frequency);
      f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1100, t + .2);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.25, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .24);
      o.connect(f).connect(g).connect(effets); o.start(t); lfo.start(t); o.stop(t + .25); lfo.stop(t + .25);
    }
  },
  // sirene d'alerte : deux tons, trois fois
  sirene() {
    if (!ac || muet) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; for (let i = 0; i < 6; i++) o.frequency.setValueAtTime(i % 2 ? 660 : 880, t + i * .2);
    g.gain.setValueAtTime(.04, t); g.gain.setValueAtTime(.04, t + 1.15); g.gain.exponentialRampToValueAtTime(.0001, t + 1.25);
    o.connect(g).connect(effets); o.start(t); o.stop(t + 1.3);
  },
  // feu qui gronde et crepite pendant 3,5 s
  brasier() {
    if (!ac || muet) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bruit; s.loop = true; f.type = 'lowpass'; f.frequency.value = 500;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.35, t + .5); g.gain.setValueAtTime(.35, t + 3.2); g.gain.exponentialRampToValueAtTime(.0001, t + 3.7);
    s.connect(f).connect(g).connect(effets); s.start(t); s.stop(t + 3.75);
    for (let i = 0; i < 40; i++) grelot(t + R(0, 3.4), R(.02, .06));
  },
  // ames qui hululent : voix aigues qui ondulent et descendent
  fantomes() {
    if (!ac || muet) return; const t = ac.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(), f0 = R(500, 800);
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * .5, t + 1.2); lfo.frequency.value = R(5, 8); lg.gain.value = 30; lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.03, t + .2); g.gain.exponentialRampToValueAtTime(.0001, t + 1.3);
      o.connect(g).connect(effets); o.start(t + i * .1); lfo.start(t); o.stop(t + 1.35); lfo.stop(t + 1.35);
    }
  },
  // clairon militaire
  clairon() { if (!ac || muet) return; const t = ac.currentTime; [[67, 0], [72, .15], [76, .3], [79, .45], [76, .75], [79, .9]].forEach(([m, d]) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = hz(m);
    g.gain.setValueAtTime(.0001, t + d); g.gain.linearRampToValueAtTime(.04, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .14); o.connect(g).connect(effets); o.start(t + d); o.stop(t + d + .15); }); },
  // tambour militaire : coup sourd + caisse claire
  tambour() {
    if (!ac || muet) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bruit; f.type = 'bandpass'; f.frequency.value = 1500; g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.0001, t + .12);
    s.connect(f).connect(g).connect(effets); s.start(t); s.stop(t + .13); son.ballon();
  },
  // frappe dans le ballon : un « pouf » grave
  ballon() {
    if (!ac || muet) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(50, t + .12);
    g.gain.setValueAtTime(.35, t); g.gain.exponentialRampToValueAtTime(.0001, t + .15);
    o.connect(g).connect(effets); o.start(t); o.stop(t + .16);
  },
  // la voix qui casse : une note tenue qui deraille d'un coup vers l'aigu et chevrote
  couac() {
    if (!ac || muet) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.setValueAtTime(880, t + .12); o.frequency.exponentialRampToValueAtTime(520, t + .5);
    lfo.frequency.value = 18; lg.gain.value = 40; lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.06, t + .03); g.gain.setValueAtTime(.06, t + .4); g.gain.exponentialRampToValueAtTime(.0001, t + .6);
    o.connect(g).connect(effets); o.start(t); lfo.start(t); o.stop(t + .62); lfo.stop(t + .62);
  },
  // coup de sifflet de l'arbitre : deux aigus qui roulent
  sifflet() {
    if (!ac || muet) return; const t = ac.currentTime, g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05, t + .02); g.gain.setValueAtTime(.05, t + .4); g.gain.exponentialRampToValueAtTime(.0001, t + .55);
    g.connect(effets); lfo.frequency.value = 32; lg.gain.value = 110; lfo.connect(lg); lfo.start(t); lfo.stop(t + .57);
    for (const f of [2350, 2520]) { const o = ac.createOscillator(); o.frequency.value = f; lg.connect(o.frequency); o.connect(g); o.start(t); o.stop(t + .57); }
  },
  // ecran qui se fissure : coup sourd + eclats de verre
  verre() { if (!ac || muet) return; son.ballon(); const t = ac.currentTime; for (let i = 0; i < 16; i++) { cloche(R(2500, 6000), t + R(0, .45), .25, .04); grelot(t + R(0, .3), .12); } },
  // jingle de chaine d'info
  info() { gamme([76, 76, 83, 81, 88], .13, .6, .09); },
  // vrai coup de feu : claquement sec (bruit large bande tres court), detonation qui s'eteint vite, coup sourd dans les graves
  pan() {
    if (!ac || muet) return; const t = ac.currentTime, v = R(.75, 1);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bruit; s.loop = true; s.playbackRate.value = R(.8, 1.1); f.type = 'lowpass';
    f.frequency.setValueAtTime(R(6000, 9000), t); f.frequency.exponentialRampToValueAtTime(400, t + .25);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.7 * v, t + .002); g.gain.exponentialRampToValueAtTime(.12 * v, t + .04); g.gain.exponentialRampToValueAtTime(.0001, t + .32);
    s.connect(f).connect(g).connect(effets); s.start(t); s.stop(t + .34);
    const c = ac.createBufferSource(), fc = ac.createBiquadFilter(), gc = ac.createGain();
    c.buffer = bruit; fc.type = 'highpass'; fc.frequency.value = 2500;
    gc.gain.setValueAtTime(.5 * v, t); gc.gain.exponentialRampToValueAtTime(.0001, t + .025);
    c.connect(fc).connect(gc).connect(effets); c.start(t); c.stop(t + .03);
    const o = ac.createOscillator(), go = ac.createGain();
    o.frequency.setValueAtTime(R(140, 170), t); o.frequency.exponentialRampToValueAtTime(45, t + .12);
    go.gain.setValueAtTime(.55 * v, t); go.gain.exponentialRampToValueAtTime(.0001, t + .16);
    o.connect(go).connect(effets); o.start(t); o.stop(t + .17);
  },
};

// Jingle Bells (domaine public) : [note midi, duree en temps], 0 = silence
const COUPLET = [[67,1],[76,1],[74,1],[72,1],[67,3],[67,.5],[67,.5],[67,1],[76,1],[74,1],[72,1],[69,4],
  [69,1],[77,1],[76,1],[74,1],[71,4],[79,1],[79,1],[77,1],[74,1],[76,4],
  [67,1],[76,1],[74,1],[72,1],[67,4],[67,1],[76,1],[74,1],[72,1],[69,3],[69,1],
  [69,1],[77,1],[76,1],[74,1],[79,1],[79,1],[79,1],[79,1],[81,1],[79,1],[77,1],[74,1],[72,2],[79,2]];
const REFRAIN = [[76,1],[76,1],[76,2],[76,1],[76,1],[76,2],[76,1],[79,1],[72,1.5],[74,.5],[76,4],
  [77,1],[77,1],[77,1.5],[77,.5],[77,1],[76,1],[76,1],[76,.5],[76,.5],[76,1],[74,1],[74,1],[76,1],[74,2],[79,2],
  [76,1],[76,1],[76,2],[76,1],[76,1],[76,2],[76,1],[79,1],[72,1.5],[74,.5],[76,4],
  [77,1],[77,1],[77,1.5],[77,.5],[77,1],[76,1],[76,1],[76,.5],[76,.5],[79,1],[79,1],[77,1],[74,1],[72,4]];
// un accord par mesure (fondamentale, quinte) pour la basse "oum-pa"
const ACC_C = [[48,55],[48,55],[50,57],[45,52],[50,57],[43,50],[43,50],[48,55],[48,55],[48,55],[50,57],[45,52],[50,57],[43,50],[48,55],[43,50]];
const ACC_R = [[48,55],[48,55],[48,55],[48,55],[41,48],[48,55],[50,57],[43,50],[48,55],[48,55],[48,55],[48,55],[41,48],[48,55],[43,50],[48,55]];
const MORCEAU = [[COUPLET, ACC_C], [REFRAIN, ACC_R], [REFRAIN, ACC_R]];
const TEMPS = 60 / 168;
let partie = 0, prochain = 0;
function programmer() {
  if (!ac) return;
  while (prochain < ac.currentTime + 1.5) {
    const [mel, acc] = MORCEAU[partie], t0 = prochain;
    let q = 0;
    for (const [m, d] of mel) { if (m) cloche(hz(m), t0 + q * TEMPS, Math.min(d * TEMPS * 1.6, 1.4), .07, musique); q += d; }
    acc.forEach(([r, c], b) => [r, c, r, c].forEach((m, k) => cloche(hz(m), t0 + (b * 4 + k) * TEMPS, .35, k % 2 ? .035 : .06, musique)));
    for (let k = 0; k < 64; k++) grelot(t0 + k * TEMPS, k % 2 ? .018 : .03, musique), grelot(t0 + (k + .5) * TEMPS, .012, musique);
    prochain = t0 + 64 * TEMPS; partie = (partie + 1) % MORCEAU.length;
  }
}
function volumeMusique(v, d = .6) { if (ac) musique.gain.setTargetAtTime(muet || sansMusique ? 0 : v, ac.currentTime, d / 3); }
function baisser(s) { volumeMusique(.25, .3); clearTimeout(baisser.t); baisser.t = setTimeout(() => volumeMusique(1), s * 1000); }
function demarrerSon() {
  ac = new AudioContext(); sortie = ac.createDynamicsCompressor(); sortie.connect(ac.destination);
  effets = ac.createGain(); effets.connect(sortie);
  musique = ac.createGain(); musique.gain.value = 1; musique.connect(sortie);
  bruit = ac.createBuffer(1, ac.sampleRate * .2, ac.sampleRate);
  const b = bruit.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
  prochain = ac.currentTime + 2; setInterval(programmer, 400); programmer();
}

// ---------- decor anime ----------
const fond = $('#fond').getContext('2d');
const PAL = {
  quiz: ['#0f0258', '#2a10a8', '#ffc928'], playlist: ['#5c0046', '#b80076', '#23e5e0'],
  chips: ['#9a2a00', '#e66a00', '#ffe23b'], undercover: ['#002a24', '#00624c', '#b6ff2e'],
  esquisse: ['#06304a', '#0b6a8f', '#ffc928'], lele: ['#3a0a0a', '#b3123a', '#fff4cf'],
  base: ['#0f0258', '#4a0fa0', '#ff2f92'],
};
let decor = 'soleil', pal = PAL.base;
function hexa(c, r, a) {
  c.beginPath();
  for (let i = 0; i < 6; i++) c.lineTo(Math.cos(a + i * Math.PI / 3) * r * 1.5, Math.sin(a + i * Math.PI / 3) * r);
  c.closePath();
}
function dessineFond(t) {
  const c = fond;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = pal[0]; c.fillRect(0, 0, 960, 540);
  if (decor === 'soleil') {
    c.translate(480 + Math.sin(t * .4) * 120, 270 + Math.cos(t * .33) * 60); c.rotate(t * .12);
    for (let i = 0; i < 18; i++) {
      c.rotate(Math.PI / 9); c.fillStyle = i % 6 === 5 ? pal[2] : pal[1]; c.globalAlpha = i % 6 === 5 ? .55 : 1;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(1200, -95); c.lineTo(1200, 95); c.fill();
    }
  } else if (decor === 'tunnel') {
    c.translate(480 + Math.sin(t * .9) * 90, 270 + Math.cos(t * .7) * 50);
    const pas = Math.floor(t * .8), reste = (t * .8) % 1;
    for (let i = 13; i >= 0; i--) {
      const z = (i + reste) / 13, k = (((i - pas) % 4) + 4) % 4;
      hexa(c, 900 * z * z + 4, t * .25 + (i + reste) * .16);
      c.fillStyle = k === 0 ? pal[2] : pal[k % 2]; c.globalAlpha = k === 0 ? .7 : 1; c.fill();
    }
  } else {
    c.translate(480, 270); c.rotate(Math.sin(t * .15) * .2);
    const d = (t * 22) % 160;
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
      c.save(); c.translate(x * 160 + (y & 1 ? 80 : 0) + d - 80, y * 92);
      hexa(c, 34 + 8 * Math.sin(t * 1.3 + y * 2), t * .2 * (y & 1 ? 1 : -1));
      c.fillStyle = pal[1]; c.globalAlpha = .75; c.fill(); c.restore();
    }
  }
  c.globalAlpha = 1;
}

// ---------- objets volants ----------
const ch = $('#chaos').getContext('2d');
let vols = [];
// f(age, o, dt) fait bouger o : x, y, rot, k (echelle), a (opacite)
const vol = (src, vie, f, o = {}) => { if (vols.length < 130) vols.push({ src, vie, f, age: 0, x: 960, y: 540, rot: 0, k: 1, a: 1, ...o }); };
const borne = x => Math.max(0, Math.min(1, x));
const entree = (age, vie, d = .45) => borne(Math.min(age / d, (vie - age) / d));
const doux = x => x * x * (3 - 2 * x);
const MAINS = {
  bas() { const x = R(350, 1570), k = R(1.3, 2); vol('mains', 4, (a, o) => { o.y = H + 124 * k - doux(entree(a, 4)) * 248 * k; }, { x, k, y: 2000 }); },
  cotes() {
    for (const s of [-1, 1]) vol('mains', 5, (a, o) => {
      const e = doux(entree(a, 5)), m = 124 * 1.6;
      o.x = s < 0 ? -m + e * 2 * m : W + m - e * 2 * m; o.rot = s < 0 ? Math.PI / 2 : -Math.PI / 2; o.y = 540 + Math.sin(a * 3) * 60;
    }, { k: 1.6, x: -999 });
  },
  haut() { const x = R(350, 1570); vol('mains', 4, (a, o) => { o.y = -200 + doux(entree(a, 4)) * 398; }, { x, k: 1.6, rot: Math.PI, y: -400 }); },
  dvd() {
    let vx = au([-1, 1]) * 420, vy = au([-1, 1]) * 330;
    vol('mains', 14, (a, o, dt) => {
      o.x += vx * dt; o.y += vy * dt;
      if (o.x < 220 || o.x > W - 220) { vx = Math.abs(vx) * (o.x < 220 ? 1 : -1); son.tic(); }
      if (o.y < 100 || o.y > H - 100) { vy = Math.abs(vy) * (o.y < 100 ? 1 : -1); son.tic(); }
      o.a = entree(a, 14);
    }, { k: .8, x: R(400, 1500), y: R(250, 800) });
  },
  armee() {
    for (let i = 0; i < 7; i++) vol('mains', 5, (a, o) => {
      o.y = H + 130 - doux(entree(a - i * .12, 4.8 - i * .12)) * 240 + Math.sin(a * 7 + i) * 14;
    }, { x: 130 + i * 277, y: 1300 });
  },
  kaleido() {
    for (let n = 0; n < 2; n++) for (let i = 0; i < 8; i++) vol('mains', 5, (a, o) => {
      const e = doux(entree(a, 5, .8)), g = i * Math.PI / 4 + a * (n ? -.8 : .8), r = (n ? 250 : 520) * e;
      o.x = 960 + Math.sin(g) * r * 1.25; o.y = 540 - Math.cos(g) * r; o.rot = g; o.a = Math.min(1, e * 3);
    }, { k: n ? .6 : 1.05, a: 0 });
  },
  geant() { const s = au([-1, 1]); vol('mains', 4.5, (a, o) => { o.x = 960 + s * (a / 4.5 * 2 - 1) * 2100; o.rot = Math.sin(a * 3) * .25; }, { k: 3.4, y: 640, x: -3000 }); },
  pluie() {
    for (let i = 0; i < 22; i++) { const g = R(280, 620), r = R(-3, 3); vol('mains', 6, (a, o, dt) => { o.y += g * dt; o.rot += r * dt; }, { x: R(0, W), y: R(-1300, -100), k: R(.3, .7) }); }
  },
};
const CALMES = ['bas', 'cotes', 'haut', 'dvd', 'armee'];
const SALON = ['bas', 'haut', 'armee']; // ne passent pas sur le QR code
let vueJeu = null;
const enJeu = () => !!(v && v.p === 'mini' && v.t.etat === 'ouvert');
const balade = () => !!(v && v.p === 'question' && v.manche.type === 'playlist' && v.t.etat === 'revele');
const aLire = () => enQuestion() || !!(v && (['fiche', 'lobby', 'mots'].includes(v.p) || (v.t && ['attente', 'annonce', 'feuillette'].includes(v.t.etat))));
const enQuestion = () => !!(v && v.t && v.t.etat === 'ouvert');
function mains(m, silence) { MAINS[m || au(enJeu() ? [v.t.jeu === 'sumo' ? 'cotes' : 'haut'] : balade() ? ['bas'] : v && v.p === 'lobby' ? SALON : aLire() ? CALMES : Object.keys(MAINS))](); if (!silence) son.boing(); }

const BETISES = ['🧀', '🎅', '🦐', '🥔', '🐓', '🧦', '🎷', '🦆', '🍖', '🛒', '🪩', '🚜'];
function emojis(n = 26) {
  const e = Math.random() < .5 ? [au(BETISES)] : BETISES;
  for (let i = 0; i < n; i++) {
    const vx = R(-500, 500), r = R(-6, 6); let vy = R(-1500, -900);
    vol(au(e), 4, (a, o, dt) => { vy += 1150 * dt; o.x += vx * dt; o.y += vy * dt; o.rot += r * dt; }, { x: R(500, 1420), y: H + 80, k: R(.6, 2) });
  }
}
// explosion sur un canvas pose sur la vue : flash, ondes de choc, boules de feu, fumee rouge,
// etincelles et morceaux de la photo qui volent (la tete est cachee par le CSS pendant ce temps)
function exploser(vue, cible) {
  if (!cible) return;
  const c = h('canvas', 'feu'); c.width = W; c.height = H; vue.append(c);
  const g = c.getContext('2d'), fr = vue.getBoundingClientRect(), k = W / fr.width, r = cible.getBoundingClientRect();
  const cx = (r.left + r.width / 2 - fr.left) * k, cy = (r.top + r.height / 2 - fr.top) * k, taille = r.width * k;
  const P = [], part = (n, f) => { for (let i = 0; i < n; i++) { const a = R(0, 2 * Math.PI); P.push(f(Math.cos(a), Math.sin(a))); } };
  part(45, (x, y) => { const v = R(60, 420); return { t: 'fumee', x: cx + x * 60, y: cy + y * 60, vx: x * v, vy: y * v - 120, r: R(90, 220), vie: R(2, 3.2) }; });
  part(80, (x, y) => { const v = R(100, 1000); return { t: 'feu', x: cx + R(-50, 50), y: cy + R(-50, 50), vx: x * v, vy: y * v - 150, r: R(50, 160), vie: R(.8, 1.7) }; });
  if (cible.naturalWidth) part(28, (x, y) => { const v = R(600, 1700), pw = R(.14, .28), sw = cible.naturalWidth, sh = cible.naturalHeight;
    return { t: 'bout', x: cx, y: cy, vx: x * v, vy: y * v - 600, rot: 0, vr: R(-14, 14), sx: R(0, 1 - pw) * sw, sy: R(0, 1 - pw) * sh, sw: pw * sw, sh: pw * sh, d: pw * taille, vie: R(1.6, 2.6) }; });
  part(260, (x, y) => { const v = R(700, 2600); return { t: 'etin', x: cx, y: cy, vx: x * v, vy: y * v, vie: R(.4, 1.3) }; });
  const bio = vue.querySelector('.bio'); if (bio) soufflerLettres(vue, bio, cx, cy);
  let t0 = null, prec = null;
  const pas = now => {
    if (!c.isConnected) return;
    if (t0 == null) t0 = prec = now;
    const age = (now - t0) / 1000, dt = Math.min(.05, (now - prec) / 1000); prec = now;
    g.clearRect(0, 0, W, H);
    if (age < .3) { g.fillStyle = `rgba(255,${255 - age * 850 | 0},${Math.max(0, 220 - age * 900) | 0},${1 - age / .3})`; g.fillRect(0, 0, W, H); } // flash blanc qui vire au rouge
    for (const [d, coul, l] of [[0, '#ff1a00', 60], [.07, '#ffae00', 30], [.16, '#b00000', 40]]) { // ondes de choc
      const a = (age - d) / .9; if (a <= 0 || a >= 1) continue;
      g.globalAlpha = 1 - a; g.strokeStyle = coul; g.lineWidth = l * (1 - a) + 2; g.beginPath(); g.arc(cx, cy, 80 + a * 2300, 0, 2 * Math.PI); g.stroke();
    }
    let vivant = age < 1.2;
    for (const p of P) {
      const a = age / p.vie; if (a >= 1) continue; vivant = true;
      const frein = Math.pow(p.t === 'etin' ? .93 : p.t === 'bout' ? .985 : .92, dt * 60);
      p.vx *= frein; p.vy *= frein; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.t === 'etin' || p.t === 'bout' ? 1900 : p.t === 'fumee' ? -40 : -90) * dt;
      g.globalAlpha = 1;
      if (p.t === 'fumee') { // fumee rouge sombre qui monte apres le feu
        const al = .6 * Math.sin(Math.PI * Math.min(1, a * 1.3)) * Math.min(1, age * 3), rr = p.r * (.5 + a * 1.4);
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
        gr.addColorStop(0, `rgba(90,8,8,${al})`); gr.addColorStop(1, 'rgba(40,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, rr, 0, 2 * Math.PI); g.fill();
      } else if (p.t === 'feu') { // boules de feu en mode additif : blanc au coeur, puis jaune, orange, rouge
        g.globalCompositeOperation = 'lighter';
        const rr = p.r * (.5 + a * 1.3), gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr), b = 1 - a;
        gr.addColorStop(0, a < .2 ? `rgba(255,250,210,${b})` : `rgba(255,${200 * b | 0},${40 * b | 0},${.85 * b})`);
        gr.addColorStop(.4, `rgba(255,${70 * b | 0},0,${.6 * b})`); gr.addColorStop(1, 'rgba(160,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, rr, 0, 2 * Math.PI); g.fill();
        g.globalCompositeOperation = 'source-over';
      } else if (p.t === 'bout') { // morceau de la photo qui tournoie
        p.rot += p.vr * dt; g.globalAlpha = Math.min(1, (1 - a) * 3);
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.drawImage(cible, p.sx, p.sy, p.sw, p.sh, -p.d / 2, -p.d / 2, p.d, p.d * p.sh / p.sw); g.restore();
      } else { // etincelle : un trait dans le sens de la vitesse
        g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,${220 - a * 180 | 0},${80 - a * 80 | 0},${1 - a})`; g.lineWidth = 5 * (1 - a) + 1;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); g.stroke(); g.globalCompositeOperation = 'source-over';
      }
    }
    g.globalAlpha = 1;
    if (vivant) requestAnimationFrame(pas); else c.remove();
  };
  requestAnimationFrame(pas);
}
// fusillade d'Aziz : des balles partent de son canon (suivi en direct) et des bords de l'ecran, filent vers des points
// au hasard et fissurent l'ecran a l'impact (trou noir, fissures en etoile, anneaux casses) ; a la fin les fissures s'effacent
function fusillade(vue, canon, duree) {
  if (!canon) return;
  const c = h('canvas', 'feu'); c.width = W; c.height = H; vue.append(c);
  const g = c.getContext('2d'), vol = [], trous = [], flashs = [], fin = duree / 1000;
  const ou = e => { const fr = vue.getBoundingClientRect(), r = e.getBoundingClientRect(), k = W / fr.width; return [(r.left - fr.left) * k, (r.top - fr.top) * k]; };
  const tirer = () => {
    let x0, y0;
    if (Math.random() < .6) { [x0, y0] = ou(canon); flashs.push({ x: x0, y: y0, age: 0, rot: R(0, 6), r: 120 }); son.pan(); }
    else { const bord = au(['g', 'd', 'h', 'b']); x0 = bord === 'g' ? -80 : bord === 'd' ? W + 80 : R(0, W); y0 = bord === 'h' ? -80 : bord === 'b' ? H + 80 : R(0, H); if (Math.random() < .5) son.pan(); }
    vol.push({ x0, y0, x1: R(60, W - 60), y1: R(60, H - 60), age: 0, d: R(.08, .14) });
  };
  const balle = (x, y, a, k) => { // vraie balle vue de profil : ogive cuivree, culot, et une trainee de vitesse derriere
    g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k);
    const tr = g.createLinearGradient(-150, 0, -14, 0); tr.addColorStop(0, 'rgba(255,220,150,0)'); tr.addColorStop(1, 'rgba(255,230,170,.8)');
    g.fillStyle = tr; g.beginPath(); g.moveTo(-150, -2); g.lineTo(-14, -7); g.lineTo(-14, 7); g.lineTo(-150, 2); g.fill();
    const cu = g.createLinearGradient(0, -8, 0, 8); cu.addColorStop(0, '#ffd6a0'); cu.addColorStop(.35, '#c8782e'); cu.addColorStop(1, '#5e3210');
    g.fillStyle = cu; g.beginPath(); g.moveTo(-16, -8); g.lineTo(2, -8); g.quadraticCurveTo(16, -7, 24, 0); g.quadraticCurveTo(16, 7, 2, 8); g.lineTo(-16, 8); g.closePath(); g.fill();
    g.fillStyle = '#3a2a1a'; g.fillRect(-18, -7, 3, 14); g.restore();
  };
  const fissure = (x, y, t) => { // rayons en zigzag depuis le trou, puis des bouts d'anneaux qui relient deux rayons voisins
    const n = 7 + (Math.random() * 6 | 0), L = R(70, 200), rayons = [];
    for (let i = 0; i < n; i++) {
      let a = i / n * 2 * Math.PI + R(-.25, .25), px = 0, py = 0; const pts = [[0, 0]], l = L * R(.45, 1.1);
      for (let d = 0; d < l;) { const pas = R(12, 28); d += pas; a += R(-.35, .35); px += Math.cos(a) * pas; py += Math.sin(a) * pas; pts.push([px, py]); }
      rayons.push(pts);
    }
    const anneaux = [];
    for (const k of [2, 4]) for (let i = 0; i < n; i++) { const a = rayons[i][k], b = rayons[(i + 1) % n][k]; if (a && b && Math.random() < .7) anneaux.push([a, b]); }
    return { x, y, t, rayons, anneaux, rot: R(0, 6) };
  };
  const dessinerFissure = (f, e, al) => {
    g.save(); g.translate(f.x, f.y); g.rotate(f.rot); g.globalAlpha = al; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [coul, l, o] of [['rgba(0,0,0,.55)', 4, 2], ['rgba(255,255,255,.92)', 2, 0]]) { // ombre puis trait blanc : effet de verre casse
      g.strokeStyle = coul; g.lineWidth = l; g.beginPath();
      for (const pts of f.rayons) { const m = Math.max(2, Math.ceil(pts.length * e)); g.moveTo(pts[0][0] + o, pts[0][1] + o); for (let i = 1; i < m && i < pts.length; i++) g.lineTo(pts[i][0] + o, pts[i][1] + o); }
      if (e >= 1) for (const [a, b] of f.anneaux) { g.moveTo(a[0] + o, a[1] + o); g.lineTo(b[0] + o, b[1] + o); }
      g.stroke();
    }
    const gr = g.createRadialGradient(0, 0, 6, 0, 0, 38); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); // verre pulverise autour du trou
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 38, 0, 2 * Math.PI); g.fill();
    g.fillStyle = '#080808'; g.beginPath(); g.arc(0, 0, 9, 0, 2 * Math.PI); g.fill(); g.strokeStyle = '#4a4a4a'; g.lineWidth = 3; g.stroke();
    g.restore();
  };
  let t0 = null, prec = null, attente = 0;
  const pas = now => {
    if (!c.isConnected) return;
    if (t0 == null) t0 = prec = now;
    const age = (now - t0) / 1000, dt = Math.min(.05, (now - prec) / 1000), enCours = age < fin; prec = now;
    if (enCours && (attente -= dt) <= 0) { tirer(); attente = R(.05, .13); }
    const al = enCours ? 1 : Math.max(0, 1 - (age - fin - .3) / .3); // les fissures restent un instant puis s'effacent
    g.clearRect(0, 0, W, H);
    for (const f of trous) dessinerFissure(f, Math.min(1, (age - f.t) / .08), Math.min(1, al));
    for (let i = vol.length - 1; i >= 0; i--) {
      const p = vol[i]; p.age += dt; const e = Math.min(1, p.age / p.d), x = p.x0 + (p.x1 - p.x0) * e, y = p.y0 + (p.y1 - p.y0) * e;
      balle(x, y, Math.atan2(p.y1 - p.y0, p.x1 - p.x0), 1 + e * 1.4);
      if (e >= 1) { vol.splice(i, 1); trous.push(fissure(p.x1, p.y1, age)); flashs.push({ x: p.x1, y: p.y1, age: 0, rot: R(0, 6), r: 55 }); if (trous.length > 60) trous.shift(); }
    }
    g.globalCompositeOperation = 'lighter';
    for (let i = flashs.length - 1; i >= 0; i--) { // eclair au bout du canon, etincelle a l'impact
      const f = flashs[i]; f.age += dt; if (f.age > .07) { flashs.splice(i, 1); continue; }
      const r = f.r * (1 - f.age / .07 * .4), gr = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(.25, '#fff36b'); gr.addColorStop(.6, '#ff8a00aa'); gr.addColorStop(1, '#ff300000');
      g.fillStyle = gr; g.beginPath();
      for (let k = 0; k < 16; k++) { const a = f.rot + k * Math.PI / 8, rr = k % 2 ? r * .35 : r; g.lineTo(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr); }
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    if (enCours || vol.length || al > 0) requestAnimationFrame(pas); else c.remove();
  };
  requestAnimationFrame(pas);
}
// brasier : des flammes montent de tout le bas de l'ecran (particules additives jaune -> orange -> rouge) avec des braises
function brasier(vue, duree) {
  const c = h('canvas', 'feu'); c.width = W; c.height = H; vue.append(c);
  const g = c.getContext('2d'), P = [];
  let t0 = null, prec = null, reste = 0;
  const pas = now => {
    if (!c.isConnected) return;
    if (t0 == null) t0 = prec = now;
    const age = (now - t0) / 1000, dt = Math.min(.05, (now - prec) / 1000); prec = now;
    const force = age * 1000 < duree ? Math.min(1, age / .6) : 0; // monte en 0,6 s puis s'eteint d'un coup a la fin
    reste += dt * 420 * force;
    while (reste >= 1) { reste--; const braise = Math.random() < .15; P.push({ braise, x: R(-40, W + 40), y: H + R(10, 60), vx: R(-40, 40), vy: braise ? R(-700, -400) : R(-520, -260), r: braise ? R(2, 5) : R(40, 110), vie: braise ? R(1.2, 2.2) : R(.7, 1.4), age: 0, ph: R(0, 6) }); }
    g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.age += dt; const a = p.age / p.vie; if (a >= 1) { P.splice(i, 1); continue; }
      p.x += (p.vx + Math.sin(age * 4 + p.ph) * 60) * dt; p.y += p.vy * dt;
      if (p.braise) { g.fillStyle = `rgba(255,${200 - a * 120 | 0},60,${1 - a})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 2 * Math.PI); g.fill(); continue; }
      const r = p.r * (1 - a * .6), gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r), b = 1 - a;
      gr.addColorStop(0, a < .3 ? `rgba(255,240,170,${.7 * b})` : `rgba(255,${160 * b | 0},20,${.6 * b})`); gr.addColorStop(.5, `rgba(255,${60 * b | 0},0,${.4 * b})`); gr.addColorStop(1, 'rgba(150,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, 2 * Math.PI); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    if (force > 0 || P.length) requestAnimationFrame(pas); else c.remove();
  };
  requestAnimationFrame(pas);
}
// pluie sur un canvas pose sur la vue : « butin » (pieces d'or qui tournent, gouttes d'elixir, gemmes) ou « confetti »
function pluie(vue, sorte, duree) {
  const c = h('canvas', 'feu'); c.width = W; c.height = H; vue.append(c);
  const g = c.getContext('2d'), P = [], COUL = ['#ff2f92', '#ffc928', '#23e5e0', '#7dff4a', '#ffffff', '#ff6a00'];
  const nouveau = () => {
    const t = sorte === 'confetti' ? 'conf' : au(['or', 'or', 'or', 'or', 'elix', 'elix', 'gemme']);
    return { t, x: R(-50, W + 50), y: R(-200, -40), vx: R(-120, 120), vy: R(200, 700), r: t === 'conf' ? R(10, 18) : R(22, 40), rot: R(0, 6), vr: R(-8, 8), tour: R(0, 6), vt: R(6, 14), coul: au(COUL), ph: R(0, 6) };
  };
  let t0 = null, prec = null, reste = 0;
  const pas = now => {
    if (!c.isConnected) return;
    if (t0 == null) t0 = prec = now;
    const age = (now - t0) / 1000, dt = Math.min(.05, (now - prec) / 1000); prec = now;
    if (age * 1000 < duree) { reste += dt * (sorte === 'confetti' ? 220 : 130); while (reste >= 1) { P.push(nouveau()); reste--; } }
    g.clearRect(0, 0, W, H);
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.vy += 900 * dt * (p.t === 'conf' ? .25 : 1); p.x += (p.vx + Math.sin(age * 3 + p.ph) * (p.t === 'conf' ? 120 : 30)) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.tour += p.vt * dt;
      if (p.y > H + 80) { P.splice(i, 1); continue; }
      g.save(); g.translate(p.x, p.y);
      if (p.t === 'or') { // piece qui tourne sur elle-meme
        const l = Math.max(.12, Math.abs(Math.cos(p.tour))), gr = g.createRadialGradient(-p.r * .3, -p.r * .3, 2, 0, 0, p.r);
        gr.addColorStop(0, '#fff6b0'); gr.addColorStop(.5, '#ffc928'); gr.addColorStop(1, '#b87400');
        g.scale(l, 1); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, p.r, 0, 2 * Math.PI); g.fill(); g.lineWidth = 5; g.strokeStyle = '#e0a000'; g.stroke();
      } else if (p.t === 'elix') { // goutte d'elixir rose
        g.rotate(Math.sin(p.tour) * .4); const gr = g.createRadialGradient(-p.r * .2, p.r * .2, 2, 0, p.r * .3, p.r * 1.2);
        gr.addColorStop(0, '#ffb3ec'); gr.addColorStop(.5, '#d61fb0'); gr.addColorStop(1, '#6d0a5a'); g.fillStyle = gr;
        g.beginPath(); g.moveTo(0, -p.r * 1.3); g.bezierCurveTo(p.r * .9, -p.r * .2, p.r, p.r, 0, p.r); g.bezierCurveTo(-p.r, p.r, -p.r * .9, -p.r * .2, 0, -p.r * 1.3); g.fill();
      } else if (p.t === 'gemme') { // gemme verte
        g.rotate(p.rot); g.fillStyle = '#22c25a'; g.beginPath(); g.moveTo(0, -p.r); g.lineTo(p.r, -p.r * .2); g.lineTo(0, p.r); g.lineTo(-p.r, -p.r * .2); g.closePath(); g.fill();
        g.fillStyle = '#c8ffd6'; g.beginPath(); g.moveTo(0, -p.r); g.lineTo(p.r * .45, -p.r * .2); g.lineTo(-p.r * .45, -p.r * .2); g.closePath(); g.fill();
      } else { g.rotate(p.rot); g.scale(1, Math.cos(p.tour)); g.fillStyle = p.coul; g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); } // confetti
      g.restore();
    }
    if (P.length || age * 1000 < duree) requestAnimationFrame(pas); else c.remove();
  };
  requestAnimationFrame(pas);
}
// le souffle arrache le texte a cote : chaque lettre (et chaque jauge) devient un debris qui s'envole puis retombe,
// le bloc d'origine est cache pendant ce temps puis revient
function soufflerLettres(vue, bloc, cx, cy) {
  const fr = vue.getBoundingClientRect(), k = W / fr.width, couche = h('div', 'debris'), r = document.createRange(), morceaux = [];
  const pos = b => ({ x: (b.left - fr.left) * k, y: (b.top - fr.top) * k });
  const marche = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
  for (let n; (n = marche.nextNode());) {
    const parent = n.parentElement, cs = getComputedStyle(parent), art = parent.closest('.wa');
    for (let i = 0; i < n.length; i++) {
      if (!n.data[i].trim()) continue;
      r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect(); if (!b.width) continue;
      const l = art ? wa(n.data[i], art.classList.contains('rose') ? 'rose' : '') : h('span', '', n.data[i]);
      Object.assign(l.style, { fontFamily: cs.fontFamily, fontWeight: cs.fontWeight, fontSize: parseFloat(cs.fontSize) + 'px', lineHeight: b.height * k + 'px', color: art ? '' : cs.color, textShadow: art ? '' : cs.textShadow });
      morceaux.push([l, pos(b), b.width * k]);
    }
  }
  for (const j of bloc.querySelectorAll('.jauge')) { const b = j.getBoundingClientRect(), c = j.cloneNode(true); c.style.width = b.width * k + 'px'; morceaux.push([c, pos(b), b.width * k]); }
  for (const [l, { x, y }, w] of morceaux) {
    l.classList.add('debri'); l.style.left = x + 'px'; l.style.top = y + 'px'; couche.append(l);
    const dx = x + w / 2 - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1, f = R(700, 1500) * Math.min(1.6, 900 / d);
    const vx = dx / d * f + R(-150, 150), vy = dy / d * f * .4 - R(400, 1000), vr = R(-720, 720), dure = R(1.8, 2.4);
    const etapes = [...Array(13)].map((_, i) => { const t = dure * i / 12; return { transform: `translate(${vx * t}px,${vy * t + 1250 * t * t}px) rotate(${vr * t}deg)`, opacity: i < 10 ? 1 : (12 - i) / 3 }; });
    l.animate(etapes, { duration: dure * 1000, delay: d / 2.5, fill: 'both' }); // le souffle arrive a la vitesse de l'onde de choc
  }
  vue.append(couche); bloc.style.visibility = 'hidden';
  setTimeout(() => {
    couche.remove(); if (!bloc.isConnected) return;
    bloc.style.visibility = '';
    bloc.animate([{ opacity: 0, transform: 'translateY(-120px) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2,1.5,.4,1)' });
  }, 3000);
}
// rejoue des sons a des instants precis de chaque cycle d'une animation CSS ; s'arrete quand l'element quitte l'ecran
function calerSons(el, debut, periode, sons) {
  const t0 = performance.now();
  const tour = k => setTimeout(() => {
    if (!el.isConnected) return;
    for (const [t, fn] of sons) setTimeout(() => el.isConnected && fn(), t);
    tour(k + 1);
  }, t0 + debut + periode * k - performance.now());
  tour(0);
}
function lancer(quoi, nom) {
  const x = R(250, W - 250), y = R(180, 800), r = R(-9, 9), x0 = R(0, W);
  let ecrase = false;
  vol(quoi, 2.6, (a, p) => {
    const e = Math.min(1, a / .5);
    p.x = x0 + (x - x0) * e; p.y = H + 100 + (y - H - 100) * e - Math.sin(e * Math.PI) * 260; p.rot = r * (1 - e); p.k = e < 1 ? 3 - 1.4 * e : 1.6;
    if (e === 1) { p.y += (a - .5) ** 2 * 60; p.a = entree(a, 2.6, .5); if (!ecrase) { ecrase = true; son.splash(); } }
  }, { nom, y: H + 100 });
}
function popup() {
  if (!v || $('#popups').children.length > 5) return;
  const p = au(v.popups);
  const e = h('div', 'popup', h('h4', '', p[0], h('span', '', '✕')), h('p', '', p[1]), h('u', '', au(['OK', 'Non', 'Raclette', 'Peut-être', 'Aïe'])));
  e.style.left = R(40, 1340) + 'px'; e.style.top = R(60, 700) + 'px';
  $('#popups').append(e); son.erreur(); setTimeout(() => e.remove(), R(3500, 5500));
}
function flash() { const f = $('#flash'); f.className = ''; void f.offsetWidth; f.className = 'on'; }
function chaos() { flash(); mains(au(['kaleido', 'geant', 'pluie'])); emojis(34); for (let i = 0; i < 4; i++) setTimeout(popup, i * 260); }

// chaque emoji est dessine une fois puis reutilise comme image : bien plus fluide
const IMG = new Map();
function dessin(e) {
  if (!IMG.has(e)) { const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'); x.font = '130px "Segoe UI Emoji"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 100, 108); IMG.set(e, c); }
  return IMG.get(e);
}
let avant = performance.now();
function image(n) {
  requestAnimationFrame(image);
  const dt = Math.max(0, Math.min(.05, (n - avant) / 1000)); avant = n;
  if (vueJeu && enJeu()) vueJeu.dessine(n); else dessineFond(n / 1000);
  ch.clearRect(0, 0, W, H); ch.textAlign = 'center'; ch.textBaseline = 'middle';
  vols = vols.filter(o => (o.age += dt) < o.vie);
  for (const o of vols) {
    o.f(o.age, o, dt);
    ch.save(); ch.globalAlpha = borne(o.a); ch.translate(o.x, o.y);
    if (o.nom) { ch.font = '700 34px "Comic Sans MS"'; ch.lineWidth = 8; ch.strokeStyle = '#14063f'; ch.fillStyle = '#fff'; ch.strokeText(o.nom, 0, 110); ch.fillText(o.nom, 0, 110); }
    ch.rotate(o.rot); ch.scale(o.k, o.k);
    if (o.src === 'mains') { if (vid.readyState >= 2) ch.drawImage(vid, -280, -124); }
    else ch.drawImage(dessin(o.src), -77, -77, 154, 154);
    ch.restore();
  }
}

// le hasard fait les choses (mal)
let tirage = 0;
function hasard() {
  setTimeout(hasard, R(5000, 11000));
  if (!v || !ac || document.hidden) return;
  if (enJeu()) { if (Math.random() < .3) mains(); return; } // on laisse voir le terrain
  if (balade()) { if (Math.random() < .4) mains(); return; } // rien devant le texte de revelation
  if (v.p === 'lele' || v.p === 'fiche') return; // on ne cache pas l'image a ceux qui cherchent, ni les tetes des candidats
  const d = Math.random();
  if (++tirage % 2 || d < .4) mains();
  else if (d < .7) emojis(aLire() ? 8 : 24);
  else { popup(); if (!aLire()) setTimeout(popup, 350); }
}

// ---------- ecrans ----------
let v = null, cle = '', decalage = 0;
const entete = () => { const c = h('div', 'chrono', h('b', '', v.t.etat === 'annonce' ? '👀' : '')); c.id = 'chrono'; return h('div', 'entete', h('span', '', v.manche.titre), c, h('span', '', `${v.q.n} / ${v.q.sur}`)); };
function choix() {
  const t = v.t, g = h('div', 'choix' + (t.opts.length > 4 ? ' nb' : ''));
  t.opts.forEach((o, i) => {
    const votants = (t.votes || []).filter(x => x.c === i).map(x => (v.joueurs.find(j => j.id === x.id) || {}).av || '');
    const b = h('div', 'losange opt' + (t.etat === 'revele' ? ((t.bonnes || [t.bonne]).includes(i) ? ' bon' : ' nul') : ''),
      h('div', '', h('strong', '', o.av || LET[i]), h('span', '', o.label, o.sous ? h('small', '', o.sous) : null), h('span', 'vs', votants)));
    b.style.setProperty('--n', i);
    if (t.montre != null && t.etat !== 'revele') { if (i === t.montre - 1 && t.etat !== 'verrou') b.style.setProperty('--n', -2); else b.style.animation = 'none'; }
    else if (t.etat !== 'ouvert' && !(t.bonnes || [t.bonne]).includes(i)) b.style.animation = 'none';
    g.append(b);
  });
  return g;
}
function verdict() {
  const t = v.t;
  if (t.etat === 'verrou') return h('div', 'verdict', wa(au(["C'est votre dernier mot ?", 'Plus personne ne touche à rien', 'Le mamelon réfléchit…']), 'dernier'));
  if (t.etat !== 'revele') return null;
  let s = t.fun || 'Voilà.';
  if (v.p === 'vote') s = (t.demasque ? 'DÉMASQUÉ ! ' : "PERSONNE N'A RIEN VU ! ") + t.fun;
  else if (!t.fun && v.manche.type === 'playlist') s = `C'était ${t.opts[t.bonne].label}. On ne juge pas. Si.`;
  return h('div', 'verdict' + (s.length > 110 ? ' long' : ''), h('span', '', s));
}
function promener(b) {
  let x = b.offsetWidth / 2, y = b.offsetHeight / 2;
  for (let e = b; e && e !== ui; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  // trajet en pixels de la scene 1920x1080 : il contourne le texte, qui reste toujours lisible
  const z = Math.min(1, 850 / b.offsetWidth), vers = (a, c, t = z, rot = 0) => ({ transform: `translate(${a - x}px,${c - y}px) rotate(${rot}deg) scale(${t})`, easing: 'ease-in-out' });
  b.style.animation = 'none';
  b.animate([{ transform: 'none', easing: 'ease-in-out' }, { ...vers(960, 510, z * 1.45), offset: .4 }, { ...vers(960, 510, z * 1.5, -1), offset: .7 }, vers(450, 500)], { duration: 4200, fill: 'forwards' });
  b.animate([vers(450, 500), vers(460, 915, z, 1), vers(1440, 915, z, -1), vers(450, 915), vers(450, 700, z, -2), vers(450, 300, z, 2), vers(470, 95), vers(1420, 95, z, 1), vers(470, 95, z, -1), vers(450, 500)], { delay: 4200, duration: 50000, iterations: Infinity });
}
function tableau(titre, l) {
  const d = h('div', 'sc', wa(titre));
  l.forEach((r, i) => { const x = h('div', 'rang mini', h('span', '', i + 1 + '.'), h('i', '', r.av), h('span', '', r.nom), h('span', 'det', r.detail), h('b', '', '+' + r.points)); x.style.setProperty('--n', i + 1); x.style.setProperty('--nb', l.length); d.append(x); });
  return d;
}
// ---------- undercover : la roue qui designe qui parle en premier ----------
const comptePrets = m => `Prêts : ${m.prets} / ${m.nb} · Partie ${v.q.n} sur ${v.q.sur}`;
const PARTS = ['#ff2f92', '#ffc928', '#25c96a', '#4f8dff', '#b45cff', '#ff8a1f', '#14c4c0'];
function roue(m) {
  const NS = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const l = m.roue, n = l.length, pas = 360 / n, R = 480, pt = a => [Math.sin(a * Math.PI / 180) * R, -Math.cos(a * Math.PI / 180) * R];
  const svg = el('svg', { viewBox: '-500 -500 1000 1000' }), disque = el('g', {});
  l.forEach((j, i) => {
    const c = n % PARTS.length === 1 && i === n - 1 ? PARTS[2] : PARTS[i % PARTS.length]; // deux parts voisines jamais de la meme couleur
    if (n === 1) disque.append(el('circle', { r: R, fill: c }));
    else { const [x1, y1] = pt(i * pas), [x2, y2] = pt((i + 1) * pas); disque.append(el('path', { d: `M0 0L${x1} ${y1}A${R} ${R} 0 ${pas > 180 ? 1 : 0} 1 ${x2} ${y2}Z`, fill: c, stroke: '#14063f', 'stroke-width': 6 })); }
    const g = el('g', { transform: `rotate(${(i + .5) * pas - 90})` }), t = el('text', { x: 270, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': Math.min(n > 8 ? 34 : 46, Math.floor(720 / [...`${j.av} ${j.nom}`].length)) }); // un nom long rapetisse au lieu de deborder
    t.textContent = `${j.av} ${j.nom}`; g.append(t); disque.append(g);
  });
  svg.append(disque, el('circle', { r: 46, fill: '#14063f', stroke: '#ffc928', 'stroke-width': 10 }));
  const p = m.premier, res = h('div', 'res', wa(`${p.av} ${p.nom}`, 'rose'), h('p', '', 'commence ! Puis on tourne dans le sens des aiguilles d\'une montre. Trois tours, puis on vote.'));
  const zone = h('div', 'roue-zone', h('div', 'roue', h('div', 'aiguille'), svg), h('div', 'roue-txt', wa('Qui commence ?'), res));
  const i = Math.max(0, l.findIndex(j => j.id === p.id)), fin = 360 * 7 - (i + .5) * pas + (Math.random() - .5) * pas * .6;
  const montrer = () => { res.classList.add('on'); };
  if (Date.now() + decalage - m.tirage > 9000) { disque.style.transform = `rotate(${fin}deg)`; montrer(); return zone; } // tele rechargee : pas de nouveau tour de roue
  requestAnimationFrame(() => {
    const a = disque.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${fin}deg)` }], { duration: 7000, easing: 'cubic-bezier(.1,.7,.15,1)', fill: 'forwards' });
    let avant = 0, tours = 0, part = 0;
    const suivre = () => {
      if (!disque.isConnected || a.playState === 'finished') return;
      const x = new DOMMatrix(getComputedStyle(disque).transform), ang = Math.atan2(x.b, x.a) * 180 / Math.PI;
      if (ang < avant - 180) tours++; avant = ang;
      const k = Math.floor((ang + tours * 360) / pas); if (k !== part) { part = k; son.tic(); }
      requestAnimationFrame(suivre);
    };
    suivre();
    a.finished.then(() => { if (!disque.isConnected) return; montrer(); flash(); son.gagne(); for (let k = 0; k < 6; k++) lancer(p.av, k ? '' : p.nom); }).catch(() => {});
  });
  return zone;
}
// ---------- ou est le lele ----------
function listeLele() {
  const L = v.t.lele, fini = v.t.etat === 'revele';
  return h('div', 'trouveurs', h('h3', '', `🎯 ${L.trouves.length} / ${v.joueurs.length}`), L.trouves.map((x, i) => {
    const j = v.joueurs.find(y => y.id === x.id) || {};
    return h('div', 'trouveur', h('i', '', j.av), h('span', '', j.nom), h('em', '', fini ? '+' + (v.t.gains[x.id] || 0) : i + 1 + (i ? 'e' : 'er')));
  }), !L.trouves.length && fini ? h('p', '', 'Personne. Il est vexé.') : null);
}
function imageLele() {
  const L = v.t.lele, fini = v.t.etat === 'revele', cadre = h('div', 'cadre-lele'), toile = h('div', 'toile-lele'), img = new Image();
  img.src = '/media/' + encodeURIComponent(L.image || ''); toile.append(img); cadre.append(toile);
  img.onload = () => {
    const W = img.naturalWidth, H = img.naturalHeight, k = Math.min(cadre.clientWidth / W, cadre.clientHeight / H);
    Object.assign(toile.style, { width: W * k + 'px', height: H * k + 'px' });
    if (!fini || !L.cible) return;
    const pc = (x, y) => ({ left: x / W * 100 + '%', top: y / H * 100 + '%' });
    for (const e of L.essais || []) { const j = v.joueurs.find(y => y.id === e.id) || {}; for (const [x, y] of e.l) { const m = h('div', 'rate-lele', j.av || '✕'); Object.assign(m.style, pc(x, y)); toile.append(m); } }
    const c = L.cible, rond = h('div', 'cible-lele'); Object.assign(rond.style, pc(c.x, c.y), { width: c.r * 2 * k + 'px', height: c.r * 2 * k + 'px' });
    toile.append(rond);
    const z = Math.max(1.5, Math.min(8, 160 / (c.r * k))); // le Lele finit a peu pres a la meme taille, quelle que soit l'image
    toile.style.transformOrigin = `${c.x / W * 100}% ${c.y / H * 100}%`;
    toile.animate([{ transform: 'scale(1)' }, { transform: 'scale(1)', offset: .3 }, { transform: `scale(${z})` }], { duration: 4200, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
    rond.style.setProperty('--z', z);
    setTimeout(() => { if (rond.isConnected) { rond.classList.add('on'); flash(); son.gagne(); } }, 4300);
  };
  return cadre;
}
const classement = () => [...v.joueurs].sort((a, b) => b.score - a.score);
// ---------- dessins de la fiche de Djestar ----------
const enSvg = (cls, svg) => { const d = h('div', cls); d.innerHTML = svg; return d; };
// fissure : rayons en zigzag depuis le point d'impact, relies par des anneaux brises
function fissure() {
  const N = 15, A = [...Array(N)].map((_, i) => (i + R(-.3, .3)) / N * 2 * Math.PI), D = [0, 90, 190, 330, 520, 760, 1050];
  const P = A.map(a => D.map((d, j) => { const b = a + (j ? R(-.09, .09) : 0), r = d * R(.88, 1.12); return [Math.cos(b) * r | 0, Math.sin(b) * r | 0]; }));
  let c = P.map(l => 'M' + l.join('L')).join('');
  for (let j = 1; j < 5; j++) for (let i = 0; i < N; i++) if (Math.random() < .8) c += `M${P[i][j]}L${P[(i + 1) % N][j]}`;
  return enSvg('dj-fissure', `<svg viewBox="-900 -900 1800 1800" fill="none" stroke-linejoin="bevel"><path d="${c}" stroke="#0009" stroke-width="13" transform="translate(5 6)"/><path d="${c}" stroke="#fff" stroke-width="6"/></svg>`);
}
// ---------- le match de la simulation : bonshommes articules, animes membre par membre dans tv.css ----------
// un membre : trait epais cerne, qui pend depuis son articulation
const membre = (l, e, c) => `<path d="M0 0V${l}" stroke="#14063f" stroke-width="${e + 14}"/><path d="M0 0V${l}" stroke="${c}" stroke-width="${e}"/>`;
// origine du dessin : les hanches. Les classes : cu(isse), ti(bia), br(as), av(ant-bras) + d (devant) ou g (derriere)
function bonhomme(cls, o, tete, main = '') {
  const gros = o.platre ? 26 : 0, jambe = (c, x) => `<g transform="translate(${x} 0)"><g class="cu${c}">${membre(105, 44 + gros, o.platre || o.peau)}<g transform="translate(0 105)"><g class="ti${c}">${membre(98, 38 + gros, o.platre || o.bas)}<path d="M-26 96h44l44 24q10 18-4 20H-26z" fill="#222" stroke="#14063f" stroke-width="7"/></g></g>${membre(42, 62, o.short)}</g></g>`;
  const bras = (c, x, m) => `<g transform="translate(${x} -168)"><g class="br${c}"><g transform="translate(0 68)"><g class="av${c}">${membre(62, 26, o.peau)}<g transform="translate(0 76)">${m}<circle r="21" fill="${o.peau}" stroke="#14063f" stroke-width="7"/></g></g></g>${membre(56, 40, o.maillot)}</g></g>`;
  return `<g class="dj-${cls}"><g class="corps"><g transform="translate(0 160)"><g transform="scale(${o.sens || 1} 1)" stroke-linecap="round" stroke-linejoin="round" fill="none">${bras('g', 38, main)}${jambe('g', 14)}<g transform="translate(6 -222)">${membre(30, 42, o.peau)}</g>${jambe('d', -10)}
    <path d="M-60-186Q0-214 60-186L52 14H-52z" fill="${o.maillot}" stroke="#14063f" stroke-width="8"/><text transform="scale(${o.sens || 1} 1)" y="-50" font-size="100" text-anchor="middle" fill="${o.num}">${o.n || ''}</text>${tete}${bras('d', -34, o.outil || '')}</g></g></g></g>`;
}
const teteBD = (peau, cheveux, bouche) => `<g stroke="#14063f" stroke-width="8"><circle cx="8" cy="-300" r="86" fill="${peau}"/><path d="${cheveux}" fill="#3a1d00"/><circle cx="36" cy="-310" r="8" fill="#14063f"/><circle cx="72" cy="-310" r="8" fill="#14063f"/><path d="M22-338l26 6M66-334l22-6"/>${bouche}</g>`;
// sa tete seule, decoupee dans la photo (1163 x 1552) : sans le sweat. Le contour #djtete est dans match()
const teteDjestar = src => `<g transform="rotate(4 0 -200) translate(4 -192) scale(.285) translate(-505 -1065)"><image href="${src}" width="1163" height="1552" clip-path="url(#djtete)"/></g>`;
const CLIP_DJESTAR = '<clipPath id="djtete"><path d="M290 0L225 12 160 70 110 170 135 300 175 380 203 470 203 560 195 680 205 745 230 800 260 890 330 985 390 1045 500 1068 580 1050 660 980 700 915 760 830 795 740 806 640 802 580 830 480 870 400 925 310 925 250 880 200 865 150 850 75 800 30 730 0z"/></clipPath>';
const TENUE = { peau: '#e3a98a', maillot: '#23a5ff', short: '#14307a', bas: '#fff', num: '#fff' };
function match(src) {
  const tete = teteDjestar(src);
  const rival = teteBD('#e8b48c', 'M-76-310c-14-110 160-130 168-30-50-30-90-20-110 0-20-10-40 0-58 30z', '<ellipse cx="54" cy="-262" rx="14" ry="11" fill="#7a0000"/>');
  const arbitre = teteBD('#c98a5e', 'M-76-300c-20-30-10-70 10-80 0 30 0 50 14 70z', '<path d="M30-258q24-14 46 0"/><path d="M34-274q20-14 40 0" stroke-width="16"/>');
  const carton = '<g transform="translate(0 70) rotate(4)"><g class="dj-jaune"><rect x="-42" y="-56" width="84" height="118" rx="8" fill="#ffd500" stroke="#14063f" stroke-width="7"/></g></g>';
  return enSvg('dj-match', `<div class="tribune"></div><div class="pub">${"MAMELONS D'OR ★ ".repeat(8)}</div><svg viewBox="0 0 1920 1016" preserveAspectRatio="xMidYMin slice"><defs>${CLIP_DJESTAR}</defs>
    ${bonhomme('r', { peau: '#e8b48c', maillot: '#d4001a', short: '#fff', bas: '#d4001a', num: '#fff', n: 5, sens: -1 }, rival)}
    ${bonhomme('a', { peau: '#c98a5e', maillot: '#222831', short: '#222831', bas: '#222831', num: '#fff', sens: -1 }, arbitre, carton)}
    <g class="dj-balle"><circle r="36" fill="#fff" stroke="#14063f" stroke-width="7"/><path d="M0-16l15 11-6 18H-9l-6-18zM0-34v14M32-10L17-4M20 28L10 14M-20 28l10-14M-32-10l15 6" fill="#14063f" stroke="#14063f" stroke-width="5"/></g>
    ${bonhomme('j', { ...TENUE, n: 10 }, tete)}
    <g transform="translate(1000 440)"><path class="dj-touche" d="M0-46L10-12 44-14 16 6 28 40 0 18-28 40-16 6-44-14-10-12z" fill="#fff36b" stroke="#14063f" stroke-width="6"/></g></svg>`);
}
// le coach l'essaie a tous les postes (pieds aux memes positions que POSTES dans les animations de tv.css)
const POSTES = [['GARDIEN', 170, 640], ['DÉFENSEUR', 430, 540], ['LATÉRAL', 430, 900], ['MILIEU', 700, 690], ['AILIER', 900, 520], ['ATTAQUANT', 1080, 690], ['PIQUET DE CORNER', 1270, 900]];
function tableauCoach(src) {
  const coach = teteBD('#f0bd98', 'M-84-318q4-82 92-82 78 0 88 70h52q10 16-10 18H-84z', '<path d="M20-264q34-18 66 0" stroke-width="20" stroke="#8a8a8a"/>').replace('#3a1d00', '#d4001a');
  const postes = POSTES.map(([nom, x, y], i) => { const l = nom.length * 21 + 36; return `<g class="dj-poste n${i}"><rect x="${x - l / 2}" y="${y + 6}" width="${l}" height="54" rx="12" fill="#fff" stroke="#14063f" stroke-width="5"/><text x="${x}" y="${y + 49}" font-size="44" text-anchor="middle" fill="#14063f">${nom}</text><path class="croix" d="M${x - 70} ${y - 22}l140 110M${x + 70} ${y - 22}l-140 110" stroke="#d4001a" stroke-width="13" stroke-linecap="round"/></g>`; }).join('');
  const drapeau = '<g class="dj-drapeau"><path d="M0-300V330" stroke="#fff" stroke-width="14"/><path d="M0 330l-190-65L0 200z" fill="#ffc928" stroke="#14063f" stroke-width="7"/></g>';
  const t = enSvg('dj-tableau', `<div class="titre">À QUEL POSTE JOUE DJÉSTAR ?</div><svg viewBox="0 0 1920 1016" preserveAspectRatio="xMidYMin slice"><rect x="50" y="170" width="1310" height="810" fill="#2d8a3c"/><g fill="none" stroke="#fffc" stroke-width="7"><rect x="70" y="190" width="1270" height="770"/><path d="M705 190V960M70 360H270V790H70M1340 360H1140V790H1340"/><circle cx="705" cy="575" r="120"/></g>
    ${bonhomme('c', { peau: '#f0bd98', maillot: '#5b1a8c', short: '#5b1a8c', bas: '#5b1a8c', num: '#fff', n: '', sens: -1 }, coach)}${postes}
    ${bonhomme('p', { ...TENUE, n: '?' }, teteDjestar(src), drapeau)}
    <g class="dj-quoi" font-size="170" fill="#fff36b" stroke="#14063f" stroke-width="10" paint-order="stroke"><text x="450" y="470">?</text><text x="850" y="450">?</text><text x="560" y="310" font-size="110">?</text></g></svg>`);
  t.append(h('div', 'bulle dj-c1', 'Bon… on te met où, toi ?'), h('div', 'bulle dj-c2', 'Franchement, je sais pas.'), h('div', 'dj-inconnu', 'POSTE : INCONNU'));
  return t;
}
// ---------- Aziz : le casse, la fuite, l'interrogatoire (animations dans tv.css, « .az ») ----------
const CERNE = 'stroke="#14063f" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"';
// sa tete decoupee dans la photo (685 x 962), le cou a l'origine ; cagoule : seuls les yeux depassent... et la casquette rouge
const CLIP_AZIZ = '<clipPath id="aztete"><path d="M190 0L110 18 68 60 46 112 50 168 66 204 86 254 112 278 135 314 175 344 225 354 270 336 300 296 318 246 330 170 322 120 300 60 255 15z"/></clipPath>';
const teteAziz = (src, cagoule) => `<g transform="translate(-215 -340)"><image href="${src}" width="685" height="962" clip-path="url(#aztete)"/>${cagoule ? '<path fill-rule="evenodd" d="M44 112Q180 66 326 128L334 180 318 256 296 316 250 356 225 362 165 350 118 306 78 250 48 190zM92 190q0-46 50-46h90q52 0 52 34t-52 38h-90q-50 4-50-26z" fill="#1a1d26" stroke="#14063f" stroke-width="5"/>' : ''}</g>`;
// buste (le cou a l'origine) : epaules du pull, tablier ou bras en plus
const busteAziz = (src, pull, cagoule, plus = '') => `<g ${CERNE}><path d="M-230 420V150Q-220 30-90 10L-40-30H50L100 10Q230 30 240 150V420z" fill="${pull}"/>${plus}</g>${teteAziz(src, cagoule)}`;
// couscous royal, pose sur son plat (origine : le dessous du plat)
function couscous() {
  const pois = [...Array(26)].map(() => { const y = R(0, 1); return `<circle cx="${R(-1, 1) * (90 + 130 * y) | 0}" cy="${-230 + 130 * y | 0}" r="15" fill="#e9b04a" stroke="#8a5a10" stroke-width="4"/>`; }).join('');
  const grains = [...Array(70)].map(() => { const y = Math.random(); return `<circle cx="${R(-1, 1) * (60 + 150 * y) | 0}" cy="${-255 + 160 * y | 0}" r="4" fill="#c98a1c"/>`; }).join('');
  return `<g ${CERNE}><path d="M-270-80Q-150-290 0-290T270-80z" fill="#ffd768"/><g stroke="none">${grains}</g><path d="M-150-200l70 100M130-215l-60 110" stroke="#14063f" stroke-width="46"/><path d="M-150-200l70 100M130-215l-60 110" stroke="#f07a1c" stroke-width="32"/><path d="M-60-290Q0-340 70-285" stroke="#14063f" stroke-width="50" fill="none"/><path d="M-60-290Q0-340 70-285" stroke="#9c2f14" stroke-width="36" fill="none"/>${pois}<path d="M-320-90H320Q290 0 150 0H-150Q-290 0-320-90z" fill="#1f6fd0"/><path d="M-250-45H250" stroke="#fff" stroke-width="12" stroke-dasharray="2 34"/></g>`;
}
const policier = () => `<g stroke="#14063f" stroke-width="8"><circle cx="8" cy="-300" r="86" fill="#e8b48c"/><circle cx="36" cy="-310" r="8" fill="#14063f"/><circle cx="72" cy="-310" r="8" fill="#14063f"/><path d="M18-272q30-24 60 0" stroke-width="18" stroke="#3a1d00" fill="none"/><path d="M28-246h40"/><path d="M-84-330q-8-92 92-92t92 72l60 10q-4 20-30 20H-84z" fill="#1c3f8f"/><circle cx="30" cy="-374" r="14" fill="#ffc928"/></g>`;
function casse(src) {
  const rayon = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#ff2a2a66" stroke-width="22"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="#ff8a8a" stroke-width="7"/>`;
  const borne = (x, y) => `<path d="M${x} 950V${y}" stroke="#14063f" stroke-width="26"/><path d="M${x} 950V${y}" stroke="#9aa6bd" stroke-width="12"/><circle cx="${x}" cy="${y}" r="20" fill="#ff2a2a" ${CERNE}/>`;
  const perceuse = `<g ${CERNE}><path d="M-22-18h44v70h-44z" fill="#ffc928"/><path d="M-12 52h24v26h-24z" fill="#9aa6bd"/><path d="M0 78v62" stroke="#d8deea" stroke-width="12"/></g>`;
  const s = enSvg('az az-casse', `<svg viewBox="0 0 1920 1016"><defs>${CLIP_AZIZ}</defs><g class="az-laser">${rayon(0, 180, 1150, 640)}${rayon(300, 0, 900, 712)}${rayon(1180, 60, 120, 712)}</g>
    <g ${CERNE}><rect x="1160" y="150" width="680" height="790" fill="#4b587a"/><circle cx="1510" cy="530" r="290" fill="#ffe78a" stroke-width="22"/><g class="az-porte"><circle cx="1510" cy="530" r="276" fill="#9aa6bd"/><circle cx="1510" cy="530" r="210" fill="#b9c3d6"/><path d="M1510 400V660M1380 530H1640M1418 438L1602 622M1602 438L1418 622" stroke-width="22"/><circle cx="1510" cy="530" r="52" fill="#ffc928"/></g></g>
    ${borne(520, 800)}${borne(700, 800)}${borne(850, 560)}${borne(1060, 560)}<g class="az-laser">${rayon(520, 800, 700, 800)}${rayon(850, 560, 1060, 560)}</g>
    ${bonhomme('azz', { peau: '#e3a98a', maillot: '#1a1d26', short: '#1a1d26', bas: '#1a1d26', num: '#fff', outil: perceuse }, `<g transform="translate(6 -196) scale(.56)">${teteAziz(src, true)}</g>`)}
    <g transform="translate(1345 560)"><g class="az-etinc"><path d="M0-90L14-22 80-60 28-4 92 26 20 22 12 92-10 24-76 56-28 4-90-30-20-22z" fill="#fff36b" stroke="#ff6a00" stroke-width="8"/></g></g></svg>`);
  const lingot = ([x, y]) => `<path d="M${x} ${y}l26-62h128l26 62z" fill="#ffc928"/><path d="M${x + 26} ${y - 62}l20-18h116l-8 18z" fill="#fff3a6"/>`;
  const pile = [[0, 0], [180, 0], [360, 0], [90, -80], [270, -80], [180, -160]].map(lingot).join('');
  const bras = '<path d="M170 130Q260 170 350 120" stroke-width="84" fill="none"/><path d="M170 130Q260 170 350 120" stroke="#1a1d26" stroke-width="68" fill="none"/><circle cx="366" cy="112" r="38" fill="#e3a98a"/>';
  const coffre = enSvg('az-coffre', `<svg viewBox="0 0 1920 1016"><path d="M-10 880H1930V1030H-10z" fill="#7a4a00" ${CERNE}/><g transform="translate(1230 900) scale(1.5)"><g class="az-cous">${couscous()}</g></g>
    <g transform="translate(420 690) scale(1.15)"><g class="az-lui">${busteAziz(src, '#1a1d26', true, bras)}</g></g><g transform="translate(480 960)"><g class="az-or" ${CERNE}>${pile}</g></g>
    <g class="az-etiq" font-size="80" text-anchor="middle" fill="#fff" stroke="#14063f" stroke-width="14" paint-order="stroke"><text x="750" y="690">4 000 000 €</text><text x="1230" y="300" font-size="130" fill="#fff36b">COUSCOUS ROYAL</text></g></svg>`);
  s.append(h('div', 'az-compte', 'ALARME DANS', h('div', '', h('ul', '', [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(n => h('li', '', '00:' + String(n).padStart(2, '0')))))), coffre, h('div', 'az-alarme'),
    h('div', 'az-titre', 'LE CASSE DU SIÈCLE', h('small', '', 'Banque centrale, 3 h 12 du matin')),
    h('div', 'bulle az-a1 az-b0', 'Pousse-toi, toi.'), h('div', 'bulle az-a2 az-b1', 'LES POIS CHICHES !'));
  return s;
}
function fuite(src) {
  const immeubles = [...Array(22)].map((_, i) => {
    const l = R(130, 190) | 0, haut = R(220, 520) | 0, x = i * 180; let f = '';
    for (let a = 22; a < l - 30; a += 44) for (let b = 30; b < haut - 40; b += 60) if (Math.random() < .55) f += `<rect x="${x + a}" y="${712 - haut + b}" width="24" height="32" fill="#ffe78a"/>`;
    return `<rect x="${x}" y="${712 - haut}" width="${l}" height="${haut}" fill="${i % 2 ? '#241455' : '#1a0d45'}"/>${f}`;
  }).join('');
  const bandes = [...Array(46)].map((_, i) => `<rect x="${i * 220}" y="955" width="120" height="16" fill="#fff"/>`).join('');
  const semoule = [...Array(900)].map(() => `<circle cx="${R(0, 9900) | 0}" cy="${892 + R(-14, 14) | 0}" r="${R(4, 8) | 0}" fill="${au(['#ffd768', '#f2bd3c', '#ffe9a8'])}"/>`).join('');
  const roue = x => `<g transform="translate(${x} 0)"><g class="az-roue" ${CERNE}><circle r="56" fill="#222831"/><circle r="28" fill="#9aa6bd"/><path d="M-26 0H26M0-26V26"/></g></g>`;
  // une voiture de profil, qui roule vers la droite (origine : entre les roues, a leur axe) ; dedans : le conducteur
  const voiture = (c, dedans, plus) => `<path d="M-170-110L-110-270H90L190-110z" fill="#cfe9ff" ${CERNE}/>${dedans}<g ${CERNE}><path d="M-180-104L-116-280H96L200-104" fill="none" stroke="${c}" stroke-width="26"/><path d="M-320 0V-70Q-310-110-180-112H200Q320-104 330-40V0z" fill="${c}"/><path d="M300-70h26v34h-26z" fill="#fff36b"/></g>${plus}${roue(-190)}${roue(200)}`;
  const s = enSvg('az az-fuite', `<svg class="ville" viewBox="0 0 4000 1016">${immeubles}</svg><svg class="route" viewBox="0 0 10000 1016">${bandes}</svg><div class="az-trainee"><svg class="route" viewBox="0 0 10000 1016">${semoule}</svg></div>
    <svg viewBox="0 0 1920 1016"><g transform="translate(400 830)"><g class="az-police">${voiture('#f4f6fa', `<g transform="translate(20 40) scale(.72)">${policier()}</g>`, `<path d="M-316-30H326" stroke="#1c4fd0" stroke-width="26"/><text x="10" y="-52" font-size="50" text-anchor="middle" fill="#14063f">POLICE</text><g class="az-gyro" ${CERNE}><path d="M-60-294v-34h44v34z" fill="#ff2a2a"/><path d="M-16-294v-34h44v34z" fill="#2a7bff"/></g>`)}</g></g>
    <g transform="translate(1300 830)"><g class="az-auto">${voiture('#ff6a00', `<g transform="translate(40 -96) scale(.5)">${teteAziz(src)}</g>`, `<path d="M-60-70h50" stroke="#14063f" stroke-width="10" stroke-linecap="round"/><g transform="translate(-20 -286) scale(.62)">${couscous()}</g>`)}<g class="az-grain" fill="#ffd768">${[...Array(7)].map((_, n) => `<circle style="--n:${n}" cx="${-190 + n * 8}" cy="${-330 + n * 5}" r="8"/>`).join('')}</g></g></g></svg>`);
  s.append(h('div', 'az-tampon az-arrete', 'ARRÊTÉ'),
    h('div', 'bulle az-p az-b2', 'Suivez la semoule !'), h('div', 'bulle az-a az-b3', 'Ils me retrouveront jamais !'), h('div', 'bulle az-a az-b4', 'J’ai oublié la harissa…'), h('div', 'bulle az-p az-b5', 'Bonsoir.'));
  return s;
}
function interrogatoire(src) {
  const toise = [['1 m 80', 170], ['1 m 60', 300], ['1 m 40', 430]].map(([t, y]) => `<path d="M0 ${y}H700" stroke="#ffffff55" stroke-width="6"/><text x="24" y="${y - 12}" font-size="40" fill="#ffffff88">${t}</text>`).join('');
  const joue = [[238, 250], [252, 262], [262, 246], [246, 276], [272, 264], [258, 284], [280, 250], [236, 268]].map(([x, y]) => `<circle cx="${x - 215}" cy="${y - 340}" r="6" fill="#ffd768" stroke="#8a5a10" stroke-width="2"/>`).join('');
  const courbe = 'd="M-110 20Q0-50 110 20" stroke-linecap="round" fill="none"';
  const merguez = `<path ${courbe} stroke="#14063f" stroke-width="62"/><path ${courbe} stroke="#a8331a" stroke-width="46"/><path d="M-70-12l14 22M-20-28l8 24M34-26l-4 24M80-8l-12 20" stroke="#5a1408" stroke-width="7" stroke-linecap="round"/>`;
  const s = enSvg('az az-interro', `<svg viewBox="0 0 1920 1016">${toise}<rect x="760" y="200" width="560" height="280" fill="#0f1717" ${CERNE}/><path d="M800 450L960 230M860 460L1020 240" stroke="#ffffff22" stroke-width="18"/>
    <g class="az-cone"><path d="M960 0V120" stroke="#14063f" stroke-width="12"/><path d="M900 150L-60 1100H1980L1020 150z" fill="#ffe78a2e"/><path d="M870 160Q880 110 960 110T1050 160z" fill="#1d8a3c" ${CERNE}/><ellipse cx="960" cy="164" rx="52" ry="18" fill="#fff6b0"/></g>
    <g transform="translate(330 620) scale(1.05)"><g class="az-suspect">${busteAziz(src, '#f0a050', false, '<path d="M-110 0L-70 420M100 4L80 420" stroke-width="22"/><path d="M-90 190H90V420H-90z" fill="#1a1d26"/>')}${joue}</g></g>
    <g transform="translate(1530 985) scale(-1.7 1.7)"><g class="az-flic"><g ${CERNE}><path d="M-16-240h56v60h-56z" fill="#e8b48c"/><path d="M-110 40V-120q4-66 80-74h84q76 8 80 74V40z" fill="#1c3f8f"/><path d="M12-190V40"/><path d="M50-130h40v30q-20 22-40 0z" fill="#ffc928"/></g>${policier()}</g></g>
    <g class="az-merguez">${merguez}</g><path d="M30 830H1890V900H1830V1030H90V900H30z" fill="#59636b" ${CERNE}/><path d="M38 862H1882" stroke="#8a959e" stroke-width="10"/>
    <g class="az-dring" font-size="120" fill="#fff36b" stroke="#14063f" stroke-width="14" paint-order="stroke"><text transform="translate(620 660) rotate(-8)">DRIIING !</text></g></svg>`);
  s.append(h('div', 'az-tampon az-alibi', 'ALIBI : 3/100'),
    h('div', 'bulle az-q az-b6', 'Où étiez-vous hier soir ?'), h('div', 'bulle az-r az-b7', 'Chez moi.'), h('div', 'bulle az-q az-b8', 'Vous avez de la semoule sur la joue.'), h('div', 'bulle az-r az-b9', 'C’est de la neige.'), h('div', 'bulle az-q az-b10', 'Et la merguez dans votre poche ?'), h('div', 'bulle az-r az-b11', '… C’est mon téléphone.'), h('div', 'bulle az-r az-b12', 'Allô ?'), h('div', 'bulle az-r az-b13', 'C’est pour vous.'));
  return s;
}
// ---------- Max chez le conseiller d'orientation (animations dans tv.css, « .ori ») ----------
const METIERS = [['MÉDECIN', 'Soigne uniquement avec des sorts.'], ['AVOCAT', 'A plaidé pour un golem.'], ['PLOMBIER', 'Met de l’élixir dans les tuyaux.'], ['LUTIN DU PÈRE NOËL', 'Trop joyeux.']];
function bureau(src) {
  const photo = () => { const i = new Image(); i.src = src; i.alt = ''; return i; };
  const trait = 'stroke="#14063f" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"';
  // fond : affiche, fenetre sous la neige, armoire a dossiers ; puis le conseiller ; la table vient devant tout le monde
  const b = enSvg('ori', `<svg viewBox="0 0 1920 1016"><rect y="640" width="1920" height="376" fill="#8c9b76"/><path d="M0 640H1920" ${trait}/>
    <g ${trait}><rect x="60" y="50" width="330" height="190" fill="#8fd0ff"/><path d="M225 50V240M60 145H390"/><g fill="#fff" stroke="none"><circle cx="110" cy="90" r="9"/><circle cx="180" cy="200" r="9"/><circle cx="270" cy="110" r="9"/><circle cx="340" cy="190" r="9"/><circle cx="330" cy="80" r="7"/></g></g>
    <g transform="rotate(-2 660 170)"><rect x="480" y="50" width="390" height="230" fill="#fff" ${trait}/><text x="675" y="125" font-size="58" text-anchor="middle" fill="#0b4fd8">TON AVENIR</text><text x="675" y="185" font-size="42" text-anchor="middle" fill="#14063f">COMMENCE ICI</text><path d="M540 240H790M760 215l34 25-34 25" ${trait} fill="none"/></g>
    <g ${trait}><rect x="900" y="470" width="300" height="400" fill="#9aa6bd"/><path d="M900 600H1200M900 730H1200" /><path d="M1020 625h60M1020 755h60" stroke-width="14"/></g><text x="1050" y="530" font-size="40" text-anchor="middle" fill="#14063f">CAS</text><text x="1050" y="578" font-size="40" text-anchor="middle" fill="#14063f">DÉSESPÉRÉS</text></svg>`);
  const visage = teteBD('#f0c3a0', 'M-76-300c-20-30-10-70 10-80 0 30 0 50 14 70z', `<g class="ori-neutre"><path d="M26-254q24-16 48 0" fill="none"/></g><g class="ori-joie"><path d="M14-270h66q-8 40-34 40t-32-40z" fill="#7a0000"/></g><g fill="#fff8" stroke-width="7"><circle cx="30" cy="-310" r="24"/><circle cx="82" cy="-310" r="22"/><path d="M54-310h6M6-314l-70-8" fill="none"/></g>`);
  b.append(h('div', 'ori-max', photo(), h('div', 'couronne')));
  b.append(enSvg('', `<svg viewBox="0 0 1920 1016" style="position:absolute;left:0;top:0;width:1920px;height:1016px"><g transform="translate(1560 985) scale(-1.8 1.8)"><g class="ori-cons"><g ${trait}><path d="M-16-240h56v60h-56z" fill="#f0c3a0"/><path d="M-110 40V-120q4-66 80-74h84q76 8 80 74V40z" fill="#8a6a3c"/><path d="M-30-194L12-110 54-194z" fill="#fff"/><path d="M4-176h18l12 110-22 24-20-24z" fill="#d4001a"/></g>${visage}
    <g class="ori-carton" ${trait}><rect x="-80" y="-120" width="190" height="130" fill="#c99352"/><path d="M-50-120q-10-60 10-80M-40-150q-40-10-40-40M-36-160q30-10 34-40" stroke="#1d8a3c" fill="none"/><path d="M40-120v-50h44v50" fill="#fff"/><path d="M-10-80h50" stroke-width="12"/></g></g></g>
    <path d="M30 790H1890V860H1830V1016H90V860H30z" fill="#7a4a24" ${trait}/><path d="M34 826H1886" stroke="#a8703c" stroke-width="10"/>
    <g ${trait}><path d="M1180 790v-24h230v24zM1195 766v-24h220v24zM1175 742v-24h225v24z" fill="#ffe9a8"/><rect x="560" y="760" width="200" height="30" rx="10" fill="#222831"/></g>
    <rect x="690" y="868" width="880" height="104" fill="#ffc928" ${trait}/><text x="1130" y="946" font-size="74" text-anchor="middle" fill="#14063f">CONSEILLER D'ORIENTATION</text></svg>`));
  b.append(h('div', 'ori-pancarte', h('b', '', 'POSTE', h('br'), 'À POURVOIR')),
    h('div', 'bulle c ori-b0', 'Vos qualités ?'),
    h('div', 'bulle m ori-b1', 'Rempart niveau 14.'),
    h('div', 'bulle c ori-b2', 'Où vous voyez-vous dans 5 ans ?'),
    h('div', 'bulle m ori-b3', 'Hôtel de ville 17.'),
    h('div', 'bulle c ori-b4', 'De l’expérience ?'),
    h('div', 'bulle m ori-b5', 'J’ai dirigé 50 personnes.'),
    h('div', 'bulle c ori-b6', 'AH ! Enfin ! Dans quoi ?'),
    h('div', 'bulle m ori-b7', 'En guerre de clan.'),
    h('div', 'bulle c ori-b8', 'Je démissionne.'),
    h('div', 'bulle m ori-b9', 'Ça paye en gemmes ?'));
  const barbare = h('div', 'ori-barbare', photo(), h('div', 'couronne'));
  barbare.append(enSvg('', '<svg viewBox="-110 -40 220 110"><path d="M0-14C-24-40-62-30-74 0c-6 16-22 18-34 8 4 40 50 54 78 34C-14 32-4 20 0 10 4 20 14 32 30 42c28 20 74 6 78-34-12 10-28 8-34-8C62-30 24-40 0-14z" fill="#ffc928" stroke="#14063f" stroke-width="7" stroke-linejoin="round"/></svg>').firstChild);
  const machine = h('div', 'ori-machine', h('div', 'ori-caisse', h('div', 'ori-nom', 'ORIENTATRON 3000'), h('div', 'ori-cuve', photo(), h('i')),
    h('div', 'ori-ecran', h('div', 'ori-analyse', h('b', '', 'ANALYSE DU PROFIL…')), METIERS.map(([m, r], i) => h('div', 'ori-job n' + i, h('b', '', m), h('small', '', r), h('em', '', 'REFUSÉ'))),
      h('div', 'ori-rapide', h('ul', '', ['FACTEUR', 'COIFFEUR', 'PILOTE', 'BOUCHER', 'DENTISTE', 'FLEURISTE', 'MAÇON', 'MIME', 'ERREUR'].map(x => h('li', '', x)))))),
  h('div', 'ori-verdict', barbare, h('div', 'ori-metier', 'MÉTIER CONSEILLÉ :', h('b', '', 'BARBARE', h('small', '', 'NIVEAU 9')))));
  return [b, machine];
}
// ---------- Timot et Lele : les urgences et les fins de soiree (animations dans tv.css, « scenes ») ----------
// une tete decoupee dans la photo, posee sur le cou : elle bascule (.tt), ferme les yeux (.pau) et fait une bulle en ronflant (.bul)
const CONTOURS = { leuji: 'M0 0H1109V960L880 1000 820 1050 740 1110 680 1170 580 1200 480 1190 380 1140 300 1090 220 1030 195 980 120 940 0 800z', leo: 'M0 0H1168V780L1040 800 1005 900 920 975 870 985 840 950 770 1050 700 1105 600 1120 490 1115 430 1050 400 1005 300 1015 190 990 0 800z', timot: 'M0 0H635V600H520L498 690 440 735 380 771H185L140 722 90 600 0 400z' };
const clips = () => Object.entries(CONTOURS).map(([n, d]) => `<clipPath id="tete-${n}"><path d="${d}"/></clipPath>`).join('') + CLIP_DJESTAR;
const basculer = t => `<g transform="translate(0 -205)"><g class="tt"><g transform="translate(0 205)">${t}</g></g></g>`;
function teteDormeur(n, plus = '') { // plus : ce qui bouge avec la tete (un casque)
  const [l, H, s, cx, bas, peau, yeux, nez] = n === 'leo' ? [1168, 1176, .285, 575, 1115, '#c98d96', [[415, 606, 84, 46], [700, 590, 84, 46]], [600, 770]] : [635, 771, .42, 300, 768, '#cf9a85', [[183, 386, 62, 31], [380, 383, 62, 31]], [300, 545]];
  const e = .285 / s; // les traits gardent la meme epaisseur d'une photo a l'autre
  const cornes = n === 'leo' ? '<g fill="#e02810" stroke="#14063f" stroke-width="24"><path d="M230 150Q180-60 90-150 330-110 400 60z"/><path d="M910 150Q960-60 1050-150 810-110 740 60z"/></g>' : '';
  return basculer(`<g transform="translate(0 -192) scale(${s}) translate(${-cx} ${-bas})">${cornes}<image href="/media/${n}.png" width="${l}" height="${H}" clip-path="url(#tete-${n})"/>
    <g class="pau">${yeux.map(([x, y, a, b]) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${peau}"/><path d="M${x - a} ${y}q${a} ${b * 1.5} ${2 * a} 0" stroke="#14063f" stroke-width="${22 * e}" fill="none"/>`).join('')}</g>
    <g class="bul"><g transform="translate(${nez})"><g class="gonfle"><circle cx="${70 * e}" cy="${50 * e}" r="${95 * e}" fill="#bfe9ffcc" stroke="#fff" stroke-width="${12 * e}"/></g></g></g></g>${plus}`);
}
const VERRE = '<g class="verre"><g transform="rotate(95)"><path d="M-24-62h48L18 22h-36z" fill="#ffffff55" stroke="#14063f" stroke-width="7"/><path class="biere" d="M-19-36h38L15 18h-30z" fill="#ffb300"/></g></g>';
const TELEPHONE = '<g class="tel"><rect x="-26" y="-22" width="52" height="92" rx="9" fill="#14063f" stroke="#fff" stroke-width="5"/></g>';
const SOLDAT = { peau: '#e0ac95', maillot: '#55692c', short: '#3d4f22', bas: '#3d4f22', num: '#fff' }, DIABLE = { peau: '#dba3a5', maillot: '#b00000', short: '#2a0a0a', bas: '#2a0a0a', num: '#fff' };
const zzz = cls => `<g class="zzz ${cls}" font-size="120" fill="#bfe9ff" stroke="#14063f" stroke-width="9" paint-order="stroke">${'<text>Z</text>'.repeat(3)}</g>`;
const CANAPE = `<rect width="1920" height="1016" fill="#2b1a66"/><rect y="800" width="1920" height="216" fill="#5a3325"/><path d="M0 800H1920" stroke="#14063f" stroke-width="10"/>
  <rect x="90" y="170" width="250" height="300" fill="#0b0730" stroke="#8a5a2a" stroke-width="16"/><circle cx="265" cy="250" r="40" fill="#fff6b0"/><path d="M215 162V478M90 320H340" stroke="#8a5a2a" stroke-width="12"/>
  <path d="M0 50H1920" stroke="#14063f" stroke-width="7"/>${[...Array(16)].map((_, i) => `<circle cx="${60 + i * 120}" cy="62" r="17" fill="${['#ff2f92', '#ffc928', '#23a5ff', '#7dff5a'][i % 4]}"/>`).join('')}
  <g stroke="#14063f" stroke-width="10" fill="#ff6f3c"><rect x="290" y="520" width="850" height="320" rx="50"/><rect x="270" y="770" width="890" height="130" rx="26" fill="#ff8d5c"/><path d="M715 770v130"/><rect x="215" y="640" width="120" height="270" rx="46"/><rect x="1095" y="640" width="120" height="270" rx="46"/></g>
  <g stroke="#14063f" stroke-width="7" fill="#2d8a3c"><path d="M60 930V850l14-30v-40h26v40l14 30v80z"/><path d="M130 960V880l14-30v-40h26v40l14 30v80z" fill="#8a4b12"/><path d="M1800 985h-80l-30-14h-40v-26h40l30-14h80z"/></g>`;
// chaque texte : [classe, ...contenu]
const scene = (cls, fond, persos, ...textes) => { const d = enSvg('scene ' + cls, `<svg viewBox="0 0 1920 1016" preserveAspectRatio="xMidYMin slice"><defs>${clips()}</defs>${fond}${persos}</svg>`); d.append(...textes.map(t => h('div', ...t))); return d; };
// passage de Timot : un verre et il dort, Lele se moque de lui
const soireeTimot = () => scene('s-timot', CANAPE, bonhomme('tt', { ...SOLDAT, outil: VERRE }, teteDormeur('timot')) + zzz('z1') + bonhomme('tl', { ...DIABLE, sens: -1 }, teteDormeur('leo')),
  ['bulle tt1', 'Ce soir, je dors pas !'], ['tenu', 'TIMOT A TENU : ', h('b', '', '1 VERRE')], ['bulle droite tl1', 'MOUAHAHA !', h('br'), 'Déjà K.O. !'], ['bulle droite tl2', '« La Vitesse »…', h('br'), "pour s'endormir, oui !"]);
// passage de Lele : il finit pareil, a cote de Timot, et Jerem se moque des deux
const soireeLeo = () => scene('s-leo', CANAPE, bonhomme('lt', SOLDAT, teteDormeur('timot')) + bonhomme('ll', { ...DIABLE, outil: VERRE }, teteDormeur('leo')) + zzz('z2') + zzz('z3') + bonhomme('lj', { ...TENUE, n: 10, sens: -1, outil: TELEPHONE }, basculer(teteDjestar('/media/jerem.png'))),
  ['bulle ll1', "Moi, l'alcool, je le tiens."], ['tenu', 'LÉLÉ A TENU : ', h('b', '', '1 VERRE AUSSI')], ['bulle droite lj1', 'MDRRRRR !'], ['bulle droite lj2', 'Le Diable et la Vitesse…', h('br'), 'deux gros bébés !'], ['bulle droite lj3', 'Et hop, dans le groupe.'], ['flash']);
// les urgences : il vient pour un doigt, il repart avec les deux jambes dans le platre
function urgences() {
  const visage = b => teteBD('#f0bd98', 'M-76-310c-14-110 160-130 168-30-50-30-90-20-110 0-20-10-40 0-58 30z', b);
  const doigt = '<path d="M0 8V50" stroke="#14063f" stroke-width="30"/><path d="M0 8V50" stroke="#f0bd98" stroke-width="17"/><circle cy="54" r="15" fill="#d4001a" stroke="#14063f" stroke-width="5"/>';
  const blouse = '<path d="M-60-60L-74 92H70L60-60" fill="#fff" stroke="#14063f" stroke-width="8"/><path d="M4-190V92" stroke="#14063f" stroke-width="6"/><path d="M-30-192Q-34-110 6-104T44-192" stroke="#333" stroke-width="10"/><circle cx="6" cy="-98" r="14" fill="#c8c8c8" stroke="#14063f" stroke-width="5"/><path d="M34-74v36M16-56h36" stroke="#d4001a" stroke-width="12"/><g fill="#d4001a"><circle cx="-34" cy="40" r="13"/><circle cx="-18" cy="62" r="7"/><circle cx="42" cy="30" r="9"/></g>';
  const patient = { peau: '#f0bd98', maillot: '#7ec8ff', short: '#4b6a8a', bas: '#4b6a8a', num: '#fff', outil: doigt };
  const roue = (x, y, r) => `<g fill="none" stroke="#14063f"><circle cx="${x}" cy="${y}" r="${r}" stroke-width="18"/><path d="M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}" stroke-width="5"/></g>`;
  const fond = `<rect width="1920" height="1016" fill="#cdeee6"/><path d="${[...Array(13)].map((_, i) => `M${i * 160} 130V830`).join('')}${[...Array(5)].map((_, i) => `M0 ${250 + i * 140}H1920`).join('')}" stroke="#a5d6cb" stroke-width="5"/><rect y="830" width="1920" height="186" fill="#8fb3c9"/><path d="M0 830H1920" stroke="#14063f" stroke-width="10"/>
    <g stroke="#14063f" stroke-width="8"><path d="M830 760v140M1100 760v140" stroke-width="16"/><rect x="800" y="700" width="330" height="60" rx="20" fill="#fff"/><rect x="800" y="660" width="90" height="50" rx="20" fill="#fff"/></g>`;
  const bande = '<path d="M-78-322Q10-380 92-326" stroke="#14063f" stroke-width="42"/><path d="M-78-322Q10-380 92-326" stroke="#fdfdfd" stroke-width="28"/>';
  return scene('s-urgences', fond, bonhomme('up', patient, visage('<path d="M24-262q22-14 44 0"/>'))
    + `<g class="chaise"><path d="M-84-70V190H90" fill="none" stroke="#14063f" stroke-width="22" stroke-linejoin="round"/>${bonhomme('uq', { ...patient, platre: '#fdfdfd' }, visage('<ellipse cx="46" cy="-256" rx="18" ry="15" fill="#7a0000"/>' + bande))}${roue(-20, 244, 108)}${roue(120, 316, 36)}</g>`
    + bonhomme('ud', { peau: '#dba3a5', maillot: '#fff', short: '#8fb3c9', bas: '#8fb3c9', num: '#fff', sens: -1 }, blouse + teteDormeur('leo')),
    ['rideau g'], ['rideau d'], ['enseigne', '✚ URGENCES ✚'],
    ['bulle up1', 'Docteur, je me suis', h('br'), 'coupé le doigt.'], ['bulle droite ud1', 'Fais voir…', h('br'), 'Je vais arranger ça.'],
    ['bruit b1', 'CRAC !'], ['bruit b2', 'BZZZZZZ'], ['bruit b3', 'AAAAAAH !'], ['bruit b4', 'Oups.'],
    ['bulle uq1', 'Et mon doigt ?!'], ['bulle droite ud2', 'AU SUIVANT !'], ['satisfait', 'PATIENTS SATISFAITS : ', h('b', '', '1 %')]);
}
// le parachutage de Timot : il se pose dans le desert ; le sergent lui donne un fusil, il charge en tirant partout
const FUSIL = '<g stroke="#14063f" stroke-linejoin="round"><path d="M4 50V165" stroke-width="22"/><path d="M4 50V165" stroke="#8a93a6" stroke-width="9"/><path d="M-12-78L14-70V70H-12z" fill="#7a4a24" stroke-width="7"/><path d="M-12 22L-56 34V58L-12 50z" fill="#3a3f4a" stroke-width="7"/><path d="M14 30h16v26H14z" fill="#3a3f4a" stroke-width="6"/></g>';
function parachutage() {
  const trait = 'stroke="#14063f" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"';
  const casqueSvg = '<g stroke="#14063f" stroke-width="9"><path d="M-142-388C-150-570 150-570 142-388Q0-420-142-388z" fill="#55692c"/><path d="M-90-470q30-30 60 0-20 30-60 0zM20-500q40-20 60 20-40 20-60-20zM-10-430q30-20 50 4z" fill="#3d4f22" stroke="none"/></g>';
  const gueule = '<path d="M10-246q36-34 72 0" stroke-width="20" stroke="#3a1d00"/><ellipse cx="46" cy="-232" rx="17" ry="13" fill="#7a0000"/>';
  const sergent = teteBD('#e0a080', 'M-92-318C-96-424 112-424 106-318Q8-346-92-318z', gueule).replace('#3a1d00', '#3d4f22');
  const kaki = { peau: '#e0a080', maillot: '#55692c', short: '#3d4f22', bas: '#3d4f22', num: '#fff' };
  const nuage = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 0q-50-4-46-44 6-34 46-30 14-50 66-44 46 6 52 46 50-10 60 30 4 40-40 42z" fill="#fff" opacity=".92"/>`;
  const cactus = (x, y, k, c = '') => `<g transform="translate(${x} ${y}) scale(${k})"><g class="${c}"><path d="M0 0V-250M0-90H-70V-170M0-130H66V-210" stroke="#14063f" stroke-width="66" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M0-4V-250M0-90H-70V-170M0-130H66V-210" stroke="#2d8a3c" stroke-width="50" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></g>`;
  // le monde : l'avion en haut, le desert 1900 plus bas ; il defile pendant la chute
  const monde = `<defs><linearGradient id="ciel" x2="0" y2="1"><stop offset="0" stop-color="#1f8fff"/><stop offset="1" stop-color="#ffe3a8"/></linearGradient></defs><g class="monde"><rect width="1920" height="2920" fill="url(#ciel)"/>
    ${nuage(1480, 260, 1.5)}${nuage(1650, 780, 1.1)}${nuage(250, 1080, 1.8)}${nuage(1450, 1280, 2)}${nuage(350, 1620, 1.4)}${nuage(1500, 1830, 1.2)}
    <g ${trait}><path d="M760 110L980-60H1130L1060 120z" fill="#3d4f22"/><path d="M-20 100H1120L1190 190V640L1000 740H-20z" fill="#55692c"/><path d="M-20 170H1100V640H-20z" fill="#2a3616"/><path d="M-20 640H1200" stroke-width="20"/></g><g fill="#ffe9a8" ${trait}><circle cx="120" cy="300" r="44"/><circle cx="290" cy="300" r="44"/></g><text x="420" y="715" font-size="66" text-anchor="middle" fill="#fff">ARMÉE DE TERRE</text>
    ${bonhomme('ps', kaki, sergent)}
    <g transform="translate(0 1900)"><circle cx="1620" cy="170" r="90" fill="#fff36b"/><path d="M0 620Q300 500 640 610T1300 590 1920 620V1020H0z" fill="#e9b95c" ${trait}/><path d="M0 720Q500 640 1000 720T1920 700V1020H0z" fill="#ffd57a"/>${cactus(600, 690, .6)}${cactus(1580, 840, 1.15, 'cactus')}</g></g>`;
  const toile = `<g class="para"><g ${trait}><path d="M-300-640L-30-250M-150-620L-20-250M150-620L20-250M300-640L30-250" stroke-width="5"/><path d="M-310-630C-290-900 290-900 310-630Q255-680 205-630 155-680 100-630 50-680 0-630-50-680-100-630-155-680-205-630-255-680-310-630z" fill="#55692c"/><path d="M-100-630Q-90-800 0-833 90-800 100-630 50-680 0-630-50-680-100-630z" fill="#ffc928"/></g></g>`;
  // le fusil dans sa main : le canon suit le bras, une flamme et des balles en sortent
  const arme = `<g class="arme">${FUSIL}<g class="tirs" transform="translate(4 172)"><path class="flamme-tir" d="M0-6L-34 18-12 26-26 62 0 44 26 62 12 26 34 18z" fill="#fff36b" stroke="#ff7a1a" stroke-width="8"/>${[-30, 14, -8, 34, 3, -20].map((a, i) => `<g transform="rotate(${a})"><path class="balle-tir" style="--i:${i}" d="M0 60V190" stroke="#fff36b" stroke-width="13" stroke-linecap="round"/></g>`).join('')}</g></g>`;
  return scene('s-para', monde, toile + bonhomme('ss', { ...kaki, outil: `<g class="don">${FUSIL}</g>` }, sergent) + `<g class="vole"><g transform="rotate(-90)">${FUSIL}</g></g>` + bonhomme('pt', { ...SOLDAT, outil: arme }, teteDormeur('timot', casqueSvg)),
    ['bulle pt1', "Que du sable ? C'est mon jour !"], ['bulle ps1', 'SAUTE !'], ['bulle pt2', 'Trop facile.'], ['bulle ss1', 'Tiens, un fusil.', h('br'), 'Cours tout droit.'], ['bulle droite pt3', "À L'ATTAAAQUE !"], ['bulle ss2', 'PAS SUR NOUS !']);
}
// ---------- Leuji : au bar (il ne boit pas d'alcool), puis le controle (il mange du riz poulet) ----------
const teteLeuji = () => basculer('<g transform="translate(0 -192) scale(.27) translate(-540 -1200)"><image href="/media/leuji-tete.png" width="1109" height="1530" clip-path="url(#tete-leuji)"/></g>');
const PULL = { peau: '#6b4536', maillot: '#2f7a5a', short: '#23262e', bas: '#23262e', num: '#fff' };
function auBar() {
  const trait = 'stroke="#14063f" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"';
  const bouteille = (x, y, c) => `<path transform="translate(${x} ${y})" d="M-17 0V-58l9-18v-30H8v30l9 18V0z" fill="${c}" stroke="#14063f" stroke-width="5"/>`;
  const rayon = y => [...Array(10)].map((_, i) => bouteille(925 + i * 55, y, ['#2d8a3c', '#8a4b12', '#d4001a', '#ffc928', '#5b1a8c'][(i * 3 + y) % 5 | 0])).join('') + `<path d="M890 ${y + 6}H1455" stroke="#8a5a2a" stroke-width="16"/>`;
  const barman = teteBD('#f0bd98', 'M-76-300c-20-30-10-70 10-80 0 30 0 50 14 70z', '<path d="M12-262q26-22 40 0 14-22 40 0" stroke-width="16" stroke="#3a1d00" fill="none"/>') + '<path d="M-26-190L0-176 26-190V-158L0-172-26-158z" fill="#d4001a" stroke="#14063f" stroke-width="6"/><path d="M-60-186L-20-186 0-60 20-186 60-186 54 10H-54z" fill="#222831" stroke="#14063f" stroke-width="7"/>';
  const fond = `<rect width="1920" height="1016" fill="#5c1f2b"/><path d="M0 560H1920V860H0z" fill="#43141f"/><rect y="850" width="1920" height="166" fill="#3a2415"/><path d="M0 850H1920" ${trait}/>
    <g ${trait}><path d="M220 0V110M700 0V70" stroke-width="6"/><path d="M130 180q90-120 180 0zM610 140q90-120 180 0z" fill="#ffc928"/></g>${rayon(260)}${rayon(420)}
    <rect x="60" y="250" width="330" height="110" fill="#14063f" stroke="#ffc928" stroke-width="7"/><text x="225" y="325" font-size="62" text-anchor="middle" fill="#ffc928">HAPPY HOUR</text>
    <g ${trait}><rect x="1520" y="130" width="300" height="270" rx="14" fill="#4a5160"/><rect x="1548" y="158" width="244" height="214" fill="#fff6b0"/></g><g class="porte-coffre"><rect x="1548" y="158" width="244" height="214" fill="#78829a" ${trait}/><circle cx="1670" cy="265" r="46" fill="#4a5160" ${trait}/><path d="M1670 205V325M1610 265H1730" stroke="#c8ced9" stroke-width="12" stroke-linecap="round"/></g>
    <g class="lueur"><path d="M1670 265L600 -60 900-160zM1670 265L500 620 430 330zM1670 265L1300 1016 900 1016zM1670 265L1920-60 1700-100zM1670 265L1920 700 1920 480z" fill="#fff6b0" opacity=".4"/><circle cx="1670" cy="265" r="150" fill="#fff6b0" opacity=".6"/></g>`;
  // les clients : dos tourne, puis tous se retournent quand il commande de l'eau
  const client = (n, tenue, tete) => `<g class="cli cl${n}">${bonhomme('cl', { ...tenue, outil: VERRE }, tete)}</g>`;
  const ballon = '<g class="ballon"><g transform="rotate(95)"><path d="M-30-112h60q8 66-30 72-38-6-30-72z" fill="#ffffff66" stroke="#14063f" stroke-width="6"/><path d="M-29-84h58q-2 40-29 44-27-4-29-44z" fill="#8fdcff"/><path d="M0-40V22M-22 24H22" stroke="#14063f" stroke-width="7" stroke-linecap="round"/></g></g>';
  const flacon = '<g class="flacon"><path d="M-30 0V-118l14-26v-40H16v40l14 26V0z" fill="#bfe9ff" stroke="#14063f" stroke-width="7" stroke-linejoin="round"/><rect x="-27" y="-92" width="54" height="50" fill="#f3e6c0" stroke="#14063f" stroke-width="4"/><text y="-56" font-size="32" text-anchor="middle" fill="#14063f">EAU</text><g stroke="#b9b2a4" stroke-width="4" fill="none"><path d="M-30-118L16-184M-28-100L30-150M-30-130Q-6-120 0-160M-22-140Q4-140 10-176"/></g><g fill="#b9b2a4"><circle cx="-20" cy="-18" r="6"/><circle cx="8" cy="-28" r="5"/><circle cx="20" cy="-10" r="6"/><circle cx="-4" cy="-10" r="4"/></g></g>';
  return scene('s-bar', fond, client(0, SOLDAT, teteDormeur('timot')) + client(1, { ...TENUE, n: 10 }, basculer(teteDjestar('/media/jerem.png')))
    + bonhomme('bm', { peau: '#f0bd98', maillot: '#fff', short: '#222831', bas: '#222831', num: '#fff', sens: -1 }, barman)
    + `<g ${trait}><rect x="870" y="650" width="1100" height="290" fill="#7a4a24"/><path d="M1080 690V900M1300 690V900M1520 690V900" stroke-width="6"/><rect x="835" y="610" width="1140" height="48" rx="12" fill="#a8703c"/></g>${flacon}`
    + bonhomme('lb', { ...PULL, outil: ballon }, teteLeuji()) + client(2, DIABLE, teteDormeur('leo'))
    + '<g class="stupeur" font-size="130" fill="#fff36b" stroke="#14063f" stroke-width="10" paint-order="stroke"><text x="110" y="420">!</text><text x="310" y="420">!</text><text x="1700" y="440">!</text></g>',
    ['bulle droite bb1', 'Un whisky ?'], ['bulle bl1', 'Non.'], ['bulle droite bb2', 'Une bière ?'], ['bulle bl2', 'Non.'], ['bulle droite bb3', 'Un cidre ?'], ['bulle bl3', "C'est fort, non ?"],
    ['bulle bl4', 'Une eau plate.'], ['bulle droite bb4', 'La réserve…', h('br'), 'Personne y touche', h('br'), 'depuis 1987.'], ['bulle bl5', 'Hmm. Évian.'], ['bulle bl6', '2024.']);
}
function controlePolice() {
  const trait = 'stroke="#14063f" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"';
  const roue = x => `<circle cx="${x}" cy="800" r="84" fill="#222831" ${trait}/><circle cx="${x}" cy="800" r="40" fill="#c8ced9" ${trait}/>`;
  const agent = teteBD('#e8b48c', 'M-84-336Q-96-410 8-414 112-410 100-336z', '<path d="M22-258h48"/>').replace('#3a1d00', '#1c3f94') + '<path d="M-86-338H140q8 18-18 22H-84z" fill="#14063f"/><path d="M8-396l7 14 15 2-11 11 3 15-14-7-14 7 3-15-11-11 15-2z" fill="#ffc928"/><path d="M-40-130h34v30h-34z" fill="#ffc928" stroke="#14063f" stroke-width="5"/>';
  const ethylo = '<g class="testeur" transform="rotate(8)"><path d="M0 40V150" stroke="#14063f" stroke-width="22"/><path d="M0 40V150" stroke="#fff" stroke-width="10"/><rect x="-32" y="-46" width="64" height="96" rx="10" fill="#ffc928" stroke="#14063f" stroke-width="7"/><rect x="-20" y="-32" width="40" height="30" fill="#0c3b1c"/></g>';
  const tupper = '<g class="tupper"><g transform="rotate(125) translate(10 -34) scale(1.3)"><path d="M-84-62h168l-14 78H-70z" fill="#dff3ffcc" stroke="#14063f" stroke-width="7" stroke-linejoin="round"/><path d="M-76-34H76L68 10H-68z" fill="#fff"/><g fill="#e09a4a" stroke="#14063f" stroke-width="4"><ellipse cx="-34" cy="-34" rx="26" ry="14"/><ellipse cx="16" cy="-38" rx="28" ry="15"/><ellipse cx="52" cy="-28" rx="18" ry="11"/></g><rect x="-92" y="-78" width="184" height="20" rx="8" fill="#23a5ff" stroke="#14063f" stroke-width="6"/></g></g>';
  const fond = `<rect width="1920" height="1016" fill="#0d1038"/><g fill="#fff">${[...Array(22)].map((_, i) => `<circle cx="${(i * 397) % 1900 + 10}" cy="${(i * 173) % 380 + 20}" r="${3 + i % 3}"/>`).join('')}</g><circle cx="250" cy="150" r="70" fill="#fff6b0"/>
    <path d="M0 600L180 520 420 590 700 500 980 590 1280 510 1600 600 1920 530V700H0z" fill="#171b4d"/><rect y="680" width="1920" height="336" fill="#33363f"/><path d="M0 680H1920" ${trait}/><path d="M0 940H1920" stroke="#ffc928" stroke-width="14" stroke-dasharray="120 80"/>
    <g transform="translate(1640 0)"><g ${trait}><path d="M-250 760V640L-130 620-70 530H150L210 620 290 640V760z" fill="#fff"/><path d="M-110 620L-58 548H40V620zM60 620V548H138L186 620z" fill="#8fd0ff"/><path d="M-250 680H290" stroke="#1c3f94" stroke-width="26"/><circle cx="-130" cy="770" r="48" fill="#222831"/><circle cx="170" cy="770" r="48" fill="#222831"/></g><rect class="gyro r" x="-20" y="496" width="56" height="34" rx="8" fill="#ff2020" stroke="#14063f" stroke-width="6"/><rect class="gyro b" x="40" y="496" width="56" height="34" rx="8" fill="#2080ff" stroke="#14063f" stroke-width="6"/><text x="20" y="735" font-size="44" text-anchor="middle" fill="#14063f">POLICE</text></g>`;
  const auto = `<g class="auto"><path d="M300 620L380 470H440L420 640z" fill="#7a1020" ${trait}/>${bonhomme('lv', PULL, teteLeuji(), tupper)}<path d="M880 620L800 430" stroke="#14063f" stroke-width="22" stroke-linecap="round"/><path d="M882 620L804 434 850 620z" fill="#8fd0ff99" ${trait}/><path d="M120 800V660Q130 610 220 606H880L1120 640Q1190 660 1194 800z" fill="#d4001a" ${trait}/><path d="M460 610V790H740V610M480 660h60" fill="none" ${trait}/><path d="M1130 680h56v40h-50z" fill="#fff36b" ${trait}/>${roue(310)}${roue(960)}</g>`;
  return scene('s-police', fond, auto + bonhomme('ag', { peau: '#e8b48c', maillot: '#1c3f94', short: '#14224f', bas: '#14224f', num: '#fff', sens: -1, outil: ethylo }, agent),
    ['lumiere r'], ['lumiere b'], ['bulle droite ag1', 'Bonsoir.', h('br'), 'Soufflez là-dedans.'], ['bruit pf1', 'PFFFFFF'],
    ['ethylo', h('small', '', 'ÉTHYLOTEST'), h('div', 'lcd', h('div', 'et0', 'ANALYSE…'), h('div', 'et1', 'ALCOOL : 0,0 g'), h('div', 'et2', 'RIZ : 2,4 g'))],
    ['bulle droite ag2', 'Monsieur, sortez', h('br'), 'du véhicule…'], ['bulle droite ag3', '…et lâchez', h('br'), 'ce tupperware.'], ['bulle lv1', 'Jamais.']);
}
// le trident, pointes vers le bout de la main
const TRIDENT = '<g stroke-linejoin="round"><path d="M0-200V170" stroke="#14063f" stroke-width="24"/><path d="M0-200V170" stroke="#7a0a0a" stroke-width="12"/><path d="M-9 250L0 285 9 250V190H42V235L52 262 60 235V166H-60V235L-52 262-42 235V190H-9z" fill="#ff3b1c" stroke="#14063f" stroke-width="7"/></g>';
// l'enfer le licencie : trop mechant. Il repart avec son carton et son trident, direction l'hopital
function licenciement() {
  const flammes = (y, n, c, cls) => `<g class="flammeche ${cls}" fill="${c}"><path d="M-40 1030V${y}${[...Array(n)].map((_, i) => { const l = 2000 / n; return `q${l * .1} ${-60 - 50 * (i % 3)} ${l * .5} ${-120 - 45 * (i % 2)}q${l * .05} ${70} ${l * .5} ${120 + 45 * (i % 2)}`; }).join('')}V1030z"/></g>`;
  const fond = `<rect width="1920" height="1016" fill="#4a0508"/><circle cx="960" cy="640" r="760" fill="#7a0d08"/><circle cx="960" cy="720" r="520" fill="#b52a08"/>${flammes(820, 11, '#ff5a14', 'f1')}${flammes(880, 8, '#ffae00', 'f2')}
    <path d="M0 0H1920V190L1840 330 1780 180 1690 260 1620 160H300L230 290 160 170 70 380 0 200z" fill="#22040a" stroke="#14063f" stroke-width="8"/><path d="M0 1016V900Q480 870 960 895T1920 890V1016z" fill="#22040a" stroke="#14063f" stroke-width="8"/>`;
  const satan = '<g fill="#f7e3b5" stroke="#14063f" stroke-width="8"><path d="M-56-350Q-110-400-90-470-40-440-14-382z"/><path d="M72-350Q126-400 106-470 56-440 30-382z"/></g>' + teteBD('#d4001a', 'M-76-300C-84-400 10-400 44-340 60-390 96-370 94-300 60-350 30-330 34-310 0-350-40-350-76-300z', '<path d="M24-258q24-12 46 0"/><path d="M34-228L50-176 66-228z" fill="#22040a"/>')
    + '<path d="M0-186l14 18-8 12 16 74-22 24-22-24 16-74-8-12z" fill="#ffc928" stroke="#14063f" stroke-width="6"/>'; // la cravate : c'est le service RH
  const papier = '<g class="papier" transform="translate(0 40)"><rect x="-34" y="-48" width="68" height="92" fill="#fff" stroke="#14063f" stroke-width="6"/><path d="M-20-28H20M-20-10H20M-20 8H8" stroke="#8a8a8a" stroke-width="6"/></g>';
  const carton = '<g transform="rotate(95) translate(6 -6)"><path d="M-40-40q-20-60 4-90 22 34 10 90z" fill="#2d8a3c" stroke="#14063f" stroke-width="6"/><g fill="#fff" stroke="#14063f" stroke-width="6"><circle cx="26" cy="-64" r="28"/></g><circle cx="17" cy="-66" r="7" fill="#14063f"/><circle cx="36" cy="-66" r="7" fill="#14063f"/><rect x="-74" y="-46" width="148" height="104" rx="5" fill="#c98f4e" stroke="#14063f" stroke-width="8"/><path d="M-74-16H74" stroke="#a06c34" stroke-width="7"/></g>';
  const t = scene('s-enfer', fond, bonhomme('es', { peau: '#d4001a', maillot: '#22222e', short: '#22222e', bas: '#22222e', num: '#fff', sens: -1, outil: papier }, satan)
    + bonhomme('el', DIABLE, teteDormeur('leo'), `<g transform="rotate(-90)">${TRIDENT}</g>`) + bonhomme('em', { ...DIABLE, outil: carton }, `<g transform="translate(-10 -78) rotate(-102)">${TRIDENT}</g>` + teteDormeur('leo')),
    ['enseigne', 'ENFER – SERVICE DU PERSONNEL'], ['bulle droite es1', 'Lélé,', h('br'), "faut qu'on parle."], ['bulle em1', 'Pfff. Je vais postuler', h('br'), "à l'hôpital."],
    ['lettre', h('small', '', 'ENFER – LETTRE DE LICENCIEMENT'), 'Désolé,', h('br'), "t'es trop méchant", h('br'), 'pour nous.', h('em', '', 'Le Diable'), h('b', '', 'VIRÉ')]);
  return t;
}
// la petite voix : un ange et Lele sur les epaules de Jerem
function petiteVoix() {
  const ange = teteBD('#f6cfae', 'M-76-300C-90-400 90-420 96-310 60-350 30-350 10-330-20-340-50-330-76-300z', '<path d="M24-264q24 20 46 0"/>').replace('#3a1d00', '#ffd94a').replace('M22-338l26 6M66-334l22-6', 'M22-338l24-4M66-338l22 4');
  const robe = '<path d="M-60-60L-78 150H74L60-60" fill="#fff" stroke="#14063f" stroke-width="8"/>';
  const aile = s => `<path transform="scale(${s} 1)" d="M30-30C80-190 190-210 230-150 220-110 200-96 190-90 196-60 170-40 150-40 140-10 90 10 30 10z" fill="#eaf6ff" stroke="#14063f" stroke-width="8"/>`;
  const fond = `<rect width="1920" height="1016" fill="#23a5ff"/><path d="M0 1016L1920 130V1016z" fill="#1c7fd0"/><g fill="#14063f"><path d="M420 1030V840Q430 752 560 740L850 712H1070L1360 740Q1490 752 1500 840V1030z"/></g><path d="M432 1030V842Q444 764 562 752L850 724H1070L1358 752Q1476 764 1488 842V1030z" fill="#14307a"/>
    <path d="M870 600V726Q960 810 1050 726V600z" fill="#e3a98a" stroke="#14063f" stroke-width="10"/><text x="960" y="1010" font-size="210" text-anchor="middle" fill="#fff">10</text>`;
  return scene('s-voix', fond, `<g transform="translate(960 975) scale(1.7)">${'<g class="dj-vj">' + basculer(teteDjestar('/media/jerem.png')) + '</g>'}</g>`
    + `<g class="ange"><g transform="translate(0 40)">${aile(-1)}${aile(1)}</g>${bonhomme('va', { peau: '#f6cfae', maillot: '#fff', short: '#fff', bas: '#f6cfae', num: '#fff' }, robe + ange)}</g><ellipse class="aureole" rx="46" ry="14" fill="none" stroke="#ffd94a" stroke-width="12"/>`
    + bonhomme('vl', { ...DIABLE, sens: -1, outil: TRIDENT }, teteDormeur('leo')),
    ['enseigne voix', 'LES PETITES VOIX DE JÉREM'], ['bulle va1', 'Tu devrais…'], ['bruit v1', 'DÉGAGE !'],
    ['bulle droite vl1', "L'écoute pas.", h('br'), 'On va boire', h('br'), 'un coup ?'], ['bulle droite vj1', 'Carrément.']);
}
const OSCAR = `<svg viewBox="0 0 220 600" stroke="#7a4a00" stroke-width="6" stroke-linejoin="round"><defs><linearGradient id="osc" x1="0" x2="1"><stop offset="0" stop-color="#b87400"/><stop offset=".4" stop-color="#fff6b0"/><stop offset="1" stop-color="#c98600"/></linearGradient></defs><g fill="url(#osc)"><path d="M78 300l8 180h48l8-180z"/><path d="M50 130c20-25 100-25 120 0l-14 100-12 80H76l-12-80z"/><path d="M50 130l-18 90 62 46 12-22-40-34 12-60zM170 130l18 90-62 46-12-22 40-34-12-60z"/><path d="M103 210h14v250h-14z"/><path d="M80 225h60v14H80z"/><ellipse cx="110" cy="68" rx="36" ry="46"/><path d="M60 480h100v30H60z"/></g><path d="M35 510h150l14 80H21z" fill="#1a1a1a"/></svg>`;
const ECRANS = {
  lobby() {
    const qr = h('div', 'qr'); qr.innerHTML = v.qr;
    qr.append(h('small', '', 'Même wifi, puis scanne'), h('b', '', v.url.replace('http://', '')));
    const [a, b] = v.titre.split(/ (?=MAMELONS)/);
    return h('div', 'lobby', wa(a, 't1 rose'), wa(b || '', 't2'), h('div', 'ed', v.edition), h('div', 'attente', 'Sortez vos téléphones. Rangez votre dignité.'), trophee(), qr);
  },
  intro: () => h('div', 'intro', wa(v.manche.type === 'presentation' ? 'Mesdames et messieurs' : `Manche ${v.manche.n}`, 'num rose'), wa(v.manche.titre, 'nom'), h('p', '', v.manche.intro)),
  question() {
    if (v.manche.type !== 'playlist') return h('div', 'qz', entete(), h('div', 'losange enonce', h('div', '', v.q.texte)), choix(), verdict());
    const l = h('div', 'lecteur');
    if (v.q.image) { const i = new Image(); i.src = '/media/' + encodeURIComponent(v.q.image); l.append(i); }
    else if ((v.q.titres || []).some(x => x.t)) {
      l.classList.add('pistes');
      for (const x of v.q.titres.slice(0, 9)) { const i = new Image(); i.src = '/media/' + encodeURIComponent(x.img); l.append(h('div', 'piste', i, h('b', '', x.t), h('span', '', x.a))); }
    }
    else l.append(h('h2', '', '▶ ' + v.q.texte), h('ol', '', (v.q.titres || []).slice(0, 9).map(x => h('li', '', x))));
    const g = choix(); g.classList.remove('nb'); if (v.t.nbOpts <= 4) g.classList.add('seul'); if (v.t.montre) l.style.animation = 'none';
    if (v.t.etat !== 'revele') return h('div', 'qz', entete(), h('div', 'pl', l, g), verdict());
    // revelation : la bonne reponse glisse au centre puis se promene, le texte prend la place des propositions
    const texte = verdict(), b = g.querySelector('.bon'); texte.className = 'recap' + (texte.textContent.length > 230 ? ' long' : '');
    if (b) requestAnimationFrame(() => promener(b));
    return h('div', 'qz', entete(), h('div', 'pl', l, g, texte));
  },
  fiche() {
    const f = v.fiche, src = f.photo ? '/media/' + encodeURIComponent(f.photo) : '';
    // la tete : clones arc-en-ciel derriere, la vraie devant ; des mini-tetes font coucou en bas de l'ecran
    const img = (cls, n) => { const i = new Image(); i.src = src; i.alt = ''; i.className = cls; if (n != null) i.style.setProperty('--n', n); return i; };
    const perso = 'p-' + (f.nom || '').normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase(); // une animation par candidat (voir tv.css)
    // ce qui est accroche a la tete (bouge avec elle) et le decor propre a chaque candidat
    const surTete = { 'p-titouan': () => [h('div', 'tir')], 'p-leo': () => [h('div', 'corne g'), h('div', 'corne d')], 'p-maxime': () => [h('div', 'couronne'), h('div', 'chef porc', 'GROS PORC'), h('div', 'chef', 'CHEF DU CLAN')], 'p-timothee': () => [h('div', 'casque')] }[perso];
    const vraie = surTete && src ? h('div', 'vraie', img(''), surTete()) : img('vraie');
    const tete = h('div', 'tete', src ? [...[0, 1, 2].map(n => img('clone', n)), vraie] : h('span', 'av', f.av));
    const coucous = src ? [0, 1, 2, 3, 4].map(n => img('coucou', n)) : null;
    const decor = src && ({
      'p-titouan': () => [h('div', 'bulle menace', 'ATTENTION', h('b', '', 'OU JE FAIS TOUT SAUTER !')), h('div', 'rougeur'), casse(src), fuite(src), interrogatoire(src)],
      'p-jeremie': () => [h('div', 'cage'), h('div', 'but', 'BUT !!!'), h('div', 'bulle yo', 'YO YO YO…'), h('div', 'bulle couac', '*COUAC*'),
        // le pied droit, la VAR, la simulation
        h('div', 'dj-et', 'ET MAINTENANT…'), h('div', 'dj-droit', 'DU PIED DROIT'), fissure(), h('div', 'dj-panneau', 'PIED DROIT :', h('b', '', '4/100')),
        h('div', 'dj-var', h('div', 'titre', 'VAR – VÉRIFICATION EN COURS'), h('div', 'ecran', h('div', 'buts'), img(''), h('div', 'ligne l1'), h('div', 'ligne l2'), h('div', 'rembo', '◀◀'), h('div', 'info', 'RALENTI x0,1')), h('div', 'refuse', 'BUT REFUSÉ')),
        (() => { const m = match(src); m.append(h('div', 'bulle dj-aie', 'AÏE MON TIBIA !'), h('div', 'bulle dj-moi', 'MOI ?!'), h('div', 'dj-carton', 'CARTON JAUNE ', h('small', '', 'POUR SIMULATION')),
          h('div', 'dj-roulades', 'ROULADES', h('div', '', h('ul', '', [...Array(13)].map((_, i) => h('li', '', String(i))))))); return m; })(),
        tableauCoach(src), (() => { const o = enSvg('dj-oscar', OSCAR); o.append(h('b', '', 'OSCAR DU', h('br'), 'MEILLEUR ACTEUR')); return o; })(),
        h('div', 'dj-mercato', h('b', '', h('i'), 'MERCATO'), h('div', '', "Djéstar transféré avec l'équipe 2 de la Maibo,", h('br'), 'il se reconvertit en rappeur à la sauvette')),
        // le public qui hue pendant qu'il rappe
        h('div', 'public', [...Array(15)].map((_, i) => { const d = h('div', 'spectateur'); d.style.cssText = `--i:${i};--h:${R(110, 190) | 0}`; return d; }),
          h('div', 'huee h1', "C'est nul"), h('div', 'huee h2', "C'est vraiment nul"), h('div', 'huee h3', 'On dirait Nekfeu'), h('div', 'houuu', 'HOUUUUU'))],
      'p-timothee': () => [h('div', 'sol sable'), h('div', 'sol carreau'), h('div', 'panneau sable', 'SUR SABLE', h('b', '', '100 km/h')), h('div', 'panneau carreau', 'SUR CARRELAGE', h('b', '', '12 km/h')),
        h('div', 'gav', 'GARDE-À-VOUS !'), h('div', 'affectation', h('small', '', "DEMANDE D'AFFECTATION"), 'Faire la guerre', h('br'), 'uniquement à la plage.', h('b', '', 'REFUSÉ')), parachutage(), soireeTimot()],
      'p-joseph': () => [h('div', 'chargement', 'CHARGEMENT DE LEUJI…', h('div', '', h('b', '')), h('small', '', '« J\'arrive dans 5 min »')),         h('div', 'conv', h('div', 'moi m1', 'Rendez-vous quelle heure ?'), h('div', 'm2', h('small', '', 'Le groupe'), '19h.'), h('div', 'moi m3', 'Parfait 👍')),
        // pendant qu'il dort : les messages s'empilent, puis le groupe appelle
          h('div', 'notif n0', h('small', '', h('span', '', 'Le groupe'), h('span', '', '19:05')), "T'es où ?"),
          h('div', 'notif n1', h('small', '', h('span', '', 'Le groupe'), h('span', '', '19:32')), 'Leuji ???'),
          h('div', 'notif n2', h('small', '', h('span', '', 'Le groupe'), h('span', '', '20:10')), 'On commence sans toi.'),
          h('div', 'notif n3', h('small', '', h('span', '', 'Le groupe'), h('span', '', '20:58')), 'ALLÔÔÔÔ'),
          h('div', 'notif n4', h('small', '', h('span', '', 'Le groupe'), h('span', '', '21:47')), 'On a fini de manger.'),
        h('div', 'appel', h('small', '', 'Appel entrant…'), 'Le groupe', h('div', '', h('i'), h('i'))),
        h('div', 'sms', h('span', 'points', '• • •'), h('span', 'arrive', "J'arrive")), h('div', 'credi', 'CRÉDIBILITÉ : 0 %'),
        h('div', 'excuses', h('small', '', "GÉNÉRATEUR D'EXCUSES"), h('div', 'fenetre', h('ul', '', ['Bouchons', 'Plus de batterie', 'Le bus est parti sans moi', "J'ai cru que c'était demain", "Mon réveil m'a trahi", 'Je cherchais mes clés', 'Mon chat était malade', 'Bouchons', 'Plus de batterie', 'Le bus est parti sans moi', "J'ai cru que c'était demain", "Mon réveil m'a trahi", 'Je cherchais mes clés', 'Mon chat était malade', 'Bouchons', 'Plus de batterie', 'Le bus est parti sans moi', "J'ai cru que c'était demain", "Mon réveil m'a trahi", 'Je cherchais mes clés', 'Mon chat était malade'].map(x => h('li', '', x)), h('li', '', 'Je suis en bas.'))), h('div', 'levier'), h('div', 'valide', 'EXCUSE VALIDÉE')),
        h('div', 'conv conv2', h('div', 'moi m4', 'Je suis en bas.'), h('div', 'm5', h('small', '', 'Le groupe'), 'On est devant chez toi.')), h('div', 'grille', 'GRILLÉ !'), auBar(), controlePolice()],
      'p-maxime': () => [h('div', 'rayons sous'), h('div', 'attaque', 'ATTAQUE !'), h('div', 'etoiles', h('div', 'etoile e0'), h('div', 'etoile e1'), h('div', 'etoile e2')), h('div', 'victoire', 'VICTOIRE !'),
        h('div', 'ori-chat', h('b', '', 'CHAT DU CLAN · 50 MEMBRES'), [['moi', 'Max', 'Soldats, votre chef vous parle.'], ['', 'DarkJambon59', 'ta gueule gros porc'], ['moi', 'Max', 'Un peu de respect, je suis le CHEF.'], ['', 'DarkJambon59', 'pardon. ta gueule gros porc de CHEF'], ['vote', '', 'Le clan a voté : « Chef » est renommé « Gros Porc ». 49 voix pour, 1 contre.'], ['vote', '', 'Max a demandé un recomptage. 50 voix pour.']].map(([c, qui, t], i) => h('div', `ori-msg ${c} n${i}`, qui && h('small', '', qui), t))),
        h('div', 'ori-convoc', h('b', '', 'CONVOCATION'), "chez le conseiller d'orientation", h('br'), 'Motif : projet de vie bloqué à 2 %', h('i', '', 'OBLIGATOIRE')), bureau(src)].flat(),
      'p-leo': () => [licenciement(), urgences(), petiteVoix(), soireeLeo(), h('div', 'rire', 'MOUAHAHAHA'), h('div', 'bulle insulte', 'Jérem, tu la fermes', h('br'), 'stp.'), h('div', 'chaleur'), h('div', 'trident'), h('div', 'ames', '+5 ÂMES'), h('div', 'rot'),
        // les ames des autres candidats : leurs photos (noms des fichiers de contenu.json), qui filent vers sa bouche
        ...[['timot.png', 900, 120], ['jerem.png', 1350, 180], ['max.png', 1620, 480], ['aziz-le-brigand.png', 1150, 690], ['leuji-tete.png', 760, 800]].map(([f, x, y], n) => {
          const i = new Image(); i.src = '/media/' + f; i.alt = ''; i.className = 'ame';
          i.style.cssText = `--n:${n};left:${x}px;top:${y}px;--dx:${390 - x - 90}px;--dy:${560 - y - 110}px`; return i; })],
    }[perso] || (() => null))();
    // ce qui passe sous la tete : tout le decor de Timot (le sol), et les elements marques « sous » ailleurs
    const sous = e => perso === 'p-timothee' || e.classList.contains('sous');
    const derriere = decor && decor.filter(sous), devant = decor && decor.filter(e => !sous(e));
    const el = h('div', 'fiche ' + perso, coucous, derriere, tete, devant, h('div', 'bio', h('div', 'vrai', `${f.nom}, alias`), wa(f.alias, 'alias'), h('p', '', f.texte),
      (f.stats || []).map(([nom, n], i) => { const b = h('div', 'jauge', h('b', '')); b.style.setProperty('--w', n + '%'); b.style.setProperty('--n', i); return h('div', 'stat', h('span', '', nom), b, h('span', '', String(n))); })));
    // sons cales sur les animations CSS (memes delais et durees que dans tv.css)
    if (!src) return el;
    if (perso === 'p-titouan') calerSons(el, 11000, 69000, [[300, son.cor], [2200, () => fusillade(el, el.querySelector('.tir'), 4800)], // « aziz » (69 s) : la menace, il tire sans arret,
      [7400, () => { son.boum(); exploser(el, el.querySelector('.vraie img')); }], // puis il fait tout sauter
      [11500, son.whoosh], [11700, son.cor], // le casse
      ...[0, 1, 2, 3, 4, 5, 6].map(i => [13900 + 220 * i, son.tic]), [15550, son.whoosh], [16300, son.ballon], [16900, son.whoosh], // sur la pointe des pieds, il esquive les lasers
      [19200, son.perceuse], [20300, son.perceuse], [21400, son.perceuse], [22800, son.ballon], [24000, son.choeur], // le coffre, le couscous royal
      [26950, son.whoosh], [27900, son.verre], [28000, son.valide], [30000, son.sirene], [30500, son.whoosh], // adieu les lingots, l'alarme
      [31500, son.crisse], [32600, son.sirene], [35000, son.sirene], [37400, son.sirene], [39300, son.crisse], [40200, son.trombone], // la fuite, la harissa
      [42600, son.ballon], [43650, son.ballon], [43750, son.trombone], // ARRETE
      [45400, son.whoosh], [46400, son.tic], [48000, son.boing], [50000, son.tic], [51800, son.boing], [53700, son.tic], [55500, son.boing], // l'interrogatoire, une replique a la fois
      [58000, son.sonnerie], [58900, son.sonnerie], [59800, son.valide], [61700, son.boing], [63750, son.ballon], [63850, son.huee]]); // la merguez sonne, ALIBI
    if (perso === 'p-jeremie') calerSons(el, 1200, 49200, [[560, son.ballon], [1120, son.ballon], [1680, son.ballon], [2400, son.ballon], [2880, son.gagne], // « djestar » (49,2 s) : jongles, frappe, but
      [4100, son.tambour], [4800, son.tambour], [5950, son.ballon], [6430, son.verre], [7000, son.trombone], // du pied droit : l'ecran se fissure
      [9000, son.sifflet], [10900, son.whoosh], [11500, son.tic], [11900, son.tic], [12560, son.erreur], [12700, son.huee], // VAR : ralenti, hors-jeu, but refuse
      [15760, son.tic], [15850, son.whoosh], [16000, son.couac], ...[...Array(12)].map((_, i) => [16700 + 250 * i, i % 2 ? son.tic : son.ballon]), // frole, il s'envole, 12 roulades
      [20000, son.trombone], [20750, son.sifflet], [21080, son.ballon], [21750, son.boing], // il se tord, l'arbitre siffle, carton, « MOI ?! »
      [23000, () => { son.fanfare(); pluie(el, 'confetti', 1400); }], // oscar
      [25150, son.boing], ...[26800, 27800, 28700, 29500, 30200, 30800, 31400].map(t => [t - 200, son.whoosh]), ...[27600, 28500, 29300, 30000, 30600, 31200, 32250].map(t => [t, son.erreur]), // le coach l'essaie partout
      [33000, son.trombone], [33550, son.ballon], // poste inconnu
      [35000, son.info], // mercato
      ...[...Array(10)].map((_, i) => [41300 + 320 * i, i % 2 ? son.tic : son.ballon]), // le beat du rap
      [41840, () => son.huee(.4)], [43490, () => son.huee(.6)], [44940, son.couac], [45090, son.huee], [45640, son.trombone], [46840, () => son.huee(.7)]]); // une huee par message, couac, trombone
    if (perso === 'p-timothee') calerSons(el, 1000, 41500, [[640, son.whoosh], [1920, son.whoosh], [4800, son.boing], [5100, son.ballon], [5300, son.trombone], // « timot » (41,5 s) : sprints, chute
      [8100, son.ballon], [8250, son.clairon], ...[0, 1, 2, 3, 4, 5].map(i => [9500 + 200 * i, son.tambour]), [12850, son.ballon], [15250, son.whoosh], // casque, clairon, marche au pas, REFUSE, desertion
      [17450, son.sms], [19200, son.cor], [19950, son.whoosh], [20750, son.whoosh], [21300, son.sms], [23050, son.ballon], // l'avion, « SAUTE ! », le parachute, le sable
      [23950, son.sms], [24400, son.whoosh], [25100, son.clairon], // le sergent lui donne un fusil
      ...[...Array(12)].map((_, i) => [25350 + 100 * i, son.pan]), [26050, son.ballon], ...[...Array(24)].map((_, i) => [26700 + 85 * i, son.pan]), [27400, son.boing], // il tire partout
      [29500, son.sms], [31900, son.glou], [34150, son.ballon], [34500, son.trombone], [35000, son.ronfle], [36400, son.rire], [38000, son.ronfle], [38550, son.sms], [40000, son.rire]]); // un verre, il dort, Lele se moque
    if (perso === 'p-joseph') calerSons(el, 6000, 53800, [[400, son.sms], [2400, son.sms], [4400, son.sms], // « leuji » (53,8 s) : la conversation
      [7900, son.sms], [8500, son.sms], [9100, son.sms], [9700, son.sms], [10300, son.sms], [11100, son.sonnerie], [12550, son.sms], [13050, son.ballon], [13250, son.trombone], // reveil, « J'arrive », tampon
      [15250, son.ballon], ...[...Array(22)].map((_, i) => [15300 + 1700 * (i / 22) ** 1.8, son.tic]), [17050, son.gagne], // generateur d'excuses
      [18200, son.sms], [19600, son.sms], [20050, son.ballon], [20200, son.trombone], [21100, son.whoosh],
      ...[24400, 25100, 26000, 26700, 27600, 28400].map(t => [t, son.sms]), [30150, son.sms], [30900, son.erreur], [31000, son.verre], // whisky, biere, cidre... une eau plate : stupeur
      [31900, son.ballon], [32000, () => son.etoile(1)], [32300, () => son.etoile(2)], [32600, son.tresor], [33650, son.valide], [35800, son.glou], [36750, son.sms], [38000, son.gagne], // le coffre, la bouteille, la degustation
      [39700, son.whoosh], [40000, son.sirene], [41000, son.sms], [42900, son.whoosh], [44900, son.suspense], [45900, son.valide], [47000, son.sirene], // le controle : alcool 0, riz 2,4 g
      [48300, son.sms], [50300, son.sms], [51900, son.boing]]); // « Je suis en bas. », « On est devant chez toi. », GRILLE
    if (perso === 'p-maxime') calerSons(el, 1100, 59000, [[200, son.cor], [1300, son.ballon], [1450, son.ballon], [1600, son.ballon], [1750, son.ballon], // « maxi » (59 s) : attaque
      [2200, () => son.etoile(0)], [2600, () => son.etoile(1)], [3000, () => son.etoile(2)], [3150, son.gagne], // 3 etoiles, victoire
      [4200, son.whoosh], ...[4800, 6200, 7800, 9600, 14900].map(t => [t, son.sms]), [11800, son.tambour], // le chat du clan
      [12650, son.groin], [14350, son.ballon], [15750, son.groin], [16150, son.trombone], // le bandeau se decolle, il le recolle, il tombe
      [17350, son.whoosh], [17700, son.erreur], [18600, son.ballon], [20100, son.whoosh], // convocation, OBLIGATOIRE
      [21000, son.tic], [22400, son.boing], [24700, son.tic], [26600, son.boing], [29000, son.tic], [30100, son.boing], [33800, son.boing], // l'entretien, une replique a la fois
      [32100, son.valide], [35150, son.ballon], [35300, son.trombone], // l'espoir, puis la tete sur le bureau
      [36500, son.whoosh], ...[0, 1, 2, 3, 4, 5].map(i => [37000 + 170 * i, son.tic]), // l'Orientatron analyse
      ...[0, 1, 2, 3].flatMap(i => [[38200 + 1600 * i, son.tic], [38970 + 1600 * i, son.ballon], [39000 + 1600 * i, son.erreur]]), // quatre metiers refuses
      [44600, son.sirene], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [44650 + 119 * i, son.tic]), [46000, son.boum], // surchauffe
      [47000, () => { son.ballon(); son.fanfare(); pluie(el.querySelector('.ori-machine'), 'butin', 1400); }], [48300, son.cor], // BARBARE NIVEAU 9
      [50900, son.erreur], [53100, son.whoosh], [53900, son.ballon], [54300, son.verre], [55400, son.boing], [56100, son.gagne]]); // demission, poste a pourvoir, candidature
    if (perso === 'p-leo') calerSons(el, 1300, 58800, [[400, son.rire], [4500, son.rire], [5200, () => { son.brasier(); brasier(el, 3700); }], // « lele » (58,8 s) : rire, pique sur Jerem, l'enfer monte
      ...[6600, 7200, 7800].map(t => [t, () => { son.whoosh(); son.ballon(); }]), [9000, son.fantomes], ...[0, 1, 2, 3, 4].map(n => [10200 + 150 * n, son.ballon]), [11000, son.boum], [11200, son.rire], // trident, ames aspirees, rot de feu, rire
      [12600, son.sms], [15100, son.whoosh], [16700, son.ballon], [16900, son.trombone], [18200, son.sms], [20100, son.tic], [20500, son.tic], // l'enfer le licencie
      [23000, son.sms], [25200, son.rire], [26900, son.whoosh], [27700, son.verre], [28300, son.perceuse], [29150, son.boum], [29200, son.huee], [29900, son.trombone], [30600, son.whoosh], [31300, son.boing], [33400, son.sms], [34000, son.whoosh], [34300, son.erreur], // les urgences
      [36450, () => son.etoile(1)], [36950, son.boing], [37400, son.sms], [39050, son.whoosh], [39700, son.ballon], [39850, son.whoosh], [39900, son.erreur], [40900, son.tic], [41000, son.rire], [42700, son.sms], [43750, son.valide], // l'ange degage
      [45400, son.ronfle], [48100, son.glou], [50350, son.ballon], [50700, son.trombone], [51200, son.ronfle], [52500, son.gagne], [53500, son.ronfle], [54300, son.sms], [55900, son.ronfle], [56850, son.tic], [57000, son.sms]]); // il finit comme Timot, Jerem se moque
    return el;
  },
  mots() {
    const m = v.mots;
    if (m && m.premier) return roue(m);
    return h('div', 'mots', wa('Regarde ton téléphone'), h('p', '', m ? "Regarde ton mot en cachette, puis appuie sur PRÊT. Quand tout le monde est prêt, la roue choisit qui commence." : `Chacun son tour, dites UN mot sur votre mot. Une personne n'a pas le même. Trois tours, puis on vote.`),
      h('p', 'compte-prets', m ? comptePrets(m) : `Partie ${v.q.n} sur ${v.q.sur}`));
  },
  vote: () => ECRANS.question(),
  mini() {
    const t = v.t; vueJeu = null;
    if (t.etat === 'attente') return h('div', 'mots', wa(v.manche.titre), h('p', '', t.regles), h('p', '', 'Prêts ? Le téléphone devient ta manette.'));
    if (t.etat === 'ouvert') { const c = document.createElement('canvas'); c.className = 'terrain'; c.dataset.fixe = 1; vueJeu = creerVueJeu(c, t.jeu, t.equipe); return c; }
    return tableau(`${t.resultats[0].nom} gagne !`, t.resultats);
  },
  esquisse() {
    const t = v.t;
    if (t.etat === 'attente') return h('div', 'mots', wa(v.manche.titre), h('p', '', t.regles), h('p', '', 'Le téléphone devient ton carnet. Personne ne regarde celui du voisin.'));
    if (t.etat === 'ouvert') {
      const c = h('div', 'chrono', h('b', '')); c.id = 'chrono';
      const dit = !t.dessine ? "C'est censé représenter quoi ? Écris-le." : t.k ? "Un nouveau carnet vient d'arriver. Dessine ce qui est écrit." : 'Dessine ton mot secret. Ni lettres, ni chiffres, ni excuses.';
      return h('div', 'qz', h('div', 'entete', h('span', '', v.manche.titre), c, h('span', '', `Tour ${t.k + 1} / ${t.nb}`)), h('div', 'consigne', wa(t.dessine ? 'Dessinez !' : 'Devinez !'), h('p', '', dit)));
    }
    if (t.vitrine) { // un joueur montre une page de son carnet
      const w = t.vitrine, p = w.page;
      const haut = h('div', 'entete', h('span', '', `${w.av} Le carnet de ${w.nom}`), h('span', 'compte', `« ${w.mot} »`), h('span', '', `Page ${w.p + 1} / ${w.nb}`));
      const texte = p.dessin ? [h('p', '', `${p.av} ${p.nom} devait dessiner`), wa(p.pour), p.d.length ? null : h('p', '', 'Page blanche. Artiste conceptuel.')]
        : [h('p', '', `${p.av} ${p.nom} a vu`), wa(p.txt || 'Rien du tout', p.ok ? '' : 'rose'), h('div', 'tampon' + (p.ok ? ' ok' : ''), p.ok ? 'TROUVÉ !' : 'RATÉ')];
      return h('div', 'qz', haut, h('div', 'double', feuille(p.d, 800, p.dessin), h('div', 'legende', texte)));
    }
    if (t.etat === 'revele') return tableau(t.resultats[0].points ? 'Les crayons ont parlé' : 'Personne ne sait dessiner', t.resultats);
    const f = t.feuille, p = f.pages[f.page - 1];
    const haut = h('div', 'entete', h('span', '', `Carnet ${f.n} / ${f.sur}`), h('span', 'compte', f.de), h('span', '', f.page < f.nb ? 'Premier dessin' : 'Dernier dessin'));
    const texte = p.dessin ? [h('p', '', `${p.av} ${p.nom} devait dessiner`), wa(p.pour), p.d.length ? null : h('p', '', 'Page blanche. Artiste conceptuel.')]
      : [h('p', '', `${p.av} ${p.nom} a vu`), wa(p.txt || 'Rien du tout', p.ok ? '' : 'rose'), h('div', 'tampon' + (p.ok ? ' ok' : ''), p.ok ? 'TROUVÉ !' : 'RATÉ'), h('p', '', `Mot de départ : « ${f.mot} »`)];
    return h('div', 'qz', haut, h('div', 'double', feuille((p.dessin ? p : f.pages[f.page - 2]).d, 800, p.dessin), h('div', 'legende', texte)));
  },
  gout() {
    const t = v.t, fini = t.etat === 'revele', SIGNE = { exact: '🎯', partiel: '🔥', non: '❌' };
    const trouve = v.joueurs.filter(j => (t.bilan[j.id] || []).some(x => x.v === 'exact')).length;
    const cartes = v.joueurs.map(j => {
      const l = t.bilan[j.id] || [], ok = l.some(x => x.v === 'exact');
      const c = h('div', 'gouteur' + (ok ? ' ok' : l.some(x => x.v === 'partiel') ? ' mi' : ''), h('div', 'qui', h('i', '', j.av), h('span', '', j.nom), fini ? h('em', '', '+' + (t.gains[j.id] || 0)) : null));
      if (fini) c.append(h('div', 'mots-dits', l.length ? l.map(x => h('span', x.v || 'non', x.txt)) : h('span', 'non', "n'a rien osé dire")));
      else c.append(h('div', 'essais', Array.from({ length: t.max }, (_, i) => h('span', '', l[i] ? SIGNE[l[i].v] || '⏳' : '·'))));
      return c;
    });
    const haut = h('div', 'entete', h('span', '', v.manche.titre), h('span', 'compte', `🎯 ${trouve} / ${v.joueurs.length}`), h('span', '', `Paquet n°${v.q.n}`));
    const titre = fini ? h('div', 'reponse-chips', wa(t.reponse)) : h('div', 'losange enonce', h('div', '', t.etat === 'verrou' ? 'Posez les chips. Le jury délibère…' : v.q.texte));
    return h('div', 'qz', haut, titre, h('div', 'gouteurs', cartes), fini && t.fun ? verdict() : null);
  },
  lele() {
    const t = v.t, c = h('div', 'chrono', h('b', '', t.fin ? '' : '🔍')); c.id = 'chrono'; if (!t.fin) c.style.setProperty('--p', 100);
    // l'image prend tout l'ecran : le chrono et la liste se logent dans les marges
    return h('div', 'lele-plein', imageLele(), h('div', 'coin-lele', c), listeLele(), t.etat === 'revele' && t.fun ? verdict() : null);
  },
  scores() {
    const l = classement(), max = Math.max(1, ...l.map(j => j.score)), d = h('div', 'sc', wa('Le cours du mamelon'));
    l.forEach((j, i) => {
      const b = h('div', 'barre', String(j.score)), r = h('div', 'rang', h('span', '', i + 1 + '.'), h('i', '', j.av), h('span', '', j.nom), b);
      r.style.setProperty('--n', i + 1); r.style.setProperty('--nb', l.length); b.style.setProperty('--w', Math.max(0, j.score / max)); d.append(r);
    });
    return d;
  },
  final() {
    const l = classement(), p = h('div', 'podium');
    for (const [i, haut, q] of [[1, 240, .9], [0, 390, 1.8], [2, 160, .2]]) {
      const j = l[i]; if (!j) continue;
      const m = h('div', 'marche', h('i', '', j.av), j.nom, h('small', '', j.score + ' mamelons'), i ? null : trophee());
      m.style.height = haut + 'px'; m.style.animationDelay = q + 's'; p.append(m);
    }
    const ex = l.filter(j => l[0] && j.score === l[0].score);
    return h('div', 'fin', wa(!l[0] ? "Le mamelon d'or" : ex.length > 1 ? 'Égalité ! Bagarre de chips !' : `${l[0].nom} décroche le mamelon d'or`), p);
  },
};
function bandeJoueurs() {
  const z = $('#joueurs');
  z.hidden = v.p !== 'lobby'; // seulement dans le salon, pour voir qui est arrive : pendant le jeu, la bande gene l'affichage
  const roue = v.p === 'mots' && v.mots ? v.mots.roue : [], pret = id => roue.some(r => r.id === id && r.pret);
  const sig = v.p + JSON.stringify(v.joueurs) + JSON.stringify(roue);
  if (z.dataset.s === sig) return;
  z.dataset.s = sig;
  z.replaceChildren(...v.joueurs.map(j => h('div', 'jr' + (j.la ? '' : ' off') + (j.repondu || pret(j.id) ? ' ok' : ''), h('i', '', j.av), h('span', '', j.nom, v.p === 'lobby' ? null : h('em', '', String(j.score))))));
}
function defiler(n) {
  const z = $('#bandeau'), d = $('#defile'), b = n.bandeau.textes.join('   🧀   ') + '   🧀   ';
  if (d.dataset.b === b) return;
  d.dataset.b = b; d.textContent = b + b; z.firstChild.textContent = n.bandeau.titre;
  z.className = 't' + n.tiers;
  d.style.animation = 'none'; void z.offsetWidth; d.style.animation = ''; // le nouveau texte repart du debut
  d.style.animationDuration = d.offsetWidth / 2 / 200 + 's'; // meme vitesse quelle que soit la longueur
}
function afficher(n) {
  v = n; decalage = n.maintenant - Date.now(); bandeJoueurs();
  const k = n.etape + (n.mots && n.mots.premier ? 'roue' + n.mots.premier.id : '') + (n.t ? n.t.etat + (n.t.montre ?? '') + (n.t.cle ?? '') : '') + (['scores', 'final'].includes(n.p) ? JSON.stringify(n.joueurs.map(j => [j.nom, j.score])) : '');
  if (k === cle) {
    // degustation : on met a jour les essais sans rejouer toute l'entree en scene
    if (n.p === 'mots' && n.mots) { const c = ui.querySelector('.compte-prets'); if (c) c.textContent = comptePrets(n.mots); }
    if (n.p === 'lele') { const l = ui.querySelector('.trouveurs'); if (l) l.replaceWith(listeLele()); }
    if (n.p === 'gout') { const s = JSON.stringify([n.t.reponse, n.t.bilan, n.joueurs.map(j => [j.id, j.nom])]); if (s !== ui.dataset.s) { ui.dataset.s = s; ui.replaceChildren(ECRANS.gout()); ui.firstChild.classList.add('fige'); } }
    return;
  }
  const premier = !cle; cle = k;
  if (aLire()) { vols = []; $('#popups').replaceChildren(); } // on degage l'ecran pour lire la question
  pal = n.manche ? PAL[n.manche.type] || PAL.base : PAL.base;
  decor = n.t || n.p === 'scores' ? 'losanges' : n.p === 'lobby' || n.p === 'final' ? 'soleil' : 'tunnel';
  $('#scene').classList.toggle('plein', n.p === 'lele');
  ui.replaceChildren(ECRANS[n.p]());
  defiler(n);
  if (premier) return;
  if (n.p === 'intro') mains(au(['kaleido', 'armee', 'geant']), true); // changement de slide : pas de son
  else if (n.p === 'fiche') flash();
  else if (n.p === 'final') {
    son.fanfare();
    setTimeout(() => { mains('kaleido'); emojis(50); son.gagne(); }, 2600);
    setTimeout(() => mains('armee'), 8000);
  } else if (n.p === 'scores') mains('cotes', true);
  else if (n.p === 'mini') { if (n.t.etat === 'revele') { flash(); son.fanfare(); emojis(40); mains('armee'); } }
  else if (n.p === 'esquisse' && n.t.etat !== 'ouvert') {
    const f = n.t.feuille, p = n.t.vitrine ? n.t.vitrine.page : f && f.pages[f.page - 1];
    if (n.t.vitrine) son.valide();
    else if (n.t.etat === 'revele') { flash(); son.fanfare(); emojis(40); mains('armee'); }
    else if (!p) { /* simple changement d'ecran : pas de son */ }
    else if (p.dessin) son.valide();
    else if (p.ok) { flash(); son.gagne(); emojis(16); }
    else son.trombone();
  } else if (n.p === 'mots' && n.mots && n.mots.premier) { /* la roue fait son propre bruit */ }
  else if (n.t && n.t.etat === 'verrou') { /* verrouillage : pas de son */ }
  else if (n.t && n.t.etat === 'revele') {
    if (Object.values(n.t.gains).some(g => g > 0)) { flash(); son.gagne(); emojis(24); } else { son.trombone(); mains(balade() ? 'bas' : 'geant'); }
  }
  // simple changement d'ecran : pas de son
}
let derniereSec = -1;
setInterval(() => {
  const c = $('#chrono'); if (!c || !v.t || !v.t.fin) return;
  const ouvert = enQuestion(), r = ouvert ? Math.max(0, v.t.fin - Date.now() - decalage) : 0, s = Math.ceil(r / 1000);
  c.style.setProperty('--p', r / v.t.duree * 100); c.firstChild.textContent = ouvert ? s : '🔒'; c.classList.toggle('vite', ouvert && s <= 5);
  if (ouvert && s !== derniereSec && s <= 10) son.tic();
  derniereSec = s;
}, 100);

// ---------- liaison ----------
const flux = new EventSource('/flux?role=tv');
flux.addEventListener('etat', e => { $('#coupure').hidden = true; afficher(JSON.parse(e.data)); });
flux.onerror = () => { $('#coupure').hidden = false; };
let bip = 9;
flux.addEventListener('jeu', e => {
  if (!vueJeu) return;
  const d = JSON.parse(e.data), s = Math.ceil(d.c - .2); vueJeu.recevoir(d);
  if (s !== bip) { bip = s; if (s > 0) son.tic(); else if (s === 0) son.valide(); }
  for (const [t] of d.ev) { if (t === 'choc') son.tic(); else if (t === 'feu') son.boing(); else if (t === 'chute') son.splash(); else if (t === 'ko') son.trombone(); else if (t === 'arrivee') son.gagne(); }
});
flux.addEventListener('fx', e => {
  const d = JSON.parse(e.data);
  if (d.type === 'lancer') lancer(d.o, d.nom);
  else if (d.type === 'arrivee') { son.valide(); for (let i = 0; i < 5; i++) lancer(d.av, i ? '' : d.nom); }
  else if (d.type === 'reponse') son.valide();
  else if (d.type === 'trouve') { son.gagne(); if (d.rang === 1) flash(); for (let i = 0; i < (d.rang === 1 ? 6 : 3); i++) lancer(i ? '🎯' : d.av, i ? '' : d.rang === 1 ? `${d.nom} l'a vu ! ${d.chrono} s pour les autres !` : `${d.nom} l'a vu !`); }
  else if (d.type === 'verdict') { if (d.v === 'exact') { son.gagne(); for (let i = 0; i < 6; i++) lancer(i % 2 ? '🎯' : d.av, i ? '' : d.nom); } else if (d.v === 'partiel') { son.boing(); lancer('🔥', d.nom); } else son.erreur(); }
  else if (d.type === 'mains') mains();
  else if (d.type === 'chaos') chaos();
  else if (d.type === 'popup') popup();
  else if (d.type === 'emojis') emojis();
  else if (d.type === 'qr') qrJoueurs();
  else if (son[d.type]) son[d.type]();
});
const api = a => fetch('/api', { method: 'POST', body: JSON.stringify({ a }) }).catch(() => {});
function allumer() {
  if (ac) return;
  demarrerSon();
  vid.play().catch(() => {}); $('#allumer').hidden = true; son.fanfare(); mains('armee');
}
$('#allumer').onclick = allumer;
// QR pour rejoindre en pleine partie (joueur ejecte par erreur) : affiche/cache
function qrJoueurs(montrer) {
  const z = $('#qrJoueurs');
  if (montrer === undefined) montrer = z.hidden;
  if (montrer && v) { z.querySelector('.code').innerHTML = v.qr; z.querySelector('.url').textContent = v.url.replace('http://', ''); }
  z.hidden = !montrer;
}
$('#qrJoueurs').onclick = () => qrJoueurs(false);
// la regie dans une fenetre au format telephone, a cote de la tele (l'ordi du jeu n'a pas besoin du code)
$('#regieIci').onclick = e => { e.currentTarget.blur(); $('#admin').hidden = true; window.open('/regie', 'regie', 'popup,width=430,height=900'); };
addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') e.preventDefault();
  if (k === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); return; }
  if (k === 'q') { qrJoueurs(); return; }
  if (k === 'a') { const a = $('#admin'); a.hidden = !a.hidden; if (!a.hidden) a.querySelector('img').src = '/admin.svg?' + Date.now(); return; }
  if (!ac) { if (k === ' ' || k === 'enter') allumer(); return; }
  if ([' ', 'enter', 'arrowright', 'pagedown'].includes(k)) api('suivant');
  else if (['arrowleft', 'pageup'].includes(k)) api('precedent');
  else if (k === 'n') api('paquet'); else if (k === 't') api('finirChips');
  else if (k === 'm') mains(); else if (k === 'c') chaos(); else if (k === 'p') popup(); else if (k === 's') { muet = !muet; volumeMusique(1, .1); } else if (k === 'j') { sansMusique = !sansMusique; volumeMusique(1, .1); }
});
requestAnimationFrame(image);
setTimeout(hasard, 4000);
