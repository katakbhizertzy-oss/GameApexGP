// APEX GP — LIVERY SENDIRI (gambar UV penuh)   |  ditambahkan oleh @Zakhwaz
// Pemain bisa mengunggah gambar livery lengkap (tekstur UV bodi, seperti template komunitas) dan otomatis ditempel ke seluruh mobil.
// - Gambar disimpan di IndexedDB perangkat (per mobil), diperkecil otomatis agar HP tidak kehabisan memori.
// - Hanya mobil PEMAIN yang berubah (materi bodi hasil klon Livery Studio); lawan dan model asli tidak tersentuh.
// - Stiker/teks/pena di Livery Studio tetap bisa ditumpuk di atas gambar unggahan.
// - Tersedia unduhan "Template garis UV" dan "Tekstur asli" supaya mudah dilukis (Photopea, Canva, AI gambar, dll).
import * as THREE from 'three';

const DB = 'apexgp-livery', ST = 'wraps', LS = 'apex-livery-wrap';
const MAXS = () => ((typeof navigator !== 'undefined' && navigator.deviceMemory) || 4) >= 6 ? 4096 : 2048;
const SKIP = /^(W_|STEER)/;

// ---------- meta (kecil) di localStorage: { [carId]: { id, name, w, h, t, on, alpha } } ----------
let META = {}; try { const o = JSON.parse(localStorage.getItem(LS) || '{}'); if (o && typeof o === 'object') META = o; } catch (e) { }
const saveMeta = () => { try { localStorage.setItem(LS, JSON.stringify(META)); } catch (e) { } };
const okId = s => typeof s === 'string' && /^wr[a-z0-9]{3,14}$/.test(s);
// v124: daftar panel yang dibalik (cermin): [x, y, lebar, tinggi, 'h'|'v'] dalam koordinat 0..1 pada gambar unggahan
const cleanFl = a => Array.isArray(a) ? a.filter(r => Array.isArray(r) && r.length === 5 && r.slice(0, 4).every(Number.isFinite) && (r[4] === 'h' || r[4] === 'v') && r[2] > 0.002 && r[3] > 0.002).slice(0, 40).map(r => { const x = Math.max(0, Math.min(1, r[0])), y = Math.max(0, Math.min(1, r[1])); return [x, y, Math.min(1 - x, r[2]), Math.min(1 - y, r[3]), r[4]]; }) : [];
for (const k of Object.keys(META)) { const m = META[k]; if (!m || !okId(m.id)) delete META[k]; else m.fl = cleanFl(m.fl); }
export const getWrap = carId => META[carId] || null;
export const activeWrap = carId => { const m = META[carId]; return m && m.on ? m : null; };

// ---------- penyimpanan gambar: IndexedDB (cadangan: memori sesi) ----------
const MEM = new Map(); let dbp = null;
const idb = () => dbp || (dbp = new Promise((ok, err) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => ok(r.result); r.onerror = () => err(r.error); } catch (e) { err(e); } }).catch(() => null));
async function idbPut(k, v) { const db = await idb(); if (!db) { MEM.set(k, v); return false; } return new Promise(ok => { try { const tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).put(v, k); tx.oncomplete = () => ok(true); tx.onerror = tx.onabort = () => { MEM.set(k, v); ok(false); }; } catch (e) { MEM.set(k, v); ok(false); } }); }
async function idbGet(k) { if (MEM.has(k)) return MEM.get(k); const db = await idb(); if (!db) return null; return new Promise(ok => { try { const r = db.transaction(ST).objectStore(ST).get(k); r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null); } catch (e) { ok(null); } }); }
async function idbDel(k) { MEM.delete(k); const db = await idb(); if (!db) return; return new Promise(ok => { try { const tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).delete(k); tx.oncomplete = tx.onerror = tx.onabort = () => ok(); } catch (e) { ok(); } }); }

// ---------- membaca gambar unggahan ----------
async function decode(file) {
  try { return await createImageBitmap(file); } catch (e) { }
  const url = URL.createObjectURL(file); try { const im = new Image(); await new Promise((ok, err) => { im.onload = ok; im.onerror = () => err(new Error('Format gambar tidak didukung browser (pakai PNG/JPG/WebP)')); im.src = url; }); return im; } finally { URL.revokeObjectURL(url); }
}
const toBlob = (cv, type, q) => new Promise(ok => cv.toBlob(b => ok(b), type, q));
async function prepare(file) {
  if (!file || !/^image\//.test(file.type || '') && !/\.(png|jpe?g|webp)$/i.test(file.name || '')) throw new Error('Pilih file gambar PNG/JPG/WebP. (TGA/DDS/PSD: ubah dulu ke PNG, mis. lewat Photopea)');
  if (file.size > 60 * 1024 * 1024) throw new Error('Gambar terlalu besar (maks 60 MB)');
  const im = await decode(file), W0 = im.width || im.naturalWidth, H0 = im.height || im.naturalHeight; if (!W0 || !H0) throw new Error('Gambar kosong');
  const s = Math.min(1, MAXS() / Math.max(W0, H0)), w = Math.max(16, Math.round(W0 * s)), h = Math.max(16, Math.round(H0 * s));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h); if (im.close) im.close();
  // ada piksel transparan? (nanti dilapisi di atas tekstur asli supaya area kosong tidak jadi hitam)
  let alpha = false; try { const st = Math.max(1, Math.floor(Math.sqrt(w * h / 90000))); const d = g.getImageData(0, 0, w, h).data; for (let y = 0; y < h && !alpha; y += st) for (let x = 0; x < w; x += st) if (d[(y * w + x) * 4 + 3] < 250) { alpha = true; break; } } catch (e) { }
  let blob = null; if (Math.max(w, h) > 2048) { blob = await toBlob(cv, 'image/webp', 0.97); if (blob && blob.type !== 'image/webp') blob = null; } // ≤2048 px: PNG (tanpa kehilangan); lebih besar: WebP kualitas tinggi
  if (!blob) blob = await toBlob(cv, 'image/png');
  if (!blob) throw new Error('Gagal memproses gambar');
  return { blob, w, h, alpha, scaled: s < 1, ow: W0, oh: H0 };
}

// ---------- API simpan / hapus ----------
export async function setWrapFromFile(carId, file) {
  const p = await prepare(file), id = 'wr' + Date.now().toString(36) + Math.floor(Math.random() * 36 * 36).toString(36).padStart(2, '0'), old = META[carId];
  await idbPut(id, p.blob);
  META[carId] = { id, name: String(file.name || 'livery').replace(/\.[a-z0-9]+$/i, '').slice(0, 28), w: p.w, h: p.h, t: old ? old.t | 0 : 0, on: true, alpha: p.alpha, fl: [] };
  saveMeta(); if (old && old.id !== id) await dropBlobIfUnused(old.id); purgeCache(); return Object.assign({ scaled: p.scaled, ow: p.ow, oh: p.oh }, META[carId]);
}
export function setOn(carId, on) { if (META[carId]) { META[carId].on = !!on; saveMeta(); } }
export function setTarget(carId, t) { if (META[carId]) { META[carId].t = Math.max(0, t | 0); saveMeta(); } }
export async function removeWrap(carId) { const m = META[carId]; if (!m) return; delete META[carId]; saveMeta(); await dropBlobIfUnused(m.id); purgeCache(); }
async function dropBlobIfUnused(id) { if (Object.values(META).some(m => m.id === id)) return; await idbDel(id); }

// ---------- cache gambar & tekstur (hanya satu livery aktif di memori) ----------
let CUR = null; // { id, canvasP, tex: Map(origUuid -> Texture) }
function purgeCache() { if (CUR) { CUR.tex.forEach(t => { try { t.dispose(); } catch (e) { } }); CUR = null; } }
async function loadCanvas(id) {
  if (CUR && CUR.id === id) return CUR.canvasP;
  purgeCache(); const p = (async () => { const blob = await idbGet(id); if (!blob) return null; const im = await decode(blob); const cv = document.createElement('canvas'); cv.width = im.width || im.naturalWidth; cv.height = im.height || im.naturalHeight; cv.getContext('2d').drawImage(im, 0, 0); if (im.close) im.close(); return cv; })();
  CUR = { id, canvasP: p, tex: new Map() }; p.then(c => { if (!c && CUR && CUR.id === id) CUR = null; }); return p;
}

// ---------- v124: balik (cermin) panel tertentu pada gambar unggahan ----------
// Peta UV model F1 mencerminkan sebagian panel (mis. sisi kanan), jadi tulisan yang digambar normal di panel itu tampil terbalik di mobil.
function flipCanvas(src, fl) {
  const cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; const g = cv.getContext('2d'); g.drawImage(src, 0, 0);
  for (const [nx, ny, nw, nh, ax] of fl) {
    const x = Math.floor(nx * cv.width), y = Math.floor(ny * cv.height), w = Math.min(cv.width - x, Math.ceil(nw * cv.width)), h = Math.min(cv.height - y, Math.ceil(nh * cv.height)); if (w < 1 || h < 1) continue;
    const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').drawImage(cv, x, y, w, h, 0, 0, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.clearRect(x, y, w, h);
    if (ax === 'h') { g.translate(x + w, y); g.scale(-1, 1); } else { g.translate(x, y + h); g.scale(1, -1); }
    g.drawImage(t, 0, 0); g.restore();
  }
  return cv;
}
export const getFlips = carId => { const m = META[carId]; return m ? cleanFl(m.fl) : []; };
export function addFlip(carId, r, ax) { const m = META[carId]; if (!m) return false; const fl = cleanFl(m.fl); fl.push([r[0], r[1], r[2], r[3], ax === 'v' ? 'v' : 'h']); m.fl = cleanFl(fl); saveMeta(); purgeCache(); return true; }
export function undoFlip(carId) { const m = META[carId]; if (!m) return; const fl = cleanFl(m.fl); fl.pop(); m.fl = fl; saveMeta(); purgeCache(); }
export function clearFlips(carId) { const m = META[carId]; if (!m) return; m.fl = []; saveMeta(); purgeCache(); }
// gambar unggahan setelah semua pembalikan (untuk pratinjau di editor)
export async function previewCanvas(carId) {
  const m = META[carId]; if (!m) return null; const up = await loadCanvas(m.id); if (!up) return null; const fl = cleanFl(m.fl); if (!fl.length) return up;
  if (CUR && CUR.id === m.id) { if (!CUR.fc) CUR.fc = flipCanvas(up, fl); return CUR.fc; } return flipCanvas(up, fl);
}

// ---------- mencari tekstur bodi pada visual mobil (materi hasil klon Livery Studio: userData.lv === 1) ----------
const underSkip = (o, root) => { for (let n = o; n && n !== root; n = n.parent) if (SKIP.test(n.name || '')) return true; return false; };
export function groups(root) {
  const map = new Map(); if (!root || !root.traverse) return [];
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || underSkip(o, root)) return; const arr = Array.isArray(o.material) ? o.material : [o.material], g = o.geometry;
    const tris = g.index ? g.index.count / 3 : g.attributes && g.attributes.position ? g.attributes.position.count / 3 : 0;
    for (const m of arr) {
      if (!m || !m.userData || m.userData.lv !== 1) continue; const orig = m.userData.lvOrigMap || m.map; if (!orig || !orig.image) continue;
      let e = map.get(orig.uuid); if (!e) map.set(orig.uuid, e = { tex: orig, mats: new Set(), meshes: [], tris: 0 }); e.mats.add(m); if (!e.meshes.includes(o)) { e.meshes.push(o); e.tris += tris; }
    }
  });
  return [...map.values()].sort((a, b) => b.tris - a.tris);
}
const imgSize = im => ({ w: im.width || im.naturalWidth || im.videoWidth || 0, h: im.height || im.naturalHeight || im.videoHeight || 0 });
export function listTargets(vis) { return groups(vis && vis.root).map((g, i) => { const s = imgSize(g.tex.image); return { i, w: s.w, h: s.h, tris: Math.round(g.tris) }; }); }

function makeTexture(cv, orig) {
  const t = new THREE.Texture(cv); t.flipY = orig.flipY === undefined ? false : orig.flipY; t.colorSpace = orig.colorSpace || THREE.SRGBColorSpace; t.wrapS = orig.wrapS; t.wrapT = orig.wrapT; t.channel = orig.channel || 0;
  t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  try { if (orig.offset) t.offset.copy(orig.offset); if (orig.repeat) t.repeat.copy(orig.repeat); if (orig.center) t.center.copy(orig.center); t.rotation = orig.rotation || 0; } catch (e) { }
  t.needsUpdate = true; return t;
}
// komposit: gambar unggahan di atas tekstur asli (hanya bila ada piksel transparan)
function composite(up, orig) { const s = imgSize(orig.image), cv = document.createElement('canvas'); cv.width = up.width; cv.height = up.height; const g = cv.getContext('2d'); try { if (s.w) g.drawImage(orig.image, 0, 0, cv.width, cv.height); } catch (e) { } g.drawImage(up, 0, 0); return cv; }

// Pasang livery unggahan ke visual mobil pemain. Mengembalikan { ok, mismatch } (mismatch: rasio gambar beda dengan tekstur asli)
export async function attachWrap(vis, carId) {
  try {
    const meta = activeWrap(carId); if (!meta || !vis || !vis.root) return { ok: false };
    const gs = groups(vis.root); if (!gs.length) return { ok: false, why: 'Tekstur bodi tidak ditemukan' };
    const g = gs[Math.min(meta.t | 0, gs.length - 1)], up = await loadCanvas(meta.id); if (!up) return { ok: false, why: 'Gambar livery hilang (unggah ulang)' };
    if (!CUR || CUR.id !== meta.id) return { ok: false };
    const fl = cleanFl(meta.fl); if (fl.length && !CUR.fc) CUR.fc = flipCanvas(up, fl); const srcCv = fl.length ? CUR.fc : up;
    let tex = CUR.tex.get(g.tex.uuid); if (!tex) { tex = makeTexture(meta.alpha ? composite(srcCv, g.tex) : srcCv, g.tex); CUR.tex.set(g.tex.uuid, tex); }
    for (const m of g.mats) { if (!m.userData.lvOrigMap) m.userData.lvOrigMap = m.map; m.map = tex; m.userData.lvWrap = meta.id; }
    const o = imgSize(g.tex.image), ra = up.width / up.height, rb = o.w && o.h ? o.w / o.h : ra;
    return { ok: true, mismatch: Math.abs(ra / rb - 1) > 0.06 };
  } catch (e) { console.warn('livery wrap:', e); return { ok: false, why: String(e && e.message || e) }; }
}

// ---------- ekspor template ----------
function drawUV(g2, W, H, meshes, overlay) {
  if (!overlay) { g2.fillStyle = '#0b0d10'; g2.fillRect(0, 0, W, H); } g2.strokeStyle = overlay ? 'rgba(70,210,255,0.6)' : 'rgba(255,255,255,0.55)'; g2.lineWidth = Math.max(1, W / 2048); g2.lineJoin = 'round';
  let n = 0; g2.beginPath();
  for (const o of meshes) {
    const geo = o.geometry, uv = geo.attributes && geo.attributes.uv, idx = geo.index; if (!uv) continue; const cnt = idx ? idx.count : uv.count;
    for (let i = 0; i + 2 < cnt; i += 3) {
      const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2;
      g2.moveTo(uv.getX(a) * W, uv.getY(a) * H); g2.lineTo(uv.getX(b) * W, uv.getY(b) * H); g2.lineTo(uv.getX(c) * W, uv.getY(c) * H); g2.closePath();
      if (++n % 20000 === 0) { g2.stroke(); g2.beginPath(); }
    }
  }
  g2.stroke();
}
// garis UV transparan (untuk ditumpuk di atas gambar di editor balik-panel)
export function uvLines(vis, t, W, H) { const gs = groups(vis && vis.root); if (!gs.length) return null; const g = gs[Math.min(t | 0, gs.length - 1)], cv = document.createElement('canvas'); cv.width = W; cv.height = H; drawUV(cv.getContext('2d'), W, H, g.meshes, true); return cv; }
// kind: 'uv' (garis segitiga UV) | 'tex' (tekstur asli bodi). Mengembalikan Blob PNG.
export async function exportTemplate(vis, t, kind) {
  const gs = groups(vis && vis.root); if (!gs.length) throw new Error('Mobil belum siap (buka Garasi dulu)'); const g = gs[Math.min(t | 0, gs.length - 1)], s = imgSize(g.tex.image);
  const k = Math.min(1, 4096 / Math.max(s.w || 2048, s.h || 2048)), W = Math.round((s.w || 2048) * k), H = Math.round((s.h || 2048) * k), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g2 = cv.getContext('2d');
  if (kind === 'tex') { g2.drawImage(g.tex.image, 0, 0, W, H); } else drawUV(g2, W, H, g.meshes);
  const b = await toBlob(cv, 'image/png'); if (!b) throw new Error('Gagal membuat gambar'); return b;
}
export function download(blob, name) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 4000); }
