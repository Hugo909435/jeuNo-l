// Esquisse : le telephone arabe en dessin. Regles et etat des carnets, sans reseau ni affichage.
// Au tour k, le joueur i tient le carnet i - k. Tours pairs : on dessine. Tours impairs : on devine.
'use strict';
const GOMME = 9, NB_TAILLES = 3, MAX_TRAITS = 600, MAX_NOMBRES = 12000;
const propre = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 50);

function creer(equipe, mots) {
  const n = equipe.length; // nombre impair de joueurs : un tour de moins, pour toujours finir sur une devinette
  return { equipe, k: 0, nb: n - n % 2, carnets: equipe.map((_, i) => ({ mot: mots[i], pages: [] })), brouillons: {}, rep: {}, carnet: 0, page: 0 };
}
const dessine = t => t.k % 2 === 0;
const tenu = (t, i) => { const n = t.equipe.length; return t.carnets[(((i - t.k) % n) + n) % n]; };
// si quelqu'un n'a rien ecrit, on repart du dernier mot connu : la chaine ne casse jamais
const dernierMot = c => c.pages.reduce((m, p) => p.txt || m, c.mot);

function tache(t, id) {
  const i = t.equipe.findIndex(x => x.id === id);
  if (i < 0) return null;
  const c = tenu(t, i), b = t.brouillons[id], base = { k: t.k, fini: !!t.rep[id], brouillon: b ? b.v : null, encre: t.equipe[i].encre || 0 };
  return dessine(t) ? { ...base, quoi: 'dessin', texte: dernierMot(c) } : { ...base, quoi: 'mot', dessin: c.pages[c.pages.length - 1].d };
}

function nettoyer(d, encre) {
  if (!Array.isArray(d)) return [];
  const ent = (x, max) => Math.max(0, Math.min(max, Math.round(+x) || 0)), l = [];
  let total = 0;
  for (const tr of d.slice(0, MAX_TRAITS)) {
    if (!Array.isArray(tr) || !Array.isArray(tr[2])) continue;
    const pts = tr[2].slice(0, Math.min(tr[2].length & ~1, MAX_NOMBRES - total)).map(x => ent(x, 1000));
    if (pts.length < 2) continue;
    total += pts.length; l.push([tr[0] === GOMME ? GOMME : encre, ent(tr[1], NB_TAILLES - 1), pts]);
  }
  return l;
}

// Les telephones envoient leur brouillon en continu : a la fin du chrono, rien n'est perdu.
function recevoir(t, id, d) {
  const qui = t.equipe.find(x => x.id === id);
  if (d.k !== t.k || t.rep[id] || !qui) return "C'est trop tard.";
  const v = dessine(t) ? nettoyer(d.v, qui.encre || 0) : propre(d.v);
  t.brouillons[id] = { v };
  if (!d.fini) return null;
  if (!v.length) return dessine(t) ? 'Dessine au moins un truc.' : 'Écris quelque chose, même faux.';
  t.rep[id] = true;
  return null;
}

// un mot juste malgre l'article, les accents, les majuscules ou le pluriel ; le presentateur peut corriger
const ARTICLES = ['un', 'une', 'le', 'la', 'les', 'l', 'd', 'des', 'du', 'de'];
const racine = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').split(/[^a-z0-9]+/)
  .filter(x => x && !ARTICLES.includes(x)).map(x => (x.length > 3 ? x.replace(/[sx]$/, '') : x)).join('');
const pareil = (a, b) => !!racine(a) && racine(a) === racine(b);

// ferme le tour ; renvoie false quand tous les carnets sont finis
function avancer(t) {
  t.equipe.forEach((x, i) => {
    const c = tenu(t, i), b = t.brouillons[x.id];
    if (dessine(t)) c.pages.push({ par: i, pour: dernierMot(c), d: b ? b.v : [] });
    else { const txt = b ? b.v : ''; c.pages.push({ par: i, txt, ok: pareil(txt, c.pages[c.pages.length - 1].pour) }); }
  });
  t.k++; t.brouillons = {}; t.rep = {};
  return t.k < t.nb;
}

// feuilletage : de chaque carnet on ne montre que le premier dessin (page 1) puis le dernier, avec la derniere devinette (page nb)
const vues = t => (t.nb > 2 ? [1, t.nb] : [t.nb]);
function feuilleter(t, sens) {
  const l = vues(t);
  let c = t.carnet, i = l.indexOf(t.page) + sens; // page 0 (pas encore ouvert) : indexOf -1, on tombe sur la premiere vue
  if (i >= l.length) { c++; i = 0; } else if (i < 0) { c--; i = l.length - 1; }
  if (c < 0 || c >= t.carnets.length) return false;
  t.carnet = c; t.page = l[i];
  return true;
}

function resultats(t, gain) {
  const l = t.equipe.map(x => ({ id: x.id, nom: x.nom, av: x.av, devines: 0, compris: 0 }));
  for (const c of t.carnets) c.pages.forEach((p, n) => { if (p.ok) { l[p.par].devines++; l[c.pages[n - 1].par].compris++; } });
  const s = n => (n > 1 ? 's' : '');
  return l.map(x => ({ id: x.id, nom: x.nom, av: x.av, points: (x.devines + x.compris) * gain, detail: `${x.devines} trouvé${s(x.devines)}, ${x.compris} compris` }))
    .sort((a, b) => b.points - a.points);
}
module.exports = { creer, dessine, tache, recevoir, avancer, feuilleter, resultats };
