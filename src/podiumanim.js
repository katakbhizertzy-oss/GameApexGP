// APEX GP v136 — LOGIKA ANIMASI PODIUM (tanpa three.js, jadi bisa dites terpisah).
// Model karakter statis tanpa tulang, jadi gerak dibangun dari 3 lapis:
//  1) pose morph (juara/hormat/tunjuk/siap/silang) yang bobotnya di-blend & digerakkan terus (lengan benar-benar bergerak)
//  2) "tulang virtual" lewat shader: tekuk lutut, condong depan/samping, putar badan, goyang pinggul, tengok/angguk/miring kepala
//  3) gerak seluruh badan: jalan/lari masuk, jongkok-lompat naik ke blok, salto, putar, geser langkah (kanal flip, spin, ox, oz)
// v136: karakter JALAN dari sisi podium (P3 -> P2 -> P1), naik ke blok dengan lompatan, lalu perayaan 30+ detik dengan 30 jenis gerak,
// momen kelompok serempak (tos, peluk, sampanye, salto), dan semua perpindahan antar-gerak dihaluskan (crossfade + pegas + hentakan transisi).
export const KEYS = ['juara', 'hormat', 'tunjuk', 'siap', 'silang', 'lean', 'side', 'twist', 'squash', 'hy', 'hp', 'hr', 'sway', 'hop', 'flip', 'spin', 'ox', 'oz', 'spray'];
export const BP = 60 / 118;                                   // durasi satu ketukan (detik)
const OMEGA = { juara: 9, hormat: 9, tunjuk: 9, siap: 9, silang: 8, lean: 10, side: 10, twist: 10, hy: 9, hp: 10, hr: 10, sway: 9, squash: 21, hop: 24, ox: 11, oz: 12, spray: 40 };
const DIRECT = ['spin', 'flip'];                             // sudut penuh: tidak boleh dipegas / di-crossfade (nanti "memutar balik")
const POSEKEYS = ['juara', 'hormat', 'tunjuk', 'siap', 'silang'];
const S = Math.sin, PI = Math.PI, TAU = PI * 2;
const pulse = x => { const q = S(PI * x); return q * q; };           // 0 tepat di ketukan, 1 di tengah (v137: kurva sin² -> tanpa patahan di ketukan)
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10);   // v137: smootherstep (percepatan juga mulus di ujung)
const cl01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
const wrap = a => { a %= TAU; return a < 0 ? a + TAU : a; };
export const X = [0, -2.5, 2.5];                              // posisi X blok tiap peringkat (indeks 0 = juara 1)
const DIR_DEF = [-1, 1, -1];                                  // arah hadap ke tetangga bila tidak ditentukan (+1 = ke kanan layar)

// ---------- KLIP PERAYAAN ----------
// (t = waktu lokal klip, gt = waktu global, c = {dir, rank}) -> sebagian parameter. squash/sway pecahan tinggi badan, hop/ox/oz meter, sudut radian.
export const CLIPS = {
  angkat: (t, gt) => ({ juara: 1, lean: -.07, hp: -.12, twist: .07 * S(t * 1.3), hy: .3 * S(t * .9), squash: .012 * (1 - pulse(gt / BP)), hr: .05 * S(t * 1.7) }),
  tinju: (t, gt) => { const p = pulse(gt / BP), k = 1 - p; return { juara: .7 + .3 * k, lean: -.04 - .05 * k, twist: .1 * S(PI * gt / BP / 2), squash: .022 * k, hop: .012 * k, hp: .05 - .1 * k, hy: .2 * S(PI * gt / BP / 2), side: .03 * S(PI * gt / BP) }; },
  lambai: t => { const w = t * TAU * 1.7, s = .5 + .5 * S(w), slow = t * TAU * .85; return { juara: .88 * (1 - s), hormat: .88 * s, twist: .1 * S(slow), side: .06 * S(slow + 1), hr: .09 * S(slow), hy: .32 * S(t * 1.2), sway: .012 * S(slow), squash: .01 * (1 - pulse(t * 1.7)) }; },
  hormat: (t, gt) => ({ hormat: 1, lean: .04, hp: .05 + .14 * Math.max(0, S(t * 2.6)), hy: .18 * S(t * .8), squash: .008 * (1 - pulse(gt / BP)) }),
  tunjuk: (t, gt) => { const a = S(t * 1.4), s = .5 + .5 * a; return { tunjuk: 1 - s, siap: s, twist: .34 * a, hy: .3 * a, lean: .05, hp: -.03, squash: .012 * (1 - pulse(gt / BP)), side: -.04 * a }; },
  silang: t => ({ silang: 1, lean: -.09, hp: -.14, side: .05 * S(t * 1.1), hr: .1 * S(t * .8), sway: .018 * S(t * 1.1), twist: .06 * S(t * .7) }),
  sorak: t => {
    const u = (t / (2 * BP)) % 1; let squash = 0, hop = 0, lean = 0;
    if (u < .18) { const k = ease(u / .18); squash = .07 * k; lean = .13 * k; }
    else if (u < .62) { const k = (u - .18) / .44; hop = .3 * S(PI * k); squash = .07 * (1 - ease(k * 2.2)) - .02 * S(PI * k); lean = .13 - .25 * ease(k * 1.4); }
    else if (u < .82) { const k = (u - .62) / .2; squash = .065 * S(PI * k); lean = -.12 * (1 - k); }
    return { juara: 1, squash, hop, lean, hp: u > .18 && u < .82 ? -.12 : .05, side: .04 * S(u * TAU), twist: .08 * S(u * TAU) };
  },
  goyang: (t, gt) => { const b = PI * gt / BP, k = 1 - pulse(gt / BP); return { sway: .03 * S(b), twist: .18 * S(b), side: .08 * S(b + PI / 2), squash: .026 * k, hy: -.25 * S(b), hr: .08 * S(b), juara: .22 + .22 * S(b * .5 + 1), hormat: .15 + .15 * S(b * .5 + 3), lean: .02 }; },
  presentasi: t => ({ siap: 1, twist: -.24, hy: -.32, lean: .03, hp: -.02, squash: .01 * (1 - pulse(t / BP)), hr: .05 * S(t * 1.1) }),

  // ---- v136: gerak baru ----
  // tepuk tangan cepat sambil memantul kecil
  tepuk: (t, gt) => { const k = .5 + .5 * S(t * TAU * 2.6); return { hormat: .35 + .65 * k, siap: .3 * (1 - k), squash: .02 * k, hop: .012 * k, lean: .03, hp: .06 * S(t * TAU * 1.3), hy: .22 * S(t * 1.1), twist: .06 * S(t * TAU * 1.3) }; },
  // dab: sikut menutup wajah, tangan satunya lurus; pukulan di ketukan lalu ditahan
  dab: (t, gt) => { const u = (t / (2 * BP)) % 1, d = ease(u / .1) * (1 - ease((u - .82) / .18)), c = 0; return { silang: .55 * d, tunjuk: .65 * d, hp: .42 * d, twist: .3 * d * (t > 2 * BP ? -1 : 1), lean: .1 * d, side: -.1 * d, squash: .03 * (1 - ease(u / .1)) * (u < .1 ? 1 : 0) + .012, hop: .02 * Math.max(0, S(u * PI * 8)) * (1 - d) }; },
  // robot: gerak patah per setengah ketukan
  robot: (t, gt) => {
    const q = Math.floor(gt / (BP / 2)) % 6, tb = [
      { juara: .6, twist: .3, hy: .4 }, { tunjuk: .9, twist: -.3, hy: -.4, lean: .05 }, { siap: 1, twist: .1, hp: .15 },
      { juara: .5, silang: .4, twist: -.25, hy: .35 }, { hormat: 1, lean: .08, hp: .2 }, { tunjuk: .6, siap: .5, twist: .35, hy: -.3 }];
    return { ...tb[q], squash: .012 };
  },
  // pirouette: berputar penuh dengan lengan terangkat (periode 1.6 dtk, selalu kelipatan penuh)
  putar: t => { const T = 1.6, n = Math.floor(t / T), u = cl01((t - n * T) / T), sp = ease(cl01(u * 1.15)) * TAU; return { juara: .85, spin: sp, squash: .015 * S(PI * u), hp: -.06, lean: -.03 }; },
  // lompat sambil berputar 360°
  lompatPutar: t => {
    const T = 1.6, u = (t % T) / T; let squash = 0, hop = 0, spin = 0, lean = 0;
    if (u < .2) { const k = ease(u / .2); squash = .09 * k; lean = .1 * k; }
    else if (u < .82) { const k = (u - .2) / .62; hop = .55 * 4 * k * (1 - k); spin = TAU * ease(k); squash = -.03 * S(PI * k); lean = .1 - .15 * k; }
    else { const k = (u - .82) / .18; spin = TAU; squash = .085 * S(PI * k); }
    return { juara: 1, squash, hop, spin, lean, hp: -.08 };
  },
  // salto ke belakang (selalu satu putaran penuh per 1.6 dtk)
  salto: t => {
    const T = 1.6, u = (t % T) / T; let squash = 0, hop = 0, flip = 0, lean = 0;
    if (u < .22) { const k = ease(u / .22); squash = .1 * k; lean = -.08 * k; }
    else if (u < .85) { const k = (u - .22) / .63; hop = 1.05 * 4 * k * (1 - k) + .04; flip = -TAU * ease(k); squash = -.025 * S(PI * k); }
    else { const k = (u - .85) / .15; flip = -TAU; squash = .1 * S(PI * k); }
    return { hormat: u > .25 && u < .85 ? .9 : 0, juara: u < .25 ? .8 : u > .85 ? 1 : 0, squash, hop, flip, lean, hp: u > .25 && u < .85 ? .2 : -.05 };
  },
  // tos tinggi dengan tetangga: lengan terjulur, badan miring ke arah tetangga, tabrak telapak tiap 2 ketukan
  tos: (t, gt, c) => { const d = c.dir, u = (t / (2 * BP)) % 1, hit = Math.exp(-u * 7); return { tunjuk: .85 + .15 * hit, siap: .2 * (1 - hit), twist: d * (.5 + .08 * hit), side: -d * .06, lean: .06 - .04 * hit, hy: d * .25, ox: d * (.1 + .1 * hit), squash: .02 * hit + .008, hop: .03 * hit, hp: -.04 }; },
  // peluk: lengan terbuka lalu merapat, condong dan menggeser badan ke tetangga, goyang bersama
  peluk: (t, gt, c) => { const d = c.dir, o = ease(cl01(t / .9)), cl = ease(cl01((t - .7) / .8)), sw = S(t * 2.2); return { juara: .55 * o * (1 - cl), hormat: cl, siap: .3 * o * (1 - cl), twist: d * .55 * o, side: -d * (.12 * o + .03 * sw * cl), lean: .1 * o, ox: d * .38 * o, hy: d * .3 * o, hp: .12 * cl, sway: .015 * sw * cl, squash: .015 * cl }; },
  // buka sampanye: kocok botol, semprotan menyembur ke arah kamera
  champagne: t => { const sh = ease(cl01(t / .9)), sp = ease(cl01((t - 1.0) / .5)); return { juara: 1, lean: -.14 - .06 * sp, hp: -.1 - .15 * sp, twist: .12 * S(t * 15) * (1 - sp) + .05 * S(t * 3), side: .05 * S(t * 12) * (1 - sp) + .03 * S(t * 2.4), hop: .012 * Math.max(0, S(t * 16)) * (1 - sp), squash: .02 * sh + .012 * S(t * 10), spray: sp, hr: .08 * S(t * 2.2) * sp, hy: .25 * S(t * .9) }; },
  headbang: (t, gt) => { const b = TAU * gt / BP; return { juara: .5 + .3 * S(b), hp: .45 * S(b), lean: .12 * S(b), squash: .03 * (1 - pulse(gt / BP)), twist: .12 * S(b / 2), hop: .02 * (1 - pulse(gt / BP)) }; },
  // langkah menyamping ala dansa (cha-cha), badan memantul tiap ketukan
  cha: (t, gt) => { const b = PI * gt / BP, k = 1 - pulse(gt / BP); return { ox: .34 * S(b / 2), sway: .03 * S(b / 2), twist: .22 * S(b / 2 + PI / 2), side: .1 * S(b / 2), squash: .03 * k, hormat: .15, siap: .3 + .3 * S(b), lean: .03, hy: -.3 * S(b / 2) }; },
  // moonwalk: meluncur mundur dengan badan agak condong ke belakang, tungkai bergantian (digambarkan lewat goyang & tekuk)
  moonwalk: (t, gt) => { const b = PI * gt / BP; return { oz: -.22 * Math.max(0, S(t * .9)) + .05, ox: .3 * S(t * .7), lean: -.12, hp: -.1, side: .05 * S(b), squash: .02 * (1 - pulse(gt / BP)) + .01, siap: .45, twist: .2 * S(t * .7 + 1), hop: .01 * Math.max(0, S(b)) }; },
  // jingkrak senang: mantul kecil cepat dengan tangan terangkat
  jinjit: (t, gt) => { const k = 1 - pulse(gt / BP * 2); return { juara: .75 + .2 * k, hop: .09 * k, squash: .03 * (1 - k), side: .05 * S(gt * 7), twist: .08 * S(gt * 5), hp: -.05 }; },
  // membungkuk dalam sebagai tanda terima kasih ke penonton
  bow: t => { const u = (t / 3.2) % 1, bw = Math.pow(S(PI * cl01(u * 1.15)), 1.2); return { hormat: 1, lean: .5 * bw, hp: .25 * bw, squash: .02 * bw, hy: .1 * S(t) }; },
  // mengayun badan sambil menunjuk bergantian ke kiri-kanan penonton
  tunjukKiriKanan: (t, gt) => { const a = S(t * 2.4); return { tunjuk: .6 + .4 * Math.abs(a), siap: .4 * (1 - Math.abs(a)), twist: .38 * a, hy: .35 * a, side: -.06 * a, lean: .04, squash: .02 * (1 - pulse(gt / BP)), hop: .015 * (1 - pulse(gt / BP)) }; },
  // bangga: dada membusung, kedua tangan menyilang, anggukan pelan lalu angkat dagu
  bangga: t => ({ silang: 1, lean: -.12, hp: -.2 + .06 * S(t * 1.3), twist: .08 * S(t * .6), side: .03 * S(t * .9), squash: .008, hy: .12 * S(t * .5) }),
  // lompat kecil dua kaki berulang (bunny hop) dengan tinju bergantian
  lompatKecil: (t, gt) => { const b = TAU * gt / BP / 2, hp = Math.max(0, S(b)); return { juara: .6 + .3 * S(b * 2), hop: .14 * hp, squash: .045 * (1 - hp) * (hp < .08 ? 1 : .3), lean: -.04 * hp, twist: .1 * S(b), side: .03 * S(b) }; },
  // gaya juara: satu tangan ke atas (tinju), badan menghadap kamera sambil menoleh ke kiri-kanan
  pose: t => ({ juara: .65, siap: .35, lean: -.08, hp: -.12, twist: .16 * S(t * .8), hy: .4 * S(t * .8 + 1), hr: .08 * S(t * 1.1), squash: .01 }),
  // memeluk piala imajiner ke dada lalu mengangkatnya tinggi
  piala: t => { const k = ease(cl01((t % 3) / 1.2)), l = ease(cl01(((t % 3) - 1.7) / .7)); return { hormat: 1 - l, juara: l, siap: .4 * k * (1 - l), lean: -.05 * l + .04 * (1 - l), hp: -.18 * l + .1 * (1 - l), squash: .015 * (1 - l), hop: .02 * l }; },
};
export const NEW_CLIPS = Object.keys(CLIPS).length;

// ---------- JADWAL ----------
// jam global (GT) = detik sejak podium dimulai. START = saat tiap karakter mulai berjalan dari sisi podium (P3 -> P2 -> P1).
export const START = [8.9, 5.0, 1.2];
// momen kelompok serempak (absolut): [mulai, selesai, [klip P1, klip P2, klip P3], opsi]. Durasi sengaja kelipatan periode klip agar putaran selalu utuh.
export const EVENTS = [
  { t0: 15.0, t1: 17.03, c: ['sorak', 'sorak', 'sorak'], burst: 1 },
  { t0: 17.03, t1: 18.63, c: ['salto', 'tepuk', 'tepuk'] },
  { t0: 18.63, t1: 21.2, c: ['tos', 'tos', 'lambai'], pair: [0, 1] },
  { t0: 21.2, t1: 23.8, c: ['peluk', 'tinju', 'peluk'], pair: [0, 2] },
  { t0: 23.8, t1: 29.4, c: ['champagne', 'champagne', 'champagne'], burst: 1 },
  { t0: 29.4, t1: 32.0, c: ['dab', 'robot', 'goyang'] },
  { t0: 32.0, t1: 35.2, c: ['lompatPutar', 'putar', 'putar'] },
  { t0: 35.2, t1: 37.23, c: ['sorak', 'sorak', 'sorak'], burst: 1 },
  { t0: 37.23, t1: 41.2, c: ['piala', 'bow', 'bow'] },
];
// naskah pribadi per peringkat (diulang) untuk waktu di luar momen kelompok
export const SCRIPT = [
  [['angkat', 1.8], ['pose', 2.2], ['lambai', 2.6], ['tinju', 2.4], ['jinjit', 2.0], ['tunjukKiriKanan', 2.4], ['presentasi', 1.6], ['moonwalk', 3.0], ['sorak', 2.03], ['bangga', 2.0], ['cha', 2.4], ['headbang', 2.0]],
  [['lambai', 2.6], ['hormat', 1.8], ['tinju', 2.2], ['goyang', 2.0], ['lompatKecil', 2.0], ['silang', 2.2], ['tunjuk', 2.0], ['cha', 2.4], ['tepuk', 2.0], ['sorak', 2.03], ['jinjit', 1.8], ['robot', 2.5]],
  [['tinju', 2.0], ['tepuk', 2.0], ['goyang', 1.8], ['hormat', 1.6], ['lambai', 2.4], ['headbang', 2.0], ['silang', 2.0], ['lompatKecil', 2.0], ['sorak', 2.03], ['pose', 2.0], ['presentasi', 1.5], ['dab', 2.4]],
];
export const eventAt = gt => { for (let i = 0; i < EVENTS.length; i++) if (gt >= EVENTS[i].t0 && gt < EVENTS[i].t1) return i; return -1; };

// ---------- LOKOMOSI: jalan/lari masuk + lompatan naik ke blok ----------
const FZ = -0.25;
export function locoParams(rank, xs = X, tops = [.95, .68, .46], yaw = [0, .26, -.26]) {
  const fx = xs[rank], top = tops[rank];
  let p;
  if (rank === 0) p = { sx: -11.2, sz: 2.5, tx: fx, tz: 2.5, speed: 4.6, crouch: .3, fly: .95, apex: .85, h0: PI / 2, h1: PI, hEnd: 4 * PI, gait: 'run' };      // P1: lari dari kiri depan, lompat dari depan blok sambil memutar 540°
  else { const s = rank === 1 ? -1 : 1; p = { sx: s * 11.2, sz: FZ, tx: fx + s * 2.4, tz: FZ, speed: rank === 1 ? 2.7 : 2.5, crouch: .26, fly: .8, apex: rank === 1 ? .55 : .5, h0: -s * PI / 2, h1: -s * PI / 2, hEnd: yaw[rank], gait: rank === 1 ? 'wave' : 'walk' }; }   // P2 dari kiri, P3 dari kanan, naik dari samping blok
  p.fx = fx; p.fz = FZ; p.top = top; p.dist = Math.hypot(p.tx - p.sx, p.tz - p.sz); p.walkD = p.dist / p.speed * 1.12;
  p.t1 = p.walkD + p.crouch; p.t2 = p.t1 + p.fly; return p;
}
// posisi menempuh jarak dengan percepatan & perlambatan halus (profil kecepatan trapesium)
function profile(u, a, b) { u = cl01(u); const v = 1 / (1 - (a + b) / 2); if (u < a) return .5 * v * u * u / a; if (u <= 1 - b) return .5 * v * a + v * (u - a); const w = 1 - u; return 1 - .5 * v * w * w / b; }
export function loco(rank, lt, p) {
  const o = { phase: 'walk', x: p.sx, y: 0, z: p.sz, yaw: p.h0, ch: {} }, c = o.ch;
  if (lt >= p.t2) { o.phase = 'done'; o.x = p.fx; o.y = p.top; o.z = p.fz; o.yaw = p.hEnd; return o; }
  if (lt < p.walkD) {
    const u = lt / p.walkD, q = profile(u, .16, .12); o.x = p.sx + (p.tx - p.sx) * q; o.z = p.sz + (p.tz - p.sz) * q;
    o.yaw = p.gait === 'run' ? p.h0 + (p.h1 - p.h0) * ease((lt - (p.walkD - .8)) / .8) : p.h0;
    const run = p.gait === 'run', e = ease(Math.min(1, lt / .5, (p.walkD - lt) / .6 + .3)), fb = run ? 3.5 : 2.6, ph = TAU * fb * lt, b = .5 - .5 * Math.cos(ph), h = ph / 2;
    c.squash = (run ? .03 : .022) * e * (1 - b); c.hop = (run ? .05 : .02) * e * b; c.lean = (run ? .2 : .09) * e; c.side = .035 * e * S(h); c.twist = (run ? .2 : .14) * e * S(h + PI / 2); c.sway = .012 * e * S(h); c.hy = -.15 * e * S(h); c.hp = .04 * e * S(ph);
    if (run) { c.juara = .3 + .25 * S(ph / 2 + 1); c.siap = .25 * (1 - b); }
    else if (p.gait === 'wave') { const s = .5 + .5 * S(TAU * 1.5 * lt); c.juara = .6 * s * e; c.hormat = .4 * (1 - s) * e; c.hy = .3 * S(lt * 1.4) * e; }
    else c.siap = (.28 + .2 * S(h)) * e;
    return o;
  }
  if (lt < p.t1) { const u = (lt - p.walkD) / p.crouch, k = ease(u); o.x = p.tx; o.z = p.tz; o.yaw = p.h1; c.squash = .1 * k; c.lean = .14 * k; c.siap = .5 * k; c.hy = 0; return o; }
  const u = (lt - p.t1) / p.fly, k = ease(cl01(u * 1.08));
  o.phase = 'fly'; const hq = u * .5 + u * u * .5, hs = hq * hq * (3 - 2 * hq); o.x = p.tx + (p.fx - p.tx) * hs; o.z = p.tz + (p.fz - p.tz) * hs; o.y = p.top * u + p.apex * 4 * u * (1 - u); o.yaw = p.h1 + (p.hEnd - p.h1) * k;
  c.juara = 1; c.squash = -.03 * S(PI * u); c.lean = .1 - .26 * u; c.hp = -.1; return o;
}

// ---------- PENGGERAK ----------
const FADE = .75;   // v137: crossfade antar-gerak lebih panjang
function smoothDamp(cur, vel, tgt, omega, dt) {
  const x = omega * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), ch = cur - tgt, tmp = (vel + omega * ch) * dt;
  return [tgt + (ch + tmp) * e, (vel - omega * tmp) * e];
}
export { smoothDamp };
export function createAnimator(rank) {
  const seq = SCRIPT[rank] || SCRIPT[2], P = {}, V = {}; for (const k of KEYS) { P[k] = 0; V[k] = 0; }
  let sN = 0, sIdx = 0, sT = 0, cur = null, curT = 0, prev = null, prevT = 0, fade = 1, imp = 0, kickSign = 1, key = '', ctxDir = DIR_DEF[rank], sway = 0;
  const ev = (name, t, gt, c) => { const o = CLIPS[name](t, gt, c), r = {}; for (const k of KEYS) r[k] = o[k] || 0; return r; };
  const state = { P, get clip() { return cur; }, land(a) { imp = a; } };
  function swit(name, k, dir) { if (cur) { prev = cur; prevT = curT; } cur = name; curT = 0; fade = 0; key = k; ctxDir = dir; imp += .025; sway = .03 * kickSign; kickSign = -kickSign; }   // hentakan transisi: bobot badan bergeser + sedikit tekuk lutut
  function drive(tg, dt) {
    for (const k of KEYS) {
      if (DIRECT.includes(k)) { P[k] = wrap(tg[k]); V[k] = 0; continue; }
      const r = smoothDamp(P[k], V[k], tg[k], OMEGA[k], dt); P[k] = r[0]; V[k] = r[1];
    }
    for (const k of POSEKEYS) P[k] = cl01(P[k]);
    P.hop = Math.max(0, P.hop); P.spray = cl01(P.spray);
  }
  // fase berjalan/lari/lompat masuk: kanal berasal dari loco()
  state.stepLoco = (dt, gt, ch) => {
    dt = Math.min(dt, .05); imp *= Math.exp(-7 * dt); const tg = {}; for (const k of KEYS) tg[k] = ch[k] || 0; tg.squash += imp; drive(tg, dt); return P;
  };
  // fase perayaan: lt = detik sejak mendarat
  state.step = (dt, gt) => {
    dt = Math.min(dt, .05); curT += dt; prevT += dt; imp *= Math.exp(-7 * dt); sway *= Math.exp(-5 * dt);
    const ei = eventAt(gt); let want, k, dir = DIR_DEF[rank];
    if (ei >= 0) { const e = EVENTS[ei]; want = e.c[rank]; k = 'e' + ei; if (e.pair && e.pair.includes(rank)) { const o = e.pair[0] === rank ? e.pair[1] : e.pair[0]; dir = Math.sign(X[o] - X[rank]) || dir; } }
    else { if (!cur) { sIdx = 0; sT = 0; sN++; } else if (key[0] === 'e') { sIdx = (sIdx + 1) % seq.length; sT = 0; sN++; } else { sT += dt; if (sT >= seq[sIdx][1]) { sIdx = (sIdx + 1) % seq.length; sT = 0; sN++; } } want = seq[sIdx][0]; k = 's' + sN; }
    if (k !== key || !cur) swit(want, k, dir);
    fade = Math.min(1, fade + dt / FADE);
    const c = { dir: ctxDir, rank }, now = ev(cur, curT, gt, c), tg = {};
    if (prev && fade < 1) { const old = ev(prev, prevT, gt, { dir: ctxDir, rank }), a = ease(fade); for (const q of KEYS) tg[q] = DIRECT.includes(q) ? now[q] : old[q] + (now[q] - old[q]) * a; } else for (const q of KEYS) tg[q] = now[q];
    tg.squash += imp; tg.sway += sway; drive(tg, dt); return P;
  };
  return state;
}
