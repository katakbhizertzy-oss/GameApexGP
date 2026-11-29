// APEX GP v33 — LAYAR "BISNIS" karier: Sponsor, Pengembangan (R&D), Fasilitas, Pembalap (atribut), Kontrak. Murni tampilan; semua logika di biz.js / engine.js.
// X = { st, E, B, D, esc, tile, tbl, tname, tc, toast, sfx, persist, render, vp, setTab, ask, CAL }.
const TABS = [['sponsor', '🤝 Sponsor'], ['rnd', '🔬 Pengembangan'], ['fac', '🏭 Fasilitas'], ['attr', '🧠 Pembalap'], ['kontrak', '📝 Kontrak'], ['mobil', '🚗 Mobil']];
const pct = (v, d = 2) => (v >= 1 ? '+' : '') + ((v - 1) * 100).toFixed(d) + '%';
export function renderBiz(X) {
  const { st, B, D, esc, tile } = X, tab = X.vp.btab || 'sponsor';
  if (st.mode !== 'career') return '<h2>Bisnis</h2><div class="cb">Sponsor, pengembangan, dan fasilitas hanya ada di mode Karier Pembalap.</div>';
  const b = B.ensureBiz(st), tid = st.career.teamId, fund = b.fund[tid];
  const head = `<h2>Bisnis · ${esc(X.tname(tid))}</h2><div class="tiles">${tile('DANA TIM', fund)}${tile('KREDITMU', st.career.credits)}${tile('PENDAPATAN MUSIM', b.income.season)}${tile('KEPUASAN SPONSOR', B.activeSponsors(st).length ? Math.round(B.bizSummary(st, X.E.bizH(st)).sat) : '–')}</div><div class="chips">${TABS.map(([id, lb]) => `<div class="chip ${id === tab ? 'on' : ''}" data-act="btab" data-v="${id}">${lb}</div>`).join('')}</div>`;
  return head + ({ sponsor, rnd, fac, attr, kontrak, mobil }[tab] || sponsor)(X, b, tid);
}
function sponsor(X, b) {
  const { st, B, esc } = X, act = B.activeSponsors(st), off = B.offeredSponsors(st), G = B.GOALS;
  const goalText = g => G[g.type].text(g.n, g.k), card = (s, mode) => { const br = B.brand(s.brand), sat = Math.round(b.sat[s.brand] ?? 50), pr = Math.min(100, Math.round(100 * s.progress / s.goal.n));
    return `<div class="cb"><div class="row"><b>${br.ic} ${esc(br.n)}</b><span class="st">${B.TIER_NAME[s.tier]}${s.renewal ? ' · PERPANJANG' : ''}</span></div><div class="sub">${s.perRace} kr/balapan · bonus ${s.bonus} kr · bagianmu ${Math.round(100 * (st.career.contract ? st.career.contract.sponsorShare : 0.25))}% (sisanya ke dana tim)</div><div class="sub">🎯 ${esc(goalText(s.goal))}</div>${mode === 'act' ? `<div class="bar"><i style="width:${pr}%"></i></div><div class="sub">Progres ${Math.min(s.progress, s.goal.n)}/${s.goal.n} · kepuasan ${sat}/100 · sudah dibayar ${s.paid} kr</div><div class="btn sm2" data-act="bdrop" data-v="${s.id}">PUTUS KONTRAK (−reputasi)</div>` : `<div class="grid2"><div class="btn sm2 pri" data-act="bacc" data-v="${s.id}">TERIMA</div><div class="btn sm2" data-act="bdecl" data-v="${s.id}">TOLAK</div></div>`}</div>`; };
  const slots = Object.keys(B.SLOTS).map(t => `${B.TIER_NAME[t]} ${act.filter(x => x.tier === t).length}/${B.SLOTS[t]}`).join(' · ');
  return `<div class="sec2">SPONSOR AKTIF · ${slots}</div>` + (act.length ? act.map(s => card(s, 'act')).join('') : '<div class="cb">Belum ada sponsor aktif. Terima tawaran di bawah — uang masuk tiap balapan dan bonus bila tujuan tercapai.</div>')
    + `<div class="sec2">TAWARAN</div>` + (off.length ? off.map(s => card(s, 'off')).join('') : '<div class="cb">Tidak ada tawaran. Cari sponsor baru, atau naikkan reputasi untuk membuka sponsor utama.</div>') + `<div class="btn sm2" data-act="bseek">🔎 CARI SPONSOR BARU (sekali tiap 3 ronde)</div>`
    + (b.sponsorLog.length ? `<div class="sec2">RIWAYAT</div>` + X.tbl(['Musim', 'Sponsor', 'Tujuan', 'Dibayar'], b.sponsorLog.slice(-8).reverse().map(l => `<tr><td>${l.season}</td><td>${esc(B.brand(l.brand).n)}</td><td>${l.hit ? '<span class="up">✔</span>' : '✖'}</td><td>${l.paid}</td></tr>`)) : '');
}
function rnd(X, b, tid) {
  const { st, B, esc, E } = X, h = E.bizH(st), act = b.rnd.projects.filter(p => p.team === tid), slots = B.projectSlots(st, tid), news = b.news.slice(0, 6);
  const run = act.map(p => { const T = B.proj(p.pid), pr = Math.min(100, Math.round(100 * p.progress / p.need)); return `<div class="cb"><div class="row"><b>${esc(T.name)}</b><span class="st">${p.cat.toUpperCase()} +${T.gain}</span></div><div class="bar"><i style="width:${pr}%"></i></div><div class="sub">Selesai ${pr}% · ${Math.max(0, Math.ceil((p.need - p.progress) / B.speedFor(st, tid, p.cat)))} balapan lagi · risiko gagal ${Math.round(100 * B.riskFor(st, tid, T))}%</div><div class="btn sm2" data-act="bcancel" data-v="${p.uid}">BATALKAN (kembali 25% sisa)</div></div>`; }).join('');
  const list = B.PROJECTS.map(p => { const busy = act.some(x => x.cat === p.cat), lack = b.fund[tid] < p.cost, capped = h.rating(tid, p.cat) >= X.D.RATING_CAP, ok = !busy && !lack && !capped && act.length < slots; return `<div class="cb ${ok ? '' : 'lock'}"><div class="row"><b>${esc(p.name)}</b><span class="sub">${p.cat.toUpperCase()} +${p.gain} · ${p.races} balapan</span></div><div class="sub">Risiko gagal korelasi ${Math.round(100 * B.riskFor(st, tid, p))}% (gagal = hasil setengah)</div><div class="btn sm2 ${ok ? 'pri' : ''}" data-act="bproj" data-v="${p.id}">${busy ? 'KATEGORI SEDANG DIKERJAKAN' : capped ? 'BATAS REGULASI' : lack ? 'DANA KURANG · ' + p.cost : 'MULAI · ' + p.cost + ' dana'}</div></div>`; }).join('');
  return `<div class="sub">Proyek berjalan lewat balapan: kecepatannya naik dengan fasilitas, risiko turun dengan simulator. Slot ${act.length}/${slots}. Dana tim berasal dari bagian sponsor dan anggaran tim.</div>${run || '<div class="cb">Tidak ada proyek berjalan.</div>'}<div class="sec2">PROYEK TERSEDIA</div>${list}${news.length ? `<div class="sec2">BERITA PADDOCK</div>` + news.map(n => `<div class="sub">M${n.season} · ${esc(n.text)}</div>`).join('') : ''}`;
}
function fac(X, b, tid) {
  const { st, B } = X, F = B.FACILITIES;
  return `<div class="sub">Fasilitas dibayar dari dana tim, dimiliki tim (tetap di tim bila kamu pindah).</div>` + Object.entries(F).map(([id, f]) => { const lv = B.facLevel(st, tid, id), max = lv >= B.MAX_FAC, cost = f.cost[lv]; return `<div class="cb"><div class="row"><b>${f.ic} ${f.name}</b><span class="sub">Level ${lv}/${B.MAX_FAC}</span></div><div class="pips">${Array.from({ length: B.MAX_FAC }, (_, n) => `<i class="${n < lv ? 'on' : ''}"></i>`).join('')}</div><div class="sub">${f.desc}${f.speed ? ` · kecepatan proyek ×${(1 + f.speed[lv]).toFixed(2)} → ×${(1 + f.speed[Math.min(lv + 1, 3)]).toFixed(2)}` : ` · risiko gagal −${Math.round(100 * f.risk[lv])}% → −${Math.round(100 * f.risk[Math.min(lv + 1, 3)])}%`}</div><div class="btn sm2 ${max || b.fund[tid] < cost ? '' : 'pri'}" data-act="bfac" data-v="${id}">${max ? 'MAKSIMUM' : b.fund[tid] < cost ? 'DANA KURANG · ' + cost : 'TINGKATKAN · ' + cost + ' dana'}</div></div>`; }).join('');
}
function attr(X, b) {
  const { st, B } = X, a = B.attrOf(st), fx = B.attrEffects(st);
  return `<div class="sub">Atribut tumbuh lewat balapan (menyalip, finis bersih, balapan basah, dll.) dan bisa dilatih dengan kredit. Dampak nyata ke fisika: Skill murni = grip ${pct(fx.grip)}, Skill basah = grip basah ${pct(fx.wetK)}, Manajemen = peluang mesin rusak. Lainnya menaikkan nilai pasar kontrak.</div><div class="tiles">${X.tile('XP', Math.round(a.xp))}${X.tile('LATIHAN', a.trained)}</div>`
    + Object.entries(B.ATTR_LABEL).map(([k, lb]) => `<div class="cb"><div class="row"><b>${lb}</b><span class="sub">${Math.round(a[k])}/90</span></div><div class="bar"><i style="width:${Math.round((a[k] - 30) / 60 * 100)}%"></i></div><div class="sub">${B.ATTR_FX[k]}</div><div class="btn sm2 ${a[k] >= 90 || st.career.credits < B.trainCost(a[k]) ? '' : 'pri'}" data-act="btrain" data-v="${k}">${a[k] >= 90 ? 'MAKSIMUM' : 'LATIH +2 · ' + B.trainCost(a[k]) + ' kr'}</div></div>`).join('');
}
function kontrak(X, b) {
  const { st, B, E, esc } = X, k = st.career.contract; if (!k) return '<div class="cb">Tidak ada kontrak aktif.</div>';
  const R = B.ROLES[k.role] || B.ROLES.kedua, mine = st.log.filter(l => l.season === st.season.no), pts = mine.reduce((a, l) => a + l.points, 0);
  return `<div class="cb tc" style="--tc:${X.tc(k.teamId)}"><div class="sec2">KONTRAK · ${esc(X.tname(k.teamId))}</div><b>${R.name}</b><div class="sub">${R.desc}</div><div class="sub">M${k.startSeason}–${k.endSeason} · gaji ${k.baseRace} kr/balapan · bonus target ${k.bonusObjective} / podium ${k.bonusPodium} / menang ${k.bonusWin}</div><div class="sub">Target balapan P${k.raceTarget}, musim P${k.seasonTarget} · minimal ${k.minPts} poin per musim (kamu: ${pts})</div><div class="sub">Bagian sponsor untukmu ${Math.round(100 * (k.sponsorShare || 0.25))}% · biaya pemutusan ${B.releaseFee(k)} kr/musim tersisa · peringatan tim: ${k.warn || 0}</div></div>`
    + `<div class="sub">Penilaian paruh musim dilakukan otomatis setelah setengah kalender: memenuhi target = gaji +8%, jauh dari target dan di bawah minimum = gaji −5% dan sponsor ragu. Negosiasi saat jendela transfer (tab Kontrak utama) kini juga bisa meminta bagian sponsor lebih besar atau naik peran.</div>`
    + (b.owner ? `<div class="cb"><div class="sec2">TARGET PEMILIK TIM (M${b.owner.season})</div>Konstruktor P${b.owner.pos} dari target P${b.owner.want} — ${b.owner.met ? '<span class="up">tercapai</span>' : 'meleset'}</div>` : `<div class="cb"><div class="sec2">TARGET PEMILIK TIM</div>Finis klasemen konstruktor P${b.ownerWant || '–'} atau lebih baik. Dinilai di akhir musim (dana +800/−300, reputasi +3).</div>`);
}
function mobil(X, b, tid) {
  const { st, B, D, esc, E } = X, t = D.team(tid), sm = B.bizSummary(st, E.bizH(st)), r = E.teamRatings(st, tid), CAL = X.CAL, ev = E.nextEvent(st);
  const rows = D.RATING_KEYS.map(k => { const l = B.linkOf(tid, k), rb = B.rndBonus(st, tid, k); return `<tr><td>${D.RATING_LABEL[k]}</td><td>${(t.r[k]).toFixed(0)}</td><td>${l > 0 ? '+' : ''}${l}</td><td>+${(st.world.dev[tid][k] || 0)}</td><td>+${rb}</td><td>+${(E.upgradeLevel(st, tid, k) * D.UPGRADES.find(u => u.id === k).per)}</td><td><b>${r[k].toFixed(1)}</b></td></tr>`; });
  return `<div class="sub">Atribut nyata mobil (carspec): ${esc(CAL.statLine(t.car))}. Rating tim dikoreksi oleh karakter mobil ini (kolom Karakter), sehingga selaras dengan garasi.</div>` + X.tbl(['Atribut', 'Dasar', 'Karakter', 'Musim', 'R&D', 'Upgrade', 'Total'], rows)
    + (ev ? `<div class="cb"><div class="sec2">SIRKUIT BERIKUTNYA · ${esc(ev.name)}</div><div class="sub">${esc(CAL.needsText(ev.circuitId))}</div><div class="sub">Kecocokan mobilmu dengan sirkuit ini: ${CAL.fitScore(E.teamPerf(st, tid), ev.circuitId) >= 0 ? '+' : ''}${CAL.fitScore(E.teamPerf(st, tid), ev.circuitId).toFixed(2)}% waktu lap relatif terhadap sirkuit rata-rata</div></div>` : '');
}
export async function actBiz(a, d, X) {
  const { st, B, E } = X, h = () => E.bizH(st); let r;
  switch (a) {
    case 'btab': X.setTab(d.v); return true;
    case 'bacc': r = B.acceptSponsor(st, d.v); break; case 'bdecl': r = B.declineSponsor(st, d.v); break;
    case 'bdrop': if (!(await X.ask('Putus kontrak sponsor ini? Kepuasan merek jatuh dan reputasi −1.', 'PUTUSKAN', 'BATAL'))) return true; r = B.dropSponsor(st, d.v); break;
    case 'bseek': r = B.seekSponsors(st, h()); if (r.ok) X.toast(r.n + ' tawaran sponsor baru'); break;
    case 'bproj': r = B.startProject(st, d.v, h()); if (r.ok) X.toast('Proyek dimulai'); break; case 'bcancel': r = B.cancelProject(st, d.v); break;
    case 'bfac': r = B.upgradeFacility(st, d.v); if (r.ok) X.toast('Fasilitas level ' + r.level); break;
    case 'btrain': r = B.trainAttr(st, d.v); if (r.ok) X.toast('Atribut naik ke ' + r.value); break;
    default: return false;
  }
  if (!r.ok) { X.toast(r.error); X.sfx.ui('err'); } else X.sfx.ui('ok'); await X.persist(true); X.render(); return true;
}
export function bizLine(rw, esc) {
  const z = rw && rw.biz; if (!z) return ''; const parts = []; if (z.sponsor) parts.push(`sponsor +${z.sponsor} kr (dana tim +${z.fund})`); for (const g of z.goals) parts.push(g); for (const x of z.rnd) parts.push((x.ok ? '🔬 ' : '⚠ ') + x.text); for (const x of z.ai) parts.push('📰 ' + x); if (z.review) parts.push('📝 ' + z.review.text);
  return parts.length ? `<div class="sub">${parts.map(esc).join('<br>')}</div>` : '';
}
