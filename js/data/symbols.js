/* Catalogue matériel — pictogrammes vectoriels (viewBox 100×100).
   Pour ajouter un équipement : une entrée { key, cat, name, code, svg } suffit. */
const BASE = [
  {
    key: 'lecteur', cat: 'acces', name: 'Lecteur STid', code: 'L',
    svg: `<defs>
      <linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a505a"/><stop offset="1" stop-color="#0c0e11"/></linearGradient>
      <linearGradient id="h" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <radialGradient id="l"><stop offset="0" stop-color="#bff4ff"/><stop offset="1" stop-color="#18b6ff"/></radialGradient></defs>
      <rect x="29" y="7" width="42" height="86" rx="10" fill="#000" opacity=".25" transform="translate(2 2)"/>
      <rect x="29" y="7" width="42" height="86" rx="10" fill="url(#b)" stroke="#000" stroke-width="1.2"/>
      <rect x="32" y="10" width="17" height="80" rx="7" fill="url(#h)"/>
      <rect x="39" y="16" width="22" height="4.5" rx="2.2" fill="url(#l)"/>
      <circle cx="44" cy="56" r="3.2" fill="#a9b2bd"/>
      <path d="M50 47.5a10 10 0 0 1 0 17M55.5 42.5a16 16 0 0 1 0 27" stroke="#a9b2bd" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <circle cx="50" cy="85" r="1.6" fill="#2a2e34"/>`
  },
  {
    key: 'eden', cat: 'acces', name: 'Centrale Eden', code: 'CE',
    svg: `<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7f9fb"/><stop offset="1" stop-color="#c3c9d1"/></linearGradient></defs>
      <rect x="11" y="11" width="78" height="76" rx="6" fill="#000" opacity=".18" transform="translate(2 2)"/>
      <rect x="11" y="11" width="78" height="76" rx="6" fill="url(#b)" stroke="#858c96" stroke-width="1.4"/>
      <rect x="17" y="17" width="66" height="64" rx="3" fill="none" stroke="#a5acb5" stroke-width="1"/>
      <rect x="55" y="23" width="22" height="11" rx="1.5" fill="#1d4fa3"/>
      <path d="M58 27h16M58 30.5h10" stroke="#fff" stroke-width="1.4"/>
      <g stroke="#8d949d" stroke-width="2.2" stroke-linecap="round"><path d="M24 26h22M24 31h22M24 36h22M24 41h22M24 46h22"/></g>
      <rect x="24" y="56" width="52" height="16" rx="2" fill="#e3e7ec" stroke="#b2b8c0"/>
      <circle cx="62" cy="64" r="2.4" fill="#2bd46a"/><circle cx="70" cy="64" r="2.4" fill="#ffad1f"/>
      <path d="M29 64h22" stroke="#9aa1aa" stroke-width="1.6"/>
      <g fill="#4b5058"><rect x="24" y="87" width="8" height="6" rx="1"/><rect x="46" y="87" width="8" height="6" rx="1"/><rect x="68" y="87" width="8" height="6" rx="1"/></g>`
  },
  {
    key: 'ventouse', cat: 'acces', name: 'Ventouse', code: 'V',
    svg: `<defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfcfd"/><stop offset=".5" stop-color="#c9ced4"/><stop offset="1" stop-color="#8b929a"/></linearGradient>
      <linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d7dbe0"/><stop offset="1" stop-color="#7d848c"/></linearGradient></defs>
      <path d="M90 40c8 0 8-22-3-27" stroke="#1d1f22" stroke-width="3" fill="none" stroke-linecap="round"/>
      <rect x="14" y="22" width="72" height="6" rx="1.5" fill="#5f656d"/>
      <rect x="9" y="28" width="82" height="24" rx="3.5" fill="url(#m)" stroke="#6f767e" stroke-width="1.2"/>
      <path d="M12 33h76" stroke="#fff" stroke-opacity=".8" stroke-width="1.2"/>
      <circle cx="18" cy="40" r="2.6" fill="#ff3b30"/>
      <rect x="13" y="58" width="74" height="15" rx="2.5" fill="url(#p)" stroke="#6b727a" stroke-width="1.2"/>
      <circle cx="26" cy="65.5" r="2.3" fill="#4d535a"/><circle cx="50" cy="65.5" r="2.3" fill="#4d535a"/><circle cx="74" cy="65.5" r="2.3" fill="#4d535a"/>
      <path d="M30 79h40" stroke="#2b7bff" stroke-width="2" stroke-dasharray="3 3"/>`
  },
  {
    key: 'bbg', cat: 'acces', name: 'Bris de glace vert', code: 'BG',
    svg: `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3fd476"/><stop offset="1" stop-color="#0b7432"/></linearGradient></defs>
      <rect x="13" y="13" width="74" height="74" rx="9" fill="#000" opacity=".2" transform="translate(2 2)"/>
      <rect x="13" y="13" width="74" height="74" rx="9" fill="url(#g)" stroke="#075f28" stroke-width="1.2"/>
      <rect x="27" y="25" width="46" height="46" rx="2.5" fill="#f6fbf7" stroke="#cdd9d1"/>
      <g stroke="#dfe8e2" stroke-width="1.4"><path d="M29 41l12-12M29 55l26-26M33 67l36-36M47 67l22-22M61 67l8-8"/></g>
      <path d="M43 34h14v28H43z" fill="none" stroke="#12873e" stroke-width="2.4"/>
      <path d="M49 48h14M58 43l5 5-5 5" stroke="#12873e" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="78" cy="79" r="2.4" fill="#063d1b"/>`
  },
  {
    key: 'bp', cat: 'acces', name: 'Bouton poussoir', code: 'BP',
    svg: `<defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfd5dc"/></linearGradient>
      <radialGradient id="g" cx=".4" cy=".35"><stop offset="0" stop-color="#7dffa8"/><stop offset=".55" stop-color="#22b455"/><stop offset="1" stop-color="#0d6e31"/></radialGradient></defs>
      <rect x="15" y="15" width="70" height="70" rx="9" fill="#000" opacity=".18" transform="translate(2 2)"/>
      <rect x="15" y="15" width="70" height="70" rx="9" fill="url(#w)" stroke="#aeb5bd" stroke-width="1.2"/>
      <circle cx="50" cy="46" r="21" fill="#e2e6ea" stroke="#b5bcc4"/>
      <circle cx="50" cy="46" r="17" fill="url(#g)"/>
      <ellipse cx="44" cy="39" rx="7" ry="4" fill="#fff" opacity=".45"/>
      <text x="50" y="78" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="9.5" fill="#26303b">SORTIE</text>`
  },
  {
    key: 'ir', cat: 'alarme', name: 'Détecteur IR', code: 'IR',
    svg: `<defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c9cfd6"/></linearGradient>
      <linearGradient id="l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5d4a75"/><stop offset="1" stop-color="#140f1c"/></linearGradient></defs>
      <path d="M24 12h52a8 8 0 0 1 8 8v36c0 19-16 33-34 33S16 75 16 56V20a8 8 0 0 1 8-8z" fill="#000" opacity=".18" transform="translate(2 2)"/>
      <path d="M24 12h52a8 8 0 0 1 8 8v36c0 19-16 33-34 33S16 75 16 56V20a8 8 0 0 1 8-8z" fill="url(#w)" stroke="#a9b0b8" stroke-width="1.2"/>
      <rect x="30" y="47" width="40" height="27" rx="13" fill="url(#l)"/>
      <path d="M36 54c6-3 22-3 28 0" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none" stroke-linecap="round"/>
      <g stroke="#3a2f47" stroke-width=".8"><path d="M40 49v23M50 47v27M60 49v23"/></g>
      <circle cx="50" cy="27" r="3" fill="#ff3b30"/><circle cx="49" cy="26" r="1" fill="#fff" opacity=".8"/>`
  },
  {
    key: 'clavier', cat: 'acces', name: 'Clavier', code: 'K',
    svg: `<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b525c"/><stop offset="1" stop-color="#16191d"/></linearGradient>
      <linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cdd3da"/></linearGradient></defs>
      <rect x="18" y="6" width="64" height="88" rx="7" fill="#000" opacity=".22" transform="translate(2 2)"/>
      <rect x="18" y="6" width="64" height="88" rx="7" fill="url(#b)" stroke="#0b0c0e" stroke-width="1.2"/>
      <rect x="26" y="13" width="48" height="13" rx="2" fill="#9fe8c4"/>
      <path d="M30 19.5h22" stroke="#2c6b4d" stroke-width="2"/>
      <g fill="url(#k)">
        <rect x="27" y="32" width="13" height="11" rx="2"/><rect x="43.5" y="32" width="13" height="11" rx="2"/><rect x="60" y="32" width="13" height="11" rx="2"/>
        <rect x="27" y="46" width="13" height="11" rx="2"/><rect x="43.5" y="46" width="13" height="11" rx="2"/><rect x="60" y="46" width="13" height="11" rx="2"/>
        <rect x="27" y="60" width="13" height="11" rx="2"/><rect x="43.5" y="60" width="13" height="11" rx="2"/><rect x="60" y="60" width="13" height="11" rx="2"/>
        <rect x="27" y="74" width="13" height="11" rx="2"/><rect x="43.5" y="74" width="13" height="11" rx="2"/><rect x="60" y="74" width="13" height="11" rx="2"/></g>
      <g font-family="Arial,Helvetica,sans-serif" font-size="7.5" font-weight="700" fill="#2a3038" text-anchor="middle">
        <text x="33.5" y="40.5">1</text><text x="50" y="40.5">2</text><text x="66.5" y="40.5">3</text>
        <text x="33.5" y="54.5">4</text><text x="50" y="54.5">5</text><text x="66.5" y="54.5">6</text>
        <text x="33.5" y="68.5">7</text><text x="50" y="68.5">8</text><text x="66.5" y="68.5">9</text>
        <text x="33.5" y="83">*</text><text x="50" y="82.5">0</text><text x="66.5" y="82.5">#</text></g>`
  },
  {
    key: 'sirene', cat: 'alarme', name: 'Sirène', code: 'S',
    svg: `<defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c7cdd4"/></linearGradient>
      <linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a7a"/><stop offset=".5" stop-color="#ef2a1c"/><stop offset="1" stop-color="#9e130a"/></linearGradient></defs>
      <rect x="15" y="26" width="70" height="64" rx="9" fill="#000" opacity=".18" transform="translate(2 2)"/>
      <rect x="15" y="26" width="70" height="64" rx="9" fill="url(#w)" stroke="#a7aeb6" stroke-width="1.2"/>
      <rect x="28" y="9" width="44" height="22" rx="8" fill="url(#r)" stroke="#8a0f08"/>
      <path d="M33 15h26" stroke="#fff" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/>
      <g stroke="#9ba3ac" stroke-width="2.2" stroke-linecap="round"><path d="M28 48h44M28 55h44M28 62h44M28 69h44M28 76h44"/></g>
      <circle cx="74" cy="83" r="1.8" fill="#2bd46a"/>`
  },
  {
    key: 'centrale', cat: 'alarme', name: 'Centrale alarme', code: 'CA',
    svg: `<defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c6ccd3"/></linearGradient>
      <clipPath id="c"><rect x="12" y="9" width="76" height="82" rx="6"/></clipPath></defs>
      <rect x="12" y="9" width="76" height="82" rx="6" fill="#000" opacity=".18" transform="translate(2 2)"/>
      <rect x="12" y="9" width="76" height="82" rx="6" fill="url(#w)"/>
      <rect x="12" y="9" width="76" height="16" fill="#1a5fb4" clip-path="url(#c)"/>
      <path d="M20 17h26" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="12" y="9" width="76" height="82" rx="6" fill="none" stroke="#a5acb4" stroke-width="1.2"/>
      <rect x="22" y="33" width="56" height="14" rx="2" fill="#20262d"/>
      <path d="M26 40h26" stroke="#7ee0ff" stroke-width="2"/>
      <circle cx="28" cy="58" r="3" fill="#2bd46a"/><circle cx="40" cy="58" r="3" fill="#ffc21f"/><circle cx="52" cy="58" r="3" fill="#ff3b30"/><circle cx="64" cy="58" r="3" fill="#2b7bff"/>
      <g stroke="#a7aeb6" stroke-width="2" stroke-linecap="round"><path d="M22 72h30M22 78h30M22 84h30"/></g>
      <circle cx="70" cy="79" r="5" fill="#d9dee4" stroke="#9aa1a9"/><path d="M70 76.5v5" stroke="#4b5058" stroke-width="1.6"/>`
  },
  {
    key: 'contact', cat: 'alarme', name: 'Contact de porte', code: 'C',
    svg: `<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c3c9d0"/></linearGradient></defs>
      <rect x="6" y="64" width="88" height="6" rx="1" fill="#b08a5a"/>
      <rect x="6" y="70" width="88" height="3" fill="#8a6a42"/>
      <rect x="12" y="38" width="32" height="20" rx="5" fill="url(#w)" stroke="#9fa7b0" stroke-width="1.2"/>
      <rect x="16" y="45" width="24" height="5" rx="2" fill="#4a5059"/>
      <rect x="56" y="38" width="32" height="20" rx="5" fill="url(#w)" stroke="#9fa7b0" stroke-width="1.2"/>
      <circle cx="62" cy="48" r="2" fill="#6b727b"/><circle cx="82" cy="48" r="2" fill="#6b727b"/>
      <path d="M88 48c7 0 7-18 0-24" stroke="#d8dce1" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M88 48c7 0 7-18 0-24" stroke="#8d949c" stroke-width="1" fill="none"/>
      <path d="M46 48h8" stroke="#2b7bff" stroke-width="2" stroke-dasharray="2 2"/>
      <path d="M47 30l3-4 3 4M47 66l3 4 3-4" stroke="#2b7bff" stroke-width="1.6" fill="none"/>`
  }
];

const WG = `<linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c5ccd4"/></linearGradient>`;
const DG = `<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b535e"/><stop offset="1" stop-color="#171b20"/></linearGradient>`;
const MG = `<linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1f3f6"/><stop offset=".5" stop-color="#bac1c9"/><stop offset="1" stop-color="#868e97"/></linearGradient>`;
const LENS = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#06080b" stroke="#3a4450" stroke-width="${r * .22}"/><circle cx="${x}" cy="${y}" r="${r * .45}" fill="#1d4f9e"/><circle cx="${x - r * .22}" cy="${y - r * .22}" r="${r * .16}" fill="#d5e8ff"/>`;
const ports = (y) => [...Array(8)].map((_, i) => `<rect x="${11 + i * 8.5}" y="${y}" width="6.5" height="6" rx=".8"/>`).join('');
const rows = [...Array(7)].map((_, i) => `<rect x="32" y="${13 + i * 10.5}" width="36" height="7" rx="1" fill="#2a313a"/><circle cx="36" cy="${16.5 + i * 10.5}" r="1.1" fill="${i % 3 ? '#2bd46a' : '#ffad1f'}"/><path d="M41 ${16.5 + i * 10.5}h23" stroke="#454e59" stroke-width="1.4"/>`).join('');
const sock = (x) => `<path d="M${x} 38h20v18h-5v6h-10v-6h-5z" fill="#15191e" stroke="#59616b"/><path d="M${x + 4} 41v5M${x + 8} 41v5M${x + 12} 41v5M${x + 16} 41v5" stroke="#c9a24a" stroke-width="1.3"/>`;

const EXTRA = [
  { key: 'gache', cat: 'acces', name: 'Gâche électrique', code: 'G',
    svg: `<defs>${MG}</defs><rect x="36" y="6" width="22" height="88" rx="3" fill="#000" opacity=".2" transform="translate(2 2)"/>
      <rect x="36" y="6" width="22" height="88" rx="3" fill="url(#m)" stroke="#6b737c" stroke-width="1.2"/>
      <circle cx="47" cy="14" r="3" fill="#7d858e" stroke="#565e67"/><path d="M45 14h4" stroke="#3d444c" stroke-width="1.2"/>
      <circle cx="47" cy="86" r="3" fill="#7d858e" stroke="#565e67"/><path d="M45 86h4" stroke="#3d444c" stroke-width="1.2"/>
      <rect x="41" y="32" width="12" height="36" rx="1.5" fill="#1a1e23"/>
      <path d="M58 34h12a3 3 0 0 1 3 3v26a3 3 0 0 1-3 3H58z" fill="#aeb5bd" stroke="#6b737c" stroke-width="1.2"/>
      <path d="M73 44c9 0 12 6 12 14" stroke="#1d1f22" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="M18 50h12M25 44l6 6-6 6" stroke="#2b7bff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` },
  { key: 'interphone', cat: 'acces', name: 'Interphone', code: 'IP',
    svg: `<defs>${MG}</defs><rect x="28" y="5" width="44" height="90" rx="6" fill="#000" opacity=".22" transform="translate(2 2)"/>
      <rect x="28" y="5" width="44" height="90" rx="6" fill="url(#m)" stroke="#6c747d" stroke-width="1.2"/>
      <rect x="34" y="11" width="32" height="22" rx="3" fill="#0e1115"/>${LENS(50, 22, 6.5)}
      <g stroke="#4c545d" stroke-width="2" stroke-linecap="round"><path d="M38 40h24M38 45h24M38 50h24"/></g>
      <rect x="34" y="58" width="32" height="12" rx="2" fill="#fff" stroke="#8a929b"/><path d="M38 64h16" stroke="#7b838c" stroke-width="1.6"/>
      <circle cx="50" cy="82" r="6.5" fill="#dfe4e9" stroke="#6c747d" stroke-width="1.4"/><circle cx="50" cy="82" r="3" fill="#2b7bff"/>` },
  { key: 'barriere', cat: 'acces', name: 'Barrière levante', code: 'BL',
    svg: `<rect x="12" y="38" width="22" height="54" rx="3" fill="#f08a1c" stroke="#a85a06" stroke-width="1.2"/>
      <rect x="15" y="54" width="16" height="12" rx="1.5" fill="#fff" opacity=".3"/>
      <rect x="7" y="90" width="32" height="5" rx="1" fill="#6b727a"/>
      <rect x="20" y="33" width="6" height="5" fill="#6b727a"/><circle cx="23" cy="28" r="6" fill="#ffb020" stroke="#a87400" stroke-width="1.2"/><circle cx="21" cy="26" r="1.8" fill="#fff" opacity=".7"/>
      <g transform="rotate(-9 24 46)"><rect x="22" y="42" width="74" height="8" rx="3" fill="#fff" stroke="#9aa1a9"/>
      <rect x="32" y="42" width="10" height="8" fill="#e5281c"/><rect x="52" y="42" width="10" height="8" fill="#e5281c"/><rect x="72" y="42" width="10" height="8" fill="#e5281c"/></g>
      <circle cx="24" cy="46" r="5.5" fill="#4a5059" stroke="#22262b" stroke-width="1.2"/>` },
  { key: 'cam_dome', cat: 'video', name: 'Caméra dôme', code: 'CD',
    svg: `<defs>${WG}<radialGradient id="d" cx=".38" cy=".25"><stop offset="0" stop-color="#77849a"/><stop offset=".6" stop-color="#1c222b"/><stop offset="1" stop-color="#07090c"/></radialGradient></defs>
      <ellipse cx="50" cy="34" rx="40" ry="13" fill="url(#w)" stroke="#9aa2ab" stroke-width="1.2"/>
      <path d="M10 34v8c0 7 18 13 40 13s40-6 40-13v-8c0 7-18 13-40 13S10 41 10 34z" fill="#d3d9df" stroke="#9aa2ab" stroke-width="1.2"/>
      <path d="M21 51a29 34 0 0 0 58 0c-7 3-17 4.5-29 4.5S28 54 21 51z" fill="url(#d)"/>
      ${LENS(50, 68, 8)}<path d="M29 60c2 8 7 14 13 18" stroke="#fff" stroke-opacity=".28" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  { key: 'cam_tube', cat: 'video', name: 'Caméra tube', code: 'CT',
    svg: `<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#bfc6ce"/></linearGradient></defs>
      <rect x="6" y="12" width="10" height="36" rx="2" fill="#cfd5db" stroke="#959da6"/>
      <path d="M16 30h14l9 13" stroke="#aab1b9" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="24" y="40" width="64" height="30" rx="8" fill="url(#w)" stroke="#8f979f" stroke-width="1.2"/>
      <path d="M22 41h71v-4a5 5 0 0 0-5-5H28a6 6 0 0 0-6 6z" fill="#edf0f3" stroke="#8f979f" stroke-width="1.2"/>
      <rect x="71" y="42.5" width="17" height="25" rx="6" fill="#12161b"/>${LENS(80, 55, 6.5)}
      <circle cx="32" cy="62" r="1.8" fill="#2bd46a"/>` },
  { key: 'nvr', cat: 'video', name: 'Enregistreur', code: 'NVR',
    svg: `<defs>${DG}</defs><rect x="8" y="34" width="84" height="30" rx="4" fill="#000" opacity=".2" transform="translate(2 3)"/>
      <rect x="8" y="34" width="84" height="30" rx="4" fill="url(#b)" stroke="#0a0c0e" stroke-width="1.2"/>
      <path d="M12 38.5h76" stroke="#fff" stroke-opacity=".2" stroke-width="1.5"/>
      <rect x="14" y="44" width="30" height="12" rx="1.5" fill="#0b0e12" stroke="#2c333c"/><path d="M17 48h24M17 52h24" stroke="#39424d" stroke-width="1.2"/>
      <circle cx="54" cy="50" r="2.2" fill="#2bd46a"/><circle cx="62" cy="50" r="2.2" fill="#2b7bff"/><circle cx="70" cy="50" r="2.4" fill="#ff3b30"/>
      <rect x="77" y="45" width="9" height="10" rx="1.5" fill="#20262e" stroke="#4a5360"/>
      <rect x="16" y="64" width="10" height="4" rx="1" fill="#0a0c0e"/><rect x="74" y="64" width="10" height="4" rx="1" fill="#0a0c0e"/>` },
  { key: 'switch', cat: 'reseau', name: 'Switch', code: 'SW',
    svg: `<defs>${DG}</defs><rect x="5" y="34" width="90" height="30" rx="3" fill="#000" opacity=".2" transform="translate(2 3)"/>
      <rect x="5" y="34" width="90" height="30" rx="3" fill="url(#b)" stroke="#12161a" stroke-width="1.2"/>
      <g fill="#0c0f13" stroke="#8b96a2" stroke-width=".8">${ports(40)}${ports(51)}</g>
      <rect x="81" y="40" width="9" height="17" rx="1" fill="#141920" stroke="#8b96a2" stroke-width=".8"/>
      <circle cx="85.5" cy="60.5" r="1.3" fill="#2bd46a"/><path d="M8 37.5h84" stroke="#fff" stroke-opacity=".16" stroke-width="1.2"/>` },
  { key: 'baie', cat: 'reseau', name: 'Baie', code: 'B',
    svg: `<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#434b55"/><stop offset="1" stop-color="#171b20"/></linearGradient></defs>
      <rect x="24" y="4" width="52" height="90" rx="3" fill="#000" opacity=".2" transform="translate(2 2)"/>
      <rect x="24" y="4" width="52" height="90" rx="3" fill="url(#b)" stroke="#0b0d10" stroke-width="1.2"/>
      <rect x="29" y="9" width="42" height="79" rx="1.5" fill="#0d1116" stroke="#4a535e"/>${rows}
      <rect x="28" y="94" width="8" height="3" fill="#0b0d10"/><rect x="64" y="94" width="8" height="3" fill="#0b0d10"/>` },
  { key: 'wifi', cat: 'reseau', name: 'Borne Wi-Fi', code: 'W',
    svg: `<defs><radialGradient id="w" cx=".4" cy=".35"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cdd3da"/></radialGradient></defs>
      <circle cx="50" cy="50" r="38" fill="#000" opacity=".16" transform="translate(2 3)"/>
      <circle cx="50" cy="50" r="38" fill="url(#w)" stroke="#9aa2ab" stroke-width="1.2"/>
      <circle cx="50" cy="50" r="17" fill="none" stroke="#3d8bff" stroke-width="2.6"/>
      <circle cx="50" cy="50" r="13" fill="#f3f5f7" stroke="#c0c7ce"/>
      <path d="M41.5 48.5a12 12 0 0 1 17 0M45 52a7.5 7.5 0 0 1 10 0" stroke="#6f7984" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="50" cy="55.5" r="1.7" fill="#6f7984"/>` },
  { key: 'rj45', cat: 'reseau', name: 'Prise RJ45', code: 'RJ',
    svg: `<defs>${WG}</defs><rect x="14" y="14" width="72" height="72" rx="7" fill="#000" opacity=".18" transform="translate(2 2)"/>
      <rect x="14" y="14" width="72" height="72" rx="7" fill="url(#w)" stroke="#a5acb4" stroke-width="1.2"/>
      <rect x="21" y="21" width="58" height="58" rx="3" fill="none" stroke="#c3c9d0"/>${sock(27)}${sock(53)}
      <path d="M30 72h14M56 72h14" stroke="#8b939c" stroke-width="1.6"/>` },
  { key: 'alim', cat: 'reseau', name: 'Alimentation', code: 'AL',
    svg: `<defs>${WG}</defs><rect x="14" y="10" width="72" height="80" rx="5" fill="#000" opacity=".18" transform="translate(2 2)"/>
      <rect x="14" y="10" width="72" height="80" rx="5" fill="url(#w)" stroke="#878f98" stroke-width="1.3"/>
      <rect x="20" y="16" width="60" height="68" rx="2.5" fill="none" stroke="#a9b0b8"/>
      <path d="M52 24L36 51h11l-5 23 20-31H51z" fill="#ffc21f" stroke="#a87400" stroke-width="1.4" stroke-linejoin="round"/>
      <circle cx="72" cy="24" r="2.6" fill="#2bd46a"/><circle cx="27" cy="77" r="2.4" fill="#8d949c"/>` },
  { key: 'onduleur', cat: 'reseau', name: 'Onduleur', code: 'OND',
    svg: `<defs>${DG}</defs><rect x="28" y="8" width="44" height="84" rx="5" fill="#000" opacity=".2" transform="translate(2 2)"/>
      <rect x="28" y="8" width="44" height="84" rx="5" fill="url(#b)" stroke="#0a0c0e" stroke-width="1.2"/>
      <rect x="35" y="16" width="30" height="18" rx="2" fill="#9fe8c4"/><path d="M39 22h10M39 28h20" stroke="#2c6b4d" stroke-width="2"/>
      <circle cx="50" cy="47" r="5.5" fill="#20262e" stroke="#5a6470" stroke-width="1.4"/><path d="M50 43.5v3.5" stroke="#2bd46a" stroke-width="1.8" stroke-linecap="round"/>
      <g stroke="#39424c" stroke-width="2" stroke-linecap="round"><path d="M36 62h28M36 68h28M36 74h28M36 80h28"/></g>` },
];

export const CATS = [
  { key: 'acces', name: "Contrôle d'accès" },
  { key: 'video', name: 'Vidéo' },
  { key: 'alarme', name: 'Alarme' },
  { key: 'reseau', name: 'Réseau / énergie' },
  { key: 'perso', name: 'Mes icônes' },
];
const ORDER = ['lecteur', 'clavier', 'eden', 'ventouse', 'gache', 'bp', 'bbg', 'interphone', 'barriere', 'cam_dome', 'cam_tube', 'nvr', 'ir', 'contact', 'sirene', 'centrale', 'switch', 'baie', 'wifi', 'rj45', 'alim', 'onduleur'];
export const SYMBOLS = [...BASE, ...EXTRA].sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));
export const svgUrl = inner => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">${inner}</svg>`);
