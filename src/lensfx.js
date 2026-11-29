// APEX GP v23 — PASCA-PROSES "EFEK LENSA": (1) rintik air di lensa saat hujan/badai, (2) motion blur radial tipis saat ngebut.
// - Jalur shader: fragment shader pasca-proses (dipakai gfx Ultra/Autentik, lewat ShaderPass di main.js). Tetes membiaskan gambar (seperti lensa air mini), ada kilap kecil; blur menyebar dari tengah layar.
// - gfx lain (Rendah/Sedang/Tinggi): composer MINIMAL (RenderPass + OutputPass + shader yang sama, tanpa bloom) dibuat sesuai kebutuhan di main.js (setupLens), jadi efek identik dengan Ultra/Autentik.
// - Cadangan: LensDrops = kanvas 2D di atas WebGL untuk gfx Rendah/Sedang/Tinggi (tanpa composer). Tetes digambar sprite dan sebagian merosot meninggalkan jejak. Hanya satu dari dua jalur yang aktif.
export const lensUniforms = () => ({ uRain: { value: 0 }, uBlur: { value: 0 }, uAsp: { value: 1 }, uLT: { value: 0 } });
export const postVertex = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
export const postFragment = `uniform sampler2D tDiffuse; uniform float uAmt, uSat, uCon, uCA, uGrain, uTime, uWarm, uRain, uBlur, uAsp, uLT; varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
  float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec2 h2(vec2 p){ return vec2(h1(p), h1(p + 19.19)); }
  // satu lapis tetes: sel kotak, satu tetes per sel; tumbuh, merosot pelan, lalu menguap. xy = pergeseran uv (bias lensa), z = kilap
  vec3 dropLayer(vec2 uv, float sc, float t, float amt){ vec2 p = uv * vec2(sc * uAsp, sc), id = floor(p), f = fract(p) - 0.5, r2 = h2(id); float r3 = h1(id + 7.7);
    float life = fract(t * (0.03 + 0.05 * r2.x) + r2.y), grow = smoothstep(0.0, 0.25, life) * (1.0 - smoothstep(0.88, 1.0, life));
    vec2 ctr = (r2 - 0.5) * 0.36; ctr.y -= life * life * 0.2 * r2.x; float rad = (0.07 + 0.09 * r2.y) * grow; vec2 d = f - ctr;
    float rr = max(rad, 0.005), m = step(r3, amt) * step(0.005, rad) * (1.0 - smoothstep(rr * 0.55, rr, length(d))); vec2 off = -d * m * 1.5; off.x /= sc * uAsp; off.y /= sc;
    float hl = m * (1.0 - smoothstep(0.0, rr * 0.45, length(d - vec2(-0.35, 0.4) * rr))); return vec3(off, hl); }
  void main(){ vec2 lo = vec2(0.0); float hl = 0.0;
    if (uRain > 0.002) { vec3 a = dropLayer(vUv, 9.0, uLT, uRain * 0.85), b = dropLayer(vUv + 0.37, 17.0, uLT * 1.3 + 3.0, uRain * 0.9); lo = a.xy + b.xy; hl = a.z + b.z;
      vec2 cell = floor(vUv * vec2(240.0, 140.0)); lo += (vec2(h1(cell), h1(cell + 3.0)) - 0.5) * 0.0015 * uRain; }
    vec2 uv = vUv + lo, q = vUv - 0.5; float r2 = dot(q, q); vec2 off = q * r2 * uCA, bd = q * uBlur * 0.06; vec3 base;
    if (uBlur > 0.002) base = (texture2D(tDiffuse, uv).rgb + texture2D(tDiffuse, uv - bd * 0.25).rgb + texture2D(tDiffuse, uv - bd * 0.5).rgb + texture2D(tDiffuse, uv - bd * 0.75).rgb + texture2D(tDiffuse, uv - bd).rgb) * 0.2;
    else base = vec3(texture2D(tDiffuse, uv + off).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - off).b);
    vec4 c = vec4(base + hl * vec3(0.30, 0.32, 0.34), 1.0);
    float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)); c.rgb = mix(vec3(l), c.rgb, uSat); c.rgb = (c.rgb - 0.5) * uCon + 0.5; c.rgb += uWarm * (vec3(0.05, 0.02, -0.03) * smoothstep(0.4, 1.0, l) + vec3(-0.015, 0.0, 0.03) * (1.0 - smoothstep(0.0, 0.35, l)));
    float v = smoothstep(0.9, 0.25, length(vUv - 0.5) * 1.1); c.rgb *= mix(1.0 - uAmt, 1.0, v); c.rgb += (hash(vUv * 1024.0) - 0.5) * uGrain; gl_FragColor = vec4(max(c.rgb, 0.0), 1.0); }`;

export class LensDrops {
  constructor(before) { const cv = this.cv = document.createElement('canvas'); cv.id = 'lens'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:none';
    (before && before.parentNode) ? before.parentNode.insertBefore(cv, before.nextSibling) : document.body.appendChild(cv); // tepat setelah #view: di atas dunia 3D, di bawah HUD/menu
    this.g = cv.getContext('2d'); this.drops = []; this.acc = 0; this.shown = false; this.sprite = this._sprite(); this.resize(); }
  _sprite() { const s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d'), r = g.createRadialGradient(32, 34, 3, 32, 32, 30);
    r.addColorStop(0, 'rgba(210,225,240,0.10)'); r.addColorStop(0.7, 'rgba(180,200,220,0.16)'); r.addColorStop(0.9, 'rgba(15,25,35,0.42)'); r.addColorStop(1, 'rgba(15,25,35,0)'); g.fillStyle = r; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(23, 22, 7, 4.5, -0.6, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.arc(40, 42, 3, 0, 7); g.fill(); return s; }
  resize() { const k = 0.5; this.cv.width = Math.max(2, Math.round(innerWidth * k)); this.cv.height = Math.max(2, Math.round(innerHeight * k)); }
  _spawn() { const W = this.cv.width, H = this.cv.height, r = 3 + Math.random() * 7.5; this.drops.push({ x: Math.random() * W, y: Math.random() * H * 0.92, y0: 0, r, life: 0, T: 4 + Math.random() * 6, slide: Math.random() < 0.35, vy: 0 }); this.drops[this.drops.length - 1].y0 = this.drops[this.drops.length - 1].y; }
  update(dt, rain, active) { const want = active ? rain : 0;
    if (!want && !this.drops.length) { if (this.shown) { this.cv.style.display = 'none'; this.shown = false; } return; }
    if (!this.shown) { this.cv.style.display = 'block'; this.shown = true; }
    this.acc += dt * want * 16; while (this.acc >= 1) { this.acc -= 1; if (this.drops.length < 70) this._spawn(); }
    const g = this.g, H = this.cv.height; g.clearRect(0, 0, this.cv.width, H);
    for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.life += dt / d.T; if (d.life >= 1 || d.y > H + 20) { this.drops.splice(i, 1); continue; }
      if (d.slide && d.life > 0.3) { d.vy = Math.min(55, d.vy + 40 * dt); d.y += d.vy * dt; d.r = Math.max(2, d.r - dt * 0.25); }
      const a = Math.min(1, d.life / 0.08) * (1 - Math.max(0, (d.life - 0.8) / 0.2));
      if (d.slide && d.y - d.y0 > 3) { g.globalAlpha = a * 0.28; g.fillStyle = 'rgba(190,210,230,0.5)'; g.fillRect(d.x - 0.8, d.y0, 1.6, d.y - d.y0); }
      g.globalAlpha = a; g.drawImage(this.sprite, d.x - d.r, d.y - d.r, d.r * 2, d.r * 2); }
    g.globalAlpha = 1; }
}
