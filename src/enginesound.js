// APEX GP v28c — suara mesin per mobil: 4 sumber (gergaji f0, kotak f0/2, harmonik ke-2, desis turbo/MGU) dengan campuran dan filter dari carspec.js (SND).
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function makeEngineNodes(AC) { const o1 = AC.createOscillator(), o2 = AC.createOscillator(), o3 = AC.createOscillator(), ot = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(), g1 = AC.createGain(), g2 = AC.createGain(), g3 = AC.createGain(), gt = AC.createGain();
  o1.type = 'sawtooth'; o2.type = 'square'; o3.type = 'sawtooth'; ot.type = 'sine'; f.type = 'lowpass'; f.Q.value = 1.2; g.gain.value = 0; g1.gain.value = 1; g2.gain.value = 0.4; g3.gain.value = 0.3; gt.gain.value = 0;
  o1.connect(g1); o2.connect(g2); o3.connect(g3); ot.connect(gt); g1.connect(f); g2.connect(f); g3.connect(f); gt.connect(g); f.connect(g); o1.frequency.value = 160; o2.frequency.value = 80; o3.frequency.value = 320; ot.frequency.value = 2000;
  o1.start(); o2.start(); o3.start(); ot.start(); return { o1, o2, o3, ot, f, g, g1, g2, g3, gt }; }
// rpm, thr 0..1, cutHz = frekuensi filter dasar (sebelum skala spec.cut), dop = faktor Doppler
export function updateEngine(n, spec, rpm, thr, now, tc, cutHz, dop = 1, tg = 0.05) { const f0 = rpm * spec.sc / 60 * spec.ev * dop;
  n.o1.frequency.setTargetAtTime(f0, now, tc); n.o2.frequency.setTargetAtTime(f0 / 2, now, tc); n.o3.frequency.setTargetAtTime(f0 * 2 * (1 + spec.det), now, tc); n.ot.frequency.setTargetAtTime(900 + rpm * 0.16, now, 0.06);
  n.g1.gain.setTargetAtTime(spec.saw, now, tg); n.g2.gain.setTargetAtTime(spec.sqr, now, tg); n.g3.gain.setTargetAtTime(spec.h2 * (0.6 + 0.4 * clamp(thr, 0, 1)), now, tg); n.gt.gain.setTargetAtTime(spec.tur * (0.25 + 0.75 * clamp(thr, 0, 1)) * 0.55, now, 0.08);
  n.f.frequency.setTargetAtTime(cutHz * spec.cut, now, 0.05); }
