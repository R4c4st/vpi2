/* Capteurs : mémos vocaux (fonctionnent hors connexion) et adresse GPS */

let rec = null, stream = null, chunks = [], t0 = 0;

export const Recorder = {
  supported: !!(navigator.mediaDevices && window.MediaRecorder),
  get active() { return !!rec; },
  elapsed: () => rec ? (Date.now() - t0) / 1000 : 0,
  async start() {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    chunks = [];
    rec = new MediaRecorder(stream, { audioBitsPerSecond: 48000 });
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.start(1000);
    t0 = Date.now();
  },
  stop() {
    return new Promise(res => {
      if (!rec) return res(null);
      const r = rec, dur = (Date.now() - t0) / 1000;
      r.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: r.mimeType || 'audio/webm' });
        rec = null; stream = null; chunks = [];
        res(blob.size ? { blob, dur } : null);
      };
      r.stop();
    });
  },
  cancel() { if (rec) { const r = rec; r.onstop = null; try { r.stop(); } catch {} stream.getTracks().forEach(t => t.stop()); rec = null; stream = null; chunks = []; } },
};

/** Adresse postale à partir du GPS (géocodage OpenStreetMap). Renvoie '' si indisponible. */
export async function getAddress() {
  if (!navigator.geolocation || !navigator.onLine) return '';
  try {
    const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 }));
    const { latitude: la, longitude: lo } = pos.coords;
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${la}&lon=${lo}&accept-language=fr`);
    const j = await r.json(), a = j.address || {};
    const street = [a.house_number, a.road].filter(Boolean).join(' ');
    const city = [a.postcode, a.city || a.town || a.village || a.municipality].filter(Boolean).join(' ');
    return [street, city].filter(Boolean).join(', ') || j.display_name || '';
  } catch { return ''; }
}
