// APEX GP LITE: baca model .glb yang disimpan sebagai .glb.gz (kompresi lossless) + CACHE PERMANEN di perangkat.
// - Pertama kali: unduh .glb.gz dari server lalu simpan di Cache Storage browser.
// - Berikutnya: langsung dibaca dari perangkat (tanpa unduh lagi) -> loading jauh lebih cepat, juga di sirkuit besar.
// Dimuat paling awal oleh main.js. Semua GLTFLoader di game otomatis memakainya.
// Kalau kamu mengganti isi file model di server dengan nama & ?v= yang SAMA, naikkan CACHE_VER di bawah (atau ganti ?v=).
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
// v138: ALAMAT ASET JARAK JAUH. Isi window.APEX_ASSET_BASE di assets-config.js (mis. Hugging Face / Cloudflare R2) -> semua models/... diambil dari sana, bukan dari GitHub Pages.
const BASE = String(window.APEX_ASSET_BASE || '').trim().replace(/\/*$/, '/'), REMOTE = BASE.length > 1;
const remap = u => REMOTE && /^(\.\/)?models\//.test(u) ? BASE + u.replace(/^(\.\/)?models\//, '') : u;
const CACHE_VER = 3, CACHE_NAME = 'apexgp-glb-v' + CACHE_VER;
const orig = GLTFLoader.prototype.load;
// Ambil isi .glb (dari .glb.gz + cache permanen) sebagai ArrayBuffer mentah, untuk driver yang dirakit di game (drivers2.js).
export const fetchGlb = url => { const p = url.split(/[?#]/)[0], r = remap(p), far = r !== p; return getGz((far ? r : p) + '.gz', far ? 'omit' : 'same-origin').then(inflate); };
let cachePromise = null;
const openCache = () => cachePromise || (cachePromise = (typeof caches !== 'undefined' ? caches.open(CACHE_NAME) : Promise.reject(new Error('no cache'))).catch(() => null));
try { if (typeof caches !== 'undefined') caches.keys().then(ks => ks.forEach(k => { if (k.startsWith('apexgp-glb-v') && k !== CACHE_NAME) caches.delete(k); })).catch(() => { }); } catch (e) { }
async function inflate(buf) {
  const u = new Uint8Array(buf);
  if (u[0] === 0x1f && u[1] === 0x8b) { // masih gzip -> buka
    if (typeof DecompressionStream === 'undefined') throw new Error('DecompressionStream tidak ada');
    const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(s).arrayBuffer();
  }
  return buf; // server sudah membuka gzip sendiri (Content-Encoding) -> langsung pakai
}
async function getGz(url, cred, onProgress) {
  const c = await openCache(), req = new Request(url);
  if (c) { try { const hit = await c.match(req); if (hit) return await hit.arrayBuffer(); } catch (e) { } }
  const r = await fetch(url, { credentials: cred });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = +r.headers.get('content-length') || 0;
  let buf;
  if (onProgress && total && r.body && r.body.getReader) { const rd = r.body.getReader(), parts = []; let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress({ loaded: got, total }); } const all = new Uint8Array(got); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } buf = all.buffer; }
  else buf = await r.arrayBuffer();
  if (c) { try { await c.put(req, new Response(buf, { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) { } } // gagal simpan (kuota penuh) = abaikan
  return buf;
}
GLTFLoader.prototype.load = function (url, onLoad, onProgress, onError) {
  if (typeof url !== 'string' || !/\.glb(\?|#|$)/i.test(url)) return orig.call(this, url, onLoad, onProgress, onError);
  const self = this, mgr = this.manager || { itemStart() { }, itemEnd() { }, itemError() { }, resolveURL: u => u }, full = (this.path || '') + url, m = full.match(/^([^?#]*)(.*)$/);
  mgr.itemStart(full);
  const rem = remap(m[1]), far = rem !== m[1];
  getGz(far ? rem + '.gz' : mgr.resolveURL(m[1] + '.gz' + m[2]), far ? 'omit' : (this.withCredentials ? 'include' : 'same-origin'), onProgress)
    .then(inflate)
    .then(buf => { mgr.itemEnd(full); self.parse(buf, '', onLoad, e => { if (onError) onError(e); mgr.itemError(full); }); })
    .catch(() => { mgr.itemEnd(full); orig.call(self, url, onLoad, onProgress, onError); }); // cadangan: .glb biasa kalau ada
};
