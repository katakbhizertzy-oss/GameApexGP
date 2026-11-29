// APEX GP v33 — SUTRADARA KAMERA SIARAN (dipakai balapan langsung kamera 13 "SIARAN" dan replay). Memilih subjek (pemain atau duel terdekat) lalu bergantian antara
// kamera pinggir lintasan (zoom mengikuti jarak), helikopter, kejar rendah, depan-menghadap-belakang, dan bidikan duel dua mobil. Semua gerak dihaluskan (lerp eksponensial).
// cars = [{ car, name, isPlayer }] urut posisi (P1 dulu). Antarmuka murni: hanya membaca car.x/z/psi/idx/speed dan track T.
import * as THREE from 'three';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), DEG = Math.PI / 180;
export const SHOTS = ['side', 'heli', 'chase', 'front', 'battle'];
export class Director {
  constructor(T) { this.T = T; this.t = 0; this.dur = 0; this.shot = 'side'; this.subj = null; this.rival = null; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.want = new THREE.Vector3(); this.wl = new THREE.Vector3(); this.fov = 50; this.fix = new THREE.Vector3(); this.side = 1; this.fresh = true; this.lock = null; this.n = 0; }
  setTrack(T) { this.T = T; this.fresh = true; this.t = this.dur; }
  // lock: 'auto' | 'side' | 'heli' | 'chase' | 'front' — memaksa satu jenis bidikan
  pick(cars) {
    const T = this.T, N = T.N, mine = cars.find(c => c.isPlayer) || cars[0], run = cars.filter(c => c.car.speed > 8);
    let best = null, bg = 1e9; for (let i = 0; i < run.length; i++) for (let j = i + 1; j < run.length; j++) { let da = run[i].car.idx - run[j].car.idx; if (da > N / 2) da -= N; if (da < -N / 2) da += N; const g = Math.abs(da) * T.ds; if (g < bg) { bg = g; best = [run[i], run[j]]; } }
    const duel = best && bg < 22, r = (this.n * 0.6180339 + 0.13) % 1; this.n++;
    let shot = this.lock && this.lock !== 'auto' ? this.lock : (duel && r < 0.4 ? 'battle' : SHOTS[Math.floor(r * 4)]);
    if (shot === 'battle' && !duel) shot = 'side';
    this.subj = duel && shot === 'battle' ? best[0] : (r < 0.55 || !duel ? mine : best[0]); this.rival = duel ? (best[0] === this.subj ? best[1] : best[0]) : null; this.shot = shot; this.side = r < 0.5 ? 1 : -1;
    this.dur = shot === 'heli' ? 5 : shot === 'battle' ? 7 : shot === 'side' ? 7 : 4.5; this.t = 0; this.fresh = true; this.fix.set(0, 0, 0);
  }
  update(dt, cars, cam) {
    if (!cars.length) return this.fov; this.t += dt; if (!this.subj || !cars.includes(this.subj)) this.subj = cars.find(c => c.isPlayer) || cars[0];
    const T = this.T, N = T.N; if (this.t >= this.dur || this.subj === null) this.pick(cars); const s = cars.find(c => c.car === this.subj.car) || this.subj, c = s.car, sx = Math.sin(c.psi), cz = Math.cos(c.psi), want = this.want, wl = this.wl, k = this.fresh ? 1 : 1 - Math.exp(-dt * 5); let fov = 50, kp = k;
    switch (this.shot) {
      case 'side': { if (this.fix.lengthSq() === 0 || this.fresh) { const kk = (c.idx + 45 + Math.floor((this.n * 17) % 40)) % N; this.fix.set(T.x[kk] + Math.cos(T.psi[kk]) * 13 * this.side, 1.6 + (this.n % 3) * 1.5, T.z[kk] - Math.sin(T.psi[kk]) * 13 * this.side); }
        want.copy(this.fix); wl.set(c.x + sx * 2, 0.7, c.z + cz * 2); const d = Math.hypot(c.x - want.x, c.z - want.z); fov = clamp(420 / Math.max(d, 8), 13, 52); kp = 1;
        const ahead = (c.x - want.x) * sx + (c.z - want.z) * cz; if (ahead > 14 && this.t > 1.2) this.t = this.dur; break; }
      case 'heli': want.set(c.x - sx * 20 + Math.cos(this.t * 0.5) * 8, 34, c.z - cz * 20 + Math.sin(this.t * 0.5) * 8); wl.set(c.x + sx * 8, 0.5, c.z + cz * 8); fov = 46; break;
      case 'chase': want.set(c.x - sx * 5.2 + cz * 1.6 * this.side, 0.95, c.z - cz * 5.2 - sx * 1.6 * this.side); wl.set(c.x + sx * 10, 0.7, c.z + cz * 10); fov = clamp(76 + c.speed * 0.1, 76, 88); kp = 1 - Math.exp(-dt * 12); break;
      case 'front': want.set(c.x + sx * 9 - cz * 2.6 * this.side, 0.9, c.z + cz * 9 + sx * 2.6 * this.side); wl.set(c.x, 0.7, c.z); fov = 54; kp = 1 - Math.exp(-dt * 10); break;
      default: { const r = this.rival ? (cars.find(q => q.car === this.rival.car) || this.rival).car : c, mx = (c.x + r.x) / 2, mz = (c.z + r.z) / 2, d = Math.hypot(c.x - r.x, c.z - r.z); want.set(mx - sx * (11 + d) + cz * 8 * this.side, 2.1, mz - cz * (11 + d) - sx * 8 * this.side); wl.set(mx, 0.6, mz); fov = clamp(48 - d, 36, 52); } }
    if (this.fresh) { this.pos.copy(want); this.look.copy(wl); this.fresh = false; } else { this.pos.lerp(want, kp); this.look.lerp(wl, 1 - Math.exp(-dt * 9)); }
    cam.position.copy(this.pos); cam.lookAt(this.look); this.fov += (fov - this.fov) * (1 - Math.exp(-dt * 4)); return this.fov;
  }
}
