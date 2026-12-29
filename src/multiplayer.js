// ============================================================================
//  APEX GP — MODE MULTIPLAYER (v1)
//  Dibuat oleh @Zakhwaz
//
//  Cara kerja singkat:
//  - Tanpa server sendiri: pemain tersambung langsung (WebRTC) lewat PeerJS. Kode room = ID host.
//  - Host membuat room -> dapat KODE 5 huruf. Teman memasukkan kode itu untuk bergabung.
//  - Semua pemain memilih mobil + driver sendiri. Slot kosong bisa diisi bot (dijalankan host) atau dibiarkan.
//  - Setiap pemain menjalankan fisika mobilnya sendiri; posisi dikirim 20x/detik dan mobil pemain lain
//    ditampilkan dengan interpolasi. Host menjalankan bot dan menentukan hasil akhir.
// ============================================================================
export const MP_CREDIT = '@Zakhwaz';
export const MP_VERSION = 1;
const PEER_CDN = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
// Server ICE. STUN gratis cukup untuk sebagian besar jaringan. Sebagian operator seluler / kantor (CGNAT/firewall ketat)
// butuh TURN: isi TURN milik sendiri di sini kalau ada pemain yang tidak bisa tersambung.
export const MP_ICE = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:global.stun.twilio.com:3478'] },
  { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }
];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', ID_PREFIX = 'apexgp-mp-';
const MAX_HUMANS = 8, MAX_GRID = 12, SEND_MS = 50, DELAY_MS = 120, EXTRAP_MAX = 0.3, TIMEOUT_MS = 12000;
const LAPS = [2, 3, 5, 8, 10], FILL = [0, 6, 8, 12], WX = ['cerah', 'panas', 'hujan', 'badai'], TOD = ['bawaan', 'pagi', 'siang', 'sore', 'malam'], DIFFS = ['mudah', 'sedang', 'sulit'];
const WXN = { cerah: 'Cerah', panas: 'Panas', hujan: 'Hujan', badai: 'Badai' }, TODN = { bawaan: 'Bawaan', pagi: 'Pagi', siang: 'Siang', sore: 'Sore', malam: 'Malam' };

// ---- format paket posisi mobil (angka dibulatkan supaya paket kecil) ----
// [nama, digit desimal, jenis]  jenis: 0 = lerp, 1 = sudut (lerp terpendek), 2 = diskret
const FIELDS = [['x', 2, 0], ['z', 2, 0], ['psi', 3, 1], ['u', 2, 0], ['v', 2, 0], ['r', 3, 0], ['delta', 3, 0], ['hz', 4, 0], ['th', 4, 0], ['ph', 4, 0], ['tp', 3, 0], ['tr', 3, 0], ['gy', 2, 0], ['rpm', 0, 0], ['thrS', 2, 0], ['d', 2, 0], ['idx', 0, 2], ['gear', 0, 2], ['drs', 0, 2], ['ers', 2, 0]];
const ARR4 = [['w', 1, 0], ['cmp', 3, 0]]; // array 4 roda
const NF = FIELDS.length, NV = NF + ARR4.length * 4, NM = 7; // meta: cross, finT (0=belum), best, last, pen, out, fin
const rnd = (v, d) => { const k = 10 ** d; return Math.round(v * k) / k; };
const num = (v, def = 0) => (typeof v === 'number' && isFinite(v)) ? v : def;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cleanName = s => String(s || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 14);

function packCar(e) {
  const c = e.car, v = new Array(NV);
  for (let i = 0; i < NF; i++) v[i] = rnd(num(c[FIELDS[i][0]] === true ? 1 : c[FIELDS[i][0]] === false ? 0 : c[FIELDS[i][0]]), FIELDS[i][1]);
  let k = NF; for (const [n, d] of ARR4) for (let i = 0; i < 4; i++) v[k++] = rnd(num(c[n] && c[n][i]), d);
  const m = [e.cross | 0, e.finished ? rnd(num(e.finishT), 3) : 0, rnd(num(e.best), 3), rnd(num(e.last), 3), rnd(num(e.pen), 1), e.out ? 1 : 0, e.finished ? 1 : 0];
  return [e.slot, v, m];
}
function applyCar(e, v, m) {
  const c = e.car;
  for (let i = 0; i < NF; i++) { const n = FIELDS[i][0]; if (n === 'drs') c.drs = !!v[i]; else c[n] = v[i]; }
  let k = NF; for (const [n] of ARR4) { if (!c[n]) c[n] = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) c[n][i] = v[k++]; }
  c.hit = 0; e.cross = m[0]; e.finished = !!m[6]; e.finishT = m[6] ? m[1] : null; e.best = m[2] || null; e.last = m[3] || null; e.pen = m[4]; e.out = !!m[5];
}
function validPack(p) { return Array.isArray(p) && p.length === 3 && Number.isInteger(p[0]) && Array.isArray(p[1]) && p[1].length === NV && p[1].every(x => typeof x === 'number' && isFinite(x)) && Array.isArray(p[2]) && p[2].length === NM && p[2].every(x => typeof x === 'number' && isFinite(x)); }
const angLerp = (a, b, f) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * f; };

// penyangga interpolasi satu mobil jarak jauh
class Ghost {
  constructor() { this.buf = []; this.origin = -1; }
  push(t, v, m, origin) {
    if (origin !== this.origin) { this.buf.length = 0; this.origin = origin; }
    const b = this.buf; if (b.length && t <= b[b.length - 1].t) return; b.push({ t, v, m }); if (b.length > 24) b.shift();
  }
  sample(rt) { // -> {v, m} atau null
    const b = this.buf; if (!b.length) return null;
    if (rt <= b[0].t) return { v: b[0].v, m: b[0].m };
    const L = b[b.length - 1];
    if (rt >= L.t) { // ekstrapolasi pendek memakai kecepatan
      const dt = Math.min(EXTRAP_MAX, (rt - L.t) / 1000); if (dt <= 0.0005) return { v: L.v, m: L.m };
      const v = L.v.slice(), psi = v[2], u = v[3], vy = v[4];
      v[0] += (u * Math.sin(psi) + vy * Math.cos(psi)) * dt; v[1] += (u * Math.cos(psi) - vy * Math.sin(psi)) * dt; v[2] = psi + v[5] * dt; return { v, m: L.m };
    }
    let i = b.length - 2; while (i > 0 && b[i].t > rt) i--;
    const A = b[i], B = b[i + 1], f = (rt - A.t) / Math.max(1, B.t - A.t), v = new Array(NV);
    for (let k = 0; k < NV; k++) { const kind = k < NF ? FIELDS[k][2] : 0; v[k] = kind === 1 ? angLerp(A.v[k], B.v[k], f) : kind === 2 ? (f < .5 ? A.v[k] : B.v[k]) : A.v[k] + (B.v[k] - A.v[k]) * f; }
    return { v, m: f < .5 ? A.m : B.m };
  }
}

// ---- memuat PeerJS (CDN) ----
let peerLib = null;
function loadPeerJS() {
  if (typeof window !== 'undefined' && window.Peer) return Promise.resolve(window.Peer);
  if (peerLib) return peerLib;
  peerLib = new Promise((ok, fail) => { const s = document.createElement('script'); s.src = PEER_CDN; s.onload = () => window.Peer ? ok(window.Peer) : fail(new Error('PeerJS tidak ada')); s.onerror = () => { peerLib = null; fail(new Error('Gagal memuat PeerJS (cek internet)')); }; document.head.appendChild(s); });
  return peerLib;
}
const randCode = () => Array.from({ length: 5 }, () => CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0]).join('');
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

const CSS = `
#s-mp .card{width:min(860px,100%)}
#s-mp .mph{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}
#s-mp .mpcr{font:600 12px var(--font);color:var(--dim);letter-spacing:.04em}#s-mp .mpcr b{color:var(--gold)}
#s-mp .mpcode{font:italic 800 44px var(--disp);letter-spacing:.22em;color:#fff;text-align:center;padding:2px 0}
#s-mp .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#s-mp .row>*{flex:0 0 auto}#s-mp .grow{flex:1 1 140px!important}
#s-mp input[type=text]{width:100%;box-sizing:border-box;min-height:44px;background:rgba(255,255,255,.08);border:0;box-shadow:inset 0 0 0 1px var(--line2);color:var(--ink);font:700 18px var(--disp);letter-spacing:.12em;padding:0 12px;text-transform:uppercase;user-select:text;-webkit-user-select:text}
#s-mp input.nm{text-transform:none;letter-spacing:.04em}
#s-mp .lab{font:600 12px var(--font);color:var(--dim);letter-spacing:.08em;text-transform:uppercase;margin:6px 0 3px}
#s-mp .pl{display:grid;grid-template-columns:26px minmax(0,1fr) minmax(0,1.2fr);gap:8px;padding:7px 8px;background:rgba(255,255,255,.05);align-items:center;font:600 14px var(--font)}
#s-mp .pl+.pl{margin-top:4px}#s-mp .pl.me{box-shadow:inset 3px 0 0 var(--acc);background:rgba(255,255,255,.09)}
#s-mp .pl small{display:block;color:var(--dim);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#s-mp .badge{display:inline-block;padding:1px 6px;margin-left:6px;background:var(--gold);color:#111;font:800 10px var(--disp);letter-spacing:.08em;vertical-align:middle}
#s-mp .pk{max-height:46vh}#s-mp .it{padding:9px 12px;background:rgba(255,255,255,.05);margin-bottom:3px;cursor:pointer;font:600 15px var(--font);display:flex;justify-content:space-between;gap:8px}
#s-mp .it small{color:var(--dim);font-weight:500}#s-mp .it.on{background:var(--acc);color:#fff}#s-mp .it.on small{color:#fff}
#s-mp .err{color:#ff8a80;font:600 13px var(--font);min-height:16px}
.mpov{position:fixed;inset:0;z-index:40;display:none;align-items:center;justify-content:center;background:rgba(5,6,8,.78);padding:14px;pointer-events:auto}.mpov.on{display:flex}
.mpov .card{width:min(560px,100%)}.mpov table{width:100%;border-collapse:collapse;font:600 14px var(--font)}.mpov td,.mpov th{padding:6px 8px;text-align:left}.mpov tr.me{background:rgba(238,42,31,.28)}.mpov th{color:var(--dim);font-size:12px}
#mpwait{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);z-index:39;background:rgba(8,10,14,.88);border-top:3px solid var(--acc);padding:7px 16px;font:700 14px var(--disp);letter-spacing:.08em;text-transform:uppercase;display:none;pointer-events:none;text-align:center}#mpwait.on{display:block}
#s-mp .dis{opacity:.45}
#mpwait small{display:block;font:500 11px var(--font);letter-spacing:0;color:var(--dim);text-transform:none}
`;

export function initMultiplayer(ctx) {
  const { $, cfg, CARS, DRIVER_IDS, AI_DRIVER_IDS = DRIVER_IDS, CHAR_INFO = {}, DRIVERS, tracks } = ctx;
  const toast = (t, s) => ctx.toast(t, s);
  const carName = id => { const c = CARS.find(x => x.id === id); return c ? c.name : id; };
  const drvName = id => (CHAR_INFO[id] && CHAR_INFO[id].name) || id;
  const validCar = id => CARS.some(c => c.id === id), validDrv = id => DRIVER_IDS.includes(id);
  const trackOk = id => tracks.some(t => t.id === id);
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };

  // ---------------- state ----------------
  const me = { name: cleanName(lsGet('apex-mp-name', '')) || 'Pembalap' + ((Math.random() * 90 + 10) | 0), car: lsGet('apex-mp-car', null), drv: lsGet('apex-mp-drv', null) };
  if (!validCar(me.car)) me.car = validCar(cfg.car) ? cfg.car : CARS[0].id;
  if (!validDrv(me.drv)) me.drv = validDrv(cfg.driver) ? cfg.driver : DRIVER_IDS[0];
  let S = null;        // sesi: null = tidak di room
  let view = 'home', pickQ = '', errMsg = '', busy = false;
  const defSet = () => ({ track: tracks.some(t => t.id === cfg.track) ? cfg.track : tracks[0].id, laps: 3, weather: 'cerah', tod: 'bawaan', fill: 8, diff: 'sedang' });
  const savedCfg = {}; let cfgHeld = false;
  const holdCfg = (set, drv) => { if (!cfgHeld) { Object.assign(savedCfg, { rules: cfg.rules, weather: cfg.weather, tod: cfg.tod, driver: cfg.driver, track: cfg.track }); cfgHeld = true; } cfg.rules = false; cfg.weather = set.weather; cfg.tod = set.tod; cfg.driver = drv; cfg.track = set.track; };
  const releaseCfg = () => { if (!cfgHeld) return; Object.assign(cfg, savedCfg); cfgHeld = false; };

  // ---------------- UI ----------------
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = document.createElement('div'); root.className = 'scr'; root.id = 's-mp'; root.innerHTML = '<div class="card"><div class="mph"><h2>Multiplayer</h2><div class="mpcr">Mode multiplayer oleh <b>' + MP_CREDIT + '</b></div></div><div class="scroll" id="mpBody"></div><div class="mpcr" id="mpFoot"></div></div>';
  const host0 = $('s-main') ? $('s-main').parentNode : document.body; host0.appendChild(root);
  const ov = document.createElement('div'); ov.className = 'mpov'; ov.id = 'mpov'; document.body.appendChild(ov);
  const waitEl = document.createElement('div'); waitEl.id = 'mpwait'; document.body.appendChild(waitEl);
  const body = root.querySelector('#mpBody'), foot = root.querySelector('#mpFoot');

  const chips = (key, vals, cur, label = v => v, dis) => '<div class="chips">' + vals.map(v => `<div class="chip${v === cur ? ' on' : ''}${dis ? ' dis' : ''}" data-act="set" data-k="${key}" data-v="${esc(v)}">${esc(label(v))}</div>`).join('') + '</div>';
  const trackName = id => { const t = tracks.find(x => x.id === id); return t ? t.name : id; };
  function render() {
    if (!S && view !== 'home') view = 'home';
    foot.textContent = S ? (S.host ? 'Kamu host. Bagikan kode ke teman.' : 'Terhubung ke host.') : 'Tanpa server: pemain tersambung langsung (WebRTC). Butuh internet.';
    let h = '';
    if (view === 'home') {
      h = `<div class="lab">Nama kamu</div><input type="text" class="nm" id="mpName" maxlength="14" value="${esc(me.name)}">
        <div class="lab">Buat room baru (kamu jadi host)</div><div class="btn pri" data-act="create">Buat room</div>
        <div class="lab">Atau gabung ke room teman</div><div class="row"><div class="grow"><input type="text" id="mpCode" maxlength="5" placeholder="KODE" value="${esc(S ? '' : (home.code || ''))}"></div><div class="btn" data-act="join">Gabung</div></div>
        <div class="err">${esc(errMsg)}</div><div class="btn ghost" data-act="back">Kembali</div>`;
    } else if (view === 'lobby' && S) {
      const set = S.set, hostMe = S.host, ro = !hostMe;
      const rows = S.players.map((p, i) => `<div class="pl${p.i === S.myIdx ? ' me' : ''}"><b>${i + 1}</b><span>${esc(p.name)}${p.i === 0 ? '<span class="badge">HOST</span>' : ''}</span><span><small>${esc(carName(p.car))}</small><small>${esc(drvName(p.drv))}</small></span></div>`).join('');
      const nBot = set.fill ? Math.max(0, Math.min(MAX_GRID, set.fill) - S.players.length) : 0;
      h = `<div class="mpcode" id="mpCodeBig">${esc(S.code)}</div>
        <div class="row" style="justify-content:center"><div class="btn sm2" data-act="copy">Salin kode</div><div class="btn sm2" data-act="share">Salin tautan</div></div>
        <div class="lab">Pemain (${S.players.length}/${MAX_HUMANS})${nBot ? ' + ' + nBot + ' bot' : ''}</div>${rows}
        <div class="lab">Pilihanmu</div><div class="row"><div class="btn grow" data-act="pickcar">Mobil: ${esc(carName(me.car))}</div><div class="btn grow" data-act="pickdrv">Driver: ${esc(drvName(me.drv))}</div></div>
        <div class="lab">Pengaturan balapan${ro ? ' (diatur host)' : ''}</div>
        <div class="row"><div class="btn sm2 grow${ro ? ' dis' : ''}" data-act="picktrack">Sirkuit: ${esc(trackName(set.track))}</div></div>
        <div class="lab">Jumlah lap</div>${chips('laps', LAPS, set.laps, v => v, ro)}
        <div class="lab">Cuaca</div>${chips('weather', WX, set.weather, v => WXN[v], ro)}
        <div class="lab">Waktu</div>${chips('tod', TOD, set.tod, v => TODN[v], ro)}
        <div class="lab">Bot pengisi slot kosong</div>${chips('fill', FILL, set.fill, v => v === 0 ? 'Tanpa bot' : 'Penuhi ' + v, ro)}
        <div class="lab">Kesulitan bot</div>${chips('diff', DIFFS, set.diff, v => v, ro)}
        <div class="err">${esc(errMsg)}</div>
        <div class="foot" style="margin-top:6px"><div class="btn" data-act="leave">Keluar</div>${hostMe ? '<div class="btn pri" data-act="start">Mulai balapan</div>' : '<div class="btn dis">Menunggu host mulai…</div>'}</div>`;
    } else if (view === 'pickcar' || view === 'pickdrv' || view === 'picktrack') {
      const q = pickQ.toLowerCase();
      let items;
      if (view === 'pickcar') items = CARS.filter(c => !q || (c.name + ' ' + c.year).toLowerCase().includes(q)).map(c => ({ id: c.id, t: c.name, s: String(c.year || ''), on: c.id === me.car }));
      else if (view === 'pickdrv') items = DRIVER_IDS.filter(d => !q || drvName(d).toLowerCase().includes(q)).map(d => ({ id: d, t: drvName(d), s: (CHAR_INFO[d] && CHAR_INFO[d].sub) || '', on: d === me.drv }));
      else items = tracks.filter(t => !q || t.name.toLowerCase().includes(q)).map(t => ({ id: t.id, t: t.name, s: (t.real ? 'sirkuit realistis · ' : '') + (t.sub || ''), on: t.id === S.set.track }));
      h = `<div class="lab">${view === 'pickcar' ? 'Pilih mobil' : view === 'pickdrv' ? 'Pilih driver' : 'Pilih sirkuit'}</div><input type="text" class="nm" id="mpQ" placeholder="Cari…" value="${esc(pickQ)}">
        <div class="scroll pk" style="margin-top:6px">${items.map(i => `<div class="it${i.on ? ' on' : ''}" data-act="pick" data-id="${esc(i.id)}"><span>${esc(i.t)}</span><small>${esc(i.s)}</small></div>`).join('') || '<div class="sub">Tidak ada hasil.</div>'}</div>
        <div class="btn ghost" data-act="lobby" style="margin-top:6px">Kembali ke lobby</div>`;
    }
    const keepQ = document.activeElement && document.activeElement.id;
    body.innerHTML = h;
    if (keepQ === 'mpQ') { const el = body.querySelector('#mpQ'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
  }
  const home = { code: new URLSearchParams(location.search).get('mp') || new URLSearchParams(location.search).get('room') || '' };
  const show = v => { view = v; errMsg = ''; ctx.scr('mp'); render(); };
  const setErr = m => { errMsg = m || ''; const el = body.querySelector('.err'); if (el) el.textContent = errMsg; };

  // ---------------- jaringan ----------------
  let peer = null;
  const send = (conn, msg) => { try { if (conn && conn.open) conn.send(msg); } catch (e) { } };
  const bcast = (msg, exceptIdx) => { if (!S || !S.host) return; for (const [i, p] of S.peers) if (i !== exceptIdx) send(p.conn, msg); };
  const closeAll = (sess = S, pr = peer) => { try { if (sess) { for (const p of sess.peers.values()) try { p.conn.close(); } catch (e) { } if (sess.hostConn) try { sess.hostConn.close(); } catch (e) { } } } catch (e) { } try { if (pr) pr.destroy(); } catch (e) { } if (pr === peer) peer = null; };
  function newSession(host, code) { return { host, code, myIdx: host ? 0 : -1, set: defSet(), players: [], peers: new Map(), hostConn: null, phase: 'lobby', nextIdx: 1, ghosts: new Map(), clocks: new Map(), sendT: 0, pingT: 0, field: null, ready: new Set(), pendingGo: null, resSent: false, doneAt: 0, firstFinAt: 0, finishedMe: false, res: null }; }
  function playersMsg() { return S.players.map(p => ({ i: p.i, name: p.name, car: p.car, drv: p.drv })); }
  function pushLobby() { if (!S || !S.host) return; S.players = [{ i: 0, name: me.name, car: me.car, drv: me.drv }, ...[...S.peers.entries()].filter(([, p]) => p.hello).map(([i, p]) => ({ i, name: p.name, car: p.car, drv: p.drv }))]; bcast({ t: 'lobby', players: playersMsg(), set: S.set }); if (view === 'lobby' || view.startsWith('pick')) render(); }

  async function mkPeer(id) {
    const Peer = await loadPeerJS();
    return new Promise((ok, fail) => { const p = id ? new Peer(id, { debug: 0, config: { iceServers: MP_ICE } }) : new Peer({ debug: 0, config: { iceServers: MP_ICE } }); let done = false; p.on('open', () => { done = true; ok(p); }); p.on('error', e => { if (!done) { try { p.destroy(); } catch (x) { } fail(e); } else console.warn('[mp]', e && e.type); }); setTimeout(() => { if (!done) { try { p.destroy(); } catch (x) { } fail(new Error('Server pertemuan (PeerJS) tidak merespons')); } }, 15000); });
  }
  async function createRoom() {
    if (busy) return; busy = true; setErr(''); commitName();
    try {
      let p = null, code = '';
      for (let k = 0; k < 6 && !p; k++) { code = randCode(); try { p = await mkPeer(ID_PREFIX + code); } catch (e) { if (!e || e.type !== 'unavailable-id') throw e; } }
      if (!p) throw new Error('Gagal membuat kode room');
      peer = p; S = newSession(true, code); S.players = [{ i: 0, name: me.name, car: me.car, drv: me.drv }];
      peer.on('connection', hostAccept); peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
      show('lobby'); toast('Room dibuat: ' + code, 2.2);
    } catch (e) { setErr(friendly(e)); } finally { busy = false; }
  }
  const friendly = e => e && e.type === 'peer-unavailable' ? 'Room tidak ditemukan. Cek kodenya.' : e && e.type === 'network' ? 'Tidak bisa terhubung ke server pertemuan. Cek internet.' : (e && e.message) || String(e);
  async function joinRoom(code) {
    if (busy) return; code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 5) { setErr('Kode harus 5 karakter.'); return; }
    busy = true; setErr('Menghubungkan…'); commitName();
    try {
      peer = await mkPeer(null); S = newSession(false, code);
      const conn = peer.connect(ID_PREFIX + code, { reliable: true, serialization: 'json' }); S.hostConn = conn;
      const ok = await new Promise((res, rej) => { let d = false; conn.on('open', () => { d = true; res(true); }); peer.on('error', e => { if (!d) rej(e); }); conn.on('error', e => { if (!d) rej(e); }); setTimeout(() => { if (!d) rej(new Error('Tidak bisa tersambung ke host (jaringan/NAT ketat?). Coba jaringan lain.')); }, 20000); });
      conn.on('data', m => clientData(m)); conn.on('close', () => { if (S && !S.left) { toast('Terputus dari host', 2.4); leave(true); } });
      send(conn, { t: 'hello', v: MP_VERSION, name: me.name, car: me.car, drv: me.drv }); S.lastSeen = performance.now();
      S.helloT = setTimeout(() => { if (S && S.myIdx < 0) { setErr('Host tidak menjawab.'); leave(true); } }, 8000);
    } catch (e) { const m = friendly(e); closeAll(); S = null; render(); setErr(m); } finally { busy = false; }
  }
  // --- host: terima sambungan ---
  function hostAccept(conn) {
    let idx = -1, timer = setTimeout(() => { if (idx < 0) try { conn.close(); } catch (e) { } }, 6000);
    conn.on('data', m => {
      if (!S || !S.host || !m || typeof m !== 'object') return;
      if (idx < 0) {
        if (m.t !== 'hello') return; clearTimeout(timer);
        if (m.v !== MP_VERSION) { send(conn, { t: 'reject', m: 'Versi multiplayer beda. Perbarui game.' }); setTimeout(() => conn.close(), 300); return; }
        if (S.phase !== 'lobby') { send(conn, { t: 'reject', m: 'Balapan sedang berlangsung.' }); setTimeout(() => conn.close(), 300); return; }
        if (S.peers.size + 1 >= MAX_HUMANS) { send(conn, { t: 'reject', m: 'Room penuh.' }); setTimeout(() => conn.close(), 300); return; }
        idx = S.nextIdx++; let nm = cleanName(m.name) || 'Pemain' + idx; if (S.players.some(p => p.name === nm)) nm = (nm.slice(0, 12) + idx);
        const p = { conn, hello: true, name: nm, car: validCar(m.car) ? m.car : CARS[0].id, drv: validDrv(m.drv) ? m.drv : DRIVER_IDS[0], lastSeen: performance.now() }; S.peers.set(idx, p);
        send(conn, { t: 'welcome', idx, code: S.code }); pushLobby(); toast(nm + ' bergabung', 1.6); return;
      }
      hostData(idx, m);
    });
    conn.on('close', () => { if (idx >= 0) dropPlayer(idx, 'terputus'); });
    conn.on('error', () => { });
  }
  function hostData(idx, m) {
    const p = S.peers.get(idx); if (!p) return; p.lastSeen = performance.now();
    switch (m.t) {
      case 'pick': if (S.phase === 'lobby') { if (validCar(m.car)) p.car = m.car; if (validDrv(m.drv)) p.drv = m.drv; pushLobby(); } break;
      case 'ready': if ((S.phase === 'loading' || S.phase === 'race') && !S.goSent) { S.ready.add(idx); checkReady(); } break;
      case 'st': if (S.phase === 'race' || S.phase === 'loading') { m.o = idx; ingest(idx, m); bcast(m, idx); } break;
      case 'bye': dropPlayer(idx, 'keluar'); break;
    }
  }
  function dropPlayer(idx, why) {
    if (!S || !S.host) return; const p = S.peers.get(idx); if (!p) return; S.peers.delete(idx); try { p.conn.close(); } catch (e) { }
    toast(p.name + ' ' + why, 2);
    if (S.phase === 'lobby') pushLobby();
    else if (S.field) { // ambil alih jadi bot
      const f = S.field.find(x => x.owner === idx); if (f) { f.owner = 0; f.bot = true; const e = ctx.getRace() && ctx.getRace().entries.find(x => x.slot === f.slot); if (e && e.remote) { e.remote = false; e.prev = e.car.idx; e.car.nsub = 10; e.lapStart = ctx.getRace().raceT; try { Object.assign(e.car.perf, ctx.perfFor(e.carId, S.set.track)); } catch (x) { } } S.ready.delete(idx); bcast({ t: 'own', slot: f.slot }); if (S.phase === 'loading') checkReady(); }
    }
  }
  // --- klien ---
  function clientData(m) {
    if (!S || S.host || !m || typeof m !== 'object') return; S.lastSeen = performance.now();
    switch (m.t) {
      case 'welcome': if (Number.isInteger(m.idx)) { S.myIdx = m.idx; clearTimeout(S.helloT); show('lobby'); } break;
      case 'reject': { const msg = String(m.m || 'Ditolak host'); clearTimeout(S.helloT); closeAll(); S = null; view = 'home'; render(); setErr(msg); break; }
      case 'lobby': if (Array.isArray(m.players)) { S.players = m.players.filter(p => p && Number.isInteger(p.i)).map(p => ({ i: p.i, name: cleanName(p.name), car: validCar(p.car) ? p.car : CARS[0].id, drv: validDrv(p.drv) ? p.drv : DRIVER_IDS[0] })); S.set = cleanSet(m.set, S.set); if (S.phase === 'results' || S.phase === 'race') backToLobby(true); if (view === 'lobby' || view.startsWith('pick')) render(); } break;
      case 'start': if (S.phase === 'lobby') beginRace(m); break;
      case 'go': applyGo(num(m.hold, 1.5)); break;
      case 'st': ingest(m.o, m); break;
      case 'own': { const f = S.field && S.field[m.slot | 0]; if (f) { f.owner = 0; f.bot = true; } break; } // pemain terputus -> diambil alih bot host
      case 'res': if (S.phase === 'race' || S.phase === 'loading') showResults(m); break;
      case 'ping': break;
    }
  }
  function cleanSet(s, old) {
    s = s || {}; const o = { ...old };
    if (trackOk(s.track)) o.track = s.track; if (LAPS.includes(s.laps)) o.laps = s.laps; if (WX.includes(s.weather)) o.weather = s.weather; if (TOD.includes(s.tod)) o.tod = s.tod; if (FILL.includes(s.fill)) o.fill = s.fill; if (DIFFS.includes(s.diff)) o.diff = s.diff; return o;
  }
  // terima paket posisi
  function ingest(origin, m) {
    if (!S || !Array.isArray(m.e) || !Number.isFinite(m.ts) || !Number.isInteger(origin)) return;
    const now = performance.now(); let ck = S.clocks.get(origin); const d = now - m.ts; if (!ck) { ck = { off: d }; S.clocks.set(origin, ck); } else ck.off = Math.min(ck.off + 0.5, d);
    for (const p of m.e) { if (!validPack(p)) continue; const slot = p[0]; if (!S.field) return; const f = S.field[slot]; if (!f || (f.owner !== origin && !(f.bot && origin === 0))) continue; if (slot === mySlot()) continue; let g = S.ghosts.get(slot); if (!g) { g = new Ghost(); S.ghosts.set(slot, g); } g.push(m.ts + ck.off, p[1], p[2], origin); }
  }
  const mySlot = () => S && S.field ? S.field.findIndex(f => f.owner === S.myIdx && !f.bot) : -1;

  // ---------------- siklus balapan ----------------
  function buildField() {
    const humans = S.players.slice(); const bots = [];
    const total = S.set.fill ? Math.min(MAX_GRID, Math.max(S.set.fill, humans.length)) : humans.length, nb = Math.max(0, total - humans.length);
    // bot hanya memakai beberapa model mobil & driver berbeda (dibagi rata): loading jauh lebih cepat dan hemat memori HP.
    // Prioritas: model yang memang sudah dipilih pemain (sudah dimuat), sisanya acak.
    const MAXB_CAR = 3, MAXB_DRV = 3, hCars = shuffle([...new Set(humans.map(h => h.car))]), hDrvs = shuffle([...new Set(humans.map(h => h.drv))]);
    const carPool = [...hCars.slice(0, MAXB_CAR), ...shuffle(CARS.map(c => c.id).filter(id => !hCars.includes(id)))].slice(0, MAXB_CAR);
    const drvPool = [...hDrvs.slice(0, MAXB_DRV), ...shuffle(AI_DRIVER_IDS.filter(d => !hDrvs.includes(d)))].slice(0, MAXB_DRV), profs = shuffle(DRIVERS.map((_, i) => i));
    for (let i = 0; i < nb; i++) bots.push({ bot: true, owner: 0, name: DRIVERS[profs[i % profs.length]].name, car: carPool[i % carPool.length] || CARS[0].id, drv: drvPool[(i + (i / carPool.length | 0)) % drvPool.length] || DRIVER_IDS[0], prof: profs[i % profs.length] });
    const all = shuffle([...humans.map(h => ({ bot: false, owner: h.i, name: h.name, car: h.car, drv: h.drv, prof: (h.i * 3 + 1) % DRIVERS.length })), ...bots]);
    return all.map((f, slot) => ({ slot, owner: f.owner, bot: f.bot, name: f.name, carId: f.car, drvId: f.drv, prof: f.prof }));
  }
  function startGame() {
    if (!S || !S.host || S.phase !== 'lobby') return;
    if (S.set.fill === 0 && S.players.length < 2) { setErr('Tanpa bot butuh minimal 2 pemain. Aktifkan bot atau tunggu teman.'); return; }
    S.field = buildField(); S.phase = 'loading'; S.goSent = false; S.ready = new Set(); S.res = null; S.resSent = false; S.doneAt = 0; S.firstFinAt = 0; S.finishedMe = false;
    const msg = { t: 'start', field: S.field, set: S.set }; bcast(msg); beginRace(msg);
    S.loadT = setTimeout(() => { if (S && S.host && S.phase === 'loading') sendGo(true); }, 60000);
  }
  async function beginRace(m) {
    if (!S) return; const sess = S; const f = Array.isArray(m.field) ? m.field.slice(0, MAX_GRID) : []; if (f.length < 1) return;
    const set = cleanSet(m.set, S.set); S.set = set; S.field = f.map((x, i) => ({ slot: i, owner: x.owner | 0, bot: !!x.bot, name: cleanName(x.name) || 'Pembalap', carId: validCar(x.carId) ? x.carId : CARS[0].id, drvId: validDrv(x.drvId) ? x.drvId : DRIVER_IDS[0], prof: Math.abs(x.prof | 0) % DRIVERS.length }));
    if (!S.host) S.phase = 'loading'; S.ghosts.clear(); S.clocks.clear(); S.ready = new Set(); S.finishedMe = false; S.res = null; S.resSent = false; S.pendingGo = null; S.race0 = false;
    const slot = mySlot(); if (slot < 0) { toast('Kamu tidak ada di grid', 2); leave(true); return; }
    me.car = S.field[slot].carId; me.drv = S.field[slot].drvId; ov.classList.remove('on'); root.classList.remove('on'); /* tutup lobby: layar loading tidak lagi tertutup */ ctx.loadUI(true, 'Menyiapkan balapan multiplayer…', 0);
    holdCfg(set, me.drv); S.t0 = performance.now(); S.cfgDrv = me.drv;
    const field = S.field.map((f, i) => i === slot ? { id: 'player', name: me.name } : { id: 'mp' + i, name: f.name, carId: f.carId, drvId: f.drvId, prof: DRIVERS[f.prof], perf: ctx.perfFor(f.carId, set.track), remote: S.host ? !f.bot : true });
    // host menjalankan bot sendiri; semua mobil lain (pemain lain, dan bot bagi klien) dikendalikan data jaringan
    S.nav = true; // mencegah onToMenu menganggap ini "keluar"
    try {
      await ctx.prepareTrack(set.track);
      await ctx.startRace(false, { track: set.track, laps: set.laps, difficulty: set.diff, field, car: me.car, perf: ctx.perfFor(me.car, set.track), mp: true });
    } catch (e) { if (S === sess) { console.error('[mp] gagal mulai', e); ctx.showErr('multiplayer: ' + (e.message || e) + ' | ' + String(e.stack || '').split('\n').slice(1, 3).map(x => x.trim().replace(/https?:\/\/[^/]+\//, '')).join(' < ')); } }
    if (S !== sess) return; // sudah keluar room saat memuat: tidak perlu apa-apa
    S && (S.nav = false);
    if (!S || ctx.getMode() !== 'race' || !ctx.getRace()) { if (S) { toast('Gagal memulai balapan', 2.4); leave(true); } return; }
    S.phase = 'race'; S.race0 = true; showWait('Menunggu pemain lain siap…');
    if (S.host) { S.ready.add(0); checkReady(); } else send(S.hostConn, { t: 'ready' });
    if (S.pendingGo != null) applyGo(S.pendingGo);
  }
  function checkReady() { if (!S || !S.host || S.phase === 'lobby') return; const need = [...S.peers.keys()]; if (S.ready.has(0) && need.every(i => S.ready.has(i))) sendGo(false); else if (S.ready.has(0)) showWait('Menunggu pemain lain siap (' + S.ready.size + '/' + (need.length + 1) + ')…'); }
  function sendGo() { if (!S || S.goSent) return; S.goSent = true; clearTimeout(S.loadT); const hold = 0.8 + Math.random() * 1.2; bcast({ t: 'go', hold }); applyGo(hold); }
  function applyGo(hold) {
    if (!S) return; const race = ctx.getRace(); if (!S.race0 || !race) { S.pendingGo = hold; return; }
    S.phase = 'race'; S.pendingGo = null; S.goSent = true; if (race.state === 'mpwait') { race.hold = hold; race.state = 'lights'; race.lightT = 0; } hideWait();
  }
  let lastWait = ''; const showWait = (t, sub) => { const k = t + '|' + (sub || ''); if (k !== lastWait) { lastWait = k; waitEl.innerHTML = esc(t) + (sub ? '<small>' + esc(sub) + '</small>' : ''); } waitEl.classList.add('on'); };
  const hideWait = () => { lastWait = ''; waitEl.classList.remove('on'); };

  // dipanggil tiap frame sebelum fisika: tampilkan mobil pemain lain
  function pre() {
    if (!S || !S.field) return; const race = ctx.getRace(); if (!race) return; const rt = performance.now() - DELAY_MS;
    for (const e of race.entries) {
      if (!e.remote) continue; const g = S.ghosts.get(e.slot); if (!g) continue; const s = g.sample(rt); if (!s) continue; applyCar(e, s.v, s.m);
    }
  }
  // dipanggil tiap frame setelah fisika: kirim posisi + urus hasil
  function post() {
    if (!S || !S.field) return; const race = ctx.getRace(); if (!race) return; const now = performance.now();
    if (now - S.sendT >= SEND_MS && (S.phase === 'race' || S.phase === 'loading')) {
      S.sendT = now; const mine = race.entries.filter(e => !e.remote && (e.isPlayer || S.host)).map(e => packCar(e));
      if (mine.length) { const msg = { t: 'st', o: S.myIdx, ts: now, e: mine }; if (S.host) bcast(msg); else send(S.hostConn, msg); }
    }
    if (now - S.pingT > 2000) { S.pingT = now; if (S.host) { bcast({ t: 'ping' }); for (const [i, p] of S.peers) if (now - p.lastSeen > 10000) dropPlayer(i, 'terputus (timeout)'); } else { send(S.hostConn, { t: 'ping' }); if (S.lastSeen && now - S.lastSeen > 12000) { toast('Koneksi ke host hilang', 2.4); leave(true); return; } } }
    if (S.host && S.phase === 'race' && !S.resSent) hostResults(race, now);
    if (S.finishedMe && !S.res) { const o = race.order(), k = o.indexOf(race.player) + 1; showWait('Kamu finis P' + k + '!', 'Menunggu pemain lain… hasil muncul otomatis'); }
  }
  function onFinish() { // pemain lokal melewati garis finis: balapan tetap berjalan sampai hasil akhir
    const race = ctx.getRace(); if (!race || !S) return; if (race.state === 'finished') race.state = 'racing'; if (!S.finishedMe) { S.finishedMe = true; if (!S.firstFinAt) S.firstFinAt = performance.now(); toast('FINIS!', 2); }
  }
  function hostResults(race, now) {
    const humans = S.field.filter(f => !f.bot).map(f => race.entries.find(e => e.slot === f.slot)).filter(Boolean);
    const done = e => e.finished || e.out;
    if (humans.some(e => e.finished) && !S.firstFinAt) S.firstFinAt = now;
    const humansDone = humans.every(done), allDone = race.entries.every(e => e.finished || e.out);
    if (humansDone && !S.doneAt) S.doneAt = now;
    if ((humansDone && (allDone || now - S.doneAt > TIMEOUT_MS)) || (S.firstFinAt && now - S.firstFinAt > 90000)) {
      const o = race.order(), w = o[0], N = race.T.N;
      const rows = o.map(e => ({ s: e.slot, n: e.name, c: (S.field[e.slot] && S.field[e.slot].carId) || e.carId, f: e.finished ? 1 : 0, t: e.finished ? rnd(e.finishT + (e.pen || 0), 3) : 0, p: rnd(e.pen || 0, 1), b: rnd(num(e.best), 3), l: e.finished ? 0 : Math.max(0, Math.floor((race.prog(w) - race.prog(e)) / N)) }));
      S.resSent = true; const msg = { t: 'res', rows }; bcast(msg); showResults(msg);
    }
  }
  function showResults(m) {
    if (!S || !Array.isArray(m.rows)) return; S.res = m; S.phase = 'results'; hideWait(); const slot = mySlot(), fmt = ctx.fmt;
    const rows = m.rows.slice(0, MAX_GRID).map((r, k) => { const t = r.f ? (k === 0 ? fmt(r.t) : '+' + (r.t - m.rows[0].t).toFixed(3)) : (r.l >= 1 ? '+' + r.l + ' lap' : 'tidak finis'); return `<tr class="${r.s === slot ? 'me' : ''}"><td>${k + 1}</td><td>${esc(cleanName(r.n))}${r.p ? ' (+' + esc(r.p) + ' dtk)' : ''}</td><td>${esc(carName(r.c))}</td><td>${esc(t)}</td><td>${r.b ? esc(fmt(r.b)) : '-'}</td></tr>`; }).join('');
    ov.innerHTML = `<div class="card"><h2>Hasil Multiplayer</h2><div class="scroll"><table><tr><th>#</th><th>Pembalap</th><th>Mobil</th><th>Waktu</th><th>Lap terbaik</th></tr>${rows}</table></div><div class="mpcr">Multiplayer oleh <b>${MP_CREDIT}</b></div><div class="foot"><div class="btn" data-act="exit">Keluar ke menu</div>${S.host ? '<div class="btn pri" data-act="relobby">Kembali ke lobby</div>' : '<div class="btn pri" data-act="relobby">Ke lobby</div>'}</div></div>`;
    ov.classList.add('on');
  }
  function backToLobby(fromHost) {
    if (!S) return; ov.classList.remove('on'); hideWait(); releaseCfg(); S.phase = 'lobby'; S.field = null; S.ghosts.clear(); S.ready = new Set(); S.goSent = false; S.res = null; S.race0 = false; S.pendingGo = null; clearTimeout(S.loadT);
    S.nav = true; ctx.toMenu(); S.nav = false; show('lobby');
  }
  function hostBackToLobby() { if (!S || !S.host) return; bcast({ t: 'lobby', players: playersMsg(), set: S.set }); backToLobby(); pushLobby(); }
  function leave(silent, noMenu) {
    if (!S) return; const was = S, pr = peer; was.left = true; try { if (was.host) bcast({ t: 'bye' }); else send(was.hostConn, { t: 'bye' }); } catch (e) { }
    clearTimeout(was.loadT); clearTimeout(was.helloT); if (was.phase === 'loading' && ctx.abortRace) { try { ctx.abortRace(); } catch (e) { } } const inRace = was.phase === 'race' || was.phase === 'loading' || was.phase === 'results';
    setTimeout(() => { try { closeAll(was, pr); } catch (e) { } }, 300); S = null; peer = null; ov.classList.remove('on'); hideWait(); releaseCfg(); view = 'home';
    if (inRace && !noMenu) { try { ctx.toMenu(); } catch (e) { } } else if (!inRace) ctx.scr('main');
  }

  // ---------------- interaksi UI ----------------
  function commitName() { const el = body.querySelector('#mpName'); if (el) { const n = cleanName(el.value); if (n) me.name = n; } lsSet('apex-mp-name', me.name); }
  const savePick = () => { lsSet('apex-mp-car', me.car); lsSet('apex-mp-drv', me.drv); };
  function sendPick() { if (!S) return; savePick(); if (S.host) pushLobby(); else send(S.hostConn, { t: 'pick', car: me.car, drv: me.drv }); }
  function onClick(ev) {
    const a = ev.target.closest('[data-act]'); if (!a) return; const act = a.dataset.act; if (a.classList.contains('dis')) return; try { ctx.sfx && ctx.sfx.ui && ctx.sfx.ui('tap'); } catch (e) { }
    switch (act) {
      case 'create': createRoom(); break;
      case 'join': { const el = body.querySelector('#mpCode'); home.code = el ? el.value : ''; joinRoom(home.code); break; }
      case 'back': commitName(); ctx.scr('main'); break;
      case 'leave': leave(); break;
      case 'lobby': view = 'lobby'; pickQ = ''; render(); break;
      case 'pickcar': case 'pickdrv': pickQ = ''; view = act; render(); break;
      case 'picktrack': if (S && S.host) { pickQ = ''; view = 'picktrack'; render(); } break;
      case 'pick': { const id = a.dataset.id; if (view === 'pickcar' && validCar(id)) { me.car = id; sendPick(); view = 'lobby'; } else if (view === 'pickdrv' && validDrv(id)) { me.drv = id; sendPick(); view = 'lobby'; } else if (view === 'picktrack' && S && S.host && trackOk(id)) { S.set.track = id; pushLobby(); view = 'lobby'; } pickQ = ''; render(); break; }
      case 'set': { if (!S || !S.host) break; const k = a.dataset.k; let v = a.dataset.v; if (k === 'laps' || k === 'fill') v = +v; S.set = cleanSet({ ...S.set, [k]: v }, S.set); pushLobby(); break; }
      case 'copy': copyText(S.code); toast('Kode disalin', 1.2); break;
      case 'share': { const u = location.origin + location.pathname + '?mp=' + S.code; copyText(u); toast('Tautan disalin', 1.2); break; }
      case 'start': startGame(); break;
      case 'exit': leave(); break;
      case 'relobby': if (S && S.host) hostBackToLobby(); else if (S) { backToLobby(); } break;
      case 'resume': ov.classList.remove('on'); break;
    }
  }
  const copyText = t => { try { navigator.clipboard.writeText(t); } catch (e) { const i = document.createElement('input'); i.value = t; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); } catch (x) { } i.remove(); } };
  root.addEventListener('click', onClick); ov.addEventListener('click', onClick);
  root.addEventListener('input', e => { if (e.target.id === 'mpQ') { pickQ = e.target.value; render(); } else if (e.target.id === 'mpCode') { home.code = e.target.value.toUpperCase(); e.target.value = home.code; } else if (e.target.id === 'mpName') { const n = cleanName(e.target.value); if (n) me.name = n; } });
  // tombol di menu utama
  const nav = document.querySelector('#s-main .nav');
  if (nav) { const b = document.createElement('div'); b.className = 'btn nv'; b.id = 'mMp'; b.innerHTML = '<span>Multiplayer</span><small>Mabar via kode room · oleh ' + MP_CREDIT + '</small>'; const ref = nav.querySelector('[data-go="driver"]'); nav.insertBefore(b, ref || null); b.addEventListener('click', () => { try { ctx.sfx && ctx.sfx.ui && ctx.sfx.ui('tap'); } catch (e) { } if (S) show(S.phase === 'lobby' ? 'lobby' : 'home'); else show('home'); }); }
  try { console.info('%cAPEX GP Multiplayer v' + MP_VERSION + ' — dibuat oleh ' + MP_CREDIT, 'color:#f2c14e;font-weight:bold'); } catch (e) { }
  if (home.code) setTimeout(() => { if (!S && ctx.getMode() === 'menu') show('home'); }, 800);

  // ---------------- API untuk main.js ----------------
  return {
    get active() { return !!S && (S.phase === 'race' || S.phase === 'loading' || S.phase === 'results') && !S.nav; },
    get inRoom() { return !!S; },
    pre, post, onFinish,
    onPause() { // jeda tidak menghentikan balapan online: tampilkan konfirmasi keluar saja
      if (!S) return false; ov.innerHTML = '<div class="card"><h2>Multiplayer</h2><div class="sub">Balapan online tidak bisa dijeda. Keluar dari balapan?</div><div class="foot"><div class="btn" data-act="resume">Lanjut</div><div class="btn pri" data-act="exit">Keluar</div></div></div>'; ov.classList.add('on'); return true;
    },
    onToMenu() { if (S && !S.nav && S.phase !== 'lobby') leave(true, true); },
    credit: MP_CREDIT, open() { show('home'); }, _state: () => S, _me: me
  };
}
