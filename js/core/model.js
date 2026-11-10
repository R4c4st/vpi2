/* Modèle de données : dossiers, photos, calculs dérivés.
   normalizeProject() garantit que tout dossier (ancien ou importé) a tous les champs attendus. */
import { TYPES, CHECKLISTS } from '../data/templates.js';
import { uid } from './util.js';
import { DB } from './db.js';

export const SECTIONS = [
  { key: 'note', name: 'Note du dossier' },
  { key: 'flags', name: "Points d'attention" },
  { key: 'checklist', name: 'Checklist' },
  { key: 'tasks', name: 'Réserves et actions' },
  { key: 'mat', name: 'Tableau du matériel relevé' },
  { key: 'photos', name: 'Photos et notes' },
  { key: 'icons', name: 'Icônes matériel sur les photos' },
  { key: 'sign', name: 'Signatures' },
];

export function normalizeProject(p) {
  p.type ??= 'autre'; p.status ??= 'active';
  for (const k of ['name', 'ref', 'client', 'site', 'note', 'cover']) p[k] ??= '';
  p.contact = Object.assign({ name: '', phone: '', email: '' }, p.contact);
  p.zones ??= []; p.checklist ??= []; p.tasks ??= []; p.extraMat ??= [];
  p.sign = Object.assign({ clientName: '', client: '', tech: '', date: 0 }, p.sign);
  p.report ??= {};
  p.report.title ??= '';
  p.report.sections = Object.assign(Object.fromEntries(SECTIONS.map(s => [s.key, true])), p.report.sections);
  // options d'export de la version 3.0.1
  if (p.exportMat === false) p.report.sections.mat = false;
  if (p.exportIcons === false) p.report.sections.icons = false;
  delete p.exportMat; delete p.exportIcons;
  p.pinned ??= false; p.count ??= 0;
  p.created ??= Date.now(); p.updated ??= p.created;
  return p;
}
export function normalizePhoto(ph) {
  ph.items ??= []; ph.note ??= ''; ph.address ??= ''; ph.zone ??= ''; ph.flag ??= false;
  ph.takenAt ??= ph.created;
  return ph;
}
export const newProject = data => normalizeProject({ id: uid(), created: Date.now(), updated: Date.now(), ...data });
export const checklistFrom = key => (CHECKLISTS.find(c => c.key === key)?.items || []).map(text => ({ id: uid(), text, done: false, note: '' }));
export const typeOf = p => TYPES.find(t => t.key === p.type) || TYPES[TYPES.length - 1];
export const reportTitle = p => p.report.title || typeOf(p).report;

/** Décompte du matériel posé sur les photos : { clé: quantité } */
export function countMat(photos) {
  const m = {};
  for (const ph of photos) for (const it of ph.items || []) if (it.type === 'sym') m[it.key] = (m[it.key] || 0) + 1;
  return m;
}
export function projectStats(p, photos) {
  return {
    photos: photos.length,
    flags: photos.filter(ph => ph.flag).length,
    checkDone: p.checklist.filter(c => c.done).length,
    checkTotal: p.checklist.length,
    tasksOpen: p.tasks.filter(t => !t.done).length,
    tasksTotal: p.tasks.length,
  };
}
/** Photos triées dans l'ordre des zones du dossier, puis par ordre de prise. */
export function photosByZone(p, photos) {
  const order = z => { const i = p.zones.indexOf(z); return z === '' ? 9999 : i < 0 ? 9998 : i; };
  return [...photos].sort((a, b) => order(a.zone) - order(b.zone) || (a.order ?? a.created) - (b.order ?? b.created));
}
/** À appeler après toute modification : met à jour date, compteurs et vignette de couverture. */
export async function saveProject(p, photos) {
  p.updated = Date.now();
  if (photos) {
    p.count = photos.length;
    p.cover = photos.length ? photos.reduce((a, b) => (b.created > a.created ? b : a)).thumb : '';
    p.flags = photos.filter(ph => ph.flag).length;
  }
  await DB.put('projects', p);
}
