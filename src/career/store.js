// Persistence: versioned, checksummed, two-copy (current + backup) saves. IndexedDB primary, localStorage fallback. No server.
// Export/import = JSON file with envelope + checksum. Browser-local data does NOT sync across devices (use export/import to move a save).
import { SCHEMA, checkInvariants, PLAYER } from './engine.js';
import { hash } from './rules.js';
export const SLOTS = 3, DB = 'apexgp-career', STORE = 'saves', META = 'apex-career-meta';

// ---- migrations: each entry upgrades version N -> N+1 ----
export const MIGRATIONS = {
  0: s => { // v0 (prototype): achievements as array, no notifs/flags.seq/rivals/records
    s.achievements = Array.isArray(s.achievements) ? Object.fromEntries(s.achievements.map((id, i) => [id, { season: 0, at: 'migrated', n: i + 1 }])) : (s.achievements || {});
    s.notifs = s.notifs || []; s.rivals = s.rivals || {}; s.records = s.records || {}; s.flags = Object.assign({ applied: [], finalized: [], seq: 0 }, s.flags || {}); s.log = s.log || []; s.archive = s.archive || { seasons: [] };
    s.career = Object.assign({ upgrades: {}, purchases: [], offers: [], teamHistory: [], earnings: 0, cosmetic: null }, s.career || {}); s.schema = 1; return s; },
};
export function migrate(s) { let v = s && typeof s.schema === 'number' ? s.schema : 0; if (v > SCHEMA) return { error: 'Save dari versi game yang lebih baru (schema ' + v + ')' }; while (v < SCHEMA) { const m = MIGRATIONS[v]; if (!m) return { error: 'Tidak ada migrasi dari schema ' + v }; s = m(s); v = s.schema; } return { state: s }; }
export function validateState(s) {
  if (!s || typeof s !== 'object') return 'bukan objek'; if (s.schema !== SCHEMA) return 'schema salah';
  for (const k of ['profile', 'world', 'career', 'season', 'archive', 'log', 'records', 'rivals', 'achievements', 'flags']) if (s[k] == null) return 'field hilang: ' + k;
  if (!Array.isArray(s.log) || !Array.isArray(s.archive.seasons) || !Array.isArray(s.season.calendar)) return 'struktur rusak'; if (!s.world.seats || !Array.isArray(s.world.reserve)) return 'seat hilang';
  const inv = checkInvariants(s); if (inv) return inv; for (const l of s.log) if (l.points < 0 || !(l.pos >= 1)) return 'log tidak valid';
  const ids = s.season.calendar.map(e => e.eventId); for (const k of Object.keys(s.season.results)) if (!s.flags.applied.includes(s.season.id + ':' + k)) return 'hasil tanpa catatan resmi ' + k; return null;
}
const pack = state => { const payload = JSON.stringify(state); return { payload, checksum: hash(payload), schema: state.schema, size: payload.length }; };
function unpack(rec) {
  if (!rec || typeof rec.payload !== 'string') return { error: 'rekaman kosong' }; if (hash(rec.payload) !== rec.checksum) return { error: 'checksum tidak cocok (data rusak)' };
  let s; try { s = JSON.parse(rec.payload); } catch (e) { return { error: 'JSON rusak' }; } const m = migrate(s); if (m.error) return m; const bad = validateState(m.state); if (bad) return { error: 'validasi gagal: ' + bad };
  if (m.state.season.pending) m.state.season.pending.live = false; // a race that was in progress when the page closed is NEVER an official result
  return { state: m.state };
}

// ---- backends: get(key) / putMany({key:rec}) atomically / del(keys) ----
export function lsBackend(ls) {
  return { name: 'localStorage',
    async get(k) { const v = ls.getItem('apexc:' + k); if (v == null) return null; try { return JSON.parse(v); } catch (e) { return { corrupt: true }; } },
    async putMany(obj) { const keys = Object.keys(obj), old = {}; try { for (const k of keys) { old[k] = ls.getItem('apexc:' + k); } for (const k of keys) ls.setItem('apexc:' + k, JSON.stringify(obj[k])); } catch (e) { for (const k of keys) { try { if (old[k] == null) ls.removeItem('apexc:' + k); else ls.setItem('apexc:' + k, old[k]); } catch (_) { } } throw e; } },
    async del(keys) { for (const k of keys) ls.removeItem('apexc:' + k); } };
}
export function idbBackend(idb) {
  let dbp = null; const open = () => dbp || (dbp = new Promise((res, rej) => { const rq = idb.open(DB, 1); rq.onupgradeneeded = () => { const d = rq.result; if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'key' }); }; rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error || new Error('idb open')); rq.onblocked = () => rej(new Error('idb blocked')); }));
  const tx = async (mode, fn) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode); let out; t.oncomplete = () => res(out); t.onerror = () => rej(t.error || new Error('idb tx')); t.onabort = () => rej(t.error || new Error('idb abort')); out = fn(t.objectStore(STORE), v => { out = v; }); }); };
  return { name: 'IndexedDB',
    get: k => tx('readonly', (st, set) => { const r = st.get(k); r.onsuccess = () => set(r.result ? r.result.rec : null); }),
    putMany: obj => tx('readwrite', st => { for (const k of Object.keys(obj)) st.put({ key: k, rec: obj[k] }); }),
    del: keys => tx('readwrite', st => { for (const k of keys) st.delete(k); }) };
}

export function createStore(env = {}) {
  let be = null, note = null; const ls = env.ls || null;
  const pick = async () => { if (be) return be; if (env.idb) { try { const b = idbBackend(env.idb); await b.get('ping'); be = b; return be; } catch (e) { note = 'IndexedDB tidak tersedia, memakai localStorage'; } } if (ls) { be = lsBackend(ls); return be; } be = null; throw new Error('Tidak ada penyimpanan di browser ini'); };
  const readMeta = () => { try { return JSON.parse(ls.getItem(META) || '{}'); } catch (e) { return {}; } }; const writeMeta = m => { try { ls && ls.setItem(META, JSON.stringify(m)); } catch (e) { } };
  const metaOf = (slot, s) => ({ slot, id: s.id, name: s.profile.first + ' ' + s.profile.last, abbr: s.profile.abbr, num: s.profile.number, mode: s.mode, teamId: s.career.teamId, season: s.season.no, rev: s.rev, ts: s.updatedAt, titles: s.archive.seasons.filter(a => a.full && a.championId === PLAYER).length, rep: s.career.rep });
  async function save(slot, state, now = Date.now()) {
    if (!(slot >= 1 && slot <= SLOTS)) return { ok: false, error: 'slot tidak valid' }; const bad = validateState(state); if (bad) return { ok: false, error: 'state tidak valid: ' + bad };
    const copy = JSON.parse(JSON.stringify(state)); copy.rev = (state.rev | 0) + 1; copy.updatedAt = now; const rec = pack(copy);
    try { const b = await pick(), prev = await b.get('slot' + slot); const batch = { ['slot' + slot]: { ...rec, ts: now } }; if (prev && !prev.corrupt) batch['slot' + slot + '.bak'] = prev; await b.putMany(batch);
      const chk = await b.get('slot' + slot); if (!chk || chk.checksum !== rec.checksum) throw new Error('verifikasi tulis gagal');
      state.rev = copy.rev; state.updatedAt = now; const m = readMeta(); m.slots = (m.slots || []).filter(x => x.slot !== slot); m.slots.push(metaOf(slot, copy)); m.last = slot; writeMeta(m); return { ok: true, rev: copy.rev, backend: b.name, note }; }
    catch (e) { const full = e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || '')); return { ok: false, error: full ? 'Penyimpanan penuh — hapus slot lama atau ekspor save' : 'Gagal menyimpan: ' + (e.message || e), full }; }
  }
  async function load(slot) {
    try { const b = await pick(); for (const k of ['slot' + slot, 'slot' + slot + '.bak']) { const rec = await b.get(k); if (!rec) continue; const r = unpack(rec); if (r.state) return { ok: true, state: r.state, fromBackup: k.endsWith('.bak'), backend: b.name }; if (k === 'slot' + slot) note = 'Save utama rusak (' + r.error + '), mencoba cadangan'; }
      const rec = await b.get('slot' + slot); return { ok: false, error: rec ? 'Save rusak dan tidak ada cadangan valid' : 'Slot kosong' }; } catch (e) { return { ok: false, error: 'Gagal memuat: ' + (e.message || e) }; }
  }
  async function remove(slot) { try { const b = await pick(); await b.del(['slot' + slot, 'slot' + slot + '.bak']); const m = readMeta(); m.slots = (m.slots || []).filter(x => x.slot !== slot); if (m.last === slot) m.last = (m.slots[0] || {}).slot || null; writeMeta(m); return { ok: true }; } catch (e) { return { ok: false, error: String(e.message || e) }; } }
  function list() { const m = readMeta(); return Array.from({ length: SLOTS }, (_, i) => (m.slots || []).find(x => x.slot === i + 1) || { slot: i + 1, empty: true }); }
  const lastSlot = () => readMeta().last || null;
  function exportJSON(state) { const copy = JSON.parse(JSON.stringify(state)), payload = JSON.stringify(copy); return JSON.stringify({ app: 'apex-gp-career', schema: copy.schema, checksum: hash(payload), payload }); }
  function importJSON(text) {
    let env; try { env = JSON.parse(text); } catch (e) { return { ok: false, error: 'Bukan file JSON' }; } if (!env || env.app !== 'apex-gp-career' || typeof env.payload !== 'string') return { ok: false, error: 'Bukan file save APEX GP' };
    if (hash(env.payload) !== env.checksum) return { ok: false, error: 'Checksum file tidak cocok (file diubah/rusak)' }; const r = unpack({ payload: env.payload, checksum: env.checksum }); return r.state ? { ok: true, state: r.state } : { ok: false, error: r.error };
  }
  return { save, load, remove, list, lastSlot, exportJSON, importJSON, get note() { return note; }, get backendName() { return be ? be.name : null; }, _pick: pick };
}
