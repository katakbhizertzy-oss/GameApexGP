// APEX GP v33a — EFEK PAGI / SIANG / SORE (grafik Tinggi ke atas): kilau matahari + lens flare (hantu di sepanjang garis layar), debu cahaya melayang, kabut tipis pagi,
// pendar horizon saat pagi/sore, dan awan debu dari roda yang keluar ke rumput/kerikil. Semua sprite/partikel aditif (ringan); main.js juga menyetel warna pasca-proses per waktu
// (hangat di sore, lembut di pagi) saat grafik Ultra/Autentik. update() dipanggil tiap frame; on=false menyembunyikan semuanya.
import * as THREE from 'three';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const glow = (a = 1) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, `rgba(255,255,255,${a})`); r.addColorStop(0.25, `rgba(255,255,255,${a * 0.45})`); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const ring = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); const r = g.createRadialGradient(64, 64, 40, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(1, 'rgba(255,255,255,0)'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export const DAYGRADE = { pagi: { w: 1.25, s: 1.04, c: 1.04 }, siang: { w: 0.7, s: 1.14, c: 1.1 }, sore: { w: 1.9, s: 1.2, c: 1.1 } };
const GHOSTS = [[1, 0.55, 0xfff2cf, 'g', 1], [1, 0.16, 0xffd9a0, 'g', 1.6], [-0.35, 0.07, 0x9ad0ff, 'g', 0.5], [-0.7, 0.12, 0xffc27a, 'r', 0.45], [-1.15, 0.09, 0x9cff9c, 'g', 0.4], [0.55, 0.05, 0xffffff, 'g', 0.5], [1.6, 0.2, 0xffb27a, 'r', 0.3]];
export function createDayFx(scene, cam) {
  const tg = glow(), tr = ring(), root = new THREE.Group(); root.name = 'dayfx'; scene.add(root);
  const mkS = (map, col, add = true) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: col, transparent: true, opacity: 0, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthTest: false, depthWrite: false, fog: false })); s.renderOrder = 30; s.frustumCulled = false; root.add(s); return s; };
  const flare = GHOSTS.map(([f, sz, col, kind, k]) => ({ f, sz, k, s: mkS(kind === 'r' ? tr : tg, col) }));
  const horizon = new THREE.Sprite(new THREE.SpriteMaterial({ map: tg, color: 0xff9a4a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); horizon.renderOrder = 2; horizon.frustumCulled = false; root.add(horizon);
  // debu cahaya
  const ND = 150, dp = new Float32Array(ND * 3), dv = new Float32Array(ND * 3), dgeo = new THREE.BufferGeometry(); for (let i = 0; i < ND; i++) { dp[i * 3] = (Math.random() - 0.5) * 40; dp[i * 3 + 1] = Math.random() * 9; dp[i * 3 + 2] = (Math.random() - 0.5) * 40; dv[i * 3] = (Math.random() - 0.5) * 0.4; dv[i * 3 + 1] = 0.05 + Math.random() * 0.25; dv[i * 3 + 2] = (Math.random() - 0.5) * 0.4; }
  dgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ND * 3), 3)); const dmat = new THREE.PointsMaterial({ size: 0.16, map: tg, color: 0xfff0d0, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false }), dust = new THREE.Points(dgeo, dmat); dust.frustumCulled = false; dust.renderOrder = 5; root.add(dust);
  // kabut tipis
  const NM = 22, mist = []; for (let i = 0; i < NM; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tg, color: 0xfff1de, transparent: true, opacity: 0, depthWrite: false, fog: false })); const sz = 45 + Math.random() * 60; s.scale.set(sz, sz * 0.28, 1); s.userData = { a: Math.random() * 6.28, r: 15 + Math.random() * 120, y: 1.2 + Math.random() * 3.5, ph: Math.random() * 6.28 }; s.renderOrder = 3; s.frustumCulled = false; root.add(s); mist.push(s); }
  // debu roda
  const NP = 220, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 3), pb = new Float32Array(NP * 3), pv = new Float32Array(NP * 3), life = new Float32Array(NP); let pi = 0; const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3)); for (let i = 0; i < NP; i++) pp[i * 3 + 1] = -50;
  const pm = new THREE.PointsMaterial({ size: 2.4, map: tg, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false }), puffs = new THREE.Points(pg, pm); puffs.frustumCulled = false; puffs.renderOrder = 7; root.add(puffs);
  const v = new THREE.Vector3(), nd = new THREE.Vector3(), sunP = new THREE.Vector3(); let t = 0, vis = false;
  const DUSTK = { grass: [0.30, 0.34, 0.20], gravel: [0.40, 0.33, 0.22], sand: [0.45, 0.38, 0.24] };
  return {
    root,
    update(dt, o) { // o: { on, tod, wet, sun(Vector3), race }
      const on = !!o.on && (o.wet || 0) < 0.5; if (!on) { if (vis) { root.visible = false; vis = false; } return; } if (!vis) { root.visible = true; vis = true; } t += dt;
      const tod = o.tod || 'siang', low = tod === 'pagi' || tod === 'sore', dayK = tod === 'siang' ? 0.8 : 1, clear = 1 - clamp((o.wet || 0) * 2, 0, 1), sun = o.sun;
      // lens flare
      sunP.copy(cam.position).addScaledVector(sun, 800); v.copy(sunP).project(cam); const inFront = v.z < 1 && v.z > -1, edge = Math.max(Math.abs(v.x), Math.abs(v.y)), lv = inFront ? clamp(1 - edge / 1.35, 0, 1) * dayK * clear : 0, H = 2 * 60 * Math.tan(cam.fov * Math.PI / 360);
      for (const g of flare) { g.s.visible = lv > 0.01; if (lv <= 0.01) continue; nd.set(v.x * g.f, v.y * g.f, 0.5).unproject(cam).sub(cam.position).normalize(); g.s.position.copy(cam.position).addScaledVector(nd, 60); const sc = g.sz * H * (g.f === 1 ? 1 : 1 + 0.4 * edge); g.s.scale.set(sc, sc, 1); g.s.material.opacity = clamp(lv * g.k * (low ? 1.15 : 0.85), 0, 1) * (g.f === 1 && g.sz > 0.3 ? 0.65 : 0.4); }
      // pendar horizon
      horizon.visible = low; if (low) { const f = cam.getWorldDirection ? 1 : 1; nd.set(sun.x, 0, sun.z).normalize(); horizon.position.copy(cam.position).addScaledVector(nd, 700); horizon.position.y = 25; horizon.scale.set(900, 160, 1); horizon.material.color.setHex(tod === 'sore' ? 0xff8a3a : 0xffc088); horizon.material.opacity = (tod === 'sore' ? 0.5 : 0.32) * clear * f; }
      // debu cahaya
      dmat.opacity = (low ? 0.55 : 0.35) * clear; const pa = dgeo.attributes.position.array; for (let i = 0; i < ND; i++) { const j = i * 3; dp[j] += dv[j] * dt; dp[j + 1] += dv[j + 1] * dt; dp[j + 2] += dv[j + 2] * dt + Math.sin(t * 0.7 + i) * 0.02 * dt; for (const a of [0, 2]) { if (dp[j + a] > 20) dp[j + a] -= 40; else if (dp[j + a] < -20) dp[j + a] += 40; } if (dp[j + 1] > 9) dp[j + 1] = 0.3; pa[j] = cam.position.x + dp[j]; pa[j + 1] = dp[j + 1]; pa[j + 2] = cam.position.z + dp[j + 2]; } dgeo.attributes.position.needsUpdate = true;
      // kabut pagi
      const mk = tod === 'pagi' ? 0.13 : tod === 'sore' ? 0.04 : 0; for (const s of mist) { const u = s.userData; u.a += dt * 0.01; s.visible = mk > 0; if (!mk) continue; s.position.set(cam.position.x + Math.cos(u.a) * u.r, u.y + Math.sin(t * 0.2 + u.ph) * 0.4, cam.position.z + Math.sin(u.a * 1.3) * u.r); s.material.opacity = mk * clear * (0.6 + 0.4 * Math.sin(t * 0.3 + u.ph)); }
      // debu roda dari rumput/kerikil
      const race = o.race; if (race) { for (const e of race.entries) { const c = e.car, dx = c.x - cam.position.x, dz = c.z - cam.position.z; if (dx * dx + dz * dz > 90 * 90 || c.speed < 9 || !c.surf) continue; for (let w = 2; w < 4; w++) { const k = DUSTK[c.surf[w] && c.surf[w].kind]; if (!k || Math.random() > Math.min(1, c.speed / 40)) continue; const i = pi++ % NP, j = i * 3, sx = Math.sin(c.psi), cz = Math.cos(c.psi), s = w === 2 ? 1 : -1; pp[j] = c.x - sx * 1.8 + cz * 0.8 * s; pp[j + 1] = 0.2; pp[j + 2] = c.z - cz * 1.8 - sx * 0.8 * s; pv[j] = -sx * c.speed * 0.1 + (Math.random() - 0.5) * 2; pv[j + 1] = 1.2 + Math.random() * 2; pv[j + 2] = -cz * c.speed * 0.1 + (Math.random() - 0.5) * 2; life[i] = 1 + Math.random() * 0.8; pb[j] = k[0]; pb[j + 1] = k[1]; pb[j + 2] = k[2]; } } }
      for (let i = 0; i < NP; i++) { const j = i * 3; if (life[i] <= 0) { pp[j + 1] = -50; continue; } life[i] -= dt; pp[j] += pv[j] * dt; pp[j + 1] += pv[j + 1] * dt; pp[j + 2] += pv[j + 2] * dt; pv[j] *= 1 - dt * 1.3; pv[j + 2] *= 1 - dt * 1.3; pv[j + 1] *= 1 - dt * 0.9; }
      for (let i = 0; i < NP; i++) { const j = i * 3, f = life[i] > 0 ? clamp(life[i], 0, 1) : 0; pc[j] = pb[j] * f; pc[j + 1] = pb[j + 1] * f; pc[j + 2] = pb[j + 2] * f; } pg.attributes.color.needsUpdate = true; pg.attributes.position.needsUpdate = true;
    },
  };
}
