// Car models: normalised GLBs (x left, y up, z forward, origin = centre of gravity above ground, wheels as W_FL/W_FR/W_RL/W_RR nodes),
// detailed visuals with spinning/steering wheels + suspension travel, and low-poly proxies for distant rivals.
import { D2, D2_BY } from './drivers2-data.js?v=1';
import { loadCockpit } from './drivers2.js?v=4';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { P } from './sim.js';
import { CLASS_CARS, CLASS_ROOF } from './classes.js?v=160';
import { applyLivery } from './livery3d.js?v=94'; // v34: Livery Studio
export const CARS = [
  { id: 'sf19', name: 'SF-19', year: 2019, file: 'models/sf19.glb?v=79', desc: 'Era V6 hybrid 2019 · merah klasik', mb: 19, color: '#b5121b' },
  { id: 'mcl35m', name: 'MCL35M', year: 2021, file: 'models/mcl35m.glb?v=79', desc: 'Era 2021 · ringan dan lincah', mb: 4.5, color: '#ff8000' },
  { id: 'w13', name: 'W13 Concept', year: 2022, file: 'models/w13.glb?v=79', desc: 'Era ground-effect 2022 · konsep', mb: 5.6, color: '#9aa0a6' },
  { id: 'f175', name: 'Ferrari F1-75', year: 2022, team: 'ferrari', v42: true, file: 'models/f175.glb?v=151', desc: 'Musim 2022 · Scuderia Ferrari F1-75, era ground-effect', mb: 3.0, color: '#e10600' },
  { id: 'amr23', name: 'AMR23', year: 2023, file: 'models/amr23.glb?v=79', desc: 'Musim 2023 · Aston Martin hijau-teal, bodi 1 mesh, setir McLaren animasi', mb: 8.5, color: '#0f8f80' },
  { id: 'w15', name: 'W15', year: 2024, file: 'models/w15.glb?v=79', desc: 'Era 2024 · silver arrow', mb: 6.4, color: '#aeb4ba' },
  { id: 'rb21', name: 'RB21', year: 2025, file: 'models/rb21.glb?v=79', desc: 'Musim 2025 · Red Bull Racing, biru tua', mb: 10.1, color: '#1b2a5c' },
  { id: 'gp208', name: 'GP2/08', year: 2008, file: 'models/gp208.glb?v=79', desc: 'Mobil feeder series (kelas F2 era lama)', mb: 2.5, color: '#386883' },
  { id: 'mac26', name: 'Cadillac MAC-26', year: 2026, pack: 'f26', file: 'models/mac26.glb?v=79', desc: 'Musim 2026 · pendatang baru Cadillac, hitam-perak', mb: 11.2, color: '#8b8f94' },
  { id: 'amr26', name: 'Aston Martin AMR26', year: 2026, pack: 'f26', file: 'models/amr26.glb?v=79', desc: 'Musim 2026 · hijau Aston Martin', mb: 10.6, color: '#1e6b5f' },
  { id: 'mcl40', name: 'McLaren MCL39', year: 2025, file: 'models/mcl40.glb?v=79', desc: 'Musim 2025 · papaya McLaren (slot mcl40, model diganti MCL39)', mb: 10.5, color: '#ff8000' },
  { id: 'sf26', name: 'Ferrari SF-26', year: 2026, pack: 'f26', file: 'models/sf26.glb?v=79', desc: 'Musim 2026 · rosso corsa', mb: 10.6, color: '#c4302b' },
  { id: 'r26', name: 'Audi R26', year: 2026, pack: 'f26', file: 'models/r26.glb?v=79', desc: 'Musim 2026 · debut Audi di F1', mb: 10.9, color: '#56c63c' },
  { id: 'rb22', name: 'Red Bull RB22', year: 2026, pack: 'f26', file: 'models/rb22.glb?v=79', desc: 'Musim 2026 · Red Bull Racing, hitam-navy dan hidung oranye', mb: 9.4, color: '#1c2233' },
  // ---- v39: 19 MOBIL BARU (pack 2019-2021 'f20' + mobil lepas). Roda berputar/berbelok, suspensi, driver, dan Livery Studio sama dengan mobil lain. Dibuat oleh tools/v39/normalize_v39.py
  { id: 'f2002', name: 'Ferrari F2002', year: 2002, pack: 'f02', team: 'ferrari', file: 'models/f2002.glb?v=95', desc: 'Musim 2002 · era V10 · Ferrari rosso corsa, mobil juara dunia dominan (model detail, setir asli)', mb: 5.3, color: '#ba0500' },
  { id: 'str14', name: 'Toro Rosso STR14', year: 2019, pack: 'f20', team: 'tororosso', file: 'models/str14.glb?v=95', desc: 'Musim 2019 · Scuderia Toro Rosso, biru malam', mb: 2.6, color: '#1b2a8a' },
  { id: 'fw42', name: 'Williams FW42', year: 2019, pack: 'f20', team: 'williams', file: 'models/fw42.glb?v=95', desc: 'Musim 2019 · Williams Racing, biru-putih', mb: 2.5, color: '#1289c2' },
  { id: 'c39', name: 'Alfa Romeo C39', year: 2020, pack: 'f20', team: 'alfaromeo', file: 'models/c39.glb?v=95', desc: 'Musim 2020 · Alfa Romeo Racing, merah anggur', mb: 2.5, color: '#980818' },
  { id: 'at01', name: 'AlphaTauri AT01', year: 2020, pack: 'f20', team: 'alphatauri', file: 'models/at01.glb?v=95', desc: 'Musim 2020 · Scuderia AlphaTauri, navy dan putih', mb: 2.4, color: '#1d2a4a' },
  { id: 'sf1000', name: 'Ferrari SF1000', year: 2020, pack: 'f20', team: 'ferrari', file: 'models/sf1000.glb?v=95', desc: 'Musim 2020 · Scuderia Ferrari, rosso corsa', mb: 2.6, color: '#c72219' },
  { id: 'vf20', name: 'Haas VF-20', year: 2020, pack: 'f20', team: 'haas', file: 'models/vf20.glb?v=95', desc: 'Musim 2020 · Haas F1 Team, putih-hitam-merah', mb: 2.5, color: '#d9dadd' },
  { id: 'mcl35', name: 'McLaren MCL35', year: 2020, pack: 'f20', team: 'mclaren', file: 'models/mcl35.glb?v=95', desc: 'Musim 2020 · McLaren Renault, papaya', mb: 2.4, color: '#f8950a' },
  { id: 'w11', name: 'Mercedes W11', year: 2020, pack: 'f20', team: 'mercedes', file: 'models/w11.glb?v=95', desc: 'Musim 2020 · Mercedes-AMG Petronas, hitam dan teal, juara dunia 2020', mb: 2.7, color: '#1c1f1f' },
  { id: 'rp20', name: 'Racing Point RP20', year: 2020, pack: 'f20', team: 'racingpoint', file: 'models/rp20.glb?v=95', desc: 'Musim 2020 · BWT Racing Point, pink', mb: 2.6, color: '#fa7ec0' },
  { id: 'rb16', name: 'Red Bull RB16', year: 2020, pack: 'f20', team: 'redbull', file: 'models/rb16.glb?v=95', desc: 'Musim 2020 · Aston Martin Red Bull Racing, biru tua', mb: 2.4, color: '#1b2a5c' },
  { id: 'rs20', name: 'Renault RS20', year: 2020, pack: 'f20', team: 'renault', file: 'models/rs20.glb?v=95', desc: 'Musim 2020 · Renault F1 Team, kuning dan hitam', mb: 2.4, color: '#f6ce04' },
  { id: 'fw43', name: 'Williams FW43', year: 2020, pack: 'f20', team: 'williams', file: 'models/fw43.glb?v=95', desc: 'Musim 2020 · Williams Racing, biru tua', mb: 2.4, color: '#162547' },
  { id: 'c41', name: 'Alfa Romeo C41', year: 2021, pack: 'f20', team: 'alfaromeo', file: 'models/c41.glb?v=95', desc: 'Musim 2021 · Alfa Romeo Racing ORLEN, merah anggur', mb: 2.6, color: '#ba0663' },
  { id: 'a521', name: 'Alpine A521', year: 2021, pack: 'f20', team: 'alpine', file: 'models/a521.glb?v=95', desc: 'Musim 2021 · Alpine F1 Team, biru (model ringan)', mb: 2.5, color: '#368dc4' },
  { id: 'a521d', name: 'Alpine A521 Detail', year: 2021, team: 'alpine', file: 'models/a521d.glb?v=95', desc: 'Musim 2021 · Alpine F1 Team, biru (model detail, setir asli, polygon lebih banyak)', mb: 9.5, color: '#2f6fd0' },
  { id: 'at04', name: 'AlphaTauri AT04', year: 2023, team: 'alphatauri', file: 'models/at04.glb?v=95', desc: 'Musim 2023 · AlphaTauri, navy (bodi 1 mesh, setir McLaren animasi)', mb: 8.2, color: '#0a1154' },
  { id: 'a523', name: 'Alpine A523', year: 2023, team: 'alpine', file: 'models/a523.glb?v=95', desc: 'Musim 2023 · BWT Alpine, biru-pink (bodi 1 mesh, setir McLaren animasi)', mb: 6.8, color: '#254fff' },
  { id: 'amr25', name: 'Aston Martin AMR25', year: 2025, team: 'astonmartin', file: 'models/amr25.glb?v=95', desc: 'Musim 2025 · Aston Martin Aramco, hijau (model detail, setir asli)', mb: 7.7, color: '#1e6b5f' },
  // ---- v39b: 19 mobil era 2002 / 2005 / 2008 (tools/v39/normalize_v39.py, jalur 'comp')
  { id: 'bar02', name: 'BAR 004', year: 2002, pack: 'f02', team: 'bar', v39: true, file: 'models/bar02.glb?v=95', desc: 'Musim 2002 · Lucky Strike BAR Honda, putih-merah', mb: 4.0, color: '#d8d8dc' },
  { id: 'jag02', name: 'Jaguar R3', year: 2002, pack: 'f02', team: 'jaguar', v39: true, file: 'models/jag02.glb?v=95', desc: 'Musim 2002 · Jaguar Racing, hijau racing', mb: 3.9, color: '#1f6b4f' },
  { id: 'jor02', name: 'Jordan EJ12', year: 2002, pack: 'f02', team: 'jordan', v39: true, file: 'models/jor02.glb?v=95', desc: 'Musim 2002 · Jordan Honda, kuning', mb: 4.0, color: '#f2c500' },
  { id: 'mcl02', name: 'McLaren MP4-17', year: 2002, pack: 'f02', team: 'mclaren', v39: true, file: 'models/mcl02.glb?v=95', desc: 'Musim 2002 · West McLaren Mercedes, silver', mb: 4.2, color: '#b8bcc4' },
  { id: 'min02', name: 'Minardi PS02', year: 2002, pack: 'f02', team: 'minardi', v39: true, file: 'models/min02.glb?v=95', desc: 'Musim 2002 · European Minardi Asiatech, hitam', mb: 4.1, color: '#3b3b40' },
  { id: 'ren02', name: 'Renault R202', year: 2002, pack: 'f02', team: 'renault', v39: true, file: 'models/ren02.glb?v=95', desc: 'Musim 2002 · Mild Seven Renault F1, biru-kuning', mb: 4.3, color: '#1e73c8' },
  { id: 'sau02', name: 'Sauber C21', year: 2002, pack: 'f02', team: 'sauber', v39: true, file: 'models/sau02.glb?v=95', desc: 'Musim 2002 · Sauber Petronas, biru-silver', mb: 4.3, color: '#2a2fb0' },
  { id: 'toy02', name: 'Toyota TF102', year: 2002, pack: 'f02', team: 'toyota', v39: true, file: 'models/toy02.glb?v=95', desc: 'Musim 2002 · Panasonic Toyota Racing, putih-merah', mb: 4.6, color: '#ece9ee' },
  { id: 'wil02', name: 'Williams FW24', year: 2002, pack: 'f02', team: 'williams', v39: true, file: 'models/wil02.glb?v=95', desc: 'Musim 2002 · BMW Williams, putih-biru', mb: 5.4, color: '#dfe3ea' },
  { id: 'bar05', name: 'BAR 007', year: 2005, pack: 'f05', team: 'bar', v39: true, file: 'models/bar05.glb?v=95', desc: 'Musim 2005 · Lucky Strike BAR Honda, putih', mb: 4.3, color: '#e0e0e4' },
  { id: 'fer05', name: 'Ferrari F2005', year: 2005, pack: 'f05', team: 'ferrari', v39: true, file: 'models/fer05.glb?v=95', desc: 'Musim 2005 · Scuderia Ferrari Marlboro, rosso corsa', mb: 5.4, color: '#c8201f' },
  { id: 'jor05', name: 'Jordan EJ15', year: 2005, pack: 'f05', team: 'jordan', v39: true, file: 'models/jor05.glb?v=95', desc: 'Musim 2005 · Jordan Toyota, kuning', mb: 3.6, color: '#d6b81e' },
  { id: 'mcl05', name: 'McLaren MP4-20', year: 2005, pack: 'f05', team: 'mclaren', v39: true, file: 'models/mcl05.glb?v=95', desc: 'Musim 2005 · West McLaren Mercedes, silver', mb: 3.8, color: '#9ea3ab' },
  { id: 'min05', name: 'Minardi PS05', year: 2005, pack: 'f05', team: 'minardi', v39: true, file: 'models/min05.glb?v=95', desc: 'Musim 2005 · Minardi Cosworth, hitam', mb: 3.0, color: '#2f2f34' },
  { id: 'rb05', name: 'Red Bull RB1', year: 2005, pack: 'f05', team: 'redbull', v39: true, file: 'models/rb05.glb?v=95', desc: 'Musim 2005 · Red Bull Racing, navy', mb: 3.4, color: '#1c2a5a' },
  { id: 'ren05', name: 'Renault R25', year: 2005, pack: 'f05', team: 'renault', v39: true, file: 'models/ren05.glb?v=95', desc: 'Musim 2005 · Mild Seven Renault, biru, juara dunia 2005', mb: 3.8, color: '#2a7fd0' },
  { id: 'sau05', name: 'Sauber C24', year: 2005, pack: 'f05', team: 'sauber', v39: true, file: 'models/sau05.glb?v=95', desc: 'Musim 2005 · Red Bull Sauber Petronas, putih-biru', mb: 3.3, color: '#5b78b5' },
  { id: 'toy05', name: 'Toyota TF105', year: 2005, pack: 'f05', team: 'toyota', v39: true, file: 'models/toy05.glb?v=95', desc: 'Musim 2005 · Panasonic Toyota Racing, putih-merah', mb: 4.8, color: '#e8e8ee' },
  { id: 'wil05', name: 'Williams FW27', year: 2005, pack: 'f05', team: 'williams', v39: true, file: 'models/wil05.glb?v=95', desc: 'Musim 2005 · BMW Williams, putih-biru', mb: 3.6, color: '#e2e6ee' },
  { id: 'fi08', name: 'Force India VJM01', year: 2008, pack: 'f08', team: 'forceindia', v39: true, file: 'models/fi08.glb?v=95', desc: 'Musim 2008 · Force India F1, era V8 awal', mb: 6.9, color: '#c8cacf' },
  // ---- v41: 19 MOBIL BARU (1997 / 2000 / 2008-2009 / 2015-2018 / 2026). Dibuat oleh tools/v41/normalize_v41.py (jalur v39 'comp'). Roda berputar/berbelok, suspensi, driver, setir, dan Livery Studio sama dengan mobil lain.
  { id: 'fw19', name: 'Williams FW19', year: 1997, team: 'williams', v41: true, file: 'models/fw19.glb?v=97', desc: 'Musim 1997 · Rothmans Williams Renault, putih-biru, juara dunia konstruktor 1997 (era V10)', mb: 1.7, color: '#e6e8ee' },
  { id: 'bmw08', name: 'BMW Sauber F1.08', year: 2008, pack: 'f08', team: 'bmwsauber', v41: true, file: 'models/bmw08.glb?v=97', desc: 'Musim 2008 · BMW Sauber F1 Team, putih-biru', mb: 7.6, color: '#d4d6da' },
  { id: 'f2008', name: 'Ferrari F2008', year: 2008, pack: 'f08', team: 'ferrari', v41: true, file: 'models/f2008.glb?v=97', desc: 'Musim 2008 · Scuderia Ferrari Marlboro, rosso corsa, juara dunia konstruktor 2008', mb: 6.9, color: '#a00406' },
  { id: 'ra108', name: 'Honda RA108', year: 2008, pack: 'f08', team: 'honda', v41: true, file: 'models/ra108.glb?v=97', desc: 'Musim 2008 · Honda Racing F1 Team, livery bumi (abu-hijau)', mb: 7.4, color: '#b4b6b4' },
  { id: 'mp423', name: 'McLaren MP4-23', year: 2008, pack: 'f08', team: 'mclaren', v41: true, file: 'models/mp423.glb?v=97', desc: 'Musim 2008 · Vodafone McLaren Mercedes, perak-merah, juara dunia pembalap 2008', mb: 6.3, color: '#6f7075' },
  { id: 'rb3', name: 'Red Bull RB3', year: 2008, pack: 'f08', team: 'redbull', v41: true, file: 'models/rb3.glb?v=97', desc: 'Musim 2008 · Red Bull Racing (berkas bernama RB3; mobil aslinya musim 2008)', mb: 6.9, color: '#2a2d45' },
  { id: 'r28', name: 'Renault R28', year: 2008, pack: 'f08', team: 'renault', v41: true, file: 'models/r28.glb?v=97', desc: 'Musim 2008 · ING Renault F1 Team, putih-biru-oranye', mb: 7.3, color: '#f0f1f5' },
  { id: 'sa08', name: 'Super Aguri SA08', year: 2008, pack: 'f08', team: 'superaguri', v41: true, file: 'models/sa08.glb?v=97', desc: 'Musim 2008 · Super Aguri F1 Team, putih-merah', mb: 6.6, color: '#8a1414' },
  { id: 'str3', name: 'Toro Rosso STR3', year: 2008, pack: 'f08', team: 'tororosso', v41: true, file: 'models/str3.glb?v=97', desc: 'Musim 2008 · Scuderia Toro Rosso, merah-biru gelap', mb: 6.7, color: '#a01012' },
  { id: 'fw30', name: 'Williams FW30', year: 2008, pack: 'f08', team: 'williams', v41: true, file: 'models/fw30.glb?v=97', desc: 'Musim 2008 · AT&T Williams, biru tua-putih', mb: 6.6, color: '#34344c' },
  { id: 'c34', name: 'Sauber C34', year: 2015, pack: 'f18', team: 'sauber', v41: true, file: 'models/c34.glb?v=97', desc: 'Musim 2015 · Sauber F1 Team, biru-putih (model ringan, tanpa setir bawaan: setir McLaren game dipasang)', mb: 2.0, color: '#0236ab' },
  { id: 'rb12', name: 'Red Bull RB12', year: 2016, pack: 'f18', team: 'redbull', v41: true, file: 'models/rb12.glb?v=97', desc: 'Musim 2016 · Red Bull Racing TAG Heuer, kedua di klasemen konstruktor', mb: 5.4, color: '#cd2935' },
  { id: 'rb14', name: 'Red Bull RB14', year: 2018, pack: 'f18', team: 'redbull', v41: true, file: 'models/rb14.glb?v=97', desc: 'Musim 2018 · Aston Martin Red Bull Racing, dengan halo', mb: 7.3, color: '#e8b008' },
  { id: 'rs18', name: 'Renault R.S.18', year: 2018, pack: 'f18', team: 'renault', v41: true, file: 'models/rs18.glb?v=97', desc: 'Musim 2018 · Renault Sport F1 Team, kuning-hitam, dengan halo', mb: 7.3, color: '#f7d72a' },
  { id: 'vf26', name: 'Haas VF-26', year: 2026, pack: 'f26', team: 'haas', v41: true, file: 'models/vf26.glb?v=97', desc: 'Musim 2026 · TGR Haas F1 Team, era 2026 (power unit hybrid 50% listrik)', mb: 6.1, color: '#b83a30' },
  { id: 'fw48', name: 'Williams FW48', year: 2026, pack: 'f26', team: 'williams', v41: true, file: 'models/fw48.glb?v=97', desc: 'Musim 2026 · Atlassian Williams F1 Team, biru tua, era 2026', mb: 6.1, color: '#0a1c5a' },
  // ---- v42: 20 MOBIL KLASIK (1972-1998). Dibuat oleh tools/v42/normalize_v42.py. Roda berputar/berbelok, suspensi, driver, setir, dan Livery Studio sama dengan mobil lain.
  { id: 'l72', name: 'Lotus 72D', year: 1972, pack: 'f70', team: 'lotus', v42: true, file: 'models/l72.glb?v=98', desc: 'Musim 1972 · John Player Special Lotus, hitam-emas, juara dunia 1972 (era V8 Cosworth)', mb: 1.7, color: '#4a4a4a' },
  { id: 'l78', name: 'Lotus 78', year: 1977, pack: 'f70', team: 'lotus', v42: true, file: 'models/l78.glb?v=151', desc: 'Musim 1977 · John Player Special Lotus 78, pelopor ground effect (era V8 Cosworth)', mb: 2.8, color: '#141414' },
  { id: 'ty72', name: 'Tyrrell 002', year: 1972, pack: 'f70', team: 'tyrrell', v42: true, file: 'models/ty72.glb?v=98', desc: 'Musim 1972 · Elf Team Tyrrell, biru tua (era V8 Cosworth)', mb: 1.0, color: '#0a2a8c' },
  { id: 'fd75', name: 'Fittipaldi FD02', year: 1975, pack: 'f70', team: 'fittipaldi', v42: true, file: 'models/fd75.glb?v=98', desc: 'Musim 1975 · Copersucar-Fittipaldi, putih (era V8 Cosworth)', mb: 4.4, color: '#d8d8dc' },
  { id: 'f76', name: 'Ferrari 312T', year: 1976, pack: 'f70', team: 'ferrari', v42: true, file: 'models/f76.glb?v=98', desc: 'Musim 1976 · Scuderia Ferrari, rosso corsa, mesin flat-12 dengan airbox tinggi', mb: 3.1, color: '#b20808' },
  { id: 'bt46b', name: 'Brabham BT46B', year: 1978, pack: 'f70', team: 'brabham', v42: true, file: 'models/bt46b.glb?v=98', desc: 'Musim 1978 · Parmalat Brabham Alfa Romeo, "fan car" merah-putih', mb: 4.2, color: '#8e0303' },
  { id: 'fw07', name: 'Williams FW07', year: 1979, pack: 'f70', team: 'williams', v42: true, file: 'models/fw07.glb?v=98', desc: 'Musim 1979 · Albilad Williams, putih-hijau, era ground effect', mb: 6.3, color: '#f2f2f2' },
  { id: 'l88', name: 'Lotus 88', year: 1981, pack: 'f70', team: 'lotus', v42: true, file: 'models/l88.glb?v=98', desc: 'Musim 1981 · John Player Special Lotus, sasis ganda, hitam-emas', mb: 1.8, color: '#3a3835' },
  { id: 'bt52', name: 'Brabham BT52', year: 1983, pack: 'f70', team: 'brabham', v42: true, file: 'models/bt52.glb?v=98', desc: 'Musim 1983 · Parmalat Brabham BMW Turbo, putih-biru, juara dunia 1983', mb: 4.8, color: '#f2f0f2' },
  { id: 'mp41', name: 'McLaren MP4/1', year: 1983, pack: 'f70', team: 'mclaren', v42: true, file: 'models/mp41.glb?v=98', desc: 'Musim 1983 · Marlboro McLaren, putih-merah', mb: 4.2, color: '#f2f2f2' },
  { id: 'fw08c', name: 'Williams FW08C', year: 1983, pack: 'f70', team: 'williams', v42: true, file: 'models/fw08c.glb?v=98', desc: 'Musim 1983 · TAG Williams, putih-biru', mb: 4.4, color: '#f2f2f2' },
  { id: 'ty86', name: 'Tyrrell 015', year: 1986, pack: 'f90', team: 'tyrrell', v42: true, file: 'models/ty86.glb?v=98', desc: 'Musim 1986 · Data General Team Tyrrell Renault Turbo', mb: 3.1, color: '#4c4c4f' },
  { id: 'b190', name: 'Benetton B190', year: 1990, pack: 'f90', team: 'benetton', v42: true, file: 'models/b190.glb?v=98', desc: 'Musim 1990 · Benetton Ford, hijau-biru', mb: 3.0, color: '#0c9437' },
  { id: 'j191', name: 'Jordan 191', year: 1991, pack: 'f90', team: 'jordan', v42: true, file: 'models/j191.glb?v=98', desc: 'Musim 1991 · 7UP Jordan Ford, hijau, debut Jordan', mb: 4.6, color: '#027630' },
  { id: 'mp46', name: 'McLaren MP4/6', year: 1991, pack: 'f90', team: 'mclaren', v42: true, file: 'models/mp46.glb?v=98', desc: 'Musim 1991 · Marlboro McLaren Honda V12, putih-merah, juara dunia 1991', mb: 1.6, color: '#f4f4f4' },
  { id: 'fw14', name: 'Williams FW14', year: 1992, pack: 'f90', team: 'williams', v42: true, file: 'models/fw14.glb?v=98', desc: 'Musim 1992 · Canon Williams Renault, juara dunia 1992', mb: 2.3, color: '#7d7b80' },
  { id: 'b194', name: 'Benetton B194', year: 1994, pack: 'f90', team: 'benetton', v42: true, file: 'models/b194.glb?v=98', desc: 'Musim 1994 · Mild Seven Benetton Ford, hijau-biru', mb: 4.5, color: '#28750d' },
  { id: 'f412', name: 'Ferrari 412 T1', year: 1994, pack: 'f90', team: 'ferrari', v42: true, file: 'models/f412.glb?v=98', desc: 'Musim 1994 · Scuderia Ferrari V12, rosso corsa', mb: 4.2, color: '#a20c03' },
  { id: 'f310', name: 'Ferrari F310', year: 1997, pack: 'f90', team: 'ferrari', v42: true, file: 'models/f310.glb?v=98', desc: 'Musim 1997 · Scuderia Ferrari Marlboro, rosso corsa', mb: 1.9, color: '#db0101' },
  { id: 'mp412', name: 'McLaren MP4/12', year: 1997, pack: 'f90', team: 'mclaren', v42: true, file: 'models/mp412.glb?v=98', desc: 'Musim 1997 · West McLaren Mercedes, perak', mb: 2.0, color: '#849098' },
  { id: 'mp413', name: 'McLaren MP4/13', year: 1998, pack: 'f90', team: 'mclaren', v42: true, file: 'models/mp413.glb?v=98', desc: 'Musim 1998 · West McLaren Mercedes, perak, juara dunia 1998', mb: 1.8, color: '#8c8e92' },
  // ---- v11: PACK "SEASON 2014" (11 tim, era V6 turbo hybrid perdana). Semua memakai fisika, roda berputar/berbelok, dan suspensi yang sama dengan mobil lain.
  { id: 'f14_mercedes', name: 'Mercedes F1 W05', year: 2014, pack: 'f14', file: 'models/f14_mercedes.glb?v=79', desc: 'Season 2014 · Mercedes AMG Petronas, perak dan teal, dominan di era V6 turbo', mb: 3.0, color: '#00c8b4' },
  { id: 'f14_redbull', name: 'Red Bull RB10', year: 2014, pack: 'f14', file: 'models/f14_redbull.glb?v=79', desc: 'Season 2014 · Infiniti Red Bull Racing, biru tua', mb: 2.5, color: '#1b2a5c' },
  { id: 'f14_ferrari', name: 'Ferrari F14 T', year: 2014, pack: 'f14', file: 'models/f14_ferrari.glb?v=79', desc: 'Season 2014 · Scuderia Ferrari, rosso corsa', mb: 3.0, color: '#c4302b' },
  { id: 'f14_mclaren', name: 'McLaren MP4-29', year: 2014, pack: 'f14', file: 'models/f14_mclaren.glb?v=79', desc: 'Season 2014 · McLaren Mercedes, abu-abu perak', mb: 2.5, color: '#9aa0a6' },
  { id: 'f14_williams', name: 'Williams FW36', year: 2014, pack: 'f14', file: 'models/f14_williams.glb?v=79', desc: 'Season 2014 · Williams Martini Racing, putih dan biru', mb: 2.3, color: '#2f5db8' },
  { id: 'f14_forceindia', name: 'Force India VJM07', year: 2014, pack: 'f14', file: 'models/f14_forceindia.glb?v=79', desc: 'Season 2014 · Sahara Force India, perak dan oranye', mb: 2.7, color: '#ee8a2a' },
  { id: 'f14_lotus', name: 'Lotus E22', year: 2014, pack: 'f14', file: 'models/f14_lotus.glb?v=79', desc: 'Season 2014 · Lotus F1 Team, hitam dan emas', mb: 2.4, color: '#c9a227' },
  { id: 'f14_tororosso', name: 'Toro Rosso STR9', year: 2014, pack: 'f14', file: 'models/f14_tororosso.glb?v=79', desc: 'Season 2014 · Scuderia Toro Rosso, biru malam', mb: 2.2, color: '#2a3a7a' },
  { id: 'f14_sauber', name: 'Sauber C33', year: 2014, pack: 'f14', file: 'models/f14_sauber.glb?v=79', desc: 'Season 2014 · Sauber F1 Team, abu-abu', mb: 2.6, color: '#7d838b' },
  { id: 'f14_marussia', name: 'Marussia MR03', year: 2014, pack: 'f14', file: 'models/f14_marussia.glb?v=79', desc: 'Season 2014 · Marussia F1 Team, merah-hitam', mb: 2.3, color: '#b0304f' },
  { id: 'f14_caterham', name: 'Caterham CT05', year: 2014, pack: 'f14', file: 'models/f14_caterham.glb?v=79', desc: 'Season 2014 · Caterham F1 Team, hijau', mb: 3.5, color: '#0b7a3f' },
  // ---- v13: PACK "SEASON 2013" (11 tim, era V8 terakhir). Fisika, roda berputar/berbelok, dan suspensi sama dengan mobil lain.
  { id: 'f13_mercedes', name: 'Mercedes F1 W04', year: 2013, pack: 'f13', file: 'models/f13_mercedes.glb?v=79', desc: 'Season 2013 · Mercedes AMG Petronas, perak dan teal', mb: 2.0, color: '#00c8b4' },
  { id: 'f13_redbull', name: 'Red Bull RB9', year: 2013, pack: 'f13', file: 'models/f13_redbull.glb?v=79', desc: 'Season 2013 · Infiniti Red Bull Racing, biru tua, juara dunia 2013', mb: 2.0, color: '#1b2a5c' },
  { id: 'f13_ferrari', name: 'Ferrari F138', year: 2013, pack: 'f13', file: 'models/f13_ferrari.glb?v=79', desc: 'Season 2013 · Scuderia Ferrari, rosso corsa', mb: 1.9, color: '#c4302b' },
  { id: 'f13_mclaren', name: 'McLaren MP4-28', year: 2013, pack: 'f13', file: 'models/f13_mclaren.glb?v=79', desc: 'Season 2013 · Vodafone McLaren Mercedes, perak', mb: 1.9, color: '#9aa0a6' },
  { id: 'f13_williams', name: 'Williams FW35', year: 2013, pack: 'f13', file: 'models/f13_williams.glb?v=79', desc: 'Season 2013 · Williams F1 Team, putih dan biru', mb: 1.9, color: '#2f5db8' },
  { id: 'f13_forceindia', name: 'Force India VJM06', year: 2013, pack: 'f13', file: 'models/f13_forceindia.glb?v=79', desc: 'Season 2013 · Sahara Force India, putih dan oranye', mb: 1.9, color: '#ee8a2a' },
  { id: 'f13_lotus', name: 'Lotus E21', year: 2013, pack: 'f13', file: 'models/f13_lotus.glb?v=79', desc: 'Season 2013 · Lotus F1 Team, hitam dan emas', mb: 2.1, color: '#c9a227' },
  { id: 'f13_tororosso', name: 'Toro Rosso STR8', year: 2013, pack: 'f13', file: 'models/f13_tororosso.glb?v=79', desc: 'Season 2013 · Scuderia Toro Rosso, biru malam', mb: 2.0, color: '#2a3a7a' },
  { id: 'f13_sauber', name: 'Sauber C32', year: 2013, pack: 'f13', file: 'models/f13_sauber.glb?v=79', desc: 'Season 2013 · Sauber F1 Team, abu-abu', mb: 1.9, color: '#7d838b' },
  { id: 'f13_marussia', name: 'Marussia MR02', year: 2013, pack: 'f13', file: 'models/f13_marussia.glb?v=79', desc: 'Season 2013 · Marussia F1 Team, merah-hitam', mb: 1.9, color: '#b0304f' },
  { id: 'f13_caterham', name: 'Caterham CT03', year: 2013, pack: 'f13', file: 'models/f13_caterham.glb?v=79', desc: 'Season 2013 · Caterham F1 Team, hijau', mb: 2.0, color: '#0b7a3f' },
  // ---- v14: PACK "SEASON 2010" (11 tim, era V8 dengan ban lebar & tanpa KERS). Fisika, roda berputar/berbelok, dan suspensi sama dengan mobil lain.
  { id: 'f10_ferrari', name: 'Ferrari F10', year: 2010, pack: 'f10', file: 'models/f10_ferrari.glb?v=79', desc: 'Season 2010 · Scuderia Ferrari, rosso corsa, Alonso dan Massa', mb: 2.1, color: '#c4302b' },
  { id: 'f10_redbull', name: 'Red Bull RB6', year: 2010, pack: 'f10', file: 'models/f10_redbull.glb?v=79', desc: 'Season 2010 · Red Bull Racing, biru tua, juara dunia 2010', mb: 2.1, color: '#1b2a5c' },
  { id: 'f10_mclaren', name: 'McLaren MP4-25', year: 2010, pack: 'f10', file: 'models/f10_mclaren.glb?v=79', desc: 'Season 2010 · Vodafone McLaren Mercedes, perak dan merah', mb: 2.1, color: '#9aa0a6' },
  { id: 'f10_williams', name: 'Williams FW32', year: 2010, pack: 'f10', file: 'models/f10_williams.glb?v=79', desc: 'Season 2010 · AT&T Williams, putih dan biru', mb: 2.1, color: '#2f5db8' },
  { id: 'f10_forceindia', name: 'Force India VJM03', year: 2010, pack: 'f10', file: 'models/f10_forceindia.glb?v=79', desc: 'Season 2010 · Force India F1 Team, putih, oranye dan hijau', mb: 2.1, color: '#ee8a2a' },
  { id: 'f10_renault', name: 'Renault R30', year: 2010, pack: 'f10', file: 'models/f10_renault.glb?v=79', desc: 'Season 2010 · Renault F1 Team, hitam dan kuning', mb: 2.1, color: '#f2c500' },
  { id: 'f10_tororosso', name: 'Toro Rosso STR5', year: 2010, pack: 'f10', file: 'models/f10_tororosso.glb?v=79', desc: 'Season 2010 · Scuderia Toro Rosso, biru malam', mb: 2.1, color: '#2a3a7a' },
  { id: 'f10_sauber', name: 'Sauber C29', year: 2010, pack: 'f10', file: 'models/f10_sauber.glb?v=79', desc: 'Season 2010 · BMW Sauber diganti Sauber F1 Team, abu-abu dan putih', mb: 2.1, color: '#8a8f96' },
  { id: 'f10_lotus', name: 'Lotus T127', year: 2010, pack: 'f10', file: 'models/f10_lotus.glb?v=79', desc: 'Season 2010 · Lotus Racing, hijau dan kuning', mb: 2.1, color: '#0b7a3f' },
  { id: 'f10_hispania', name: 'Hispania F110', year: 2010, pack: 'f10', file: 'models/f10_hispania.glb?v=79', desc: 'Season 2010 · Hispania Racing Team, putih dan merah', mb: 2.1, color: '#9c2a3a' },
  { id: 'f10_virgin', name: 'Virgin VR-01', year: 2010, pack: 'f10', file: 'models/f10_virgin.glb?v=79', desc: 'Season 2010 · Virgin Racing, merah dan hitam', mb: 2.1, color: '#d1262c' },
];
CARS.push(...CLASS_CARS); // v140: mobil Le Mans + DTM/GT3
export const isSpecial = c => c.pack === 'f10' || c.pack === 'f13' || c.pack === 'f14'; // v14: + Season 2010; v13: mobil milik pack spesial (Season 2013 / Season 2014)
export const PACKS = [{ id: 'all', name: 'SEMUA MOBIL', short: 'SEMUA' }, { id: 'special', name: 'SPECIAL SEASON', short: 'SPECIAL', special: true, blurb: 'Special · 33 mobil' }, { id: 'f14', name: 'SEASON 2014', short: '2014', special: true, blurb: '2014 · 11 tim' }, { id: 'f13', name: 'SEASON 2013', short: '2013', special: true, blurb: '2013 · 11 tim' }, { id: 'f10', name: 'SEASON 2010', short: '2010', special: true, blurb: '2010 · 11 tim' }, { id: 'f20', name: 'SEASON 2019-2021', short: '2020', blurb: '2019-2021 · 14 mobil' }, { id: 'f02', name: 'SEASON 2002', short: '2002', blurb: '2002 · 10 mobil' }, { id: 'f05', name: 'SEASON 2005', short: '2005', blurb: '2005 · 10 mobil' }, { id: 'f08', name: 'SEASON 2008-2009', short: '2008', blurb: '2008-2009 · 10 mobil' }, { id: 'f18', name: 'SEASON 2015-2018', short: '2018', blurb: '2015-2018 · 4 mobil' }, { id: 'f26', name: 'SEASON 2026', short: '2026', blurb: '2026 · 7 mobil' }, { id: 'f70', name: 'SEASON 1972-1983', short: '1970', blurb: '1972-1983 · 10 mobil' }, { id: 'f90', name: 'SEASON 1986-1998', short: '1990', blurb: '1986-1998 · 10 mobil' }];
export const inPack = (c, pk) => pk === 'all' || (pk === 'special' ? isSpecial(c) : c.pack === pk);
const loader = new GLTFLoader(), cache = new Map(); export const ready = new Map();
export const carQuality = { paint: false, coat: false }; // true = cat mobil berlapis clearcoat (gfx tinggi/ultra), berlaku untuk model yang dimuat setelahnya
function tame(m) { // v4.5: glTF tanpa metallicFactor = 1.0 (logam penuh) -> bodi jadi cermin/transparan. Batasi logam pada bagian non-krom.
  try { if (m && m.isMeshStandardMaterial) { const n = (m.name || '').toLowerCase(); if (m.metalness > 0.7 && !/chrome|disc|hub|mirror/.test(n)) m.metalness = 0.7; if (m.transparent && !/glass/.test(n) && m.opacity >= 0.99 && !m.alphaMap && m.map && m.map.format !== THREE.RGBAFormat) m.transparent = false; } } catch (e) { } return m; }
function upgradeMat(m) { try { if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.transparent || m.alphaTest > 0 || m.alphaMap || m.roughness > 0.65) { if (m.isMeshStandardMaterial) m.envMapIntensity = 1.15; return m; }
    const p = new THREE.MeshPhysicalMaterial({ color: m.color, map: m.map, normalMap: m.normalMap, roughness: m.roughness, metalness: m.metalness, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, aoMap: m.aoMap, emissive: m.emissive, emissiveMap: m.emissiveMap, side: m.side, clearcoat: 0.8, clearcoatRoughness: 0.06 });
    if (m.normalScale) p.normalScale.copy(m.normalScale); p.name = m.name; p.envMapIntensity = 1.25; return p; } catch (e) { return m; } }

// v4.5b/v4.6: material polos untuk model hasil normalize45 (v4.6: rb21, rb22, mcl40=MCL39, amr23 diganti GLB baru) (tanpa peta normal & clearcoat) -- jalur render paling aman di GPU HP.
// Diagnosa: buka http://localhost:8080/?mat=basic (tanpa pencahayaan sama sekali) atau ?mat=std (jalur lama).
const SAFE = new Set(['mac26', 'rb22', 'mcl40', 'rb21', 'amr23', 'sf19', ...CARS.filter(isSpecial).map(c => c.id), ...CARS.filter(c => c.v39 || c.v41 || c.v42 || c.pack === 'f20').map(c => c.id), 'f2002', 'a521d', 'at04', 'a523', 'amr25']), MATMODE = (new URLSearchParams(location.search)).get('mat') || 'safe';
function safeMat(m) { try {
  if (!m || !m.isMeshStandardMaterial) return m; const gl = /glass/i.test(m.name || '');
  const o = { map: m.map || null, color: m.color ? m.color.clone() : new THREE.Color(0xffffff), side: THREE.DoubleSide, transparent: !!m.transparent, opacity: m.opacity, alphaTest: m.alphaTest || 0, depthWrite: m.depthWrite };
  if (MATMODE === 'basic') return Object.assign(new THREE.MeshBasicMaterial(o), { name: m.name });
  const p = new THREE.MeshStandardMaterial(Object.assign(o, { roughness: Math.max(0.12, m.roughness), metalness: Math.min(m.metalness, gl ? 0 : 0.7), envMapIntensity: 1 })); p.name = m.name; return p;
} catch (e) { return m; } }
// v7 "Autentik": cat bodi mendapat lapisan clearcoat (MeshPhysicalMaterial polos: tanpa peta tambahan). Model yang sudah dimuat diganti di tempat dan bisa dikembalikan.
const COATRX = /paint|chass?is|body_baked|^main$/i;
function coatOf(m) { if (!m || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.transparent || m.alphaTest > 0 || !m.map || !COATRX.test(m.name || '') || m.metalness > .45) return null;
  const p = new THREE.MeshPhysicalMaterial({ map: m.map, color: m.color.clone(), roughness: Math.min(m.roughness, .3), metalness: m.metalness, side: m.side, clearcoat: .6, clearcoatRoughness: .04, envMapIntensity: 1.2 }); p.name = m.name; return p; }
export function setCoat(on) { if (carQuality.coat === on) return; carQuality.coat = on;
  ready.forEach(sc => sc.traverse(o => { if (!o.isMesh) return; const arr = Array.isArray(o.material) ? o.material : [o.material];
    if (on) { const n = arr.map(m => coatOf(m) || m); if (n.some((m, i) => m !== arr[i])) { o.userData.stdMat = o.material; o.material = Array.isArray(o.material) ? n : n[0]; } }
    else if (o.userData.stdMat) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.isMeshPhysicalMaterial) m.dispose(); }); o.material = o.userData.stdMat; o.userData.stdMat = null; } })); }
// ---- v22: DRIVER di semua mobil. Satu model (Senna, models/driver_senna.glb) dibagi ke semua mobil: geometri & material dipakai bersama, tiap mobil hanya clone graf node-nya.
// Mobil detail: kepala + jas + lengan asli model dgn IK ke setir dan animasi (tangan ikut setir, kepala menoleh) (pemain/pratinjau: kepala 12 rb segitiga + rambut; rival: kepala 3 rb segitiga tanpa rambut). Proxy jauh: kepala/badan prosedural 1 mesh. Bila GLB gagal dimuat, mobil tetap jalan tanpa driver.
// v47: 41 driver (+18 karakter baru, tools/v47). v26: 29 driver (v25 dikurangi Gintoki/Kana/Sullivan + 12 karakter baru, tools/v26). v25: 20 driver (4 dari v24 + 16 karakter baru, tools/v25/build_drivers25.py). v24: 4 driver (senna, furina, cj, opera). Senna = model lama; tiga lainnya dibuat oleh tools/v24/build_drivers.py dengan struktur sama + extras (L1/L2 panjang ruas lengan, lod 'hi'/'lo').
const DRIVER_BASE = ['senna', 'furina', 'cj', 'opera', 'isagi', 'itachi', 'nagi', 'trump', 'mrbeast', 'jotaro', 'dio', 'windah', 'leon', 'mavis', 'godzilla', 'luffy', 'naruto', 'burnice', 'ronaldo', 'miles', 'messi', 'spiderman', 'tom', 'agnes', 'daiwa', 'goldcity', 'oguri', 'rudolf', 'tamamo', 'teio', 'uma', 'mita', 'arlecchino', 'hutao', 'fufu', 'eren', 'hinata', 'pinkguard', 'gojo', 'nobara', 'yuji', 'alya', 'mikasa', 'okarun', 'six', 'wednesday', 'chunli', 'kratos', 'haruhi', 'zelda', 'kakashi', 'asuka', 'ezio', 'hilda', 'cena', 'milesm', 'narutosage', 'tifa', 'ruby', 'anby', 'angelac', 'belle', 'grace', 'hayabusa', 'jin', 'melissa', 'zilong', 'fanny', 'lancelot', 'lieh', 'saitama', 'link', 'megumin', 'rei', 'genos', 'ichigo', 'nelliel', 'zoro', 'rukia', 'ace', 'cloud', 'himiko', 'robin', 'sanji', 'deadpool', 'josephold', 'joseph', 'leone', 'march', 'michael', 'avdol', 'rangiku', 'sparxie', 'svetljachok', 'yoruichi', 'kira'];
export const DRIVER_IDS = [...DRIVER_BASE, ...D2.map(d => d.id)];
export const AI_DRIVER_IDS = [...DRIVER_BASE, ...D2.filter(d => d.ai).map(d => d.id)]; // lawan AI hanya memakai model ringan supaya HP kuat
const DRIVER_FILES = Object.fromEntries(DRIVER_IDS.map(id => [id, 'models/driver_' + id + '.glb?v=79'])); // v26: 29 driver (v25 dikurangi Gintoki/Kana/Sullivan + 12 karakter baru, tools/v26). v25: 20 driver; dimuat malas (senna = cadangan, sisanya saat dipilih / dipakai lawan)
const driverSrcs = {}, driverPs = {};
function loadOne(id) {
  if (D2_BY[id] && !driverPs[id]) driverPs[id] = loadCockpit(id).then(sc => (driverSrcs[id] = sc)).catch(e => { console.warn('driver ' + id + ' gagal dimuat:', e); delete driverPs[id]; return null; });
  if (!driverPs[id]) driverPs[id] = new Promise(res => { try { loader.load(DRIVER_FILES[id], g => { try { g.scene.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(safeMat) : safeMat(o.material); o.castShadow = o.name !== 'hair'; o.receiveShadow = false; } }); driverSrcs[id] = g.scene; } catch (e) { console.warn('driver ' + id + ':', e); } res(driverSrcs[id] || null); }, undefined, e => { console.warn('driver ' + id + ' gagal dimuat:', e); res(null); }); } catch (e) { console.warn('driver ' + id + ':', e); res(null); } });
  return driverPs[id]; }
let wantDrv = null; export const preferDriver = id => { wantDrv = id || null; return id ? loadOne(id) : null; }; // v25: driver pilihan pemain ikut ditunggu loadModel
export function loadDriver(id) { return id ? loadOne(id) : loadOne('senna'); } // v25: tanpa id = hanya cadangan (senna); jangan muat semua model sekaligus
export const hasDriver = id => id ? !!driverSrcs[id] : DRIVER_IDS.some(k => !!driverSrcs[k]);
export const driverSource = id => driverSrcs[id] || null;
const _sph = new THREE.SphereGeometry(1, 10, 8), _box = new THREE.BoxGeometry(1, 1, 1), SLEEVE = new THREE.Color(0xa81f27), SKIN = new THREE.Color(0xd7a07a), HAIR = new THREE.Color(0x2a1a12);
const drvMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 });
function paint(g, col) { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
// v22b: lengan ASLI model (lengan jas + sarung tangan), 2 ruas rigid per sisi (upperP/N = bahu->siku, foreP/N = siku->tangan), digerakkan IK 2 tulang ke setir.
// Animasi: tangan ikut memutar setir (sudut sama dgn mesh STEER), kepala menoleh ke arah tikungan, getar kecil saat melaju.
let WHEEL_GRIP = 0.12, ARM_SC = 1.15, ARM_L1 = 0.28 * ARM_SC, ARM_L2 = 0.30 * ARM_SC, GRIP = 0.12, _ikd = new THREE.Vector3(), _ikp = new THREE.Vector3(), _ikE = new THREE.Vector3(), _ikH = new THREE.Vector3(), _ikt = new THREE.Vector3(), _wq = new THREE.Quaternion(), _tq = new THREE.Quaternion();
function ikArm(a, H) { const S = a.S, L1 = a.L1, L2 = a.L2, d = _ikd.subVectors(H, S), len = Math.min(Math.max(d.length(), 0.08), L1 + L2 - 1e-3); d.normalize();
  const ca = Math.max(-1, Math.min(1, (L1 * L1 + len * len - L2 * L2) / (2 * L1 * len))), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
  _ikp.set(a.sgn * 0.6, -1, -0.2); _ikp.addScaledVector(d, -_ikp.dot(d)).normalize(); // siku mengarah ke bawah dan keluar
  _ikE.copy(S).addScaledVector(d, L1 * ca).addScaledVector(_ikp, L1 * sa); _ikH.copy(S).addScaledVector(d, len);
  a.up.quaternion.setFromUnitVectors(a.ax, _ikt.subVectors(_ikE, S).normalize()); a.fo.position.copy(_ikE); a.fo.quaternion.setFromUnitVectors(a.ax, _ikt.subVectors(_ikH, _ikE).normalize()); if (a.tw) a.fo.quaternion.multiply(_tq.setFromAxisAngle(a.ax, a.tw)); }
// ---- v28: ANIMASI PEMBALAP. Badan condong ke tikungan (roll) dan maju saat rem / mundur saat gas (pitch) dengan pivot di pinggul; kepala menahan G (spring, tidak ikut miring penuh),
// goyang di kerb, tersentak saat menabrak; satu tangan terangkat sebentar saat pindah gigi (bergantian kiri/kanan); saat finis kedua tangan bergantian mengepal ke atas (v.mood = 1).
// Tangan tetap menggenggam setir: target IK dihitung di ruang parent lalu diubah ke ruang lokal driver yang sudah berputar.
const _eu = new THREE.Euler(), _pv = new THREE.Vector3(), _hl = new THREE.Vector3(), _sh = new THREE.Vector3(), _iq = new THREE.Quaternion(), PIV = new THREE.Vector3(0, -0.5, -0.1), _cl = (x, a) => Math.max(-a, Math.min(a, x));
function makeRig(d, wheel, big, ud = {}) { const L1b = ud.L1 || 0.28, L2b = ud.L2 || 0.30, baked = !!ud.L1, headG = d.getObjectByName('headG'), arms = [], ds = d.scale.x || 1, wc = wheel.clone().sub(d.position).divideScalar(ds), gp = big ? WHEEL_GRIP : GRIP, base = d.position.clone(), Wp = wheel.clone();
  for (const [sd, sgn] of [['P', 1], ['N', -1]]) { const up = d.getObjectByName('upper' + sd), fo = d.getObjectByName('fore' + sd); if (!up || !fo) continue; const S = up.position.clone(); let sc = baked ? 1 : ARM_SC;
    if ((big || baked) && ds > 0.999) { const reach = S.distanceTo(new THREE.Vector3(sgn * gp, 0, 0).add(wc)) + 0.07; sc = Math.min(1.55 / ds, Math.max(baked ? 1 : ARM_SC, reach / ((L1b + L2b) * 0.97))); }
    up.scale.setScalar(sc); fo.scale.setScalar(sc); arms.push({ up, fo, sgn, S, ax: new THREE.Vector3(sgn, 0, 0), H: new THREE.Vector3(), Hs: new THREE.Vector3(), init: false, L1: L1b * sc, L2: L2b * sc, tw: 0 }); }
  // v28b: gerak tidak kaku: roll/pitch badan memakai spring-damper (sedikit overshoot), tangan mengikuti dengan lag 25 ms, napas, kepala mengantisipasi tikungan (yaw rate) dan menoleh santai saat diam
  let hy = 0, hr = 0, tt = 0, lk = 1e9, act = 0, lr = 0, lrv = 0, lp = 0, lpv = 0, fl = 0, lhit = 0, lg = -1, shT = 9, shSide = 1, mo = 0;
  let gw = 0, gnm = '', gsd = 1, gt = 0, gHy = 0, gHr = 0; // v33: gestur tambahan (v.gest = {name, side}): melambai, tinju ke lawan, jempol, tunjuk, sapu visor, ketuk helm, regang leher, angkat tangan
  return (c, dt, mood = 0, gl = 0, sa, gs) => { tt += dt; { const on = gs && gs.name && !mood ? 1 : 0; if (on && gs.name !== gnm) { gnm = gs.name; gt = 0; } gsd = gs && gs.side ? gs.side : 1; gt += dt; gw += (on - gw) * Math.min(1, dt * 7); if (gw < 0.002 && !on) { gw = 0; gnm = ''; } gHy = gHr = 0; if (gw > 0.01) { const n = gnm; if (n === 'neck') { gHr = Math.sin(gt * 2.4) * 0.35 * gw; gHy = Math.sin(gt * 1.3) * 0.3 * gw; } else if (n === 'fist' || n === 'point') gHy = gsd * 0.7 * gw; else if (n === 'wave') gHy = gsd * 0.35 * gw + Math.sin(gt * 3) * 0.1 * gw; else if (n === 'thumb') gHy = gsd * 0.5 * gw; } } const h = Math.min(dt, 1 / 30), ang = sa !== undefined ? sa : -c.delta / 0.3 * 1.5, ay = c.ay || 0, ax = c.ax || 0, k6 = Math.min(1, dt * 6), spd = c.speed || 0, sp = Math.min(1, spd / 60), idl = Math.max(0, 1 - spd / 8);
    const W2 = 130, Z2 = 2 * 0.8 * Math.sqrt(W2); lrv += ((_cl(ay * 0.0026, 0.09) - lr) * W2 - lrv * Z2) * h; lr += lrv * h; lpv += ((_cl(-ax * 0.0016, 0.06) - lp) * W2 - lpv * Z2) * h; lp += lpv * h; mo += (mood - mo) * Math.min(1, dt * 3);
    if (c.gear !== lg) { if (lg > 0) { shT = 0; shSide = -shSide; } lg = c.gear; } shT += dt; const lift = shT < 0.32 ? Math.sin(Math.PI * shT / 0.32) ** 2 * 0.04 : 0;
    if (c.hit && !lhit) fl = 1; lhit = c.hit || 0; fl *= Math.exp(-dt * 5); const kb = c.kerb || 0, shake = kb ? (Math.sin(tt * 83) + Math.sin(tt * 57)) * 0.5 * kb : 0, br = Math.sin(tt * 1.7);
    _eu.set(lp + mo * 0.05 * Math.sin(tt * 3) + br * 0.004, hy * 0.18, lr + mo * 0.06 * Math.sin(tt * 2.5)); d.quaternion.setFromEuler(_eu);
    d.position.copy(base).add(PIV).sub(_pv.copy(PIV).applyQuaternion(d.quaternion)); d.position.y += mo * Math.abs(Math.sin(tt * 5)) * 0.03 + shake * 0.0015 + br * 0.0018;
    const key = ang * 1000 + lr * 7000 + lp * 13000 + lift * 900 + mo * 300 + br * 4 + hy * 500; if (Math.abs(key - lk) > 0.02) act = 0.4; lk = key; act -= dt;
    if (dt === 0 || act > 0 || mo > 0.01 || shake || gw > 0.01) { _wq.setFromAxisAngle(STEER_AXIS, ang); _iq.copy(d.quaternion).invert(); const tw = _cl(ang * 0.5, 0.9), kh = 1 - Math.exp(-dt * 40);
      for (const a of arms) { _hl.set(a.sgn * gp, 0, 0).applyQuaternion(_wq).add(Wp); if (a.sgn === shSide && lift > 0) { _hl.y += lift; _hl.z -= lift * 0.6; } _hl.sub(d.position).applyQuaternion(_iq).divideScalar(ds);
        if (mo > 0.01) { _sh.set(a.sgn * 0.2, 0.62 + 0.08 * Math.sin(tt * 8 + (a.sgn > 0 ? 0 : Math.PI)), 0.05).add(a.S); _hl.lerp(_sh, mo); }
        if (gw > 0.01 && a.sgn === gsd) { const n = gnm, sg = a.sgn; if (n === 'wave') _sh.set(sg * 0.22 + Math.sin(gt * 9) * 0.07, 0.7, 0.08); else if (n === 'fist') _sh.set(sg * 0.2, 0.58 + Math.sin(gt * 14) * 0.05, 0.25); else if (n === 'thumb') _sh.set(sg * 0.18, 0.38, 0.5); else if (n === 'point') _sh.set(sg * 0.5, 0.32, 0.55); else if (n === 'visor') _sh.set(sg * 0.04 + Math.sin(gt * 7) * 0.05, 0.45, 0.2); else if (n === 'tap') _sh.set(sg * 0.1, 0.5 + Math.abs(Math.sin(gt * 6)) * 0.04, 0.14); else if (n === 'raise') _sh.set(sg * 0.12, 0.74, 0.04); else _sh.copy(_hl).sub(a.S); if (n !== 'neck') { _sh.add(a.S); _hl.lerp(_sh, gw); } }
        if (!a.init || dt === 0) { a.Hs.copy(_hl); a.init = true; } else a.Hs.lerp(_hl, kh); a.tw = tw * (1 - mo); a.H.copy(a.Hs); ikArm(a, a.H); } }
    if (headG) { const k = Math.min(1, dt * 8); hy += (_cl(c.delta * 1.2 + (c.r || 0) * 0.35 + gl, 0.95) * (1 - mo) + mo * Math.sin(tt * 2) * 0.5 + idl * Math.sin(tt * 0.45) * 0.22 - hy) * k; hr += (-lr * 0.7 - hr) * Math.min(1, dt * 5);
      headG.rotation.set(-lp * 0.5 + _cl(-ax * 0.001, 0.05) - mo * 0.15 - fl * 0.3 + Math.sin(tt * 37) * 0.004 * sp + idl * Math.sin(tt * 0.31) * 0.05, hy + gHy, hr + shake * 0.003 + gHr); if (ud.hk) { headG.rotation.x *= ud.hk; headG.rotation.y *= ud.hk; headG.rotation.z *= ud.hk; } } }; }
// ---- v28: jari memegang setir untuk SEMUA karakter. Tangan driver adalah mesh kaku (jari terbuka), jadi cincin jari berwarna sarung tangan driver ditempel ke grip setir
// (ikut berputar bersama setir): 4 jari + ibu jari melingkari grip. Warna diambil dari bagian ujung lengan bawah (mesh yang paling jauh dari siku).
const _fgCache = new Map(); let _fgGeo = null, _fgLo = null;
function fingerGeo(lite) { if (lite ? _fgLo : _fgGeo) return lite ? _fgLo : _fgGeo; const parts = [], seg = lite ? [5, 9] : [6, 14], ys = lite ? [-0.012, 0.012] : [-0.027, -0.0105, 0.006, 0.0225];
  for (const sgn of [1, -1]) { for (const y of ys) { const g = new THREE.TorusGeometry(0.021, 0.0075, seg[0], seg[1]); g.rotateX(Math.PI / 2); g.scale(1.07, 1, 0.9); g.translate(sgn * 0.123, y, 0.005); parts.push(g); }
    if (!lite) { const t = new THREE.TorusGeometry(0.019, 0.0085, 6, 12); t.rotateX(Math.PI / 2); t.rotateZ(sgn * 0.5); t.scale(1.07, 1, 0.9); t.translate(sgn * 0.123, 0.044, 0.005); parts.push(t); } }
  const geo = mergeGeometries(parts.map(g => { const n = g.toNonIndexed(); n.deleteAttribute('uv'); return n; })); if (lite) _fgLo = geo; else _fgGeo = geo; return geo; }
function gloveColor(drvG) { const fo = drvG.getObjectByName('foreP'); let best = null, bx = -1; if (fo) fo.traverse(o => { if (!o.isMesh) return; const bb = o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox); const mx = Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x)); if (mx > bx) { bx = mx; best = o; } });
  const col = new THREE.Color(0.85, 0.85, 0.85); if (!best) return col; const mt = Array.isArray(best.material) ? best.material[0] : best.material; if (!mt) return col; if (mt.color) col.copy(mt.color);
  if (mt.map && mt.map.image) { try { let a = _fgCache.get(mt.map.uuid); if (!a) { const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d'); cx.drawImage(mt.map.image, 0, 0, 1, 1); const p = cx.getImageData(0, 0, 1, 1).data; a = new THREE.Color().setRGB(p[0] / 255, p[1] / 255, p[2] / 255, THREE.SRGBColorSpace); _fgCache.set(mt.map.uuid, a); } col.multiply(a); } catch (e) { /* tekstur belum siap / lintas-origin: pakai warna dasar */ } }
  return col; }
function addFingers(rot, drvG, lite) { const col = gloveColor(drvG), key = col.getHexString(); let mat = _fgCache.get('m' + key); if (!mat) { mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.65, metalness: 0.05 }); _fgCache.set('m' + key, mat); }
  const mesh = new THREE.Mesh(fingerGeo(lite), mat); mesh.name = 'fingers'; mesh.castShadow = false; rot.add(mesh); }
// v145: driver di dalam mobil Le Mans/DTM: ukuran maks. 50%, lalu diturunkan/dikecilkan per mobil supaya kepala+topi tidak menembus atap (tinggi atap tiap mobil = CLASS_ROOF, dihitung offline dari geometri GLB). Model podium berbeda, tidak terpengaruh.
function fitDriver(d, nm) { let ht = 0.4; try { const g = d.parent; g.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(d).applyMatrix4(g.matrixWorld.clone().invert()), h = bb.max.y - d.position.y; if (h > 0.12 && h < 1.5) ht = h; } catch (e) { }
  let s = 0.5; const roof = CLASS_ROOF[nm]; if (roof != null) { const allowed = roof - 0.05 - d.position.y, need = ht * s - allowed; if (need > 0) { const drop = Math.min(need, 0.16); d.position.y -= drop; s = Math.min(s, Math.max(0.3, (allowed + drop) / ht)); } }
  d.scale.setScalar(s); }
function addDriver(inner, m, eye, wheel, lite, big, drv) { // inner = grup pembawa model; driver sengaja TIDAK ditempel ke m (m bisa model bersama di cache `ready`)
  const driverSrc = driverSrcs[drv] || driverSrcs.senna; if (!driverSrc) return null;
  try { const g = new THREE.Group(); g.name = 'driver'; g.position.copy(m.position); g.quaternion.copy(m.quaternion); g.scale.copy(m.scale);
    const d = driverSrc.clone(true); d.position.copy(eye); d.position.y -= 0.01; g.add(d);
    const kill = []; d.traverse(o => { const l = o.userData && o.userData.lod; if (l && (lite ? l === 'hi' : l === 'lo')) kill.push(o); }); // v24: driver hasil bake: LOD lewat extras.lod
    if (kill.length) kill.forEach(o => o.parent && o.parent.remove(o)); else for (const nm of lite ? ['hair', 'head', 'logo_shoulder'] : ['head_lo']) { const h = d.getObjectByName(nm); if (h && h.parent) h.parent.remove(h); } // rival: kepala 3 rb segitiga tanpa rambut; pemain/pratinjau: kepala 12 rb + rambut
    try { const cu = (m.getObjectByName('car') || {}).userData || {}, nm = cu.model; if (nm && /^(lm|dtm)_/.test(nm)) fitDriver(d, nm); } catch (e) { console.warn('fit driver:', e); }
    try { const rig = makeRig(d, wheel, big, (d.getObjectByName('driver') || d).userData || {}); rig({ delta: 0, speed: 0 }, 0); g.userData.rig = rig; } catch (e) { console.warn('rig driver:', e); }
    inner.add(g); return g; } catch (e) { console.warn('driver:', e); return null; } }
let proxyDrvGeo = null;
function proxyDriver() { if (!proxyDrvGeo) { const P = [paint(_sph.clone().scale(0.105, 0.115, 0.115).translate(0, 0, 0.02), SKIN), paint(_sph.clone().scale(0.112, 0.1, 0.112).translate(0, 0.035, -0.02), HAIR), paint(_box.clone().scale(0.42, 0.4, 0.2).translate(0, -0.3, -0.1), SLEEVE)]; proxyDrvGeo = mergeGeometries(P); }
  const mesh = new THREE.Mesh(proxyDrvGeo, drvMat); mesh.name = 'driver'; mesh.castShadow = false; return mesh; }

export function loadModel(id, onProgress) {
  if (!cache.has(id)) { const c = CARS.find(x => x.id === id); cache.set(id, new Promise((res, rej) => loader.load(c.file, g => { g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (SAFE.has(id) && MATMODE !== 'std') { o.material = Array.isArray(o.material) ? o.material.map(safeMat) : safeMat(o.material); o.frustumCulled = false; if (carQuality.coat) { const a = Array.isArray(o.material) ? o.material : [o.material], n = a.map(m => coatOf(m) || m); if (n.some((m, i) => m !== a[i])) { o.userData.stdMat = o.material; o.material = Array.isArray(o.material) ? n : n[0]; } } } else { (Array.isArray(o.material) ? o.material : [o.material]).forEach(tame); } if (!(SAFE.has(id) && MATMODE !== 'std') && carQuality.paint) o.material = Array.isArray(o.material) ? o.material.map(upgradeMat) : upgradeMat(o.material); } }); Promise.all([loadDriver(), loadSteer(), wantDrv ? loadDriver(wantDrv) : null]).then(() => { ready.set(id, g.scene); res(g.scene); }); }, e => { if (onProgress && e.total) onProgress(e.loaded / e.total); else if (onProgress) onProgress(Math.min(.95, e.loaded / (c.mb * 1e6))); }, e => { cache.delete(id); rej(e); }))); }
  return cache.get(id);
}
export function unloadModel(id) { const sc = ready.get(id); if (!sc) return; sc.traverse(o => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { Object.values(m).forEach(t => t && t.isTexture && t.dispose()); m.dispose(); }); } }); ready.delete(id); cache.delete(id); }
function hueMat(m, hue) { const c = m.clone(); c.onBeforeCompile = s => { s.uniforms.uHue = { value: hue }; s.fragmentShader = 'uniform float uHue;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float cs = cos(uHue), sn = sin(uHue); vec3 k = vec3(0.57735); diffuseColor.rgb = diffuseColor.rgb * cs + cross(k, diffuseColor.rgb) * sn + k * dot(k, diffuseColor.rgb) * (1.0 - cs); }'); }; c.customProgramCacheKey = () => 'hue' + hue.toFixed(2); return c; }
let shadowTex; function shadowMesh() { if (!shadowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); shadowTex = new THREE.CanvasTexture(c); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 6.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); m.position.y = 0.04; m.renderOrder = 1; return m; }
const STEER_AXIS = new THREE.Vector3(0, -0.34, 0.94).normalize(), K = 2.0;
function finish(root, tilt, model, o) { // shared by detailed visuals and proxies
  const wheels = ['W_FL', 'W_FR', 'W_RL', 'W_RR'].map(n => { const w = model.getObjectByName(n); if (!w) return null; w.rotation.order = 'YXZ'; return { o: w, y0: w.position.y, r: (w.userData && w.userData.r) || 0.33, ang: 0 }; });
  const steer = model.getObjectByName('STEER'); const car = model.getObjectByName('car'), ud = (car && car.userData) || {};
  const v = { root, tilt, model, wheels, steer, eye: new THREE.Vector3(...(ud.eye || [0, 0.9, 0.38])), height: ud.height || 1.15, detailed: !!o.detailed, radius: ud.wheelsRadius || 0.33 };
  v.update = (c, dt) => { root.position.set(c.x, c.gy || 0, c.z); root.rotation.order = 'YXZ'; root.rotation.y = c.psi; root.rotation.x = -(c.tp || 0); root.rotation.z = c.tr || 0;   /* v118: tinggi & kemiringan tanah */ tilt.position.y = P.h + c.hz * K; tilt.rotation.x = c.th * K; tilt.rotation.z = c.ph * K;
    for (let i = 0; i < 4; i++) { const w = wheels[i]; if (!w) continue; w.ang += c.w[i] * P.R / w.r * dt; w.o.rotation.x = w.ang % (Math.PI * 2); w.o.position.y = w.y0 + c.cmp[i] * 1.0; if (i < 2) w.o.rotation.y = c.delta * 1.1; }
    if (steer) steer.quaternion.setFromAxisAngle(STEER_AXIS, -c.delta / 0.3 * 1.5); };
  return v; }
// ---- v23: SETIR PROSEDURAL untuk pack spesial (2010 / 2013 / 2014). Bodi model pack ini satu mesh dengan setir yang menyatu (tidak bisa berputar),
// jadi `tools/patch_wheels.py` menghapus segitiga setir bawaan dari GLB dan menulis posisi setir ke extras `car.steer`; di sini setir F1 baru (satu mesh, warna vertex)
// dipasang di posisi itu dan diputar dengan sudut yang sama seperti mesh STEER mobil lain (dan tangan driver: lihat makeRig). Mobil lain tidak berubah.
const SPECIAL_IDS = new Set(CARS.filter(isSpecial).map(c => c.id)), Z_AXIS = new THREE.Vector3(0, 0, 1);
// v27: setir McLaren dari GLB pengguna (models/steer_mclaren.glb: LOD hi/lo lewat extras.lod, extras gx = jarak genggam). Dipakai SEMUA mobil yang bodinya tanpa node STEER (pack spesial + AMR23/MCL35M/W15). Setir prosedural = cadangan bila GLB gagal dimuat.
let steerSrc = null, steerP = null;
export function loadSteer() { if (!steerP) steerP = new Promise(res => { try { loader.load('models/steer_mclaren.glb?v=79', g => { try { const u = (g.scene.getObjectByName('wheel') || g.scene).userData || {}; if (u.gx) WHEEL_GRIP = u.gx;
      g.scene.traverse(o => { if (o.isMesh) { o.material = o.geometry.attributes.color ? swMat : safeMat(o.material); o.receiveShadow = false; } }); steerSrc = g.scene; } catch (e) { console.warn('setir:', e); } res(steerSrc); }, undefined, e => { console.warn('setir gagal dimuat:', e); res(null); }); } catch (e) { res(null); } }); return steerP; }
function makeLEDs(info) { const N = 9, parts = [], put = (x, col) => { const g = new THREE.BoxGeometry(0.008, 0.006, 0.003).toNonIndexed(); g.translate(x, 0, 0); parts.push(g); };
  for (let i = 0; i < N; i++) put((i - 4) * 0.0105); put(-0.064); const geo = mergeGeometries(parts), n = geo.attributes.position.count, col = new Float32Array(n * 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })); mesh.position.set(0, info.led ? info.led[0] : 0.07, info.led ? info.led[1] : -0.03); let lk = -1, bt = 0;
  const C = [[0.1, 0.9, 0.25], [0.1, 0.9, 0.25], [0.1, 0.9, 0.25], [0.95, 0.12, 0.12], [0.95, 0.12, 0.12], [0.95, 0.12, 0.12], [0.2, 0.45, 1], [0.2, 0.45, 1], [0.2, 0.45, 1], [0.1, 0.9, 0.25]];
  const set = (c, dt) => { bt += dt; const lv = Math.floor(_cl(((c.rpm || 0) - 9000) / 4500, 0, 1) * N), red = (c.rpm || 0) > 13400, blink = red && (bt * 8 | 0) % 2 === 0, key = lv + (blink ? 100 : 0) + (c.drs ? 1000 : 0); if (key === lk) return; lk = key;
    for (let b = 0; b <= N; b++) { const on = b === N ? !!c.drs : (red ? blink : b < lv), cc = on ? (red && b < N ? C[6] : C[b]) : [0.04, 0.04, 0.05]; for (let v = 0; v < 36; v++) { const o = (b * 36 + v) * 3; col[o] = cc[0]; col[o + 1] = cc[1]; col[o + 2] = cc[2]; } } geo.attributes.color.needsUpdate = true; };
  return { mesh, set }; }
let _swGeo = null; const swMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 });
function wheelGeo() { if (_swGeo) return _swGeo;
  const put = (g, col, x = 0, y = 0, z = 0) => paint(g.translate(x, y, z), new THREE.Color(col)), cyl = (r, h, col, x, y, z) => put(new THREE.CylinderGeometry(r, r, h, 10).rotateX(Math.PI / 2), col, x, y, z), box = (w, h, d, col, x, y, z) => put(new THREE.BoxGeometry(w, h, d), col, x, y, z);
  const parts = [box(0.2, 0.125, 0.026, 0x15171b, 0, 0, 0)]; // pelat karbon tengah; sisi pembalap = -Z, kolom setir = +Z
  for (const sg of [-1, 1]) { parts.push(box(0.075, 0.07, 0.03, 0x15171b, sg * 0.12, 0, 0), put(new THREE.CapsuleGeometry(0.026, 0.11, 3, 8), 0x0a0a0c, sg * WHEEL_GRIP, 0, 0.002), box(0.006, 0.07, 0.034, 0xc4141c, sg * (WHEEL_GRIP - 0.028), 0, 0.002)); }
  parts.push(box(0.085, 0.045, 0.004, 0x1d4d7a, 0, 0.012, -0.015)); // layar
  const led = [0x2fd35a, 0x2fd35a, 0x2fd35a, 0xe8262d, 0xe8262d, 0xe8262d, 0x2f7bff, 0x2f7bff, 0x2f7bff]; led.forEach((c, i) => parts.push(box(0.011, 0.008, 0.004, c, (i - 4) * 0.0155, 0.052, -0.0145))); // lampu putaran mesin
  [[-0.07, -0.025, 0xe0262d], [-0.045, -0.04, 0xf2c500], [0.045, -0.04, 0x2fd35a], [0.07, -0.025, 0x2f7bff], [-0.07, 0.03, 0xf2f2f2], [0.07, 0.03, 0xff8a1a]].forEach(([x, y, c]) => parts.push(cyl(0.011, 0.008, c, x, y, -0.017))); // tombol
  parts.push(cyl(0.03, 0.05, 0x2a2d33, 0, 0, 0.035)); // hub quick-release
  _swGeo = mergeGeometries(parts) || paint(new THREE.BoxGeometry(0.34, 0.12, 0.03), new THREE.Color(0x15171b)); return _swGeo; }
function addSteerWheel(inner, m, st, v, lite) { // setir terpisah dari model bersama (cache `ready`), seperti driver; diputar lewat v.update
  const g = new THREE.Group(); g.name = 'steerwheel'; g.position.copy(m.position); g.quaternion.copy(m.quaternion); g.scale.copy(m.scale);
  const sp = new THREE.Group(), rot = new THREE.Group(); sp.position.set(st[0], st[1], st[2]); sp.quaternion.setFromUnitVectors(Z_AXIS, STEER_AXIS);
  let mesh; if (steerSrc) { mesh = steerSrc.clone(true); const kill = []; mesh.traverse(o => { const l = o.userData && o.userData.lod; if (l && (lite ? l === 'hi' : l === 'lo')) kill.push(o); }); kill.forEach(o => o.parent && o.parent.remove(o)); mesh.traverse(o => { if (o.isMesh) o.castShadow = !lite; }); } else { mesh = new THREE.Mesh(wheelGeo(), swMat); mesh.castShadow = !lite; } rot.add(mesh); let led = null; if (!lite && steerSrc) { try { led = makeLEDs((steerSrc.getObjectByName('wheel') || steerSrc).userData || {}); rot.add(led.mesh); } catch (e) { console.warn('led setir:', e); } } sp.add(rot); g.add(sp); inner.add(g); v.steerWheel = rot;
  const u0 = v.update; let sa = 0, sv = 0; v.update = (c, dt) => { u0(c, dt); const tg = -c.delta / 0.3 * 1.5, h = Math.min(dt, 1 / 30); if (dt === 0) { sa = tg; sv = 0; } else { const W = 32; sv += ((tg - sa) * W * W - 2 * W * sv) * h; sa += sv * h; } v._sa = sa; rot.rotation.z = sa; if (led) led.set(c, dt); }; return g; }
// v146: mobil Le Mans/DTM (GLB baru) titik dasarnya tidak selalu pas di dasar ban -> melayang di sirkuit realistis. Ukur dasar ban (W_FL/W_FR/W_RL/W_RR, cadangan: seluruh model) SEKALI per mobil lalu turunkan model sebesar selisihnya. Hanya mobil lm_/dtm_; F1 tidak disentuh. Manual: ?goff=0.05 (meter, + = turun).
const _gOff = new Map(), _goffQ = parseFloat((new URLSearchParams(location.search)).get('goff') || '0') || 0;
function groundOff(m) { try { const car = m.getObjectByName('car'), nm = car && car.userData && car.userData.model; if (!nm || !/^(lm|dtm)_/.test(nm)) return 0; if (_gOff.has(nm)) return _gOff.get(nm) + _goffQ;
    m.updateWorldMatrix(true, true); const inv = m.parent ? m.parent.matrixWorld.clone().invert() : null; let lo = Infinity, n = 0;
    for (const w of ['W_FL', 'W_FR', 'W_RL', 'W_RR']) { const o = m.getObjectByName(w); if (!o) continue; const b = new THREE.Box3().setFromObject(o); if (inv) b.applyMatrix4(inv); if (isFinite(b.min.y)) { lo = Math.min(lo, b.min.y); n++; } }
    if (n < 2) { const b = new THREE.Box3().setFromObject(m); if (inv) b.applyMatrix4(inv); lo = b.min.y; }
    const off = isFinite(lo) && Math.abs(lo) > 0.004 && Math.abs(lo) < 0.6 ? lo : 0; _gOff.set(nm, off); return off + _goffQ; } catch (e) { return 0; } }
export function makeVisual(src, { hue = 0, clone = false, lite = clone, driver = 'senna', livery = null } = {}) {
  const root = new THREE.Group(), tilt = new THREE.Group(), inner = new THREE.Group(), m = (clone || livery) ? src.clone(true) : src; let lvc = null; // livery: {carId,hint,data,quality} -> bodi dicat ulang di salinan (rival/model asli tak tersentuh)
  if (livery) { try { lvc = applyLivery(m, livery); } catch (e) { console.warn('livery:', e); } }
  if (hue) m.traverse(o => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(x => hueMat(x, hue)) : hueMat(o.material, hue); });
  inner.position.y = -P.h - groundOff(m); inner.add(m); tilt.add(inner); root.add(tilt); root.add(shadowMesh());
  const v = finish(root, tilt, m, { detailed: true }); { const car = m.getObjectByName('car'), st = car && car.userData && car.userData.steer, own = !v.steer && !!st; if (own) { try { addSteerWheel(inner, m, st, v, lite); } catch (e) { console.warn('setir:', e); } } v.driver = addDriver(inner, m, v.eye, st ? new THREE.Vector3(...st) : v.eye.clone().add(new THREE.Vector3(0, -0.2, 0.55)), lite, own && !!v.steerWheel, driver); if (v.driver && own && v.steerWheel) { try { addFingers(v.steerWheel, v.driver, lite); } catch (e) { console.warn('jari:', e); } } } if (v.driver && v.driver.userData.rig) { const u0 = v.update, rg = v.driver.userData.rig, dr = v.driver; let fr = 0, ad = 0; v.update = (c, dt) => { u0(c, dt); ad += dt; if (dr.visible && (!lite || v.near !== false || dt === 0 || (++fr & 1) === 0)) { rg(c, ad, v.mood || 0, v.glance || 0, v._sa, v.gest); ad = 0; } else if (!dr.visible) ad = 0; }; } { const u1 = v.update; let vt = 0; v.update = (c, dt) => { u1(c, dt); vt += dt; const kb = c.kerb || 0; if (kb) { tilt.position.y += Math.sin(vt * 90) * 0.0035 * kb; tilt.rotation.z += Math.sin(vt * 71) * 0.002 * kb; } else if ((c.speed || 0) < 4) tilt.position.y += Math.sin(vt * 105) * 0.0012; }; } v.eyeWorld = t => { t.copy(v.eye); m.updateWorldMatrix(true, false); return m.localToWorld(t); }; v.model = m; if (lvc) v.livery = lvc; return v; }
export function makeProxy(hue, num, color) {
  const col = color ? new THREE.Color(color) : new THREE.Color().setHSL((hue / (Math.PI * 2)) % 1, .78, .42), bm = new THREE.MeshStandardMaterial({ color: col, roughness: .35, metalness: .3 }), dark = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .6 }), parts = [];
  const add = (g, x, y, z, rx = 0) => { g.rotateX(rx); g.translate(x, y, z); parts.push(g.index ? g.toNonIndexed() : g); };
  add(new THREE.BoxGeometry(.62, .34, 2.2), 0, .38, .35); add(new THREE.CylinderGeometry(.07, .2, 1.7, 8), 0, .3, 2.05, Math.PI / 2); add(new THREE.BoxGeometry(.5, .5, 1.3), 0, .5, -.8);
  add(new THREE.BoxGeometry(.5, .3, 1.4), .52, .36, -.1); add(new THREE.BoxGeometry(.5, .3, 1.4), -.52, .36, -.1); add(new THREE.BoxGeometry(1.9, .05, .42), 0, .1, 2.85); add(new THREE.BoxGeometry(1.0, .5, .08), 0, .95, -2.0); add(new THREE.BoxGeometry(1.0, .05, .3), 0, 1.15, -2.0);
  add(new THREE.TorusGeometry(.3, .03, 6, 12, Math.PI), 0, .62, .35, 0);
  const body = new THREE.Mesh(mergeGeometries(parts), bm); body.castShadow = true; const model = new THREE.Group(), car = new THREE.Group(); car.name = 'car'; model.add(car); car.add(body);
  [['W_FL', .8, 1.96, .34, .3], ['W_FR', -.8, 1.96, .34, .3], ['W_RL', .8, -1.64, .36, .4], ['W_RR', -.8, -1.64, .36, .4]].forEach(([n, x, z, r, w]) => { const g = new THREE.Group(); g.name = n; g.position.set(x, r, z); g.userData = { r }; g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2), dark)); car.add(g); });
  const root = new THREE.Group(), tilt = new THREE.Group(), inner = new THREE.Group(); inner.position.y = -P.h; inner.add(model); tilt.add(inner); root.add(tilt); root.add(shadowMesh()); const pv = finish(root, tilt, model, { detailed: false }); const pd = proxyDriver(); pd.position.set(0, .8, .27); car.add(pd); pv.driver = pd; return pv; }
