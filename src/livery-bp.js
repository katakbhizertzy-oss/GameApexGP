// v34 Livery Studio — "papan desain": render siluet/bayangan mobil dari geometri GLB (ortografis, z-buffer sederhana) untuk tiap bidang proyeksi.
// Murni JS (tanpa THREE): menerima daftar mesh {pos, index, m} dengan m = matriks 4x4 (kolom-utama) mesh -> ruang mobil.
import { PLANES, PLANE_IDS, worldToPlane } from './livery-core.js?v=94';
const VIEW = { L: [1, 0, 0], R: [-1, 0, 0], T: [0, 1, 0], F: [0, 0, 1], B: [0, 0, -1] };
const depthOf = (pl, x, y, z) => pl === 'L' ? x : pl === 'R' ? -x : pl === 'T' ? y : pl === 'F' ? z : -z;
export async function rasterBlueprint(meshes, ppm = 90, tick) {
  const out = {};
  for (const id of PLANE_IDS) { const P = PLANES[id], w = Math.round(P.w * ppm), h = Math.round(P.h * ppm); out[id] = { id, w, h, ppm, shade: new Uint8Array(w * h), depth: new Float32Array(w * h).fill(-1e9) }; }
  for (const mesh of meshes) {
    const pos = mesh.pos, n = pos.count, e = mesh.m, W = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); W[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; W[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; W[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
    const ntri = mesh.index ? Math.floor(mesh.index.count / 3) : Math.floor(n / 3), ix = mesh.index;
    const U = new Float32Array(n), V = new Float32Array(n), D = new Float32Array(n);
    for (const id of PLANE_IDS) {
      const B = out[id], vw = VIEW[id], lx = vw[0] * 0.6 + 0.2, ly = vw[1] * 0.6 + 0.6, lz = vw[2] * 0.6 + 0.3, ll = Math.hypot(lx, ly, lz);
      for (let i = 0; i < n; i++) { const p = worldToPlane(id, W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); U[i] = p[0] * ppm; V[i] = p[1] * ppm; D[i] = depthOf(id, W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); }
      for (let t = 0; t < ntri; t++) {
        const a = ix ? ix.getX(t * 3) : t * 3, b = ix ? ix.getX(t * 3 + 1) : t * 3 + 1, c = ix ? ix.getX(t * 3 + 2) : t * 3 + 2;
        const ax = U[a], ay = V[a], bx = U[b], by = V[b], cx = U[c], cy = V[c], den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-6) continue;
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(B.w - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(B.h - 1, Math.ceil(Math.max(ay, by, cy))); if (x1 < x0 || y1 < y0) continue;
        const ux = W[b * 3] - W[a * 3], uy = W[b * 3 + 1] - W[a * 3 + 1], uz = W[b * 3 + 2] - W[a * 3 + 2], vx = W[c * 3] - W[a * 3], vy = W[c * 3 + 1] - W[a * 3 + 1], vz = W[c * 3 + 2] - W[a * 3 + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; const lam = Math.abs((nx * lx + ny * ly + nz * lz) / (nl * ll)), sh = Math.round(255 * (0.3 + 0.7 * lam));
        const dz = (D[a] + D[b] + D[c]) / 3;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, w2 = 1 - w0 - w1; if (w0 < -0.03 || w1 < -0.03 || w2 < -0.03) continue; const o = y * B.w + x; if (dz > B.depth[o]) { B.depth[o] = dz; B.shade[o] = sh; } }
      }
      if (tick) await tick(id);
    }
  }
  return out;
}
// ubah bayangan jadi gambar berwarna (warna cat * bayangan); dipanggil ulang saat warna berubah. Kembalikan ImageData-kompatibel {w,h,data}
export function tintBlueprint(B, rgb) { const d = new Uint8ClampedArray(B.w * B.h * 4); for (let i = 0; i < B.shade.length; i++) { const s = B.shade[i]; if (!s) continue; const k = s / 255; d[i * 4] = Math.min(255, rgb[0] * k * 1.1); d[i * 4 + 1] = Math.min(255, rgb[1] * k * 1.1); d[i * 4 + 2] = Math.min(255, rgb[2] * k * 1.1); d[i * 4 + 3] = 255; } return d; }
