// v15: logika murni (tanpa three.js) untuk pohon GLB: validasi trees.json, pemilihan varian + fallback, normalisasi pivot/tinggi, spesifikasi material, anggaran segitiga.
// Dipisah dari scenery.js supaya bisa diuji di Node tanpa GPU (tests/scenery-test.mjs).
export const PROC_KINDS = ['pine', 'broad', 'blossom', 'cedar', 'umbrella', 'cypress', 'palm', 'acacia', 'scrub'];
export const TYPE_HEIGHT = { pine: 15, conifer: 15, cedar: 15, columnar: 12, cypress: 12, broad: 11, broadleaf: 11, umbrella: 11, tropical: 16, flowering: 8, blossom: 8, acacia: 8, palm: 11, bush: 1.5, scrub: 1.5 };
const num = (v, d, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };

export function parseConfig(j) {
  if (!j || typeof j !== 'object' || !j.circuits || typeof j.circuits !== 'object') return null;
  const s = j.settings || {}, settings = { triBudget: num(s.triBudget, 0, 0, 1e9), maxTrisPerTree: num(s.maxTrisPerTree, 12000, 100, 1e6), timeoutMs: num(s.timeoutMs, 20000, 1000, 120000), nightDarken: num(s.nightDarken, .5, .05, 1), allowProcedural: s.allowProcedural === true };
  const circuits = {};
  for (const [id, list] of Object.entries(j.circuits)) {
    if (!Array.isArray(list)) continue; const out = [];
    for (const e of list.slice(0, 8)) {
      if (!e || typeof e !== 'object') continue; const w = +e.weight; if (!(w > 0)) continue;
      const files = (Array.isArray(e.file) ? e.file : e.file ? [e.file] : []).filter(f => typeof f === 'string' && /^[\w.\-]+\.glb$/i.test(f));
      if (!files.length) { if (settings.allowProcedural && PROC_KINDS.includes(e.proc)) out.push({ proc: e.proc, weight: w }); continue; } // v16: entri prosedural diabaikan kecuali allowProcedural=true
      const dh = TYPE_HEIGHT[e.type] || 11, hs = files.map((_, i) => num(Array.isArray(e.height) ? e.height[i] : e.height, dh, .3, 80)); // height: angka (semua berkas) atau daftar per berkas
      out.push({ files, weight: w, heights: hs, height: hs[0], type: String(e.type || ''), fallback: settings.allowProcedural && PROC_KINDS.includes(e.fallback) ? e.fallback : null });
    }
    if (out.length) circuits[id] = out;
  }
  return { settings, circuits };
}
export const uniqueFiles = cfg => { const s = new Set(); if (cfg) for (const l of Object.values(cfg.circuits)) for (const e of l) for (const f of e.files || []) s.add(f); return [...s]; };

// state: Map(file -> {ok, tris}). v16: berkas gagal TIDAK diganti pohon prosedural; bobotnya dibagi ke model GLB lain di sirkuit yang sama.
// Prosedural hanya sisa terakhir (return null -> daftar `trees` lama di themes.js) bila TIDAK ADA satu pun GLB sirkuit itu yang berhasil dimuat, supaya sirkuit tidak kosong.
export function resolveVariants(cfg, themeId, state, oldTrees) {
  const list = cfg && cfg.circuits[themeId]; if (!list) return null; const out = []; let glb = 0, okW = 0, badW = 0;
  for (const e of list) {
    if (e.proc) { out.push({ kind: 'proc', type: e.proc, weight: e.weight }); continue; }
    const w = e.weight / e.files.length;
    e.files.forEach((f, i) => { const s = state.get(f);
      if (s && s.ok && s.tris <= cfg.settings.maxTrisPerTree) { out.push({ kind: 'glb', file: f, weight: w, height: e.heights ? e.heights[i] : e.height }); glb++; okW += w; }
      else if (e.fallback) out.push({ kind: 'proc', type: e.fallback, weight: w, failed: f });
      else badW += w; });
  }
  if (!glb) return null;
  if (badW > 0) { const k = (okW + badW) / okW; for (const v of out) if (v.kind === 'glb') v.weight *= k; }
  return out;
}

// pos = daftar Float32Array xyz (sudah di ruang dunia). Pivot = tengah-bawah (pusat bbox simpul 4% terbawah), min Y -> 0, tinggi -> 1.
export function normalizeBounds(pos, tol = .04) {
  let y0 = Infinity, y1 = -Infinity; for (const a of pos) for (let i = 1; i < a.length; i += 3) { if (a[i] < y0) y0 = a[i]; if (a[i] > y1) y1 = a[i]; }
  const h = y1 - y0; if (!(h > 1e-9) || !Number.isFinite(h)) return null;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, lim = y0 + tol * h;
  for (const a of pos) for (let i = 0; i < a.length; i += 3) if (a[i + 1] <= lim) { if (a[i] < x0) x0 = a[i]; if (a[i] > x1) x1 = a[i]; if (a[i + 2] < z0) z0 = a[i + 2]; if (a[i + 2] > z1) z1 = a[i + 2]; }
  return { cx: (x0 + x1) / 2, y0, cz: (z0 + z1) / 2, h };
}

// part: {color:[r,g,b], leaf, alphaTest, doubleSided}. Jalur aman: MeshStandardMaterial polos (tanpa clearcoat/normal map/emissive). Malam: gelap, tidak bercahaya.
export function matSpec(part, night, darken = .5) {
  const f = night ? darken : 1, c = part.color || [1, 1, 1];
  return { color: [c[0] * f, c[1] * f, c[2] * f], roughness: 1, metalness: 0, leaf: !!part.leaf, alphaTest: part.leaf ? (part.alphaTest > 0 ? part.alphaTest : .4) : 0, side: part.leaf || part.doubleSided ? 'double' : 'front' };
}
export const triScale = (tris, budget) => budget > 0 && tris > budget ? budget / tris : 1;
