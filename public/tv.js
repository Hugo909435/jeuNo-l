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

// ---------- sons synthetises ----------
let ac, sortie, muet = false;
function note(f, d = .2, o = {}) {
  if (!ac || muet) return;
  const t = ac.currentTime + (o.q || 0), g = ac.createGain(), s = ac.createOscillator();
  s.type = o.type || 'square';
  s.frequency.setValueAtTime(f, t);
  if (o.vers) s.frequency.exponentialRampToValueAtTime(o.vers, t + d);
  g.gain.setValueAtTime(.0001, t);
  g.gain.linearRampToValueAtTime(o.v || .12, t + .015);
  g.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(g).connect(sortie); s.start(t); s.stop(t + d + .05);
}
const son = {
  fanfare() {
    [[392, 0], [392, .15], [392, .3], [523, .45], [494, .8], [523, .95], [659, 1.1], [784, 1.4]].forEach(([f, q], i) => {
      note(f, i === 7 ? .9 : .22, { q, type: 'sawtooth', v: .1 }); note(f / 2, .25, { q, v: .07 });
    });
  },
  boing() { note(160, .4, { vers: 620, type: 'sine', v: .25 }); },
  splash() { note(700, .25, { vers: 70, type: 'sawtooth', v: .14 }); },
  tic() { note(950, .04, { v: .05 }); },
  valide() { note(660, .09, { v: .08 }); note(990, .13, { q: .09, v: .08 }); },
  suspense() {
    [55, 58.3, 82.4].forEach(f => note(f, 2.6, { type: 'sawtooth', v: .11 }));
    for (let i = 0; i < 5; i++) note(62, .18, { q: i * .5, type: 'sine', v: .35 });
  },
  gagne() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, .2, { q: i * .11, v: .1 })); },
  trombone() {
    [311, 294, 277].forEach((f, i) => note(f, .32, { q: i * .34, type: 'sawtooth', v: .12 }));
    note(262, 1.1, { q: 1.02, vers: 200, type: 'sawtooth', v: .12 });
  },
  erreur() { note(440, .12, { v: .09 }); note(330, .22, { q: .12, v: .09 }); },
};

// ---------- decor anime ----------
const fond = $('#fond').getContext('2d');
const PAL = {
  quiz: ['#0f0258', '#2a10a8', '#ffc928'], playlist: ['#5c0046', '#b80076', '#23e5e0'],
  chips: ['#9a2a00', '#e66a00', '#ffe23b'], undercover: ['#002a24', '#00624c', '#b6ff2e'],
  esquisse: ['#06304a', '#0b6a8f', '#ffc928'],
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
const aLire = () => enQuestion() || !!(v && (['fiche', 'lobby'].includes(v.p) || (v.t && ['attente', 'annonce', 'feuillette'].includes(v.t.etat))));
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
    const f = v.fiche, tete = h('div', 'tete');
    if (f.photo) { const i = new Image(); i.src = '/media/' + encodeURIComponent(f.photo); tete.append(i); } else tete.append(f.av);
    return h('div', 'fiche', tete, h('div', 'bio', h('div', 'vrai', `${f.nom}, alias`), wa(f.alias, 'alias'), h('p', '', f.texte),
      (f.stats || []).map(([nom, n], i) => { const b = h('div', 'jauge', h('b', '')); b.style.setProperty('--w', n + '%'); b.style.setProperty('--n', i); return h('div', 'stat', h('span', '', nom), b, h('span', '', String(n))); })));
  },
  mots: () => h('div', 'mots', wa('Regarde ton téléphone'), h('p', '', `Chacun son tour, dites UN mot sur votre mot. Une personne n'a pas le même. Trois tours, puis on vote.`), h('p', '', `Partie ${v.q.n} sur ${v.q.sur}`)),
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
    if (t.etat === 'revele') return tableau(t.resultats[0].points ? 'Les crayons ont parlé' : 'Personne ne sait dessiner', t.resultats);
    if (t.etat === 'ouvert') {
      const c = h('div', 'chrono', h('b', '')); c.id = 'chrono';
      const dit = !t.dessine ? "C'est censé représenter quoi ? Écris-le." : t.k ? "Un nouveau carnet vient d'arriver. Dessine ce qui est écrit." : 'Dessine ton mot secret. Ni lettres, ni chiffres, ni excuses.';
      return h('div', 'qz', h('div', 'entete', h('span', '', v.manche.titre), c, h('span', '', `Tour ${t.k + 1} / ${t.nb}`)), h('div', 'consigne', wa(t.dessine ? 'Dessinez !' : 'Devinez !'), h('p', '', dit)));
    }
    const f = t.feuille, p = f.pages[f.page - 1];
    const haut = h('div', 'entete', h('span', '', `Carnet ${f.n} / ${f.sur}`), h('span', 'compte', f.de), h('span', '', f.page > f.nb ? 'Bilan' : f.page ? `Page ${f.page} / ${f.nb}` : 'Couverture'));
    if (!f.page) return h('div', 'qz', haut, h('div', 'consigne', h('p', '', 'Au départ, le mot secret était…'), wa(f.mot)));
    if (!p) {
      const g = h('div', 'planche', f.pages.map(x => h('div', 'vignette' + (x.dessin ? '' : x.ok ? ' ok' : ' rate'), x.dessin ? feuille(x.d, 400) : h('div', 'dit', x.txt || '…'), h('small', '', `${x.av} ${x.nom}`))));
      g.style.setProperty('--nb', f.pages.length > 4 ? Math.ceil(f.pages.length / 2) : f.pages.length);
      return h('div', 'qz', haut, h('div', 'trajet', f.pages.every(x => x.dessin || x.ok) ? `« ${f.mot} » du début à la fin. Suspect.` : `De « ${f.mot} » à « ${f.pages[f.pages.length - 1].txt || 'rien du tout'} »`), g);
    }
    const texte = p.dessin ? [h('p', '', `${p.av} ${p.nom} devait dessiner`), wa(p.pour), p.d.length ? null : h('p', '', 'Page blanche. Artiste conceptuel.')]
      : [h('p', '', `${p.av} ${p.nom} a vu`), wa(p.txt || 'Rien du tout', p.ok ? '' : 'rose'), h('div', 'tampon' + (p.ok ? ' ok' : ''), p.ok ? 'TROUVÉ !' : 'RATÉ')];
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
  z.hidden = enJeu() || ['scores', 'final', 'gout'].includes(v.p) || !!(v.t && v.t.etat !== 'ouvert');
  const sig = v.p + JSON.stringify(v.joueurs);
  if (z.dataset.s === sig) return;
  z.dataset.s = sig;
  z.replaceChildren(...v.joueurs.map(j => h('div', 'jr' + (j.la ? '' : ' off') + (j.repondu ? ' ok' : ''), h('i', '', j.av), h('span', '', j.nom, v.p === 'lobby' ? null : h('em', '', String(j.score))))));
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
  const k = n.etape + (n.t ? n.t.etat + (n.t.montre ?? '') + (n.t.cle ?? '') : '') + (['scores', 'final'].includes(n.p) ? JSON.stringify(n.joueurs.map(j => [j.nom, j.score])) : '');
  if (k === cle) {
    // degustation : on met a jour les essais sans rejouer toute l'entree en scene
    if (n.p === 'gout') { const s = JSON.stringify([n.t.reponse, n.t.bilan, n.joueurs.map(j => [j.id, j.nom])]); if (s !== ui.dataset.s) { ui.dataset.s = s; ui.replaceChildren(ECRANS.gout()); ui.firstChild.classList.add('fige'); } }
    return;
  }
  const premier = !cle; cle = k;
  if (aLire()) { vols = []; $('#popups').replaceChildren(); } // on degage l'ecran pour lire la question
  pal = n.manche ? PAL[n.manche.type] || PAL.base : PAL.base;
  decor = n.t || n.p === 'scores' ? 'losanges' : n.p === 'lobby' || n.p === 'final' ? 'soleil' : 'tunnel';
  ui.replaceChildren(ECRANS[n.p]());
  defiler(n);
  if (premier) return;
  if (n.p === 'intro') { son.fanfare(); mains(au(['kaleido', 'armee', 'geant'])); }
  else if (n.p === 'fiche') { flash(); son.fanfare(); setTimeout(() => { for (let i = 0; i < 5; i++) lancer(n.fiche.av, ''); }, 700); setTimeout(() => mains(au(['bas', 'cotes'])), 2500); }
  else if (n.p === 'final') {
    son.fanfare();
    setTimeout(() => { mains('kaleido'); emojis(50); son.gagne(); }, 2600);
    setTimeout(() => mains('armee'), 8000);
  } else if (n.p === 'scores') { son.gagne(); mains('cotes'); }
  else if (n.p === 'mini') { if (n.t.etat === 'revele') { flash(); son.fanfare(); emojis(40); mains('armee'); } else son.boing(); }
  else if (n.p === 'esquisse' && n.t.etat !== 'ouvert') {
    const f = n.t.feuille, p = f && f.pages[f.page - 1];
    if (n.t.etat === 'revele') { flash(); son.fanfare(); emojis(40); mains('armee'); }
    else if (!p) son.boing();
    else if (p.dessin) son.valide();
    else if (p.ok) { flash(); son.gagne(); emojis(16); }
    else son.trombone();
  } else if (n.t && n.t.etat === 'verrou') son.suspense();
  else if (n.t && n.t.etat === 'revele') {
    if (Object.keys(n.t.gains).length) { flash(); son.gagne(); emojis(24); } else { son.trombone(); mains(balade() ? 'bas' : 'geant'); }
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
  for (const [t] of d.ev) { if (t === 'choc') note(110, .12, { vers: 50, type: 'sine', v: .3 }); else if (t === 'feu') note(200, .5, { vers: 900, type: 'sawtooth', v: .08 }); else if (t === 'chute') son.splash(); else if (t === 'ko') son.trombone(); else if (t === 'arrivee') son.gagne(); }
});
flux.addEventListener('fx', e => {
  const d = JSON.parse(e.data);
  if (d.type === 'lancer') lancer(d.o, d.nom);
  else if (d.type === 'arrivee') { son.valide(); for (let i = 0; i < 5; i++) lancer(d.av, i ? '' : d.nom); }
  else if (d.type === 'reponse') son.valide();
  else if (d.type === 'verdict') { if (d.v === 'exact') { son.gagne(); for (let i = 0; i < 6; i++) lancer(i % 2 ? '🎯' : d.av, i ? '' : d.nom); } else if (d.v === 'partiel') { son.boing(); lancer('🔥', d.nom); } else son.erreur(); }
  else if (d.type === 'mains') mains();
  else if (d.type === 'chaos') chaos();
  else if (d.type === 'popup') popup();
  else if (d.type === 'emojis') emojis();
  else if (son[d.type]) son[d.type]();
});
const api = a => fetch('/api', { method: 'POST', body: JSON.stringify({ a }) }).catch(() => {});
function allumer() {
  if (ac) return;
  ac = new AudioContext(); sortie = ac.createDynamicsCompressor(); sortie.connect(ac.destination);
  vid.play().catch(() => {}); $('#allumer').hidden = true; son.fanfare(); mains('armee');
}
$('#allumer').onclick = allumer;
addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') e.preventDefault();
  if (k === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); return; }
  if (k === 'a') { const a = $('#admin'); a.hidden = !a.hidden; if (!a.hidden) a.querySelector('img').src = '/admin.svg?' + Date.now(); return; }
  if (!ac) { if (k === ' ' || k === 'enter') allumer(); return; }
  if ([' ', 'enter', 'arrowright', 'pagedown'].includes(k)) api('suivant');
  else if (['arrowleft', 'pageup'].includes(k)) api('precedent');
  else if (k === 'n') api('paquet'); else if (k === 't') api('finirChips');
  else if (k === 'm') mains(); else if (k === 'c') chaos(); else if (k === 'p') popup(); else if (k === 's') muet = !muet;
});
requestAnimationFrame(image);
setTimeout(hasard, 4000);
