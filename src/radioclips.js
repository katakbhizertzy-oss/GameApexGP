// APEX GP v131 — PEMUTAR KLIP RADIO (mp3 di sound/radio/). Menggantikan speechSynthesis ("suara Google").
// Aturan WAJIB: setiap transmisi radio SELALU diawali klip "f1-radio" (bunyi radio F1) baru kemudian kalimatnya.
// Klip didekode ke WebAudio dan dikirim lewat bus fx, jadi ikut volume game. Kalau klip belum termuat / tidak ada, pemanggil cukup menampilkan teks.
export const CLIPS = ["adv_wear", "advrain_01", "advrain_02", "advsc_01", "advsc_02", "ahead_01", "ahead_02", "ahead_03", "behind_01", "behind_02", "behind_03", "dmg_01", "dmg_02", "dmg_03", "dry_01", "dry_02", "dry_03", "f1-radio", "finPodium_01", "finPodium_02", "finWin_01", "finWin_02", "finWin_03", "fin_01", "fin_02", "fuel_01", "fuel_02", "gap_0", "gap_1", "gap_2", "gap_3", "gap_4", "gap_5", "gap_6", "gap_7", "gap_8", "gap_9", "green_01", "green_02", "green_03", "hit_01", "hit_02", "hit_03", "lapBad_01", "lapBad_02", "lapBad_03", "lapBest_01", "lapBest_02", "lapBest_03", "lap_01", "lap_02", "lap_03", "lastLap_01", "lastLap_02", "lastLap_03", "pen_10_tabrakan", "pen_5_sc", "pen_5_tabrakan", "pen_5_tracklimit", "pitcall_hard", "pitcall_inter", "pitcall_medium", "pitcall_soft", "pitcall_wet", "pitdone_hard", "pitdone_inter", "pitdone_medium", "pitdone_soft", "pitdone_wet", "pos_01", "pos_02", "pos_03", "pos_04", "pos_05", "pos_06", "pos_07", "pos_08", "pos_09", "pos_10", "pos_11", "pos_12", "pos_13", "pos_14", "pos_15", "pos_16", "pos_17", "pos_18", "pos_19", "pos_20", "pos_21", "pos_22", "punct_01", "punct_02", "racinginc_01", "racinginc_02", "rainHeavy_01", "rainHeavy_02", "rainHeavy_03", "rainStart_01", "rainStart_02", "rainStart_03", "rankDown_01", "rankDown_02", "rankDown_03", "rankUp_01", "rankUp_02", "rankUp_03", "red_01", "red_02", "redwait_01", "redwait_02", "restart_01", "restart_02", "sc_01", "sc_02", "sc_03", "scin_01", "scin_02", "scspd_01", "scspd_02", "start_01", "start_02", "start_03", "svcdone_01", "svcdone_02", "svcdone_03", "tl_01", "tl_02", "tl_03", "tyre1_01", "tyre1_02", "tyre1_03", "tyre2_01", "tyre2_02", "tyre2_03", "wing_01", "wing_02", "yellow_01", "yellow_02", "yellow_03"];
const V = 131, DIR = 'sound/radio/';
export function createClipPlayer(env) {
  let own = null; const mkOwn = () => { if (own) return own; try { own = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { own = null; } return own; };
  const unlock = () => { const A = mkOwn(); if (A && A.state === 'suspended') { try { A.resume(); } catch (e) { } } };
  try { addEventListener('pointerdown', unlock, { capture: true }); addEventListener('keydown', unlock, { capture: true }); addEventListener('touchstart', unlock, { capture: true, passive: true }); } catch (e) { }
  const actx = () => { const g = env.ac && env.ac(); return g || own; };
  const adest = A => { const d = env.dest && env.dest(); return (d && A === (env.ac && env.ac())) ? d : A.destination; };
  const buf = {}; let ok = 0, fail = 0, lastErr = '', loading = false, cur = [], gain = null, gAC = null;
  const order = ['f1-radio', ...CLIPS.filter(n => n !== 'f1-radio' && !/^(pos|gap)_/.test(n)), ...CLIPS.filter(n => /^(pos|gap)_/.test(n))];
  async function one(AC, n) { try { const r = await fetch(DIR + n + '.mp3?v=' + V); if (!r.ok) { fail++; lastErr = 'HTTP ' + r.status + ' ' + n; return; } const ab = await r.arrayBuffer(); buf[n] = await new Promise((res, no) => { const p = AC.decodeAudioData(ab, res, no); if (p && p.catch) p.catch(no); }); ok++; } catch (e) { fail++; lastErr = (e && e.message || 'decode') + ' ' + n; } }
  async function preload() { const AC = actx() || mkOwn(); if (loading || !AC) return; loading = true; await one(AC, 'f1-radio'); for (let i = 1; i < order.length; i += 6) await Promise.all(order.slice(i, i + 6).map(n => one(AC, n))); }
  const ready = () => !!buf['f1-radio'];
  // ids = urutan klip kalimat (tanpa awalan). Mengembalikan durasi detik, atau 0 bila tidak ada yang bisa dimainkan.
  function play(ids, onEnd) {
    const AC = actx(); if (!AC || !ready()) return 0; const dest = adest(AC); const seq = ['f1-radio', ...ids].filter(n => buf[n]); if (seq.length < 2) return 0;
    if (gAC !== AC) { gAC = AC; gain = null; } if (!gain) { gain = AC.createGain(); gain.connect(dest); } const cfg = env.cfg(); gain.gain.value = 0.92;   // volume diatur bus radio (slider "Radio tim")
    if (AC.state === 'suspended') { try { AC.resume(); } catch (e) { } }
    let t = AC.currentTime + 0.03; const t0 = t; cur = [];
    seq.forEach((n, i) => { const s = AC.createBufferSource(); s.buffer = buf[n]; s.connect(gain); s.start(t); cur.push(s); t += buf[n].duration + (i === 0 ? 0.04 : 0.03); if (i === seq.length - 1) s.onended = () => onEnd && onEnd(); });
    return t - t0; }
  function stop() { for (const s of cur) { try { s.onended = null; s.stop(); } catch (e) { } } cur = []; }
  return { preload, play, stop, ready, has: n => !!buf[n], stat: () => ok + '/' + CLIPS.length + (fail ? ' gagal ' + fail + ' (' + lastErr + ')' : '') };
}
