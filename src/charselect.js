// v24: karakter di menu pemilihan driver. Tiap karakter = GLB statis dgn morph target (satu per pose, dihitung di tools/v24/build_select.py).
// Pose berganti dgn menggeser bobot morph (halus); ada napas kecil dan ganti pose otomatis. Bila GLB gagal dimuat, layar tetap berfungsi tanpa model.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { D2 } from './drivers2-data.js?v=1';
import { loadChar } from './drivers2.js?v=3';
export const CHAR_INFO = {
  senna: { name: 'Ayrton Senna', sub: 'Legenda F1 · 3× juara dunia', c: '#ffd34d', file: 'models/char/senna.glb?v=79' },
  furina: { name: 'Furina', sub: 'Genshin Impact · Hydro Archon', c: '#5aa0ff', file: 'models/char/furina.glb?v=79' },
  cj: { name: 'Carl “CJ” Johnson', sub: 'GTA San Andreas · Grove Street', c: '#3fbf5a', file: 'models/char/cj.glb?v=79' },
  opera: { name: 'T.M. Opera O', sub: 'Uma Musume · Pretty Derby', c: '#ff9a3c', file: 'models/char/opera.glb?v=79' },
  isagi: { name: 'Yoichi Isagi', sub: 'Blue Lock · Striker', c: '#2f6bff', file: 'models/char/isagi.glb?v=79' },
  itachi: { name: 'Itachi Uchiha', sub: 'Naruto · Akatsuki', c: '#c8102e', file: 'models/char/itachi.glb?v=79' },
  nagi: { name: 'Seishiro Nagi', sub: 'Blue Lock · Jenius', c: '#e8e8f0', file: 'models/char/nagi.glb?v=79' },
  trump: { name: 'Donald Trump', sub: 'Fortnite · Gaya kustom', c: '#e63946', file: 'models/char/trump.glb?v=79' },
  mrbeast: { name: 'MrBeast', sub: 'Fortnite · Kreator konten', c: '#4cc3ff', file: 'models/char/mrbeast.glb?v=79' },
  jotaro: { name: 'Jotaro Kujo', sub: "JoJo's Bizarre Adventure", c: '#2e7d5b', file: 'models/char/jotaro.glb?v=79' },
  dio: { name: 'Dio Brando', sub: "JoJo's Bizarre Adventure", c: '#ffcc00', file: 'models/char/dio.glb?v=79' },
  windah: { name: 'Windah Basudara', sub: 'Kreator konten', c: '#3b82f6', file: 'models/char/windah.glb?v=79' },
  leon: { name: 'Leon S. Kennedy', sub: 'Resident Evil 4', c: '#8a8f98', file: 'models/char/leon.glb?v=79' },
  mavis: { name: 'Mavis Dracula', sub: 'Hotel Transylvania', c: '#c0394f', file: 'models/char/mavis.glb?v=79' },
  godzilla: { name: 'Godzilla', sub: 'Godzilla Minus One', c: '#7a8a5a', file: 'models/char/godzilla.glb?v=79' },
  luffy: { name: 'Monkey D. Luffy', sub: 'One Piece · Topi Jerami', c: '#e63946', file: 'models/char/luffy.glb?v=79' },
  naruto: { name: 'Naruto Uzumaki', sub: 'Naruto Shippuden', c: '#ff8c1a', file: 'models/char/naruto.glb?v=79' },
  burnice: { name: 'Burnice White', sub: 'Zenless Zone Zero', c: '#ff5a4d', file: 'models/char/burnice.glb?v=79' },
  ronaldo: { name: 'Cristiano Ronaldo', sub: 'Sepak bola · CR7', c: '#d4af37', file: 'models/char/ronaldo.glb?v=79' },
  miles: { name: 'Miles Morales', sub: 'Spider-Verse', c: '#d6203a', file: 'models/char/miles.glb?v=79' },
  messi: { name: 'Lionel Messi', sub: 'Fortnite · Sepak bola', c: '#6cc4ff', file: 'models/char/messi.glb?v=79' },
  spiderman: { name: 'Spider-Man', sub: 'Marvel · Peter Parker', c: '#e23636', file: 'models/char/spiderman.glb?v=79' },
  tom: { name: 'Talking Tom', sub: 'Kucing abu-abu', c: '#9aa4ad', file: 'models/char/tom.glb?v=79' },
  agnes: { name: 'Agnes Tachyon', sub: 'Uma Musume · Pretty Derby', c: '#f2c94c', file: 'models/char/agnes.glb?v=103' },
  daiwa: { name: 'Daiwa Scarlet', sub: 'Uma Musume · Pretty Derby', c: '#e63946', file: 'models/char/daiwa.glb?v=103' },
  goldcity: { name: 'Gold City', sub: 'Uma Musume · Pretty Derby', c: '#e9c46a', file: 'models/char/goldcity.glb?v=103' },
  oguri: { name: 'Oguri Cap', sub: 'Uma Musume · Pretty Derby', c: '#c0c8d8', file: 'models/char/oguri.glb?v=103' },
  rudolf: { name: 'Symboli Rudolf', sub: 'Uma Musume · Pretty Derby', c: '#2e8b57', file: 'models/char/rudolf.glb?v=103' },
  tamamo: { name: 'Tamamo Cross', sub: 'Uma Musume · Pretty Derby', c: '#3a7bd5', file: 'models/char/tamamo.glb?v=103' },
  teio: { name: 'Tokai Teio', sub: 'Uma Musume · Pretty Derby', c: '#4aa3ff', file: 'models/char/teio.glb?v=103' },
  uma: { name: 'Uma Musume', sub: 'Pretty Derby · Umamusume', c: '#ff8a4c', file: 'models/char/uma.glb?v=103' },
  mita: { name: 'Mita', sub: 'MiSide', c: '#4a6fd8', file: 'models/char/mita.glb?v=103' },
  arlecchino: { name: 'Arlecchino', sub: 'Genshin Impact · Knave', c: '#c8102e', file: 'models/char/arlecchino.glb?v=103' },
  hutao: { name: 'Hu Tao', sub: 'Genshin Impact · Wangsheng', c: '#e0453a', file: 'models/char/hutao.glb?v=103' },
  eren: { name: 'Eren Titan', sub: 'Attack on Titan', c: '#8b5a2b', file: 'models/char/eren.glb?v=103' },
  hinata: { name: 'Hinata Hyuga', sub: 'Naruto', c: '#9b8fd6', file: 'models/char/hinata.glb?v=103' },
  pinkguard: { name: 'Pink Guard', sub: 'Squid Game', c: '#e0457b', file: 'models/char/pinkguard.glb?v=103' },
  gojo: { name: 'Satoru Gojo', sub: 'Jujutsu Kaisen', c: '#6fa8ff', file: 'models/char/gojo.glb?v=103' },
  nobara: { name: 'Nobara Kugisaki', sub: 'Jujutsu Kaisen', c: '#e8833a', file: 'models/char/nobara.glb?v=103' },
  yuji: { name: 'Yuji Itadori', sub: 'Jujutsu Kaisen', c: '#f06292', file: 'models/char/yuji.glb?v=103' },
  alya: { name: 'Alya Kujou', sub: 'Roshidere', c: '#cfd8e8', file: 'models/char/alya.glb?v=103' },
  mikasa: { name: 'Mikasa Ackerman', sub: 'Attack on Titan', c: '#b23a48', file: 'models/char/mikasa.glb?v=103' },
  okarun: { name: 'Okarun (Turbo Granny)', sub: 'Dandadan', c: '#ffd23f', file: 'models/char/okarun.glb?v=103' },
  six: { name: 'Six', sub: 'Little Nightmares', c: '#f2c230', file: 'models/char/six.glb?v=103' },
  wednesday: { name: 'Wednesday Addams', sub: 'Wednesday', c: '#4b3f72', file: 'models/char/wednesday.glb?v=103' },
  chunli: { name: 'Chun-Li', sub: 'Street Fighter', c: '#2b6cc4', file: 'models/char/chunli.glb?v=103' },
  kratos: { name: 'Kratos', sub: 'God of War', c: '#c0392b', file: 'models/char/kratos.glb?v=103' },
  haruhi: { name: 'Haruhi Suzumiya', sub: 'Haruhi Suzumiya', c: '#f39c12', file: 'models/char/haruhi.glb?v=103' },
  zelda: { name: 'Princess Zelda', sub: 'The Legend of Zelda', c: '#4fc3a1', file: 'models/char/zelda.glb?v=103' },
  kakashi: { name: 'Kakashi (ANBU)', sub: 'Naruto', c: '#aab4be', file: 'models/char/kakashi.glb?v=103' },
  asuka: { name: 'Asuka Langley', sub: 'Neon Genesis Evangelion', c: '#e5383b', file: 'models/char/asuka.glb?v=103' },
  ezio: { name: 'Ezio Auditore', sub: 'Assassin\'s Creed', c: '#b0a58a', file: 'models/char/ezio.glb?v=103' },
  hilda: { name: 'Hilda', sub: 'Pokémon', c: '#4fa3d1', file: 'models/char/hilda.glb?v=103' },
  cena: { name: 'John Cena (Soldier)', sub: 'Free Fire', c: '#6b8e23', file: 'models/char/cena.glb?v=103' },
  milesm: { name: 'Miles Morales (Marvel)', sub: 'Marvel', c: '#d62839', file: 'models/char/milesm.glb?v=103' },
  narutosage: { name: 'Naruto (Sage Mode)', sub: 'Naruto', c: '#f08a24', file: 'models/char/narutosage.glb?v=103' },
  tifa: { name: 'Tifa Lockhart', sub: 'Final Fantasy VII', c: '#8e6bbf', file: 'models/char/tifa.glb?v=103' },
  ruby: { name: 'Ruby (Mecha Maiden)', sub: 'The Aspirants · Mobile Legends', c: '#f5a623', file: 'models/char/ruby.glb?v=103' },
  anby: { name: 'Anby Demara', sub: 'Zenless Zone Zero', c: '#7ed957', file: 'models/char/anby.glb?v=103' },
  angelac: { name: 'Angela (Cyber Cherubin)', sub: 'The Aspirants · Mobile Legends', c: '#ff7eb6', file: 'models/char/angelac.glb?v=103' },
  belle: { name: 'Belle', sub: 'Zenless Zone Zero', c: '#3a6ad8', file: 'models/char/belle.glb?v=103' },
  grace: { name: 'Grace Howard', sub: 'Zenless Zone Zero', c: '#d0d3d8', file: 'models/char/grace.glb?v=103' },
  hayabusa: { name: 'Hayabusa (Crimson Shadow)', sub: 'Mobile Legends', c: '#b0242b', file: 'models/char/hayabusa.glb?v=103' },
  jin: { name: 'Jin Kazama', sub: 'Tekken', c: '#c0392b', file: 'models/char/jin.glb?v=103' },
  melissa: { name: 'Melissa Sparkle', sub: 'Mobile Legends', c: '#ff6f3c', file: 'models/char/melissa.glb?v=103' },
  zilong: { name: 'Zilong (Spear of Dragon)', sub: 'Mobile Legends', c: '#2aa6a6', file: 'models/char/zilong.glb?v=103' },
  fanny: { name: 'Fanny (Blade of Kibou)', sub: 'The Aspirants · Mobile Legends', c: '#e8a0b4', file: 'models/char/fanny.glb?v=103' },
  lancelot: { name: 'Lancelot (Hero Swordmaster)', sub: 'Mobile Legends', c: '#d4b25a', file: 'models/char/lancelot.glb?v=103' },
  lieh: { name: 'Lieh', sub: 'Mobile Legends', c: '#d9482b', file: 'models/char/lieh.glb?v=103' },
  saitama: { name: 'Saitama', sub: 'One Punch Man', c: '#f4d03f', file: 'models/char/saitama.glb?v=103' },
  link: { name: 'Link', sub: 'The Legend of Zelda', c: '#4caf50', file: 'models/char/link.glb?v=103' },
  megumin: { name: 'Megumin', sub: 'KonoSuba', c: '#c0392b', file: 'models/char/megumin.glb?v=103' },
  rei: { name: 'Rei Ayanami', sub: 'Neon Genesis Evangelion', c: '#5bc0eb', file: 'models/char/rei.glb?v=103' },
  genos: { name: 'Demon Cyborg Genos', sub: 'One Punch Man', c: '#a8b0b8', file: 'models/char/genos.glb?v=103' },
  ichigo: { name: 'Ichigo Kurosaki', sub: 'Bleach', c: '#ff7a1a', file: 'models/char/ichigo.glb?v=103' },
  nelliel: { name: 'Nelliel Tu Odelschwanck', sub: 'Bleach', c: '#7fd8c8', file: 'models/char/nelliel.glb?v=103' },
  zoro: { name: 'Roronoa Zoro', sub: 'One Piece', c: '#43a047', file: 'models/char/zoro.glb?v=103' },
  rukia: { name: 'Rukia Kuchiki', sub: 'Bleach', c: '#7b68ee', file: 'models/char/rukia.glb?v=103' },
  ace: { name: 'Portgas D. Ace', sub: 'One Piece', c: '#e8590c', file: 'models/char/ace.glb?v=103' },
  cloud: { name: 'Cloud Strife', sub: 'Final Fantasy VII', c: '#4a5d8f', file: 'models/char/cloud.glb?v=103' },
  himiko: { name: 'Himiko Toga', sub: 'My Hero Academia', c: '#d9a066', file: 'models/char/himiko.glb?v=103' },
  robin: { name: 'Nico Robin', sub: 'One Piece', c: '#8e44ad', file: 'models/char/robin.glb?v=103' },
  sanji: { name: 'Sanji', sub: 'One Piece', c: '#f5d130', file: 'models/char/sanji.glb?v=103' },
  deadpool: { name: 'Deadpool', sub: 'Marvel', c: '#c62828', file: 'models/char/deadpool.glb?v=103' },
  josephold: { name: 'Joseph Joestar (Tua)', sub: 'JoJo\'s Bizarre Adventure', c: '#9a7b4f', file: 'models/char/josephold.glb?v=103' },
  joseph: { name: 'Joseph Joestar', sub: 'JoJo\'s Bizarre Adventure', c: '#6aa84f', file: 'models/char/joseph.glb?v=103' },
  leone: { name: 'Leone Abbacchio', sub: 'JoJo\'s Bizarre Adventure', c: '#7f7fd5', file: 'models/char/leone.glb?v=103' },
  march: { name: 'March 7th', sub: 'Honkai: Star Rail', c: '#ff9ecd', file: 'models/char/march.glb?v=103' },
  michael: { name: 'Michael Jackson', sub: 'Ikon Musik Pop', c: '#303030', file: 'models/char/michael.glb?v=103' },
  avdol: { name: 'Muhammad Avdol', sub: 'JoJo\'s Bizarre Adventure', c: '#d2691e', file: 'models/char/avdol.glb?v=103' },
  rangiku: { name: 'Rangiku Matsumoto', sub: 'Bleach', c: '#ffa07a', file: 'models/char/rangiku.glb?v=103' },
  sparxie: { name: 'Sparxie', sub: 'Honkai: Star Rail', c: '#e91e63', file: 'models/char/sparxie.glb?v=103' },
  svetljachok: { name: 'Svetljachok', sub: 'Honkai: Star Rail', c: '#8fd3c8', file: 'models/char/svetljachok.glb?v=103' },
  yoruichi: { name: 'Yoruichi Shihouin', sub: 'Bleach', c: '#9c27b0', file: 'models/char/yoruichi.glb?v=103' },
  kira: { name: 'Yoshikage Kira', sub: 'JoJo\'s Bizarre Adventure', c: '#b39ddb', file: 'models/char/kira.glb?v=103' },
  fufu: { name: 'Fufu', sub: 'Zenless Zone Zero', c: '#f4c430', file: 'models/char/fufu.glb?v=103' },
};
for (const d of D2) CHAR_INFO[d.id] = { name: d.name, sub: d.sub, c: d.c, d2: true };
export function createChars(scene, getPos) {
  const loader = new GLTFLoader(), cache = new Map(), grp = new THREE.Group(); grp.visible = false; scene.add(grp);
  let cur = null, poseN = 0, tp = 0, w = [], wv = [], t = 0, auto = 0, shown = null, popT = 1, names = [];
  const old = [];   // driver tambahan: hanya 4 terakhir disimpan
  function free(k) { const p = cache.get(k); cache.delete(k); if (p) p.then(r => r && r.m !== cur && r.m.traverse(o => { if (o.isMesh) { o.geometry.dispose(); Object.values(o.material).forEach(t => t && t.isTexture && t.dispose()); } })); }
  function load(id) {
    if (CHAR_INFO[id].d2) { const i = old.indexOf(id); if (i >= 0) old.splice(i, 1); old.push(id); while (old.length > 4) free(old.shift());
      if (!cache.has(id)) cache.set(id, loadChar(id).catch(e => { console.warn('karakter ' + id + ' gagal dimuat:', e); cache.delete(id); return null; }));
      return cache.get(id); }
    if (!cache.has(id)) cache.set(id, new Promise(res => { try { loader.load(CHAR_INFO[id].file, g => { const m = g.scene; m.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false; } }); res({ m, poses: (g.asset && g.asset.extras && g.asset.extras.poses) || [] }); }, undefined, e => { console.warn('karakter ' + id + ' gagal dimuat:', e); res(null); }); } catch (e) { res(null); } }));
    return cache.get(id); }
  const meshes = () => { const a = []; if (cur) cur.traverse(o => { if (o.isMesh && o.morphTargetInfluences) a.push(o); }); return a; };
  function setTarget(k) { tp = k; auto = 0; }
  const api = {
    async show(id, onPose) { shown = id; const r = await load(id); if (shown !== id) return false; if (cur) grp.remove(cur); if (!r) { cur = null; grp.visible = false; return false; }
      cur = r.m; names = r.poses; poseN = Math.max(0, names.length - 1); grp.add(cur); grp.visible = true; const p = getPos(); grp.position.set(p.x, 0, p.z);
      w = new Array(poseN).fill(0); wv = new Array(poseN).fill(0); tp = Math.floor(Math.random() * (poseN + 1)); if (tp > 0) w[tp - 1] = 1; auto = 0; popT = 0; api.onPose = onPose; if (onPose) onPose(names[tp] || ''); apply(); return true; },
    hide() { shown = null; grp.visible = false; },
    next() { if (!poseN) return ''; tp = (tp + 1) % (poseN + 1); auto = 0; if (api.onPose) api.onPose(names[tp] || ''); return names[tp] || ''; },
    poseName() { return names[tp] || '' },
    update(dt) { if (!grp.visible || !cur) return; t += dt; auto += dt; if (auto > 5.5 && poseN) { tp = (tp + 1) % (poseN + 1); auto = 0; if (api.onPose) api.onPose(names[tp] || ''); }
      const sd = Math.min(dt, 0.04); for (let i = 0; i < poseN; i++) { wv[i] += (((tp === i + 1 ? 1 : 0) - w[i]) * 90 - wv[i] * 13) * sd; w[i] = Math.max(0, w[i] + wv[i] * sd); if (w[i] === 0 && wv[i] < 0) wv[i] = 0; } apply(); // v28: spring (sedikit overshoot) bukan linear
      popT = Math.min(1, popT + dt * 2.2); const e = 1 - Math.pow(1 - popT, 3); cur.scale.set(0.9 + 0.1 * e, (0.9 + 0.1 * e) * (1 + 0.006 * Math.sin(t * 1.9)), 0.9 + 0.1 * e); cur.rotation.y = (1 - e) * 1.4 + Math.sin(t * 0.6) * 0.05; cur.rotation.z = Math.sin(t * 0.9) * 0.012; cur.position.y = Math.sin(t * 1.7) * 0.004; const p = getPos(); grp.position.set(p.x, 0, p.z); },
    onPose: null };
  function apply() { for (const m of meshes()) { const inf = m.morphTargetInfluences; for (let i = 0; i < inf.length; i++) inf[i] = w[i] || 0;
      const mids = cur.userData.mids; if (mids) for (const k in mids) { const i = +k, x = w[i] || 0, j = mids[k]; if (x < 1) { inf[j] = x < 0.5 ? 2 * x : 2 - 2 * x; inf[i] = x < 0.5 ? 0 : 2 * x - 1; } } } }
  return api; }
