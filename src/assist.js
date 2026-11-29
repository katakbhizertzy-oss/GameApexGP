// v31a: BANTUAN PENGEMUDI (gaya game F1 mode mudah). Dua bantuan terpisah, masing-masing bisa dimatikan:
//  - TIKUNGAN: setir dibantu mengikuti racing line (kuat saat tangan lepas, lemah saat pemain menyetir sendiri)
//  - KECEPATAN: gas dilepas dan rem otomatis sebelum tikungan agar tidak terlalu cepat (seperti "braking assist")
// Memakai perencana kecepatan dan racing line yang sama dengan AI, tetapi dengan batas yang lebih hati-hati.
import { Track, P } from './sim.js';
import { speedPlan, racingLine } from './ai.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export class DriveAssist {
  constructor(T) { this.T = T; this.plan = speedPlan(T, 0.88, 0.95, 0.92); this.line = racingLine(T); this.off = 0; this.was = false; this.tag = ''; this.tagT = 0; this.vt = 0; }
  // c: mobil pemain. in: {steer, thr, brk}. opt: {corner, speed, wxk}. Mengembalikan {steer, thr, brk, tag}
  apply(c, inp, dt, opt) { const T = this.T, N = T.N, out = { steer: inp.steer, thr: inp.thr, brk: inp.brk, tag: '' };
    if (c.idx < 0 || (!opt.corner && !opt.speed)) { this.was = false; return out; }
    const inPit = T.pitOK && c.d * T.pit.side > Track.HW + 0.5 && T.inPit(c.idx); if (inPit || c.u < 3) { this.was = false; return out; }
    const i = c.idx, sp = Math.max(c.speed, 1);
    if (opt.corner) { if (!this.was) this.off = c.d; this.was = true;
      const Ld = 10 + 0.35 * sp, j = (i + Math.round(Ld / T.ds)) % N, tgt = clamp(this.line[j], -4.2, 4.2); this.off += clamp(tgt - this.off, -2.5 * dt, 2.5 * dt);
      const px = T.x[j] + Math.cos(T.psi[j]) * this.off, pz = T.z[j] - Math.sin(T.psi[j]) * this.off, e0 = Math.atan2(px - c.x, pz - c.z) - c.psi, e = Math.atan2(Math.sin(e0), Math.cos(e0)), dl = Math.atan(2 * P.L * Math.sin(e) / Ld);
      const ideal = clamp(dl / (0.3 / (1 + (c.u / 45) ** 2)), -1, 1), s = clamp(Math.abs(inp.steer) / 0.5, 0, 1), w = (0.9 * (1 - s) + 0.2 * s) * clamp(c.u / 12, 0, 1);
      out.steer = clamp(inp.steer * (1 - w) + ideal * w, -1, 1); if (w > 0.3) out.tag = 'T'; } else this.was = false;
    if (opt.speed) { let vt = this.plan[(i + Math.round(sp * 0.18 / T.ds)) % N] * (opt.wxk ?? 1); const sk = c.surf[0].kind; if (sk === 'gravel') vt = Math.min(vt, 10); else if (sk === 'grass') vt = Math.min(vt, 18);
      const wear = (c.wear[0] + c.wear[1] + c.wear[2] + c.wear[3]) / 4; vt *= 1 - 0.06 * wear; this.vt = vt;
      if (c.u > vt + 1.2) { const b = clamp((c.u - vt) * 0.22, 0, 1); if (b > out.brk) { out.brk = b; out.tag = 'R'; } out.thr = 0; }
      else if (c.u > vt - 3 && out.thr > 0) { out.thr = Math.min(out.thr, clamp((vt - c.u + 3) / 3, 0.15, 1)); if (!out.tag) out.tag = 'G'; } }
    return out; }
}
