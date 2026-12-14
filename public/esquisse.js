// Dessins d'Esquisse, partages par la tele et les telephones.
// Un dessin = liste de traits [couleur, taille, [x, y, x, y...]] sur une feuille de 1000 x 1000.
'use strict';
const ENCRES = [['noir', '#16121f'], ['rouge', '#e3182d'], ['orange', '#ff8a1f'], ['jaune', '#ffd21f'], ['vert', '#17a34a'], ['bleu', '#1f6bff'], ['violet', '#8a3ffc'], ['rose', '#ff7ab8'], ['marron', '#8a4b20'], ['gomme', '#ffffff']];
const POINTES = [9, 24, 64];
function trait(c, [coul, taille, p], de = 0, a = p.length) {
  const k = c.canvas.width / 1000;
  c.strokeStyle = ENCRES[coul][1]; c.lineWidth = POINTES[taille] * k; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(p[de] * k, p[de + 1] * k); c.lineTo(p[de] * k + .01, p[de + 1] * k);
  for (let i = de + 2; i < a; i += 2) c.lineTo(p[i] * k, p[i + 1] * k);
  c.stroke();
}
function peindre(toile, dessin, part = 1) {
  const c = toile.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, toile.width, toile.height);
  let reste = Math.ceil(dessin.reduce((n, t) => n + t[2].length / 2, 0) * part);
  for (const t of dessin) { if (reste <= 0) break; trait(c, t, 0, Math.min(t[2].length, reste * 2)); reste -= t[2].length / 2; }
}
function feuille(dessin, taille, anime) {
  const toile = document.createElement('canvas'); toile.width = toile.height = taille; toile.className = 'feuille';
  peindre(toile, dessin, anime ? 0 : 1);
  if (anime) { // le dessin se refait sous les yeux du public
    let debut = 0;
    const pas = n => { debut = debut || n; const p = Math.min(1, (n - debut) / 2600); peindre(toile, dessin, p); if (p < 1 && toile.isConnected) requestAnimationFrame(pas); };
    requestAnimationFrame(pas);
  }
  return toile;
}
