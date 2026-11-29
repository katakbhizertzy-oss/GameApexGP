// APEX GP v33 — PENCAHAYAAN MALAM-HUJAN LANJUTAN (menambah kilat/guntur, lampu jalan, dan aspal basah yang sudah ada):
//  • lampu belakang tiap mobil (lebih terang saat mengerem) + "rain light" berkedip (aturan F1 saat basah) dengan halo aditif;
//  • pantulan lampu belakang memanjang di aspal basah (streak merah) dan kolam cahaya lampu depan di depan mobil lawan (malam);
//  • semprotan air (rooster tail) dari roda belakang mobil di lintasan basah, memakai pool partikel tunggal (CPU murah, maks 8 pemancar terdekat).
// Semua efek aditif tanpa lampu nyata, jadi ringan di HP. update() dipanggil tiap frame dari main.js.
import * as THREE from 'three';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function glowTex(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,.35)') { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, inner); r.addColorStop(0.35, mid); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function createNightRain(scene) {
  const tex = glowTex(), add = (col, o = 0) => new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const rigs = new Map(), root = new THREE.Group(); root.name = 'nightrain'; scene.add(root);
  const mk = e => { const tail = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xff2a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), streak = new THREE.Mesh(flat, add(0xff3020)), pool = new THREE.Mesh(flat, add(0xfff0d8)); for (const o of [tail, streak, pool]) { o.renderOrder = 6; o.frustumCulled = false; root.add(o); } return { tail, streak, pool }; };
  // semprotan air
  const NP = 360, pos = new Float32Array(NP * 3), col = new Float32Array(NP * 3), vel = new Float32Array(NP * 3), life = new Float32Array(NP); let pi = 0;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sprayMat = new THREE.PointsMaterial({ size: 1.6, map: tex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false }), spray = new THREE.Points(geo, sprayMat); spray.frustumCulled = false; spray.renderOrder = 7; root.add(spray); for (let i = 0; i < NP; i++) pos[i * 3 + 1] = -50;
  let t = 0, tint = new THREE.Color(0x8a9db8);
  return {
    root,
    update(dt, race, playerVis, cam, o) { // o: { wet 0..1, rain 0..1, night bool, dusk 0..1 }
      t += dt; const wet = o.wet || 0, night = o.night ? 1 : 0, dark = clamp((o.dark ?? night), 0, 1); root.visible = !!race && (dark > 0.2 || wet > 0.2);
      if (!root.visible) return; const ents = race.entries, near = [];
      for (const e of ents) { let r = rigs.get(e); if (!r) { r = mk(e); rigs.set(e, r); } const c = e.car, dx = c.x - cam.position.x, dz = c.z - cam.position.z, d2 = dx * dx + dz * dz, vis = d2 < 260 * 260 && !e.out; for (const k of ['tail', 'streak', 'pool']) r[k].visible = vis; if (!vis) continue;
        const sx = Math.sin(c.psi), cz = Math.cos(c.psi), brake = c.ax < -6 ? 1 : 0, blink = wet > 0.2 ? (Math.floor(t * 4 + ents.indexOf(e)) % 2 ? 1 : 0.35) : 1, lv = clamp(0.35 + 0.65 * brake, 0, 1) * blink * (0.35 + 0.65 * dark);
        r.tail.position.set(c.x - sx * 2.3, 0.62, c.z - cz * 2.3); const sc = 0.5 + 1.1 * lv * (e.isPlayer ? 1 : 1); r.tail.scale.set(sc, sc, 1); r.tail.material.opacity = lv * (0.5 + 0.5 * Math.min(1, d2 > 3600 ? 1.4 : 1));
        r.streak.position.set(c.x - sx * 7, 0.05, c.z - cz * 7); r.streak.rotation.y = c.psi; r.streak.scale.set(1.5, 1, 11); r.streak.material.opacity = wet * 0.55 * lv * clamp(0.3 + dark, 0, 1) * (brake ? 1.3 : 0.8);
        const hp = night && !e.isPlayer; r.pool.visible = vis && hp; if (hp) { r.pool.position.set(c.x + sx * 9, 0.06, c.z + cz * 9); r.pool.rotation.y = c.psi; r.pool.scale.set(8, 1, 15); r.pool.material.opacity = (0.1 + 0.22 * wet) * clamp(1 - d2 / 22000, 0, 1); }
        if (wet > 0.25 && c.speed > 30 && d2 < 70 * 70) near.push({ e, d2 }); }
      // pancar semprotan
      near.sort((a, b) => a.d2 - b.d2); const em = near.slice(0, 8); for (const { e } of em) { const c = e.car, sx = Math.sin(c.psi), cz = Math.cos(c.psi), k = clamp((c.speed - 25) / 60, 0, 1) * wet, n = Math.min(4, Math.floor(k * 3 + Math.random() * 1.5)); for (let q = 0; q < n; q++) { const i = pi++ % NP, s = Math.random() < 0.5 ? 1 : -1, j = i * 3;
          pos[j] = c.x - sx * 1.9 + cz * 0.8 * s; pos[j + 1] = 0.25; pos[j + 2] = c.z - cz * 1.9 - sx * 0.8 * s; vel[j] = -sx * c.speed * 0.18 + (Math.random() - 0.5) * 3; vel[j + 1] = 2 + Math.random() * 3.5; vel[j + 2] = -cz * c.speed * 0.18 + (Math.random() - 0.5) * 3; life[i] = 0.8 + Math.random() * 0.6; } }
      const lum = night ? 0.5 : 0.28; tint.setHex(night ? 0x9fb4d8 : 0xb4c0cc);
      for (let i = 0; i < NP; i++) { const j = i * 3; if (life[i] <= 0) { col[j] = col[j + 1] = col[j + 2] = 0; continue; } life[i] -= dt; vel[j + 1] -= 6 * dt; pos[j] += vel[j] * dt; pos[j + 1] = Math.max(0.05, pos[j + 1] + vel[j + 1] * dt); pos[j + 2] += vel[j + 2] * dt; vel[j] *= 1 - dt * 1.6; vel[j + 2] *= 1 - dt * 1.6; const f = clamp(life[i] / 1.2, 0, 1) * lum * Math.min(1, wet + 0.2); col[j] = tint.r * f; col[j + 1] = tint.g * f; col[j + 2] = tint.b * f; }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
    clear() { for (const r of rigs.values()) for (const k of ['tail', 'streak', 'pool']) { root.remove(r[k]); r[k].material.dispose(); } rigs.clear(); life.fill(0); },
  };
}
