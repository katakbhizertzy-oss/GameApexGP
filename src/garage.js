// v35 GARASI TIM (gaya pemilih tim F1 2020): ubin logo tim di bawah, mobil 3D di tengah, latar studio berwarna tim.
// Mobil dikelompokkan per tim (teams.js). Tim tanpa model tetap tampil redup supaya mudah ditambah nanti.
import { TEAMS, TEAM_BY_ID, groupByTeam, teamOf, logoTextColor, tileOn, mixHex } from './teams.js?v=152';
const LKEY = 'apex-teamlogo'; let custom = {}; try { const o = JSON.parse(localStorage.getItem(LKEY) || '{}'); if (o && typeof o === 'object') custom = o; } catch (e) { }
const saveCustom = () => { try { localStorage.setItem(LKEY, JSON.stringify(custom)); return true; } catch (e) { return false; } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// "Tenaga 52 · Aero 78 · … · Mesin V10" -> bar statistik + keterangan
function statHTML(year, text) { const bars = [], info = [year];
  for (const part of String(text).split(' · ')) { const m = part.match(/^(.+?) (\d{1,3})$/); if (m && +m[2] <= 100) bars.push(`<div class="sr-stat"><span>${m[1]}</span><u><i style="width:${m[2]}%"></i></u><em>${m[2]}</em></div>`); else info.push(part); }
  return `<div class="sr-meta">${info.join(' · ')}</div>${bars.join('')}`; }
export function createGarage(ctx) {
  const $ = ctx.$, CARS = ctx.CARS, G = { team: 'ferrari', sel: 0, filter: 'all', last: {}, groups: groupByTeam(CARS), tok: 0, active: false };
  const lst = () => TEAMS.filter(t => G.filter === 'lm' || G.filter === 'dtm' ? t.era === G.filter : (t.era === 'lm' || t.era === 'dtm') ? false : (G.filter === 'all' || (G.filter === 'now' ? t.era === 'now' : t.era !== 'now')));
  const T = () => TEAM_BY_ID[G.team], grp = id => G.groups[id] || [];
  const logoOf = t => custom[t.id] || t.logo || null;
  function tileHTML(t) {
    const n = grp(t.id).length, lg = logoOf(t), on = tileOn(t), bg = mixHex(on, '#0b0c0f', 0.86), mf = t.mf === 'white' ? 'mfw' : t.mf === 'black' ? 'mfb' : '', fg = logoTextColor(on);
    const inner = lg ? `<img class="mk" src="${lg}" alt="${esc(t.short)}" draggable="false" data-t="${t.id}">` : `<span class="gtw" style="color:${fg}">${esc(t.short)}</span>`;
    return `<div class="gtile ${t.id === G.team ? 'on' : ''} ${n ? '' : 'empty'} ${mf}" data-t="${t.id}" style="--bg:${bg};--on:${on}">${inner}${n ? `<i class="gtn">${n}</i>` : '<small class="gte">MODEL BELUM ADA</small>'}</div>`;
  }
  function render() {
    const t = T(), g = grp(t.id), c = g.length ? CARS[G.sel] : null, root = $('s-garage'), ready = c && ctx.ready.has(c.id);
    root.style.setProperty('--c1', t.c1); root.style.setProperty('--c2', t.c2); root.style.setProperty('--tint', mixHex(t.c1, '#000000', 0.9));
    $('gTag').textContent = t.era === 'now' ? 'PILIH TIM' : t.era === 'classic' ? 'PILIH TIM · KLASIK' : t.era === 'lm' ? 'PILIH MOBIL · LE MANS' : t.era === 'dtm' ? 'PILIH MOBIL · DTM / GT3' : 'PILIH TIM';
    $('gName').textContent = t.name;
    $('gDesc').textContent = g.length ? `${g.length} model tersedia` : 'Belum ada model mobil';
    $('gInfoT').textContent = c ? c.name : t.short; $('gInfoD').innerHTML = c ? statHTML(c.year, ctx.statLine(c.id)) : 'Tambahkan model .glb untuk tim ini.';
    $('gModels').innerHTML = g.map(i => `<div class="chip gm ${i === G.sel ? 'on' : ''}" data-i="${i}">${CARS[i].year} · ${esc(CARS[i].name)}</div>`).join('');
    $('gModels').classList.toggle('hide', g.length < 2);
    $('gList').innerHTML = lst().map(tileHTML).join('');
    $('gFilter').querySelectorAll('.gf').forEach(e => e.classList.toggle('on', e.dataset.f === G.filter));
    const em = $('gEmpty'); em.classList.toggle('hide', !!g.length);
    if (!g.length) em.innerHTML = `<b>${esc(t.short)} — model belum ada</b><div class="sub">Siapkan file <code>.glb</code> mobilnya, taruh di folder <code>models/</code>, lalu tambahkan satu baris di <code>CARS</code> (src/cars.js) dengan <code>team: '${t.id}'</code>. Tim ini langsung terisi.</div>`;
    $('gPick').style.opacity = ready ? 1 : .4; $('gLivery').style.opacity = ready ? 1 : .4; $('gLogoReset').classList.toggle('hide', !custom[t.id]);
    const on = $('gList').querySelector('.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    const gm = $('gModels').querySelector('.gm.on'); if (gm) gm.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function applyStage() { const t = T(); ctx.stage('team', { c1: t.c1, c2: t.c2 }); const v = ctx.getPvVis(); if (v) v.root.visible = grp(t.id).length > 0; }
  async function selectCar(i) {
    G.sel = (i + CARS.length) % CARS.length; const c = CARS[G.sel], tk = ++G.tok; G.last[teamOf(c)] = G.sel; render(); $('gPick').style.opacity = .4; $('gBar').style.display = ctx.ready.has(c.id) ? 'none' : 'block'; $('gBar').firstChild.style.width = '0%';
    try { ctx.trim && ctx.trim(c.id); await ctx.loadModel(c.id, f => { if (tk === G.tok) $('gBar').firstChild.style.width = (f * 100) + '%'; }); } catch (e) { ctx.showErr('model ' + c.id + ': ' + (e.message || e)); return; }
    if (tk === G.tok) { ctx.setPreview(c.id); ctx.trim && ctx.trim(c.id); const v = ctx.getPvVis(); if (v) v.root.visible = true; $('gBar').style.display = 'none'; render(); if (ctx.isSpecial(c)) ctx.startReveal(); else ctx.stopReveal(); }
  }
  function selectTeam(id, quiet) {
    if (!TEAM_BY_ID[id]) return; G.team = id; G.tok++; const g = grp(id); applyStage(); ctx.stopReveal();
    if (!g.length) { $('gBar').style.display = 'none'; render(); return; }
    const cur = ctx.CARS.findIndex(c => c.id === ctx.cfg.car); const pick = G.last[id] != null ? G.last[id] : (g.includes(cur) ? cur : g[0]); selectCar(pick);
  }
  const stepTeam = d => { const l = lst(), k = Math.max(0, l.findIndex(t => t.id === G.team)), n = l[(k + d + l.length) % l.length]; ctx.sfx.ui('tap'); selectTeam(n.id); };
  function open(filter) { G.vi = 0; $('gView').textContent = '3/4';
    const ci = Math.max(0, CARS.findIndex(c => c.id === ctx.cfg.car)); G.groups = groupByTeam(CARS); G.filter = filter || 'all'; G.team = teamOf(CARS[ci]); if (!lst().some(t => t.id === G.team)) G.team = lst()[0].id; G.sel = grp(G.team).includes(ci) ? ci : (grp(G.team)[0] ?? ci); G.active = true;
    ctx.gv.yaw = ctx.getOrbit(); ctx.gv.vel = 0; ctx.gv.idle = 0; ctx.gv.px = 0; ctx.gv.py = 0; ctx.gv.panMode = false; $('gPan').classList.remove('on'); ctx.scr('garage'); applyStage(); render(); if (grp(G.team).length) selectCar(G.sel);
  }
  function leave() { G.active = false; ctx.leaveGarage(); }
  // ---- kamera ----
  function view(kind) {
    const gv = ctx.gv, psi = ctx.getPsi(), PI = Math.PI; gv.px = 0; gv.py = 0; gv.vel = 0; gv.idle = 0;
    const set = { q: [psi + 0.62, 0.17, 6.2], f: [psi, 0.08, 6.4], s: [psi + PI / 2, 0.06, 8.2], t: [psi + PI, 1.15, 8.6], b: [psi + PI, 0.1, 6.4] }[kind]; if (!set) return;
    const d = ((set[0] - gv.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; gv.yaw += d; gv.pitch = set[1]; gv.dist = set[2];
  }
  // ---- logo kustom dari galeri ----
  async function loadLogo(file) {
    if (!file || !/^image\//.test(file.type || 'image/')) { ctx.toast('Itu bukan gambar'); return; }
    let bmp; try { bmp = await createImageBitmap(file); } catch (e) { ctx.toast('Gambar tidak bisa dibaca'); return; }
    const sc = Math.min(1, 320 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * sc)), h = Math.max(1, Math.round(bmp.height * sc)), cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
    custom[G.team] = cv.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.9); if (!saveCustom()) ctx.toast('Penyimpanan penuh: logo hanya aktif sesi ini', 2.6); else ctx.toast('Logo ' + T().short + ' diganti', 1.6); render();
  }
  function bind() {
    $('gList').addEventListener('click', e => { const c = e.target.closest('.gtile'); if (!c || c.dataset.t === G.team) return; ctx.sfx.ui('tap'); selectTeam(c.dataset.t); });
    $('gList').addEventListener('error', e => { const im = e.target; if (im && im.tagName === 'IMG') { const t = TEAM_BY_ID[im.dataset.t]; if (t) { if (custom[t.id]) delete custom[t.id]; t.logo = null; const sp = document.createElement('span'); sp.className = 'gtw'; sp.style.color = logoTextColor(t.c1); sp.textContent = t.short; im.replaceWith(sp); } } }, true);
    $('gModels').addEventListener('click', e => { const c = e.target.closest('.gm'); if (c && +c.dataset.i !== G.sel) { ctx.sfx.ui('tap'); selectCar(+c.dataset.i); } });
    $('gFilter').addEventListener('click', e => { const c = e.target.closest('.gf'); if (!c) return; ctx.sfx.ui('tap'); G.filter = c.dataset.f; const l = lst(); if (!l.some(t => t.id === G.team)) selectTeam(l[0].id); else render(); });
    $('gPrev').addEventListener('click', () => stepTeam(-1)); $('gNext').addEventListener('click', () => stepTeam(1));
    $('gPick').addEventListener('click', () => { const g = grp(G.team); if (!g.length) { ctx.toast('Tim ini belum punya model mobil', 2); return; } const c = CARS[G.sel]; if (!ctx.ready.has(c.id)) return; ctx.sfx.ui('tap'); ctx.cfg.car = c.id; if (ctx.applyClass) { ctx.cfg.cls = c.cls || 'f1'; ctx.applyClass(false); } ctx.save(); leave(); ctx.scr('main'); });
    $('gLivery').addEventListener('click', () => { const g = grp(G.team); if (!g.length) return; const id = CARS[G.sel].id; if (!ctx.ready.has(id)) return; ctx.sfx.ui('tap'); ctx.openLivery(); });
    const VIEWS = [['q', '3/4'], ['f', 'DEPAN'], ['s', 'SAMPING'], ['t', 'ATAS'], ['b', 'BELAKANG']];     $('gCam').addEventListener('click', e => { const c = e.target.closest('[data-v]'); if (!c) return; ctx.sfx.ui('tap'); const v = c.dataset.v;
      if (v === 'pan') { ctx.gv.panMode = !ctx.gv.panMode; c.classList.toggle('on', ctx.gv.panMode); ctx.toast(ctx.gv.panMode ? 'Mode geser: seret 1 jari untuk menggeser' : 'Mode putar', 1.4); }
      else if (v === 'zin') ctx.gv.dist = Math.max(2.6, ctx.gv.dist / 1.2); else if (v === 'zout') ctx.gv.dist = Math.min(12.5, ctx.gv.dist * 1.2);
      else if (v === 'cycle') { G.vi = ((G.vi || 0) + 1) % VIEWS.length; view(VIEWS[G.vi][0]); $('gView').textContent = VIEWS[G.vi][1]; } else view(v); });
    $('gLogo').addEventListener('click', () => { ctx.sfx.ui('tap'); const f = $('gLogoFile'); f.value = ''; f.click(); }); $('gLogoFile').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) loadLogo(f); });
    $('gLogoReset').addEventListener('click', () => { delete custom[G.team]; saveCustom(); ctx.sfx.ui('tap'); render(); });
  }
  bind();
  return { open, leave, render, curCar: () => CARS[G.sel], curCarId: () => CARS[G.sel].id, team: () => G.team, isActive: () => G.active, selectTeam, state: G };
}
