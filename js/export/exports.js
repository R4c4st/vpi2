/* Exports hors PDF : sauvegarde .snap (archive complète), photos annotées en ZIP, matériel en CSV */
import { DB } from '../core/db.js';
import { Catalog } from '../core/catalog.js';
import { SET, saveSet } from '../core/settings.js';
import { zipStore, unzipStore } from './zip.js';
import { renderAnnotated, canvasToBlob } from '../core/images.js';
import { countMat, normalizeProject, normalizePhoto, photosByZone, reportTitle } from '../core/model.js';
import { confirmBox } from '../core/ui.js';
import { dataURLToBlob, fmtDate, safeName } from '../core/util.js';

const FORMAT = 4;

/** Sauvegarde complète d'un ou plusieurs dossiers (photos originales, annotations, mémos, icônes perso). */
export async function exportSnap(projects, onProgress) {
  const files = [], manifest = { app: 'SnapNote', format: FORMAT, exported: Date.now(), projects: [], icons: [] };
  const iconIds = new Set();
  let i = 0;
  for (const p of projects) {
    if (onProgress) onProgress(++i, projects.length);
    const photos = await DB.photosOf(p.id), audio = await DB.audioOf(p.id);
    const entry = { project: p, photos: [], audio: [] };
    for (const ph of photos) {
      const { blob, ...meta } = ph, file = `photos/${ph.id}.jpg`;
      files.push({ name: file, data: blob }); entry.photos.push({ ...meta, file });
      (ph.items || []).forEach(it => { if (it.type === 'sym' && String(it.key).startsWith('c_')) iconIds.add(it.key); });
    }
    for (const a of audio) {
      const { blob, ...meta } = a, file = `audio/${a.id}.webm`;
      files.push({ name: file, data: blob }); entry.audio.push({ ...meta, mime: blob.type, file });
    }
    manifest.projects.push(entry);
  }
  manifest.icons = Catalog.custom().filter(c => iconIds.has(c.id));
  files.unshift({ name: 'snapnote.json', data: JSON.stringify(manifest) });
  return zipStore(files, 'application/octet-stream');
}

/** Importe un fichier .snap (format 4 en archive, ou format 3 en JSON). Renvoie le nombre de dossiers importés. */
export async function importSnap(file) {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  let manifest, blobOf;
  if (head[0] === 0x50 && head[1] === 0x4B) {
    const zip = await unzipStore(file), mf = zip.get('snapnote.json');
    if (!mf) throw new Error('ce fichier ne vient pas de SnapNote');
    manifest = JSON.parse(await mf.text());
    blobOf = (row, type) => { const b = zip.get(row.file); if (!b) throw new Error('fichier manquant : ' + row.file); return b.slice(0, b.size, type); };
  } else {
    manifest = JSON.parse(await file.text());
    blobOf = row => dataURLToBlob(row.image);
  }
  if (manifest.app !== 'SnapNote' || !Array.isArray(manifest.projects)) throw new Error('ce fichier ne vient pas de SnapNote');
  for (const icn of manifest.icons || []) await Catalog.addCustom(icn);
  let n = 0;
  for (const entry of manifest.projects) {
    const project = normalizeProject(entry.project), exists = await DB.get('projects', project.id);
    if (exists && exists.updated > project.updated) {
      const ok = await confirmBox(`« ${project.name} » est plus récent sur cet appareil`, { ok: 'Remplacer quand même', detail: `Ici : modifié le ${fmtDate(exists.updated)}. Dans le fichier : ${fmtDate(project.updated)}.` });
      if (!ok) continue;
    }
    if (exists) await DB.deleteProject(project.id);
    for (const row of entry.photos || []) { const { file: f, image, ...meta } = row; await DB.put('photos', normalizePhoto({ ...meta, blob: blobOf(row, 'image/jpeg') })); }
    for (const row of entry.audio || []) { const { file: f, mime, ...meta } = row; await DB.put('audio', { ...meta, blob: blobOf(row, mime || 'audio/webm') }); }
    await DB.put('projects', project); n++;
  }
  return n;
}
export const markBackup = () => saveSet({ lastBackup: Date.now() });

/** Photos annotées (JPEG pleine résolution) + un fichier texte avec les notes. */
export async function exportPhotosZip(project, allPhotos, onProgress) {
  const photos = photosByZone(project, allPhotos), files = [];
  const lines = [`${reportTitle(project)} — ${project.name}`, [project.client, project.site].filter(Boolean).join(' — '), `Exporté le ${fmtDate(Date.now())}`, ''];
  for (let i = 0; i < photos.length; i++) {
    if (onProgress) onProgress(i + 1, photos.length);
    const ph = photos[i], num = String(i + 1).padStart(2, '0');
    const c = await renderAnnotated(ph, 2400, { icons: project.report.sections.icons });
    files.push({ name: `${num}${ph.zone ? '_' + safeName(ph.zone) : ''}.jpg`, data: await canvasToBlob(c, 0.9) });
    lines.push(`Photo ${num}${ph.zone ? ' [' + ph.zone + ']' : ''}${ph.flag ? " (point d'attention)" : ''} — ${fmtDate(ph.takenAt || ph.created)}${ph.address ? ' — ' + ph.address : ''}`);
    if (ph.note) lines.push(ph.note);
    lines.push('');
  }
  if (project.note) lines.push('Note du dossier', project.note);
  files.push({ name: 'notes.txt', data: lines.join('\r\n') });
  return zipStore(files);
}

/** Liste du matériel : pictos posés + lignes ajoutées à la main. */
export function materialRows(project, photos) {
  const mat = countMat(photos);
  const rows = Object.keys(mat).map(k => { const d = Catalog.def(k); return { name: d.name, code: d.code, qty: mat[k], unit: 'u' }; });
  for (const m of project.extraMat) if (m.name) rows.push({ name: m.name, code: '', qty: m.qty, unit: m.unit || 'u' });
  return rows;
}
export function materialCsv(project, photos) {
  const q = s => `"${String(s).replace(/"/g, '""')}"`;
  const rows = materialRows(project, photos).map(r => [q(r.name), q(r.code), String(r.qty).replace('.', ','), q(r.unit)].join(';'));
  return new Blob(['﻿' + ['Désignation;Repère;Quantité;Unité', ...rows].join('\r\n')], { type: 'text/csv' });
}
export const materialText = (project, photos) => materialRows(project, photos).map(r => `${String(r.qty).replace('.', ',')} ${r.unit === 'u' ? '×' : r.unit + ' —'} ${r.name}`).join('\n');
