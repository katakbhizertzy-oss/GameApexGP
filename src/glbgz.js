// APEX GP LITE: baca model .glb yang disimpan sebagai .glb.gz (hasil kompresi lossless, isi model identik).
// Dimuat paling awal oleh main.js. Semua GLTFLoader di game otomatis memakai ini, tanpa ubah kode lain.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const orig = GLTFLoader.prototype.load;
async function inflate(buf) {
  const u = new Uint8Array(buf);
  if (u[0] === 0x1f && u[1] === 0x8b) { // masih gzip -> buka
    if (typeof DecompressionStream === 'undefined') throw new Error('DecompressionStream tidak ada');
    const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(s).arrayBuffer();
  }
  return buf; // server sudah membuka gzip sendiri (Content-Encoding) -> langsung pakai
}
GLTFLoader.prototype.load = function (url, onLoad, onProgress, onError) {
  if (typeof url !== 'string' || !/\.glb(\?|#|$)/i.test(url)) return orig.call(this, url, onLoad, onProgress, onError);
  const self = this, mgr = this.manager, full = (this.path || '') + url, m = full.match(/^([^?#]*)(.*)$/);
  mgr.itemStart(full);
  fetch(mgr.resolveURL(m[1] + '.gz' + m[2]), { credentials: this.withCredentials ? 'include' : 'same-origin' })
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
    .then(inflate)
    .then(buf => { mgr.itemEnd(full); self.parse(buf, '', onLoad, e => { if (onError) onError(e); mgr.itemError(full); }); })
    .catch(() => { mgr.itemEnd(full); orig.call(self, url, onLoad, onProgress, onError); }); // cadangan: .glb biasa kalau ada
};
