// DRIVER TAMBAHAN: file GLB asli (drv2/<nama>.glb.gz) dirakit di game jadi (1) model menu/podium dengan morph pose dan (2) driver kokpit berlengan IK,
// dengan struktur yang sama seperti driver bawaan, jadi menu, mobil, lawan AI, multiplayer, dan podium memakainya tanpa cara khusus.
import * as THREE from 'three';
import { parse, bake } from './customchar.js?v=200';
import { fetchGlb } from './glbgz.js?v=6';
import { H, POSE_SET, MID, filterParts, makeRig, bakePoses, splitDriver } from './drivers2-core.js?v=3';
import { D2_BY } from './drivers2-data.js?v=1';

const bases = new Map();   // hanya 2 terakhir disimpan (hemat memori HP)
function base(id) {
  let p = bases.get(id);
  if (p) { bases.delete(id); bases.set(id, p); return p; }
  const d = D2_BY[id];
  p = (async () => {
    const root = await parse(await fetchGlb('models/drv2/' + d.f + '.glb')), bk = bake(root);
    root.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    for (const q of bk.parts) q.tag = ((q.mat && q.mat.name) || '') + ' ' + q.name;
    const parts = filterParts(bk.parts, d.o), rig = makeRig(parts, bk.bones, d.o);
    return { parts, rig };
  })();
  bases.set(id, p); p.catch(() => bases.delete(id));
  while (bases.size > 2) bases.delete(bases.keys().next().value);
  return p;
}
function geometry(P, N, U, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; }

export async function loadChar(id) {
  const { parts, rig } = await base(id), poses = bakePoses(parts, rig), m = new THREE.Group(); m.name = id;
  const mids = bakePoses(parts, rig, MID, 0.5), midAt = {}; POSE_SET.filter(([l]) => MID.includes(l)).forEach(([l], k) => { midAt[POSE_SET.findIndex(p => p[0] === l) - 1] = POSE_SET.length - 1 + k; }); m.userData.mids = midAt;
  parts.forEach((p, i) => {
    const g = geometry(poses[0][i].P, poses[0][i].N, p.U, p.I);
    const morph = (key) => poses.slice(1).map((ps, k) => { const a = new THREE.BufferAttribute(ps[i][key], 3); a.name = POSE_SET[k + 1][0]; return a; })
      .concat(mids.map((ps, k) => { const a = new THREE.BufferAttribute(ps[i][key], 3); a.name = 'antara' + k; return a; }));
    g.morphAttributes.position = morph('P'); g.morphAttributes.normal = morph('N');
    const mesh = new THREE.Mesh(g, p.mat); mesh.name = p.name; mesh.updateMorphTargets(); mesh.frustumCulled = false; mesh.castShadow = true;
    g.boundingBox = new THREE.Box3().setFromBufferAttribute(g.attributes.position);   // tinggi dihitung dari pose dasar, bukan lengan terangkat
    m.add(mesh); });
  return { m, poses: POSE_SET.map(p => p[0]) };
}

export async function loadCockpit(id) {
  const { parts, rig } = await base(id), d = splitDriver(parts, rig);
  const scene = new THREE.Group(), drv = new THREE.Group(); drv.name = 'driver'; drv.userData = { L1: d.L1, L2: d.L2, id, hk: 0.45 }; scene.add(drv);
  const headG = new THREE.Group(); headG.name = 'headG'; headG.position.set(...d.neck); drv.add(headG);
  const arm = {};
  for (const [sd, sgn, sh] of [['P', 1, d.shP], ['N', -1, d.shN]]) {
    const up = new THREE.Group(), fo = new THREE.Group(), ax = new THREE.Vector3(sgn, 0, 0), d1 = new THREE.Vector3(sgn * 0.12, -0.6, 0.8).normalize();
    up.name = 'upper' + sd; fo.name = 'fore' + sd; up.position.set(...sh); up.quaternion.setFromUnitVectors(ax, d1);
    fo.position.copy(up.position).addScaledVector(d1, d.L1); fo.quaternion.setFromUnitVectors(ax, new THREE.Vector3(sgn * 0.05, -0.25, 0.97).normalize());
    drv.add(up, fo); arm['upper' + sd] = up; arm['fore' + sd] = fo;
  }
  const count = {}; let torsoMat = null, best = 0;
  for (const s of d.pieces) {
    const mat = parts[s.part].mat, mesh = new THREE.Mesh(geometry(s.P, s.N, s.U, s.I), mat);
    mesh.name = s.name === 'head' ? 'skin_head' : 'suit'; mesh.frustumCulled = false; mesh.castShadow = true;
    (s.name === 'head' ? headG : s.name === 'torso' ? drv : arm[s.name]).add(mesh);
    count[s.name] = (count[s.name] || 0) + s.I.length / 3;
    if (s.name === 'torso' && s.I.length > best) { best = s.I.length; torsoMat = mat; }
  }
  // ruas lengan yang tidak terpisah dari mesh (lengan baju sangat lebar) diberi lengan baju sederhana supaya tidak putus
  const fill = new THREE.MeshStandardMaterial({ color: (torsoMat && !torsoMat.map && torsoMat.color) || new THREE.Color(0x33363d), roughness: 0.8 });
  for (const [name, g] of Object.entries(arm)) if ((count[name] || 0) < 20) {
    const L = name.startsWith('upper') ? d.L1 : d.L2, sgn = name.endsWith('P') ? 1 : -1;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, L, 10).rotateZ(Math.PI / 2).translate(sgn * L / 2, 0, 0), fill); mesh.name = 'suit'; g.add(mesh); }
  return scene;
}
