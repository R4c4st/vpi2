/* Catalogue matériel à l'exécution : pictogrammes fournis + icônes perso (photo d'un produit) */
import { SYMBOLS, svgUrl } from '../data/symbols.js';
import { DB } from './db.js';

const IMG = {};
let custom = [];
const UNKNOWN = svgUrl('<rect x="10" y="10" width="80" height="80" rx="12" fill="#e6eaf0" stroke="#9aa3af" stroke-width="2" stroke-dasharray="6 5"/><text x="50" y="66" text-anchor="middle" font-family="Arial,sans-serif" font-size="44" font-weight="700" fill="#7b8594">?</text>');

export const Catalog = {
  async load() { custom = await DB.all('icons'); await this.preload(); },
  custom: () => custom,
  all() { return [...SYMBOLS, ...custom.map(c => ({ key: c.id, cat: 'perso', name: c.name, code: c.code, img: c.img, custom: true }))]; },
  def(key) { return this.all().find(s => s.key === key) || { key, cat: 'perso', name: 'Équipement', code: '?', missing: true }; },
  url(def) { return def.custom ? def.img : def.svg ? svgUrl(def.svg) : UNKNOWN; },
  image: key => IMG[key],
  preload() {
    return Promise.all(this.all().map(d => IMG[d.key] ? null : new Promise(res => {
      const im = new Image(); im.onload = im.onerror = () => res(); im.src = this.url(d); IMG[d.key] = im;
    })));
  },
  async addCustom(icon) { await DB.put('icons', icon); if (!custom.find(c => c.id === icon.id)) custom.push(icon); await this.preload(); },
  async removeCustom(id) { await DB.del('icons', id); custom = custom.filter(c => c.id !== id); delete IMG[id]; },
};
