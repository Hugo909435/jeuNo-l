// Sumo et Sprint, repris d'El Muerto Arcade (memes reglages).
// Difference : une seule simulation, ici, sur l'ordi. Les telephones n'envoient que leurs appuis.
// Interface commune : tick(dt), entree(i, donnees), image(), fini, classement()
'use strict';
const TAU = Math.PI * 2, COMPTE = 3.2;
const ecart = (a, b) => ((((a - b + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const n0 = x => Math.round(x), n2 = x => Math.round(x * 100) / 100;

// ------------------------------------------------------------------ SUMO
const C = 600, RING_MIN = 230, RING_MAX = 500, WARN = 6, SHRINK = 110, SUMO_R = 44, TURN = 2.7, ACCEL = 1500, VMAX = 540,
  DAMP = 2.4, REBOND = .78, POUSSE = 1.4, FEU_T = 1.1, FEU_POUSSE = 2.4, FEU_V = 1.28, VIES = 3, REAPP = 1.3, INVULN = 1.6;
const MORT_SUBITE = 90, LIMITE = 140; // garde-fou : un combat ne peut pas durer toute la soiree

function sumo(equipe) {
  const rayon = n => Math.round(RING_MIN + (Math.max(2, Math.min(8, n)) - 2) / 6 * (RING_MAX - RING_MIN));
  const r0 = rayon(equipe.length), ring = { r: r0, cible: r0, warn: 0, danger: 0 };
  const elimines = []; let compte = COMPTE, temps = 0, ev = [], fini = false;
  const place = (s, k) => {
    const a = k / equipe.length * TAU - Math.PI / 2, d = Math.min(ring.r, ring.cible) * .55;
    Object.assign(s, { x: C + Math.cos(a) * d, y: C + Math.sin(a) * d, vx: 0, vy: 0, angle: a + Math.PI, vivant: true, invuln: INVULN, charge: 0, feu: false, fonce: false, coup: -1 });
  };
  const L = equipe.map((e, i) => { const s = { i, bot: e.bot, vies: VIES, sens: i % 2 ? 1 : -1, ko: 0, appui: false, vu: 0, reapp: 0, ia: 0 }; place(s, i); return s; });
  const restants = () => L.filter(s => s.vies > 0);

  function conduire(s, fonce, dt) {
    s.fonce = fonce;
    if (fonce) {
      s.vx += Math.cos(s.angle) * ACCEL * dt; s.vy += Math.sin(s.angle) * ACCEL * dt;
      const max = VMAX * (s.feu ? FEU_V : 1), v = Math.hypot(s.vx, s.vy);
      if (v > max) { s.vx *= max / v; s.vy *= max / v; }
      if (v > VMAX * .9) s.charge += dt;
      if (s.charge >= FEU_T && !s.feu) { s.feu = true; ev.push(['feu', n0(s.x), n0(s.y), s.i]); }
    } else { s.angle += s.sens * TURN * dt; s.charge = 0; s.feu = false; }
    const f = Math.exp(-DAMP * dt);
    s.vx *= f; s.vy *= f; s.x += s.vx * dt; s.y += s.vy * dt;
  }
  function robot(s, dt) {
    s.ia -= dt;
    const bord = Math.hypot(s.x - C, s.y - C) > (ring.warn > 0 ? ring.cible : ring.r) * .74, centre = Math.atan2(C - s.y, C - s.x);
    const proie = L.filter(o => o !== s && o.vivant).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
    if (s.ia <= 0) { s.ia = .35 + Math.random() * .8; s.vise = bord || !proie ? centre : Math.atan2(proie.y - s.y, proie.x - s.x); s.sens = ecart(s.vise, s.angle) >= 0 ? 1 : -1; }
    conduire(s, Math.abs(ecart(s.vise, s.angle)) < .35 && (!bord || Math.abs(ecart(centre, s.angle)) < 1.1) && (bord || Math.random() < .85), dt);
  }
  function chocs() {
    const V = L.filter(s => s.vivant);
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) {
      const a = V[i], b = V[j]; let dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
      if (d >= SUMO_R * 2) continue;
      if (d === 0) { dx = 1; dy = 0; d = 1; }
      const nx = dx / d, ny = dy / d, pen = (SUMO_R * 2 - d) / 2, rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      const force = s => (s.feu ? FEU_POUSSE : s.fonce ? POUSSE : 1), imp = rv < 0 ? -(1 + REBOND) * rv / 2 : 0, fa = force(a), fb = force(b);
      a.x += nx * pen; a.y += ny * pen; b.x -= nx * pen; b.y -= ny * pen;
      a.vx += nx * imp * fb; a.vy += ny * imp * fb; b.vx -= nx * imp * fa; b.vy -= ny * imp * fa;
      if (rv < -80) { a.coup = b.i; b.coup = a.i; }
      if (rv < -120) ev.push(['choc', n0((a.x + b.x) / 2), n0((a.y + b.y) / 2), -1]);
    }
  }
  function anneau(dt) {
    if (temps > MORT_SUBITE) { ring.r = Math.max(70, ring.r - 9 * dt); ring.cible = Math.min(ring.cible, ring.r); ring.warn = 0; ring.danger = 0; return; }
    const voulu = rayon(restants().length);
    if (voulu < ring.cible - .5) { ring.cible = voulu; ring.danger = ring.r; ring.warn = WARN; }
    if (ring.warn > 0) ring.warn -= dt;
    else if (ring.r > ring.cible) { ring.r = Math.max(ring.cible, ring.r - SHRINK * dt); if (ring.r <= ring.cible + .5) ring.danger = 0; }
  }
  return {
    get fini() { return fini; },
    entree(i, d) { const s = L[i]; s.appui = !!d.b; s.vu = 0; },
    tick(dt) {
      if (compte > 0) { compte -= dt; return; }
      if (fini) return;
      temps += dt; anneau(dt);
      for (const s of L) {
        if (!s.vivant) { if (s.vies > 0 && (s.reapp -= dt) <= 0) place(s, s.i); continue; }
        s.invuln = Math.max(0, s.invuln - dt);
        if (s.bot) robot(s, dt);
        else { s.vu += dt; if (s.vu > 1.5) s.appui = false; conduire(s, s.appui, dt); } // telephone muet = bouton relache
      }
      chocs();
      for (const s of L) {
        if (!s.vivant || s.invuln > 0 || Math.hypot(s.x - C, s.y - C) <= ring.r) continue;
        s.vivant = false; s.vies--; s.reapp = REAPP; s.feu = false; s.charge = 0; s.fonce = false;
        if (s.coup >= 0) L[s.coup].ko++;
        if (s.vies <= 0) elimines.push(s);
        ev.push([s.vies > 0 ? 'chute' : 'ko', n0(s.x), n0(s.y), s.i]);
      }
      if (restants().length <= 1 || temps > LIMITE) fini = true;
    },
    image() {
      const e = ev; ev = [];
      return { c: n2(compte), ring: [n0(ring.r), n0(ring.cible), n2(Math.max(0, ring.warn)), n0(ring.danger)], ev: e,
        s: L.map(s => [n0(s.x), n0(s.y), n2(s.angle), s.vies, s.vivant ? 1 : 0, s.invuln > 0 ? 1 : 0, s.fonce ? 1 : 0, s.feu ? 1 : 0]) };
    },
    classement() {
      const debout = restants().sort((a, b) => b.vies - a.vies || b.ko - a.ko);
      return [...debout, ...[...elimines].reverse()].map(s => ({ i: s.i, ko: s.ko, detail: `${s.ko} éjection${s.ko > 1 ? 's' : ''}` }));
    },
  };
}

// ------------------------------------------------------------------ SPRINT
const PISTE = 350, TAPE = 3, FREIN = 4, MAX_T = 120, APRES = 30, CADENCE = 18; // 18 tapes/s maximum : pas de triche a dix doigts

function sprint(equipe) {
  const L = equipe.map((e, i) => ({ i, bot: e.bot, pos: 0, v: 0, temps: 0, sid: null, recu: 0, reserve: 4, rythme: 5 + Math.random() * 2.5 }));
  let compte = COMPTE, temps = 0, ev = [], fini = false, premier = 0;
  return {
    get fini() { return fini; },
    entree(i, d) {
      const s = L[i], total = Math.trunc(+d.n) || 0;
      if (s.sid !== d.sid) { s.sid = d.sid; s.recu = 0; }
      const k = total - s.recu; if (k <= 0) return; // le telephone envoie un total : rien n'est perdu ni compte deux fois
      s.recu = total;
      if (compte > 0 || s.temps || fini) return;
      const ok = Math.min(k, Math.floor(s.reserve)); s.reserve -= ok; s.v += TAPE * ok;
    },
    tick(dt) {
      if (compte > 0) { compte -= dt; return; }
      if (fini) return;
      temps += dt;
      for (const s of L) {
        s.reserve = Math.min(4, s.reserve + CADENCE * dt);
        if (s.bot && Math.random() < s.rythme * dt) s.v += TAPE;
        if (s.temps) continue;
        s.v = Math.max(0, s.v - FREIN * s.v * dt); s.pos += s.v * dt;
        if (s.pos >= PISTE) { s.pos = PISTE; s.v = 0; s.temps = temps; premier = premier || temps; ev.push(['arrivee', 0, 0, s.i]); }
      }
      if (L.every(s => s.temps) || temps > MAX_T || (premier && temps > premier + APRES)) fini = true;
    },
    image() { const e = ev; ev = []; return { c: n2(compte), t: n2(temps), ev: e, s: L.map(s => [n2(s.pos), n2(s.v), n2(s.temps)]) }; },
    classement() {
      return [...L].sort((a, b) => (a.temps || 1e9) - (b.temps || 1e9) || b.pos - a.pos)
        .map(s => ({ i: s.i, ko: 0, detail: s.temps ? s.temps.toFixed(2).replace('.', ',') + ' s' : `abandon à ${Math.floor(s.pos)} m` }));
    },
  };
}
module.exports = { sumo, sprint };
