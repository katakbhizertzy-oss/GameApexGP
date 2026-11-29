// v32a: RIG PROSEDURAL untuk karakter berangka tulang "Bip001" (Blue Archive). Model tidak punya klip animasi, jadi pose dihitung tiap frame:
// IK dua tulang (lengan, kaki) + condong badan + putaran pinggul + arah kepala, semuanya dengan "aim" ruang-dunia sehingga tidak bergantung pada sumbu lokal tiap tulang.
// Semua target berada di koordinat LOKAL model (satuan model ~ 0.75 = tinggi karakter, +X = kiri karakter, +Y = atas, +Z = depan).
// v32a: + telapak kaki selalu rata/menapak (level), + putar pinggul & roll kepala, + gerak sekunder (rambut/rok/ekor/dasi/telinga) berpegas, + kunci dt agar stabil.
// Model chibi tanpa tulang (ChibiRig, v32) DIHAPUS: semua kru memakai model bertulang.
import * as THREE from 'three';
const NM = { pelvis: /^Bip001[ _]Pelvis_\d+$/, spine: /^Bip001[ _]Spine_\d+$/, spine1: /^Bip001[ _]Spine1_\d+$/, neck: /^Bip001[ _]Neck_\d+$/, head: /^Bip001[ _]Head_\d+$/ };
for (const s of ['L', 'R']) { NM['clav' + s] = new RegExp('^Bip001[ _]' + s + '[ _]Clavicle_\\d+$'); NM['up' + s] = new RegExp('^Bip001[ _]' + s + '[ _]UpperArm_\\d+$'); NM['fore' + s] = new RegExp('^Bip001[ _]' + s + '[ _]Forearm_\\d+$'); NM['hand' + s] = new RegExp('^Bip001[ _]' + s + '[ _]Hand_\\d+$');
  NM['thigh' + s] = new RegExp('^Bip001[ _]' + s + '[ _]Thigh_\\d+$'); NM['calf' + s] = new RegExp('^Bip001[ _]' + s + '[ _]Calf_\\d+$'); NM['foot' + s] = new RegExp('^Bip001[ _]' + s + '[ _]Foot_\\d+$'); }
// tulang sekunder yang digoyang pegas: rambut, rok, ekor, kain, dasi, telinga (bukan tulang pembantu/stretch/dummy/senjata)
const SEC = /(hair|skirt|tail|cloth_|_tie_|ear_)/i, SEC_NOT = /(dummy|stretch|clothes|weapon|_end|bip001|point|knee|twist)/i, SKIRT = /(skirt|cloth_|tail)/i;
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion();
export class CrewRig {
  constructor(root) { this.root = root; this.b = {}; root.traverse(o => { for (const k in NM) if (!this.b[k] && NM[k].test(o.name)) this.b[k] = o; });
    this.ok = ['pelvis', 'spine', 'head', 'upL', 'foreL', 'handL', 'upR', 'foreR', 'handR', 'thighL', 'calfL', 'footL', 'thighR', 'calfR', 'footR'].every(k => this.b[k]);
    this.rest = {}; this.restLocal = {}; this.restQ = {}; this.chain = []; this.jig = 1; if (!this.ok) return; root.updateMatrixWorld(true); const rq = root.getWorldQuaternion(new THREE.Quaternion()).invert();
    for (const k in this.b) { const o = this.b[k]; this.rest[k] = { p: o.position.clone(), q: o.quaternion.clone() }; this.restLocal[k] = root.worldToLocal(o.getWorldPosition(new THREE.Vector3())); }
    for (const k of ['footL', 'footR']) this.restQ[k] = rq.clone().multiply(this.b[k].getWorldQuaternion(new THREE.Quaternion()));   // orientasi telapak diam relatif akar model
    // rantai sekunder: tulang kandidat yang punya anak kandidat -> pegas pada ujung (anak)
    const cand = o => o.isBone && SEC.test(o.name) && !SEC_NOT.test(o.name); const all = []; root.traverse(o => { if (cand(o)) all.push(o); });
    for (const o of all) { const ch = o.children.find(cand); if (!ch) continue; const L = root.worldToLocal(o.getWorldPosition(new THREE.Vector3())).distanceTo(root.worldToLocal(ch.getWorldPosition(new THREE.Vector3()))); /* L = panjang dalam satuan model */ if (L < 1e-5) continue;
      const sk = SKIRT.test(o.name); this.chain.push({ bone: o, child: ch, rp: o.position.clone(), rq: o.quaternion.clone(), len: L, pos: new THREE.Vector3(), vel: new THREE.Vector3(), init: false, k: sk ? 170 : 110, d: sk ? 12 : 8.5, lim: sk ? 0.45 : 0.7 }); } }
  // posisi (koordinat lokal model) tulang pada pose diam; dipakai untuk menghitung target relatif
  at(k) { return this.restLocal[k] || new THREE.Vector3(); }
  begin() { for (const k in this.b) { this.b[k].position.copy(this.rest[k].p); this.b[k].quaternion.copy(this.rest[k].q); } for (const c of this.chain) { c.bone.position.copy(c.rp); c.bone.quaternion.copy(c.rq); } this.root.updateMatrixWorld(true); }
  w(v) { return this.root.localToWorld(v.clone()); }   // lokal model -> dunia
  dirW(v) { return v.clone().applyQuaternion(this.root.getWorldQuaternion(_q3)); }
  // memutar tulang di ruang dunia (sumbu di koordinat lokal model); anak-anaknya ikut
  rot(bone, axisLocal, ang) { if (!bone || !ang) return; _a.copy(axisLocal).applyQuaternion(this.root.getWorldQuaternion(_q3)); _q1.setFromAxisAngle(_a, ang); bone.getWorldQuaternion(_q2); _q2.premultiply(_q1); bone.parent.getWorldQuaternion(_q3); bone.quaternion.copy(_q3.invert().multiply(_q2)); bone.updateMatrixWorld(true); }
  // putar tulang agar arah (tulang -> anak) menunjuk ke target dunia
  aim(bone, child, targetW) { bone.updateWorldMatrix(true, false); child.updateWorldMatrix(true, false); bone.getWorldPosition(_a); child.getWorldPosition(_b); _c.subVectors(_b, _a); _d.subVectors(targetW, _a); if (_c.lengthSq() < 1e-10 || _d.lengthSq() < 1e-10) return; _c.normalize(); _d.normalize();
    _q1.setFromUnitVectors(_c, _d); bone.getWorldQuaternion(_q2); _q2.premultiply(_q1); bone.parent.getWorldQuaternion(_q3); bone.quaternion.copy(_q3.invert().multiply(_q2)); bone.updateMatrixWorld(true); }
  // IK dua tulang: root -> mid -> end menuju target (lokal model), lutut/siku mengarah ke pole (lokal model)
  ik(rootB, midB, endB, target, pole) { this.root.updateMatrixWorld(true); const p0 = rootB.getWorldPosition(new THREE.Vector3()), p1 = midB.getWorldPosition(new THREE.Vector3()), p2 = endB.getWorldPosition(new THREE.Vector3()), l1 = p0.distanceTo(p1), l2 = p1.distanceTo(p2);
    const t = this.w(target), pl = this.w(pole), dir = t.clone().sub(p0), d = Math.min(Math.max(dir.length(), 0.03), (l1 + l2) * 0.999); dir.normalize(); t.copy(p0).addScaledVector(dir, d);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), pv = pl.sub(p0); pv.addScaledVector(dir, -pv.dot(dir)); if (pv.lengthSq() < 1e-8) pv.set(0, 0, 1).addScaledVector(dir, -dir.z); pv.normalize();
    const elbow = p0.clone().addScaledVector(dir, a).addScaledVector(pv, h); this.aim(rootB, midB, elbow); this.aim(midB, endB, t); }
  // telapak kaki dibuat rata seperti pose diam (relatif akar model) + ujung kaki naik/turun (pitch, + = ujung turun) + serong (yaw), agar kaki tidak ikut miring bersama betis
  level(k, pitch = 0, yaw = 0) { const b = this.b[k], r = this.restQ[k]; if (!b || !r) return; this.root.getWorldQuaternion(_q4); _q5.setFromAxisAngle(AX, pitch); _q4.multiply(_q5); if (yaw) { _q5.setFromAxisAngle(AY, yaw); _q4.multiply(_q5); } _q4.multiply(r);
    b.parent.getWorldQuaternion(_q3); b.quaternion.copy(_q3.invert().multiply(_q4)); b.updateMatrixWorld(true); }
  // Pose penuh. p: { pelvis:[dx,dy,dz], lean:[pitch,yaw,roll], hip:[yaw,roll], head:[yaw,pitch,roll], hand:{L:[x,y,z]|null,R:[..]}, foot:{L:[x,y,z],R:[..]}, fp:{L,R} (pitch telapak), knee:{...}, elbow:{...} }
  // dt (detik) > 0 menyalakan gerak sekunder (rambut/rok) pada akhir pose.
  pose(p, dt = 0) { if (!this.ok) return; this.begin(); const b = this.b;
    if (p.pelvis) { const t = this.at('pelvis').clone().add(new THREE.Vector3(...p.pelvis)); const wp = this.w(t); b.pelvis.parent.updateWorldMatrix(true, false); b.pelvis.position.copy(b.pelvis.parent.worldToLocal(wp)); b.pelvis.updateMatrixWorld(true); }
    if (p.hip) { this.rot(b.pelvis, AY, p.hip[0]); this.rot(b.pelvis, AZ, p.hip[1]); }
    if (p.lean) { const [pi, ya, ro] = p.lean, sp = b.spine1 ? 0.5 : 1; this.rot(b.pelvis, AX, pi * 0.25); this.rot(b.spine, AX, pi * (b.spine1 ? 0.4 : 0.75)); if (b.spine1) this.rot(b.spine1, AX, pi * 0.35); this.rot(b.spine, AY, ya * sp); if (b.spine1) this.rot(b.spine1, AY, ya * 0.5); this.rot(b.spine, AZ, ro * sp); if (b.spine1) this.rot(b.spine1, AZ, ro * 0.5); }
    if (p.head) { this.rot(b.neck || b.head, AY, p.head[0] * 0.5); this.rot(b.head, AY, p.head[0] * 0.5); this.rot(b.head, AX, p.head[1]); if (p.head[2]) this.rot(b.head, AZ, p.head[2]); }
    for (const s of ['L', 'R']) { const sg = s === 'L' ? 1 : -1;
      const ft = p.foot && p.foot[s]; if (ft) { this.ik(b['thigh' + s], b['calf' + s], b['foot' + s], new THREE.Vector3(...ft), new THREE.Vector3(...((p.knee && p.knee[s]) || [sg * 0.1, ft[1] + 0.5, ft[2] + 0.9]))); this.level('foot' + s, (p.fp && p.fp[s]) || 0, -sg * 0.12); }
      const hd = p.hand && p.hand[s]; if (hd) { const sh = b['up' + s].getWorldPosition(new THREE.Vector3()), shl = this.root.worldToLocal(sh.clone()); this.ik(b['up' + s], b['fore' + s], b['hand' + s], new THREE.Vector3(...hd), new THREE.Vector3(...((p.elbow && p.elbow[s]) || [shl.x + sg * 0.5, shl.y - 0.35, shl.z - 0.55]))); } }
    this.root.updateMatrixWorld(true); if (dt > 0 && this.jig > 0) this.secondary(Math.min(dt, 0.05)); }
  // gerak sekunder: ujung tiap rantai (anak) dikejar pegas di ruang dunia -> rambut/rok/ekor tertinggal lalu menyusul. Tulang diputar dengan aim() sehingga tidak bergantung sumbu lokal.
  secondary(dt) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, e = this.root.matrixWorld.elements, sc = Math.hypot(e[0], e[1], e[2]); /* sc = skala dunia model */ for (const c of this.chain) { c.child.getWorldPosition(_b); // posisi ujung "seharusnya" (mengikuti badan; induk rantai sudah diputar)
      if (!c.init) { c.pos.copy(_b); c.vel.set(0, 0, 0); c.init = true; }
      for (let i = 0; i < n; i++) { _c.subVectors(_b, c.pos); c.vel.addScaledVector(_c, c.k * h); c.vel.multiplyScalar(Math.max(0, 1 - c.d * h)); c.pos.addScaledVector(c.vel, h); }
      _c.subVectors(c.pos, _b); const dl = _c.length(), mx = c.len * sc * c.lim; if (dl > mx) { _c.multiplyScalar(mx / dl); c.pos.copy(_b).add(_c); c.vel.multiplyScalar(0.5); }
      if (this.jig < 1) c.pos.lerp(_b, 1 - this.jig); this.aim(c.bone, c.child, c.pos); } }
  resetSecondary() { for (const c of this.chain) c.init = false; }
  handWorld(s, out) { return this.b['hand' + s].getWorldPosition(out); }
}
