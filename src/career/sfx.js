// Original synthesized audio (WebAudio, no external assets): UI sounds, jingles and a calm career menu loop. Separate gain buses for master/music/engine/fx/ui.
export const bus = {}; let AC = null, vol = { master: .9, music: .5, eng: .8, fx: .8, ui: .8 }, musicOn = false, timer = null, step = 0, nextT = 0, want = false;
export function init(ac, v) {   // v134: AC baru dianggap terpasang SETELAH seluruh bus jadi (dulu gagal di tengah = bus kosong selamanya)
  if (AC && bus.master) return; if (v) vol = { ...vol, ...v };
  const m = ac.createGain(); m.connect(ac.destination); const nb = {}; for (const k of ['music', 'eng', 'fx', 'ui']) { nb[k] = ac.createGain(); nb[k].connect(m); }
  bus.master = m; Object.assign(bus, nb); AC = ac; setVolumes(vol); if (want) music(true);
}
export function setVolumes(v) { vol = { ...vol, ...v }; if (!AC) return; const t = AC.currentTime; bus.master.gain.setTargetAtTime(vol.master, t, .02); bus.music.gain.setTargetAtTime(vol.music * .5, t, .05); bus.eng.gain.setTargetAtTime(vol.eng, t, .02); bus.fx.gain.setTargetAtTime(vol.fx, t, .02); bus.ui.gain.setTargetAtTime(vol.ui, t, .02); }
function tone(dest, f, t0, dur, type = 'sine', g = .2, f2 = null) { const o = AC.createOscillator(), a = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur); a.gain.setValueAtTime(0.0001, t0); a.gain.exponentialRampToValueAtTime(g, t0 + .012); a.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(a); a.connect(dest); o.start(t0); o.stop(t0 + dur + .05); }
const N = n => 440 * Math.pow(2, (n - 69) / 12);
export function ui(name) { if (!AC) return; const t = AC.currentTime, d = bus.ui; try {
  if (name === 'tap') tone(d, 880, t, .06, 'triangle', .12); else if (name === 'back') tone(d, 520, t, .08, 'triangle', .12, 380); else if (name === 'ok') { tone(d, N(72), t, .09, 'triangle', .15); tone(d, N(79), t + .08, .14, 'triangle', .15); }
  else if (name === 'err') tone(d, 180, t, .18, 'sawtooth', .1, 120); else if (name === 'contract') { [67, 71, 74, 79].forEach((n, i) => tone(d, N(n), t + i * .09, .25, 'triangle', .14)); }
  else if (name === 'unlock') { [76, 83, 88].forEach((n, i) => tone(d, N(n), t + i * .08, .3, 'sine', .16)); } else if (name === 'buy') { tone(d, N(81), t, .07, 'square', .06); tone(d, N(88), t + .07, .12, 'square', .06); } else if (name === 'season') tone(d, 220, t, .4, 'sine', .12, 330); } catch (e) { } }
export function jingle(name) { if (!AC) return; const t = AC.currentTime, d = bus.fx; try {
  const seq = name === 'podium' ? [[60, 0], [64, .18], [67, .36], [72, .54], [67, .8], [72, .98], [76, 1.2], [79, 1.5]] : name === 'title' ? [[60, 0], [67, .2], [72, .4], [76, .6], [79, .8], [84, 1.1]] : name === 'intro' ? [[55, 0], [62, .15], [67, .3]] : [[64, 0], [67, .15], [72, .3]];
  for (const [n, o] of seq) { tone(d, N(n), t + o, .5, 'sawtooth', .07); tone(d, N(n - 12), t + o, .5, 'triangle', .08); } } catch (e) { } }
const PROG = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
function sched() { if (!AC || !musicOn) return; const now = AC.currentTime; if (nextT < now) nextT = now + .05; while (nextT < now + .7) { const bar = (step >> 3) & 3, ch = PROG[bar], k = step & 7, t = nextT;
    if (k === 0) ch.forEach(n => tone(bus.music, N(n), t, 2.2, 'triangle', .1)); tone(bus.music, N(ch[k % 3] + 12 + (k > 4 ? 12 : 0)), t, .35, 'sine', .07); if (k === 0 || k === 4) tone(bus.music, N(ch[0] - 12), t, .5, 'sine', .12); nextT += .3; step++; } }
export function music(on) { want = on; if (!AC) return; if (on && !musicOn) { musicOn = true; nextT = 0; timer = setInterval(sched, 200); sched(); } else if (!on && musicOn) { musicOn = false; clearInterval(timer); timer = null; } }
