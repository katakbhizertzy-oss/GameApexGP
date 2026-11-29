// APEX GP v30 — CUACA DINAMIS: hujan datang di tengah balapan, lintasan basah bertahap lalu mengering.
// Modul murni. env.k[] (grip per jenis ban: slick/inter/wet) dihitung dari tingkat basah lintasan 0..1 dan DIUBAH di tempat,
// sehingga semua mobil yang berbagi objek env langsung merasakannya.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const kSlick = w => 1 - 0.45 * Math.pow(clamp(w, 0, 1), 0.9);
export const kInter = w => 0.80 + 0.22 * Math.min(w, 0.55) / 0.55 - (w > 0.7 ? (w - 0.7) * 0.4 : 0);
export const kWet = w => 0.70 + 0.30 * Math.min(1, w / 0.9);
export const gripFor = (w, comp) => comp === 'inter' ? kInter(w) : comp === 'wet' ? kWet(w) : kSlick(w);
// kompon terbaik untuk tingkat basah tertentu (dipakai strategi AI dan saran radio)
export const bestFor = w => w > 0.82 ? 'wet' : w > 0.30 ? 'inter' : null;
export class WeatherDyn {
  // cfg: { mode:'rain'|'dry', t0 (detik balapan saat hujan mulai), ramp, hold, peak, wet0 }
  constructor(cfg = {}, rnd = Math.random) {
    this.mode = cfg.mode === 'dry' ? 'dry' : 'rain';
    this.t0 = cfg.t0 ?? (this.mode === 'dry' ? 0 : 70 + rnd() * 110); this.ramp = cfg.ramp ?? 45; this.hold = cfg.hold ?? (60 + rnd() * 90); this.peak = cfg.peak ?? (0.55 + 0.45 * rnd());
    this.wet = cfg.wet0 ?? (this.mode === 'dry' ? 0.9 : 0); this.rain = this.mode === 'dry' ? 0 : 0; this.t = 0; this.dryRate = cfg.dryRate ?? 0.0030;
    this.env = { k: [kSlick(this.wet), kInter(this.wet), kWet(this.wet)], pw: 1, Tstart: this.mode === 'dry' ? 46 : 60 }; this.cat = this.category(); this.catChanged = false;
    this.forecast = this.mode === 'rain' ? Math.round(this.t0) : null; }
  intensity(t) { if (this.mode === 'dry') return 0; const a = t - this.t0; if (a < 0) return 0; if (a < this.ramp) return this.peak * a / this.ramp; if (a < this.ramp + this.hold) return this.peak; const b = a - this.ramp - this.hold; return b < this.ramp ? this.peak * (1 - b / this.ramp) : 0; }
  category() { return this.wet > 0.8 && this.rain > 0.5 ? 'badai' : this.wet > 0.25 || this.rain > 0.2 ? 'hujan' : 'cerah'; }
  step(dt) { this.t += dt; this.rain = this.intensity(this.t); const r = this.rain;
    this.wet = clamp(this.wet + (r * 0.020 * (1.15 - this.wet) - (1 - r) * this.dryRate * (this.wet > 0 ? 1 : 0)) * dt, 0, 1);
    this.env.k[0] = kSlick(this.wet); this.env.k[1] = kInter(this.wet); this.env.k[2] = kWet(this.wet);
    const c = this.category(); this.catChanged = c !== this.cat; this.cat = c; return this; }
  // pengali kecepatan AI di lintasan basah menurut ban yang dipakai: akar grip x visibilitas
  paceK(comp) { const g = gripFor(this.wet, comp); return Math.sqrt(Math.min(1, g)) * (1 - 0.07 * this.wet); }
}
