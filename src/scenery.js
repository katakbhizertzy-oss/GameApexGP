// v15: pohon dari model GLB (models/scenery/*.glb, daftar per sirkuit di models/scenery/trees.json).
// preloadTrees() dipanggil SEKALI sebelum buildArena pertama (main.js); semua GLB dimuat async + di-cache, gagal/hilang = diam-diam pakai pohon prosedural lama.
// Tiap GLB dinormalkan: pivot tengah-bawah batang (min Y = 0, X/Z di tengah), skala seragam ke tinggi 1 m (tinggi sirkuit dikalikan per-instance, lihat arena.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { parseConfig, uniqueFiles, resolveVariants, normalizeBounds } from './scenery-core.js';
export { matSpec, triScale } from './scenery-core.js';

const BASE_ = String(window.APEX_ASSET_BASE || '').trim().replace(/\/*$/, '/'), DIR = 'models/scenery/', CFG_URL = (BASE_.length > 1 ? BASE_ + 'scenery/' : DIR) + 'trees.json', VER = 67, S = { cfg: null, files: new Map(), promise: null, loader: null };
const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });

function extract(gltf) { // -> {parts:[{geo,map,color,leaf,alphaTest,doubleSided}], tris}
  const root = gltf.scene; root.updateMatrixWorld(true); const ms = [];
  root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) ms.push(o); });
  if (!ms.length) throw new Error('tanpa mesh');
  const parts = ms.map(m => { const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    g.morphAttributes = {}; if (!g.attributes.normal) g.computeVertexNormals(); const src = Array.isArray(m.material) ? m.material[0] : m.material; return { g, src }; });
  const nb = normalizeBounds(parts.map(p => p.g.attributes.position.array)); if (!nb) throw new Error('bbox tidak valid'); let tris = 0; const s = 1 / nb.h;
  const out = parts.map(({ g, src }) => { g.translate(-nb.cx, -nb.y0, -nb.cz); g.scale(s, s, s); g.computeBoundingSphere(); tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    const map = src.map || null; if (map) map.anisotropy = 4; const c = src.color || { r: 1, g: 1, b: 1 };
    return { geo: g, map, color: [c.r, c.g, c.b], leaf: src.alphaTest > 0 || !!src.transparent, alphaTest: src.alphaTest || 0, doubleSided: src.side === THREE.DoubleSide }; });
  return { parts: out, tris: Math.round(tris) };
}

async function loadOne(file, ms) {
  const url = DIR + file + '?v=' + VER;
  const gltf = await withTimeout(new Promise((ok, fail) => (S.loader || (S.loader = new GLTFLoader())).load(url, ok, undefined, fail)), ms);
  return extract(gltf);
}

// Muat config + semua GLB yang dipakai. TIDAK PERNAH melempar galat (gagal = fallback prosedural). onProgress(0..1) opsional.
export function preloadTrees(onProgress, opts = {}) {
  if (S.promise) return S.promise;
  S.promise = (async () => {
    try {
      const j = opts.config !== undefined ? opts.config : await withTimeout(fetch(CFG_URL + '?v=' + VER, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }), 8000);
      S.cfg = parseConfig(j);
    } catch (e) { S.cfg = null; console.warn('[scenery] trees.json tidak bisa dibaca, pohon prosedural dipakai:', e && e.message); return { ok: 0, failed: 0 }; }
    const files = uniqueFiles(S.cfg); let done = 0, ok = 0, bad = 0, i = 0; const ms = S.cfg ? S.cfg.settings.timeoutMs : 20000;
    const worker = async () => { while (i < files.length) { const f = files[i++];
      try { const r = await (opts.loader ? opts.loader(f) : loadOne(f, ms)); S.files.set(f, { ok: true, parts: r.parts, tris: r.tris }); ok++; }
      catch (e) { S.files.set(f, { ok: false, why: String(e && e.message || e) }); bad++; console.warn('[scenery] gagal memuat', f, '->', e && e.message); }
      done++; if (onProgress) try { onProgress(done / files.length); } catch (e) { } } };
    await Promise.all([worker(), worker(), worker()]);
    return { ok, failed: bad };
  })().catch(e => { S.cfg = null; return { ok: 0, failed: 0 }; });
  return S.promise;
}

// -> { variants:[{kind:'glb',file,parts,tris,weight,height} | {kind:'proc',type,weight}], settings } atau null (= pakai daftar pohon lama persis).
export function treeVariants(themeId, oldTrees) {
  try { if (!S.cfg) return null; const v = resolveVariants(S.cfg, themeId, S.files, oldTrees); if (!v) return null;
    for (const x of v) if (x.kind === 'glb') { const f = S.files.get(x.file); x.parts = f.parts; x.tris = f.tris; } return { variants: v, settings: S.cfg.settings };
  } catch (e) { return null; }
}
export const sceneryReport = () => ({ cfg: !!S.cfg, files: [...S.files].map(([f, s]) => ({ file: f, ok: s.ok, tris: s.tris, why: s.why })) });
