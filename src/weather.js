// APEX GP v10 — tampilan waktu & cuaca: turunan tema (langit/matahari/kabut), hujan GPU, kilat, lampu depan.
import * as THREE from 'three';
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const dim = (a, k) => '#' + new THREE.Color(a).multiplyScalar(k).getHexString();
const TOD = {
  pagi: { sun: [420, 150, -300], sc: 0xffd2a1, si: .85, zen: '#4d78b8', mid: '#d9b8a0', hor: '#f6cfa8', gk: .9, fog: 0xe8cdb4, fn: .8, ff: .85, hs: 0xffe0c8, hi: .9, ex: 1.0, stars: 0 },
  siang: { sun: [150, 640, 90], sc: 0xfff6e8, si: 1.1, zen: '#2f6fc4', mid: '#86b4e6', hor: '#e6eef2', gk: 1, fog: 0xcfdde8, fn: 1, ff: 1, hs: 0xdcebff, hi: 1, ex: 1.0, stars: 0 },
  sore: { sun: [-460, 130, 330], sc: 0xff9a52, si: .9, zen: '#34518f', mid: '#e59a6c', hor: '#ffbe7a', gk: .8, fog: 0xe0b08a, fn: .8, ff: .85, hs: 0xffc9a0, hi: .9, ex: 1.05, stars: 0 },
  malam: { sun: [-250, 300, -200], sc: 0x9db4ff, si: .38, zen: '#05091a', mid: '#0b1330', hor: '#1a2444', gk: .25, fog: 0x0a1022, fn: .6, ff: .55, hs: 0x2a3a6a, hi: .6, ex: 1.35, stars: 1 },
};
export function themeFor(th, tod, wx) { const d = JSON.parse(JSON.stringify(th)); const n = x => new THREE.Color(x).getHex(); d.sky = { ...th.sky }; d.fog = { ...th.fog }; d.sun = { ...th.sun, pos: th.sun.pos.slice() }; d.hemi = { ...th.hemi };
  const t = TOD[tod]; if (t) { d.sun.pos = t.sun.slice(); d.sun.color = t.sc; d.sun.intensity = th.sun.intensity * t.si; d.sky.zen = t.zen; d.sky.mid = t.mid; d.sky.hor = t.hor; d.sky.gnd = dim(th.sky.gnd, t.gk);
    d.fog.color = t.fog; d.fog.near = th.fog.near * t.fn; d.fog.far = th.fog.far * t.ff; d.hemi.sky = t.hs; d.hemi.ground = n(dim(th.hemi.ground, Math.max(.25, t.gk))); d.hemi.intensity = th.hemi.intensity * t.hi; d.exposure = th.exposure * t.ex; d.stars = t.stars; }
  const dark = tod === 'malam' ? .35 : 1;   // cuaca di malam tetap gelap
  if (wx === 'panas') { d.sun.intensity *= 1.12; d.sky.hor = mix(d.sky.hor, '#fff1d0', .3); d.fog.color = n(mix(d.fog.color, '#f3e2c0', .5)); d.fog.near *= .6; d.fog.far *= .75; d.exposure *= 1.05; }
  if (wx === 'hujan' || wx === 'badai') { const s = wx === 'badai', g = s ? .88 : .72;
    d.sky.zen = mix(d.sky.zen, s ? '#3a4048' : '#6c747c', g); d.sky.mid = mix(d.sky.mid, s ? '#4a525a' : '#8d959c', g); d.sky.hor = mix(d.sky.hor, s ? '#5a626a' : '#a3abb2', g); d.sky.gnd = dim(d.sky.gnd, .8);
    d.sun.intensity *= s ? .12 : .28; d.hemi.intensity *= 1.15; d.fog.color = n(mix(d.fog.color, s ? '#4c545c' : '#8a949c', .75 * (tod === 'malam' ? .5 : 1))); d.fog.near = Math.min(d.fog.near, s ? 25 : 45) * (tod === 'malam' ? .8 : 1); d.fog.far = Math.min(d.fog.far, s ? 650 : 1000); d.exposure *= s ? .98 : 1; d.stars = (d.stars || 0) * .05; d.sun.color = n(mix(d.sun.color, '#b7c2cc', .6)); }
  void dark; return d; }

// ---- hujan: garis jatuh di dalam kotak yang mengikuti kamera; seluruh animasi di GPU ----
export class RainFX {
  constructor(scene) { const N = 7000, pos = new Float32Array(N * 6), end = new Float32Array(N * 2); let s = 7;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < N; i++) { const x = rnd(), y = rnd(), z = rnd(); pos.set([x, y, z, x, y, z], i * 6); end[i * 2] = 0; end[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.u = { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uBox: { value: new THREE.Vector3(46, 30, 46) }, uVel: { value: new THREE.Vector3(2, -26, 1) }, uAmt: { value: 0 }, uCol: { value: new THREE.Color(0xb8cfe6) } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, fog: false, vertexShader: `attribute float aEnd; uniform vec3 uCam, uBox, uVel; uniform float uTime, uAmt; varying float vA;
      void main(){ vec3 b = position * uBox; vec3 p = mod(b + uVel * uTime - uCam, uBox); vec3 w = p - uBox * 0.5 + uCam; float keep = step(position.x * 0.999 + fract(position.y * 91.7) * 0.001, uAmt);
        w -= uVel * 0.03 * aEnd; vA = keep * (1.0 - smoothstep(12.0, 23.0, length(w - uCam))) * (0.55 - 0.3 * aEnd); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA); }' });
    this.obj = new THREE.LineSegments(g, m); this.obj.frustumCulled = false; this.obj.renderOrder = 20; this.obj.visible = false; scene.add(this.obj); this.t = 0; }
  set(level) { this.u.uAmt.value = level; this.obj.visible = level > 0; this.u.uVel.value.set(level > .8 ? 5 : 2, -(24 + 10 * level), level > .8 ? 3 : 1); }
  update(dt, cam, night) { if (!this.obj.visible) return; this.t += dt; this.u.uTime.value = this.t; this.u.uCam.value.copy(cam.position); this.u.uCol.value.setHex(night ? 0x7f93b0 : 0xb8cfe6); }
}
