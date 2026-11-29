// v32a: ANIMASI prosedural kru pit (model tidak punya klip). Menggantikan "pose kaku" v32: setiap orang punya Motion sendiri (kepribadian: napas, goyang berat badan, tengok, gaya sorak, jeda reaksi, panjang langkah),
// siklus lari sungguhan (kontak/tolak/ayun, naik-turun pinggul, putar pinggul vs bahu, ayun lengan berlawanan, telapak rata), transisi antar-keadaan lewat crossfade berkemudi (easing) + pegas pada pinggul/badan (overshoot ringan),
// dan gerak khas tiap tugas (pasang roda, papan STOP/GO, pembersih visor, pemadam api). Keluaran = objek pose untuk CrewRig.pose (koordinat lokal model, tinggi karakter ~0.75, +X kiri, +Y atas, +Z depan).
export const TAU = Math.PI * 2, FY = 0.047;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ss = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V = (x, y, z) => [x, y, z], bump = (x, a, b) => Math.sin(Math.PI * clamp((x - a) / (b - a), 0, 1));
export const base = () => ({ pelvis: V(0, 0, 0), lean: V(0, 0, 0), hip: [0, 0], head: [0, 0, 0], hand: { L: V(0.2, 0.42, 0.03), R: V(-0.2, 0.42, 0.03) }, foot: { L: V(0.09, FY, 0), R: V(-0.09, FY, 0) }, knee: { L: V(0.1, 0.5, 0.9), R: V(-0.1, 0.5, 0.9) }, elbow: { L: V(0.6, 0.3, -0.5), R: V(-0.6, 0.3, -0.5) }, fp: { L: 0, R: 0 } });
export function blend(a, b, t) { if (typeof a === 'number') return lerp(a, b, t); if (Array.isArray(a)) return a.map((x, i) => blend(x, b[i], t)); const o = {}; for (const k in a) o[k] = blend(a[k], b[k], t); return o; }
export const copy = p => blend(p, p, 0);
export function mk(o = {}) { const p = base(); for (const k in o) { if (p[k] && !Array.isArray(p[k]) && typeof p[k] === 'object') Object.assign(p[k], o[k]); else p[k] = o[k]; } return p; }
// pegas teredam (semi-implisit) untuk gerak ikut-susul
export class Spring { constructor(w = 16, z = 0.62) { this.w = w; this.z = z; this.x = 0; this.v = 0; this.on = false; } step(target, dt) { if (!this.on) { this.x = target; this.v = 0; this.on = true; return target; } const n = Math.max(1, Math.ceil(dt / 0.016)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (this.w * this.w * (target - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } reset() { this.on = false; } }
// ---- kepribadian: 4 kru roda + 3 staf ----
export const STYLES = [
  { seed: 0.3, breath: 0.33, shift: 0.70, glance: 0.8, stride: 1.00, bob: 1.0, arm: 1.0, lean: 0.00, cheer: 0, react: 0.00, hop: 1.0, side: 1 },
  { seed: 1.9, breath: 0.29, shift: 0.55, glance: 0.6, stride: 0.94, bob: 1.2, arm: 1.2, lean: 0.02, cheer: 1, react: 0.12, hop: 1.2, side: -1 },
  { seed: 3.1, breath: 0.37, shift: 0.85, glance: 1.0, stride: 1.06, bob: 0.9, arm: 0.9, lean: -0.02, cheer: 2, react: 0.06, hop: 0.8, side: 1 },
  { seed: 4.6, breath: 0.31, shift: 0.62, glance: 0.7, stride: 1.02, bob: 1.1, arm: 1.1, lean: 0.01, cheer: 3, react: 0.18, hop: 1.0, side: -1 },
  { seed: 5.5, breath: 0.34, shift: 0.60, glance: 0.5, stride: 0.98, bob: 1.0, arm: 1.0, lean: 0.00, cheer: 1, react: 0.04, hop: 1.1, side: 1 },
  { seed: 6.8, breath: 0.28, shift: 0.75, glance: 0.9, stride: 1.04, bob: 0.9, arm: 1.0, lean: 0.03, cheer: 2, react: 0.10, hop: 0.9, side: -1 },
  { seed: 8.2, breath: 0.36, shift: 0.50, glance: 1.1, stride: 0.96, bob: 1.1, arm: 0.9, lean: -0.01, cheer: 0, react: 0.14, hop: 1.0, side: 1 }];
// ---- siklus kaki: s = 0..1, kontak tumit di s=0, tolak di s=ST, lalu ayun ke depan. Mengembalikan [z, y(angkat), pitch ujung kaki (+ = turun)] ----
const ST = 0.38;
export function leg(s, A, H) { s -= Math.floor(s); let z, y, pt;
  if (s < ST) { z = A * (1 - 2 * (s / ST)); y = 0; } else { const u = (s - ST) / (1 - ST); z = -A + 2 * A * (u * u * (3 - 2 * u)); y = H * Math.sin(Math.PI * Math.pow(u, 0.8)); }
  pt = s < 0.12 ? lerp(-0.2, 0, s / 0.12) : s < 0.3 ? 0 : s < ST ? 0.6 * ss(s, 0.3, ST) : s < 0.55 ? lerp(0.6, 0.15, ss(s, ST, 0.55)) : lerp(0.15, -0.2, ss(s, 0.55, 0.95)); return [z, y, pt]; }
export const strideLen = (v, st, S = 1.72) => 5.7 * (0.07 + 0.12 * clamp(v / 7, 0, 1)) * st.stride * S;   // jarak dunia per satu siklus lari (supaya kaki tidak "meluncur")
// ---- keadaan dasar ----
function idle(m, it) { const st = m.st, t = m.t, br = Math.sin(t * TAU * st.breath), sh = Math.sin(t * st.shift + st.seed * 2.1), gl = Math.sin(t * 0.63 * st.glance + st.seed) * Math.sin(t * 0.27 + st.seed * 1.7), hold = it.hold || 'free', wheel = hold === 'wheel';
  const p = mk({ pelvis: V(0.012 * sh, -0.045 - 0.004 * br, 0), lean: V(0.16 + st.lean + 0.012 * br, 0.06 * sh, 0.025 * sh), hip: [0.04 * sh, 0.012 * sh], head: [0.22 * gl, -0.06 + 0.025 * br, 0.04 * gl],
    foot: { L: V(0.1, FY, 0.05), R: V(-0.1, FY, -0.05) }, knee: { L: V(0.13, 0.45, 0.9), R: V(-0.13, 0.45, 0.9) } });
  if (wheel) { p.hand = { L: V(0.09, 0.4 + 0.004 * br, 0.25), R: V(-0.09, 0.4 + 0.004 * br, 0.25) }; p.elbow = { L: V(0.7, 0, -0.2), R: V(-0.7, 0, -0.2) }; p.head[1] = -0.12 + 0.02 * br; }
  else { p.hand = { L: V(0.2, 0.4 + 0.004 * br, 0.04), R: V(-0.2, 0.4 + 0.004 * br, 0.04) }; p.lean[0] -= 0.1; p.pelvis[1] += 0.03; } return p; }
function gait(m, it) { const st = m.st, v = it.v || 0, k = clamp(v / 7, 0, 1), A = (0.07 + 0.12 * k) * st.stride, H = 0.03 + 0.09 * k, s = m.ph / TAU, c = Math.cos(m.ph), hold = it.hold || 'free', L = leg(s, A, H), R = leg(s + 0.5, A, H), z0 = 0.02 + 0.03 * k, bobA = (0.008 + 0.022 * k) * st.bob;
  const bob = -bobA * (0.5 + 0.5 * Math.cos(2 * TAU * (s - 0.19))) - 0.012 - 0.035 * k, brake = clamp(-m.acc * 0.014, -0.08, 0.16), roll = clamp(-(it.turn || 0) * 0.05, -0.16, 0.16) * k;
  const p = mk({ pelvis: V(0.014 * k * Math.cos(TAU * (s - 0.19)), bob, 0.02 + 0.05 * k), lean: V(0.05 + 0.24 * k + st.lean - brake, 0.2 * k * c * st.arm, roll), hip: [-0.14 * k * c, 0.035 * k * Math.cos(TAU * (s - 0.19))],
    head: [-0.05 * k * c, -(0.05 + 0.24 * k) * 0.7 - 0.02 * k, -roll * 0.5],
    foot: { L: V(0.085, FY + L[1], z0 + L[0]), R: V(-0.085, FY + R[1], z0 + R[0]) }, fp: { L: L[2], R: R[2] }, knee: { L: V(0.1, 0.4 + 0.4 * (L[1] / H), 0.9), R: V(-0.1, 0.4 + 0.4 * (R[1] / H), 0.9) } });
  const Aa = (0.04 + 0.11 * k) * st.arm, fr = { L: { x: 0.13, y: 0.46 - 0.05 * c, z: 0.08 - Aa * c }, R: { x: -0.13, y: 0.46 + 0.05 * c, z: 0.08 + Aa * c } }, bd = 0.012 * Math.cos(2 * TAU * (s - 0.4)) * k;
  p.elbow = { L: V(0.35, 0.3, -0.7), R: V(-0.35, 0.3, -0.7) };
  for (const sd of ['L', 'R']) p.hand[sd] = V(fr[sd].x, fr[sd].y, fr[sd].z);
  const hold2 = { wheel: ['L', 'R'], sign: ['R'], visor: ['R'], fire: ['R'] }[hold] || [];
  if (hold === 'wheel') { p.hand = { L: V(0.1, 0.4 + bd, 0.25), R: V(-0.1, 0.4 + bd, 0.25) }; p.elbow = { L: V(0.7, 0, -0.2), R: V(-0.7, 0, -0.2) }; p.lean[0] -= 0.1 * k; p.lean[1] *= 0.3; p.head[1] += 0.06; }
  else if (hold2.length) { p.hand.R = V(-0.12, 0.5 + bd, 0.22); p.elbow.R = V(-0.7, 0.2, -0.3); p.lean[1] *= 0.5; } return p; }
// kneel: jongkok menghadap hub roda (hz = jarak depan, hy = tinggi). o: vib getaran pistol, back tarik mundur, twist putar badan, low ambil roda dari tanah, sway goyang kerja
function kneel(hz, hy, o = {}) { const v = o.vib || 0, bk = o.back || 0, tw = o.twist || 0, lo = o.low || 0, sw = o.sway || 0;
  const p = mk({ pelvis: V(0.01 * sw, -0.2, 0.1 - bk * 0.35), lean: V(0.58 - bk * 0.7 + 0.03 * sw + 0.08 * lo, tw * 0.9, 0.04 * sw), hip: [tw * 0.3, 0], head: [-tw * 0.5, -0.35 + bk * 0.4, 0],
    hand: { L: V(0.08 + v, hy + 0.03 + lo * 0 + v * 0.7, hz - bk), R: V(-0.08 - v, hy - 0.03 - v * 0.7, hz - bk) }, foot: { L: V(0.1, FY, 0.2), R: V(-0.1, FY, -0.12) }, knee: { L: V(0.1, 0.3, 0.45), R: V(-0.1, 0.0, 0.2) }, elbow: { L: V(0.7, 0.1, -0.1), R: V(-0.7, 0.1, -0.1) }, fp: { L: 0, R: 0.5 } });
  if (lo) p.hand = blend(p.hand, { L: V(0.13, 0.1, -0.06), R: V(-0.13, 0.1, -0.06) }, lo); return p; }
function standSignal(m) { const st = m.st, t = m.t, p = idle(m, { hold: 'free' }); p.hand.R = V(-0.2, 0.7 + 0.02 * Math.sin(t * 6), 0.12); p.elbow.R = V(-0.8, 0.5, -0.2); p.head = [0.1 * st.side, 0.02, 0]; p.lean[0] = 0.05; return p; }
// kerja roda: p = progres servis 0..1 (p<=0 menunggu)
function work(m, it) { const { p, hz, hy } = it, t = m.t, st = m.st, K = (a, b) => ss(p, a, b), sd = st.side, vib = a => a * Math.sin(t * 75), sway = Math.sin(t * 5.3 + st.seed), carry = idle(m, { hold: 'wheel' });
  if (p <= 0) return carry;
  if (p < 0.12) return blend(carry, kneel(hz - 0.04, hy), K(0, 0.1));
  if (p < 0.4) return kneel(hz, hy, { vib: vib(0.007), sway });
  if (p < 0.5) return kneel(hz, hy, { back: 0.12 * K(0.4, 0.46), twist: sd * 0.9 * bump(p, 0.44, 0.5), sway: 0 });
  if (p < 0.64) { const lo = bump(p, 0.5, 0.6) * 1.0, push = K(0.58, 0.64); return kneel(hz + 0.03 * push, hy, { back: 0.12 * (1 - K(0.5, 0.56)), low: lo, twist: -sd * 0.5 * bump(p, 0.5, 0.57) }); }
  if (p < 0.86) return kneel(hz + 0.03 * (1 - K(0.64, 0.7)), hy, { vib: vib(0.007), sway });
  return blend(kneel(hz, hy, { sway: 0 }), standSignal(m), K(0.88, 0.97)); }
// sorak: 4 gaya (tinju kanan + loncat, V dua tangan + loncat, lambai, "yeah" tarik tinju); tc = detik sejak mulai sorak
function cheer(m, it) { const st = m.st, tc = m.ts, kind = st.cheer % 4, hh = 0.06 * st.hop, hop = hh * Math.max(0, Math.sin(Math.max(0, tc - 0.08) * 8.5)), ant = -0.04 * bump(tc, 0, 0.16), p = idle(m, { hold: 'free' }), t = m.t;
  p.pelvis[1] = hop + ant; p.foot = { L: V(0.09, FY + hop * 0.9, 0.02), R: V(-0.09, FY + hop * 0.9, -0.02) }; p.lean = V(0.0 - 0.06 * (kind === 3), 0.1 * Math.sin(t * 5), 0.03 * Math.sin(t * 8.5)); p.head = [0.15 * Math.sin(t * 4), 0.12, 0.05 * Math.sin(t * 6)];
  const up = ss(tc, 0.0, 0.18);
  if (kind === 0) { p.hand.R = V(-0.2, lerp(0.42, 0.86 + 0.05 * Math.sin(t * 13), up), 0.06); p.elbow.R = V(-0.9, 0.6, -0.3); p.hand.L = V(0.2, 0.38, 0.1); p.elbow.L = V(0.7, 0.1, -0.5); }
  else if (kind === 1) { for (const sd of ['L', 'R']) { const g = sd === 'L' ? 1 : -1; p.hand[sd] = V(g * lerp(0.2, 0.25, up), lerp(0.42, 0.88 + 0.03 * Math.sin(t * 11 + g), up), 0.03); p.elbow[sd] = V(g * 0.9, 0.55, -0.3); } }
  else if (kind === 2) { p.hand.R = V(-0.17 + 0.08 * Math.sin(t * 9), lerp(0.42, 0.84, up), 0.05); p.elbow.R = V(-0.85, 0.7, -0.2); p.hand.L = V(0.2, 0.4, 0.04); p.lean[2] += 0.05 * Math.sin(t * 4.5); }
  else { for (const sd of ['L', 'R']) { const g = sd === 'L' ? 1 : -1; p.hand[sd] = V(g * 0.15, lerp(0.42, 0.36 + 0.02 * Math.sin(t * 14 + g), up), lerp(0.04, -0.02, up)); p.elbow[sd] = V(g * 0.7, 0.2, -0.8); } p.head[1] = 0.25; p.pelvis[1] -= 0.01; }
  return p; }
// ---- staf: papan STOP/GO, pembersih visor, pemadam api ----
// act: 0 siaga .. 1 aktif (GO / sorak). hand.R memegang alat; prop mengikuti tangan kanan (lihat pitcrew.js)
function staff(m, it) { const st = m.st, t = m.t, a = m.act, role = it.role, br = Math.sin(t * TAU * st.breath), sh = Math.sin(t * st.shift + st.seed * 2.1), gl = Math.sin(t * 0.63 * st.glance + st.seed) * Math.sin(t * 0.27 + st.seed * 1.7), p = idle(m, { hold: 'free' }), w = it.work || 0;
  if (role === 'lolli') { p.pelvis = V(0.01 * sh, -0.04 + 0.05 * a * Math.abs(Math.sin(t * 5)), 0); p.lean = V(0.04 - 0.05 * a, 0.05 * sh, 0.02 * sh); p.foot = { L: V(0.12, FY, 0.03), R: V(-0.12, FY, -0.03) }; p.head = [0.12 * gl, 0.08 + 0.1 * a, 0.03 * gl];
    p.hand.R = V(lerp(-0.13, -0.17 + 0.08 * Math.sin(t * 8.5), a), lerp(0.52 + 0.006 * br, 0.8, a), lerp(0.2, 0.12, a)); p.elbow.R = V(-0.8, lerp(0.3, 0.55, a), -0.2); p.hand.L = V(lerp(0.17, 0.2, a), lerp(0.38, 0.72 + 0.04 * Math.sin(t * 10), a), lerp(0, 0.05, a)); p.elbow.L = V(0.85, lerp(0.3, 0.6, a), -0.25); p.fp = { L: 0.5 * a, R: 0.5 * a }; }
  else if (role === 'visor') { const wp = t * 11 + st.seed, on = w * (1 - a);
    p.pelvis = V(0, -0.06 - 0.01 * on, 0.04 * on); p.lean = V(lerp(0.16, 0.3, on), 0.1 * Math.sin(wp) * on, 0.03 * Math.sin(wp) * on); p.foot = { L: V(0.1, FY, 0.1), R: V(-0.1, FY, -0.1) }; p.head = [0.1 * gl * (1 - on), lerp(-0.06, -0.12, on), 0];
    p.hand.R = V(lerp(-0.14, -0.06 + 0.11 * Math.sin(wp), on), lerp(0.42, 0.6 + 0.045 * Math.sin(2 * wp + 1), on), lerp(0.22, 0.33, on)); p.elbow.R = V(-0.55, lerp(0.2, 0.45, on), -0.15); p.hand.L = V(0.17, 0.38, 0.06); p.elbow.L = V(0.8, 0.3, -0.3);
    if (a > 0) { p.hand.R = blend(p.hand.R, V(-0.2, 0.85, 0.08), a); p.hand.L = blend(p.hand.L, V(0.2, 0.7, 0.05), a * 0.8); p.elbow.R = blend(p.elbow.R, V(-0.9, 0.6, -0.3), a); p.pelvis[1] += 0.04 * a * Math.abs(Math.sin(t * 6)); p.fp = { L: 0.4 * a, R: 0.4 * a }; } }
  else { const sc = Math.sin(t * 0.9 + st.seed); p.pelvis = V(0.01 * sh, -0.07 + 0.05 * a * Math.abs(Math.sin(t * 5.5)), 0); p.lean = V(0.14 - 0.06 * a, 0.25 * sc * (1 - a), 0.02 * sh); p.hip = [0.12 * sc * (1 - a), 0]; p.foot = { L: V(0.11, FY, 0.12), R: V(-0.11, FY, -0.1) }; p.knee = { L: V(0.13, 0.4, 0.9), R: V(-0.13, 0.4, 0.9) }; p.head = [0.5 * sc * (1 - a), -0.08 + 0.2 * a, 0];
    p.hand.R = V(lerp(-0.14, -0.17, a), lerp(0.36, 0.86 + 0.03 * Math.sin(t * 10), a), lerp(0.14, 0.08, a)); p.elbow.R = V(-0.75, lerp(0.15, 0.6, a), -0.4); p.hand.L = V(lerp(0.1, 0.17, a), lerp(0.4, 0.45, a), lerp(0.24, 0.1, a)); p.elbow.L = V(0.7, 0.25, -0.25); } return p; }
export class Motion {
  constructor(st) { this.st = st; this.t = st.seed * 7; this.ts = 0; this.ph = st.seed; this.key = ''; this.from = null; this.tb = 1; this.td = 0.22; this.shown = base(); this.v = 0; this.acc = 0; this.act = 0; this.sp = { y: new Spring(18, 0.6), l: new Spring(14, 0.55), h: new Spring(12, 0.6) }; this.wv = 0; }
  reset() { this.key = ''; this.from = null; this.tb = 1; this.v = 0; this.acc = 0; this.act = 0; this.ts = 0; this.wv = 0; for (const k in this.sp) this.sp[k].reset(); }
  // it: { s:'move'|'ready'|'work'|'cheer', hold:'free'|'wheel'|'sign'|'visor'|'fire', role, v (kecepatan), dist (jarak frame ini), turn (laju putar yaw), p, hz, hy, act (target 0..1), work (0..1) }
  step(dt, it) { dt = Math.min(Math.max(dt, 0), 0.05); this.t += dt; this.ts += dt; const k = it.s + '/' + (it.hold || 'free'), v = it.v || 0;
    if (k !== this.key) { this.from = this.key ? copy(this.shown) : null; this.tb = 0; this.td = it.s === 'cheer' ? 0.14 : it.s === 'work' ? 0.2 : it.s === 'move' ? 0.2 : 0.3; this.key = k; this.ts = 0; }
    this.tb += dt; if (dt > 0) this.acc += ((v - this.v) / dt - this.acc) * Math.min(1, dt * 8); this.v = v; this.act += ((it.s === 'cheer' ? 1 : it.act || 0) - this.act) * (1 - Math.exp(-dt * 9));
    if (it.s === 'move') this.ph += (it.dist || 0) / strideLen(v, this.st) * TAU; else if (it.s === 'ready' || it.s === 'work') this.ph += dt * 0.0;
    let tg; const moving = ss(v, 0.12, 1.0);
    if (it.s === 'move') tg = blend(idle(this, it), gait(this, it), moving); else if (it.s === 'work') tg = work(this, it); else if (it.s === 'cheer') tg = it.role ? staff(this, { ...it, work: 0 }) : cheer(this, it); else tg = it.role ? staff(this, it) : idle(this, it);
    if (it.s === 'cheer' && it.role) tg.pelvis[1] += 0.035 * this.st.hop * Math.max(0, Math.sin(Math.max(0, this.ts - 0.08) * 8.5));
    let out = this.tb < this.td && this.from ? blend(this.from, tg, (x => x * x * (3 - 2 * x))(clamp(this.tb / this.td, 0, 1))) : tg;
    const wv = this.wv += (moving - this.wv) * Math.min(1, dt * 10), sy = this.sp.y.step(out.pelvis[1], dt), sl = this.sp.l.step(out.lean[0], dt), sh = this.sp.h.step(out.head[1], dt);
    out.pelvis[1] = lerp(sy, out.pelvis[1], wv * 0.8); out.lean[0] = lerp(sl, out.lean[0], wv * 0.8); out.head[1] = lerp(sh, out.head[1], wv * 0.8);
    this.shown = out; return out; } }
export const poses = { stand: () => base(), run: (ph, k = 1) => { const m = { st: STYLES[0], ph, acc: 0 }; return gait(m, { v: 6.8 * k, hold: 'free' }); }, kneel, cheerKinds: 4 };
