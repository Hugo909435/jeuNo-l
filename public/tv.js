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
  // sonnerie de telephone : deux tons qui alternent, deux fois
  sonnerie() { if (!ac || muet) return; const t = ac.currentTime; for (let i = 0; i < 16; i++) cloche(i % 2 ? 1320 : 1760, t + i * .05 + (i >= 8 ? .25 : 0), .1, .05); },
  // reveil qui sonne : sonnerie metallique rapide
  dring() { if (!ac || muet) return; const t = ac.currentTime; for (let i = 0; i < 14; i++) { cloche(i % 2 ? 1900 : 2100, t + i * .055, .12, .05); grelot(t + i * .055, .03); } },
  // notification de SMS
  sms() { if (!ac || muet) return; const t = ac.currentTime; cloche(hz(88), t, .4, .08); cloche(hz(93), t + .13, .6, .08); },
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
  // disco : arpege rapide qui tourne en boucle pendant 2,5 s
  disco() { if (!ac || muet) return; const t = ac.currentTime, n = [72, 76, 79, 83, 84, 83, 79, 76]; for (let i = 0; i < 32; i++) { cloche(hz(n[i % 8] + (i >= 16 ? 5 : 0)), t + i * .08, .25, .06); if (i % 4 === 0) grelot(t + i * .08, .06); } },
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
  // pistolet en plastique : un « piou » qui descend + un petit claquement
  piou() {
    if (!ac || muet) return; const t = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square';
    o.frequency.setValueAtTime(R(1200, 1800), t); o.frequency.exponentialRampToValueAtTime(R(150, 230), t + .18);
    g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.0001, t + .2);
    o.connect(g).connect(effets); o.start(t); o.stop(t + .21);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), gb = ac.createGain();
    s.buffer = bruit; f.type = 'bandpass'; f.frequency.value = 1800;
    gb.gain.setValueAtTime(.25, t); gb.gain.exponentialRampToValueAtTime(.0001, t + .05);
    s.connect(f).connect(gb).connect(effets); s.start(t); s.stop(t + .06);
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
function mains(m) { MAINS[m || au(enJeu() ? [v.t.jeu === 'sumo' ? 'cotes' : 'haut'] : balade() ? ['bas'] : v && v.p === 'lobby' ? SALON : aLire() ? CALMES : Object.keys(MAINS))](); son.boing(); }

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
    if (Math.random() < .6) { [x0, y0] = ou(canon); flashs.push({ x: x0, y: y0, age: 0, rot: R(0, 6), r: 120 }); son.piou(); }
    else { const bord = au(['g', 'd', 'h', 'b']); x0 = bord === 'g' ? -80 : bord === 'd' ? W + 80 : R(0, W); y0 = bord === 'h' ? -80 : bord === 'b' ? H + 80 : R(0, H); if (Math.random() < .5) son.piou(); }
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
    const surTete = { 'p-titouan': () => [h('div', 'tir'), h('div', 'piou', h('span', '', 'PIOU PIOU !'))], 'p-leo': () => [h('div', 'corne g'), h('div', 'corne d')], 'p-maxime': () => [h('div', 'couronne'), h('div', 'chef', 'CHEF DU CLAN')], 'p-timothee': () => [h('div', 'casque')] }[perso];
    const vraie = surTete && src ? h('div', 'vraie', img(''), surTete()) : img('vraie');
    const tete = h('div', 'tete', src ? [...[0, 1, 2].map(n => img('clone', n)), vraie] : h('span', 'av', f.av));
    const coucous = src ? [0, 1, 2, 3, 4].map(n => img('coucou', n)) : null;
    const decor = src && ({
      'p-titouan': () => [h('div', 'bulle menace', 'ATTENTION', h('b', '', 'OU JE FAIS TOUT SAUTER !')), h('div', 'rougeur'), h('div', 'boum-txt', 'BOUM')],
      'p-jeremie': () => [h('div', 'cage'), h('div', 'but', 'BUT !!!'), h('div', 'bulle yo', 'YO YO YO…'), h('div', 'bulle couac', '*COUAC*'),
        // le public qui hue pendant qu'il rappe
        h('div', 'public', [...Array(15)].map((_, i) => { const d = h('div', 'spectateur'); d.style.cssText = `--i:${i};--h:${R(110, 190) | 0}`; return d; }),
          h('div', 'huee h1', "C'est nul"), h('div', 'huee h2', "C'est vraiment nul"), h('div', 'huee h3', 'On dirait Nekfeu'), h('div', 'houuu', 'HOUUUUU'))],
      'p-timothee': () => [h('div', 'sol sable'), h('div', 'sol carreau'), h('div', 'panneau sable', 'SUR SABLE', h('b', '', '100 km/h')), h('div', 'panneau carreau', 'SUR CARRELAGE', h('b', '', '12 km/h')),
        h('div', 'gav', 'GARDE-À-VOUS !'), h('div', 'affectation', h('small', '', "DEMANDE D'AFFECTATION"), 'Faire la guerre', h('br'), 'uniquement à la plage.', h('b', '', 'REFUSÉ'))],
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
        h('div', 'conv conv2', h('div', 'moi m4', 'Je suis en bas.'), h('div', 'm5', h('small', '', 'Le groupe'), 'On est devant chez toi.')), h('div', 'grille', 'GRILLÉ !')],
      'p-maxime': () => [h('div', 'rayons sous'), h('div', 'faisceaux sous'), h('div', 'sirene'), h('div', 'boule'),
        h('div', 'attaque', 'ATTAQUE !'), h('div', 'etoiles', h('div', 'etoile e0'), h('div', 'etoile e1'), h('div', 'etoile e2')), h('div', 'victoire', 'VICTOIRE !'),
        h('div', 'butin', h('div', 'o', h('i'), h('b')), h('div', 'e', h('i'), h('b')), h('div', 'g', h('i'), h('b'))),
        h('div', 'chantier', 'AMÉLIORATION : PROJET DE VIE', h('div', 'barre-pv', h('b')), '2 %', h('small', '', 'Temps restant : 847 j 23 h. Aucun constructeur disponible.')),
        h('div', 'alerte', 'TON VILLAGE A ÉTÉ ATTAQUÉ !'), h('div', 'revanche', 'REVANCHE !')],
      'p-leo': () => [h('div', 'rire', 'MOUAHAHAHA'), h('div', 'bulle insulte', 'Jérem, tu la fermes', h('br'), 'stp.'), h('div', 'chaleur'), h('div', 'trident'), h('div', 'ames', '+5 ÂMES'), h('div', 'rot'),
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
    if (perso === 'p-titouan') calerSons(el, 1800, 11000, [[300, son.cor], [2200, () => fusillade(el, el.querySelector('.tir'), 4800)], // « aziz » (11 s) : la menace, il tire sans arret,
      [7400, () => { son.boum(); exploser(el, el.querySelector('.vraie img')); }]]); // puis il fait tout sauter
    if (perso === 'p-jeremie') calerSons(el, 1200, 12000, [[560, son.ballon], [1120, son.ballon], [1680, son.ballon], [2400, son.ballon], [2880, son.gagne], // « djestar » (12 s) : jongles, frappe, but
      ...[...Array(10)].map((_, i) => [4160 + 320 * i, i % 2 ? son.tic : son.ballon]), // le beat du rap
      [4700, () => son.huee(.4)], [6350, () => son.huee(.6)], [7800, son.couac], [7950, son.huee], [8500, son.trombone], [9700, () => son.huee(.7)]]); // une huee par message, couac, trombone
    if (perso === 'p-timothee') calerSons(el, 1000, 17000, [[640, son.whoosh], [1920, son.whoosh], [4800, son.boing], [5100, son.ballon], [5300, son.trombone], // « timot » (17 s) : sprints, chute
      [8100, son.ballon], [8250, son.clairon], ...[0, 1, 2, 3, 4, 5].map(i => [9500 + 200 * i, son.tambour]), [12850, son.ballon], [15250, son.whoosh]]); // casque, clairon, marche au pas, REFUSE, desertion
    if (perso === 'p-joseph') calerSons(el, 6000, 24000, [[400, son.sms], [2400, son.sms], [4400, son.sms], // « leuji » (24 s) : la conversation
      [7900, son.sms], [8500, son.sms], [9100, son.sms], [9700, son.sms], [10300, son.sms], [11100, son.sonnerie], [12550, son.sms], [13050, son.ballon], [13250, son.trombone], // reveil, « J'arrive », tampon
      [15250, son.ballon], ...[...Array(22)].map((_, i) => [15300 + 1700 * (i / 22) ** 1.8, son.tic]), [17050, son.gagne], // generateur d'excuses
      [18200, son.sms], [19600, son.sms], [20050, son.ballon], [20200, son.trombone], [21100, son.whoosh]]); // « Je suis en bas. », « On est devant chez toi. », GRILLE
    if (perso === 'p-maxime') calerSons(el, 1100, 14000, [[200, son.cor], [1300, son.ballon], [1450, son.ballon], [1600, son.ballon], [1750, son.ballon], // « maxi » (14 s) : attaque
      [2200, () => son.etoile(0)], [2600, () => son.etoile(1)], [3000, () => son.etoile(2)], [3150, son.gagne], // 3 etoiles, victoire
      [4000, () => { son.tresor(); pluie(el, 'butin', 2600); }], [7000, () => { son.disco(); pluie(el, 'confetti', 2600); }], // butin, disco
      [10200, son.trombone], [12200, son.sirene], [13300, son.cor]]); // projet de vie, village attaque, revanche
    if (perso === 'p-leo') calerSons(el, 1300, 12000, [[400, son.rire], [4500, son.rire], [5200, () => { son.brasier(); brasier(el, 3700); }], // « lele » (12 s) : rire, pique sur Jerem, l'enfer monte
      ...[6600, 7200, 7800].map(t => [t, () => { son.whoosh(); son.ballon(); }]), [9000, son.fantomes], ...[0, 1, 2, 3, 4].map(n => [10200 + 150 * n, son.ballon]), [11000, son.boum], [11200, son.rire]]); // trident, ames aspirees, rot de feu, rire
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
  if (n.p === 'intro') { son.fanfare(); mains(au(['kaleido', 'armee', 'geant'])); }
  else if (n.p === 'fiche') { flash(); son.fanfare(); setTimeout(() => son.splash(), 600); }
  else if (n.p === 'final') {
    son.fanfare();
    setTimeout(() => { mains('kaleido'); emojis(50); son.gagne(); }, 2600);
    setTimeout(() => mains('armee'), 8000);
  } else if (n.p === 'scores') { son.gagne(); mains('cotes'); }
  else if (n.p === 'mini') { if (n.t.etat === 'revele') { flash(); son.fanfare(); emojis(40); mains('armee'); } else son.boing(); }
  else if (n.p === 'esquisse' && n.t.etat !== 'ouvert') {
    const f = n.t.feuille, p = n.t.vitrine ? n.t.vitrine.page : f && f.pages[f.page - 1];
    if (n.t.vitrine) son.valide();
    else if (n.t.etat === 'revele') { flash(); son.fanfare(); emojis(40); mains('armee'); }
    else if (!p) son.boing();
    else if (p.dessin) son.valide();
    else if (p.ok) { flash(); son.gagne(); emojis(16); }
    else son.trombone();
  } else if (n.p === 'mots' && n.mots && n.mots.premier) { /* la roue fait son propre bruit */ }
  else if (n.t && n.t.etat === 'verrou') son.suspense();
  else if (n.t && n.t.etat === 'revele') {
    if (Object.values(n.t.gains).some(g => g > 0)) { flash(); son.gagne(); emojis(24); } else { son.trombone(); mains(balade() ? 'bas' : 'geant'); }
  } else if (n.t && n.t.montre) { son.boing(); note(392, .5, { q: .25, type: 'sawtooth', v: .1 }); note(523, .6, { q: .25, type: 'sawtooth', v: .1 }); }
  else son.boing();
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
