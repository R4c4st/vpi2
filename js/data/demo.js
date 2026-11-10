/* Dossier d'exemple : permet de découvrir l'appli sans rien saisir.
   Les « photos » sont dessinées à la volée, il n'y a aucune image embarquée. */
import { DB } from '../core/db.js';
import { uid } from '../core/util.js';
import { canvasToBlob, canvasThumb, renderAnnotated } from '../core/images.js';
import { newProject, normalizePhoto, checklistFrom, saveProject } from '../core/model.js';

const W = 1600, H = 1200;
function scene(draw) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  draw(c.getContext('2d')); return c;
}
function wall(x, top, bottom, floor) {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bottom);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = floor; x.fillRect(0, 1010, W, 190);
  x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 1010, W, 10);
}
const entree = x => {
  wall(x, '#d9d4c8', '#c2bcae', '#8c8a86');
  x.fillStyle = '#5b4632'; x.fillRect(560, 170, 480, 850);
  x.fillStyle = '#7a5d41'; x.fillRect(585, 195, 430, 825);
  const g = x.createLinearGradient(640, 250, 960, 700); g.addColorStop(0, '#bcd6e6'); g.addColorStop(1, '#7fa3ba');
  x.fillStyle = g; x.fillRect(640, 250, 320, 460);
  x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.moveTo(660, 690); x.lineTo(760, 270); x.lineTo(820, 270); x.lineTo(720, 690); x.fill();
  x.fillStyle = '#c9ccd0'; x.fillRect(945, 600, 30, 130); x.fillRect(900, 650, 70, 18);
  x.fillStyle = '#eef0f2'; x.fillRect(1180, 380, 120, 90);
  x.fillStyle = '#5c6570'; x.font = '700 30px sans-serif'; x.fillText('ACCUEIL', 1186, 438);
};
const local = x => {
  wall(x, '#cfd3d6', '#b4b9bd', '#6f7377');
  x.fillStyle = '#9aa0a6'; x.fillRect(0, 150, W, 46); x.fillStyle = '#7d848b'; x.fillRect(0, 190, W, 8);
  for (let i = 0; i < 9; i++) { x.fillStyle = ['#2b6fd6', '#d0a52a', '#3a3d42'][i % 3]; x.fillRect(120 + i * 22, 196, 12, 300 + (i % 4) * 30); }
  x.fillStyle = '#23272c'; x.fillRect(620, 300, 420, 720);
  x.fillStyle = '#0e1114'; x.fillRect(650, 330, 360, 660);
  for (let i = 0; i < 9; i++) { x.fillStyle = '#2b323a'; x.fillRect(670, 350 + i * 70, 320, 48); x.fillStyle = i % 3 ? '#2bd46a' : '#ffad1f'; x.fillRect(690, 368 + i * 70, 12, 12); x.fillStyle = '#48525e'; x.fillRect(720, 370 + i * 70, 250, 8); }
  x.fillStyle = '#eceff1'; x.fillRect(1240, 560, 120, 120); x.fillStyle = '#9ba3ab'; x.fillRect(1270, 600, 22, 34); x.fillRect(1308, 600, 22, 34);
};
const facade = x => {
  const g = x.createLinearGradient(0, 0, 0, 700); g.addColorStop(0, '#8fb8e0'); g.addColorStop(1, '#d7e6f2');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#b9b2a4'; x.fillRect(0, 260, 1050, 760);
  x.fillStyle = '#a39c8e'; x.fillRect(0, 250, 1070, 26);
  for (let i = 0; i < 3; i++) { x.fillStyle = '#51677a'; x.fillRect(110 + i * 310, 420, 190, 260); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(125 + i * 310, 435, 60, 230); }
  x.fillStyle = '#55595e'; x.fillRect(0, 1010, W, 190);
  x.strokeStyle = '#f2f2f2'; x.lineWidth = 8; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(1120 + i * 130, 1030); x.lineTo(1080 + i * 130, 1190); x.stroke(); }
  x.fillStyle = '#6d7379'; x.fillRect(1340, 330, 22, 690);
};
const hall = x => {
  wall(x, '#e6e1d6', '#d2ccbf', '#a08f78');
  x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, W, 120);
  x.fillStyle = '#8b7355'; x.fillRect(180, 300, 330, 720); x.fillStyle = '#a58a69'; x.fillRect(200, 320, 290, 700);
  x.fillStyle = '#51677a'; x.fillRect(900, 330, 520, 420); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(920, 350, 150, 380);
  x.fillStyle = '#ded8cb'; x.fillRect(890, 320, 540, 14); x.fillRect(890, 746, 540, 14); x.fillRect(1152, 330, 14, 420);
};

const sym = (key, x, y, n, s = 78) => ({ type: 'sym', key, x, y, s, n });
const RED = '#ff3b30', BLUE = '#2b7bff', YEL = '#ffcc00';

export async function createDemo() {
  const p = newProject({
    name: 'Exemple — Mairie de Bellecombe', type: 'vpi', ref: 'DEMO-001', client: 'Mairie de Bellecombe',
    site: '1 place de la Mairie, 54000 Bellecombe', contact: { name: 'Mme Laurent', phone: '03 00 00 00 00', email: '' },
    note: "Visite technique pour le contrôle d'accès de l'entrée principale, la vidéoprotection du parking et l'alarme du hall.\nAccès au local technique par le couloir de service, clé à demander à l'accueil.",
    zones: ['Entrée principale', 'Local technique', 'Parking', 'Hall'],
  });
  p.checklist = checklistFrom('acces');
  [0, 1, 2, 3, 5].forEach(i => { p.checklist[i].done = true; });
  p.checklist[2].note = 'Hauteur 1,10 m côté poignée';
  p.tasks = [
    { id: uid(), text: 'Demander une prise 230 V dans le local technique', prio: 3, done: false, created: Date.now() },
    { id: uid(), text: 'Confirmer le sens de pose de la ventouse avec le menuisier', prio: 2, done: false, created: Date.now() },
    { id: uid(), text: 'Récupérer le plan du rez-de-chaussée', prio: 1, done: true, created: Date.now() },
  ];
  p.extraMat = [{ id: uid(), name: 'Câble SYT1 2 paires 9/10', qty: 45, unit: 'm' }, { id: uid(), name: 'Câble réseau cat. 6 F/UTP', qty: 120, unit: 'm' }];

  const shots = [
    { zone: 'Entrée principale', draw: entree, note: 'Lecteur à droite de la porte, ventouse 300 kg en applique en haut de l’ouvrant. Bouton poussoir et bris de glace côté intérieur.',
      items: [sym('ventouse', 800, 215, 1, 92), sym('lecteur', 1120, 610, 1), sym('contact', 610, 250, 1, 66),
        { type: 'cote', color: YEL, w: 4, a: [1180, 690], b: [1180, 1010], label: '1,10 m' },
        { type: 'arrow', color: RED, w: 5, a: [1300, 262], b: [1165, 540] },
        { type: 'text', x: 1085, y: 150, text: 'Passage câble\npar le faux plafond', color: RED, fs: 30 }] },
    { zone: 'Local technique', draw: local, flag: true, note: 'Aucune prise libre : une alimentation dédiée est à prévoir pour la centrale et l’onduleur.',
      items: [sym('baie', 830, 250, 1, 88), sym('eden', 420, 620, 1, 88), sym('alim', 420, 790, 1), sym('onduleur', 1150, 900, 1),
        { type: 'rect', color: RED, w: 5, a: [1215, 535], b: [1385, 705] },
        { type: 'text', x: 1130, y: 450, text: 'Prises occupées', color: RED, fs: 30 }] },
    { zone: 'Parking', draw: facade, note: 'Caméra tube sur mât pour les plaques, dôme en façade pour la vue d’ensemble.',
      items: [sym('cam_tube', 1350, 300, 1, 88), sym('cam_dome', 1010, 330, 1, 88),
        { type: 'ellipse', color: BLUE, w: 4, a: [1040, 1000], b: [1580, 1195] },
        { type: 'line', color: BLUE, w: 3, a: [1330, 350], b: [1100, 1010] }, { type: 'line', color: BLUE, w: 3, a: [1370, 350], b: [1540, 1010] }] },
    { zone: 'Hall', draw: hall, note: 'Détecteur en angle face à la baie vitrée, clavier près de la porte de service.',
      items: [sym('ir', 1490, 190, 1), sym('clavier', 590, 600, 1), sym('sirene', 760, 190, 1), sym('contact', 345, 330, 2, 66)] },
  ];
  const photos = [];
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i], c = scene(s.draw);
    const ph = normalizePhoto({ id: uid(), projectId: p.id, created: Date.now() + i, takenAt: Date.now() - (shots.length - i) * 240000, blob: await canvasToBlob(c, 0.86), w: W, h: H,
      items: s.items, note: s.note, zone: s.zone, flag: !!s.flag, address: p.site, thumb: '' });
    ph.thumb = canvasThumb(await renderAnnotated(ph, 720));
    await DB.put('photos', ph); photos.push(ph);
  }
  await saveProject(p, photos);
  return p;
}
