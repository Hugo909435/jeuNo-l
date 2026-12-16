// Qui veut gagner des mamelons d'or : serveur local, sans dependance a installer.
const dgram = require('dgram'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const qrcode = require('./lib/qrcode.js');
const MINI = require('./minijeux.js');
const CARNETS = require('./carnets.js');

const PORT = +process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const SAUVE = process.env.SAUVE || path.join(__dirname, 'partie.json');
const brut = fs.readFileSync(process.env.CONTENU || path.join(__dirname, 'contenu.json'), 'utf8').replace(/^\uFEFF/, '');
const C = JSON.parse(brut);
const EMPREINTE = crypto.createHash('sha1').update(brut).digest('hex');
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

// ---------- deroule ----------
C.joueurs = C.joueurs || [];
const questions = m => (m.type === 'presentation' ? C.joueurs
  : m.type === 'chips' ? S.paquets.map((x, i) => ({ q: `Paquet n°${i + 1} : ${m.phrases[i % m.phrases.length]}`, reponse: x.reponse }))
  : MINI[m.type] || m.type === 'esquisse' ? Array.from({ length: (S.nb || {})[C.manches.indexOf(m)] || 1 }, () => ({ q: m.titre }))
  : m.questions);
let ETAPES = [];
function construire() {
ETAPES = [{ p: 'lobby' }];
C.manches.forEach((m, mi) => {
  ETAPES.push({ p: 'intro', m: mi });
  questions(m).forEach((_, qi) => {
    if (m.type === 'presentation') ETAPES.push({ p: 'fiche', m: mi, q: qi });
    else if (m.type === 'undercover') ETAPES.push({ p: 'mots', m: mi, q: qi }); // le vote se fait sur place, pas sur l'appli
    else ETAPES.push({ p: MINI[m.type] ? 'mini' : m.type === 'esquisse' ? 'esquisse' : m.type === 'chips' ? 'gout' : m.type === 'lele' ? 'lele' : 'question', m: mi, q: qi });
  });
  if (m.type !== 'presentation') ETAPES.push({ p: 'scores', m: mi });
});
ETAPES.push({ p: 'final' });
}

const neuf = () => ({ empreinte: EMPREINTE, pin: String(crypto.randomInt(1000, 10000)), i: 0, nb: {}, paquets: [{ reponse: '' }], joueurs: [], tours: {}, roles: {} });
let S = neuf();
try {
  const v = JSON.parse(fs.readFileSync(SAUVE, 'utf8'));
  if (v.empreinte === EMPREINTE) S = v;
  else { S.pin = v.pin; S.joueurs = v.joueurs.map(j => ({ ...j, score: 0 })); }
} catch {}
if (S.joueurs.some(j => !j.vrai)) S = { ...neuf(), pin: S.pin }; // ancienne partie, d'avant les surnoms
construire();
const sauver = () => fs.writeFileSync(SAUVE, JSON.stringify(S));

const etape = () => ETAPES[S.i];
const aReponses = e => ['question', 'vote', 'gout', 'lele'].includes(e.p);
const SANS_MOT = 'PAS DE MOT'; // undercover : avec "sansMot": true, une personne de plus n'a aucun mot (elle seule le sait)
const ESSAIS = 6;
// ou est le lele : un clic rate bloque quelques secondes (sinon on tapote partout) ; les points vont a l'ordre d'arrivee
const PAUSE_LELE = 4000, RANGS_LELE = [1, .8, .65, .5, .4, .3, .25, .2];
const cibleLele = q => ({ x: +q.x || 0, y: +q.y || 0, r: +q.r || 80 });
const trouvesLele = t => Object.entries(t.rep).sort((a, b) => a[1].t - b[1].t);
const finiGout = l => l.some(x => x.v === 'exact') || (l.length >= ESSAIS && l.every(x => x.v));
// cle stable : ajouter un paquet decale les etapes suivantes sans melanger les resultats
const cleE = (e = etape()) => [e.p, e.m, e.q].join('-');
const tour = () => S.tours[cleE()];
const joueur = id => S.joueurs.find(j => j.id === id);
const optJoueur = j => ({ label: j.nom, av: j.av, pid: j.id });

let minuteur = null;
function armer() {
  clearTimeout(minuteur);
  const t = tour();
  if (etape().p === 'esquisse') { // une seconde de grace : le dernier brouillon est encore en route
    if (t && t.etat === 'ouvert') minuteur = setTimeout(() => { if (tour() === t && t.etat === 'ouvert') { finirTour(); diffuser(); } }, Math.max(0, t.fin - Date.now()) + 1000);
    return;
  }
  if (t && t.etat === 'ouvert' && t.fin) minuteur = setTimeout(() => { if (tour() === t && t.etat === 'ouvert') { t.etat = 'verrou'; diffuser(); } }, Math.max(0, t.fin - Date.now()));
}

// ---------- mini-jeux en direct (sumo, sprint) ----------
let sim = null;
const COULEURS = ['#ff5a4f', '#4f8dff', '#25c96a', '#b45cff', '#ff8a1f', '#14c4c0', '#ff5fb0', '#9aa31a'];
// sprint et sumo : points par place, plus KO_PTS par ejection au sumo (KO_MAX au plus)
const PLACES = [250, 170, 120, 80, 50, 30, 15, 5], KO_PTS = 20, KO_MAX = 5;
function arreterSim() { if (sim) { clearInterval(sim.horloge); sim = null; } }
function lancerMini() {
  const e = etape(), t = tour(), type = C.manches[e.m].type;
  arreterSim();
  const eq = S.joueurs.filter(j => connecte(j.id)).map(j => ({ id: j.id, nom: j.nom, av: j.av }));
  if (eq.length < 2) for (const [nom, av] of [['Tonkatsu', '🐷'], ['Big Bao', '🥟'], ['Dumpling', '🍤']]) eq.push({ id: 'bot-' + nom, nom, av, bot: true }); // pour s'entrainer seul
  eq.forEach((x, i) => { x.couleur = COULEURS[i % COULEURS.length]; });
  Object.assign(t, { etat: 'ouvert', equipe: eq, partie: crypto.randomUUID(), gains: {}, resultats: null });
  const s = sim = { jeu: MINI[type](eq), t, n: 0, avant: performance.now(), fin: 0 };
  s.horloge = setInterval(() => {
    const m = performance.now(), dt = Math.min(.1, (m - s.avant) / 1000); s.avant = m;
    s.jeu.tick(dt / 2); s.jeu.tick(dt / 2);
    if (++s.n % 2 === 0) {
      const l = `event: jeu\ndata: ${JSON.stringify(s.jeu.image())}\n\n`;
      for (const c of clients) if (c.role !== 'regie' && c.res.writableLength < 20000) c.res.write(l); // telephone a la traine : on saute des images
    }
    if (s.jeu.fini && (s.fin += dt) > 1.6) finirMini();
  }, 20);
}
function finirMini() {
  if (!sim) return;
  const { jeu, t } = sim; arreterSim();
  t.resultats = jeu.classement().map((r, rang) => {
    const q = t.equipe[r.i], n = (PLACES[rang] || 0) + Math.min(r.ko, KO_MAX) * KO_PTS, j = !q.bot && joueur(q.id);
    if (j) { j.score += n; t.gains[q.id] = n; }
    return { id: q.id, nom: q.nom, av: q.av, detail: r.detail, points: n };
  });
  t.etat = 'revele'; diffuser();
}

// ---------- esquisse ----------
function ouvrirTour() {
  const t = tour(), m = C.manches[etape().m];
  t.debut = Date.now(); t.fin = t.debut + (CARNETS.dessine(t) ? m.dureeDessin || 70 : m.dureeMot || 35) * 1000;
  armer();
}
const CRAYONS = [1, 5, 4, 2, 6, 7, 0, 8]; // rouge, bleu, vert, orange, violet, rose, noir, marron (voir ENCRES dans public/esquisse.js)
function lancerEsquisse() {
  const melange = l => { for (let i = l.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const eq = melange(S.joueurs.filter(j => connecte(j.id)).map(j => ({ id: j.id, nom: j.nom, av: j.av, encre: CRAYONS[Math.max(0, C.joueurs.findIndex(x => x.nom === j.vrai)) % CRAYONS.length] })));
  if (eq.length < 2) return;
  const tous = C.manches[etape().m].mots;
  let libres = tous.filter(x => !(S.motsVus || []).includes(x)); // pas deux fois le meme mot dans la soiree
  if (libres.length < eq.length) { S.motsVus = []; libres = [...tous]; }
  const mots = melange(libres).slice(0, eq.length);
  S.motsVus = [...(S.motsVus || []), ...mots];
  Object.assign(tour(), CARNETS.creer(eq, mots), { etat: 'ouvert', partie: crypto.randomUUID() });
  ouvrirTour();
}
function finirTour() {
  const t = tour();
  if (CARNETS.avancer(t)) ouvrirTour(); else { clearTimeout(minuteur); t.etat = 'feuillette'; CARNETS.feuilleter(t, 1); }
}
function suiteEsquisse(t) {
  if (t.etat === 'attente') lancerEsquisse();
  else if (t.etat === 'ouvert') finirTour();
  else if (!CARNETS.feuilleter(t, 1)) {
    t.resultats = CARNETS.resultats(t, C.manches[etape().m].gain || 50);
    for (const r of t.resultats) { const j = joueur(r.id); if (j && r.points) { j.score += r.points; t.gains[r.id] = r.points; } }
    t.etat = 'revele';
  }
}

function entrer() {
  const e = etape();
  arreterSim();
  if (e.p === 'mini') {
    if (!tour()) S.tours[cleE()] = { etat: 'attente', opts: [], rep: {}, gains: {} };
    else if (tour().etat === 'ouvert') tour().etat = 'attente'; // partie interrompue : on la relancera
  }
  if (e.p === 'esquisse') {
    if (!tour()) S.tours[cleE()] = { etat: 'attente', opts: [], rep: {}, gains: {} };
    else if (tour().etat === 'ouvert') { ouvrirTour(); return; } // retour en cours de partie : le tour repart avec tout son temps
  }
  if (e.p === 'mots' && !S.roles[cleE()] && S.joueurs.length) {
    const ids = S.joueurs.map(j => j.id);
    const traitre = ids[crypto.randomInt(ids.length)], reste = ids.filter(x => x !== traitre);
    const vide = questions(C.manches[e.m])[e.q].sansMot && reste.length > 1 ? reste[crypto.randomInt(reste.length)] : null;
    S.roles[cleE()] = { ids, traitre, vide, prets: {} };
  }
  if (e.p === 'mots' && S.roles[cleE()] && !S.roles[cleE()].prets) S.roles[cleE()].prets = {}; // partie sauvegardee avant la roue
  if (e.p === 'lele' && !tour()) { const d = Date.now(); S.tours[cleE()] = { etat: 'ouvert', lele: true, opts: [], rep: {}, essais: {}, depart: d, debut: d, fin: 0, gains: {} }; }
  if (e.p === 'gout' && !tour()) S.tours[cleE()] = { etat: 'ouvert', libre: true, opts: [], props: {}, rep: {}, gains: {}, n: 0 };
  // question deja passee sans aucune reponse (on a clique trop vite, ou on revient en arriere) : on la rejoue avec un chrono neuf.
  // Sans reponse, elle n'a donne aucun point : rien a annuler.
  if (e.p === 'question' && tour() && !Object.keys(tour().rep).length && (tour().etat !== 'ouvert' || (tour().fin && tour().fin < Date.now()))) delete S.tours[cleE()];
  if (aReponses(e) && !tour()) {
    const m = C.manches[e.m], q = questions(m)[e.q];
    let opts, bonne, bonnes, exclu = null;
    if (e.p === 'vote') {
      const r = S.roles[cleE({ ...e, p: 'mots' })] || { ids: [], traitre: null };
      const js = r.ids.map(joueur).filter(Boolean);
      opts = js.map(optJoueur); bonne = js.findIndex(j => j.id === r.traitre);
      bonnes = [r.traitre, r.vide].map(x => js.findIndex(j => j.id === x)).filter(i => i >= 0);
    } else if (m.type === 'playlist' && !q.choix) {
      opts = S.joueurs.map(optJoueur);
      bonne = S.joueurs.findIndex(j => [j.nom, j.vrai].some(n => norm(n) === norm(q.proprio)));
      if (bonne < 0) { opts.push({ label: q.proprio, av: '❓' }); bonne = opts.length - 1; }
      else exclu = S.joueurs[bonne].id;
    } else { opts = q.choix.map(x => (typeof x === 'string' ? { label: x } : { label: x.label, sous: x.sous })); bonne = q.bonne - 1; }
    const debut = Date.now();
    S.tours[cleE()] = { etat: 'ouvert', opts, bonne, bonnes, exclu, rep: {}, debut, fin: debut + (m.duree || 30) * 1000, gains: {} };
    if (m.type === 'playlist' && q.choix) Object.assign(tour(), { etat: 'annonce', montre: 0, fin: 0 }); // les candidats arrivent un par un
  }
  armer();
}

function compter() {
  const e = etape(), t = tour(), gain = C.manches[e.m].gain || 100;
  const donner = (id, n) => { const j = joueur(id); if (j && n) { j.score += n; t.gains[id] = (t.gains[id] || 0) + n; } };
  const votes = Object.entries(t.rep);
  if (e.p === 'lele') {
    trouvesLele(t).forEach(([id], k) => donner(id, Math.round(gain * (RANGS_LELE[k] || RANGS_LELE[RANGS_LELE.length - 1]))));
  } else if (e.p === 'gout') {
    for (const [id, l] of Object.entries(t.props)) donner(id, l.some(x => x.v === 'exact') ? gain : l.some(x => x.v === 'partiel') ? Math.round(gain / 2) : 0);
  } else if (e.p === 'vote') {
    const nb = t.opts.map((_, i) => votes.filter(([, r]) => r.c === i).length), max = Math.max(0, ...nb);
    const elu = max > 0 && nb.filter(n => n === max).length === 1 ? nb.indexOf(max) : -1; // egalite en tete : personne n'est demasque
    t.demasque = t.bonnes.includes(elu); t.elu = elu;
    for (const b of t.bonnes) {
      if (b === elu) votes.forEach(([id, r]) => { if (r.c === b) donner(id, gain); });
      else donner(t.opts[b].pid, gain * 2);
    }
  } else if (C.manches[e.m].vitesse) {
    // manche eclair : les points fondent tres vite, et le premier juste touche un bonus
    // (gain 25, 10 s : 1 s = 41, 2 s = 32, 3 s = 25, 5 s = 13, au-dela 10 ; +13 au premier)
    // une erreur coute 2 x gain : repondre au hasard le plus vite possible ne rapporte rien en moyenne
    const justes = votes.filter(([, r]) => r.c === t.bonne).sort((a, b) => a[1].t - b[1].t);
    justes.forEach(([id, r], k) => {
      const reste = Math.max(0, 1 - (r.t - t.debut) / (t.fin - t.debut));
      donner(id, Math.max(10, Math.round(gain * 2 * reste * reste)) + (k === 0 ? Math.round(gain / 2) : 0));
    });
    votes.forEach(([id, r]) => { if (r.c !== t.bonne) donner(id, -gain * 2); }); // repondre trop vite a un prix
  } else {
    votes.forEach(([id, r]) => {
      if (r.c === t.bonne) donner(id, gain + Math.round(gain / 2 * Math.max(0, 1 - (r.t - t.debut) / (t.fin - t.debut))));
      else if (t.exclu) donner(t.exclu, 50);
    });
  }
}

// undercover : quand tout le monde est pret, la roue de la tele designe qui parle en premier.
// Jamais la personne sans mot (elle doit d'abord entendre les autres). L'undercover peut tomber : sinon, le premier serait innocente d'office.
function tirerPremier(r) {
  const la = r.ids.filter(x => joueur(x) && x !== r.vide), ici = la.filter(connecte), l = ici.length ? ici : la;
  if (!l.length) return;
  r.premier = l[crypto.randomInt(l.length)]; r.tirage = Date.now();
}
const dernierPaquet = () => ['gout', 'mini', 'esquisse'].includes(etape().p) && etape().q === questions(C.manches[etape().m]).length - 1;
function suivant() {
  const t = tour();
  if (etape().p === 'gout' && t.etat === 'verrou' && !S.paquets[etape().q].reponse) return; // il faut d'abord ecrire la reponse
  if (etape().p === 'mini' && t.etat !== 'revele') { if (t.etat === 'attente') lancerMini(); return; }
  if (etape().p === 'esquisse' && t.vitrine) { t.vitrine = null; return; } // on retire d'abord la page qu'un joueur montre
  if (etape().p === 'esquisse' && t.etat !== 'revele') return suiteEsquisse(t);
  if (etape().p === 'mots') { const r = S.roles[cleE()]; if (r && !r.premier && r.prets) { tirerPremier(r); if (r.premier) return; } }
  if (t && t.etat === 'annonce') {
    if (++t.montre >= t.opts.length) { t.etat = 'ouvert'; t.debut = Date.now(); t.fin = t.debut + (C.manches[etape().m].duree || 30) * 1000; armer(); }
    return;
  }
  // dernier paquet revele : SUITE passe au jeu suivant (rejouer = touche N ou bouton de la regie)
  if (aReponses(etape()) && t && t.etat === 'ouvert') t.etat = 'verrou';
  else if (aReponses(etape()) && t && t.etat === 'verrou') { compter(); t.etat = 'revele'; }
  else if (S.i < ETAPES.length - 1) { S.i++; entrer(); }
}
function precedent() {
  const t = tour();
  if (etape().p === 'esquisse' && t && t.vitrine) { t.vitrine = null; return; }
  if (etape().p === 'esquisse' && t && t.etat === 'feuillette' && CARNETS.feuilleter(t, -1)) return; // on tourne la page dans l'autre sens
  if (S.i > 0) { S.i--; entrer(); }
}

// ---------- vues ----------
const clients = new Set();
const connecte = id => [...clients].some(c => c.id === id);
// un bandeau par tiers de la partie : l'accueil compte dans le premier, le podium dans le dernier
const tiers = e => (e.p === 'final' ? C.bandeaux.length - 1 : Math.floor((e.m || 0) * C.bandeaux.length / C.manches.length));
function vue(c) {
  const e = etape(), t = tour(), m = e.m != null ? C.manches[e.m] : null, q = m && e.q != null ? questions(m)[e.q] : null;
  const v = {
    etape: S.i, total: ETAPES.length, p: e.p, maintenant: Date.now(),
    joueurs: S.joueurs.map(j => ({ id: j.id, nom: j.nom, av: j.av, score: j.score, la: connecte(j.id), repondu: !!(t && t.rep[j.id]) })),
  };
  if (m) v.manche = { n: C.manches.slice(0, e.m + 1).filter(x => x.type !== 'presentation').length, sur: C.manches.length, type: m.type, titre: m.titre, intro: m.intro };
  if (q) v.q = { n: e.q + 1, sur: questions(m).length, texte: e.p === 'vote' ? "Qui est l'undercover ?" : m.type === 'playlist' ? q.nom : q.q, titres: q.titres, image: q.image };
  if (e.p === 'fiche') v.fiche = q;
  if (t) {
    const fini = t.etat === 'revele';
    v.t = { etat: t.etat, fin: t.fin, duree: t.fin - t.debut, opts: t.etat === 'annonce' ? t.opts.slice(0, t.montre) : t.opts, montre: t.montre, nbOpts: t.opts.length };
    if (fini) {
      v.t.bonne = t.bonne; v.t.bonnes = t.bonnes; v.t.gains = t.gains; v.t.demasque = t.demasque;
      v.t.votes = Object.entries(t.rep).map(([id, r]) => ({ id, c: r.c }));
      v.t.fun = e.p !== 'vote' ? q.fun || '' : t.bonnes.length > 1
        ? `${t.demasque ? t.opts[t.elu].label + ' est tombé. ' : ''}${t.opts[t.bonnes[0]].label} avait « ${q.undercover} », ${t.opts[t.bonnes[1]].label} n'avait AUCUN mot, les autres « ${q.civils} »`
        : `${t.bonne < 0 && t.bonnes.length ? 'Aucun mot' : `« ${q.undercover} »`} au milieu des « ${q.civils} »`;
    }
    if (e.p === 'mini') {
      Object.assign(v.t, { jeu: m.type, regles: m.regles, equipe: t.equipe, partie: t.partie, resultats: t.resultats });
      if (c.role === 'regie') v.choixPaquet = fini && dernierPaquet();
    }
    if (e.p === 'esquisse') {
      Object.assign(v.t, { regles: m.regles, partie: t.partie, resultats: t.resultats, k: t.k, nb: t.nb, dessine: t.etat === 'ouvert' && CARNETS.dessine(t) });
      if (c.role === 'joueur' && t.etat === 'ouvert') v.tache = CARNETS.tache(t, c.id);
      if (c.role === 'joueur' && t.carnets && t.etat !== 'ouvert') { // partie finie : chacun recoit son carnet en entier, pour montrer qui a massacre son mot
        const i = t.equipe.findIndex(x => x.id === c.id), l = t.carnets[i];
        if (l) v.monCarnet = { mot: l.mot, pages: l.pages.map(p => ({ nom: t.equipe[p.par].nom, av: t.equipe[p.par].av, pour: p.pour, txt: p.txt, ok: p.ok, d: p.d })) };
      }
      if (c.role === 'regie') v.choixPaquet = fini && dernierPaquet();
      if (t.etat === 'feuillette') {
        const l = t.carnets[t.carnet], qui = i => t.equipe[i];
        v.t.feuille = { n: t.carnet + 1, sur: t.carnets.length, page: t.page, nb: t.nb, de: qui(t.carnet).nom };
        // les dessins ne partent que vers la tele, et seulement les pages deja tournees
        if (c.role !== 'joueur') Object.assign(v.t.feuille, { mot: l.mot, pages: l.pages.slice(0, t.page).map(p => ({ nom: qui(p.par).nom, av: qui(p.par).av, pour: p.pour, txt: p.txt, ok: p.ok, dessin: !!p.d, d: c.role === 'tv' ? p.d : undefined })) });
      }
      if (t.vitrine) {
        const i = t.equipe.findIndex(x => x.id === t.vitrine.id), l = t.carnets[i], p = l.pages[t.vitrine.p], qui = n => t.equipe[n];
        v.t.vitrine = { id: t.vitrine.id, p: t.vitrine.p, nom: qui(i).nom };
        if (c.role === 'tv') Object.assign(v.t.vitrine, { av: qui(i).av, mot: l.mot, nb: l.pages.length, page: { nom: qui(p.par).nom, av: qui(p.par).av, pour: p.pour, txt: p.txt, ok: p.ok, dessin: !!p.d, d: p.d || (l.pages[t.vitrine.p - 1] || {}).d || [] } });
      }
      v.t.cle = [t.k, t.carnet, t.page, t.vitrine ? t.vitrine.id + ':' + t.vitrine.p : '', t.etat === 'feuillette' && t.carnets[t.carnet].pages.map(p => +!!p.ok).join('')].join('|');
    }
    if (t.lele) {
      const L = v.t.lele = { image: q.image, trouves: trouvesLele(t).map(([id, r]) => ({ id, s: Math.round((r.t - (t.depart || t.debut)) / 1000) })) };
      if (fini || c.role === 'regie') L.cible = cibleLele(q); // jamais vers les telephones avant la fin
      if (fini && c.role === 'tv') L.essais = Object.entries(t.essais).map(([id, l]) => ({ id, l: l.map(p => [p[0], p[1]]) }));
      if (c.role === 'joueur') { const l = t.essais[c.id] || []; v.lele = { trouve: !!t.rep[c.id], rang: L.trouves.findIndex(x => x.id === c.id) + 1, rates: l.length }; }
      if (c.role === 'regie') v.secret = `Le Lélé est à x=${L.cible.x}, y=${L.cible.y} (rayon ${L.cible.r} px) · trouvé par ${L.trouves.length}`;
    }
    if (t.libre) {
      // pendant la degustation, les mots ne partent que vers leur auteur et la regie
      Object.assign(v.t, { libre: true, max: ESSAIS, gain: m.gain || 100, bilan: {} });
      for (const [id, l] of Object.entries(t.props)) v.t.bilan[id] = l.map(x => (fini ? { txt: x.txt, v: x.v } : { v: x.v }));
      if (fini) v.t.reponse = q.reponse;
      if (c.role === 'joueur') { v.props = (t.props[c.id] || []).map(x => ({ txt: x.txt, v: x.v })); v.fini = finiGout(t.props[c.id] || []); }
      if (c.role === 'regie') { v.reponse = q.reponse; v.choixPaquet = fini && dernierPaquet(); }
      if (c.role === 'regie') v.aJuger = Object.entries(t.props).flatMap(([id, l]) => l.map((x, n) => ({ id, n, txt: x.txt, v: x.v, ordre: x.ordre }))).sort((a, b) => a.ordre - b.ordre);
    }
    if (c.role === 'joueur') { v.moi = t.rep[c.id] ? t.rep[c.id].c : null; v.exclu = t.exclu === c.id; }
    if (c.role === 'regie' && t.exclu) v.t.exclu = t.exclu; // la proprio de la playlist ne vote pas
    if (c.role === 'regie' && !t.libre && !['mini', 'esquisse', 'lele'].includes(e.p)) v.secret = 'Bonne réponse : ' + ((t.bonnes || [t.bonne]).map(i => t.opts[i] && t.opts[i].label).filter(Boolean).join(' ou ') || '?');
  }
  if (e.p === 'mots') {
    const r = S.roles[cleE()];
    if (r && r.prets) {
      const qui = r.ids.map(joueur).filter(Boolean), p = joueur(r.premier);
      v.mots = { prets: qui.filter(j => r.prets[j.id]).length, nb: qui.length, premier: p ? { id: p.id, nom: p.nom, av: p.av } : null, tirage: r.tirage };
      if (c.role === 'tv') v.mots.roue = qui.map(j => ({ id: j.id, nom: j.nom, av: j.av, pret: !!r.prets[j.id] }));
      if (c.role === 'joueur') v.pret = !!r.prets[c.id];
    }
    if (c.role === 'joueur' && r && r.ids.includes(c.id)) v.mot = r.traitre === c.id ? q.undercover : r.vide === c.id ? SANS_MOT : q.civils;
    if (c.role === 'regie' && r) v.secret = `Undercover : ${(joueur(r.traitre) || {}).nom} (« ${q.undercover} » contre « ${q.civils} »)` + (r.vide ? ` · Sans mot : ${(joueur(r.vide) || {}).nom}` : '');
  }
  if (c.role === 'tv') { v.url = URL_JEU; v.qr = QR; v.titre = C.titre; v.edition = C.edition; v.tiers = tiers(e); v.bandeau = C.bandeaux[v.tiers]; v.popups = C.popups; }
  return v;
}
const envoyer = (c, type, d) => c.res.write(`event: ${type}\ndata: ${JSON.stringify(d)}\n\n`);
function diffuser() { sauver(); for (const c of clients) envoyer(c, 'etat', vue(c)); }
const effet = d => { for (const c of clients) if (c.role === 'tv') envoyer(c, 'fx', d); };

// ---------- reseau ----------
// L'adresse reellement utilisee par Windows pour sortir (une carte debranchee garde parfois une vieille adresse).
// connect() en UDP n'envoie rien : il demande seulement la route.
const adresseActive = () => new Promise(ok => {
  const s = dgram.createSocket('udp4'), fin = a => { try { s.close(); } catch {} ok(a); };
  s.on('error', () => fin(null));
  s.connect(53, '8.8.8.8', () => { const a = s.address().address; fin(a && a !== '0.0.0.0' ? a : null); });
});
function adresseSecours() {
  const l = [];
  for (const [nom, a] of Object.entries(os.networkInterfaces()))
    for (const x of a) if (x.family === 'IPv4' && !x.internal && !x.address.startsWith('169.254.'))
      l.push({ ip: x.address, s: (/wi-?fi|wlan/i.test(nom) ? 0 : 1) + (/vethernet|virtual|vmware|wsl|docker|vpn/i.test(nom) ? 5 : 0) });
  l.sort((a, b) => a.s - b.s);
  return l.length ? l[0].ip : 'localhost';
}
let URL_JEU = '', QR = '';
const faireQR = url => { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 8, margin: 16, scalable: true }); };

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webm': 'video/webm', '.mp4': 'video/mp4', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.mp3': 'audio/mpeg' };
const PAGES = { '/': '/tel.html', '/tv': '/tv.html', '/regie': '/regie.html' };
const local = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const json = (res, code, d) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(d)); };
const dernierLancer = new Map();
const OBJETS = ['🧀', '🥔', '🐓', '🧦', '🎅', '🦐'];

function action(d, req) {
  if (d.a === 'rejoindre') {
    const c = C.joueurs.find(x => x.nom === d.nom);
    if (!c) return [400, { err: 'Choisis un surnom dans la liste.' }];
    let j = S.joueurs.find(x => x.vrai === c.nom);
    if (j && connecte(j.id)) return [409, { err: "Ce surnom est déjà pris. Si c'est toi sur un autre téléphone, il se libère tout seul en moins de 30 secondes." }];
    if (!j) { j = { id: crypto.randomUUID(), score: 0 }; S.joueurs.push(j); }
    Object.assign(j, { vrai: c.nom, nom: c.alias, av: c.av }); diffuser();
    effet({ type: 'arrivee', nom: j.nom, av: j.av });
    return [200, { id: j.id }];
  }
  if (d.a === 'repondre') {
    const t = tour(), j = joueur(d.id), o = t && t.opts[d.c];
    if (!j || !aReponses(etape()) || !o || t.etat !== 'ouvert' || t.rep[j.id] || t.exclu === j.id || (etape().p === 'vote' && o.pid === j.id)) return [409, { err: 'Trop tard ou interdit.' }];
    t.rep[j.id] = { c: d.c, t: Date.now() };
    if (S.joueurs.filter(x => connecte(x.id) && x.id !== t.exclu).every(x => t.rep[x.id])) t.etat = 'verrou';
    effet({ type: 'reponse' }); diffuser();
    return [200, {}];
  }
  if (d.a === 'trouver') { // ou est le lele : x, y en pixels de l'image d'origine
    const t = tour(), j = joueur(d.id), e = etape(), x = +d.x, y = +d.y, n = Date.now();
    if (!j || e.p !== 'lele' || !t || t.etat !== 'ouvert' || t.rep[j.id]) return [409, { err: 'Trop tard.' }];
    if (!Number.isFinite(x) || !Number.isFinite(y)) return [400, { err: 'Touche un endroit de l\'image.' }];
    const l = t.essais[j.id] = t.essais[j.id] || [], dernier = l[l.length - 1];
    if (dernier && n - dernier[2] < PAUSE_LELE) return [429, { err: 'Doucement. Attends un peu.' }];
    const c = cibleLele(questions(C.manches[e.m])[e.q]);
    if (Math.hypot(x - c.x, y - c.y) > c.r) { l.push([Math.round(x), Math.round(y), n]); diffuser(); return [200, { trouve: false, pause: PAUSE_LELE }]; }
    t.rep[j.id] = { t: n, x: Math.round(x), y: Math.round(y) };
    const rang = Object.keys(t.rep).length, chrono = C.manches[e.m].chrono || 30;
    if (rang === 1) { t.debut = n; t.fin = n + chrono * 1000; armer(); } // le premier qui le trouve lance le compte a rebours pour les autres
    effet({ type: 'trouve', av: j.av, nom: j.nom, rang, chrono });
    if (S.joueurs.filter(x => connecte(x.id)).every(x => t.rep[x.id])) t.etat = 'verrou';
    diffuser();
    return [200, { trouve: true }];
  }
  if (d.a === 'pret') {
    const r = etape().p === 'mots' && S.roles[cleE()], j = joueur(d.id);
    if (!j || !r || !r.prets || !r.ids.includes(j.id) || r.premier) return [409, { err: 'Trop tard.' }];
    r.prets[j.id] = true;
    // on n'attend pas un telephone eteint : seuls les joueurs encore connectes comptent
    if (r.ids.filter(x => joueur(x) && connecte(x)).every(x => r.prets[x])) tirerPremier(r);
    effet({ type: 'reponse' }); diffuser();
    return [200, {}];
  }
  if (d.a === 'jouer') { // appuis en direct : aucune diffusion ici, la partie envoie ses propres images
    const i = sim && sim.t.partie === d.partie ? sim.t.equipe.findIndex(x => x.id === d.id) : -1;
    if (i < 0) return [409, {}];
    sim.jeu.entree(i, d);
    return [200, {}];
  }
  if (d.a === 'montrer') { // esquisse finie : un joueur met une page de SON carnet sur la tele (p = null pour la retirer)
    const t = tour(), j = joueur(d.id), i = t && t.carnets ? t.equipe.findIndex(x => x.id === d.id) : -1;
    if (!j || etape().p !== 'esquisse' || i < 0 || !['feuillette', 'revele'].includes(t.etat)) return [409, { err: 'Pas maintenant.' }];
    if (d.p == null) { if (t.vitrine && t.vitrine.id === j.id) t.vitrine = null; }
    else if (!t.carnets[i].pages[d.p]) return [409, { err: 'Page introuvable.' }];
    else t.vitrine = { id: j.id, p: d.p | 0 };
    diffuser();
    return [200, {}];
  }
  if (d.a === 'carnet') {
    const t = tour(), j = joueur(d.id);
    if (!j || etape().p !== 'esquisse' || t.etat !== 'ouvert' || t.partie !== d.partie) return [409, { err: "C'est trop tard." }];
    const err = CARNETS.recevoir(t, j.id, d);
    if (err) return [409, { err }];
    if (!d.fini) return [200, {}]; // simple brouillon : personne d'autre n'a besoin de le savoir
    effet({ type: 'reponse' });
    if (t.equipe.filter(x => joueur(x.id)).every(x => t.rep[x.id])) finirTour();
    diffuser();
    return [200, {}];
  }
  if (d.a === 'proposer') {
    const t = tour(), j = joueur(d.id), txt = String(d.txt || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!j || !t || !t.libre || t.etat !== 'ouvert') return [409, { err: "C'est fermé." }];
    if (!txt) return [400, { err: 'Écris quelque chose.' }];
    const l = t.props[j.id] = t.props[j.id] || [];
    if (l.length >= ESSAIS || l.some(x => !x.v || x.v === 'exact')) return [409, { err: 'Attends le verdict.' }];
    l.push({ txt, v: null, ordre: t.n++ });
    effet({ type: 'reponse' }); diffuser();
    return [200, {}];
  }
  if (d.a === 'present') { // signe de vie du telephone (voir le menage plus bas)
    if (!joueur(d.id)) return [404, {}];
    for (const c of clients) if (c.id === d.id && c.sid === d.sid) c.vu = Date.now();
    return [200, {}];
  }
  if (d.a === 'lancer') {
    const j = joueur(d.id), n = Date.now();
    if (!j || !OBJETS.includes(d.o) || n - (dernierLancer.get(j.id) || 0) < 400) return [429, {}];
    dernierLancer.set(j.id, n); effet({ type: 'lancer', o: d.o, nom: j.nom });
    return [200, {}];
  }
  // a partir d'ici : reserve au presentateur
  if (!local(req) && d.pin !== S.pin) return [403, { err: 'Réservé au présentateur.' }];
  if (d.a === 'suivant') suivant();
  else if (d.a === 'precedent') precedent();
  else if (d.a === 'effet') { effet({ type: String(d.t) }); return [200, {}]; }
  else if (d.a === 'points') { const j = joueur(d.id); if (j) j.score += Math.trunc(+d.n) || 0; }
  else if (d.a === 'reponse') {
    if (etape().p !== 'gout') return [409, { err: 'Pas maintenant.' }];
    S.paquets[etape().q].reponse = String(d.txt || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  }
  else if (d.a === 'paquet' || d.a === 'finirChips') {
    if (!dernierPaquet() || tour().etat !== 'revele') return [409, { err: "Révèle d'abord ce paquet." }];
    if (d.a === 'paquet') { if (etape().p !== 'gout') S.nb[etape().m] = (S.nb[etape().m] || 1) + 1; else S.paquets.push({ reponse: '' }); construire(); }
    S.i++; entrer();
  }
  else if (d.a === 'arreter') { finirMini(); return [200, {}]; }
  else if (d.a === 'finale') { S.i = ETAPES.length - 1; entrer(); }
  else if (d.a === 'sauter') { // jeu bugge : on passe direct a l'intro du jeu suivant (les points deja gagnes restent)
    const m = etape().m;
    if (m == null) return [409, { err: 'Pas de jeu en cours.' }];
    const j = ETAPES.findIndex((x, k) => k > S.i && x.m !== m);
    S.i = j < 0 ? ETAPES.length - 1 : j; entrer();
  }
  else if (d.a === 'corriger') { // esquisse : le presentateur a toujours raison
    const t = tour(), p = etape().p === 'esquisse' && t.etat === 'feuillette' && t.carnets[t.carnet].pages[t.page - 1];
    if (!p || p.d) return [409, { err: 'Pas maintenant.' }];
    p.ok = !!d.ok;
  }
  else if (d.a === 'juger') {
    const t = tour(), l = t && t.libre && t.etat !== 'revele' && t.props[d.id], x = l && l[d.n], j = joueur(d.id);
    if (!x || !j || !['exact', 'partiel', 'non'].includes(d.v)) return [409, { err: 'Trop tard.' }];
    x.v = d.v; effet({ type: 'verdict', v: d.v, av: j.av, nom: j.nom });
  }
  else if (d.a === 'virer') S.joueurs = S.joueurs.filter(j => j.id !== d.id);
  else if (d.a === 'raz') { const { pin, joueurs } = S; S = neuf(); S.pin = pin; S.joueurs = joueurs.map(j => ({ ...j, score: 0 })); construire(); entrer(); }
  else return [400, { err: 'Action inconnue' }];
  diffuser();
  return [200, {}];
}

const serveur = http.createServer((req, res) => {
  let u; try { u = new URL(req.url, 'http://x'); } catch { return json(res, 400, {}); }
  if (u.pathname === '/flux') {
    const c = { res, role: u.searchParams.get('role'), id: u.searchParams.get('id'), sid: u.searchParams.get('sid'), vu: Date.now() };
    if (c.role === 'regie' && !local(req) && u.searchParams.get('pin') !== S.pin) return json(res, 403, {});
    if (c.role === 'joueur' && !joueur(c.id)) return json(res, 404, {});
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    clients.add(c); diffuser();
    req.on('close', () => { clients.delete(c); diffuser(); });
    return;
  }
  if (u.pathname === '/admin.svg') { // QR de la regie : visible seulement depuis l'ordi du jeu
    if (!local(req)) return json(res, 403, {});
    res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
    return res.end(faireQR(`${URL_JEU}/regie?pin=${S.pin}`));
  }
  if (u.pathname === '/noms') return json(res, 200, C.joueurs.map(c => ({ nom: c.nom, alias: c.alias, av: c.av, pris: S.joueurs.some(j => j.vrai === c.nom && connecte(j.id)) })));
  if (u.pathname === '/api' && req.method === 'POST') {
    let b = ''; req.on('data', x => { b += x; if (b.length > 120000) req.destroy(); });
    req.on('end', () => { let d; try { d = JSON.parse(b); } catch { return json(res, 400, {}); } json(res, ...action(d || {}, req)); });
    return;
  }
  let f; try { f = path.join(PUB, decodeURIComponent(PAGES[u.pathname] || u.pathname)); } catch { return json(res, 400, {}); }
  if (!f.startsWith(PUB + path.sep)) return json(res, 403, {});
  fs.readFile(f, (err, d) => {
    if (err) return json(res, 404, {});
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(d);
  });
});
setInterval(() => { for (const c of clients) c.res.write(': ping\n\n'); }, 15000);
// Un telephone qui s'eteint d'un coup (batterie, wifi coupe) ne ferme pas sa connexion : sans ce menage,
// son surnom resterait « deja pris » pendant des minutes et le joueur ne pourrait pas revenir avec un autre telephone.
const SILENCE = 25000;
setInterval(() => {
  let parti = false;
  for (const c of clients) if (c.role === 'joueur' && Date.now() - c.vu > SILENCE) { clients.delete(c); c.res.destroy(); parti = true; }
  if (parti) diffuser();
}, 5000);
serveur.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `\nLe jeu tourne deja (port ${PORT} occupe). Ferme l'autre fenetre noire.` : e); process.exit(1); });
(async () => {
  URL_JEU = `http://${process.env.IP || await adresseActive() || adresseSecours()}:${PORT}`;
  QR = faireQR(URL_JEU);
  serveur.listen(PORT, () => {
  entrer();
  console.log(`
  ==== QUI VEUT GAGNER DES MAMELONS D'OR ====
  TELE (cet ordi)        http://localhost:${PORT}/tv
  TELEPHONES (joueurs)   ${URL_JEU}
  REGIE (ton telephone)  ${URL_JEU}/regie?pin=${S.pin}

  Laisse cette fenetre ouverte pendant la partie.
`);
});
})();
