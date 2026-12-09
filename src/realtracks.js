// v118 SIRKUIT REALISTIS: layout dari data GLB asli (realdata.js + realdata_new.js). Dipisah dari LAYOUTS supaya tidak muncul di karier/kalender.
import { REAL_DATA } from './realdata.js';
import { REAL_DATA_NEW } from './realdata_new.js';
export const REAL_LAYOUTS = {};
for (const [id, R] of Object.entries({ ...REAL_DATA, ...REAL_DATA_NEW })) REAL_LAYOUTS[id] = { id, name: R.name, country: R.country, tag: R.tag, dir: R.dir, cp: [], real: R, glb: 'models/circuits/' + R.glb, drs: R.drs, theme: 'apex', realistic: true };
export const REAL_IDS = Object.keys(REAL_LAYOUTS);
