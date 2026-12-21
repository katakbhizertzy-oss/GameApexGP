// SIRKUIT REALISTIS: data dari GLB asli (realdata.js + realdata_new.js). Dipisah dari LAYOUTS supaya tidak muncul di karier/kalender.
import { REAL_DATA } from './realdata.js';
import { REAL_DATA_NEW } from './realdata_new.js';
import { REAL_DATA_FIX } from './realdata_fix.js?v=2';
import FX_montreal from './fix/real_montreal.js';
import FX_esda from './fix/real_esda.js';
import FX_nbr16 from './fix/real_nbr16.js';
import FX_nbr22 from './fix/real_nbr22.js';
import FX_bugatti from './fix/real_bugatti.js';
import FX_sarthe from './fix/real_sarthe.js';
import FX_kleine from './fix/real_kleine.js';
import FX_lmkart from './fix/real_lmkart.js';
import FX_sachsenring from './fix/real_sachsenring.js';
import FX_yas from './fix/real_yas.js';
import FX_zandvoort from './fix/real_zandvoort.js';
// PATCH PER SIRKUIT: tiap berkas src/fix/real_<nama>.js berisi data satu sirkuit (null = belum ada patch).
const FIXES = {}; for (const F of [FX_montreal, FX_esda, FX_nbr16, FX_nbr22, FX_bugatti, FX_sarthe, FX_kleine, FX_lmkart, FX_sachsenring, FX_yas, FX_zandvoort]) if (F && F.id) FIXES[F.id] = F;
// Kalau arah balap suatu sirkuit terbalik di game, tulis id-nya di sini, contoh: new Set(['real_shanghai']). Data dibalik otomatis (jalur, tinggi, tembok, DRS).
const REVERSE = new Set([]);
function reverseEntry(R) {
  const N = R.N, L = N * R.ds, rv = a => { const o = new Array(N); for (let i = 0; i < N; i++) o[i] = a[(N - i) % N]; return o; };
  const rh = a => { const o = new Array(N * 21); for (let i = 0; i < N; i++) { const s = ((N - i) % N) * 21; for (let k = 0; k < 21; k++) o[i * 21 + k] = a[s + k]; } return o; };
  const drs = []; for (const [a, b] of R.drs) { const A = a < 0 ? L + a : a, B = b <= 0 ? L + b : b; if (A <= B) drs.push([Math.round(L - B), Math.round(L - A)]); }
  const O = { ...R, x: rv(R.x), z: rv(R.z), y: rv(R.y), aL: rv(R.aR), aR: rv(R.aL), wL: rv(R.wR), wR: rv(R.wL), g0L: rv(R.g0R), g1L: rv(R.g1R), g0R: rv(R.g0L), g1R: rv(R.g1L), hL: rh(R.hR), hR: rh(R.hL), drs: drs.length ? drs : [[0, 0]] };
  O.dir = R.dir === 'searah jarum jam' ? 'berlawanan arah jarum jam' : 'searah jarum jam'; return O;
}
export const REAL_LAYOUTS = {};
for (const [id, R0] of Object.entries({ ...REAL_DATA, ...REAL_DATA_NEW, ...REAL_DATA_FIX, ...FIXES })) { const R = REVERSE.has(id) ? reverseEntry(R0) : R0; REAL_LAYOUTS[id] = { id, name: R.name, country: R.country, tag: R.tag, dir: R.dir, cp: [], real: R, glb: 'models/circuits/' + R.glb, drs: R.drs, theme: 'apex', realistic: true }; }
export const REAL_IDS = Object.keys(REAL_LAYOUTS);
