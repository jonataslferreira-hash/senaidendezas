// Câmera dos modelos 3D por dispositivo: cada pessoa vê o modelo no ângulo
// em que deixou no aparelho dela, inclusive ao passar de slide. Nada é
// sincronizado entre aparelhos — cada um guarda a própria posição da câmera.
const STORAGE_KEY = 'sl-model-camera-v1';
let cache = null;
let writeTimer = null;

function readAll() {
  if (cache) return cache;
  cache = {};
  try {
    if (typeof localStorage !== 'undefined') {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (parsed && typeof parsed === 'object') cache = parsed;
    }
  } catch { cache = {}; }
  return cache;
}

export function modelCameraKey(element) {
  if (!element) return '';
  if (element.type && element.type !== 'model') return '';
  if (element.model === 'custom') {
    const custom = element.customModel || {};
    const id = custom.assetId || (String(custom.name || 'model') + ':' + String(custom.data?.length || 0));
    return 'custom:' + id;
  }
  return 'builtin:' + (element.model || 'ssd');
}

export function loadModelCamera(key) {
  if (!key) return null;
  const entry = readAll()[key];
  if (!entry || !Number.isFinite(entry.px) || !Number.isFinite(entry.py) || !Number.isFinite(entry.pz) || !Number.isFinite(entry.tx) || !Number.isFinite(entry.ty) || !Number.isFinite(entry.tz)) return null;
  return { position: [entry.px, entry.py, entry.pz], target: [entry.tx, entry.ty, entry.tz] };
}

export function saveModelCamera(key, position, target) {
  if (!key || !position || !target) return;
  const all = readAll();
  all[key] = { px: position.x, py: position.y, pz: position.z, tx: target.x, ty: target.y, tz: target.z, t: Date.now() };
  const entries = Object.entries(all);
  if (entries.length > 80) {
    entries.sort((a, b) => (b[1].t || 0) - (a[1].t || 0));
    cache = Object.fromEntries(entries.slice(0, 60));
  } else {
    cache = all;
  }
  if (typeof localStorage === 'undefined') return;
  clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cache)); } catch { /* quota ou modo privado: mantém em memória */ }
  }, 150);
}
