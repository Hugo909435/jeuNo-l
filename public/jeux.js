// Dessin du Sumo et du Sprint, partage par la tele et les telephones (repris d'El Muerto Arcade).
'use strict';
function creerVueJeu(toile, jeu, equipe, moi = -1) {
  const c = toile.getContext('2d'), C = 600, SR = 44, PISTE = 350, TAU = Math.PI * 2;
  let W = 0, H = 0, im = null, avant = performance.now(), pas = [], pts = [];
  const doux = equipe.map(() => null); let rayon = 0;
  const hasard = (a, b) => a + Math.random() * (b - a);
  function taille() {
    const d = toile.dataset.fixe ? 1 : Math.min(devicePixelRatio || 1, 2), w = Math.round(toile.clientWidth * d), h = Math.round(toile.clientHeight * d);
    if (w && (w !== W || h !== H)) { W = toile.width = w; H = toile.height = h; }
  }
  const eclats = (x, y, n, coul, v) => { for (let i = 0; i < n && pts.length < 400; i++) { const a = Math.random() * TAU, s = hasard(v * .3, v); pts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vie: hasard(.25, .7), r: hasard(2, 7), coul: Array.isArray(coul) ? coul[Math.random() * coul.length | 0] : coul }); } };
  const texte = (t, x, y, px, coul = '#fff', bord = true) => {
    c.font = `900 ${px}px "Arial Black", Impact, system-ui, sans-serif`; c.textAlign = 'center';
    if (bord) { c.lineWidth = px * .22; c.lineJoin = 'round'; c.strokeStyle = '#14063f'; c.strokeText(t, x, y); }
    c.fillStyle = coul; c.fillText(t, x, y);
  };

  function dessineSumo(dt) {
    const [r, cible, warn, danger] = im.ring; rayon = rayon ? rayon + (r - rayon) * Math.min(1, 8 * dt) : r;
    const e = Math.min(W, H) / (rayon * 2 + 190);
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#1b0a35'; c.fillRect(0, 0, W, H);
    c.setTransform(e, 0, 0, e, W / 2 - C * e, H / 2 - (C - 18) * e);
    c.fillStyle = '#ff2f9222'; c.beginPath(); c.arc(C, C, rayon + 46, 0, TAU); c.fill();
    c.fillStyle = '#c98a3f'; c.beginPath(); c.arc(C, C, rayon, 0, TAU); c.fill();
    c.strokeStyle = '#00000018'; c.lineWidth = 3; for (let q = rayon - 60; q > 50; q -= 70) { c.beginPath(); c.arc(C, C, q, 0, TAU); c.stroke(); }
    if (warn > 0 && danger > cible + 1) {
      const p = .5 + .5 * Math.sin(performance.now() / 110);
      c.beginPath(); c.arc(C, C, rayon, 0, TAU); c.arc(C, C, cible, 0, TAU, true); c.fillStyle = `rgba(225,20,40,${.35 + .35 * p})`; c.fill('evenodd');
    }
    c.strokeStyle = '#fff4cf'; c.lineWidth = 13; c.beginPath(); c.arc(C, C, rayon, 0, TAU); c.stroke();
    const z = Math.max(1, Math.min(1.7, 11 * (devicePixelRatio || 1) / (22 * e))); // noms lisibles sur petit ecran
    im.s.forEach(([x, y, a, vies, vivant, inv, fonce, feu], i) => {
      if (!vivant) { doux[i] = null; return; }
      const s = doux[i] || (doux[i] = { x, y, a }), k = Math.min(1, 22 * dt), j = equipe[i];
      s.x += (x - s.x) * k; s.y += (y - s.y) * k; s.a += Math.atan2(Math.sin(a - s.a), Math.cos(a - s.a)) * k;
      if (feu) eclats(s.x + hasard(-30, 30), s.y + hasard(-30, 30), 2, ['#ffcf3a', '#ff7a18', '#ff3b18'], 150);
      c.save(); c.translate(s.x, s.y); if (inv) c.globalAlpha = .55 + .25 * Math.sin(performance.now() / 90);
      if (i === moi) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.setLineDash([14, 10]); c.beginPath(); c.arc(0, 0, SR + 16, 0, TAU); c.stroke(); c.setLineDash([]); }
      c.fillStyle = '#0005'; c.beginPath(); c.ellipse(0, SR * .5, SR, SR * .6, 0, 0, TAU); c.fill();
      c.save(); c.rotate(s.a);
      c.fillStyle = feu ? '#ff5a14' : fonce ? '#fff3a6' : '#14063f'; c.beginPath(); c.moveTo(SR + 26, 0); c.lineTo(SR - 2, -20); c.lineTo(SR - 2, 20); c.fill();
      c.fillStyle = j.couleur; c.beginPath(); c.arc(0, 0, SR, 0, TAU); c.fill(); c.lineWidth = 5; c.strokeStyle = feu ? '#ff5a14' : '#14063f'; c.stroke(); c.restore();
      c.font = '50px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(j.av, 0, 4); c.textBaseline = 'alphabetic';
      c.restore();
      texte(j.nom, s.x, s.y - SR - 8 - 22 * z, 22 * z, i === moi ? '#ffe25a' : '#fff');
      c.font = 17 * z + 'px "Segoe UI Emoji", "Apple Color Emoji", sans-serif'; c.fillText('❤️'.repeat(vies), s.x, s.y - SR - 8);
    });
  }

  function dessineSprint(dt) {
    // sur le telephone, la bande du bas est prise par le bouton « TAPE ! »
    const n = equipe.length, px = Math.min(W / 420, H / 420, 2.4), haut = H * .13, bas = toile.dataset.fixe ? H * .93 : H - 84 * W / (toile.clientWidth || W);
    const voie = (bas - haut) / n, g = 46 * px, d = W - 60 * px;
    // classement en direct : arrives d'abord (par temps), puis le plus loin sur la piste
    const rang = [], ordre = im.s.map((x, i) => i).sort((a, b) => (im.s[a][2] || 1e9) - (im.s[b][2] || 1e9) || im.s[b][0] - im.s[a][0]);
    ordre.forEach((i, k) => { rang[i] = k; });
    const parti = !(im.c > 0) && im.s.some(x => x[0] > 0);
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#f0c766'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#2bb5d8'; c.fillRect(0, 0, W, haut * .72); c.fillStyle = '#fff8dd'; c.fillRect(0, haut * .72, W, haut * .08);
    im.s.forEach(([pos, v, temps], i) => {
      const s = doux[i] || (doux[i] = { pos: 0, pas: 0 }), j = equipe[i], y = haut + i * voie;
      s.pos += (pos - s.pos) * Math.min(1, 14 * dt); s.pas += (v ? .6 + v * .9 : 0) * dt * 4;
      c.fillStyle = i === moi ? '#ffe9a8' : i % 2 ? '#e8bb55' : '#f0c766'; c.fillRect(0, y, W, voie);
      c.fillStyle = '#b9862c55'; c.fillRect(0, y + voie - 2 * px, W, 2 * px);
      const q = voie / 8; for (let a = 0; a < 8; a++) for (let b = 0; b < 2; b++) { c.fillStyle = (a + b) % 2 ? '#14063f' : '#fff'; c.fillRect(d + 10 * px + b * q * .8, y + a * q, q * .8, q); }
      const x = g + s.pos / PISTE * (d - g), sol = y + voie * .86, h = voie * .6, b = Math.sin(s.pas), saute = Math.abs(b) * h * .08;
      if (v > 2 && Math.random() < .5) eclats(x - h * .2, sol, 1, '#b9862c', 60 * px);
      c.strokeStyle = j.couleur; c.lineWidth = Math.max(3, h * .09); c.lineCap = 'round'; c.beginPath();
      const hanche = sol - h * .38 - saute, cou = sol - h * .68 - saute;
      c.moveTo(x, hanche); c.lineTo(x + b * h * .24, sol); c.moveTo(x, hanche); c.lineTo(x - b * h * .24, sol); c.moveTo(x, hanche); c.lineTo(x, cou);
      c.moveTo(x, cou + h * .06); c.lineTo(x - b * h * .22, cou + h * .24); c.moveTo(x, cou + h * .06); c.lineTo(x + b * h * .22, cou + h * .24); c.stroke();
      c.font = `${h * .42}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`; c.textAlign = 'center'; c.fillStyle = '#000'; c.fillText(j.av, x, cou);
      if (parti) { // pastille de place, a gauche du depart : or, argent, bronze, puis les autres
        const r = Math.min(voie * .3, 16 * px), bx = 22 * px, by = y + voie / 2, k = rang[i];
        c.fillStyle = ['#ffc928', '#e3e7ef', '#e0904f'][k] || '#14063f'; c.beginPath(); c.arc(bx, by, r, 0, TAU); c.fill();
        c.textBaseline = 'middle'; texte(String(k + 1), bx, by + r * .06, r * 1.15, k < 3 ? '#14063f' : '#fff', false); c.textBaseline = 'alphabetic';
      }
      const t = j.nom + (temps ? `  🏁 ${temps.toFixed(1)} s` : ''), f = Math.min(voie * .26, 15 * px); c.font = `900 ${f}px "Arial Black", Impact, system-ui, sans-serif`;
      const l = c.measureText(t).width / 2; texte(t, Math.max(l + 8 * px, Math.min(W - l - 8 * px, x)), y + f * 1.05, f, i === moi ? '#ffe25a' : '#fff');
    });
    if (!(im.c > 0)) texte(`${im.t.toFixed(1)} s`, W / 2, haut * .62, Math.min(haut * .42, 26 * px), '#fff');
  }

  return {
    equipe,
    recevoir(n) {
      im = n;
      for (const [t, x, y, i] of n.ev) {
        if (t === 'choc') eclats(x, y, 12, '#ffe27a', 320);
        else if (t === 'feu') eclats(x, y, 20, ['#ffcf3a', '#ff3b18'], 380);
        else if (t === 'chute' || t === 'ko') { eclats(x, y, 30, [equipe[i].couleur, '#fff4cf'], 380); pas.push({ t: t === 'ko' ? `${equipe[i].nom} est K.-O.` : `${equipe[i].nom} éjecté !`, vie: 1.3 }); }
        else if (t === 'arrivee') pas.push({ t: `${equipe[i].nom} est arrivé !`, vie: 1.6 });
      }
      if (pas.length > 3) pas = pas.slice(-3);
    },
    dessine(t) {
      const dt = Math.max(0, Math.min(.05, (t - avant) / 1000)); avant = t; taille(); if (!im || !W) return;
      if (jeu === 'sumo') dessineSumo(dt); else dessineSprint(dt);
      pts = pts.filter(p => (p.vie -= dt) > 0);
      for (const p of pts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .93; p.vy *= .93; c.globalAlpha = Math.min(1, p.vie * 2.5); c.fillStyle = p.coul; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); }
      c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0);
      const m = Math.min(W, H);
      if (im.c > 0) texte(String(Math.ceil(im.c - .2) || 'GO !'), W / 2, H / 2 + m * .12, m * .34, '#ffc928');
      pas = pas.filter(p => (p.vie -= dt) > 0);
      pas.forEach((p, i) => { c.globalAlpha = Math.min(1, p.vie * 2); let f = m * .055; texte(p.t, W / 2, H * (toile.dataset.fixe ? .95 : .82) - (pas.length - 1 - i) * f * 1.4, Math.min(f, W / p.t.length * 1.25), '#ffc928'); });
      c.globalAlpha = 1;
    },
  };
}
