// APEX GP v127 — KARAKTER BERANIMASI DI PODIUM (animasi sungguhan + pose).
// Model karakter statis (tanpa tulang) dari models/char/*.glb dengan morph target pose. Gerak dibuat dari:
//  - blend bobot morph (lengan benar-benar bergerak), dan
//  - "tulang virtual" di vertex shader: tekuk lutut, condong, putar badan, goyang pinggul, tengok/angguk/miring kepala.
// Logika gerak ada di podiumanim.js (klip, crossfade, pegas teredam, irama 118 BPM). Gagal memuat model = podium tetap jalan tanpa karakter.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CHAR_INFO } from './charselect.js?v=113';
import { createAnimator } from './podiumanim.js?v=1';

const loader = new GLTFLoader(), cache = new Map();
function load(id) {
  if (!cache.has(id)) cache.set(id, new Promise(res => {
    try {
      const info = CHAR_INFO[id]; if (!info) return res(null);
      loader.load(info.file, g => {
        g.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false; } });
        const b = new THREE.Box3().setFromObject(g.scene); res({ scene: g.scene, minY: b.min.y, H: Math.max(0.5, b.max.y - b.min.y) });
      }, undefined, e => { console.warn('podium: karakter ' + id + ' gagal dimuat', e); res(null); });
    } catch (e) { res(null); }
  }));
  return cache.get(id);
}
export const preload = ids => Promise.all([...new Set(ids.filter(Boolean))].map(load));   // muat semua model sebelum adegan dimulai

// ---- tulang virtual (vertex shader) ----
const DECL = `
uniform vec4 uP0; // lean, side, twist, squash(m)
uniform vec4 uP1; // headYaw, headPitch, headRoll, sway(m)
uniform vec4 uYY; // hipY, neckY, tinggi, -
mat3 podRot(vec3 a){ float cx=cos(a.x),sx=sin(a.x),cy=cos(a.y),sy=sin(a.y),cz=cos(a.z),sz=sin(a.z);
  mat3 rx=mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx); mat3 ry=mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy); mat3 rz=mat3(cz,sz,0., -sz,cz,0., 0.,0.,1.); return ry*rx*rz; }
vec3 podPos(vec3 p, float ry){
  float H=uYY.z, ws=smoothstep(.10*H,.52*H,ry);
  p.y-=uP0.w*ws;
  float wt=smoothstep(uYY.x-.06*H,uYY.x+.14*H,ry), wh=smoothstep(uYY.y-.025*H,uYY.y+.05*H,ry);
  vec3 piv=vec3(0.,uYY.x-uP0.w*smoothstep(.10*H,.52*H,uYY.x),0.);
  mat3 R=podRot(vec3(uP0.x,uP0.z,uP0.y));
  p=mix(p,R*(p-piv)+piv,wt); p.x+=uP1.w*wt;
  vec3 nk=R*(vec3(0.,uYY.y-uP0.w*smoothstep(.10*H,.52*H,uYY.y),0.)-piv)+piv; nk.x+=uP1.w;
  mat3 Rh=podRot(vec3(uP1.y,uP1.x,uP1.z));
  return mix(p,Rh*(p-nk)+nk,wh);
}
vec3 podNrm(vec3 n, float ry){
  float H=uYY.z, wt=smoothstep(uYY.x-.06*H,uYY.x+.14*H,ry), wh=smoothstep(uYY.y-.025*H,uYY.y+.05*H,ry);
  n=mix(n,podRot(vec3(uP0.x,uP0.z,uP0.y))*n,wt); n=mix(n,podRot(vec3(uP1.y,uP1.x,uP1.z))*n,wh); return normalize(n);
}`;
function patch(sh, U) {
  sh.uniforms.uP0 = U.p0; sh.uniforms.uP1 = U.p1; sh.uniforms.uYY = U.yy;
  let v = sh.vertexShader.replace('#include <common>', '#include <common>\n' + DECL);
  if (v.includes('#include <defaultnormal_vertex>')) v = v.replace('#include <defaultnormal_vertex>', 'objectNormal = podNrm(objectNormal, position.y);\n#include <defaultnormal_vertex>');
  if (v.includes('#include <morphtarget_vertex>')) v = v.replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\ntransformed = podPos(transformed, position.y);');
  sh.vertexShader = v;
}
function rig(model, minY, H) {
  const U = { p0: { value: new THREE.Vector4() }, p1: { value: new THREE.Vector4() }, yy: { value: new THREE.Vector4(minY + .52 * H, minY + .845 * H, H, 0) } };
  model.traverse(o => {
    if (!o.isMesh) return; const arr = Array.isArray(o.material);
    const ms = (arr ? o.material : [o.material]).map(m => { const c = m.clone(); c.onBeforeCompile = sh => patch(sh, U); c.customProgramCacheKey = () => 'podpose3'; return c; });
    o.material = arr ? ms : ms[0];
  });
  return U;
}

const DELAY = [2.0, 1.2, 0.5];   // detik sampai karakter muncul: P3 -> P2 -> P1
const YAW = [0, 0.26, -0.26];    // P2 (kiri) & P3 (kanan) menghadap sedikit ke tengah
const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1, u = t - 1; return 1 + c3 * u * u * u + c1 * u * u; };
const POSES = ['juara', 'hormat', 'tunjuk', 'siap', 'silang'];

let grp = null, figs = [], token = 0, GT = 0, burstFlag = false;
export const takeBurst = () => { const b = burstFlag; burstFlag = false; return b; };   // true sekali saat juara 1 muncul (untuk ledakan confetti)
export function clear() { token++; if (grp && grp.parent) grp.parent.remove(grp); grp = null; figs = []; GT = 0; burstFlag = false; }   // TIDAK dispose: geometri/tekstur dipakai bersama cache
// origin: posisi dunia pusat podium; xs/tops: posisi X dan tinggi tiap blok (indeks 0 = juara 1); ids: id karakter per peringkat
export function attach(scene, origin, xs, tops, ids) {
  clear(); const my = token; grp = new THREE.Group(); grp.position.copy(origin); scene.add(grp);
  ids.forEach((id, rank) => {
    load(id).then(d => {
      if (my !== token || !d || !grp) return;
      const root = new THREE.Group(), model = d.scene.clone(true); root.add(model);
      root.position.set(xs[rank], tops[rank], -0.25); root.scale.setScalar(0.001); root.visible = false; grp.add(root);
      const U = rig(model, d.minY, d.H), metas = [], idx = [];
      model.traverse(o => { if (o.isMesh && o.morphTargetInfluences && o.morphTargetDictionary) metas.push(o); });
      for (const m of metas) { const map = {}; for (const p of POSES) { const k = Object.keys(m.morphTargetDictionary).find(n => n.toLowerCase().includes(p)); if (k) map[p] = m.morphTargetDictionary[k]; } idx.push(map); }
      figs.push({ rank, root, model, U, metas, idx, H: d.H, t: 0, popped: false, an: createAnimator(rank), baseY: tops[rank] });
    });
  });
}
export function update(dt) {
  if (!figs.length) return; GT += dt;
  for (const f of figs) {
    f.t += dt; const lt = f.t - DELAY[f.rank]; if (lt < 0) { f.root.visible = false; continue; } f.root.visible = true;
    const pop = Math.min(1, lt / 0.6); f.root.scale.setScalar(Math.max(0.001, easeOutBack(pop)));
    if (pop >= 1 && !f.popped) { f.popped = true; f.an.land(.06); if (f.rank === 0) burstFlag = true; }
    const P = f.an.step(dt, GT), H = f.H;
    for (let i = 0; i < f.metas.length; i++) { const inf = f.metas[i].morphTargetInfluences, map = f.idx[i]; for (const p of POSES) if (map[p] !== undefined) inf[map[p]] = P[p]; }
    f.U.p0.value.set(P.lean, P.side, P.twist, P.squash * H); f.U.p1.value.set(P.hy, P.hp, P.hr, P.sway * H);
    f.root.position.y = f.baseY + (pop >= 1 ? P.hop : 0);
    f.root.rotation.y = YAW[f.rank] + Math.sin(lt * .9 + f.rank * 1.7) * .05;
  }
}
