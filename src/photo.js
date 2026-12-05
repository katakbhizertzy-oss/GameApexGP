// APEX GP v129 — MODE FOTO (dibuka dari menu JEDA). Balapan tetap beku; kamu bebas mengatur kamera lalu menjepret.
//  - Geser 1 jari / mouse = putar kamera mengelilingi mobil · cubit 2 jari / roda mouse = zoom
//  - Slider FOV dan Cahaya, 5 filter warna, tombol ganti mobil (kamu + semua lawan), tombol rana
//  - Hasil: dibuka lewat lembar Bagikan di HP (bisa "Simpan ke galeri"), atau diunduh sebagai JPG di desktop
//  - Saat menjepret, resolusi dinaikkan sementara (maks. 3x dan ~7 juta piksel) lalu dikembalikan, jadi foto lebih tajam daripada layar saat main
// Modul ini hanya mengatur kamera/DOM; tidak menyentuh fisika. Dihubungkan dari main.js lewat initPhoto(ctx).
import * as THREE from 'three';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const FILTERS = [{ n: 'Normal', css: '' }, { n: 'Sinema', css: 'contrast(1.14) saturate(1.22) brightness(.97)' }, { n: 'Hangat', css: 'sepia(.28) saturate(1.25) contrast(1.05)' }, { n: 'Dingin', css: 'hue-rotate(-12deg) saturate(1.1) contrast(1.06) brightness(1.02)' }, { n: 'Hitam-putih', css: 'grayscale(1) contrast(1.15)' }];
export function initPhoto(X) {
  // X: { cam, canvas, sky, subjects(), renderOnce(), setPR(p), getPR(), getRatio(), getExposure(), setExposure(v), onOpen(), onExit() }
  const st = { on: false, yaw: 0.8, pitch: 0.2, dist: 7, fov: 50, expo: 1, fi: 0, si: 0, subs: [], tgt: new THREE.Vector3(), tgtS: new THREE.Vector3(), base: 1, pd: 0 }, tmp = new THREE.Vector3(), ptr = new Map();
  let ui = null, busy = false, msgT = 0;
  if (!document.getElementById('photoCss')) { const s = document.createElement('style'); s.id = 'photoCss'; s.textContent = 'body.photo #hud,body.photo #touch,body.photo #mirror,body.photo #rpBtn,body.photo #ctoast,body.photo #settle,body.photo #ghostBox{display:none!important}'; document.head.appendChild(s); }
  const btnCss = 'background:rgba(30,32,40,.88);color:#fff;border:1px solid #555;border-radius:8px;padding:9px 12px;font:700 13px system-ui,sans-serif;min-height:40px;touch-action:manipulation';
  function build() {
    ui = document.createElement('div'); ui.id = 'photoUI'; ui.style.cssText = 'position:fixed;inset:0;z-index:48;display:none;color:#fff;font:600 13px system-ui,sans-serif;pointer-events:none;-webkit-user-select:none;user-select:none';
    ui.innerHTML = '<div id="phPad" style="position:absolute;inset:0;pointer-events:auto;touch-action:none"></div>'
      + '<div id="phTop" style="position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 8px);text-align:center;text-shadow:0 1px 4px #000;pointer-events:none"><span id="phSub" style="background:rgba(10,10,14,.6);padding:3px 12px;border-radius:12px"></span><div id="phMsg" style="margin-top:6px;opacity:0;transition:opacity .25s"></div></div>'
      + '<div id="phFlash" style="position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .35s"></div>'
      + '<div id="phBar" style="position:absolute;left:0;right:0;bottom:0;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));background:linear-gradient(transparent,rgba(0,0,0,.82) 35%);pointer-events:auto">'
      + '<div style="display:flex;gap:14px;align-items:center;justify-content:center;margin-bottom:8px"><label style="flex:1;max-width:260px;display:flex;align-items:center;gap:8px">FOV<input id="phFov" type="range" min="20" max="90" step="1" style="flex:1"></label><label style="flex:1;max-width:260px;display:flex;align-items:center;gap:8px">Cahaya<input id="phExp" type="range" min="0.5" max="1.6" step="0.02" style="flex:1"></label></div>'
      + '<div style="display:flex;gap:8px;align-items:center;justify-content:center;flex-wrap:wrap"><button id="phCar" style="' + btnCss + '">🔁 Mobil</button><button id="phFil" style="' + btnCss + '">🎨 Normal</button><button id="phShot" style="' + btnCss + ';background:#e10600;border-color:#fff;border-radius:30px;padding:10px 22px;font-size:18px">📸</button><button id="phX" style="' + btnCss + '">✕ Keluar</button></div>'
      + '<div style="text-align:center;opacity:.65;font-size:11px;margin-top:6px">Geser = putar · Cubit = zoom</div></div>';
    document.body.appendChild(ui);
    const $ = id => ui.querySelector('#' + id), pad = $('phPad');
    const dist2 = () => { const a = [...ptr.values()]; return a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0; };
    pad.addEventListener('pointerdown', e => { try { pad.setPointerCapture(e.pointerId); } catch (x) { } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 2) st.pd = dist2(); });
    pad.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (ptr.size === 1) { st.yaw -= dx * 0.006; st.pitch = clamp(st.pitch + dy * 0.005, 0.02, 1.45); } else if (ptr.size === 2) { const d = dist2(); if (st.pd > 0 && d > 0) st.dist = clamp(st.dist * st.pd / d, 1.6, 45); st.pd = d; } });
    const up = e => { ptr.delete(e.pointerId); st.pd = ptr.size === 2 ? dist2() : 0; }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    pad.addEventListener('wheel', e => { e.preventDefault(); st.dist = clamp(st.dist * Math.exp(e.deltaY * 0.001), 1.6, 45); }, { passive: false });
    $('phFov').addEventListener('input', e => { st.fov = +e.target.value; }); $('phExp').addEventListener('input', e => { st.expo = +e.target.value; });
    $('phCar').addEventListener('click', () => { if (!st.subs.length) return; st.si = (st.si + 1) % st.subs.length; label(); });
    $('phFil').addEventListener('click', () => { st.fi = (st.fi + 1) % FILTERS.length; applyFilter(); });
    $('phShot').addEventListener('click', shoot); $('phX').addEventListener('click', close);
    addEventListener('keydown', e => { if (!st.on) return; if (e.key === 'Escape') close(); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shoot(); } });
  }
  const q = id => ui && ui.querySelector('#' + id);
  function label() { const s = st.subs[st.si]; q('phSub').textContent = s ? '📷 ' + s.name : ''; }
  function applyFilter() { X.canvas.style.filter = FILTERS[st.fi].css; q('phFil').textContent = '🎨 ' + FILTERS[st.fi].n; }
  function msg(t, s = 2.2) { const m = q('phMsg'); if (!m) return; m.textContent = t; m.style.opacity = 1; clearTimeout(msgT); msgT = setTimeout(() => { m.style.opacity = 0; }, s * 1000); }
  function open() {
    if (st.on) return; const subs = X.subjects(); if (!subs.length) return; if (!ui) build();
    st.on = true; st.subs = subs; st.si = 0; st.fi = 0; st.expo = 1; st.base = X.getExposure(); ptr.clear();
    subs[0].root.getWorldPosition(st.tgt); st.tgt.y += 0.45; st.tgtS.copy(st.tgt);
    const dx = X.cam.position.x - st.tgt.x, dy = X.cam.position.y - st.tgt.y, dz = X.cam.position.z - st.tgt.z, len = Math.hypot(dx, dy, dz);
    if (len > 1.5) { st.dist = clamp(len, 3, 14); st.yaw = Math.atan2(dx, dz); st.pitch = clamp(Math.asin(clamp(dy / len, -1, 1)), 0.02, 1.3); } else { st.dist = 6.5; st.yaw = 0.8; st.pitch = 0.2; }
    st.fov = clamp(Math.round(X.cam.fov), 20, 90); q('phFov').value = st.fov; q('phExp').value = 1;
    document.querySelectorAll('.scr').forEach(e => e.classList.remove('on')); document.body.classList.add('photo'); ui.style.display = 'block'; label(); applyFilter(); X.onOpen && X.onOpen();
    msg('Mode Foto — atur sudut lalu tekan 📸', 2.8);
  }
  function close() {
    if (!st.on) return; st.on = false; ptr.clear(); ui.style.display = 'none'; document.body.classList.remove('photo'); X.canvas.style.filter = ''; try { X.setExposure(st.base); } catch (e) { } X.onExit && X.onExit();
  }
  // dipanggil main.js tiap frame SETELAH updateCam (menimpa kamera)
  function frame(dt) {
    if (!st.on) return; const s = st.subs[st.si]; if (s && s.root) { s.root.getWorldPosition(tmp); tmp.y += 0.45; st.tgt.copy(tmp); }
    st.tgtS.lerp(st.tgt, 1 - Math.exp(-dt * 10)); const cp = Math.cos(st.pitch), cam = X.cam;
    cam.position.set(st.tgtS.x + Math.sin(st.yaw) * cp * st.dist, st.tgtS.y + Math.sin(st.pitch) * st.dist, st.tgtS.z + Math.cos(st.yaw) * cp * st.dist); cam.lookAt(st.tgtS);
    if (Math.abs(cam.fov - st.fov) > 0.01) { cam.fov = st.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); if (X.sky) X.sky.position.copy(cam.position); X.setExposure(st.base * st.expo);
  }
  async function shoot() {
    if (busy || !st.on) return; busy = true; const cv = X.canvas, oldPR = X.getPR(); let raised = false, blob = null;
    try {
      const want = Math.min(devicePixelRatio || 1, 3, Math.sqrt((X.heavy && X.heavy() ? 3e6 : 7e6) / Math.max(1, innerWidth * innerHeight))); // v150: dengan pasca-proses/MSAA (Ultra, Autentik, efek lensa) batas 3 juta piksel; 7 juta piksel di buffer half-float 4x MSAA = konteks WebGL mati
      if (want > X.getRatio() + 0.05) { try { X.setPR(want); raised = true; } catch (e) { raised = false; } }
      X.renderOnce(); blob = await new Promise(res => { try { cv.toBlob(res, 'image/jpeg', 0.94); } catch (e) { res(null); } }); // toBlob mengambil gambar SAAT dipanggil (setelah render, tugas yang sama)
    } catch (e) { blob = null; } finally { if (raised) { try { X.setPR(oldPR); } catch (e) { } } }
    try {
      if (!blob) { msg('Gagal mengambil foto', 2.5); return; }
      const fl = q('phFlash'); fl.style.transition = 'none'; fl.style.opacity = 0.85; requestAnimationFrame(() => { fl.style.transition = 'opacity .35s'; fl.style.opacity = 0; });
      const css = FILTERS[st.fi].css; let note = '';
      if (css) { try { const img = await createImageBitmap(blob), c2 = document.createElement('canvas'); c2.width = img.width; c2.height = img.height; const g = c2.getContext('2d'); if ('filter' in g) { g.filter = css; g.drawImage(img, 0, 0); const b2 = await new Promise(r => c2.toBlob(r, 'image/jpeg', 0.94)); if (b2) blob = b2; } else note = ' (filter tidak didukung browser ini, tersimpan tanpa filter)'; } catch (e) { note = ' (filter gagal diterapkan)'; } }
      const d = new Date(), p2 = n => String(n).padStart(2, '0'), name = `ApexGP-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.jpg`;
      let shared = false;
      try { const file = new File([blob], name, { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'APEX GP' }); shared = true; } } catch (e) { if (e && e.name === 'AbortError') { shared = true; } }
      if (!shared) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); msg('Foto diunduh: ' + name + note, 3); } else if (note) msg('Foto siap' + note, 3);
    } catch (e) { msg('Gagal menyimpan foto', 2.5); } finally { busy = false; }
  }
  return { open, close, frame, get active() { return st.on; } };
}
