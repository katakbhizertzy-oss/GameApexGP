// v32a: KRU PIT 100% BERTULANG + ANIMASI. Model chibi tanpa tulang (Koharu, Azusa) dihapus; 7 orang kini memakai 3 model bertulang (Koyuki, Erika, Otogi) + 4 varian warna rambut.
// Tiap orang punya Motion sendiri (src/crewanim.js): lari dengan siklus kaki sungguhan yang disinkronkan ke jarak tempuh (tanpa "meluncur"), percepatan/pengereman, belok mengikuti jalur, napas + goyang berat badan + tengok saat menunggu,
// jongkok-bongkar-pasang roda dengan pistol roda, sinyal tangan, sorak dengan gaya berbeda, plus tugas staf (papan STOP/GO, pembersih visor, pemadam api) yang alatnya mengikuti tangan kanan. Rambut/rok bergoyang (gerak sekunder di CrewRig).
// Dipasang ke servis pit pemain (race.player.svc); gagal dimuat -> servis tetap berjalan tanpa kru.
import * as THREE from 'three';
import { CrewRig } from './crewrig.js?v=85';
import { Motion, STYLES, clamp, lerp, ss } from './crewanim.js?v=85';
import { P } from './sim.js';
// wheel = roda yang ditangani (0 depan-kiri, 1 depan-kanan, 2 belakang-kiri, 3 belakang-kanan); style = indeks kepribadian di STYLES; h = faktor tinggi badan
export const CREW = [
  { id: 'koyuki', name: 'Koyuki', file: 'models/crew/koyuki.glb?v=85', wheel: 0, style: 0, h: 1.0 }, { id: 'erika', name: 'Erika', file: 'models/crew/erika.glb?v=85', wheel: 1, style: 1, h: 0.98 },
  { id: 'otogi', name: 'Otogi', file: 'models/crew/otogi.glb?v=85', wheel: 2, style: 2, h: 1.03 }, { id: 'koyuki_b', name: 'Koyuki-B', file: 'models/crew/koyuki_b.glb?v=85', wheel: 3, style: 3, h: 0.97 }];
// staf tambahan. role: lolli = papan STOP/GO di depan mobil; visor = tongkat pembersih visor di samping kokpit; fire = pemadam api di depan-garasi.
export const STAFF = [
  { id: 'erika_b', name: 'Erika-B', file: 'models/crew/erika_b.glb?v=85', role: 'lolli', hold: 'sign', style: 4, h: 1.0 }, { id: 'otogi_b', name: 'Otogi-B', file: 'models/crew/otogi_b.glb?v=85', role: 'visor', hold: 'visor', style: 5, h: 1.0 },
  { id: 'koyuki_c', name: 'Koyuki-C', file: 'models/crew/koyuki_c.glb?v=85', role: 'fire', hold: 'fire', style: 6, h: 1.04 }];
export const COMP_COLOR = { soft: 0xe8202a, medium: 0xffd200, hard: 0xf2f2f2, inter: 0x19b24b, wet: 0x1e6bff };
const S = 1.72, U = 1 / S, PI2 = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), XA = new THREE.Vector3(1, 0, 0), ZA = new THREE.Vector3(0, 0, 1);
const _h = new THREE.Vector3(), _qy = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
const yawTo = v => Math.atan2(v.x, v.z), angDiff = (b, a) => ((b - a + Math.PI) % PI2 + PI2) % PI2 - Math.PI, lerpAngle = (a, b, t) => a + angDiff(b, a) * t;
// ---- roda cadangan ----
function makeWheel() { const g = new THREE.Group(), w = new THREE.Group(), blk = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9 }), rim = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 0.8, roughness: 0.35 }), band = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.3, 28), blk), r = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.31, 20), rim), t1 = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.02, 8, 32), band), t2 = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.02, 8, 32), band);
  t1.position.y = 0.151; t2.position.y = -0.151; t1.rotation.x = t2.rotation.x = Math.PI / 2; w.add(tyre, r, t1, t2); g.add(w); g.band = band; g.inner = w; g.visible = false; for (const m of [tyre, r, t1, t2]) m.castShadow = true; return g; }
// ---- alat staf (satuan dunia/meter; berdiri sendiri di this.grp, ditaruh tiap frame di tangan kanan) ----
function makeProp(role) { const g = new THREE.Group(), mat = (c, r = 0.6, mt = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt, side: THREE.DoubleSide }), o = { g }, add = (geo, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; };
  if (role === 'lolli') { add(new THREE.CylinderGeometry(0.016, 0.016, 1.55, 8), mat(0x2b2d33), 0, 0.225, 0); o.disc = add(new THREE.CylinderGeometry(0.2, 0.2, 0.018, 28), mat(0xe8202a, 0.5), 0, 1.0, 0); o.disc.rotation.x = Math.PI / 2; const ring = add(new THREE.TorusGeometry(0.2, 0.016, 8, 32), mat(0xffffff), 0, 1.0, 0); o.bar = add(new THREE.BoxGeometry(0.28, 0.06, 0.02), mat(0xffffff), 0, 1.0, 0.014); }
  else if (role === 'visor') { const h = add(new THREE.CylinderGeometry(0.014, 0.014, 0.8, 8), mat(0x8a8f98, 0.4, 0.5), 0, 0, 0.3); h.rotation.x = Math.PI / 2; add(new THREE.BoxGeometry(0.26, 0.07, 0.022), mat(0x4aa8ff, 0.8), 0, 0, 0.72); add(new THREE.BoxGeometry(0.26, 0.016, 0.026), mat(0x15161a, 0.9), 0, -0.043, 0.72); }
  else { add(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 14), mat(0xd8202a, 0.45, 0.2), 0, -0.1, 0); add(new THREE.CylinderGeometry(0.073, 0.073, 0.05, 14), mat(0xffffff, 0.6), 0, -0.02, 0); add(new THREE.CylinderGeometry(0.04, 0.055, 0.06, 12), mat(0x15161a, 0.5, 0.4), 0, 0.13, 0); add(new THREE.BoxGeometry(0.03, 0.03, 0.14), mat(0x15161a), 0, 0.17, 0.04);
    const n = add(new THREE.CylinderGeometry(0.011, 0.016, 0.22, 8), mat(0x15161a), 0, 0.12, 0.13); n.rotation.x = Math.PI / 2.4; }
  g.visible = false; return o; }
const UPV = UP;
function orientWheel(g, axis) { g.inner.quaternion.setFromUnitVectors(UPV, axis); }
export class PitCrew {
  constructor(scene) { this.scene = scene; this.grp = new THREE.Group(); this.grp.visible = false; scene.add(this.grp); this.m = []; this.x = []; this.loading = null; this.loaded = false; this.failed = false; this.phase = 'idle'; this.tt = 0; this.cheerT = 0; this.last = null; this.arrived = 0; this.jig = 1; }
  // loadModel: bisa diganti di tes. Mengembalikan Object3D model (scene GLB) atau null.
  async loadModel(url) { const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'); return new Promise(res => { try { new GLTFLoader().load(url, g => res(g.scene), undefined, e => { console.warn('kru pit gagal dimuat', url, e); res(null); }); } catch (e) { res(null); } }); }
  load() { if (!this.loading) this.loading = (async () => { const all = [...CREW, ...STAFF], models = await Promise.all(all.map(c => this.loadModel(c.file)));
      all.forEach((c, k) => { const model = models[k]; if (!model) { this.failed = true; return; } const holder = new THREE.Group(); holder.scale.set(S, S, S); holder.visible = false; holder.add(model);
        model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; } }); // GLB sudah dibersihkan: hanya badan/wajah/rambut (tanpa senjata, ruangan, halo, FX, outline)
        const rig = new CrewRig(model); if (!rig.ok) { this.failed = true; return; } rig.jig = this.jig; this.grp.add(holder);
        const e = { c, holder, model, rig, mo: new Motion(STYLES[c.style % STYLES.length]), path: [], pd: 0, len: 0, pos: new THREE.Vector3(), yaw: 0, v: 0, mode: 'hidden', appear: 0, lastIt: null, hs: c.h || 1 };
        if (!c.role) { const nw = makeWheel(), ow = makeWheel(); this.grp.add(nw, ow); Object.assign(e, { nw, ow, W: null, O: null, S1: null, S0: null }); this.m.push(e); }
        else { e.prop = makeProp(c.role); this.grp.add(e.prop.g); e.face = new THREE.Vector3(0, 0, 1); this.x.push(e); } });
      this.loaded = this.m.length > 0; })(); return this.loading; }
  // geometri roda dalam dunia
  geom(car, T) { const sn = Math.sin(car.psi), cs = Math.cos(car.psi), F = new THREE.Vector3(sn, 0, cs), Lf = new THREE.Vector3(cs, 0, -sn), side = T && T.pit ? T.pit.side : 1, G = Lf.clone().multiplyScalar(side), a = P.L * (1 - P.wd), b = P.L * P.wd; return { F, Lf, G, side, a, b, C: new THREE.Vector3(car.x, 0, car.z) }; }
  wheelPos(g, i) { const xf = i < 2 ? g.a : -g.b, yl = (i % 2 ? -1 : 1) * P.tw / 2; return g.C.clone().addScaledVector(g.F, xf).addScaledVector(g.Lf, yl); }
  buildPath(m, g) { const i = m.c.wheel, W = this.wheelPos(g, i), sg = i % 2 ? -1 : 1, O = g.Lf.clone().multiplyScalar(sg), S1 = W.clone().addScaledVector(O, 0.62), xf = i < 2 ? g.a : -g.b, S0 = g.C.clone().addScaledVector(g.G, 9.5).addScaledVector(g.F, xf), garageSide = sg === g.side;
    const pts = [S0]; if (!garageSide) { pts.push(g.C.clone().addScaledVector(g.G, 3.2).addScaledVector(g.F, -g.b - 2.6)); pts.push(g.C.clone().addScaledVector(g.G, -(P.tw / 2 + 1.5)).addScaledVector(g.F, -g.b - 2.6)); } pts.push(S1); m.W = W; m.O = O; m.S1 = S1; m.S0 = S0; m.path = pts; m.len = pts.reduce((s, p, k) => k ? s + p.distanceTo(pts[k - 1]) : 0, 0); m.face = O.clone().multiplyScalar(-1); }
  // posisi tugas staf: st = titik berdiri, face = arah hadap (ke mobil), jalur lurus dari garasi (lateral 9.5 m)
  buildStaff(s, g) { const R = s.c.role, C = g.C, st = C.clone(), aim = C.clone(); if (R === 'lolli') { st.addScaledVector(g.F, g.a + 2.8); aim.addScaledVector(g.F, g.a); } else if (R === 'visor') { st.addScaledVector(g.F, 0.3).addScaledVector(g.G, P.tw / 2 + 0.55); aim.addScaledVector(g.F, 0.3); } else { st.addScaledVector(g.F, g.a + 1.7).addScaledVector(g.G, 2.0); aim.addScaledVector(g.F, g.a + 0.6); }
    const lat = st.clone().sub(C).dot(g.G), S0 = st.clone().addScaledVector(g.G, 9.5 - lat); s.st = st; s.path = [S0, st]; s.len = S0.distanceTo(st); s.face.copy(aim).sub(st).setY(0).normalize(); }
  atPath(m, d, out) { const pts = m.path; let rem = Math.max(0, d); for (let k = 1; k < pts.length; k++) { const l = pts[k].distanceTo(pts[k - 1]); if (rem <= l || k === pts.length - 1) { const t = l > 0 ? clamp(rem / l, 0, 1) : 1; out.copy(pts[k - 1]).lerp(pts[k], t); m.dirv = pts[k].clone().sub(pts[k - 1]).normalize(); return out; } rem -= l; } return out.copy(pts[pts.length - 1]); }
  all() { return [...this.m, ...this.x]; }
  hide() { this.grp.visible = false; for (const e of this.all()) { e.holder.visible = false; e.mode = 'hidden'; e.v = 0; if (e.nw) e.nw.visible = e.ow.visible = false; if (e.prop) e.prop.g.visible = false; } this.phase = 'idle'; }
  // sv = race.player.svc (atau null). car = mobil pemain.
  update(dt, car, sv, T) { if (!this.loaded) return; dt = Math.min(Math.max(dt, 0), 0.05); const g = this.geom(car, T);
    if (sv && (this.phase === 'idle' || this.phase === 'leave' || this.phase === 'cheer')) { this.phase = 'arrive'; this.tt = 0; this.grp.visible = true;
      for (const e of this.all()) { if (e.c.role) this.buildStaff(e, g); else { this.buildPath(e, g); e.nw.visible = true; e.ow.visible = false; e.nwHeld = true; e.oldDown = false; e.ck = 0; } e.pd = 0; e.v = 0; e.mode = 'run'; e.holder.visible = true; e.appear = 0; e.lastIt = null; e.mo.reset(); e.rig.resetSecondary(); this.atPath(e, 0, e.pos); e.yaw = yawTo(e.dirv || new THREE.Vector3(0, 0, 1)); }
      this.last = null; }
    if (!sv && (this.phase === 'arrive' || this.phase === 'work')) { this.phase = 'cheer'; this.cheerT = 0; }
    if (this.phase === 'idle') return; this.tt += dt; if (sv) this.last = sv;
    const sg2 = this.last || {}, prevC = sg2.prev || car.setup.compound, newC = sg2.comp || prevC;
    let p = -1; if (sv && sv.st === 'work') { p = clamp(sv.t / sv.dur, -1, 1); this.phase = 'work'; }
    for (const e of this.all()) this.person(e, dt, g, p, prevC, newC);
    if (this.phase === 'cheer') { this.cheerT += dt; if (this.cheerT > 1.15 && (car.speed > 6 || this.cheerT > 3.5)) { this.phase = 'leave'; for (const e of this.all()) { e.pd = e.len; e.mode = 'run'; e.v = 0; } } }
    if (this.phase === 'leave') { this.arrived = 0; for (const e of this.all()) if (e.pd <= 0.05) this.arrived++; if (this.arrived === this.m.length + this.x.length) this.hide(); } }
  // satu orang per frame: gerak di jalur (percepatan/pengereman/belok) -> niat animasi -> pose -> alat
  person(e, dt, g, p, prevC, newC) { const ph = this.phase, staff = !!e.c.role, st = e.mo.st;
    if (ph !== 'cheer' && ph !== 'leave') { if (staff) this.buildStaff(e, g); else this.buildPath(e, g); } else if (!staff) e.W = this.wheelPos(g, e.c.wheel);
    const pos = e.pos; let dist = 0, moving = false, dirSign = 1;
    if ((ph === 'arrive' || ph === 'work') && e.mode === 'run') { const vmax = ph === 'work' ? 9.5 : 6.8, rem = Math.max(0, e.len - e.pd); e.v = Math.min(vmax, e.v + 16 * dt, Math.sqrt(2 * 12 * rem) + 0.8); dist = Math.min(e.v * dt, rem); e.pd += dist; this.atPath(e, e.pd, pos); moving = true; if (e.pd >= e.len - 0.02) { e.mode = 'ready'; e.v = 0; moving = false; } }
    else if (ph === 'leave' && e.mode === 'run') { e.v = Math.min(7.5, e.v + 16 * dt, Math.sqrt(2 * 12 * Math.max(0, e.pd)) + 0.8); dist = Math.min(e.v * dt, e.pd); e.pd = Math.max(0, e.pd - dist); this.atPath(e, e.pd, pos); moving = e.pd > 0.05; dirSign = -1; if (!moving) e.v = 0; }
    else { pos.copy(staff ? e.st : e.S1); e.v = 0; if (ph === 'cheer') e.mode = 'ready'; }   /* sudah di posisi (atau sorak datang lebih cepat: langsung ke posisi) */
    const faceV = staff ? e.face : e.face || new THREE.Vector3(0, 0, 1), tgt = moving ? yawTo((e.dirv || faceV).clone().multiplyScalar(dirSign)) : yawTo(faceV), y0 = e.yaw; e.yaw = lerpAngle(e.yaw, tgt, 1 - Math.exp(-(moving ? 10 : 7) * dt)); const turn = dt > 0 ? angDiff(e.yaw, y0) / dt : 0;
    e.appear = Math.min(1, e.appear + dt * 3.5); const k = 0.001 + 0.999 * (1 - Math.pow(1 - e.appear, 3)), hold = staff ? e.c.hold : (ph === 'cheer' || (ph === 'leave' && !e.oldDown) ? 'free' : 'wheel'), go = ph === 'cheer' || ph === 'leave' || p >= 0.97;
    let it, propMode = 'none';
    if (moving) { it = { s: 'move', hold, role: e.c.role, v: e.v, dist, turn }; propMode = ph === 'leave' ? 'oldCarry' : 'carry'; }
    else if (ph === 'cheer') { propMode = 'old'; it = this.cheerT >= st.react || !e.lastIt ? { s: 'cheer', hold, role: e.c.role } : e.lastIt; }
    else if (ph === 'leave') { it = { s: 'ready', hold, role: e.c.role }; propMode = 'oldCarry'; }
    else if (staff) it = { s: 'ready', hold, role: e.c.role, work: ph === 'work' && p > 0 && p < 0.95 ? 1 : 0, act: go ? 1 : 0 };
    else { if (ph === 'work') { it = { s: 'work', hold: 'wheel', p, hz: 0.62 * U, hy: 0.33 * U + 0.02 }; propMode = p <= 0.06 ? 'carry' : p < 0.4 ? 'ground' : p < 0.5 ? 'oldOff' : p < 0.64 ? 'newOn' : 'mounted'; } else { it = { s: 'ready', hold: 'wheel' }; propMode = 'carry'; } }
    if (!(ph === 'cheer' && it.s !== 'cheer')) e.lastIt = it;
    const pose = e.mo.step(dt, it); e.holder.position.copy(pos); e.holder.rotation.y = e.yaw; const sc = S * e.hs * k; e.holder.scale.set(sc, sc, sc); e.holder.updateMatrixWorld(true); e.rig.pose(pose, dt);
    if (staff) this.prop(e, ph, go, e.mo.t, k, moving); else this.props(e, propMode, p, prevC, newC, k); }
  // alat staf mengikuti tangan kanan; arah mengikuti badan
  prop(e, ph, go, t, k, moving) { const R = e.c.role, pr = e.prop, g = pr.g; g.visible = e.holder.visible; if (!g.visible) return; e.rig.handWorld('R', _h); g.position.copy(_h); g.scale.set(k, k, k); _qy.setFromAxisAngle(UP, e.yaw); const act = e.mo.act, ready = e.mode === 'ready' && !moving;
    if (R === 'lolli') { pr.disc.material.color.set(go ? 0x19b24b : 0xe8202a); pr.bar.visible = !go; _qa.setFromAxisAngle(XA, ready ? 0.06 - 0.1 * act : 0.22); _qb.setFromAxisAngle(ZA, go && ready ? Math.sin(t * 8.5) * 0.28 : 0.03 * Math.sin(t * 1.3)); g.quaternion.copy(_qy).multiply(_qa).multiply(_qb); }
    else if (R === 'visor') { _qa.setFromAxisAngle(XA, -(ready ? 0.5 + 0.35 * act : 0.3)); _qb.setFromAxisAngle(UP, ready ? 0.12 * Math.sin(t * 11 + e.mo.st.seed) * (1 - act) : 0); g.quaternion.copy(_qy).multiply(_qb).multiply(_qa); }
    else { _qa.setFromAxisAngle(XA, ready ? 0.22 - 0.5 * act : 0.3); _qb.setFromAxisAngle(ZA, act * Math.sin(t * 10) * 0.15); g.quaternion.copy(_qy).multiply(_qa).multiply(_qb); } }
  // roda cadangan/lama mengikuti tangan atau tanah, sesuai progres servis p
  props(m, mode, p, prevC, newC, kk) { const nw = m.nw, ow = m.ow, W = m.W; if (!W || !m.O) return; const hubW = W.clone().addScaledVector(m.O, 0.2); hubW.y = 0.33; const gNew = (m.S1 || W).clone().addScaledVector(m.O, 0.15); gNew.y = 0.15; const gOld = W.clone().addScaledVector(m.O, 1.3); gOld.y = 0.15;
    nw.band.color.set(COMP_COLOR[newC] || 0xffffff); ow.band.color.set(COMP_COLOR[prevC] || 0xffffff); const hands = () => { const l = m.rig.handWorld('L', new THREE.Vector3()), r = m.rig.handWorld('R', new THREE.Vector3()); return l.add(r).multiplyScalar(0.5); };
    nw.visible = mode !== 'none'; ow.visible = mode === 'oldOff' || mode === 'old' || (m.oldDown === true && mode !== 'none');
    const ax = m.O.clone(), fwd = new THREE.Vector3(Math.sin(m.yaw), 0, Math.cos(m.yaw)), k = ss(p, 0.4, 0.5);
    if (mode === 'carry') { nw.position.copy(hands()).addScaledVector(fwd, 0.2); nw.position.y = Math.max(0.3, nw.position.y); orientWheel(nw, fwd); ow.visible = false; m.oldDown = false; }
    else if (mode === 'ground') { nw.position.copy(gNew); orientWheel(nw, UP); }
    else if (mode === 'oldOff') { ow.visible = true; ow.position.copy(hubW).lerp(gOld, k); ow.position.y += Math.sin(k * Math.PI) * 0.35; orientWheel(ow, k > 0.9 ? UP : ax); nw.position.copy(gNew); orientWheel(nw, UP); m.oldDown = true; }
    else if (mode === 'newOn') { ow.visible = true; ow.position.copy(gOld); orientWheel(ow, UP); const t = ss(p, 0.5, 0.6); nw.position.copy(gNew).lerp(hubW, t); nw.position.y += Math.sin(t * Math.PI) * 0.25; orientWheel(nw, t > 0.5 ? ax : UP); }
    else if (mode === 'mounted') { ow.visible = true; ow.position.copy(gOld); orientWheel(ow, UP); nw.position.copy(hubW); orientWheel(nw, ax); nw.visible = p < 0.97; }
    else if (mode === 'oldCarry') { nw.visible = false; ow.visible = !!m.oldDown; if (m.oldDown) { m.ck = Math.min(1, (m.ck || 0) + 0.07); const t = ss(m.ck, 0, 1), h = hands().addScaledVector(fwd, 0.2); h.y = Math.max(0.3, h.y); ow.position.copy(gOld).lerp(h, t); ow.position.y += Math.sin(t * Math.PI) * 0.15; orientWheel(ow, t > 0.6 ? fwd : UP); } }
    else if (mode === 'old') { nw.visible = false; ow.visible = !!m.oldDown; ow.position.copy(gOld); orientWheel(ow, UP); } }
}
