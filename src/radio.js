// APEX GP v29 — RADIO TIM gaya F1: pesan dari engineer saat start, perubahan posisi, lap, lap terakhir, tabrakan, ban aus, jarak lawan. Teks muncul di layar; mode 'suara' membacakan lewat
// klip mp3 asli (sound/radio/) yang SELALU diawali bunyi f1-radio; tanpa suara Google/speechSynthesis. cfg.radio = 'off' | 'teks' | 'suara'.
import { squelch, staticLoop } from './fxsound.js?v=86';
import { createBag } from './radiolines.js?v=131'; // v131: kalimat Inggris 1:1 dengan klip mp3, kantong acak tanpa pengulangan
import { createClipPlayer } from './radioclips.js?v=131';
const pick = a => a[Math.random() * a.length | 0];
const spoken = t => `${(t / 60) | 0} min ${(t % 60).toFixed(1)} s`;
export function createRadio(env) {
  const box = document.createElement('div'); box.id = 'radio'; box.style.cssText = 'position:fixed;top:68px;left:50%;transform:translateX(-50%);max-width:min(80vw,520px);padding:7px 14px 8px;background:rgba(12,12,16,.86);border-left:3px solid #e10600;border-radius:4px;color:#f4f4f6;font:600 .9rem/1.3 system-ui,sans-serif;z-index:40;pointer-events:none;opacity:0;transition:opacity .25s';
  box.innerHTML = '<div style="color:#ff5a4d;font-size:.66rem;letter-spacing:.14em">TEAM RADIO</div><div></div>'; document.body.appendChild(box);
  const bag = createBag(), clips = createClipPlayer(env), q = []; let busy = false, cool = {}, S; const V = () => ({ track: env.track ? env.track() : '', left: S && S.left }); const L = (cat, v) => bag.msg(cat, { ...V(), ...v }) || { t: '', c: [] };
  const fresh = () => ({ started: false, rank: null, rankT: 0, t: 0, g: 3, last: false, hit: 0, w1: false, w2: false, fuel: false, chat: 0, chatLap: 0, grid: false, left: 0 });
  S = fresh(); const iv = setInterval(() => { clips.preload(); clearInterval(iv); }, 800);
  function next() { if (busy || !q.length) return; const m = q.shift(), cfg = env.cfg(); if (cfg.radio === 'off') { q.length = 0; return; } busy = true; box.lastChild.textContent = m.t; box.style.opacity = 1;
    const AC = env.ac(), dest = env.dest(), snd = !!(AC && dest && cfg.sound); let stat = null, fin = false, voiced = false;
    const done = () => { if (fin) return; fin = true; busy = false; if (stat) stat.stop(); if (snd && !voiced) { try { squelch(AC, dest, false); } catch (e) { } } setTimeout(() => { if (!busy) box.style.opacity = 0; }, 700); setTimeout(next, 350); };
    // mode suara: f1-radio (wajib, awalan) + klip kalimat. Tidak ada speechSynthesis.
    if (cfg.radio === 'suara' && cfg.sound && m.c.length) { clips.preload(); let d = 0; try { d = clips.play(m.c, done); } catch (e) { d = 0; } if (d > 0) { voiced = true; setTimeout(done, d * 1000 + 1500); return; } }
    if (cfg.radio === 'suara' && m.c.length) box.lastChild.textContent = m.t + '  [mp3 belum siap: ' + clips.stat() + (cfg.sound ? '' : ' | Suara=Mati') + (AC ? ' | AC game=' + AC.state : ' | AC game=null') + (window.__audioErr ? ' | err ' + window.__audioErr : '') + (dest ? '' : ' | bus=null') + ']';
    if (snd) { try { squelch(AC, dest, true); stat = staticLoop(AC, dest); } catch (e) { } }
    setTimeout(done, 1200 + m.t.length * 65); }
  function say(key, text, cd = 10, prio = false) { if (env.cfg().radio === 'off') return; const m = typeof text === 'string' ? bag.vary(key, text, V()) : text; if (!m || !m.t) return; const now = performance.now() / 1000; if (cool[key] && now - cool[key] < cd) return; cool[key] = now; if (q.length >= 2) q.shift(); if (prio) q.unshift(m); else q.push(m); next(); }
  return {
    say, preload: () => clips.preload(),
    pen(secs, why, key) { say(key || 'pen', bag.pen(secs, why), 0, true); },
    reset() { q.length = 0; cool = {}; S = fresh(); bag.reset(); busy = false; try { clips.stop(); } catch (e) { } box.style.opacity = 0; },
    lap(last, best, rank, n, total, invalid) { if (invalid) say('lap', L('lapBad'), 6); else if (last && best && last <= best + 1e-6) say('lap', L('lapBest', { n, time: spoken(last), pos: rank }), 6); else say('lap', L('lap', { n, time: spoken(last), pos: rank }), 6); S.chatLap = n; },
    finish(rank, total) { say('fin', rank === 1 ? L('finWin') : rank <= 3 ? L('finPodium', { pos: rank }) : L('fin', { pos: rank }), 0, true); },
    tick(dt, race) { if (!race || race.state === 'grid' || race.state === 'lights') return; const E = race.player, c = E.car;
      S.left = race.cfg.laps || 0; if (!S.pl) { S.pl = 1; clips.preload(); } if (race.state === 'racing' && !S.started) { S.started = true; say('start', L('start'), 99, true); }
      if (race.cfg.timeTrial) return; S.t -= dt; if (S.t > 0) return; S.t = 0.5;
      const r = race.rank(E); if (S.rank === null) S.rank = r; if (r !== S.rank) { S.rankT += 0.5; if (S.rankT >= 1) { const up = r < S.rank; say('rank', up ? L('rankUp', { pos: r }) : L('rankDown', { pos: r }), 9); S.rank = r; S.rankT = 0; } } else S.rankT = 0;
      if (E.cross === race.cfg.laps && E.cross >= 2 && !S.last) { S.last = true; say('last', L('lastLap'), 99, true); }
      if (c.hit && !S.hit) say('hit', L('hit'), 25); S.hit = c.hit ? 1 : 0;
      const wear = c.wear ? (c.wear[0] + c.wear[1] + c.wear[2] + c.wear[3]) / 4 : 0; if (wear > 0.55 && !S.w1) { S.w1 = true; say('w1', L('tyre1'), 99); } if (wear > 0.78 && !S.w2) { S.w2 = true; say('w2', L('tyre2'), 99); }
      if (c.fuelKg != null && c.fuelKg < 4 && !S.fuel) { S.fuel = true; say('fuel', L('fuel'), 99, true); }
      S.g -= 0.5; if (S.g <= 0 && race.state === 'racing' && !E.finished) { const g = race.gaps(E); if (g.behind != null && g.behind < 0.9) { say('behind', L('behind', { gap: g.behind.toFixed(1) }), 40); S.g = 6; } else if (g.ahead != null && g.ahead < 0.9) { say('ahead', L('ahead', { gap: g.ahead.toFixed(1) }), 40); S.g = 6; } } },
  }; }
