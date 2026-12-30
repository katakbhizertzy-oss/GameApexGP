import { gtCam } from './gt.js?v=159';
import { clsOf, firstCarOf } from './classes.js?v=160';
import './glbgz.js?v=6'; // LITE: model .glb.gz + cache permanen
import { initMultiplayer } from './multiplayer.js?v=200'; // MULTIPLAYER oleh @Zakhwaz
import { loadLod, buildMap, bindVisual, makeController, setLevel } from './carlod.js?v=1';
import { GhostLap } from './ghost.js?v=1';
import { initPhoto } from './photo.js?v=2';
import { installAudioFix } from './audiofix.js?v=1'; // OPTIMASI mobil lawan (LOD + culling) oleh @Zakhwaz
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Car, Track, P, G, LAYOUTS } from './sim.js';
import { THEMES } from './themes.js';
import { Race, DRIVERS } from './ai.js';
import { Weekend, SESSIONS, strategyAdvice } from './weekend.js';
import { COMP_NAME } from './strategy.js?v=130';
import { bestFor } from './wxdyn.js';
import { PitCrew } from './pitcrew.js?v=87';
import { DriveAssist } from './assist.js?v=81';
import { themeFor, RainFX } from './weather.js';
import { physicsFor, resolveEnv, autoTyre, WEATHERS, TODS } from './env.js';
import { buildArena } from './arena.js?v=148'; import { REAL_LAYOUTS, REAL_IDS } from './realtracks.js?v=3'; import { buildRealArena, preloadReal, realCached, freeReal } from './realarena.js';
import { preloadTrees } from './scenery.js';
import { CARS, PACKS, inPack, isSpecial, loadModel, unloadModel, ready, makeVisual, makeProxy, carQuality, setCoat, DRIVER_IDS, AI_DRIVER_IDS, loadDriver, preferDriver } from './cars.js?v=204';
import { createLiveryStudio, liveryForCar, attachWrapTo } from './livery-ui.js?v=100'; // v99: livery sendiri (UV penuh) oleh @Zakhwaz
import { padRead } from './gamepad.js?v=116'; import { createGarage } from './garage.js?v=203'; // v35: garasi per tim // v34: Livery Studio
import { createChars, CHAR_INFO } from './charselect.js?v=204';
import * as PC from './podiumchars.js?v=204';   // v125: karakter beranimasi di podium
import { initCareer } from './career/ui.js?v=126';
import * as sfx from './career/sfx.js?v=134';
import * as fxs from './fxsound.js?v=86'; import { createRadio } from './radio.js?v=131'; import { updateAwareness } from './awareness.js?v=79'; // v29
import { createAudio3D } from './audio3d.js?v=103'; import { carPerf, engineSpec, statLine, voiceSpec } from './carspec.js?v=152'; import { calibratePerf, needsText } from './trackcal.js?v=86'; import { makeEngineNodes, updateEngine } from './enginesound.js?v=79'; import { createVoice } from './enginesamples.js?v=103'; // v43: suara mesin dari sampel // v23: audio kontekstual 3D (mesin lawan)
import { lensUniforms, postFragment, postVertex, LensDrops } from './lensfx.js?v=79'; // v23: efek lensa (rintik air + motion blur)
import { isSettled, rawFromRace, H as RH } from './career/runner.js';
import { Recorder, ReplayPlayer } from './replay.js?v=86'; import { Director } from './director.js?v=86'; import { createAmbience } from './ambience.js?v=86'; import { createNightRain } from './nightrain.js?v=86'; import { updateGestures, clearGestures } from './gestures.js?v=86'; import { createDayFx, DAYGRADE } from './dayfx.js?v=87'; // v33

let MP = null; /* multiplayer (@Zakhwaz) */ const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), H = 1 / 120, TAU = Math.PI * 2;
const showErr = m => { const e = $('err'); e.style.display = 'block'; e.textContent = 'Galat: ' + m; console.error(m); };
const IGNORE_ERR = /WebViewJavascriptBridge|ResizeObserver loop|Script error\.?$/; /* galat injeksi browser-dalam-aplikasi (FB/Shopee/dll), bukan dari game */
addEventListener('error', e => { if (IGNORE_ERR.test(e.message || '')) return; showErr(e.message + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')); });
addEventListener('unhandledrejection', e => { const m = String(e.reason && e.reason.message || e.reason); if (IGNORE_ERR.test(m)) return; showErr(m); });

// ---------- settings ----------
const GF_KEYS = ['hemat', 'rendah', 'sedang', 'tinggi', 'ultra', 'autentik']; // v10: cfg.gfx tak dikenal (mis. dari versi lain) -> kembali ke default, bukan galat 'reading res'
const DEF = { driver: 'senna', car: 'sf19', track: 'apex', rec: {}, gfx: 'tinggi', boost: 'off', tod: 'bawaan', weather: 'cerah', control: 'button', sound: true, shake: 1, mirror: false, lapInvalid: true, radio: 'suara', engFx: true, fov: 75, rules: true, autoGfx: true, laps: 3, diff: 'sedang', nAI: 11, slot: 5, field: 'mix', cls: 'f1', gyroInv: false, steerSens: 1, assistLvl: 1, asCorner: true, asSpeed: true, ctlSmooth: 1, autoFs: true, ambFx: true, nightFx: true, gestFx: true, dayFx: true, view: '25', mblur: true, lensFx: true, postFx: true, smokeFx: true, speedFx: true, setup: { bias: .58, wingF: 5, wingR: 5, arb: .55, spring: 1.0, diff: .5, compound: 'medium', pressF: 22, pressR: 21, camberF: -3, camberR: -1.8, toeF: 0.1, rideF: 32, rideR: 38, damp: 1, brakeP: 100, fd: 100, engine: 'std', fuel: 60, tcLvl: 4, absLvl: 4 }, vol: { master: .9, music: .5, eng: .8, opp: .8, radio: .8, amb: .8, fx: .8, ui: .8 } };
let cfg = { ...DEF }; try { const s = JSON.parse(localStorage.getItem('apex-cfg') || '{}'); cfg = { ...DEF, ...s, setup: { ...DEF.setup, ...(s.setup || {}) }, vol: { ...DEF.vol, ...(s.vol || {}) } }; } catch (e) { }
for (const k of ['mblur', 'lensFx', 'postFx', 'smokeFx', 'speedFx']) cfg[k] = Number(cfg[k]); // 0 mati, 0.55 lite, 1 penuh
if (!DRIVER_IDS.includes(cfg.driver)) cfg.driver = 'senna'; if (!GF_KEYS.includes(cfg.gfx)) cfg.gfx = DEF.gfx;
// v151: darurat tanpa menu: tambahkan ?gfx=tinggi (atau sedang/rendah/hemat/ultra) di akhir alamat untuk memaksa grafis saat memuat.
try { const pg = new URLSearchParams(location.search).get('gfx'); if (pg && GF_KEYS.includes(pg)) { cfg.gfx = pg; localStorage.setItem('apex-cfg', JSON.stringify(cfg)); } } catch (e) { }
// v149: kalau sesi sebelumnya mati karena konteks WebGL hilang (memori GPU habis), mulai ulang satu tingkat lebih ringan supaya tidak terjebak 'Error creating WebGL context'.
try { const lc = localStorage.getItem('apex-ctxlost'); if (lc) { localStorage.removeItem('apex-ctxlost'); const nx = { autentik: 'ultra', ultra: 'tinggi', tinggi: 'sedang' }[cfg.gfx]; if (nx) { window.__apexDown = cfg.gfx + ' → ' + nx; cfg.gfx = nx; localStorage.setItem('apex-cfg', JSON.stringify(cfg)); } } } catch (e) { }
// v128: pengguna BARU (belum ada setelan tersimpan) di HP lemah mulai dari 'sedang'. Pengguna lama / yang sudah memilih grafis tidak diubah.
try { const st0 = JSON.parse(localStorage.getItem('apex-cfg') || '{}'); if (!st0.gfx) { const mem = navigator.deviceMemory || 8, cor = navigator.hardwareConcurrency || 8; if (mem <= 4 || cor <= 6) cfg.gfx = 'sedang'; } } catch (e) { } if (!['off', 'boost', 'maks'].includes(cfg.boost)) cfg.boost = 'off'; if (!['bawaan', 'pagi', 'siang', 'sore', 'malam', 'acak'].includes(cfg.tod)) cfg.tod = 'bawaan'; if (!['cerah', 'panas', 'hujan', 'badai', 'dinamis', 'acak'].includes(cfg.weather)) cfg.weather = 'cerah';
let dynS = 1, wkSess = null, wkRace = false, wk = null; // v30
let envNow = resolveEnv(cfg.tod, cfg.weather, null), themeId = 'apex'; // v10: waktu & cuaca yang sedang aktif (hasil 'acak' sudah dipilih)
const save = () => { try { localStorage.setItem('apex-cfg', JSON.stringify(cfg)); } catch (e) { } };
// v8 FPS Boost (menu utama): 'off' | 'boost' (optimasi tak terlihat) | 'maks' (+ sedikit kompromi visual). Resolusi TIDAK diturunkan.
const LITE = () => cfg.gfx === 'hemat', BOOST = () => LITE() || cfg.gfx === 'rendah' || cfg.gfx === 'sedang' || cfg.boost === 'boost' || cfg.boost === 'maks', MAKS = () => LITE() || cfg.boost === 'maks', wantMS = () => (GF[cfg.gfx].aaa && !BOOST()) ? Math.min(4, R.capabilities.maxSamples || 4) : 4; let fN = 0, shF = 0;
const GF = { hemat: { pr: .65, trees: 0, det: 0, shadow: 0, res: 1, post: false, lite: true }, rendah: { pr: .75, trees: 0, det: 0, shadow: 0, res: 1, post: false }, sedang: { pr: 1, trees: .5, det: 2, shadow: 1024, res: 1, post: false }, tinggi: { pr: 1.5, trees: 1, det: 4, shadow: 2048, res: 2, post: false }, ultra: { pr: 2, trees: 1, det: 6, shadow: 4096, res: 2, post: true },
  autentik: { pr: 4, trees: 1, det: 99, shadow: 3072, res: 3, post: true, aaa: true } }; // v7: pr 4 = resolusi asli layar (dibatasi devicePixelRatio), tekstur sirkuit 3x, MSAA maks, clearcoat, grading sinema

// ---------- renderer / scene ----------
const ALLL = { ...LAYOUTS, ...REAL_LAYOUTS };   // v118: sirkuit realistis (GLB asli) dipisah dari LAYOUTS biasa
const TRACKS = Object.fromEntries(Object.keys(ALLL).map(k => [k, new Track(ALLL[k])]));
document.querySelector('#s-main .brand .sub').textContent = `Simulator balap F1, Le Mans, dan DTM/GT3 dengan ${CARS.length} mobil dan ${Object.keys(TRACKS).length} sirkuit.`;
if (!TRACKS[cfg.track]) cfg.track = 'apex';
let T = TRACKS[cfg.track], theme = THEMES.apex;
const R = (() => { try { return new THREE.WebGLRenderer({ canvas: $('view'), antialias: cfg.gfx !== 'hemat' && cfg.gfx !== 'rendah', powerPreference: 'high-performance' }); } catch (e) { console.warn('WebGL gagal, coba setelan paling aman', e); return new THREE.WebGLRenderer({ canvas: $('view'), antialias: false }); } })(); // v149: cadangan bila konteks WebGL gagal dibuat
// v40: GPU kehabisan memori / konteks WebGL hilang (layar putih setelah ditinggal atau ganti mobil): izinkan pemulihan otomatis, dan muat ulang halaman bila tidak pulih.
{ let lostT = 0; const cv = $('view'); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); try { localStorage.setItem('apex-ctxlost', cfg.gfx); } catch (x) { } clearTimeout(lostT); lostT = setTimeout(() => { try { location.reload(); } catch (x) { } }, 4000); }, false); cv.addEventListener('webglcontextrestored', () => { clearTimeout(lostT); try { localStorage.removeItem('apex-ctxlost'); } catch (x) { } }, false); }
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.type = THREE.PCFSoftShadowMap;
const ANISO = () => LITE() ? 1 : (cfg.gfx === 'rendah' || cfg.gfx === 'sedang') ? 4 : cfg.gfx === 'tinggi' ? Math.min(8, R.capabilities.getMaxAnisotropy()) : Math.min(16, R.capabilities.getMaxAnisotropy()); // v128: tinggi+ tetap maksimum
const scene = new THREE.Scene();
// langit prosedural (gradasi + cakram matahari + halo), dipakai juga untuk membuat peta lingkungan (pantulan cat mobil)
const SKY_VS = 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SKY_FS = `uniform vec3 uZen, uMid, uHor, uGnd, uSunDir, uSunCol; uniform float uPow, uStars; varying vec3 vDir;
void main(){ vec3 d = normalize(vDir); float h = d.y; vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.28, h)); c = mix(c, uZen, smoothstep(0.22, 0.95, h)); c = mix(c, uGnd, smoothstep(0.0, -0.12, h));
  float sd = max(dot(d, normalize(uSunDir)), 0.0); c += uSunCol * (pow(sd, 3000.0) * uPow * 8.0 + pow(sd, 10.0) * 0.28 + pow(sd, 90.0) * 0.45);
  if (uStars > 0.0 && h > 0.03) { vec3 q = floor(d * 520.0); float r = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); float tw = step(0.9972, r) * (0.55 + 0.45 * fract(r * 91.7)); c += vec3(0.85, 0.9, 1.0) * tw * uStars * smoothstep(0.03, 0.3, h); }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const mkSkyMat = () => new THREE.ShaderMaterial({ uniforms: { uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGnd: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uPow: { value: 1 }, uStars: { value: 0 } }, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false });
const setSky = (m, th, pow) => { const u = m.uniforms; u.uZen.value.set(th.sky.zen); u.uMid.value.set(th.sky.mid); u.uHor.value.set(th.sky.hor); u.uGnd.value.set(th.sky.gnd); u.uSunDir.value.set(...th.sun.pos).normalize(); u.uSunCol.value.set(th.sun.color); u.uPow.value = pow; u.uStars.value = th.stars || 0; };
const skyMat = mkSkyMat(), sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 32, 16), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
const pmrem = new THREE.PMREMGenerator(R); let envRT = null, envOK = false;
function buildEnv(th) { try { const es = new THREE.Scene(), em = mkSkyMat(); setSky(em, th, 40); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), em)); const rt = pmrem.fromScene(es, 0, 0.1, 200); if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture; envOK = true; em.dispose(); }
  catch (e) { console.warn('env sky gagal, pakai RoomEnvironment', e); envOK = false; scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; } }
const hemi = new THREE.HemisphereLight(0xd6e6ff, 0x55633f, 0.8), sun = new THREE.DirectionalLight(0xfff0d8, 2.6); const fill = new THREE.DirectionalLight(0xbfd4ff, 0.55); fill.visible = false; scene.add(hemi, sun, sun.target, fill);
{ const sc = sun.shadow.camera; sc.left = sc.bottom = -70; sc.right = sc.top = 70; sc.near = 10; sc.far = 950; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2; }
function applyTheme(id) { themeId = id; theme = themeFor(THEMES[id] || THEMES.apex, envNow.tod, envNow.weather); const th = theme; scene.fog = new THREE.Fog(th.fog.color, th.fog.near, th.fog.far); scene.background = null; setSky(skyMat, th, 6); buildEnv(th);
  hemi.color.set(th.hemi.sky); hemi.groundColor.set(th.hemi.ground); hemi.intensity = th.hemi.intensity * (envOK ? 0.55 : 1); sun.color.set(th.sun.color); sun.intensity = th.sun.intensity; R.toneMappingExposure = th.exposure; applyWeatherFX(); }
// ---------- v10: cuaca & waktu (visual) ----------
const rain = new RainFX(scene), head = new THREE.SpotLight(0xfff0dc, 90, 140, 0.55, 0.7, 1.2), headT = new THREE.Object3D(); head.target = headT; head.visible = false; head.castShadow = false; scene.add(head, headT);
let wxPhys = physicsFor(envNow.weather), flash = 0, flashT = 8 + Math.random() * 8;
const nightNow = () => envNow.tod === 'malam' || (envNow.tod === 'bawaan' && (theme.stars || 0) > .5), darkNow = () => theme.sun.intensity < 0.6 || nightNow();
function applyWeatherFX() { wxPhys = physicsFor(envNow.weather); rain.set(wxPhys.rain); if (arena && arena.setWet) arena.setWet(wxPhys.wet); head.visible = darkNow(); }
function applyEnv() { applyTheme(themeId); applyGfx(); }
function envFrame(dt) { rain.update(dt, cam, nightNow());
  if (envNow.weather === 'badai') { flashT -= dt; if (flashT < 0) { flash = 1; flashT = 6 + Math.random() * 12; } } flash = Math.max(0, flash - dt * 3.2);
  if (flash > 0 || envNow._f) { R.toneMappingExposure = theme.exposure * (1 + 1.3 * flash * (0.6 + 0.4 * Math.sin(flash * 40))); envNow._f = flash > 0; }
  if (head.visible && playerVis && playerVis.root) { playerVis.root.updateWorldMatrix(true, false); const p = playerVis.root.localToWorld(new THREE.Vector3(0, 0.55, 1.9)), t = playerVis.root.localToWorld(new THREE.Vector3(0, -0.1, 32)); head.position.copy(p); headT.position.copy(t); } }
const sdir = new THREE.Vector3(), stg = new THREE.Vector3(), srt = new THREE.Vector3(), sup = new THREE.Vector3();
function updateSun(c) { sdir.set(...theme.sun.pos).normalize(); stg.set(c.x, c.gy || 0, c.z);
  if (sun.castShadow) { const ext = 70, texel = 2 * ext / sun.shadow.mapSize.x; srt.crossVectors(THREE.Object3D.DEFAULT_UP, sdir).normalize(); sup.crossVectors(sdir, srt); const px = stg.dot(srt), py = stg.dot(sup); stg.addScaledVector(srt, Math.round(px / texel) * texel - px).addScaledVector(sup, Math.round(py / texel) * texel - py); }
  sun.target.position.copy(stg); sun.position.copy(stg).addScaledVector(sdir, 450); sun.target.updateMatrixWorld(); fill.position.set(-sdir.x * 200, 60, -sdir.z * 200).add(stg); fill.target = sun.target; }
const cam = new THREE.PerspectiveCamera(75, 1, 0.03, 6000), mcam = new THREE.PerspectiveCamera(60, 3, 0.1, 5000);
const lodCtl = makeController(cam), lodMaps = new Map(); /* LOD + culling mobil lawan (carlod.js) */
const prepLod = async id => { if (lodMaps.has(id)) return; try { lodMaps.set(id, buildMap(ready.get(id), await loadLod(id))); } catch (e) { lodMaps.set(id, new Map()); } };
// ---------- pasca-proses (bloom + vignette) hanya pada gfx Ultra; dimuat belakangan dan aman bila gagal ----------
let composer = null, postWanted = false, postLoading = false;
let postU = null, bloomP = null, postMS = 0, lensDrops = null, a3d = null, lensU = null, lensU2 = null, lensComp = null, lensLoading = false, lensFail = false, lensOn = false; // v23: lensDrops = jalur ringan tanpa composer, a3d = audio 3D lawan
async function setupPost() { if (composer || postLoading) return; postLoading = true;
  try { const [a, b, c, d, e] = await Promise.all(['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass', 'ShaderPass'].map(n => import(`three/addons/postprocessing/${n}.js`)));
    postMS = wantMS();
    const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: postMS }), cp = new a.EffectComposer(R, rt);
    cp.addPass(new b.RenderPass(scene, cam)); bloomP = new c.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.55, 0.92); cp.addPass(bloomP); cp.addPass(new d.OutputPass());
    postU = { tDiffuse: { value: null }, uAmt: { value: 0.3 }, uSat: { value: 1 }, uCon: { value: 1 }, uCA: { value: 0 }, uGrain: { value: 0 }, uTime: { value: 0 }, uWarm: { value: 0 } };
    // vignette + grading sinema (kontras S-curve, saturasi, nada hangat di highlight/dingin di bayangan), aberasi kromatik tepi layar, grain film halus
    const lensPass = new e.ShaderPass({ uniforms: { ...postU, ...lensUniforms() }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: postFragment }); cp.addPass(lensPass); lensU = lensPass.uniforms; lensU.uAsp.value = innerWidth / innerHeight; // v23: shader pasca-proses ada di src/lensfx.js (grading lama + rintik air + motion blur). ShaderPass menyalin uniform, jadi nilai lensa ditulis lewat lensU (uniform milik pass); postU lama tidak disentuh
    composer = cp; cp.setPixelRatio(R.getPixelRatio()); cp.setSize(innerWidth, innerHeight); } catch (err) { postWanted = false; showErr('pasca-proses dimatikan: ' + (err.message || err)); } finally { postLoading = false; } }
function tunePost() { if (!postU) return; const aaa = !!GF[cfg.gfx].aaa; postU.uSat.value = aaa ? 1.12 : 1; postU.uCon.value = aaa ? 1.08 : 1; postU.uCA.value = aaa ? 0.012 : 0; postU.uGrain.value = aaa ? 0.035 : 0; postU.uWarm.value = aaa ? 1 : 0; postU.uAmt.value = aaa ? 0.38 : 0.3; if (bloomP) { bloomP.strength = aaa ? 0.34 : 0.22; bloomP.radius = aaa ? 0.7 : 0.55; bloomP.threshold = aaa ? 0.86 : 0.92; }
    const k = cfg.postFx < 1 ? 0.55 : 1; for (const u of ['uAmt', 'uCA', 'uGrain', 'uWarm']) postU[u].value *= k; postU.uSat.value = 1 + (postU.uSat.value - 1) * k; postU.uCon.value = 1 + (postU.uCon.value - 1) * k;
    if (bloomP) { bloomP.strength *= k; if (!bloomP.full) { bloomP.full = bloomP.setSize.bind(bloomP); bloomP.setSize = (w, h) => { const r = cfg.postFx < 1 ? 0.55 : 1; bloomP.full(Math.round(w * r), Math.round(h * r)); }; } composer.setSize(innerWidth, innerHeight); } }
const resize = () => { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); if (lensU) lensU.uAsp.value = innerWidth / innerHeight; if (lensU2) lensU2.uAsp.value = innerWidth / innerHeight; if (lensComp) { lensComp.setPixelRatio(R.getPixelRatio()); lensComp.setSize(innerWidth, innerHeight); } if (lensDrops) lensDrops.resize(); if (composer) { composer.setPixelRatio(R.getPixelRatio()); composer.setSize(innerWidth, innerHeight); } }; addEventListener('resize', resize); try { lensDrops = new LensDrops($('view')); } catch (e) { console.warn('lens:', e); }
let arena = null, treeMax = [], arenaRes = 0, pr = 1;
const noArena = { setLights() { }, setWet() { }, update() { }, trees: null, setShadows() { }, dispose() { }, center: [0, 0] };
function setPR(p) { pr = p; let v = Math.min(devicePixelRatio, pr); if (cfg.gfx === 'autentik') v = Math.min(v, Math.sqrt(2.2e6 / Math.max(1, innerWidth * innerHeight))); /* v151: batas 2,2 juta piksel di Autentik (buffer MSAA half-float + bloom = ratusan MB memori GPU) */ if (R.getPixelRatio() === v) return; R.setPixelRatio(v); resize(); }
function applyShadows() { const g = GF[cfg.gfx], on = g.shadow > 0, was = R.shadowMap.enabled; R.shadowMap.enabled = on; sun.castShadow = on;
  if (on && sun.shadow.mapSize.x !== g.shadow) { sun.shadow.mapSize.set(g.shadow, g.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  if (was !== on) scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); });
  sun.shadow.autoUpdate = !BOOST(); sun.shadow.needsUpdate = true; arena.setShadows(on, (cfg.gfx === 'tinggi' || cfg.gfx === 'ultra' || cfg.gfx === 'autentik') && !MAKS()); sun.shadow.radius = GF[cfg.gfx].aaa ? 3.2 : 2; }
// v6: siapkan SEMUA sebelum lampu start: pasca-proses, kompilasi shader, unggah tekstur ke GPU, render awal (peta bayangan) -> tidak ada hitch / layar hitam di tengah balapan
// v128 PERBAIKAN FREEZE 0-FPS: warm-up kini BERTAHAP (tiap tahap memberi napas ke browser -> bar loading tetap jalan) dan mencakup SEMUA hal yang dulu baru
// dikompilasi / diunggah ke GPU TIBA-TIBA di tengah balapan: (a) composer efek lensa (dulu dibuat telat saat mobil >140 km/j atau hujan), (b) geometri LOD lawan level 0/1/2,
// (c) kru pit (tersembunyi -> tidak ikut compile), (d) sprite asap ban, (e) varian shader render-target. Kualitas grafis TIDAK diubah.
const _nf = () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; try { requestAnimationFrame(f); } catch (e) { } setTimeout(f, 60); });
async function warmUp() { let crewH = [], crewV = [], crewG = null, crewGV = false, sm0 = null, smV = false, gh = null, ghV = false;
  try { applyGfx(); if (postWanted && !composer) await setupPost();
    const P = f => loadUI(true, 'Menyiapkan grafik penuh…', f);
    if (!postWanted && !lensComp && !lensFail) { P(.05); await setupLens(); }           // composer lensa dibuat SEKARANG (bukan saat ngebut)
    try { if (crew && crew.loading) { P(.1); await Promise.race([crew.loading.catch(() => { }), new Promise(r => setTimeout(r, 6000))]); } } catch (e) { }
    P(.15); await _nf();
    // objek tersembunyi dibuat terlihat sementara supaya ikut compile + unggah
    try { crewH = [...(crew.m || []), ...(crew.x || [])].map(e => e && e.holder).filter(Boolean); crewV = crewH.map(h => h.visible); crewH.forEach(h => { h.visible = true; }); crewG = crew.grp; crewGV = crewG.visible; crewG.visible = true; } catch (e) { crewH = []; }
    try { sm0 = smoke[0]; smV = sm0.visible; sm0.visible = true; } catch (e) { sm0 = null; }
    try { gh = ghost.root; if (gh) { ghV = gh.visible; gh.visible = true; } } catch (e) { gh = null; }
    // 1) tekstur: diunggah bertahap (maks ±12 ms per giliran) -> tidak freeze panjang
    const tex = new Set(); scene.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(mt => { if (!mt) return; for (const k in mt) { const v = mt[k]; if (v && v.isTexture) tex.add(v); } }); });
    { const arr = [...tex]; let t0 = performance.now(), n = 0; for (const v of arr) { try { R.initTexture(v); } catch (e) { } n++; if (performance.now() - t0 > 12) { P(.15 + .35 * n / arr.length); await _nf(); t0 = performance.now(); } } }
    // 2) shader: kompilasi paralel (KHR_parallel_shader_compile) bila ada
    P(.5); const rv = rain.obj.visible; rain.obj.visible = true;
    try { if (R.compileAsync) await R.compileAsync(scene, cam); else R.compile(scene, cam); } catch (e) { try { R.compile(scene, cam); } catch (e2) { } }
    rain.obj.visible = rv; P(.65); await _nf();
    // 3) geometri LOD lawan (level 0/1/2) diunggah sekarang, bukan saat pertama kali ganti level di tengah balapan
    const rvs = race ? race.entries.filter(e => !e.isPlayer && e.vis && e.vis.cur && e.vis.cur._lodParts && e.vis.cur._lodParts.length).map(e => e.vis.cur) : [];
    if (rvs.length) { const fc = []; for (const v of rvs) for (const p of v._lodParts) { fc.push([p.mesh, p.mesh.frustumCulled]); p.mesh.frustumCulled = false; }
      try { for (const lvl of [0, 1, 2]) { for (const v of rvs) setLevel(v._lodParts, lvl); R.render(scene, cam); P(.7 + .06 * lvl); await _nf(); } } finally { for (const v of rvs) setLevel(v._lodParts, v._lodLvl || 0); for (const [mm, c] of fc) mm.frustumCulled = c; } }
    // 4) render awal: peta bayangan + varian shader layar & render-target
    for (let i = 0; i < 2; i++) { if (postWanted && composer) composer.render(0); else R.render(scene, cam); P(.88 + .04 * i); await _nf(); }
    if (!postWanted && lensComp) { try { lensComp.render(0); } catch (e) { } P(.96); await _nf(); }
  } catch (e) { showErr('warm-up: ' + (e.message || e)); }
  finally { try { crewH.forEach((h, i) => { h.visible = crewV[i]; }); if (crewG) crewG.visible = crewGV; } catch (e) { } try { if (sm0) sm0.visible = smV; } catch (e) { } try { if (gh) gh.visible = ghV; } catch (e) { }
    fps = 60; qLow = qHi = 0; qAcc = 0; }   // jangan hitung stutter loading sebagai FPS rendah (cegah kualitas turun otomatis palsu di awal)
}
// culling frustum untuk mobil lawan (tak terlihat bila di belakang kamera/di luar bayangan) -> hemat vertex ratusan ribu segitiga
function applyCulling() { if (!race) return; for (const e of race.entries) { if (!e.isPlayer && e.vis) e.vis.cur.root.traverse(o => { if (o.isMesh) o.frustumCulled = BOOST(); }); } }
const TREE_DENSE = { tinggi: 1.85, ultra: 2.0, autentik: 2.2 }, TREE_TEX = { sedang: .4, ultra: 1, autentik: 1 }; // v148: kepadatan pohon Tinggi +85% / Ultra +100% / Autentik +120%; tekstur pohon Sedang .4, Tinggi .5 (default), Ultra+ penuh
const TREE_LOD = { sedang: { dist: 700, thin0: 140, thin1: 450, minKeep: .4, shadowR: 130 }, tinggi: { dist: 1100, thin0: 240, thin1: 700, minKeep: .5, shadowR: 140 } }; // v148: jarak/penipisan pohon jauh (hanya Sedang/Tinggi); Ultra+ hanya frustum culling // v147: pohon +100% / +110% / +120% (hanya sirkuit biasa); tekstur pohon penuh hanya Ultra+ (lainnya 0,5)
const arenaKey = () => GF[cfg.gfx].res * 10 + ((T && T.real) ? 0 : ({ tinggi: 1, ultra: 2, autentik: 3 }[cfg.gfx] || 0));
function applyGfx() { const g = GF[cfg.gfx]; if (arena && arenaRes !== arenaKey()) { loadTrack(cfg.track, true); return; }
  if (composer && postMS !== wantMS()) { try { composer.dispose(); } catch (e) { } composer = null; postU = null; bloomP = null; }
  setCoat(!!g.aaa); fill.visible = !!g.aaa; if (scene.fog && theme) { const k = g.aaa ? 1.5 : g.lite ? .6 : 1; scene.fog.near = theme.fog.near * k; scene.fog.far = theme.fog.far * k; }
  setPR(Math.max(LITE() ? .5 : 0, (MAKS() ? Math.min(g.pr, 2) : g.pr) * dynS)); cam.far = LITE() ? 2200 : 6000; cam.updateProjectionMatrix(); applyCulling(); if (arena.treeLOD) arena.treeLOD({ frac: g.trees, dist: 0, thin0: 0, thin1: 0, minKeep: 1, shadowR: 170, ...(TREE_LOD[cfg.gfx] || {}) }); else (arena.trees || []).forEach((t, i) => t.count = Math.floor(treeMax[i] * g.trees)); applyShadows(); carQuality.paint = g.res >= 2; postWanted = g.post && !MAKS() && cfg.postFx; if (postWanted) setupPost().then(tunePost); tunePost(); $('mirror').classList.toggle('hide', !(cfg.mirror && !MAKS() && mode !== 'menu')); }
function loadTrack(id, force) { const want = GF[cfg.gfx].res; if (!force && arena && T === TRACKS[id] && arenaRes === arenaKey()) return;
  T = TRACKS[id] || TRACKS.apex; if (arena && arena !== noArena) arena.dispose(); arenaRes = arenaKey(); if (!T.real) freeReal();   // v118c: keluar dari sirkuit realistis = buang GLB-nya dari memori
  try { arena = T.real ? buildRealArena(scene, T, { res: want, aniso: ANISO(), cam }, T.layout.theme) : buildArena(scene, T, { trees: want >= 3 ? 2800 : 1400, dense: TREE_DENSE[cfg.gfx] || 0, treeTex: TREE_TEX[cfg.gfx] || 0.5, res: want, aniso: ANISO() }, T.layout.theme); } catch (e) { showErr('arena: ' + e.message); arena = noArena; }
  treeMax = (arena.trees || []).map(t => t.count); applyTheme(T.layout.theme); buildMinimap(); { const i = T.N - 4; pvCar.reset(T.x[i], T.z[i], T.psi[i]); pvCar.cmp = [0, 0, 0, 0]; if (pvVis) pvVis.update(pvCar, 0); chase.set(pvCar.x, 3, pvCar.z); } applyGfx(); }

// ---------- screens ----------
let mode = 'menu', cur = 'main', prev = 'main', race = null, pvVis = null, pvId = null, camMode = 4;
Object.defineProperty(window, '__apexMode', { get: () => mode }); // v116: dibaca gamepad.js
const scr = id => { if (id !== 'garage') $('gCondP').classList.add('hide'); cur = id; document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', e.id === 's-' + id)); $('s-garage').classList.toggle('clear', true); };
const loadUI = (on, t, f) => { $('load').classList.toggle('on', on); if (t) $('loadT').textContent = t; if (f != null) $('loadB').style.width = (f * 100) + '%'; };
const capw = v => v ? v[0].toUpperCase() + v.slice(1) : '';
function condLabel() { const t = $('gCondT'); if (t) t.textContent = capw(cfg.tod) + ' / ' + capw(cfg.weather); }
// v140: KELAS. cfg.cls = f1 | lm | dtm. Ganti kelas -> mobil pemain pindah ke mobil kelas itu, lawan = kelas yang sama, garasi memakai tile kelas itu.
function applyClass(announce) { const k = cfg.cls = ['f1', 'lm', 'dtm'].includes(cfg.cls) ? cfg.cls : 'f1', cur = CARS.find(x => x.id === cfg.car); cfg.carBy = cfg.carBy || {};
  if (cur && clsOf(cur) !== k && cfg.carBy[clsOf(cur)] == null) cfg.carBy[clsOf(cur)] = cur.id; if (cur && clsOf(cur) === k) cfg.carBy[k] = cur.id;
  if (!cur || clsOf(cur) !== k) { const pick = CARS.find(x => x.id === cfg.carBy[k] && clsOf(x) === k) || firstCarOf(CARS, k); if (pick) cfg.car = pick.id; }
  cfg.field = k === 'f1' ? (cfg.field === 'lm' || cfg.field === 'dtm' ? 'mix' : cfg.field) : k;
  const fr = $('fieldRow'); if (fr) fr.style.display = k === 'f1' ? '' : 'none'; const q = $('mQuick'); if (q) q.querySelector('small').textContent = 'Satu balapan · ' + ({ f1: 'F1', lm: 'Le Mans', dtm: 'DTM / GT3' })[k];
  save(); syncChips(); if (announce) { const c = CARS.find(x => x.id === cfg.car); try { toast('Kelas ' + ({ f1: 'F1', lm: 'Le Mans', dtm: 'DTM / GT3' })[k] + (c ? ' · ' + c.name : ''), 2); } catch (e) { } } }
function syncChips() { condLabel(); $('s-garage').classList.toggle('v25', cfg.view === '25'); document.querySelectorAll('.chips[data-key]').forEach(c => { const k = c.dataset.key; c.querySelectorAll('.chip').forEach(ch => { let v = ch.dataset.v; if (c.dataset.num) v = +v; if (c.dataset.bool) v = v === '1'; ch.classList.toggle('on', cfg[k] === v); }); }); }
document.querySelectorAll('.chips[data-key]').forEach(c => c.addEventListener('click', e => { const ch = e.target.closest('.chip'); if (!ch) return; let v = ch.dataset.v; if (c.dataset.num) v = +v; if (c.dataset.bool) v = v === '1'; cfg[c.dataset.key] = v; save(); syncChips(); if (c.dataset.key === 'gfx' || c.dataset.key === 'mirror' || c.dataset.key === 'boost' || c.dataset.key === 'postFx') applyGfx(); if (c.dataset.key === 'view') $('s-garage').classList.toggle('v25', v === '25'); if (c.dataset.key === 'tod' || c.dataset.key === 'weather') { envNow = resolveEnv(cfg.tod, cfg.weather, null); applyEnv(); } if (c.dataset.key === 'control') gyroInit(); if (c.dataset.key === 'cls') applyClass(true); }));
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { const g = b.dataset.go; sfx.ui('tap'); if (g === 'career' || g === 'champ') { career.open(g); return; } if (g === 'back') { scr(prev); return; } if (g === 'special') { enterGarage('special'); return; } if (g === 'driver') { enterDriver(); return; } if (g === 'tracks-race' || g === 'tracks-tt') { openTracks(g === 'tracks-tt'); return; } if (g === 'setup' || g === 'settings') prev = cur; if (g === 'race') { syncChips(); scr('race'); } else if (g === 'tt') startRace(true); else if (g === 'garage') enterGarage(); else if (g === 'main') { leaveGarage(); scr('main'); } else { syncChips(); scr(g); } }));
$('fovR').value = cfg.fov; $('fovV').textContent = cfg.fov + '°'; $('fovR').addEventListener('input', e => { cfg.fov = +e.target.value; $('fovV').textContent = cfg.fov + '°'; save(); });
document.addEventListener('touchmove', e => { if (!e.target.closest('.scroll,.hs,.ts,.gmodels,.packs,.cnav,.lvtabs,input')) e.preventDefault(); }, { passive: false });

// ---------- pilih sirkuit (gambar lintasan) ----------
let trackTT = false;
function trackInfo(Tk) { let corners = 0, inC = false; const pk = []; let best = 0; for (let i = 0; i < Tk.N; i++) { const a = Math.abs(Tk.k[i]) > 0.0045; if (a) { if (!inC) { corners++; best = 0; pk.push(i); } if (Math.abs(Tk.k[i]) > best) { best = Math.abs(Tk.k[i]); pk[pk.length - 1] = i; } } inC = a; }
  let area = 0; for (let i = 0; i < Tk.N; i++) { const j = (i + 1) % Tk.N; area += Tk.x[i] * Tk.z[j] - Tk.x[j] * Tk.z[i]; } return { corners, peaks: pk, ccw: area > 0 }; }
function drawTrackMap(cv, Tk, o = {}) { const g = cv.getContext('2d'), W = cv.width, H = cv.height, N = Tk.N, inf = trackInfo(Tk); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < N; i++) { x0 = Math.min(x0, Tk.x[i]); x1 = Math.max(x1, Tk.x[i]); z0 = Math.min(z0, Tk.z[i]); z1 = Math.max(z1, Tk.z[i]); }
  if (o.mini) { /* v21: gaya minimalis - hanya garis lintasan + penanda start, latar transparan */ const mg = o.m ?? 12, sc = Math.min((W - 2 * mg) / (x1 - x0), (H - 2 * mg) / (z1 - z0)), ox = (W - (x1 - x0) * sc) / 2, oz = (H - (z1 - z0) * sc) / 2, P = i => [ox + (Tk.x[i % N] - x0) * sc, H - oz - (Tk.z[i % N] - z0) * sc];
    g.clearRect(0, 0, W, H); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = o.color || '#fff'; g.lineWidth = o.lw || 5; g.beginPath(); for (let i = 0; i <= N; i++) { const [x, y] = P(i); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    const [sx, sy] = P(0), [ax, ay] = P(14), a = Math.atan2(ay - sy, ax - sx), r = (o.lw || 5) * 1.9; g.save(); g.translate(sx, sy); g.rotate(a); g.strokeStyle = o.mark || '#fff'; g.lineWidth = Math.max(2, (o.lw || 5) * .5); g.beginPath(); g.moveTo(0, -r); g.lineTo(0, r); g.stroke(); if (o.arrow) { g.fillStyle = o.mark || '#fff'; g.beginPath(); g.moveTo(r * 2.6, 0); g.lineTo(r * 1.2, -r * .8); g.lineTo(r * 1.2, r * .8); g.fill(); } g.restore(); return; }
  const m = 34, sc = Math.min((W - 2 * m) / (x1 - x0), (H - 2 * m) / (z1 - z0)), ox = (W - (x1 - x0) * sc) / 2, oz = (H - (z1 - z0) * sc) / 2, P = i => [ox + (Tk.x[i % N] - x0) * sc, H - oz - (Tk.z[i % N] - z0) * sc];
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#16212b'); gr.addColorStop(1, '#0c1116'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.04)'; g.lineWidth = 1; for (let x = 0; x < W; x += 30) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.lineJoin = 'round'; g.lineCap = 'round'; const path = (a, b) => { g.beginPath(); for (let i = a; i <= b; i++) { const [x, y] = P(i); i === a ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); };
  g.strokeStyle = '#05080b'; g.lineWidth = 15; path(0, N); g.strokeStyle = '#cfd6dc'; g.lineWidth = 10; path(0, N);
  [['#ff5046', 0, N / 3], ['#3c8cff', N / 3, 2 * N / 3], ['#ffc828', 2 * N / 3, N]].forEach(([c, a, b]) => { g.strokeStyle = c; g.lineWidth = 4; path(Math.floor(a), Math.floor(b)); });
  g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; inf.peaks.forEach((pi, n) => { const [x, y] = P(pi), sg = Tk.k[pi] > 0 ? 1 : -1, nx = Math.cos(Tk.psi[pi]) * sg, nz = -Math.sin(Tk.psi[pi]) * sg, lx = x + nx * 17, ly = y - nz * 17; g.fillStyle = 'rgba(0,0,0,.65)'; g.beginPath(); g.arc(lx, ly, 10, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(String(n + 1), lx, ly + 1); });
  const [sx, sy] = P(0), [ax, ay] = P(14); g.save(); g.translate(sx, sy); g.rotate(Math.atan2(ay - sy, ax - sx)); g.fillStyle = '#fff'; g.fillRect(-2, -10, 4, 20); g.fillStyle = '#4cd964'; g.beginPath(); g.moveTo(26, 0); g.lineTo(12, -8); g.lineTo(12, 8); g.fill(); g.restore(); }
function renderTracks() { const fmt2 = t => t == null ? '–' : `${(t / 60) | 0}:${(t % 60).toFixed(3).padStart(6, '0')}`, ids = Object.keys(LAYOUTS), rids = REAL_IDS, sn = L => { const m = /^Terinspirasi ([^,]+)/.exec(L.country || ''); return m ? m[1] : L.name.split(' ')[0]; }, acc = getComputedStyle(document.body).getPropertyValue('--acc').trim() || '#ff3b30';
  const tile = (id, nm) => `<div class="tt ${cfg.track === id ? 'on' : ''}" data-id="${id}" title="${ALLL[id].name}"><canvas width="156" height="104" data-id="${id}"></canvas><small>${nm}</small></div>`;
  $('tList').innerHTML = ids.map(id => tile(id, sn(ALLL[id]))).join('') + `<div class="tsep">SIRKUIT<br>REALISTIS ▸</div>` + rids.map(id => tile(id, ALLL[id].name.split(' ')[0].replace(/-.*/, ''))).join('');   // v118
  $('tList').querySelectorAll('canvas').forEach(cv => drawTrackMap(cv, TRACKS[cv.dataset.id], { mini: true, lw: 6, m: 12, color: cv.parentNode.classList.contains('on') ? acc : '#cfd6dc', mark: '#fff' }));
  const L = ALLL[cfg.track], Tk = TRACKS[cfg.track], inf = trackInfo(Tk); drawTrackMap($('tPrev'), Tk, { mini: true, lw: 8, m: 22, color: '#f1f4f6', mark: acc, arrow: true });
  $('tName').textContent = L.name; $('tSub').textContent = `${(L.country || '').replace('Terinspirasi ', '')} · ${(Tk.L / 1000).toFixed(2)} km · ${inf.corners} tikungan · ${L.dir || ''}` + (Tk.real ? ` · beda tinggi ${(Math.max(...Tk.y) - Math.min(...Tk.y)).toFixed(0)} m` : ''); $('tTag').textContent = (L.tag || '') + ' · Menuntut: ' + needsText(cfg.track); $('tRec').textContent = 'Rekor ' + fmt2((cfg.rec || {})[cfg.track]);
  const on = $('tList').querySelector('.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  $('raceTrack').textContent = 'Sirkuit: ' + L.name; }
let trackWK = false;
function openTracks(tt, wkf) { trackTT = tt; trackWK = !!wkf; $('tGo').textContent = wkf ? 'MULAI AKHIR PEKAN' : tt ? 'MULAI TIME TRIAL' : 'LANJUT · SETELAN BALAPAN'; renderTracks(); scr('track'); }
$('tList').addEventListener('click', async e => { const c = e.target.closest('.tt'); if (!c || c.dataset.id === cfg.track) return; cfg.track = c.dataset.id; save(); renderTracks(); loadUI(true, 'Menyiapkan sirkuit ' + ALLL[cfg.track].name + '…', .5); await new Promise(r => setTimeout(r, 40)); try { if (ALLL[cfg.track].real && !realCached(cfg.track)) { loadUI(true, 'Memuat peta sirkuit realistis (GLB)…', .05); await preloadReal(ALLL[cfg.track], p => loadUI(true, null, .05 + .9 * p), TRACKS[cfg.track], { aniso: ANISO() }); } loadTrack(cfg.track); } finally { loadUI(false); } });
$('tGo').addEventListener('click', () => { if (trackWK) wkStart(cfg.track); else if (trackTT) startRace(true); else { syncChips(); renderTracks(); scr('race'); } });

// ---------- garage ----------
// v11: animasi pembuka mobil pack Season 2014 (jatuh dari atas + memantul + cincin emas + putaran kamera), memakai suspensi/tilt yang sama dengan mobil lain
const rev = { t: 9, ring: null };
function startReveal() { rev.t = 0; if (!rev.ring) { rev.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc83c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); rev.ring.renderOrder = 3; rev.ring.visible = false; scene.add(rev.ring); } gv.vel = 7; gv.idle = 0; }
function stopReveal() { rev.t = 9; if (rev.ring) rev.ring.visible = false; }
function revealTick(dt) { if (rev.t >= 2.2 || !pvVis) { if (rev.ring && rev.ring.visible) rev.ring.visible = false; return; } rev.t += dt; const t = rev.t; let y = 0;
  if (t < 0.55) { const k = t / 0.55; y = 2.6 * (1 - k * k); } else if (t < 0.85) y = 0.16 * Math.sin((t - 0.55) / 0.3 * Math.PI);
  pvVis.tilt.position.y += y; pvVis.root.rotation.y += (t < 0.55 ? (1 - t / 0.55) * 1.2 : 0);
  const r = rev.ring; if (r) { const k = (t - 0.55) / 1.1; r.visible = k > 0 && k < 1; if (r.visible) { r.position.set(pvCar.x, 0.06, pvCar.z); r.scale.setScalar(1 + k * 6.5); r.material.opacity = 0.9 * (1 - k) * (1 - k); } } }
// v35: logika garasi tim ada di garage.js (ubin logo tim, model per tim, kamera putar/geser/zoom)
function enterGarage(pack) { garage.open(pack === 'special' ? 'classic' : (cfg.cls === 'lm' || cfg.cls === 'dtm') ? cfg.cls : 'all'); }
$('gCond').addEventListener('click', () => { sfx.ui('tap'); condLabel(); $('gCondP').classList.toggle('hide'); });
// geser untuk memutar model 3D (inersia), tarik naik/turun untuk mengubah sudut, cubit atau roda mouse untuk zoom; berputar sendiri lagi setelah diam
const gv = { yaw: 0, pitch: 0.17, dist: 6.2, vel: 0, idle: 0, t: 0, px: 0, py: 0, panMode: false }, gPtr = new Map(); let gPinch = 0, gMid = null;
// v34 LIVERY STUDIO: bengkel dekorasi mobil (cat, stiker, teks, coretan bebas) yang terhubung ke garasi
const lvs = createLiveryStudio({ $, gv, sfx, toast: (t, s) => (typeof toast === 'function' ? toast(t, s) : 0), getCam: () => cam, getPvVis: () => pvVis, getCarId: () => garage.curCarId(), getCarMeta: id => CARS.find(c => c.id === id), listCars: () => CARS, getPsi: () => pvCar.psi,
  quality: () => (cfg.gfx === 'hemat' || cfg.gfx === 'rendah' || cfg.gfx === 'sedang') ? 0.625 : 1, rebuildPreview: () => { const id = garage.curCarId(); if (ready.has(id)) setPreview(id); },
  enter: () => { stopReveal(); scr('livery'); gv.vel = 0; gv.idle = 0; }, leave: id => { cam.clearViewOffset(); if (ready.has(id)) setPreview(id); scr('garage'); gv.dist = 6.2; gv.pitch = 0.17; gv.yaw = orbit; }, setBoardMode: () => { } });
// v40: cache model garasi dibatasi (3) supaya GPU/RAM HP tidak penuh saat berganti-ganti mobil; model yang sedang dipakai tidak pernah dibuang
const trimGarage = keepId => { const keep = new Set([keepId, pvId, pcar()]); let n = ready.size; for (const id of [...ready.keys()]) { if (n <= 3) break; if (keep.has(id)) continue; unloadModel(id); n--; } };
const garage = createGarage({ $, cfg, save, CARS, applyClass, ready, loadModel, trim: trimGarage, setPreview, getPvVis: () => pvVis, stage, gv, sfx, scr, showErr, statLine, isSpecial, startReveal, stopReveal, getOrbit: () => orbit, getPsi: () => pvCar.psi, toast: (t, s) => toast(t, s), openLivery: () => lvs.open(), leaveGarage });
for (const g of [$('s-garage'), $('s-c'), $('s-driver'), $('s-livery')]) { const pd = () => { const [a, b] = [...gPtr.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  g.addEventListener('pointerdown', e => { if (g.id === 's-c' && !(stageKind === 'hub' && (e.target === g || e.target.classList.contains('cmid')))) return; if (e.target.closest('.btn,.hs,.gmodels,.gfrow,.gfil,.gstep,.ghints,.gtile,.ccard,.packs,.gcond,.chip,.lvpanel,.lvtop,.lvbar,.lvboard,.lvpal,.gteam,.gcam,.gempty,.gbot,.gtopbar,.ginfo,.sr-p,select,input')) return; gPtr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey }); gMid = null; try { g.setPointerCapture(e.pointerId); } catch (_) { } gv.vel = 0; gv.idle = 0; gv.t = performance.now(); if (gPtr.size === 2) gPinch = pd(); });
  g.addEventListener('pointermove', e => { const p = gPtr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; gv.idle = 0;
    const panK = gv.dist * 0.0016;
    if (gPtr.size >= 2) { const nd = pd(), [a, b] = [...gPtr.values()], m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; gv.dist = clamp(gv.dist * gPinch / nd, 2.6, 12.5); gPinch = nd; if (gMid && cur !== 'driver') { gv.px = clamp(gv.px - (m.x - gMid.x) * panK, -3.5, 3.5); gv.py = clamp(gv.py + (m.y - gMid.y) * panK, -1.2, 2.4); } gMid = m; }
    else if (cur !== 'driver' && (gv.panMode || p.b === 2 || p.sh || (e.buttons & 2))) { gv.px = clamp(gv.px - dx * panK, -3.5, 3.5); gv.py = clamp(gv.py + dy * panK, -1.2, 2.4); }
    else { const now = performance.now(), dtm = Math.max(0.008, (now - gv.t) / 1000); gv.t = now; gv.yaw -= dx * 0.008; gv.pitch = clamp(gv.pitch + dy * 0.004, -0.02, 1.3); gv.vel = clamp(gv.vel * 0.5 - dx * 0.008 / dtm * 0.5, -9, 9); } });
  const up = e => { gPtr.delete(e.pointerId); gv.idle = 0; gMid = null; };
  g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); g.addEventListener('lostpointercapture', up);
  g.addEventListener('wheel', e => { if (e.target.closest('.hs')) return; gv.dist = clamp(gv.dist * (1 + Math.sign(e.deltaY) * 0.08), 2.6, 12.5); e.preventDefault(); }, { passive: false }); g.addEventListener('contextmenu', e => e.preventDefault()); }
// ---------- v24: menu pemilihan driver (karakter + pose) ----------
const chars = createChars(scene, () => pvCar); let dSel = cfg.driver, dOn = false;
const drvLabel = () => { const e = $('drvCur'); if (e) e.textContent = CHAR_INFO[cfg.driver].name + ' · ' + DRIVER_IDS.length + ' karakter'; };
let dQ = '', dG = '';
const dShown = () => { const q = dQ.trim().toLowerCase(); return DRIVER_IDS.filter(id => { const c = CHAR_INFO[id]; return (!dG || c.sub === dG) && (!q || (c.name + ' ' + c.sub).toLowerCase().includes(q)); }); };
// daftar game untuk penyaring: hanya yang punya minimal 3 pembalap, sisanya masuk pencarian / "Semua game"
{ const n = {}; for (const id of DRIVER_IDS) n[CHAR_INFO[id].sub] = (n[CHAR_INFO[id].sub] || 0) + 1;
  $('dCat').innerHTML = '<option value="">Semua game</option>' + Object.keys(n).filter(k => n[k] >= 3).sort().map(k => `<option value="${k.replace(/"/g, '&quot;')}">${k} (${n[k]})</option>`).join(''); }
const initials = n => n.replace(/\(.*?\)/g, '').split(/[\s-]+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
function renderDrivers() { const L = dShown(); $('dList').innerHTML = L.map(id => `<div class="ccard${id === dSel ? ' on' : ''}${id === cfg.driver ? ' used' : ''}" data-id="${id}" style="--tc:${CHAR_INFO[id].c}"><i>${initials(CHAR_INFO[id].name)}</i><b>${CHAR_INFO[id].name}</b></div>`).join('') || '<p class="sr-none">Tidak ada yang cocok.</p>';
  $('dName').textContent = CHAR_INFO[dSel].name; $('dDesc').textContent = CHAR_INFO[dSel].sub; $('dCount').textContent = L.length + ' dari ' + DRIVER_IDS.length; $('dPick').textContent = dSel === cfg.driver ? '✓ Dipakai' : 'Pilih pembalap'; }
function showDriver(id) { dSel = id; renderDrivers(); const on = $('dList').querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' }); $('dPick').style.opacity = .4; chars.show(id, n => { $('dPoseT').textContent = n ? ' · ' + n : ''; }).then(ok => { if (dSel === id) $('dPick').style.opacity = 1; }); }
function enterDriver() { dOn = true; dSel = cfg.driver; gv.yaw = orbit; gv.vel = 0; gv.idle = 0; gv.dist = 4.6; gv.pitch = 0.1; stage('hub', { c1: CHAR_INFO[dSel].c, c2: '#ffffff' }); if (pvVis) pvVis.root.visible = false; scr('driver'); showDriver(dSel); }
function leaveDriver() { dOn = false; chars.hide(); stage(null); if (pvVis) pvVis.root.visible = true; gv.dist = 6.2; gv.pitch = 0.17; }
const dStep = d => { const L = dShown(); if (!L.length) return; const k = L.indexOf(dSel); showDriver(L[(k + d + L.length) % L.length]); };
$('dFind').addEventListener('input', e => { dQ = e.target.value; renderDrivers(); $('dList').scrollTop = 0; }); $('dCat').addEventListener('change', e => { dG = e.target.value; renderDrivers(); $('dList').scrollTop = 0; }); $('dFind').addEventListener('keydown', e => e.stopPropagation());
$('dBack').addEventListener('click', () => { sfx.ui('tap'); leaveDriver(); scr('main'); }); $('dPrev').addEventListener('click', () => { sfx.ui('tap'); dStep(-1); }); $('dNext').addEventListener('click', () => { sfx.ui('tap'); dStep(1); });
$('dPose').addEventListener('click', () => { sfx.ui('tap'); chars.next(); }); $('dList').addEventListener('click', e => { const c = e.target.closest('.ccard'); if (c && c.dataset.id !== dSel) { sfx.ui('tap'); showDriver(c.dataset.id); } });
$('dPick').addEventListener('click', () => { sfx.ui('tap'); cfg.driver = dSel; save(); drvLabel(); leaveDriver(); if (ready.has(cfg.car)) setPreview(cfg.car); scr('main'); toast('Pembalap: ' + CHAR_INFO[dSel].name, 1.8); preferDriver(dSel); }); drvLabel(); preferDriver(cfg.driver);
function leaveGarage() { stopReveal(); stage(null); if (pvVis) pvVis.root.visible = true; if (pvStale(cfg.car) && ready.has(cfg.car)) setPreview(cfg.car); }

const crew = new PitCrew(scene); // v32a: kru pit (7 karakter bertulang, animasi prosedural), dimuat saat balapan dimulai
// ---------- visuals ----------
const pvCar = new Car(); { const i = T.N - 4; pvCar.reset(T.x[i], T.z[i], T.psi[i]); pvCar.cmp = [0, 0, 0, 0]; }
let pvDrv = null; let pvLv = '';
const lvOpt = id => { const L = liveryForCar(id), c = CARS.find(x => x.id === id); return L ? { carId: id, hint: c && c.color, data: L, quality: (cfg.gfx === 'hemat' || cfg.gfx === 'rendah' || cfg.gfx === 'sedang') ? 0.625 : 1 } : null; };
const pvStale = id => pvId !== id || pvDrv !== cfg.driver || pvLv !== JSON.stringify((liveryForCar(id) || 0));
function setPreview(id) { if (pvVis) { scene.remove(pvVis.root); if (pvVis.livery) pvVis.livery.dispose(); } pvLv = JSON.stringify((liveryForCar(id) || 0)); pvVis = makeVisual(ready.get(id), { driver: cfg.driver, livery: lvOpt(id) }); attachWrapTo(pvVis, id); /* livery unggahan (kalau ada) */ pvId = id; pvDrv = cfg.driver; scene.add(pvVis.root); pvVis.update(pvCar, 0); }
let carOverride = null, session = null, lastOpts = [false, {}], finishing = false, settleSkip = false; const pcar = () => carOverride || cfg.car; let career = null;
const player = new Car(); let playerVis = null; const ids = () => [...ready.keys()];

// ---------- input ----------
(window.requestIdleCallback || setTimeout)(() => { for (const n of ['gas', 'brake', 'ers', 'cam', 'look']) for (const st of ['off', 'hov', 'act', 'on', 'dis', 'disp']) new Image().src = 'assets/ui/btn_' + n + '_' + st + '.png'; for (const n of ['left', 'right']) for (const st of ['off', 'on']) new Image().src = 'assets/ui/btn_' + n + '_' + st + '.png'; });   // v115: preload ikon tombol agar tidak berkedip saat pertama ditekan
let lookBack = false, astag = '', assistObj = null; let revLatch = false; const keys = new Set(), edge = { up: false, down: false }, inp = { thr: 0, brk: 0, up: false, down: false, drs: false, rev: false }; let steer = 0, gyro = { raw: 0, off: 0, f: 0, on: false }, holdT = 0, holdD = 0, sSm = 0, thS = 0, brS = 0, hapT = 0, lastHit = 0; // v28b: kontrol halus (ramp gas/rem, setir progresif, filter gyro, getar)
addEventListener('blur', () => { keys.clear(); lookBack = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) keys.clear(); });
addEventListener('keydown', e => { if (e.repeat) return; keys.add(e.code); audioStart(); const k = e.code;
  if (mode === 'race') { if (k === 'KeyQ') edge.down = true; if (k === 'KeyE') edge.up = true; if (k === 'KeyC') camMode = nextCam(camMode); if (k === 'KeyG') player.ersMode = (player.ersMode + 1) % 3; if (k === 'KeyT') player.tc = !player.tc; if (k === 'KeyB') player.abs = !player.abs; if (k === 'KeyM') player.manual = !player.manual; if (k === 'KeyR') restartSession(); if (k === 'KeyH' || k === 'KeyV') lookBack = true; if (k === 'KeyN') { cfg.asCorner = cfg.asCorner === false; save(); toast('Assist tikungan: ' + (cfg.asCorner ? 'NYALA' : 'MATI'), 1.4); } if (k === 'KeyJ') { cfg.asSpeed = cfg.asSpeed === false; save(); toast('Assist kecepatan: ' + (cfg.asSpeed ? 'NYALA' : 'MATI'), 1.4); } { const dg = /^Digit([1-5])$/.exec(k); if (k === 'Escape' && race && race.player.svc && race.player.svc.st === 'choose') { race.cancelService(race.player); selKey = ''; $('pitsel').classList.add('hide'); } if (dg && race && race.player.svc && race.player.svc.st === 'choose') pickTyre(PIT_ORDER[+dg[1] - 1]); } if (k === 'KeyO') { pause(); scr('setup'); buildSetup(); } if (k === 'Escape' || k === 'KeyP') pause(); }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault(); });
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyH' || e.code === 'KeyV') lookBack = false; });
{ const map = { bL: 'KeyA', bR: 'KeyD', bG: 'KeyW', bB: 'KeyS' }, fs = () => { audioStart(); if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => { })).catch(() => { }); };
  for (const id in map) { const el = $(id), code = map[id]; const dn = e => { if (e.pointerType === 'touch') return; e.preventDefault(); el.setPointerCapture?.(e.pointerId); keys.add(code); el.classList.add('on'); fs(); }, up = e => { if (e.pointerType === 'touch') return; e.preventDefault(); keys.delete(code); el.classList.remove('on'); }; el.addEventListener('pointerdown', dn); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => el.addEventListener(t, up)); el.addEventListener('contextmenu', e => e.preventDefault()); }
  const tap = (id, fn) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
  tap('bCam', () => camMode = nextCam(camMode)); { const bb = $('bPit'); const dn = e => { e.preventDefault(); try { bb.setPointerCapture?.(e.pointerId); } catch (x) { } lookBack = true; bb.classList.add('on'); }, up = () => { if (!lookBack && !bb.classList.contains('on')) return; lookBack = false; bb.classList.remove('on'); }; bb.addEventListener('pointerdown', dn); bb.addEventListener('pointerdown', () => { if (cfg.haptic !== false) navigator.vibrate?.(8); }); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); bb.addEventListener('contextmenu', e => e.preventDefault()); }  // v31b: NOLEH = tahan untuk melihat ke belakang
  for (const id of ['bCam', 'bErs', 'bPause']) { const el = $(id), off = () => el.classList.remove('on'); el.addEventListener('pointerdown', () => { if (cfg.haptic !== false) navigator.vibrate?.(8); el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(off, 260); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, off)); }   // v114: umpan balik visual saat ditekan
  tap('bPause', () => pause()); tap('bErs', () => { player.ersMode = (player.ersMode + 1) % 3; toast('ERS: ' + ['mati', 'sedang', 'maksimum'][player.ersMode]); }); }

// v40: KONTROL SENTUH BARU. Status tombol KIRI/KANAN/GAS/REM dihitung langsung dari jari yang sedang menyentuh layar (touches), bukan dari event down/up/cancel per tombol.
// Jadi: jari di tombol = aktif, jari lepas/pindah = mati, tidak ada tombol "nyangkut" atau mati sendiri saat belok. Geser jari dari KIRI ke KANAN langsung pindah. Area sentuh diperlebar (SLOP) supaya tidak meleset.
{ const MAP = { bL: 'KeyA', bR: 'KeyD', bG: 'KeyW', bB: 'KeyS' }, IDS = Object.keys(MAP), SLOP = 16, own = new Set(), held = new Set(); // own = id jari yang mulai di area kontrol
  const hit = (x, y) => { let best = null, bd = 1e9; for (const id of IDS) { const r = $(id).getBoundingClientRect(); if (!r.width) continue; if (x >= r.left - SLOP && x <= r.right + SLOP && y >= r.top - SLOP && y <= r.bottom + SLOP) { const d = Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2); if (d < bd) { bd = d; best = id; } } } return best; };
  const apply = now => { for (const id of IDS) { const on = now.has(id), was = held.has(id); if (on && !was) { keys.add(MAP[id]); $(id).classList.add('on'); held.add(id); } else if (!on && was) { keys.delete(MAP[id]); $(id).classList.remove('on'); held.delete(id); } } };
  const sync = e => { const now = new Set(); for (const t of e.touches) if (own.has(t.identifier)) { const id = hit(t.clientX, t.clientY); if (id) now.add(id); } apply(now); };
  const onTouch = e => {
    if (e.type === 'touchstart') { for (const t of e.changedTouches) { if (hit(t.clientX, t.clientY) && !$('touch').classList.contains('hide')) own.add(t.identifier); } }
    const ids = new Set([...e.touches].map(t => t.identifier)); for (const k of [...own]) if (!ids.has(k)) own.delete(k);   // jari sudah lepas
    if (own.size || held.size) { sync(e); if (e.cancelable && (e.type !== 'touchend')) e.preventDefault(); }
  };
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(t => addEventListener(t, onTouch, { capture: true, passive: false }));
  const clear = () => { own.clear(); apply(new Set()); }; addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  window.__touchCtl = { hit, held, own };
}
// v29a: LAYAR PENUH sejak awal. Browser mewajibkan sentuhan pengguna, jadi layar sambutan "Ketuk untuk mulai" muncul sekali lalu masuk layar penuh (+ kunci landscape) dan membuka audio.
const goFs = () => { if (document.fullscreenElement || document.webkitFullscreenElement) return; const el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen; if (!rq) return; try { const r = rq.call(el, { navigationUI: 'hide' }); r && r.then && r.then(() => screen.orientation?.lock?.('landscape').catch(() => { })).catch(() => { }); } catch (e) { } };  // v31a: layar penuh browser sungguhan; diminta lagi di setiap sentuhan/klik/tombol bila keluar dari layar penuh
['pointerdown', 'touchend', 'click', 'keydown'].forEach(t => addEventListener(t, e => { if (e.target && e.target.closest && e.target.closest('#touch')) return; if (!document.fullscreenElement && !document.webkitFullscreenElement) goFs(); }, true));
{ const standalone = matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches;
  if (!document.fullscreenElement && !standalone) { const o = document.createElement('div'); o.id = 'startFs'; o.style.cssText = 'position:fixed;inset:0;z-index:99;background:radial-gradient(circle at 50% 40%,#1b1d26,#07080b);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font:700 1rem system-ui,sans-serif;letter-spacing:.12em;cursor:pointer;touch-action:none';
    o.innerHTML = '<div style="font-size:2.2rem;letter-spacing:.3em;font-weight:900">APEX GP</div><div style="margin-top:16px;opacity:.75;font-size:.85rem">KETUK UNTUK MULAI · LAYAR PENUH</div>'; document.body.appendChild(o);
    const go = e => { e.preventDefault(); goFs(); audioStart(); o.remove(); removeEventListener('pointerdown', go, true); }; o.addEventListener('pointerdown', go); } }
document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) screen.orientation?.lock?.('landscape').catch(() => { }); });
function gyroInit() { if (cfg.control !== 'gyro' || gyro.on) return; const go = () => { addEventListener('deviceorientation', e => { const a = (screen.orientation && screen.orientation.angle) || 0; const raw = (a === 270 ? -1 : 1) * (e.beta || 0); gyro.raw = raw; }); gyro.on = true; };
  if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then(r => { if (r === 'granted') go(); }).catch(() => { }); else go(); }
$('pCalib').addEventListener('click', () => { gyro.off = gyro.raw; toast('Posisi miring dikalibrasi'); }); if (cfg.control === 'gyro') gyroInit();
function readInput(dt) {
  let tgt = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0), th = keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0, br = keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0;
  const pd = padRead(), gp = pd && pd.gp; let analog = false;   // v116: gamepad (stick kiri radial, D-pad, trigger analog)
  if (pd) { if (pd.ax) { tgt = Math.sign(pd.ax) * Math.pow(Math.abs(pd.ax), 1.4); analog = true; } else if (pd.dpad && !tgt) tgt = pd.dpad; th = Math.max(th, pd.th); br = Math.max(br, pd.br); }
  if (cfg.control === 'gyro' && gyro.on) { gyro.f += (gyro.raw - gyro.f) * (1 - Math.exp(-dt * 16)); const d = (gyro.f - gyro.off) * (cfg.gyroInv ? -1 : 1), a = Math.max(0, Math.abs(d) - 1.5) / 26; tgt = -Math.sign(d) * Math.pow(Math.min(1, a), 1.2); analog = true; }
  // v28b: setir digital (tombol/sentuh) progresif: tahan lebih lama = makin cepat berputar (koreksi halus saat tap singkat), kembali ke tengah cepat; digital diberi pelicin 25 ms
  const sens = cfg.steerSens ?? 1, smo = cfg.ctlSmooth ?? 1; tgt = clamp(tgt * sens, -1, 1); const k = 1 / (1 + player.speed / 40), sgn = Math.sign(tgt); if (!analog && sgn !== 0 && sgn === holdD) holdT += dt; else { holdT = 0; holdD = analog ? 0 : sgn; }
  const toward = tgt !== 0 && Math.sign(tgt) === Math.sign(steer || tgt) && Math.abs(tgt) > Math.abs(steer), rate = (toward ? (analog ? 9 : 2.4 + 3.4 * Math.min(1, holdT / 0.45)) * (0.4 + 0.6 * k) : (tgt === 0 ? 7.5 : 10) * (0.55 + 0.45 * k));
  steer += clamp(tgt - steer, -rate * dt, rate * dt); sSm += (steer - sSm) * (1 - Math.exp(-dt * (analog ? 60 : 40) / smo));
  // bantuan counter-steer lembut: bila sudut selip (beta) membesar, setir otomatis sedikit mengikuti arah selip (mobil lebih mudah dikontrol dengan tombol/sentuh)
  const beta = player.u > 8 ? Math.atan2(player.v, player.u) : 0, assist = Math.abs(beta) > 0.05 ? clamp(beta * 0.8, -0.22, 0.22) : 0; const ctr = assist * (cfg.assistLvl ?? 1);
  // REM = rem; ditahan sampai berhenti -> mundur (gigi R). GAS saat meluncur mundur = rem dulu, lalu maju.
  const u = player.u, racing = race && race.state === 'racing';
  if (br && !th && racing) { if (u < 0.8) revLatch = true; if (revLatch && u > 1.5) revLatch = false; } else revLatch = false;
  if (th && u < -0.8) { br = 1; th = 0; }
  const thT = revLatch ? 0 : th, brT = revLatch ? 0 : br; thS += (thT - thS) * (1 - Math.exp(-dt * (thT > thS ? 9 : 18) / smo)); brS += (brT - brS) * (1 - Math.exp(-dt * (brT > brS ? 14 : 22) / smo));
  inp.rev = revLatch; inp.thr = thS < 0.01 ? 0 : thS > 0.99 ? 1 : thS; inp.brk = brS < 0.01 ? 0 : brS > 0.99 ? 1 : brS; inp.drs = true;
  { /* v31a: bantuan pengemudi (tikungan = setir, kecepatan = gas/rem) */ const on = racing && race.player && !race.player.out && !inp.rev && (cfg.asCorner !== false || cfg.asSpeed !== false); let st = sSm; astag = '';
    if (on) { if (!assistObj || assistObj.T !== T) assistObj = new DriveAssist(T); const wxk = (race.wx ? race.wx.paceK(player.setup.compound) : 1) * (race.cfg.weather ? race.cfg.weather.pace : 1); const o = assistObj.apply(player, { steer: sSm, thr: inp.thr, brk: inp.brk }, dt, { corner: cfg.asCorner !== false, speed: cfg.asSpeed !== false, wxk }); st = o.steer; inp.thr = o.thr; inp.brk = o.brk; astag = o.tag; } else if (assistObj) assistObj.was = false;
    player.setSteer(clamp(st + ctr, -1, 1)); }
  // getar: kerb (denyut pendek) dan tabrakan; HP lewat vibrate, gamepad lewat rumble
  hapT -= dt; if (racing && cfg.haptic !== false) { const kb = player.kerb | 0; if (player.hit && !lastHit) { navigator.vibrate?.(45); gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 120, strongMagnitude: 0.8, weakMagnitude: 0.6 }); } else if (kb && hapT <= 0) { navigator.vibrate?.(7); gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 50, strongMagnitude: 0.12 * kb, weakMagnitude: 0.25 }); hapT = 0.11; } } lastHit = player.hit | 0; }

// ---------- race ----------
const L = { sec: [null, null, null], secStart: 0, prevIdx: 0, prevCross: 0, invalid: false, best: null, last: null, trace: new Float32Array(100), bestTrace: null, limits: false };
let toastT = 0; const toast = (t, s = 1.6) => { $('toast').textContent = t; toastT = s; }; window.__apexToast = (t, s) => toast(t, s);
const penBanner = (secs, why) => { const b = $('penbanner'); b.firstChild.textContent = 'PENALTI +' + secs + ' DTK'; b.lastChild.textContent = why || ''; b.classList.remove('hide', 'show'); void b.offsetWidth; b.classList.add('show'); clearTimeout(penBanner._t); penBanner._t = setTimeout(() => { b.classList.remove('show'); b.classList.add('hide'); }, 3700); };   // v114
async function ensure(id) { if (ready.has(id)) return; loadUI(true, 'Memuat mobil ' + CARS.find(c => c.id === id).name + '…', 0); try { await loadModel(id, f => loadUI(true, null, f)); } finally { loadUI(false); } }
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// model lawan dimuat bertahap di latar belakang (satu per satu) dan model yang tidak terpakai dibuang agar memori HP aman
const mq = [], failed = new Set(); let mBusy = false;
function queueModel(id) { if (ready.has(id) || failed.has(id) || mq.includes(id)) return; mq.push(id); pumpModels(); }
async function pumpModels() { if (mBusy) return; mBusy = true; try { while (mq.length) { const id = mq.shift(); try { await loadModel(id); } catch (e) { failed.add(id); } } } finally { mBusy = false; } }
// v5: semua model lawan dimuat SEBELUM balapan mulai (layar loading), tetap detail penuh sepanjang balapan; tidak ada swap proxy/detail dan tidak ada unload di tengah balapan.
const RIV = { hemat: 3, rendah: 99, sedang: 99, tinggi: 99, ultra: 99, autentik: 99 }; // v7: batas dihapus (tiap lawan memakai modelnya sendiri)
async function preloadRivals(ids) { const need = ids.filter(id => !ready.has(id) && !failed.has(id)); let done = 0, k = 0; const run = async id => { try { await loadModel(id); } catch (e) { failed.add(id); } done++; loadUI(true, 'Memuat lawan ' + done + '/' + need.length + '…', done / Math.max(1, need.length)); }; try { loadUI(true, 'Memuat lawan 0/' + need.length + '…', 0); await Promise.all([0, 1].map(async () => { while (k < need.length) await run(need[k++]); })); } finally { loadUI(false); } } /* paralel 2 jalur (dulu satu-satu) */
function trimModels(keep) { const cap = (RIV[cfg.gfx] || 6) + 2; for (const id of [...ready.keys()]) { if (ready.size <= cap) break; if (keep.has(id) || id === pvId || id === pcar()) continue; unloadModel(id); } }
let startBusy = 0, restartReuse = false, rivalMemo = null; // v144: startBusy = startRace sedang memuat (jangan boleh Lanjut/main); restartReuse+rivalMemo = ulang balapan memakai lawan yang sama (tanpa muat ulang)
let raceTok = 0; const rivalRoots = new Set(); // v28: token cegah startRace ganda (tap dua kali / restart) dan daftar akar visual lawan supaya tidak ada sisa balapan lama
function clearRace() { ghost.clear(); crew.hide(); radio.reset(); nr.clear(); if (rp) { rp.el.remove(); rp = null; } rivalRoots.forEach(r => scene.remove(r)); rivalRoots.clear(); if (pvVis) pvVis.mood = 0; if (!race) return; race.entries.forEach(e => { if (!e.isPlayer && e.vis) { scene.remove(e.vis.proxy.root); if (e.vis.det) scene.remove(e.vis.det.root); } }); race = null; }
async function startRace(tt, o = {}) { startBusy++; try { return await startRace0(tt, o); } finally { startBusy--; } }
async function startRace0(tt, o = {}) {
  carOverride = o.car || null; session = o.session || null; wkSess = o.wkSession || null; wkRace = !!o.weekend; dynS = 1; qLow = qHi = 0; pitSel = 0; lastOpts = [tt, o]; finishing = false; settleSkip = false; const tok = ++raceTok, tid = o.track || cfg.track; const reuse = restartReuse; restartReuse = false; if (mode === 'race') mode = 'paused'; /* v144: simulasi berhenti selama memuat */
  try { await ensure(pcar()); } catch (e) { showErr('model: ' + (e.message || e)); return; }
  if (tok !== raceTok) return; clearRace(); if (T !== TRACKS[tid]) loadTrack(tid); if (pvStale(pcar())) setPreview(pcar()); playerVis = pvVis; if (playerVis) playerVis.mood = 0; Object.assign(player.setup, cfg.setup); player.tc = true; player.abs = true; player.manual = false; player.ersMode = 1; Object.assign(player.perf, { pw: 1, aero: 1, grip: 1, brk: 1, susp: 0 }); if (!o.perf && !o.field) Object.assign(player.perf, calibratePerf(carPerf(pcar()), tid)); /* v33: atribut mobil dikalibrasi per sirkuit */ // v28c: atribut mobil sesuai riwayat performanya (karier memakai sistem rating sendiri) player.contacts = 0; stage(null);
  envNow = resolveEnv(cfg.tod, cfg.weather, o.session && o.session.eventId ? o.session.eventId : (session && session.eventId) || null); applyEnv(); // 'acak': karier = deterministik per event, balapan cepat = baru tiap balapan
  const laps = o.laps ?? cfg.laps; race = new Race(T, { laps, difficulty: o.difficulty ?? cfg.diff, nAI: cfg.nAI, timeTrial: tt, startSlot: o.slot ?? cfg.slot, aiOrder: o.aiOrder, field: o.field, perf: o.perf, weather: physicsFor(envNow.weather), rules: cfg.rules !== false && !tt, wxDyn: envNow.weather === 'dinamis' && !tt ? { mode: Math.random() < 0.25 ? 'dry' : 'rain', t0: 50 + Math.random() * Math.max(40, laps * 40) } : null }, player); if (o.mp) race.state = 'mpwait'; /* MP: tahan start sampai semua pemain siap */ if (race.wx) { wxApply(true); if (race.wx.wet > 0.3) player.setup.compound = bestFor(race.wx.wet); } player.setup.compound = autoTyre(envNow.weather, player.setup.compound); crew.hide(); crew.load(); rec.reset(race.entries); nr.clear(); lastRk = 0;
  stopReveal(); { let pool = shuffle(CARS.filter(c => (!cfg.field || cfg.field === 'mix') ? clsOf(c) === 'f1' : inPack(c, cfg.field)).filter(c => !cfg.field || cfg.field === 'mix' || c.id !== pcar()).map(c => c.id)); { const pk = [cfg.field, cfg.nAI, cfg.gfx, pcar()].join('|'); if (reuse && rivalMemo && rivalMemo.key === pk) pool = rivalMemo.pool.slice(); else rivalMemo = { key: pk, pool: pool.slice() }; } let k = 0; const capN = RIV[cfg.gfx] || 6, picked = []; // quick race: model acak (maks. capN model berbeda); karier: tiap lawan memakai mobil timnya
    race.entries.forEach(e => { if (e.isPlayer) return; let cid = e.carId; if (!cid) cid = picked.length < capN ? pool[k++ % pool.length] : picked[k++ % picked.length]; if (!picked.includes(cid)) picked.push(cid); const cd = CARS.find(c => c.id === cid); e.carId = cid; if (!o.field && !o.perf) { Object.assign(e.car.perf, calibratePerf(carPerf(cid), tid)); e.drv && e.drv.setPerf && e.drv.setPerf(e.car.perf); } e.drvId = e.drvId || AI_DRIVER_IDS[Math.floor(Math.random() * AI_DRIVER_IDS.length)]; /* v24: driver lawan acak (v25: field drvId; e.drv = controller AI, jangan ditimpa) */ e.col = e.col || cd.color; e.vis = { proxy: makeProxy(e.prof.hue, e.prof.num, e.col), det: null }; e.vis.cur = e.vis.proxy; });
    await Promise.all([loadDriver(cfg.driver), ...race.entries.filter(e => !e.isPlayer).map(e => loadDriver(e.drvId))]); /* v25: muat hanya driver yang dipakai */
    if (tok !== raceTok || !race) return; mq.length = 0; trimModels(new Set(picked)); await preloadRivals(picked); if (tok !== raceTok || !race) return; await Promise.all(picked.map(prepLod)); if (tok !== raceTok || !race) return;
    race.entries.forEach(e => { if (e.isPlayer) return; const src = ready.get(e.carId); if (src) { try { const d = makeVisual(src, { hue: e.carId === pcar() ? e.prof.hue : 0, clone: true, driver: e.drvId }); d._lodParts = bindVisual(d.root, lodMaps.get(e.carId)); e.vis.proxy = e.vis.det = e.vis.cur = d; } catch (err) { showErr('model lawan: ' + err.message); } } scene.add(e.vis.cur.root); rivalRoots.add(e.vis.cur.root); }); applyCulling(); }
  Object.assign(L, { sec: [null, null, null], secStart: 0, prevIdx: player.idx, prevCross: 0, invalid: false, best: null, last: null, bestTrace: null, trace: new Float32Array(100) }); bt = { t: 0, prev: null, ov: {}, pb: {} };
  await ghostSetup(tt); loadUI(true, 'Menyiapkan grafik penuh…', .02); await warmUp(); loadUI(false); if (tok !== raceTok || !race) return;
  mode = 'race'; camMode = 0; steer = 0; document.querySelectorAll('.scr').forEach(e => e.classList.remove('on')); $('settle').classList.add('hide'); $('hud').classList.remove('hide'); $('touch').classList.remove('hide'); $('bL').style.display = $('bR').style.display = cfg.control === 'gyro' ? 'none' : 'flex';
  $('board').classList.toggle('hide', tt); $('posbox').classList.toggle('hide', tt); $('go5').classList.toggle('hide', tt); $('lapof').textContent = tt ? '∞' : laps; $('posof').textContent = race.entries.length; gyro.off = gyro.raw; applyGfx(); lodT = 0; last = performance.now(); acc = 0; sfx.music(false);
  $('pQEnd').classList.toggle('hide', !((session && session.kind === 'quali') || wkSess)); $('bPit').style.display = '';   /* v126: NOLEH selalu ada (dulu ikut hilang saat race control mati) */ syncPitBtn(); $('flagbar').className = 'hide'; $('pitinfo').innerHTML = ''; $('pMenu').textContent = session ? 'KELUAR (TIDAK RESMI)' : 'MENU UTAMA';
  toast(wkSess ? wkSess.name + (wkSess.kind === 'quali' ? ' – ' + wkSess.laps + ' lap berwaktu, lap valid tercepat dihitung' : ' – bebas, ' + wkSess.laps + ' lap') : session && session.kind === 'quali' ? 'KUALIFIKASI – 2 lap berwaktu, lap valid tercepat dihitung' : tt ? 'Time trial – lap dihitung dari garis start' : 'Siap start!', 2.5); }
let bt = { t: 0, prev: null, ov: {}, pb: {} };
function trackBattles(dt) { if (!race || race.state !== 'racing' || race.player.finished) return; bt.t -= dt; if (bt.t > 0) return; bt.t = 0.25; const me = race.player, o = race.order(), idxOf = new Map(o.map((e, i) => [e, i])), cur = {};
  for (const e of race.entries) { if (e === me || e.out) continue; cur[e.id] = idxOf.get(e) < idxOf.get(me); if (bt.prev && bt.prev[e.id] !== undefined && bt.prev[e.id] !== cur[e.id] && Math.abs(race.prog(e) - race.prog(me)) * T.ds < 120) { if (bt.prev[e.id]) bt.ov[e.id] = (bt.ov[e.id] || 0) + 1; else bt.pb[e.id] = (bt.pb[e.id] || 0) + 1; } } bt.prev = cur; }
// ---------- v125: podium akhir balapan (balapan cepat / akhir pekan). Karier punya podium sendiri lewat career/ui.js ----------
let podBar = null, podHid = [], podTO = 0, podTok = 0;
// muat SEMUA aset podium dulu (mobil 3 teratas, driver, model karakter) supaya adegan tidak setengah jadi
async function podiumPrep(top3) {
  try {
    loadUI(true, 'Menyiapkan podium…', .1);
    const used = new Set(top3.map(d => d.drv || (d.id === 'player' ? cfg.driver : null)).filter(Boolean)), pool = AI_DRIVER_IDS.filter(k => CHAR_INFO[k] && !used.has(k));
    for (const d of top3) if (!d.drv) d.drv = d.id === 'player' ? cfg.driver : (pool.length ? pool.splice(Math.floor(Math.random() * pool.length), 1)[0] : cfg.driver);
    const cars = [...new Set(top3.map(d => d.team && d.team.car).filter(c => c && CARS.some(x => x.id === c)))];
    for (const c of cars) { try { await ensure(c); } catch (e) { console.warn('podium: mobil ' + c + ' gagal dimuat', e); } }
    loadUI(true, 'Menyiapkan podium…', .7);
    await Promise.all([...top3.map(d => Promise.resolve(loadDriver(d.drv)).catch(() => { })), PC.preload(top3.map(d => d.drv))]);
  } catch (e) { console.warn('podiumPrep', e); } finally { loadUI(false); }
}
function startPodium() {
  try {
    if (cfg.podium === false || !race || (MP && MP.active) || session) return false;
    const o3 = race.order().filter(e => e.finished).slice(0, 3); if (o3.length < 3) return false;
    const top3 = o3.map(e => ({ id: e.isPlayer ? 'player' : e.name, teamId: null, name: e.name, drv: e.isPlayer ? cfg.driver : e.drvId, team: { car: e.carId || pcar(), c1: e.col || '#ffb21a', c2: '#ffffff' } }));
    podHid = []; for (const e of race.entries) { const r = e.isPlayer ? null : e.vis && e.vis.cur && e.vis.cur.root; if (r && r.visible) { r.visible = false; podHid.push(r); } }   // lawan disembunyikan; mobil pemain disembunyikan oleh stage()
    mode = 'menu'; camMode = 4; $('hud').classList.add('hide'); $('touch').classList.add('hide'); $('settle').classList.add('hide'); if (podBar) podBar.style.display = 'none';
    const mine = ++podTok;
    podiumPrep(top3).then(() => {
      if (mine !== podTok || mode !== 'menu') return;
      pod.t = 0; stage('podium', { c1: top3[0].team.c1, c2: top3[0].team.c2, top3 }); try { sfx.jingle('podium'); } catch (e) { }
      if (!podBar) { podBar = document.createElement('div'); podBar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:70;display:flex;flex-direction:column;align-items:center;gap:8px;font:700 13px system-ui,sans-serif;color:#f3f5f7;text-shadow:0 1px 4px #000;text-align:center'; document.body.appendChild(podBar); }
      podBar.innerHTML = '<div style="letter-spacing:.2em;font-size:11px;color:#ff6a5f">PODIUM</div><div>' + top3.map((d, i) => (i + 1) + '. ' + String(d.name).replace(/[<>&]/g, '')).join(' &nbsp;·&nbsp; ') + '</div><div id="podGo" style="padding:11px 26px;background:#e10600;color:#fff;border-radius:6px;font-weight:800;letter-spacing:.08em;cursor:pointer">LANJUT ▶</div>';
      podBar.style.display = 'flex'; $('podGo').onclick = () => endPodium(); clearTimeout(podTO); podTO = setTimeout(() => { if (mode === 'menu' && stageKind === 'podium') endPodium(); }, 52000);
    }).catch(e => { console.warn('podium gagal:', e); endPodium(); });
    return true;
  } catch (e) { console.warn('podium gagal:', e); try { endPodium(true); } catch (x) { } return false; }
}
function endPodium(silent) { podTok++; clearTimeout(podTO); if (podBar) podBar.style.display = 'none'; stage(null); for (const r of podHid) r.visible = true; podHid = []; mode = 'results'; if (!silent) scr('results'); }
function onRaceEnd() { if (finishing) return; finishing = true; if (!session && cfg.podium !== false && race.entries.length >= 3 && !(MP && MP.active)) { /* v125: tunggu lawan finis dulu supaya podium benar */ } else if (!session || session.kind !== 'race') { finishRace(); return; } mode = 'settle'; settleSkip = false; camMode = 2; $('settle').classList.remove('hide'); $('settleT').textContent = 'Menunggu pembalap lain finis…'; }
function settleTick() { race.settling = true; if (race.state === 'finished') race.state = 'racing'; const budget = settleSkip ? 70 : 14, t0 = performance.now(); let n = 0; while (n < 3000 && performance.now() - t0 < budget && !isSettled(race)) { race.step(RH, { thr: 0, brk: 1, drs: false, up: false, down: false }); n++; }
  const done = race.entries.filter(e => e.finished || e.out).length; $('settleT').textContent = `Menunggu pembalap lain finis… ${done}/${race.entries.length}`; if (isSettled(race)) { if (session) endSettle(); else finishRace(); } }
function endSettle() { $('settle').classList.add('hide'); mode = 'results'; const raw = rawFromRace(race, session.eventId, L.best, { contacts: player.contacts, overtakes: bt.ov, passedBy: bt.pb, wet: (race.wx ? race.wx.wet : wxPhys.wet) > 0.3 }); amb && cfg.ambFx !== false && amb.onFinish(true); career.raceFinished(raw, race); }
function onQualiEnd() { if (finishing) return; finishing = true; if (wkSess) { wkEnd(); return; } mode = 'results'; const b = L.best; career.qualiFinished({ best: b && b > 20 ? b : null }); }
function closeSession() { mode = 'menu'; clearRace(); camMode = 4; session = null; carOverride = null; finishing = false; $('hud').classList.add('hide'); $('touch').classList.add('hide'); $('mirror').classList.add('hide'); $('settle').classList.add('hide'); }
function exitSession() { const s = session; closeSession(); career.sessionExit(s); }
function restartSession() { if (startBusy) return; restartReuse = true; if (session) career.restart(session); else startRace(...lastOpts); }
function pause() { if (mode !== 'race') return; if (MP && MP.active && MP.onPause()) return; mode = 'paused'; scr('pause'); keys.clear(); { const gb = $('pGhost'); if (gb) { gb.classList.toggle('hide', !(race && race.cfg.timeTrial && ghost.on)); gb.textContent = '👻 Ghost: ' + (cfg.ghost === false ? 'MATI' : 'NYALA'); } } }
$('pQEnd').addEventListener('click', () => { document.querySelectorAll('.scr').forEach(e => e.classList.remove('on')); onQualiEnd(); });
$('settleSkip').addEventListener('click', () => { settleSkip = true; });
$('pResume').addEventListener('click', () => { if (startBusy || mode !== 'paused') return; document.querySelectorAll('.scr').forEach(e => e.classList.remove('on')); mode = 'race'; last = performance.now(); });
$('pPhoto').addEventListener('click', () => { if (race) photo.open(); });
$('pGhost').addEventListener('click', () => { cfg.ghost = cfg.ghost === false; save(); $('pGhost').textContent = '👻 Ghost: ' + (cfg.ghost === false ? 'MATI' : 'NYALA'); });
$('pRestart').addEventListener('click', () => restartSession()); $('pReplay').addEventListener('click', () => openReplay()); $('rpBtn').addEventListener('click', () => openReplay());
function toMenu() { if (MP) MP.onToMenu(); mode = 'menu'; clearRace(); session = null; wkSess = null; carOverride = null; camMode = 4; $('hud').classList.add('hide'); $('touch').classList.add('hide'); $('mirror').classList.add('hide'); scr('main'); stage(null); sfx.music(false); if (ready.has(cfg.car) && pvId !== cfg.car) setPreview(cfg.car); }
$('pMenu').addEventListener('click', () => session ? exitSession() : toMenu()); $('rMenu').addEventListener('click', toMenu); $('rAgain').addEventListener('click', () => startRace(false)); $('startRace').addEventListener('click', () => startRace(false));
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
const fmt = t => t == null ? '–' : `${(t / 60) | 0}:${(t % 60).toFixed(3).padStart(6, '0')}`;
// ---------- v129: GHOST LAP (hanya Time Trial) ----------
function ghostLap(E, fwd) { if (!ghost.on) return; try { ghost.flag = false; if (fwd && E.cross > 1 && !L.invalid && E.last > 0) ghost.finish(E.last); } catch (e) { } ghost.reset(); }
async function ghostSetup(tt) { ghost.clear(); if (!tt || (MP && MP.active)) return; try { ghost.on = true; ghost.key = T.id + '|' + pcar(); ghost.reset(); await ghost.load(); const src = ready.get(pcar()); if (src) ghost.mount(scene, makeVisual(src, { clone: true, driver: cfg.driver })); if (ghost.best && cfg.ghost !== false) toast('👻 Ghost: ' + fmt(ghost.best.t), 2.6); } catch (e) { console.warn('ghost:', e); } }
function ghostFrame(dt) { if (!ghost.on || !ghost.vis) return; const ok = race && race.cfg.timeTrial && cfg.ghost !== false; if (mode === 'race' && ok) { const E = race.player; ghost.tick(dt, E.cross >= 1 ? race.raceT - E.lapStart : 0, E.car, T); } else if (mode === 'paused' && ok) { /* beku saat jeda / mode foto */ } else ghost.hide(); }
function lapLogic() { const E = race.player, i = E.car.idx, N = T.N, lt = E.cross >= 1 ? race.raceT - E.lapStart : 0;
  if (E.cross !== L.prevCross) { const fwd = E.cross > L.prevCross; ghostLap(E, fwd); if (fwd && E.cross > 1 && !L.invalid) { L.last = E.last; if (!L.best || E.last < L.best) { L.best = E.last; L.bestTrace = L.trace.slice(); } if (E.last && (!(cfg.rec || (cfg.rec = {}))[T.id] || E.last < cfg.rec[T.id])) { cfg.rec[T.id] = E.last; save(); } } if (fwd && E.cross > 1) { toast(L.invalid ? 'Lap dibatalkan (batas lintasan)' : 'Lap ' + fmt(E.last) + (ghost.flag ? ' · 👻 ghost baru' : ''), 2); radio.lap(E.last, E.best, race.rank(E), E.cross - 1, race.cfg.laps, L.invalid); } Object.assign(L, { sec: [null, null, null], secStart: 0, invalid: false, trace: new Float32Array(100), prevCross: E.cross }); }
  if (E.cross >= 1) { const a = Math.floor(N / 3), b = Math.floor(2 * N / 3); if (L.prevIdx < a && i >= a && i < a + 20) { L.sec[0] = lt; L.secStart = lt; } if (L.prevIdx < b && i >= b && i < b + 20) { L.sec[1] = lt - L.secStart; L.secStart = lt; } L.trace[Math.floor(i / N * 100) % 100] = lt; }
  if (ghost.on && E.cross >= 1) ghost.rec(lt, E.car); L.prevIdx = i; L.limits = E.car.wd.every(d => Math.abs(d) > (T.real ? T.lim(E.car.idx, d) : Track.HW) + 0.1); if (L.limits && E.cross >= 1 && cfg.lapInvalid !== false) L.invalid = true; } // v29: opsi pengaturan 'keluar lintasan membatalkan lap'
function finishRace() { if (wkRace && wk) { wk.step = SESSIONS.length; try { localStorage.removeItem(WKKEY); } catch (e) { } } mode = 'results'; radio.finish(race.rank(race.player), race.entries.length); amb && cfg.ambFx !== false && amb.onFinish(race.rank(race.player) <= 3); const o = race.order(), w = o[0], N = T.N; $('resT').textContent = race.rank(race.player) === 1 ? 'Juara 1! 🏆'.replace(' 🏆', '') : 'Posisi ' + race.rank(race.player) + ' dari ' + o.length;
  $('resTab').innerHTML = '<tr><th>#</th><th>Pembalap</th><th>Waktu / selisih</th><th>Lap terbaik</th></tr>' + o.map((e, k) => { let t; if (e.finished) t = k === 0 ? fmt(e.finishT + e.pen) : '+' + ((e.finishT + e.pen) - (w.finishT + w.pen)).toFixed(3); else { const d = Math.floor((race.prog(w) - race.prog(e)) / N); t = d >= 1 ? '+' + d + ' lap' : 'masih balapan'; }
    return `<tr class="${e.isPlayer ? 'me' : ''}"><td>${k + 1}</td><td>${e.name}${e.pen ? ' (+' + e.pen + ' dtk)' : ''}</td><td>${t}</td><td>${fmt(e.isPlayer ? L.best : e.best)}</td></tr>`; }).join(''); if (!startPodium()) scr('results'); }

// ---------- rival visibilitas (v5: tanpa LOD) ----------
let lodT = 0; const tv = new THREE.Vector3();
function lodUpdate() { /* v7 lama dihapus: culling + LOD lawan sekarang ditangani carlod.js (lodCtl.update tiap frame) */ }

// v20: urutan kamera saat balapan (tombol C / CAM): kokpit, T-cam, TV Pod, TV Pod Offset, Sayap depan, chase, drone, rendah-belakang, pinggir lintasan. 4 = orbit (hanya menu)
const RACE_CAMS = [0, 1, 9, 10, 12, 11, 13, 2, 7, 8, 5, 6, 3], nextCam = m => RACE_CAMS[(RACE_CAMS.indexOf(m) + 1) % RACE_CAMS.length];
// ---------- camera ----------
const qa = new THREE.Quaternion(), qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), tmp = new THREE.Vector3(), chase = new THREE.Vector3(), side = new THREE.Vector3(); let orbit = 0;
// v22b: kamera gaya F1 25 yang menempel di bodi mobil (ikut miring/pitch bodi lewat v.tilt): 9 = TV Pod, 10 = TV Pod Offset, 11 = Sayap depan
const DEG = Math.PI / 180, ax = new THREE.Vector3(1, 0, 0), ay = new THREE.Vector3(0, 1, 0), qOff = new THREE.Quaternion(), qP = new THREE.Quaternion(), qYw = new THREE.Quaternion();
function noseZ(v) { // titik terdepan model di koordinat lokal model (sekali per mobil, di-cache)
  if (v._noseZ !== undefined) return v._noseZ;
  let z = -1e9; const m = v.model; m.updateWorldMatrix(true, true); const inv = m.matrixWorld.clone().invert(), bb = new THREE.Box3(), M = new THREE.Matrix4();
  m.traverse(o => { if (!o.isMesh || !o.geometry) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); bb.copy(o.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)); if (bb.max.z > z) z = bb.max.z; });
  return v._noseZ = z > 0.5 && z < 6 ? z : 3.0; }
function bodyCam(v, mode, c) { // atur posisi (tmp) dan arah (cam.quaternion) kamera yang menempel di bodi, kembalikan FOV
  const sp = cfg.speedFx ? Math.min(1, c.speed / 90) * cfg.speedFx : 0; let pitch = 0, yaw = 0, fov = cfg.fov;
  if (mode === 0) v.eyeWorld(tmp); else {
    if (mode === 1) { tmp.set(0, 1.12, -0.35); fov = 85; }
    else if (mode === 9) { tmp.set(0, v.height + 0.14, v.eye.z - 0.62); pitch = -3; fov = 70 + sp * 8; } // TV Pod: di atas airbox, tepat di belakang helm, memandang lurus ke depan
    else if (mode === 10) { tmp.set(-0.62, v.height + 0.1, v.eye.z - 0.5); pitch = -4; yaw = 5; fov = 70 + sp * 8; } // TV Pod Offset: bergeser ke kanan, sedikit menoleh ke tengah supaya helm/halo masuk bingkai
    else if (mode === 12) { tmp.set(0.62, v.height + 0.1, v.eye.z - 0.5); pitch = -4; yaw = -5; fov = 70 + sp * 8; } // v29: TV Pod Offset Kiri (cermin versi kanan)
    else { tmp.set(0, 0.4, noseZ(v) - 0.12); pitch = 1; fov = 84 + sp * 6; } // Sayap depan: rendah di ujung hidung, ban depan dan endplate terlihat
    v.model.localToWorld(tmp); }
  v.tilt.getWorldQuaternion(qa); cam.quaternion.copy(qa).multiply(qy);
  if (pitch || yaw) { qP.setFromAxisAngle(ax, pitch * DEG); qYw.setFromAxisAngle(ay, yaw * DEG); cam.quaternion.multiply(qYw).multiply(qP); }
  const a = cfg.shake * (0.0012 * Math.min(1, c.speed / 60) + c.kerb * 0.005 + (c.surf[0].kind === 'grass' || c.surf[0].kind === 'gravel' ? 0.004 : 0)) * (mode === 11 ? 1.6 : 1), t = performance.now() / 1000; tmp.y += a * (Math.sin(t * 61) + Math.sin(t * 97)) * .5; tmp.x += a * .6 * Math.sin(t * 73); cam.position.copy(tmp); return fov; }
function updateCam(dt) { updateCam0(dt);   // v118: pada sirkuit realistis kamera non-kokpit ikut naik-turun mengikuti tinggi tanah mobil yang diikuti
  if (!T.real || mode === 'menu') return; const fc = mode === 'replay' ? (typeof rpFocus !== 'undefined' && rpFocus) || player : player, body = mode !== 'replay' && !(mode === 'race' && lookBack) && camMode !== 4 && camMode !== 13 && (camMode < 2 || camMode >= 9); if (!body) cam.position.y += (fc && fc.gy) || 0; }
function updateCam0(dt) {
  let tf = cfg.fov; const v = mode === 'menu' || camMode === 4 ? pvVis : playerVis, c = mode === 'menu' ? pvCar : player;
  if (!v) return;
  if (v.driver) v.driver.visible = !(camMode === 0 && mode !== 'menu' && v === playerVis); // v22: kamera kokpit berada di dalam kepala driver -> sembunyikan
  if (mode === 'replay') { tf = rpFov; if (v && v.driver) v.driver.visible = true; }
  else if (mode === 'race' && lookBack && v === playerVis) { const sx = Math.sin(c.psi), cz = Math.cos(c.psi); cam.position.set(c.x + sx * 0.3, 1.2, c.z + cz * 0.3); cam.lookAt(c.x - sx * 40, 0.85, c.z - cz * 40); tf = 80; v.driver && (v.driver.visible = true); }
  else if (mode === 'menu' && stageKind === 'podium') { pod.t += dt; const fv = PC.cameraStep(cam, dt); if (fv != null) tf = fv; else { const e3 = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3), k1 = e3(pod.t / 3.6), k2 = e3(pod.t / 4.5), a = 0.5 * (1 - k1) + 0.42 * Math.sin(pod.t * 0.28) * k1, rr = 7.7 + 4.6 * (1 - k1); cam.position.set(c.x + Math.sin(a) * rr, 1.25 + 0.95 * k2 + 0.12 * Math.sin(pod.t * 0.5) * k2, c.z + Math.cos(a) * rr); cam.lookAt(c.x, 1.3 + 0.4 * k2, c.z); tf = 50 - 4 * k1; } }
  else if (mode === 'menu' && (cur === 'garage' || cur === 'livery' || stageKind === 'hub')) { if (!gPtr.size) { gv.yaw += gv.vel * dt; gv.vel *= Math.exp(-dt * 2.4); gv.idle += dt; if (cur !== 'livery' && gv.idle > 2.5) gv.yaw += 0.35 * dt * Math.min(1, (gv.idle - 2.5) / 1.5); } const v25 = cur === 'garage' && cfg.view === '25' ? gtCam(gv, pvCar.psi, cam.aspect) : null, gp = v25 ? v25.pitch : gv.pitch, gd = v25 ? v25.dist : gv.dist; const rr = Math.cos(gp) * gd; orbit = gv.yaw; const ly = (cur === 'driver' ? 0.95 : 0.55) + gv.py; if (cur === 'driver') chars.update(dt); const tx = c.x + Math.cos(gv.yaw) * gv.px, tz = c.z - Math.sin(gv.yaw) * gv.px; cam.position.set(tx + Math.sin(gv.yaw) * rr, ly + Math.sin(gp) * gd, tz + Math.cos(gv.yaw) * rr); cam.lookAt(tx, ly, tz); tf = v25 ? v25.fov : cur === 'driver' ? 38 : 42; }
  else if (mode === 'menu' || camMode === 4) { orbit += dt * 0.12; const rad = 9.5, hh = 2.6; cam.position.set(c.x + Math.sin(orbit) * rad, hh, c.z + Math.cos(orbit) * rad); cam.lookAt(c.x, 0.55, c.z); tf = 48; }
  else if (camMode === 13) { if (dirLive.T !== T) dirLive.setTrack(T); tf = dirLive.update(dt, liveList(), cam); } // v33: kamera siaran otomatis
  else if (camMode < 2 || camMode >= 9) tf = bodyCam(v, camMode, c);
  else if (camMode === 2) { const want = tmp.set(c.x - Math.sin(c.psi) * 8.5, 2.7, c.z - Math.cos(c.psi) * 8.5); chase.lerp(want, 1 - Math.exp(-dt * 6)); cam.position.copy(chase); cam.lookAt(c.x + Math.sin(c.psi) * 8, 1, c.z + Math.cos(c.psi) * 8); tf = 65; }
  else if (camMode === 5) { const want = tmp.set(c.x - Math.sin(c.psi) * 15, 26, c.z - Math.cos(c.psi) * 15); chase.lerp(want, 1 - Math.exp(-dt * 3.5)); cam.position.copy(chase); cam.lookAt(c.x + Math.sin(c.psi) * 6, 0.5, c.z + Math.cos(c.psi) * 6); tf = 58; }
  else if (camMode === 6) { const want = tmp.set(c.x - Math.sin(c.psi) * 5.2, 0.75, c.z - Math.cos(c.psi) * 5.2); chase.lerp(want, 1 - Math.exp(-dt * 12)); cam.position.copy(chase); cam.lookAt(c.x + Math.sin(c.psi) * 12, 0.7, c.z + Math.cos(c.psi) * 12); tf = clamp(78 + c.speed * 0.1, 78, 88); }
  else if (camMode === 7) { /* v22: depan-samping (gaya game F1): kamera di depan-kanan mobil, menghadap ke belakang ke arah kokpit -> driver, setir, dan hidung mobil terlihat */ const sx = Math.sin(c.psi), cz = Math.cos(c.psi), want = tmp.set(c.x + sx * 4.3 - cz * 1.9, 1.3, c.z + cz * 4.3 + sx * 1.9); chase.lerp(want, 1 - Math.exp(-dt * 10)); cam.position.copy(chase); cam.lookAt(c.x + sx * 0.1, 0.75, c.z + cz * 0.1); tf = clamp(60 + c.speed * 0.06, 60, 68); }
  else if (camMode === 8) { /* v22: belakang-samping tinggi: terlihat helm/bahu driver dari atas dan seluruh bodi mobil */ const sx = Math.sin(c.psi), cz = Math.cos(c.psi), want = tmp.set(c.x - sx * 3.6 + cz * 1.5, 1.55, c.z - cz * 3.6 - sx * 1.5); chase.lerp(want, 1 - Math.exp(-dt * 8)); cam.position.copy(chase); cam.lookAt(c.x + sx * 0.6, 0.7, c.z + cz * 0.6); tf = clamp(62 + c.speed * 0.05, 62, 70); }
  else { const kk = (Math.floor(c.idx / 55) * 55 + 55) % T.N; side.set(T.x[kk] + Math.cos(T.psi[kk]) * 11, 2.2, T.z[kk] - Math.sin(T.psi[kk]) * 11); cam.position.copy(side); cam.lookAt(c.x, 0.6, c.z); tf = clamp(30 - c.speed * 0.1, 14, 30); }
  const nn = mode === 'race' && (camMode < 2 || camMode >= 9) ? 0.04 : 0.25; if (cam.near !== nn) { cam.near = nn; cam.updateProjectionMatrix(); }
  if (Math.abs(cam.fov - tf) > .01) { cam.fov = tf; cam.updateProjectionMatrix(); }
  sky.position.copy(cam.position); updateSun(mode === 'menu' ? pvCar : player); }

// ---------- HUD ----------
const lights = $('lights'); for (let i = 0; i < 15; i++) lights.appendChild(document.createElement('i'));
const lc = i => i < 5 ? '#4cd964' : i < 10 ? '#ff4d3d' : '#35a7ff'; const mm = document.createElement('canvas'); mm.width = mm.height = 240; const mc = $('mc').getContext('2d'); let mmP;
function buildMinimap() { const g = mm.getContext('2d'); g.clearRect(0, 0, 240, 240); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < T.N; i++) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); } const sc = 215 / Math.max(x1 - x0, z1 - z0); mmP = p => [12 + (p[0] - x0) * sc, 228 - (p[1] - z0) * sc]; g.strokeStyle = '#aab4bd'; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= T.N; i += 3) { const [a, b] = mmP([T.x[i % T.N], T.z[i % T.N]]); i ? g.lineTo(a, b) : g.moveTo(a, b); } g.stroke(); if (T.pitOK) { g.strokeStyle = '#ff9a1a'; g.lineWidth = 5; g.beginPath(); let st = false; for (let i = 0; i < T.N; i++) { const s = T.sSigned(i); if (s < T.pit.ENTRY || s > T.pit.EXIT2) { st = false; continue; } const [a, b] = mmP([T.x[i], T.z[i]]); st ? g.lineTo(a, b) : g.moveTo(a, b); st = true; } g.stroke(); } const [sx, sy] = mmP([T.x[0], T.z[0]]); g.fillStyle = '#fff'; g.fillRect(sx - 6, sy - 3, 12, 6); }
let fps = 60, boardT = 0;
function board() { const o = race.order(), me = race.player, n = o.length, k = o.indexOf(me), sp = Math.max(me.car.speed, 20); let rows = o.map((e, j) => [e, j]); if (n > 12) rows = k < 12 ? rows.slice(0, 12) : [...rows.slice(0, 11), rows[k]];   // v114: semua mobil (12) sekaligus
  const code = e => ((e.name || '').trim().split(/\s+/).pop() || '---').slice(0, 3).toUpperCase();
  $('board').innerHTML = rows.map(([e, j]) => { const d = (race.prog(e) - race.prog(me)) * T.ds / sp; const gap = e === me ? '' : (d > 0 ? '−' : '+') + Math.abs(d).toFixed(2); const tag = e.pit ? 'PIT' : e.out ? 'OUT' : gap; return `<div class="r ${e === me ? 'me' : ''} ${e.pit ? 'pit' : ''}"><i>${j + 1}</i><s style="background:${e.isPlayer ? '#ee2a1f' : e.col}"></s><span>${code(e)}</span><em>${tag}</em></div>`; }).join(''); }
function hud() {
  const c = player, rpm = c.rpm, n = Math.round(clamp((rpm - 8500) / 6500, 0, 1) * 15); [...lights.children].forEach((e, i) => e.style.background = i < n ? lc(i) : '#2a3036');
  $('gear').textContent = c.reverse || c.u < -1 ? 'R' : c.speed < 1 && c.gear === 1 ? 'N' : c.gear; $('spd').firstChild.textContent = Math.round(c.speed * (window.apexUnit === 'mph' ? 2.23694 : 3.6)) + ' '; $('rpm').firstChild.textContent = Math.round(rpm) + ' rpm'; $('ersb').firstChild.style.width = (100 * c.ers / P.ersMax) + '%';
  { const ep = 100 * c.ers / P.ersMax, dd = $('dash'), eb = $('bErs'); $('erst').textContent = 'ERS ' + Math.round(ep) + '% · ' + ['MATI', 'SEDANG', 'MAKS'][c.ersMode]; dd.classList.toggle('e0', c.ersMode === 0); dd.classList.toggle('e1', c.ersMode === 1); dd.classList.toggle('e2', c.ersMode === 2); dd.classList.toggle('elow', c.ersMode > 0 && ep < 15); eb.classList.toggle('act', c.ersMode > 0); eb.classList.toggle('max', c.ersMode === 2); eb.classList.toggle('dis', ep < 1); eb.classList.toggle('dep', c.ersMode > 0 && c.ers > 0 && c.thrS > 0.5); $('bG').classList.toggle('act', inp.thr > 0.5); $('bB').classList.toggle('act', inp.brk > 0.5); }   // v115: ikon gas/rem menyala mengikuti input NYATA (sentuh/keyboard/gamepad); ERS: sedang=aktif, maks=terang, energi habis=nonaktif   // v114: ikon ERS menyala bila aktif, berdenyut saat benar-benar menyalurkan tenaga
  const E = race.player, lt = E.cross >= 1 ? race.raceT - E.lapStart : 0; $('lapt').textContent = fmt(lt); $('lapn').textContent = Math.max(1, Math.min(E.cross, race.cfg.laps || 99)); $('best').textContent = fmt(L.best); $('last').textContent = fmt(L.last); { const pn = E.pen || 0, pc = $('penchip'); pc.classList.toggle('hide', !pn); if (pn) pc.textContent = 'PEN +' + pn + 's'; }
  const bi = Math.floor(c.idx / T.N * 100) % 100, ref = L.bestTrace && L.bestTrace[bi], dl = ref ? lt - ref : null; $('delta').textContent = dl != null ? (dl > 0 ? '+' : '') + dl.toFixed(2) : ''; $('delta').style.color = dl > 0 ? 'var(--red)' : 'var(--green)';
  ['s1', 's2', 's3'].forEach((id, i) => { $(id).textContent = `S${i + 1} ${L.sec[i] == null ? '–' : L.sec[i].toFixed(2)}`; $(id).className = L.sec.findIndex(v => v == null) === i ? 'cur' : ''; });
  if (!race.cfg.timeTrial) $('posn').textContent = race.rank(E);
  $('info').innerHTML = `<div>${['Kokpit', 'T-cam', 'Chase', 'Pinggir lintasan', 'Orbit', 'Drone', 'Rendah belakang', 'Depan-samping (driver)', 'Belakang-samping (driver)', 'TV Pod', 'TV Pod Offset', 'Sayap depan', 'TV Pod Offset Kiri', 'Siaran TV'][camMode]} · ${Math.round(fps)} fps · ${WEATHERS[envNow.weather]}${envNow.tod !== 'bawaan' ? ' · ' + TODS[envNow.tod] : ''}</div><div class="${c.drs ? 'on' : ''}">DRS ${c.drs ? 'terbuka' : 'tutup'}</div><div class="${c.tc ? 'on' : ''}">TC ${c.tc ? 'on' : 'off'} · ABS ${c.abs ? 'on' : 'off'}</div><div>ERS ${['mati', 'sedang', 'maks'][c.ersMode]} · ${P.compounds[c.setup.compound] ? c.setup.compound : ''}</div>${L.limits ? '<div class="warn">BATAS LINTASAN</div>' : L.invalid ? '<div class="warn">Lap batal</div>' : ''}${c.hit ? '<div class="warn">Dinding!</div>' : ''}`;
  ['FL', 'FR', 'RL', 'RR'].forEach((nm, i) => { const e = $('t' + i); e.innerHTML = `<small>${nm}</small><br>${c.T[i] | 0}°<br><small>${(c.wear[i] * 100).toFixed(0)}%</small>`; });
  mc.clearRect(0, 0, 240, 240); mc.drawImage(mm, 0, 0); race.entries.forEach(e => { const [a, b] = mmP([e.car.x, e.car.z]); mc.fillStyle = e.isPlayer ? '#ee2a1f' : e.col; mc.beginPath(); mc.arc(a, b, e.isPlayer ? 8 : 5, 0, 7); mc.fill(); if (e.isPlayer) { mc.strokeStyle = '#000'; mc.lineWidth = 2; mc.stroke(); } });
  if (!race.cfg.timeTrial) { const rs = race.reds, st = race.state; [...$('go5').children].forEach((e, i) => e.classList.toggle('on', st === 'lights' && i < rs)); $('go5').classList.toggle('hide', st === 'racing' || st === 'finished'); arena.setLights(st === 'lights' ? rs : 0); }
  if (race.msgT > 0) { $('toast').textContent = race.msg; toastT = race.msgT; race.msgT = 0; }
  toastT -= 1 / 60; if (toastT <= 0) $('toast').textContent = ''; }

// ---------- audio + tyre smoke ----------
let AC, eng = {}, pv = null, pvWait = 0, pvWarned = false;
function initBus() {   // v134: bus audio dibangun bertahap; kalau sfx.init gagal/setengah jalan, bus dibuat ulang di sini (dulu satu kegagalan = mesin, efek, radio senyap selamanya)
  const KEYS = ['music', 'eng', 'fx', 'ui'], b = sfx.bus;
  try { sfx.init(AC, cfg.vol); } catch (e) { window.__audioErr = 'sfx.init: ' + String(e && e.message || e); }
  if (!b.master || KEYS.some(k => !b[k])) {
    b.master = AC.createGain(); b.master.connect(AC.destination);
    for (const k of KEYS) { b[k] = AC.createGain(); b[k].connect(b.master); }
    const v = { master: .9, music: .5, eng: .8, fx: .8, ui: .8, ...(cfg.vol || {}) };
    b.master.gain.value = v.master; b.music.gain.value = v.music * .5; b.eng.gain.value = v.eng; b.fx.gain.value = v.fx; b.ui.gain.value = v.ui;
  }
  for (const k of ['opp', 'radio', 'amb']) if (!b[k]) { b[k] = AC.createGain(); b[k].connect(b.master); }   // v134b: bus terpisah mesin lawan / radio tim / kerumunan+pit
  applyVol();
}
function applyVol() { try { sfx.setVolumes(cfg.vol); } catch (e) { } try { const b = sfx.bus, v = cfg.vol || {}; if (b.opp) { b.opp.gain.value = v.opp ?? .8; b.radio.gain.value = v.radio ?? .8; b.amb.gain.value = v.amb ?? .8; } } catch (e) { } }
let audioTry = 0;
function audioStart() {
  if (AC || !cfg.sound || audioTry >= 4) return; audioTry++;
  const step = (name, fn) => { try { fn(); return true; } catch (e) { console.warn('audio ' + name + ':', e); window.__audioErr = (window.__audioErr ? window.__audioErr + ' | ' : '') + name + ': ' + String(e && e.message || e); return false; } };
  try { installAudioFix(); } catch (e) { }
  let ctx = null; try { ctx = new AudioContext({ latencyHint: 0.08 }); } catch (e) { try { ctx = new AudioContext(); } catch (e2) { window.__audioErr = 'AudioContext: ' + String(e2 && e2.message || e2); return; } }
  AC = ctx; try { AC.resume && AC.resume(); } catch (e) { }   // v129: buffer audio sedikit lebih besar (anti underrun) + anti-banjir parameter
  if (!step('bus', () => initBus())) { try { AC.close(); } catch (e) { } AC = null; return; }   // bus gagal total -> coba lagi di sentuhan berikutnya
  step('engine', () => { eng = makeEngineNodes(AC); });
  step('voice', () => { pv = createVoice(AC, sfx.bus.eng, { syn: eng, limiter: true }); pv.setBank(voiceSpec(pcar()).bank); });   // v43: eng = cadangan sintesis + peluit turbo
  step('noise', () => {
    const nb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const mk = (type, fq) => { const s = AC.createBufferSource(); s.buffer = nb; s.loop = true; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = fq; const g = AC.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(sfx.bus.fx); s.start(); return { f, g }; };
    eng.tire = mk('bandpass', 1900); eng.wind = mk('lowpass', 700); eng.rain = mk('bandpass', 3200); });
  try { a3d = createAudio3D(AC, scene, cam, sfx.bus.opp, { cheap: cfg.gfx === 'hemat' || cfg.gfx === 'rendah' || cfg.gfx === 'sedang' }); } catch (e) { console.warn('audio 3D dimatikan:', e); window.__audioErr = (window.__audioErr ? window.__audioErr + ' | ' : '') + 'a3d: ' + String(e && e.message || e); a3d = null; }
  try { amb = createAmbience(AC, sfx.bus.amb, cam); } catch (e) { console.warn('suara sekitar dimatikan:', e); window.__audioErr = (window.__audioErr ? window.__audioErr + ' | ' : '') + 'amb: ' + String(e && e.message || e); amb = null; } }
let lastGear = null, bfT = 0, aLast = performance.now();
const radio = createRadio({ ac: () => AC, dest: () => sfx.bus.radio, cfg: () => cfg, track: () => (T && T.name) || '' });
// ===== v33: replay, kamera siaran, suara sekitar, malam-hujan, gestur =====
const rec = new Recorder(90, 20), nr = createNightRain(scene), dayfx = createDayFx(scene, cam), dirLive = new Director(T); let amb = null, rp = null, rpFov = 70, rpScr = [], rpPrev = { cam: 2, hud: false, touch: false }, lastRk = 0, bcEl = null;
const liveList = () => race.order().map(e => ({ car: e.car, name: e.name, isPlayer: e.isPlayer }));
// ---------- v129: instance ghost + mode foto ----------
const ghost = new GhostLap();
const photo = initPhoto({ cam, canvas: R.domElement, sky, subjects: () => race ? race.entries.filter(e => e.isPlayer ? playerVis : (e.vis && e.vis.cur)).map(e => ({ name: e.isPlayer ? 'Mobil kamu' : (e.name || 'Lawan'), root: (e.isPlayer ? playerVis : e.vis.cur).root })) : [],
  renderOnce: window.apexRender = () => { if (postWanted && composer) composer.render(0); else if (lensOn && lensComp) lensComp.render(0); else R.render(scene, cam); }, setPR: p => setPR(p), getPR: () => pr, heavy: () => !!((postWanted && composer) || (lensOn && lensComp) || GF[cfg.gfx].aaa || cfg.gfx === 'ultra'), getRatio: () => R.getPixelRatio(), getExposure: () => R.toneMappingExposure, setExposure: v => { R.toneMappingExposure = v; }, onExit: () => scr('pause') });
function openReplay() { if (MP && MP.active) { toast('Replay tidak tersedia di multiplayer', 1.6); return; } if (!race || rec.seconds < 3) { toast('Belum ada rekaman replay', 1.6); return; } rpScr = [...document.querySelectorAll('.scr.on')].map(e => e.id); rpPrev = { cam: camMode, hud: $('hud').classList.contains('hide'), touch: $('touch').classList.contains('hide'), mode }; mode = 'replay'; camMode = 2; document.querySelectorAll('.scr').forEach(e => e.classList.remove('on')); $('hud').classList.add('hide'); $('touch').classList.add('hide'); $('rpBtn').classList.add('hide'); rp = new ReplayPlayer(rec, T, e => e.isPlayer ? playerVis : e.vis && e.vis.cur, closeReplay); }
function closeReplay() { rp = null; mode = rpPrev.mode === 'race' ? 'paused' : rpPrev.mode; camMode = rpPrev.cam; $('hud').classList.toggle('hide', rpPrev.hud); $('touch').classList.toggle('hide', rpPrev.touch); rpScr.forEach(id => $(id) && $(id).classList.add('on')); if (rpPrev.mode === 'race') scr('pause'); }
function v33Frame(dt) {
  const live = race && (mode === 'race' || mode === 'paused' || mode === 'results' || mode === 'replay'), wetN = race && race.wx ? race.wx.wet : wxPhys.wet, rainN = race && race.wx ? race.wx.rain : wxPhys.rain;
  { const dOn = !!live && cfg.dayFx !== false && ['tinggi', 'ultra', 'autentik'].includes(cfg.gfx) && !nightNow(), tod = envNow.tod === 'bawaan' ? 'siang' : envNow.tod; dayfx.update(dt, { on: dOn && DAYGRADE[tod] != null, tod, wet: wetN, sun: sdir, race }); if (dOn && postU && GF[cfg.gfx].aaa && DAYGRADE[tod]) { const g = DAYGRADE[tod]; postU.uWarm.value = g.w; postU.uSat.value = g.s; postU.uCon.value = g.c; } }
  if (live && cfg.nightFx !== false && !LITE()) nr.update(dt, race, playerVis, cam, { wet: wetN, dark: darkNow() ? (nightNow() ? 1 : 0.6) : 0 }); else nr.root.visible = false;
  if (race && mode === 'race') { if (cfg.gestFx !== false) updateGestures(race, playerVis, dt, { wet: wetN }); const rk = race.rank(race.player); if (lastRk && rk < lastRk && race.state === 'racing' && amb && cfg.ambFx !== false) amb.onOvertake(); lastRk = rk; }
  if (amb) amb.update(dt, race, player, !!(cfg.ambFx !== false && cfg.sound && race && mode === 'race'), { wet: wetN > 0.3, rain: rainN, flash });
  const rb = $('rpBtn'); if (rb) rb.classList.toggle('hide', !(race && mode === 'results' && rec.seconds > 3));
  const bc = mode === 'race' && camMode === 13 && race; if (bc && !bcEl) { bcEl = document.createElement('div'); bcEl.style.cssText = 'position:fixed;left:14px;bottom:70px;z-index:12;background:rgba(10,10,14,.82);border-left:4px solid #e10600;padding:5px 12px;color:#fff;font:700 14px system-ui;border-radius:3px;pointer-events:none'; document.body.appendChild(bcEl); }
  if (bcEl) { bcEl.style.display = bc ? '' : 'none'; if (bc && dirLive.subj) { const o = race.order(), r = o.findIndex(e => e.car === dirLive.subj.car) + 1; bcEl.textContent = `SIARAN · P${r} ${dirLive.subj.name}`; } }
}
function audioUpdate() { if (!AC || !eng.g) return; if (eng.rain) eng.rain.g.gain.setTargetAtTime(cfg.sound ? 0.11 * wxPhys.rain : 0, AC.currentTime, 0.4); const now = AC.currentTime, on = cfg.sound && mode === 'race', c = player, cock = camMode < 2, sp = engineSpec(pcar()); // v28c: suara mesin sesuai mobil yang dipakai
  { const vs = voiceSpec(pcar()); if (pv) { if (pv.bankId !== vs.bank) pv.setBank(vs.bank);   // v43: suara mesin pemain dari sampel; gas/rem/tikungan/ganti gigi/limiter dari keadaan sim
      if (on) pv.updateCar(c, vs, { now, dt: Math.min(0.1, (performance.now() - aLast) / 1000), brk: inp.brk, cock, maxRpm: P.maxRpm, base: 1.15, synG: (.03 + .07 * c.thrS) * sp.gain });
      else { pv.mute(now); pv.fresh = true; }
      if (on && !pv.bank) { pvWait += 0.016; if (pvWait > 4 && !pvWarned) { pvWarned = true; toast('Suara mesin: bank sampel gagal dimuat (folder sound/ ada?) - memakai suara cadangan', 4); } } else if (pv.bank) pvWait = 0; } }
  const slip = Math.max(...c.alp.map(Math.abs), ...c.kap.map(k => Math.abs(k) * .8)); eng.tire.g.gain.setTargetAtTime(on ? clamp((slip - .06) * 6, 0, .25) * (c.speed > 8) : 0, now, .05); eng.wind.g.gain.setTargetAtTime(on ? clamp(c.speed / 90, 0, 1) * (cock ? .05 : .09) : 0, now, .1);
  // v29: bunyi pindah gigi dan letupan knalpot saat mengerem (kuat/seringnya mengikuti jenis mesin)
  const tn = performance.now(), adt = Math.min(0.1, (tn - aLast) / 1000); aLast = tn;
  if (on && cfg.engFx !== false && sfx.bus.fx) { const g = c.gear; if (lastGear != null && g !== lastGear && g > 0 && lastGear > 0) fxs.shift(AC, sfx.bus.fx, g > lastGear, cock ? 1 : 0.7); lastGear = g;
    if (inp.brk > 0.35 && c.speed > 35 && c.rpm > 7500 && c.thrS < 0.15) { bfT -= adt; if (bfT <= 0) { if (Math.random() < (sp.ev === 4 ? 0.75 : sp.tur > 0.5 ? 0.35 : 0.5)) fxs.backfire(AC, sfx.bus.fx, (0.5 + Math.random() * 0.6) * Math.min(1, c.rpm / 13000)); bfT = 0.06 + Math.random() * 0.22; } } else bfT = 0.1; } else lastGear = null; }
// ---------- v23: audio kontekstual 3D (mesin lawan, Doppler) + efek lensa (rintik air saat hujan, motion blur saat ngebut) ----------
let lensRain = 0, blurAmt = 0;
// v23b: efek lensa di SEMUA gfx. Ultra/Autentik memakai composer penuh; gfx lain memakai composer minimal (tanpa bloom) yang dibuat hanya saat dibutuhkan (hujan / ngebut).
async function setupLens() { if (lensComp || lensLoading || lensFail) return; lensLoading = true;
  try { const [a, b, d, e] = await Promise.all(['EffectComposer', 'RenderPass', 'OutputPass', 'ShaderPass'].map(n => import(`three/addons/postprocessing/${n}.js`)));
    const cp = new a.EffectComposer(R, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: (cfg.gfx === 'hemat' || cfg.gfx === 'rendah') ? 0 : (cfg.gfx === 'sedang' || cfg.gfx === 'tinggi') ? 2 : 4 })); cp.addPass(new b.RenderPass(scene, cam)); cp.addPass(new d.OutputPass()); // v148: Tinggi 2x (RGBA16F x4 sampel melebihi tile memory GPU Mali -> drop FPS saat ngebut/hujan); Ultra+ tetap 4x
    const sp = new e.ShaderPass({ uniforms: { tDiffuse: { value: null }, uAmt: { value: 0 }, uSat: { value: 1 }, uCon: { value: 1 }, uCA: { value: 0 }, uGrain: { value: 0 }, uTime: { value: 0 }, uWarm: { value: 0 }, ...lensUniforms() }, vertexShader: postVertex, fragmentShader: postFragment });
    cp.addPass(sp); lensU2 = sp.uniforms; lensU2.uAsp.value = innerWidth / innerHeight; cp.setPixelRatio(R.getPixelRatio()); cp.setSize(innerWidth, innerHeight); lensComp = cp; }
  catch (err) { lensFail = true; console.warn('efek lensa (composer minimal) gagal, pakai tetes 2D:', err); } finally { lensLoading = false; } }
function fxFrame(dt) { const racing = mode === 'race' || mode === 'settle' || mode === 'paused', onPost = postWanted && !!composer;
  if (a3d) { try { a3d.update(dt, race, player, cfg.sound && mode === 'race'); } catch (e) { console.warn('audio 3D:', e); try { a3d.dispose(); } catch (e2) { } a3d = null; } }
  lensRain += ((racing ? wxPhys.rain * cfg.lensFx : 0) - lensRain) * Math.min(1, dt * 1.2);
  const bt = mode === 'race' && cfg.mblur ? clamp((player.speed * 3.6 - 140) / 160, 0, 1) * (camMode === 0 ? 0.75 : 1) * cfg.mblur : 0; blurAmt += (bt - blurAmt) * Math.min(1, dt * 3);
  const need = lensRain > 0.02 || blurAmt > 0.01 || bt > 0 || (racing && cfg.lensFx && wxPhys.rain > 0); if (need && !onPost && !lensComp) setupLens(); lensOn = need && !onPost && !!lensComp;
  for (const u of [lensU, lensU2]) if (u) { u.uRain.value = lensRain; u.uLT.value = tClock; u.uBlur.value = blurAmt; }
  if (lensDrops) lensDrops.update(dt, wxPhys.rain, racing && !onPost && lensFail); }
const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(235,235,235,.9)'); gr.addColorStop(1, 'rgba(235,235,235,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const smoke = Array.from({ length: 70 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.userData = { life: 0 }; scene.add(s); return s; }); let sk = 0;
function smokeUpdate(dt) { if (mode === 'race' && playerVis && camMode !== 0) for (let i = 0; i < 4; i++) { if (!playerVis.wheels[i]) continue; const slip = Math.max(Math.abs(player.kap[i]) - 0.2, Math.abs(player.alp[i]) - 0.15); if (slip > 0 && player.speed > 8 && Math.random() < .5 * cfg.smokeFx) { const s = smoke[sk++ % smoke.length]; playerVis.wheels[i].o.getWorldPosition(s.position); s.position.y = .15 + (player.gy || 0); s.userData = { life: 1, vx: (Math.random() - .5) * 1.5, vz: (Math.random() - .5) * 1.5 }; s.visible = true; s.scale.setScalar(.6); } }
  for (const s of smoke) if (s.userData.life > 0) { s.userData.life -= dt * 1.1; s.position.y += dt * .8; s.position.x += s.userData.vx * dt; s.position.z += s.userData.vz * dt; s.scale.addScalar(dt * 2.2); s.material.opacity = Math.max(0, s.userData.life) * .5; if (s.userData.life <= 0) s.visible = false; } }

// ---------- setup screen ----------
const pct = v => (v * 100 | 0) + '%', fnum = (d, u = '') => v => (+v).toFixed(d) + u;
// v29a: SETUP LENGKAP (bisa dibuka saat balapan lewat tombol SET / Jeda / tombol O). 'r' = slider setup, 'g' = slider kontrol (cfg), 'c' = pilihan setup, 'k' = ERS, 't' = saklar bantuan
const SGRP = [
  ['Ban', [['r', 'pressF', 'Tekanan ban depan', 19, 26, .1, fnum(1, ' psi')], ['r', 'pressR', 'Tekanan ban belakang', 18, 25, .1, fnum(1, ' psi')], ['r', 'camberF', 'Camber depan', -4.5, -1.5, .1, fnum(1, '°')], ['r', 'camberR', 'Camber belakang', -3.5, -0.8, .1, fnum(1, '°')], ['r', 'toeF', 'Toe depan (toe-out)', -0.2, 0.5, .01, fnum(2, '°')],
    ['c', 'compound', 'Kompon ban', [['soft', 'Soft (grip, cepat aus)'], ['medium', 'Medium'], ['hard', 'Hard (awet)'], ['inter', 'Intermediate (hujan ringan)'], ['wet', 'Wet (hujan lebat)']]]]],
  ['Aero dan ketinggian', [['r', 'wingF', 'Sayap depan', 1, 11, 1, v => v], ['r', 'wingR', 'Sayap belakang', 1, 11, 1, v => v], ['r', 'rideF', 'Ketinggian depan', 24, 48, 1, v => v + ' mm'], ['r', 'rideR', 'Ketinggian belakang', 28, 52, 1, v => v + ' mm']]],
  ['Suspensi', [['r', 'arb', 'Roll-bar depan', .30, .80, .01, pct], ['r', 'spring', 'Kekerasan pegas', .8, 1.3, .01, pct], ['r', 'damp', 'Peredam (damper)', .7, 1.4, .01, pct]]],
  ['Rem dan transmisi', [['r', 'bias', 'Rem depan', .50, .66, .005, v => (v * 100).toFixed(1) + '%'], ['r', 'brakeP', 'Tekanan rem', 80, 110, 1, v => v + '%'], ['r', 'diff', 'Kunci diferensial', 0, 1, .01, pct], ['r', 'fd', 'Rasio akhir (gearing)', 90, 110, 1, v => v < 100 ? 'pendek ' + v + '%' : v > 100 ? 'panjang ' + v + '%' : 'standar']]],
  ['Mesin dan bahan bakar', [['c', 'engine', 'Mode mesin', [['lean', 'Hemat (-4% tenaga, ERS lebih banyak)'], ['std', 'Standar'], ['rich', 'Agresif (+3% tenaga)']]], ['r', 'fuel', 'Bahan bakar awal (berlaku saat start)', 20, 100, 1, v => v + ' kg'], ['k', 'ers', 'Mode ERS', [[0, 'Mati'], [1, 'Sedang'], [2, 'Maksimum']]]]],
  ['Bantuan pengemudi', [['t', 'tc', 'Traction control'], ['t', 'abs', 'ABS'], ['t', 'manual', 'Gigi manual (Q / E)'], ['b', 'asCorner', 'Assist tikungan: setir ikut racing line (tombol N)'], ['b', 'asSpeed', 'Assist kecepatan: gas lepas & rem otomatis sebelum tikungan (tombol J)'], ['r', 'tcLvl', 'Level TC (tinggi = campur tangan awal)', 1, 5, 1, v => v], ['r', 'absLvl', 'Level ABS', 1, 5, 1, v => v]]],
  ['Kontrol', [['g', 'steerSens', 'Kepekaan setir', .6, 1.5, .01, pct], ['g', 'assistLvl', 'Bantuan counter-steer', 0, 1.5, .05, pct], ['g', 'ctlSmooth', 'Kehalusan setir, gas, rem', .5, 1.6, .05, pct]]],
];
const SALL = SGRP.flatMap(g => g[1]), sget = it => it[0] === 'g' ? cfg[it[1]] : cfg.setup[it[1]];
function buildSetup() { const L = $('setupList'), sc = L.scrollTop; const live = race && race.state === 'racing';
  L.innerHTML = SGRP.map(([gn, items]) => `<div class="sec2">${gn.toUpperCase()}</div>` + items.map(it => { const [t, k, lb] = it;
    if (t === 'r' || t === 'g') { const [, , , a, b, s, f] = it, v = sget(it); return `<div class="row"><div class="lbl">${lb}</div><input type="range" data-t="${t}" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${v}"><div class="val" id="sv-${k}">${f(v)}</div></div>`; }
    if (t === 'c' || t === 'k') { const opts = it[3], cur = t === 'k' ? player.ersMode : cfg.setup[k]; return `<div><div class="lbl">${lb}</div><div class="chips">${opts.map(([v, l]) => `<div class="chip ${cur === v ? 'on' : ''}" data-t="${t}" data-k="${k}" data-v="${v}">${l}</div>`).join('')}</div></div>`; }
    if (t === 'b') return `<div><div class="lbl">${lb}</div><div class="chips"><div class="chip ${cfg[k] !== false ? '' : 'on'}" data-t="b" data-k="${k}" data-v="0">Mati</div><div class="chip ${cfg[k] !== false ? 'on' : ''}" data-t="b" data-k="${k}" data-v="1">Nyala</div></div></div>`;
    return `<div><div class="lbl">${lb}</div><div class="chips"><div class="chip ${player[k] ? '' : 'on'}" data-t="t" data-k="${k}" data-v="0">Mati</div><div class="chip ${player[k] ? 'on' : ''}" data-t="t" data-k="${k}" data-v="1">Nyala</div></div></div>`; }).join('')).join('') + (live ? '<div class="sub">Balapan sedang berjalan: semua perubahan langsung berlaku, kecuali bahan bakar awal (mulai balapan berikutnya).</div>' : '');
  L.scrollTop = sc; }
$('setupList').addEventListener('input', e => { const i = e.target.closest('input[type=range]'); if (!i) return; const it = SALL.find(x => x[1] === i.dataset.k && x[0] === i.dataset.t); if (!it) return; const v = +i.value;
  if (it[0] === 'g') cfg[it[1]] = v; else { cfg.setup[it[1]] = v; Object.assign(player.setup, cfg.setup); if (it[1] === 'fuel' && !(race && race.state === 'racing')) player.fuelKg = v; } $('sv-' + it[1]).textContent = it[6](v); save(); });
$('setupList').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; const t = c.dataset.t, k = c.dataset.k, v = c.dataset.v; sfx.ui('tap');
  if (t === 'c') { cfg.setup[k] = v; Object.assign(player.setup, cfg.setup); } else if (t === 'k') player.ersMode = +v; else if (t === 't') player[k] = v === '1'; else if (t === 'b') cfg[k] = v === '1'; else return; save(); buildSetup(); });
$('setupReset').addEventListener('click', () => { Object.assign(cfg, { steerSens: 1, assistLvl: 1, asCorner: true, asSpeed: true, ctlSmooth: 1 }); cfg.setup = { ...DEF.setup }; player.tc = player.abs = true; player.manual = false; Object.assign(player.setup, cfg.setup); save(); buildSetup(); });
document.querySelector('[data-go="setup"]').addEventListener('click', buildSetup); $('s-pause').querySelector('[data-go="setup"]').addEventListener('click', buildSetup);
if (!$('pInv')) { const b = document.createElement('div'); b.className = 'btn'; b.id = 'pInv'; b.textContent = 'BALIK ARAH MIRING'; b.addEventListener('click', () => { cfg.gyroInv = !cfg.gyroInv; save(); toast('Arah miring dibalik'); }); $('s-pause').querySelector('.grid2').appendChild(b); }

// ---------- career stage (garage studio / podium), only exists in menu mode ----------
let stageKind = null, stageGrp = null, stageDisp = [], podVis = [], confetti = null; const pod = { t: 0 };
function stage(kind, data) {
  if (stageGrp) { scene.remove(stageGrp); stageGrp.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); stageGrp = null; }
  PC.clear(); podVis.forEach(v => scene.remove(v.root)); podVis = []; confetti = null; stageKind = kind; if (pvVis) pvVis.root.visible = kind !== 'podium'; if (!kind) return;
  const c1 = new THREE.Color(data.c1 || '#ffb21a'), c2 = new THREE.Color(data.c2 || '#ffffff'), g = new THREE.Group(); g.position.set(pvCar.x, 0, pvCar.z); const dark = new THREE.MeshStandardMaterial({ color: 0x0d1015, roughness: .9 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(15, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x15191f, metalness: .85, roughness: .22 })); floor.position.y = 0.03; floor.receiveShadow = true; g.add(floor);
  g.add(new THREE.Mesh(new THREE.RingGeometry(kind === 'hub' || kind === 'team' ? 5.5 : 6.8, kind === 'hub' || kind === 'team' ? 5.65 : 6.95, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c1 }))); g.children[1].position.y = 0.05;
  let wall; if (kind === 'team') { // v36: studio gelap berwarna tim (meniru pemilih tim F1 2020): dinding gradasi gelap, garis cahaya "V", jalur lantai
    const geo = new THREE.CylinderGeometry(15, 15, 8, 48, 14, true), pa = geo.attributes.position, col = new Float32Array(pa.count * 3), k = new THREE.Color(), dk = new THREE.Color(0x040507).lerp(c1, 0.07);
    for (let i = 0; i < pa.count; i++) { const t = (pa.getY(i) + 4) / 8, glow = Math.exp(-Math.pow((t - 0.36) / 0.26, 2)), top = 1 - 0.7 * Math.max(0, (t - 0.55) / 0.45); k.copy(dk).lerp(c1, 0.3 * glow * top); col.set([k.r, k.g, k.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); wall = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
    floor.material.dispose(); floor.material = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x06070a).lerp(c1, 0.12), metalness: 0.4, roughness: 0.36, envMapIntensity: 0.2 }); g.children[1].visible = false; } else wall = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 8, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: .95, side: THREE.BackSide })); wall.position.y = 4; g.add(wall);
  if (kind === 'team') {
    const bk = new THREE.Group(), lt = c1.clone().lerp(new THREE.Color(0xffffff), 0.28), cvs = document.createElement('canvas'); cvs.width = 8; cvs.height = 128;
    { const x = cvs.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.14, 'rgba(255,255,255,1)'); gr.addColorStop(0.86, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 8, 128); }
    const ramp = new THREE.CanvasTexture(cvs), mk = (col, op, map) => new THREE.MeshBasicMaterial({ color: col, map: map || null, transparent: true, opacity: op, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const [w, off, op, mul] of [[1.1, -0.18, 0.1, 0.55], [0.3, 0, 0.95, 1], [0.11, 0.62, 0.8, 1]]) for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 9.6), mk(lt.clone().multiplyScalar(mul), op, ramp)); p.position.set(sx * (5.55 - off * 1.05), 4.3 + off * 0.2, 9); p.rotation.z = -sx * 0.69; bk.add(p); }
    for (const [w, off, op, mul] of [[1.0, -0.15, 0.1, 0.55], [0.27, 0, 0.9, 1], [0.1, 0.7, 0.75, 1]]) for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 13.3).rotateX(-Math.PI / 2), mk(lt.clone().multiplyScalar(mul), op, ramp)); p.position.set(sx * (6.2 - off), 0.07, -2.5); p.rotation.y = -sx * 0.4; bk.add(p); }
    for (const [x, y, w, h, o] of [[-5.2, 3.4, 4.2, 3.6, 0.07], [5.6, 4.4, 3.4, 4.6, 0.06], [0, 6.2, 5.5, 1.6, 0.05]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mk(c1.clone().lerp(new THREE.Color(0xffffff), 0.15), o)); p.position.set(x, y, 12.2); bk.add(p); }
    const cv2 = document.createElement('canvas'); cv2.width = cv2.height = 128; { const x = cv2.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }
    const glow = new THREE.Mesh(new THREE.CircleGeometry(5.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv2), color: c1, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.y = 0.06; g.add(glow);
    g.add(bk); g.userData.bk = bk; }
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(15, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x07090c, side: THREE.DoubleSide })); ceil.position.y = 8; g.add(ceil);
  for (let i = 0; i < (kind === 'team' ? 0 : 8); i++) { const a = i / 8 * TAU, st = new THREE.Mesh(new THREE.BoxGeometry(.3, 6.4, .1), new THREE.MeshBasicMaterial({ color: i % 2 ? c1 : c2 })); st.position.set(Math.sin(a) * 14.8, 3.9, Math.cos(a) * 14.8); st.lookAt(0, 3.9, 0); g.add(st); }
  for (let i = 0; i < 4; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(9, .15, .4), new THREE.MeshBasicMaterial({ color: 0xf2f6ff })); bar.position.set(0, 7.85, (i - 1.5) * 3); g.add(bar); }
  if (GF[cfg.gfx].det > 0) { const pl = new THREE.PointLight(c1, 28, 22); pl.position.set(-5, 3.2, 5); g.add(pl); const p2 = new THREE.PointLight(c2, 18, 20); p2.position.set(6, 2.6, -5); g.add(p2); }
  if (kind === 'podium') {
    const heights = [.95, .68, .46], xs = [0, -2.5, 2.5];
    data.top3.forEach((d, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, heights[i], 2), new THREE.MeshStandardMaterial({ color: i === 0 ? 0xd9b24a : i === 1 ? 0xb8c0c8 : 0xb07a46, metalness: .5, roughness: .4 })); b.position.set(xs[i], heights[i] / 2, 0); b.castShadow = b.receiveShadow = true; g.add(b);
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#10151a'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#fff'; x.font = 'bold 90px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i + 1), 64, 70); const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); pl.position.set(xs[i], heights[i] * .5, 1.01); g.add(pl);
      const gold = new THREE.MeshStandardMaterial({ color: i === 0 ? 0xffd34d : i === 1 ? 0xdfe5ea : 0xcd8b4e, metalness: 1, roughness: .25 }), cup = new THREE.Mesh(new THREE.CylinderGeometry(.22, .1, .38, 14), gold); cup.position.set(xs[i] + .72, heights[i] + .45, .3); const stem = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .22, 8), gold); stem.position.set(xs[i] + .72, heights[i] + .15, .3); g.add(cup, stem);
      const tm = d.team, src = ready.get(tm.car); let v; try { v = src ? makeVisual(src, { clone: true, driver: d.drv && DRIVER_IDS.includes(d.drv) ? d.drv : AI_DRIVER_IDS[Math.floor(Math.random() * AI_DRIVER_IDS.length)] }) : makeProxy(0, 0, tm.c1); } catch (e) { v = makeProxy(0, 0, tm.c1); } if (v.driver) v.driver.visible = false; const fake = { x: pvCar.x + [0, -4.2, 4.2][i], z: pvCar.z - 4.6, psi: 0, hz: 0, th: 0, ph: 0, w: [0, 0, 0, 0], cmp: [0, 0, 0, 0], delta: 0 }; v.update(fake, 0); v.fake = fake; v.mood = i === 0 ? 1 : 0; scene.add(v.root); podVis.push(v); });
    { const used = new Set(data.top3.map(d => d.drv || (d.id === 'player' ? cfg.driver : null)).filter(Boolean)), pool = AI_DRIVER_IDS.filter(k => CHAR_INFO[k] && !used.has(k)); // v125: pemain pakai karakter pilihannya, lawan acak tanpa kembar
      const ids = data.top3.map(d => { let id = d.drv || (d.id === 'player' ? cfg.driver : null); if (!id || !CHAR_INFO[id]) { id = pool.length ? pool.splice(Math.floor(Math.random() * pool.length), 1)[0] : null; } return id; }).map(id => id && CHAR_INFO[id] ? id : null);
      PC.attach(scene, g.position, xs, heights, ids.map(id => id || cfg.driver)); }
    const N = 150, inst = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, 1, .35), new THREE.MeshBasicMaterial({ color: 0xffffff }), N), m4 = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU, r = 12.2 + (i % 3) * 0.8; m4.setPosition(Math.sin(a) * r, 0.7 + (i % 3) * 0.35, Math.cos(a) * r); inst.setMatrixAt(i, m4); inst.setColorAt(i, col.setHSL((i * 0.37) % 1, .55, .45)); } g.add(inst);
    const M = 220, pos = new Float32Array(M * 3), cols = new Float32Array(M * 3), vel = new Float32Array(M); for (let i = 0; i < M; i++) { pos[i * 3] = (Math.random() - .5) * 9; pos[i * 3 + 1] = Math.random() * 7; pos[i * 3 + 2] = (Math.random() - .5) * 6; col.setHSL(Math.random(), .9, .55); cols.set([col.r, col.g, col.b], i * 3); vel[i] = 1 + Math.random() * 1.4; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(cols, 3)); const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .14, vertexColors: true })); pts.frustumCulled = false; g.add(pts); confetti = { pos, vel, pg, M }; pod.t = 0; }
  scene.add(g); stageGrp = g; }
function stageUpdate(dt) { PC.update(dt); if (stageKind === 'team' && stageGrp && stageGrp.userData.bk) stageGrp.userData.bk.rotation.y = gv.yaw + Math.PI; for (const v of podVis) if (v.fake && v.mood) v.update(v.fake, dt); if (!confetti) return; const { pos, vel, M } = confetti; if (PC.takeBurst()) { confetti.boost = 1.6; for (let i = 0; i < M; i++) pos[i * 3 + 1] = 3.5 + Math.random() * 5; } const bs = confetti.boost > 0 ? (confetti.boost -= dt, 2.6) : 1; for (let i = 0; i < M; i++) { pos[i * 3 + 1] -= vel[i] * dt * bs; pos[i * 3] += Math.sin(tClock * 2 + i) * dt * .4; if (pos[i * 3 + 1] < 0.05) pos[i * 3 + 1] = 7.5; } confetti.pg.attributes.position.needsUpdate = true; }

// ---------- main loop ----------
let last = performance.now(), acc = 0, tClock = 0, lowT = 0;
function frame(now) {
  requestAnimationFrame(frame); if (mode !== 'race' && v31Vis) hideV31(); const dt = Math.min((now - last) / 1000, 0.1); last = now; fps += (1 / Math.max(dt, 1e-3) - fps) * .05; tClock += dt;
  try {
    if (mode === 'race') { if (MP && MP.active) MP.pre(dt); acc += dt; readInput(dt); let n = 0; while (acc >= H && n < 8) { inp.up = n === 0 && edge.up; inp.down = n === 0 && edge.down; race.step(H, inp); lapLogic(); acc -= H; n++; } if (n === 8) acc = 0; edge.up = edge.down = false; if (MP && MP.active) MP.post(dt);
      if (race.state === 'finished') { if (MP && MP.active) MP.onFinish(); else onRaceEnd(); } else if (session && session.kind === 'quali' && race.player.cross >= 3) onQualiEnd(); else if (wkSess && race.player.cross >= wkSess.laps + 1) onQualiEnd(); if (session && session.kind === 'race') trackBattles(dt); if (navigator.vibrate && player.hit) navigator.vibrate(30);
      for (const e of race.entries) { if (e.isPlayer) { playerVis.mood = e.finished ? 1 : 0; playerVis.update(e.car, dt); } else { const v = e.vis.cur; v.mood = e.finished ? 1 : 0; if (!v.hidden) v.update(e.car, dt); } }
      crew.update(dt, player, race.player.svc || null, T); radio.tick(dt, race); rec.tick(dt, race); raceHud(dt); updateAwareness(race, playerVis, dt, cam.position); // v29: radio tim + driver menoleh ke lawan
      lodT -= dt; if (lodT <= 0) { lodT = 0.3; lodUpdate(); } boardT -= dt; if (boardT <= 0 && !race.cfg.timeTrial) { boardT = 0.2; board(); } }
    else if (mode === 'menu' && pvVis) { pvVis.update(pvCar, dt); revealTick(dt); }
    else if (mode === 'settle') { settleTick(); if (race) { for (const e of race.entries) { if (e.isPlayer) { playerVis.mood = e.finished ? 1 : 0; playerVis.update(e.car, dt); } else { e.vis.cur.mood = e.finished ? 1 : 0; if (!e.vis.cur.hidden) e.vis.cur.update(e.car, dt); } } lodT -= dt; if (lodT <= 0) { lodT = 0.3; lodUpdate(); } } }
    else if (mode === 'replay') { rpFov = rp ? rp.tick(dt, cam) : cfg.fov; }
    else if (mode === 'paused' || mode === 'results') { /* frozen */ }
    ghostFrame(dt); stageUpdate(dt); updateCam(dt); if (photo.active) { photo.frame(dt); if (playerVis && playerVis.driver) playerVis.driver.visible = true; } if (race && race.entries) lodCtl.update(race.entries, dt, mode === 'race' || mode === 'settle'); v33Frame(dt); arena.update(tClock); smokeUpdate(dt); envFrame(dt); audioUpdate(); fxFrame(dt); if (arena.cullTrees) arena.cullTrees(cam, sun.target.position, !!(cfg.mirror && !MAKS() && mode === 'race')); R.setScissorTest(false); R.setViewport(0, 0, innerWidth, innerHeight); fN++; if (BOOST() && sun.castShadow && ++shF >= (MAKS() ? 3 : 2)) { sun.shadow.needsUpdate = true; shF = 0; }
    if (postWanted && composer) { if (postU) postU.uTime.value = tClock % 100; composer.render(dt); } else if (lensOn && lensComp) lensComp.render(dt); else R.render(scene, cam);
    if (mode === 'race' && cfg.mirror && !MAKS() && playerVis) { const w = innerWidth * .3, h = innerHeight * .13, x = innerWidth * .35, y = innerHeight - h - 6; playerVis.eyeWorld(tmp); mcam.position.copy(tmp); playerVis.tilt.getWorldQuaternion(qa); mcam.quaternion.copy(qa); mcam.aspect = w / h; mcam.updateProjectionMatrix(); R.setScissorTest(true); R.setViewport(x, y, w, h); R.setScissor(x, y, w, h); R.clearDepth(); { const dv = playerVis.driver, dvis = dv && dv.visible; if (dv) dv.visible = false; R.render(scene, mcam); if (dv) dv.visible = dvis; } /* v22: kamera spion di titik mata -> tanpa driver */ R.setScissorTest(false); R.setViewport(0, 0, innerWidth, innerHeight); }
    if ((mode === 'race' || mode === 'settle') && race && (!(BOOST() || cfg.gfx === 'tinggi') || fN % (MAKS() ? 3 : 2) === 0)) hud(); // v148: HUD 30 Hz juga di Tinggi (DOM + minimap tiap frame cukup berat di HP)
    // v6: tidak ada penurunan resolusi otomatis (dulu pr turun terus tiap fps<38 dan tidak pernah naik lagi -> makin buram + layar hitam kedip saat canvas di-resize)
  } catch (e) { showErr(e.message + ' | ' + (e.stack || '').split('\n')[1]); mode = mode === 'race' ? 'paused' : mode; }
}
syncChips(); applyClass(false);
// v15: muat semua GLB pohon (async, di-cache) SEBELUM buildArena pertama; gagal/hilang/timeout = pohon prosedural lama, tidak pernah menghentikan boot
loadUI(true, 'Memuat pohon…', 0); try { await preloadTrees(f => loadUI(true, null, f)); } catch (e) { } finally { loadUI(false); }
if (ALLL[cfg.track] && ALLL[cfg.track].real) { loadUI(true, 'Memuat peta sirkuit realistis (GLB)…', .05); try { await preloadReal(ALLL[cfg.track], p => loadUI(true, null, .05 + .9 * p), TRACKS[cfg.track], { aniso: ANISO() }); } catch (e) { } finally { loadUI(false); } }
loadTrack(cfg.track, true); resize(); if (window.__apexDown) { try { toast('Grafis diturunkan otomatis (' + window.__apexDown + ') karena memori GPU habis', 4); } catch (e) { } }
const audioWake = () => { audioStart(); try { if (AC && AC.state !== 'running') AC.resume(); } catch (e) { } }; for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, audioWake, { capture: true }); document.addEventListener('visibilitychange', () => { try { if (!document.hidden && AC && AC.state !== 'running') AC.resume(); } catch (e) { } }); window.__audioState = () => (AC ? AC.state : 'null') + (window.__audioErr ? ' err:' + window.__audioErr : '');


document.querySelectorAll('input[data-vol]').forEach(i => { i.value = cfg.vol[i.dataset.vol] ?? .8; i.addEventListener('input', () => { cfg.vol[i.dataset.vol] = +i.value; save(); applyVol(); }); });
career = initCareer({ $, scr, loadUI, cfg, save, TRACKS, LAYOUTS, trackInfo, drawTrackMap, CARS, ready, fmt, sfx, stage, toMenu,
  ensure: async id => { await ensure(id); }, preview: async id => { await ensure(id); if (pvStale(id)) setPreview(id); }, startRace, closeSession, menuMode() { mode = 'menu'; camMode = 4; $('hud').classList.add('hide'); $('touch').classList.add('hide'); }, loadTrackFor: id => { if (T !== TRACKS[id]) loadTrack(id); }, orbitReset() { gv.dist = 6.2; gv.pitch = .17; gv.yaw = orbit; gv.vel = 0; gv.idle = 0; }, podiumReset() { pod.t = 0; }, podiumPrep: top3 => podiumPrep(top3) });
// ===================== MULTIPLAYER (dibuat oleh @Zakhwaz) =====================
try { MP = initMultiplayer({ $, scr, toast, loadUI, showErr, cfg, save, CARS, DRIVER_IDS, AI_DRIVER_IDS, CHAR_INFO, DRIVERS, fmt, sfx, toMenu, startRace,
  tracks: Object.keys(ALLL).map(id => ({ id, name: ALLL[id].name, real: !!ALLL[id].real, sub: ALLL[id].country || '' })),
  getRace: () => race, getMode: () => mode, abortRace: () => { raceTok++; loadUI(false); }, perfFor: (id, tid) => calibratePerf(carPerf(id), tid),
  prepareTrack: async id => { if (ALLL[id] && ALLL[id].real && !realCached(id)) { loadUI(true, 'Memuat peta sirkuit realistis (GLB)…', .05); try { await preloadReal(ALLL[id], p => loadUI(true, null, .05 + .9 * p), TRACKS[id], { aniso: ANISO() }); } catch (e) { } finally { loadUI(false); } } } }); } catch (e) { MP = null; console.warn('multiplayer:', e); }
(async () => { try { loadUI(true, 'Memuat mobil…', 0); await loadModel(cfg.car, f => loadUI(true, null, f)); setPreview(cfg.car); } catch (e) { showErr('Gagal memuat model: ' + (e.message || e) + ' — jalankan lewat server HTTP dan pastikan folder models/ ada.'); } finally { loadUI(false); } })();
// ===================== v30: HUD balapan, pit, cuaca dinamis, akhir pekan, kualitas otomatis =====================
const PIT_SEQ = ['-', 'soft', 'medium', 'hard', 'inter', 'wet'], PIT_SHORT = { soft: 'S', medium: 'M', hard: 'H', inter: 'I', wet: 'W' };
let pitSel = 0, greenT = 0, hudT = 0, wxT = 0, qAcc = 0, qLow = 0, qHi = 0, qToast = false, qUpT = -999, qBlockT = 0;
function pitTap() { /* v31a: tombol PIT dihapus; servis = berhenti di zona hijau, pilih ban di layar */ }
function syncPitBtn() { }
function wxApply(force) { const w = race && race.wx; if (!w) return; if (force || w.catChanged) { envNow.weather = w.cat; applyTheme(themeId); } rain.set(w.rain > 0.02 ? Math.max(0.2, w.rain) : 0); if (arena && arena.setWet) arena.setWet(w.wet); }
function wxFrame(dt) { wxT -= dt; if (wxT > 0) return; wxT = 0.25; wxApply(false); }
function raceHud(dt) { if (!race) return; const rc = race.rc, E = race.player;
  while (race.events.length) { const ev = race.events.shift();
    if (ev.type === 'flag') { toast(ev.text, 3.2); radio.say(ev.key || 'flag', ev.text, 3, true); if (/Hijau/.test(ev.text)) greenT = 3; }
    else if (ev.type === 'penalty') { if (ev.player) { penBanner(ev.secs, ev.text.split(', ').slice(1).join(', ')); { const why = ev.text.split(', ').slice(1).join(', '); radio.pen(ev.secs, /Track limit/.test(why) ? 'tracklimit' : /SC/.test(why) ? 'sc' : /tabrakan/i.test(why) ? 'tabrakan' : '', ev.key || 'pen'); } } }
    else if (ev.type === 'dmg') { toast(ev.text, 2.8); dmgFlash = 1.2; navigator.vibrate?.([40, 30, 60]); }
    else if (ev.type === 'radio') radio.say(ev.key || 'r', ev.text, 8, !!ev.prio); }
  v31aHud(dt);
  if (race.wx) wxFrame(dt); adaptQ(dt);
  hudT -= dt; if (hudT > 0) return; hudT = 0.15; const fb = $('flagbar'), pi = $('pitinfo'); let txt = '', cls = '';
  if (rc) { if (rc.mode === 'red') { txt = 'BENDERA MERAH'; cls = 'red'; } else if (rc.mode === 'sc') { txt = 'SAFETY CAR' + (rc.scLaps === 1 ? ' · MASUK PIT' : ''); cls = 'sc'; } else if (rc.yellow[Math.floor(3 * Math.max(0, player.idx) / T.N)]) { txt = 'BENDERA KUNING'; cls = 'yel'; } else if (greenT > 0) { txt = 'HIJAU'; cls = 'grn'; } }
  greenT -= 0.15; fb.textContent = txt; fb.className = txt ? cls : 'hide';
  const L2 = []; if (rc) { if (E.pit) { const p = E.pit; L2.push(['p', p.st === 'box' ? 'GANTI BAN ' + Math.max(0, p.dur - p.t).toFixed(1) + ' dtk' : p.st === 'out' ? 'KELUAR PIT · BATAS 80 KM/J' : 'PIT LANE · BATAS 80 KM/J']); pitSel = 0; syncPitBtn(); } else if (E.pitReq) { const ds = T.pit ? T.pit.ENTRY - rc.s(E) : 0; L2.push(['p', 'PIT ' + (ds > 0 ? 'MASUK ' + Math.round(ds) + ' M · ' : 'LAP BERIKUTNYA · ') + COMP_NAME[E.pitReq].toUpperCase() + (ds > 0 && ds < 250 ? ' · ARAH ' + (T.pit.side > 0 ? 'KIRI ◀' : 'KANAN ▶') : '')]); } else if (pitSel) { pitSel = 0; syncPitBtn(); }
    if (E.pen > 0) L2.push(['', 'PENALTI +' + E.pen + ' DTK']); }
  if (race.wx && (race.wx.wet > 0.05 || race.wx.rain > 0.05)) L2.push(['w', 'LINTASAN BASAH ' + Math.round(race.wx.wet * 100) + '%' + (race.wx.rain > 0.1 ? ' · HUJAN' : '')]);
  pi.innerHTML = L2.map(([c, t]) => `<b class="${c}">${t}</b>`).join(''); }
// ===================== v31a: panel kerusakan, pilihan ban di pit, kamera belakang, tanda assist =====================
const PIT_ORDER = ['soft', 'medium', 'hard', 'inter', 'wet'], TYRE_INFO = { soft: ['Soft', '#e8202a', 'grip tinggi · aus cepat'], medium: ['Medium', '#ffd200', 'seimbang'], hard: ['Hard', '#f2f2f2', 'awet · grip lebih rendah'], inter: ['Inter', '#19b24b', 'lintasan lembap'], wet: ['Wet', '#1e6bff', 'hujan deras'] };
let v31Vis = false, dmgKey = '', selKey = '', svcKey = '', rearOn = false, dmgFlash = 0, v31T = 0;
const sevCol = v => v < 0.25 ? '#2ee66b' : v < 0.6 ? '#ffd400' : '#ff3b30', TN = ['DEPAN-KIRI', 'DEPAN-KANAN', 'BELAKANG-KIRI', 'BELAKANG-KANAN'];
function pickTyre(c) { if (!race || !c) return; if (race.chooseTyre(race.player, c)) { sfx.ui('tap'); toast('Ban ' + TYRE_INFO[c][0] + ' dipilih', 1.2); selKey = ''; } }
function dmgHud() { const c = player, d = c.dmg, tv = i => Math.max(c.punct[i], d.leak[i] ? 0.5 : 0), el = $('dmgp');
  const any = d.wing > 0.02 || d.floor > 0.02 || d.leak.some(Boolean) || c.punct.some(x => x > 0.02);
  if (!any) { if (dmgKey) { dmgKey = ''; el.classList.add('hide'); } return; }
  const key = [d.wing, d.floor, ...c.punct, ...d.leak].map(x => Math.round(x * 100)).join(',') + (dmgFlash > 0 ? 'f' : ''); if (key === dmgKey) return; dmgKey = key; el.classList.remove('hide'); el.classList.toggle('flash', dmgFlash > 0);
  const t = (x, y, w, h, i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${sevCol(tv(i))}" ${d.leak[i] || c.punct[i] > 0.02 ? 'stroke="#fff" stroke-dasharray="2 2"' : ''}/>`;
  let h = `<svg viewBox="0 0 60 92"><rect x="8" y="3" width="44" height="7" rx="2" fill="${sevCol(d.wing)}"/><rect x="21" y="14" width="18" height="62" rx="6" fill="${sevCol(d.floor)}" fill-opacity=".55" stroke="#888"/><rect x="10" y="80" width="40" height="7" rx="2" fill="#2ee66b"/>${t(3, 17, 11, 20, 0)}${t(46, 17, 11, 20, 1)}${t(3, 55, 11, 23, 2)}${t(46, 55, 11, 23, 3)}</svg><div class="dl">`;
  if (d.wing > 0.02) h += `<b style="color:${sevCol(d.wing)}">SAYAP ${d.wing >= 0.99 ? 'PATAH' : Math.round(d.wing * 100) + '%'}</b>`; if (d.floor > 0.02) h += `<b style="color:${sevCol(d.floor)}">LANTAI ${Math.round(d.floor * 100)}%</b>`;
  for (let i = 0; i < 4; i++) if (d.leak[i] || c.punct[i] > 0.02) h += `<b style="color:#ff6a5e">BAN ${TN[i]} ${c.punct[i] >= 0.65 ? 'PECAH' : 'BOCOR'} ${Math.round(Math.max(c.punct[i], 0.05) * 100)}%</b>`;
  el.innerHTML = h + '</div>'; }
function pitUI() { const sv = race.player.svc, box = $('pitsel'), pg = $('svcp'); if (!sv) { if (selKey) { selKey = ''; box.classList.add('hide'); } if (svcKey) { svcKey = ''; pg.classList.add('hide'); } return; }
  const c = player;
  if (sv.st === 'choose') { if (svcKey) { svcKey = ''; pg.classList.add('hide'); } const def = race.defaultTyre(c), key = 'c' + def + c.setup.compound; if (selKey !== key) { selKey = key; box.classList.remove('hide');
      const need = []; if (c.dmg.wing > 0.12) need.push('sayap ' + Math.round(c.dmg.wing * 100) + '%'); if (c.dmg.floor > 0.2) need.push('lantai ' + Math.round(c.dmg.floor * 100) + '%'); if (c.dmg.leak.some(Boolean) || c.punct.some(x => x > 0.02)) need.push('ban bocor');
      box.innerHTML = `<div class="px" data-x="1">✕ TUTUP</div><div class="pt">PILIH BAN · SERVIS PIT</div><div class="ps">Semua diganti otomatis: ban, bensin (${Math.round(c.fuelKg)} → ${c.setup.fuel || 60} kg), ERS${need.length ? ', perbaikan ' + need.join(', ') : ''}</div><div class="pr">` + PIT_ORDER.map((k, i) => `<div class="pb${k === def ? ' rec' : ''}" data-c="${k}"><i style="background:${TYRE_INFO[k][1]}"></i><b>${TYRE_INFO[k][0]}</b><small>${TYRE_INFO[k][2]}</small>${k === def ? '<em>SARAN</em>' : ''}<u>${i + 1}</u></div>`).join('') + `</div><div class="ps" id="pcd"></div>`; }
    const cd = $('pcd'); if (cd) cd.textContent = 'Otomatis memilih ' + TYRE_INFO[def][0] + ' dalam ' + Math.max(0, Math.ceil(14 - sv.t)) + ' dtk'; return; }
  selKey = ''; box.classList.add('hide');
  const p = Math.min(1, Math.max(0, sv.t / sv.dur)), k = (a, b) => Math.min(1, Math.max(0, (p - a) / (b - a))), row = (n, v, tx) => `<div class="sr"><span>${n}</span><i><s style="width:${Math.round(v * 100)}%"></s></i><em>${tx}</em></div>`, em = P.ersMax || 1;
  const fuelP = sv.fuel1 > sv.fuel0 ? (c.fuelKg - sv.fuel0) / (sv.fuel1 - sv.fuel0) : 1; let h = `<div class="pt">${sv.t < 0 ? 'KRU BERSIAP...' : 'SERVIS PIT'}</div>` + row('BAN ' + TYRE_INFO[sv.comp][0].toUpperCase(), k(0.1, 0.86), k(0.1, 0.86) >= 1 ? 'OK' : '...');
  if (sv.fixWing) h += row('SAYAP', k(0.4, 0.7), k(0.4, 0.7) >= 1 ? 'OK' : '...'); h += row('BENSIN', Math.min(1, fuelP), Math.round(c.fuelKg) + ' kg') + row('ERS', Math.min(1, c.ers / em), Math.round(100 * c.ers / em) + '%');
  svcKey = 'w'; pg.innerHTML = h; pg.classList.remove('hide'); }
function rearHud() { const el = $('rearhud'); if (!lookBack) { if (rearOn) { rearOn = false; el.classList.add('hide'); } return; } if (!rearOn) { rearOn = true; el.classList.remove('hide'); }
  const N = T.N, i = Math.max(0, player.idx), rows = []; for (const e of race.entries) { if (e.isPlayer) continue; const da = (((e.car.idx - i) % N) + N * 1.5) % N - N / 2, m = da * T.ds; if (m < 0 && m > -400) rows.push([-m, e]); } rows.sort((a, b) => a[0] - b[0]);
  const order = race.entries.slice().sort((a, b) => race.prog(b) - race.prog(a)), pos = r => order.indexOf(r) + 1;
  el.innerHTML = '<div class="rt">◀ BELAKANG</div>' + (rows.length ? rows.slice(0, 4).map(([m, e]) => `<div class="rr"><span>P${pos(e)}</span><b>${e.name}</b><em>${Math.round(m)} m · ${(m / Math.max(20, player.speed)).toFixed(1)} dtk</em></div>`).join('') : '<div class="rr"><b>Aman, tidak ada mobil di belakang</b></div>'); }
function hideV31() { v31Vis = false; for (const id of ['pitsel', 'svcp', 'rearhud', 'astag', 'dmgp']) $(id).classList.add('hide'); dmgKey = selKey = svcKey = ''; rearOn = false; }
function v31aHud(dt) { v31Vis = true; if (dmgFlash > 0) dmgFlash -= dt; const at = $('astag'); if (at) { const tx = astag === 'R' ? 'AUTO REM' : astag === 'G' ? 'AUTO GAS' : ''; if (at.textContent !== tx) { at.textContent = tx; at.classList.toggle('hide', !tx); } }
  pitUI(); v31T -= dt; if (v31T > 0) return; v31T = 0.12; dmgHud(); rearHud(); }
$('pitsel').addEventListener('pointerdown', e => { if (e.target.closest('.px')) { e.preventDefault(); race.cancelService(race.player); selKey = ''; $('pitsel').classList.add('hide'); toast('Servis dibatalkan', 1.2); return; } const b = e.target.closest('.pb'); if (!b) return; e.preventDefault(); pickTyre(b.dataset.c); });
// v148: kualitas otomatis mengejar 60 FPS (dulu baru bereaksi di bawah 40 FPS). Turun 0,1 per langkah bila FPS < 52 selama 2 dtk; naik lagi hanya bila stabil > 57 selama 10 dtk,
// dan bila baru naik lalu turun lagi dalam 30 dtk, kenaikan ditahan 2 menit (anti bolak-balik + hitch resize). Batas bawah: Tinggi 0,62 (tetap tajam), lainnya 0,55.
function adaptQ(dt) { if (cfg.autoGfx === false) return; qAcc += dt; if (qAcc < 1) return; qAcc = 0; const lo = cfg.gfx === 'tinggi' ? 0.62 : 0.55; if (fps < 52) { qLow++; qHi = 0; } else if (fps > 57) { qHi++; qLow = 0; } else { qLow = qHi = 0; }
  if (qLow >= 2 && dynS > lo + 0.001) { dynS = Math.max(lo, dynS - 0.1); qLow = 0; if (tClock - qUpT < 30) qBlockT = tClock + 120; applyGfx(); if (!qToast) { qToast = true; toast('Kualitas grafis disesuaikan otomatis (FPS rendah)', 2.5); } } else if (qHi >= 10 && dynS < 1 && tClock > qBlockT) { dynS = Math.min(1, dynS + 0.1); qHi = 0; qUpT = tClock; applyGfx(); } }
// ---- akhir pekan ----
const WKKEY = 'apex-weekend';
function wkSave() { try { localStorage.setItem(WKKEY, JSON.stringify(wk.toJSON())); } catch (e) { } }
function wkStart(tid) { let saved = null; try { saved = JSON.parse(localStorage.getItem(WKKEY) || 'null'); } catch (e) { }
  if (saved && saved.trackId === tid && saved.step < SESSIONS.length) { wk = Weekend.from(saved, TRACKS[tid]); toast('Melanjutkan akhir pekan yang tersimpan', 2); } else { wk = new Weekend(tid, TRACKS[tid], { laps: Math.max(3, cfg.laps), difficulty: cfg.diff }); wkSave(); }
  wkRender(); scr('weekend'); }
function wkRender() { if (!wk) return; if (wk.session && wk.session.kind === 'quali' && !wk.runners(wk.session.id).includes('Anda')) { wk.autoComplete(); wk.buildGrid(); wkSave(); }
  const L0 = ALLL[wk.trackId], cur = wk.session; $('wkT').textContent = 'Akhir pekan · ' + L0.name; $('wkSub').textContent = wk.laps + ' lap balapan · kesulitan ' + wk.diff;
  let h = SESSIONS.map((s, i) => `<div class="ss ${i < wk.step ? 'done' : i === wk.step ? 'cur' : ''}"><span>${i < wk.step ? '✓' : i === wk.step ? '►' : '·'}</span><span>${s.name}${s.kind !== 'race' ? ' · ' + s.laps + ' lap' : ''}</span></div>`).join('');
  const last = wk.step > 0 ? SESSIONS[wk.step - 1] : null, R = last && wk.res[last.id];
  if (R) { const t0 = R.rows[0] && R.rows[0].time; h += `<div class="lbl" style="margin-top:10px">Hasil ${last.name}</div><table>` + R.rows.map((r, i) => `<tr class="${r.name === 'Anda' ? 'me' : ''} ${R.out && R.out.includes(r.name) ? 'out' : ''}"><td>${i + 1}</td><td>${r.name}</td><td>${r.time ? fmt(r.time) : 'tanpa waktu'}</td><td>${i && r.time && t0 ? '+' + (r.time - t0).toFixed(3) : ''}</td><td>${R.out && R.out.includes(r.name) ? 'tersingkir' : ''}</td></tr>`).join('') + '</table>'; }
  if (wk.fp && wk.fp.wearPerLap != null) h += `<div class="adv"><b>Saran strategi (dari latihan):</b> ${strategyAdvice(wk.fp.wearPerLap, wk.laps, player.setup.compound).text}</div>`;
  if (wk.grid) h += `<div class="lbl" style="margin-top:10px">Grid balapan</div><table>` + wk.grid.map((n, i) => `<tr class="${n === 'Anda' ? 'me' : ''}"><td>P${i + 1}</td><td>${n}</td></tr>`).join('') + '</table>';
  $('wkBody').innerHTML = h; $('wkGo').textContent = cur ? 'MULAI: ' + cur.name.toUpperCase() : 'SELESAI'; $('wkGo').classList.toggle('hide', !cur); }
function wkGo() { if (!wk || !wk.session) return; const s = wk.session; if (s.kind === 'race') { const o = wk.raceOpts(); startRace(false, { track: wk.trackId, weekend: true, laps: o.laps, difficulty: o.difficulty, aiOrder: o.aiOrder, slot: o.slot }); } else startRace(true, { track: wk.trackId, wkSession: s }); }
function wkEnd() { const best = L.best && L.best > 20 ? L.best : null, laps = Math.max(1, race.player.cross - 1), avg = player.wear.reduce((a, b) => a + b, 0) / 4; const s = wkSess; wk.finishSession(best, { wearPerLap: avg / laps }); wkSave(); toMenu(); wkRender(); scr('weekend');
  toast(s.kind === 'quali' ? (best ? 'Waktu terbaik ' + fmt(best) : 'Tidak ada lap valid') : 'Latihan selesai', 2.5); }
$('mWk').addEventListener('click', () => { sfx.ui('tap'); openTracks(false, true); });
$('wkGo').addEventListener('click', () => { sfx.ui('tap'); wkGo(); }); $('wkExit').addEventListener('click', () => { sfx.ui('tap'); toMenu(); });

requestAnimationFrame(frame);

window.apexShot = () => { window.apexRender(); return $('view').toDataURL('image/png'); };
import('./extras.js?v=159').catch(e => console.warn('fitur tambahan:', e));
