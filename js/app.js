(() => {
const $ = id => document.getElementById(id);
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const NAMA_BLN = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, mei: 4, jun: 5, jul: 6, aug: 7, agu: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, des: 11 };
const hr = (d, m, y) => String(d).padStart(2, '0') + ' ' + BULAN[m] + ' ' + y;
const RE_BLN = '(jan|feb|mar|apr|may|mei|jun|jul|aug|agu|sep|oct|okt|nov|dec|des)[a-z]*';
/** Ubah semua bentuk tanggal dalam teks menjadi DD MMM YYYY */
const tgl = s => String(s == null ? '' : s)
  .replace(/\b(20\d\d)-(\d\d)-(\d\d)(?:[T ](\d\d:\d\d)(?::\d\d(?:\.\d+)?Z?)?)?/g, (x, y, m, d, j) => m >= 1 && m <= 12 ? hr(d, m - 1, y) + (j ? ' ' + j : '') : x)
  .replace(/\b(\d\d)\.(\d\d)\.(20\d\d)\b/g, (x, d, m, y) => m >= 1 && m <= 12 ? hr(d, m - 1, y) : x)
  .replace(new RegExp('\\b' + RE_BLN + '\\.? (\\d{1,2}), (20\\d\\d)', 'gi'), (x, b, d, y) => hr(d, NAMA_BLN[b.toLowerCase()], y))
  .replace(new RegExp('\\b(\\d{1,2})[ -]' + RE_BLN + '\\.?[ -](20\\d\\d)', 'gi'), (x, d, b, y) => hr(d, NAMA_BLN[b.toLowerCase()], y));
const bulanTeks = s => s.replace(/^(20\d\d)-(\d\d)$/, (x, y, m) => m >= 1 && m <= 12 ? BULAN[m - 1] + ' ' + y : x);
function pasangTanggal(el) {
  if (el.parentNode.classList.contains('tglbox')) return;
  const box = document.createElement('span'), teks = document.createElement('span'); box.className = 'tglbox';
  el.before(box); box.append(el, teks);
  const gambarTgl = () => teks.textContent = el.value ? tgl(el.value) : 'DD MMM YYYY';
  const asli = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  Object.defineProperty(el, 'value', { get: () => asli.get.call(el), set: v => { asli.set.call(el, v); gambarTgl(); } });
  el.addEventListener('input', gambarTgl); el.addEventListener('change', gambarTgl);
  el.addEventListener('click', () => { try { el.showPicker(); } catch (e) { /* peramban lama */ } });
  // tanggal dari kalender langsung tampil sebagai DD MMM YYYY; saat diketik, fokus tetap di isian
  let diketik = false;
  el.addEventListener('keydown', e => diketik = e.key !== 'Enter' && e.key !== 'Escape');
  el.addEventListener('pointerdown', () => diketik = false);
  el.addEventListener('change', () => { if (!diketik) el.blur(); });
  el.addEventListener('keyup', e => { if (e.key === 'Enter') el.blur(); });
  gambarTgl();
}
function rapikanTeks(n) {
  const p = n.parentNode;
  if (!p || /^(SCRIPT|STYLE|TEXTAREA|PRE)$/.test(p.nodeName) || p.closest && p.closest('.tglbox')) return;
  const baru = bulanTeks(tgl(n.nodeValue));
  if (baru === n.nodeValue) return;
  if (p.nodeName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.text); // nilai filter tetap
  n.nodeValue = baru;
}
function rapikan(n) {
  if (n.nodeType === 3) return rapikanTeks(n);
  if (n.nodeType !== 1) return;
  const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let x, semua = [];
  while ((x = w.nextNode())) semua.push(x);
  semua.forEach(rapikanTeks);
  (n.matches('input[type=date]') ? [n] : [...n.querySelectorAll('input[type=date]')]).forEach(pasangTanggal);
  [...(n.matches('td') ? [n] : n.querySelectorAll('td'))].forEach(td => { if (td.textContent.length > 36 && !td.querySelector('button')) td.classList.add('panjang'); });
}
new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(rapikan))).observe(document.body, { childList: true, subtree: true });
rapikan(document.body);
const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const API = 'https://script.google.com/macros/s/AKfycbyIPhzR6DtA5kdr3-cOhEXwS1dPhPLDmV7MpS77I35Qg0rKbcxtAsjdr_vcNHHngSSz/exec';
let sibuk = 0;
const call = (fn, ...a) => new Promise((ok, no) => {
  $('muter').hidden = false; sibuk++;
  const usai = () => { if (!--sibuk) $('muter').hidden = true; };
  if (window.google && google.script) return void google.script.run.withSuccessHandler(x => { usai(); ok(x); }).withFailureHandler(e => { usai(); no(e); })[fn](...a);
  // Di GitHub Pages: panggil Apps Script lewat HTTP
  fetch(API, { method: 'POST', body: JSON.stringify({ fn, a }) }).then(r => r.json())
    .then(r => {
      usai();
      if (r.galat && sesi && /^Session expired/.test(r.galat)) return void akhiriSesi(r.galat);
      r.galat ? no(new Error(r.galat)) : ok(r.hasil);
    }, () => { usai(); no(new Error('The server cannot be reached. Check your connection and try again.')); });
});
// ---------- Dialog dan notifikasi sendiri (tanpa pop up bawaan browser) ----------
let waktuToast;
function toast(teks, galat) {
  const el = $('toast'); el.textContent = teks; el.className = galat ? 'galat' : ''; el.hidden = false;
  clearTimeout(waktuToast); waktuToast = setTimeout(() => el.hidden = true, galat ? 6000 : 3000);
}
/** isian: [{k,label,tipe,nilai,opsi}]. kirim(nilai) boleh melempar galat, yang ditampilkan di dalam dialog. */
function dialog({ judul, pesan = '', isian = [], ok = 'Save', bahaya = false, kirim, tautan }) {
  return new Promise(selesai => {
    const el = $('modal');
    el.innerHTML = '<form novalidate><h3>' + esc(judul) + '</h3>' + (pesan ? '<p>' + esc(pesan) + '</p>' : '') + isian.map(f => '<label class="isian">' + esc(f.label) +
      (f.opsi ? '<select name="' + f.k + '">' + f.opsi.map(([v, l]) => '<option value="' + v + '"' + (v === f.nilai ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>'
        : '<input name="' + f.k + '" type="' + (f.tipe || 'text') + '" value="' + esc(f.nilai || '') + '" autocomplete="off"' + (f.kunci ? ' readonly' : '') + '>') + '</label>').join('') +
      '<div id="m-galat"></div>' + (tautan ? '<p class="m-tautan">' + esc(tautan.tanya) + ' <button type="button" id="m-tautan">' + esc(tautan.teks) + '</button></p>' : '') + '<div class="aksi"><button type="button" id="m-batal">Cancel</button><button type="submit" id="m-ok" class="' + (bahaya ? 'bahaya' : 'utama') + '">' + esc(ok) + '</button></div></form>';
    el.hidden = false;
    const form = el.querySelector('form'), tutup = v => { el.hidden = true; el.innerHTML = ''; selesai(v); };
    (form.querySelector('input:not([readonly])') || $('m-ok')).focus();
    $('m-batal').onclick = () => tutup(null);
    if (tautan) $('m-tautan').onclick = () => { tutup(null); tautan.aksi(); };
    form.onkeydown = e => { if (e.key === 'Escape') tutup(null); };
    form.onsubmit = async e => {
      e.preventDefault();
      const nilai = Object.fromEntries(new FormData(form));
      $('m-ok').disabled = true; $('m-galat').textContent = '';
      try { if (kirim) await kirim(nilai); tutup(nilai); }
      catch (x) { $('m-galat').textContent = x.message.replace(/^Error: /, ''); $('m-ok').disabled = false; }
    };
  });
}
const KOL = { RMS: ['Created On','Donor Order','Recipient Order','Proposal Number','Donor A/C','Recipient A/C','Status','Donor P/N Descr.','Donor P/N','Donor S/N','Recipient P/N','Recipient S/N','Station Donor','Station Recipient','Status Dokumen'],
  MDR: [], UMR: Engine.UMR_COLS, WA: Engine.WA_COLS };
const KUNCI = { RMS: 'Proposal Number', UMR: 'id', WA: 'Message ID', DONOR: 'Tanggal Request', B2B: 'Part Number' };
let data = {}, cfg = { ...Engine.DEF }, kasus = [], dihapus = [], tampil = [], hal = 0, kode = '', proyek = [], sesi = null, semuaKasus = [], projek = [], idTampil = [];
const BB = 'Base → Base', BL = 'Base → Line';
const kelompok = c => c.arah === BB ? 0 : c.arah === BL ? 1 : 2;
const WARNA = ['#2563eb', '#ea580c', '#94a3b8'], NAMA_K = [BB, BL, 'Other'];
const perlu = c => c.tindak !== 'Done' && !/dlvr/i.test(c.status) && c.gap.some(g => /^(UMR|Donor differs|Approval)/.test(g));
const umur = c => c.d ? Math.max(0, Math.floor((Date.now() - c.d) / 86400000)) : null;
const statusRapi = s => /dlvr/i.test(s) ? 'DLVR FULL' : String(s || '').trim();
const hitungPer = (list, f) => { const m = new Map(); list.forEach(c => { const k = f(c); if (!k) return; const v = m.get(k) || [0, 0, 0]; v[kelompok(c)]++; m.set(k, v); }); return [...m].sort((a, b) => jml(b[1]) - jml(a[1])); };
const jml = v => v[0] + v[1] + v[2];

// ---------- Validitas data: kapan tiap sumber terakhir diperbarui ----------
const BATAS_LAMA = 2; // hari
let validMentah = [], unggahAkhir = null;
const msWaktu = w => w ? new Date(w.replace(' ', 'T')).getTime() : 0;
const teksWaktu = w => w ? tgl(w.slice(0, 10)) + ' ' + w.slice(11, 16) : '';
const usang = w => !!w && Date.now() - msWaktu(w) > BATAS_LAMA * 864e5;
const caraEmon = x => /xpream/i.test(x.platform) ? 'XPREAM upload' : /google/i.test(x.platform) ? 'Google Sheet sync' : x.platform || '-';
// satu baris per sumber: [data, waktu 'yyyy-MM-dd HH:mm' atau '', teks waktu, cara, keterangan]
function barisValid() {
  const baris = [];
  validMentah.forEach(p => ['JC', 'MDR', 'MRM'].forEach(j => { const x = p[j], w = x ? x.waktu : '';
    baris.push({ p: p.reg + ' ' + String(p.jenis || '').trim(), j, w, ambigu: !w && !!(x && x.asli), teks: teksWaktu(w) || (x && x.asli ? x.asli + ' (day/month order uncertain)' : 'Not recorded'), cara: x ? caraEmon(x) : '-', ket: usang(w) ? 'More than ' + BATAS_LAMA + ' days' : '' }); }));
  const u = unggahAkhir, wu = u ? new Date(u.waktu).toLocaleString('sv').slice(0, 16) : '';
  const sebaran = (nilai) => { const d = nilai.map(v => Engine.tgl(v)).filter(Boolean).map(v => Engine.fmt(v).slice(0, 10)).sort(); return d.length ? [d[0], d[d.length - 1]] : null; };
  [['RMS', sebaran(data.rms.map(r => r['Created On']))], ['UMR', rentang(data.umr)]].forEach(([n, r]) =>
    baris.push({ p: n, j: '', w: wu, teks: teksWaktu(wu) || 'Never uploaded', cara: u ? 'Uploaded by ' + u.oleh : '-', ket: [r ? 'Data ' + tgl(r[0]) + ' to ' + tgl(r[1]) : '', usang(wu) ? 'More than ' + BATAS_LAMA + ' days' : ''].filter(Boolean).join(' · ') }));
  return baris;
}
function tampilValid() {
  const baris = barisValid(), lama = baris.filter(b => usang(b.w)).length, kosong = baris.filter(b => !b.w && !b.ambigu).length, ambigu = baris.filter(b => b.ambigu).length;
  const emon = baris.filter(b => b.j && b.w).map(b => b.w).sort(), rms = baris.find(b => b.p === 'RMS');
  $('valid').querySelector('summary').innerHTML = '<b>Data validity</b> · e-Monitoring ' + (emon.length ? teksWaktu(emon[0]) + (emon.length > 1 ? ' to ' + teksWaktu(emon[emon.length - 1]) : '') : 'not recorded') +
    ' · RMS & UMR ' + esc(rms.teks) + (lama ? ' · <span class="usang">' + lama + ' source(s) older than ' + BATAS_LAMA + ' days</span>' : '') + (ambigu ? ' · <span class="usang">' + ambigu + ' with ambiguous dates</span>' : '') + (kosong ? ' · <span class="usang">' + kosong + ' not recorded</span>' : '');
  const sel = b => '<td' + (usang(b.w) || !b.w ? ' class="usang"' : '') + '>' + esc(b.teks) + '<div class="sub">' + esc(b.cara) + '</div></td>';
  const proyekV = [...new Set(baris.filter(b => b.j).map(b => b.p))];
  $('valid').querySelector('div').innerHTML = '<table><thead><tr><th>Project</th><th>JC</th><th>MDR</th><th>MRM</th></tr></thead><tbody>' +
    proyekV.map(p => '<tr><td><b>' + esc(p) + '</b></td>' + baris.filter(b => b.j && b.p === p).map(sel).join('') + '</tr>').join('') + '</tbody></table>' +
    '<table><thead><tr><th>Upload</th><th>Updated</th><th>Notes</th></tr></thead><tbody>' +
    baris.filter(b => !b.j).map(b => '<tr><td><b>' + b.p + '</b></td>' + sel(b) + '<td>' + esc(b.ket || '-') + '</td></tr>').join('') + '</tbody></table>';
}
const MENU_DATA = ['beranda', 'komparasi', 'pesawat', 'eksekutif', 'monitor', 'kasus', 'tindak', 'umr', 'laporan'];
async function muat() {
  $('status').textContent = 'Reading Google Sheets, please wait...';
  try {
    const d = await call('getData', sesi.token);
    data = { rms: [], umr: [], mdr: d.mdr, orderSemua: d.orderSemua || [], wa: [], donor: [], b2b: [], edit: d.edit };
    cfg = { ...Engine.DEF, ...d.cfg }; projek = d.projek; idTampil = d.tampil; 
    const dipilih = projek.filter(p => idTampil.includes(p.id));
    proyek = [...new Set(projek.length ? dipilih.map(p => p.reg) : ['PK-GIG', 'PK-GII', 'PK-GPM', 'PK-GPZ', ...String(cfg.pesawatBase || '').split(',')].map(x => Engine.reg(x)).filter(Boolean))];
    cfg.pesawatBase = [...proyek, cfg.pesawatBase].join(',');
    infoUnggah(d.unggah); validMentah = d.validitas || []; unggahAkhir = d.unggah;
    try { cfg.lf = JSON.parse(d.cfg.lastFlight || '{}') || {}; } catch (e) { cfg.lf = {}; }
    // batas robbing: Last Flight Date. Selama kosong, arah diperkirakan dari Start Date proyek
    cfg.riwayat = [...(d.riwayat || []), ...projek];
    cfg.mulaiProyek = {};
    dipilih.forEach(p => { const k = Engine.reg(p.reg), m = +Engine.tgl(p.mulai); if (m && (!cfg.mulaiProyek[k] || m - 14 * 864e5 < cfg.mulaiProyek[k])) cfg.mulaiProyek[k] = m - 14 * 864e5; });
    Object.keys(cfg.lf).forEach(k => cfg.mulaiProyek[k] = +Engine.tgl(cfg.lf[k]));
    // End Date proyek: Revised RTS, atau Plan RTS bila belum direvisi (dihitung sampai akhir hari)
    cfg.selesaiProyek = {};
    dipilih.forEach(p => { const k = Engine.reg(p.reg), a = +Engine.tgl(p.revRts || p.planRts || p.rts); if (a) cfg.selesaiProyek[k] = Math.max(cfg.selesaiProyek[k] || 0, a + 864e5 - 1); });
    for (const x of d.sumber) { const j = x.jenis.toLowerCase(); data[j] = data[j].concat(Engine.table(x.values, KUNCI[x.jenis])); }
    $('status').textContent = d.galat.length ? 'Failed to read source: ' + d.galat.join(' | ') : 'Latest data at ' + new Date().toLocaleTimeString('en-GB');
    hitung(); tampilValid();
  } catch (e) { $('status').textContent = 'Failed to load: ' + e.message; }
}
function hitung() {
  data.kenalReg = kenalReg(data.orderSemua);
  const semua = Engine.build(data, cfg);
  semua.forEach(c => c.status = statusRapi(c.status)); cekMdr(semua, data.orderSemua, cfg.mulaiProyek || {}); semuaKasus = semua.filter(c => !c.terhapus);
  const pantau = $('lingkup').value === 'proyek' && proyek.length;
  // Line → Line bukan robbing dari pesawat base, jadi tidak ditampilkan (isian manual tetap tampil)
    kasus = semua.filter(c => !c.terhapus && (c.arah !== 'Line → Line' || c.src[0] === 'Manual') && (!pantau || proyek.includes(c.donor) || proyek.includes(c.recip))); dihapus = semua.filter(c => c.terhapus);
  isi('f-arah', 'All directions', kasus.map(c => c.arah)); isi('f-donor', 'All donors', kasus.map(c => c.donor));
  isi('f-recip', 'All recipients', kasus.map(c => c.recip)); isi('f-gap', 'All completeness', kasus.flatMap(c => c.gap.map(g => g.split(' (')[0])).concat('Complete'));
  isi('f-tipe', 'All types', kasus.map(c => c.tipe)); isi('f-bulan', 'All months', kasus.map(c => c.tanggal.slice(0, 7)));
  isi('m-donor', 'All Base aircraft', kasus.filter(c => c.arah === BL).map(c => c.donor)); isi('t-donor', 'All donors', kasus.filter(perlu).map(c => c.donor)); isi('l-donor', 'All donors', kasus.map(c => c.donor));
  umrHalaman();
  const lama = $('pw').value, donor = [...new Set([...proyek, ...hitungPer(kasus, c => Engine.reg(c.donor)).map(x => x[0])])].filter(Boolean).sort();
  $('pw').innerHTML = donor.map(d => '<option>' + esc(d) + '</option>').join(''); const awal = donor.includes(lama) ? lama : proyek[0]; if (awal) $('pw').value = awal;
  komparasi(); beranda(); pesawat(); eksekutif(); saring(); monitor(); tindak(); sampah(); ingatkanLf();
}
function isi(id, semua, nilai) {
  const lama = $(id).value, u = [...new Set(nilai.filter(Boolean))].sort();
  $(id).innerHTML = '<option value="">' + semua + '</option>' + u.map(v => '<option>' + esc(v) + '</option>').join('');
  $(id).value = u.includes(lama) ? lama : '';
}
const bar = (v, maks) => '<div class="bar" style="width:' + Math.max(1, jml(v) / maks * 100) + '%">' + v.map((n, i) => n ? '<i title="' + NAMA_K[i] + ': ' + n + '" style="width:' + n / jml(v) * 100 + '%;background:' + WARNA[i] + '"></i>' : '').join('') + '</div>';
const legenda = '<div class="legenda">' + NAMA_K.map((n, i) => '<span><i style="background:' + WARNA[i] + '"></i>' + n + '</span>').join('') + '</div>';
function grafik(el, rows, klik) {
  const maks = Math.max(1, ...rows.map(r => jml(r[1])));
  $(el).innerHTML = rows.length ? legenda + rows.map(([k, v]) => '<div class="baris" title="' + esc(k) + '"><span>' + esc(k) + '</span>' + bar(v, maks) + '<em>' + jml(v) + '</em></div>').join('') : '<div class="sub">No data yet.</div>';
  if (klik) $(el).querySelectorAll('.baris').forEach((b, i) => b.onclick = () => klik(rows[i][0]));
}
function kartu(el, list) {
  $(el).innerHTML = list.map(([judul, n, warna, ket]) => '<div style="--c:' + warna + '">' + esc(judul) + '<strong>' + n.toLocaleString('en-GB') + '</strong><small>' + esc(ket || '') + '</small></div>').join('');
  [...$(el).children].forEach((x, i) => x.onclick = list[i][4] || null);
}
const namaPart = c => (c.part || c.pn || '').split('\n')[0].slice(0, 60);
function beranda() {
  const n = f => kasus.filter(f).length;
  kartu('kpi', [['Total cases', kasus.length, '#0b2a45', 'since ' + cfg.mulai, () => buka({})],
    [BB, n(c => c.arah === BB), WARNA[0], 'donor and recipient at base', () => buka({ 'f-arah': BB })],
    [BL, n(c => c.arah === BL), WARNA[1], 'taken by line from base', () => buka({ 'f-arah': BL })],
    ['Needs follow-up', n(perlu), '#d97706', 'not yet resolved', () => lihat('tindak')],
    ['Without UMR', n(c => c.gap.includes('UMR')), '#b91c1c', 'no UMR number found', () => buka({ 'f-gap': 'UMR' })],
    ['Donor differs from portal', n(c => c.gap.some(g => g.startsWith('Donor differs'))), '#7c3aed', 'needs checking', () => buka({ 'f-gap': 'Donor differs from portal' })]]);
  const daftar = projek.length ? projek.filter(p => idTampil.includes(p.id)) : proyek.map(reg => ({ reg }));
  $('kartu-pesawat').innerHTML = daftar.map(p => {
    const reg = p.reg, l = kasus.filter(c => c.donor === reg), v = [0, 0, 0]; l.forEach(c => v[kelompok(c)]++);
    const kembar = daftar.filter(x => x.reg === reg).length, o = ordo.filter(x => x.p.id === p.id);
    return '<div class="box pesawat" data-p="' + esc(reg) + '"><div class="kepala"><div><b>' + esc(reg) + '</b><small>' + esc(p.hangar || '') + '</small></div>' + '</div>' + (p.rev === undefined ? '' : jadwal(p)) +
      (p.rev === undefined ? '' : '<small class="nama-proyek">' + esc(p.jenis) + '</small>' + progres('Jobcard', p.jcC, p.jcT) + progres('MDR', p.mdrC, p.mdrT, 'h') +
        '<div class="kartu-catatan">Robbing orders in this project: <b>' + o.filter(x => x.jenis === 'JC').length + '</b> JC, <b>' + o.filter(x => x.jenis === 'MDR').length + '</b> MDR</div>') +
      '<div class="angka"><span><b>' + l.length + '</b>items taken</span><span><b style="color:' + WARNA[0] + '">' + v[0] + '</b>to base</span><span><b style="color:' + WARNA[1] + '">' + v[1] + '</b>to line</span><span><b style="color:#d97706">' + l.filter(perlu).length + '</b>follow-up</span></div>' + (l.length ? bar(v, l.length) : '') +
      (kembar > 1 ? '<div class="kartu-catatan">Item figures combine ' + kembar + ' projects ' + esc(reg) + '.</div>' : '') + '</div>';
  }).join('');
  $('kartu-pesawat').querySelectorAll('.pesawat').forEach(x => x.onclick = () => { $('pw').value = x.dataset.p; pesawat(); lihat('pesawat'); });
  grafik('tren', hitungPer(kasus, c => c.tanggal.slice(0, 7)).sort((a, b) => a[0].localeCompare(b[0])), k => buka({ 'f-bulan': k }));
  grafik('top-donor', hitungPer(kasus, c => c.donor).slice(0, 10), k => buka({ 'f-donor': k }));
  grafik('top-recip', hitungPer(kasus, c => c.recip).slice(0, 10), k => buka({ 'f-recip': k }));
  grafik('top-part', hitungPer(kasus, c => c.pn).slice(0, 10).map(([p, v]) => [p + ' ' + namaPart(kasus.find(c => c.pn === p && c.part) || { pn: '' }), v]), k => buka({ 'f-cari': k.split(' ')[0] }));
}

const angkaBulat = v => Number(String(v || '').replace(/[^\d]/g, '')) || 0;
const persen = (a, b) => angkaBulat(b) ? Math.round(angkaBulat(a) / angkaBulat(b) * 100) : 0;
const progres = (label, a, b, cls = '') => '<div class="progres"><div><span>' + label + '</span><span><b>' + angkaBulat(a) + '</b> / ' + angkaBulat(b) + ' done (' + persen(a, b) + '%)</span></div><div class="rel"><i class="' + cls + '" style="width:' + persen(a, b) + '%"></i></div></div>';

// ---------- Komparasi JC dan MDR per proyek ----------
const LENGKAP = [['Has RMS, has UMR', '#00a651'], ['Has RMS, no UMR', '#d97706'], ['Has UMR, no RMS', '#7c3aed'], ['No RMS, no UMR', '#c0392b']];
// PO material per order berasal dari MRM e-Monitoring
const poMrm = c => { const no = String(c.mdr || '').split(', '); return [...new Set((data.mdr || []).filter(m => m._po && no.includes(String(m.Order).trim())).map(m => m._po))].join(', '); };
let ordo = [], kTampil = [], kHal = 0, kProyek = [];
const namaProyek = p => p.reg + (projek.filter(x => x.reg === p.reg && idTampil.includes(x.id)).length > 1 ? ' ' + p.jenis : '');
function komparasi() {
  kProyek = projek.filter(p => idTampil.includes(p.id));
  const perOrder = new Map();
  semuaKasus.forEach(c => String(c.mdr || '').split(', ').filter(Boolean).forEach(n => perOrder.set(n, c)));
  // order tanpa nomor revisi (master tracking atau XPREAM) masuk ke proyek terbesar pada pesawat itu
  const utama = reg => kProyek.filter(p => p.reg === reg).sort((a, b) => angkaBulat(b.jcT) + angkaBulat(b.mdrT) - angkaBulat(a.jcT) - angkaBulat(a.mdrT))[0];
  const unik = new Map();
  (data.mdr || []).forEach(m => {
    const reg = String(m._proyek || '').toUpperCase().trim(), p = kProyek.find(x => x.reg === reg && x.rev === m._rev) || utama(reg);
    if (!p || !m.Order) return;
    const c = perOrder.get(String(m.Order).trim());
    const rms = c ? c.rms : '', umr = c && c.umrSrc !== 'portal suggestion' ? c.umr : '';
    const pnMat = [...new Set(String(m['Material Requirement'] || '').split('\n').map(v => v.trim().toUpperCase()).filter(Boolean))].join('\n');
    const item = (m._baris || []).map(b => ({ pn: b[0].toUpperCase() || '-', st: b[1] || '-', po: b[2] || '-' }));
    // P/N robbing dianggap berbeda bila tidak ada di kebutuhan material order (termasuk P/N alternatif dari UMR)
    const bahan = (item.length ? item.map(b => b.pn) : pnMat.split('\n')).map(Engine.pn).filter(Boolean);
    const cek = c && c.pn && bahan.length ? ([c.pn, ...(c.pnLain || [])].some(v => bahan.includes(Engine.pn(v))) ? 'Same P/N' : 'Different P/N') : '';
    unik.set(reg + '|' + m.Order, { cek, item, pn: c ? c.pn || '' : '', pnMat, p, jenis: m._jenis || 'MDR', order: String(m.Order).trim(), uraian: String(m.Description || '').replace(/_x000d_/gi, ''), status: m._status || '', mat: m._mat || '', po: m._po || '', stUmr: umr && c ? c.umrStatus : '', poUmr: umr && c ? c.poUmr || '' : '', c,
      penerima: c ? c.recip : '', arah: c ? c.arah : '', dasar: c ? c.dasar : '', rms, umr, lengkap: LENGKAP[rms ? (umr ? 0 : 1) : (umr ? 2 : 3)][0] });
  });
  ordo = [...unik.values()].sort((a, b) => a.p.reg.localeCompare(b.p.reg) || a.order.localeCompare(b.order));
  const n = (p, f) => ordo.filter(o => o.p.id === p.id && f(o)).length;
  const baris = kProyek.map(p => [namaProyek(p), lfTeks(p.reg), p.hangar, p.rev, angkaBulat(p.jcT), persen(p.jcC, p.jcT) + '%', angkaBulat(p.mdrT), persen(p.mdrC, p.mdrT) + '%',
    n(p, o => o.jenis === 'JC'), n(p, o => o.jenis === 'MDR'), n(p, o => o.rms), n(p, o => o.umr), n(p, o => !o.rms && !o.umr), p === utama(p.reg) ? semuaKasus.filter(c => c.donor === p.reg).length : '-']);
  $('k-ringkas').innerHTML = kProyek.length ? '<table><thead><tr>' + K_KEPALA.map(k => '<th>' + k + '</th>').join('') + '</tr></thead><tbody>' + urutkan('k-ringkas', baris, K_KEPALA.map((k, i) => r => r[i])).map(r => '<tr>' + r.map((v, i) => '<td>' + (i ? esc(v) : '<b>' + esc(v) + '</b>') + '</td>').join('') + '</tr>').join('') + '</tbody></table>'
    : '<p class="sub" style="padding:12px">The e-Monitoring project list has not been read yet.</p>';
  $('k-ringkas').querySelectorAll('tbody tr').forEach((tr, i) => tr.onclick = () => { $('k-proyek').value = tr.cells[0].textContent; kSaring(); $('k-tabel').scrollIntoView(); });
  if (kProyek.length) tandaiUrut('k-ringkas');
  komparasi.baris = baris;
  tumpuk('k-g1', [['JC', '#0b4a8b'], ['MDR', '#00a651']], o => o.jenis);
  tumpuk('k-g2', LENGKAP, o => o.lengkap);
  isi('k-proyek', 'All projects', kProyek.map(namaProyek)); isi('k-jenis', 'JC and MDR', ordo.map(o => o.jenis)); isi('k-status', 'All order statuses', ordo.map(o => o.status)); isi('k-lengkap', 'All completeness', ordo.map(o => o.lengkap));
  kSaring();
}
const K_KEPALA = ['Project', 'Last Flight', 'Hangar', 'Revision', 'Total JC', 'JC done', 'Total MDR', 'MDR done', 'JC robbing', 'MDR robbing', 'Has RMS', 'Has UMR', 'Without RMS & UMR', 'Items taken per aircraft'];
function tumpuk(el, kelas, f) {
  const rows = kProyek.map(p => [namaProyek(p), kelas.map(([k]) => ordo.filter(o => o.p.id === p.id && f(o) === k).length)]);
  const maks = Math.max(1, ...rows.map(r => r[1].reduce((a, b) => a + b, 0)));
  $(el).innerHTML = '<div class="legenda">' + kelas.map(([k, w]) => '<span><i style="background:' + w + '"></i>' + k + '</span>').join('') + '</div>' + rows.map(([k, v]) => {
    const s = v.reduce((a, b) => a + b, 0);
    return '<div class="baris" title="' + esc(k) + '"><span>' + esc(k) + '</span><div class="bar" style="width:' + Math.max(1, s / maks * 100) + '%">' + v.map((n, i) => n ? '<i title="' + kelas[i][0] + ': ' + n + '" style="width:' + n / s * 100 + '%;background:' + kelas[i][1] + '"></i>' : '').join('') + '</div><em>' + s + '</em></div>';
  }).join('');
  $(el).querySelectorAll('.baris').forEach((b, i) => b.onclick = () => { $('k-proyek').value = rows[i][0]; kSaring(); $('k-tabel').scrollIntoView(); });
}
function kSaring() {
  const v = i => $(i).value, q = v('k-cari').toLowerCase();
  kTampil = ordo.filter(o => (!v('k-proyek') || namaProyek(o.p) === v('k-proyek')) && (!v('k-jenis') || o.jenis === v('k-jenis')) && (!v('k-status') || o.status === v('k-status')) && (!v('k-lengkap') || o.lengkap === v('k-lengkap')) &&
    (!q || [o.order, o.uraian, o.penerima, o.rms, o.umr, o.pn, o.pnMat].join(' ').toLowerCase().includes(q)));
  keadaan('k-tabel').hal = 0; kGambar();
}
const K_KOLOM = [['Project', o => namaProyek(o.p), 14], ['Last Flight', o => lfTeks(o.p.reg), 15], ['Type', o => o.jenis, 7], ['Order', o => o.order, 13], ['Description', o => o.uraian, 55], ['Order status', o => o.status, 16], ['P/N robbing', o => o.pn, 18], ['P/N check', o => o.cek, 14], ['P/N material (MRM)', o => o.item.length ? o.item.map(b => b.pn).join('\n') : o.pnMat, 22, o => o.item.length ? o.item.map(b => b.pn) : pecah(o.pnMat)], ['Material status (MRM)', o => o.item.length ? o.item.map(b => b.st).join('\n') : o.mat, 30, o => o.item.length ? o.item.map(b => b.st) : statusMat(o.mat)], ['No. PO (MRM)', o => o.item.length ? o.item.map(b => b.po).join('\n') : o.po, 16, o => o.item.length ? o.item.map(b => b.po) : pecah(o.po)], ['Recipient', o => o.penerima, 11], ['Direction', o => o.arah, 20], ['Direction basis', o => o.dasar, 30], ['No. RMS', o => o.rms, 13], ['UMR', o => o.umr, 13], ['UMR status', o => o.stUmr, 20], ['No. PO (UMR)', o => o.poUmr, 16], ['Completeness', o => o.lengkap, 20]];
const BEDA_PN = 'Different P/N';
const KOL_ITEM = { 'P/N material (MRM)': 'pn', 'Material status (MRM)': 'st', 'No. PO (MRM)': 'po' };
// true bila baris part ini memenuhi semua filter kolom material yang sedang aktif
function cocokItem(b) {
  const aktif = Object.entries(keadaan('k-tabel').f).map(([i, set]) => [KOL_ITEM[K_KOLOM[i][0]], set]).filter(x => x[0]);
  return aktif.length > 0 && aktif.every(([k, set]) => set.has(b[k]));
}
// warna status material MRM; diuji berurutan, yang pertama cocok dipakai
const KATEGORI = [
  { k: 'kritis', label: 'NIL STOCK', fg: 'C81E1E', re: /payment|purchase order|customer (approval|supply)|no source|stock nil|finding|no action|robbing de/i },
  { k: 'proses', label: 'REPAIR', fg: 'B45309', re: /^(?!.*(shipment|customs)).*(repair|send to shop|vendor)/i },
  { k: 'kirim', label: 'SHIPMENT', fg: '1D4ED8', re: /shipment|customs/i },
  { k: 'avail', label: 'AVAIL', fg: '15803D', re: /avail|central store|distribution|receiving|conspool|provision|work done|delivered|dlvr|hangar local store|preloaded/i },
  { k: 'lain', label: 'UNCLEAR', fg: '64748B', re: /[\s\S]*/ }];
const kategori = st => KATEGORI.find(x => x.re.test(st));
// status ini tidak dihitung di dashboard
const MRM_ABAIKAN = /^\s*attached\s+mdr\s*\/\s*jc\s*$/i;
const namaMrm = st => { const t = String(st || '').trim(); return !t || t === '-' ? 'No MRM status' : t; };
// indikator material: status ditulis persis seperti di MRM; warna dan urutan mengikuti kelompoknya
function indikatorMrm(baris) {
  const hitung = new Map();
  baris.filter(b => !MRM_ABAIKAN.test(b.st)).forEach(b => hitung.set(namaMrm(b.st), (hitung.get(namaMrm(b.st)) || 0) + 1));
  const urut = t => KATEGORI.indexOf(kategori(t));
  return [...hitung].map(([t, n]) => [t, n, kategori(t).fg]).sort((a, b) => urut(a[0]) - urut(b[0]) || b[1] - a[1]);
}
function barisKomparasi(list) {
  const isi = [], meta = [];
  list.forEach(o => (o.item.length ? o.item : [null]).forEach((b, i) => {
    isi.push(K_KOLOM.map(k => String((b && KOL_ITEM[k[0]] ? b[KOL_ITEM[k[0]]] : k[1](o)) ?? '')));
    meta.push({ lanjut: i > 0, warna: b ? kategori(b.st) : null, cocok: !!b && pnCocok(o.c, b.pn), tebal: !!b && cocokItem(b), beda: o.cek === BEDA_PN });
  }));
  const gaya = (r, k) => { const m = meta[r], n = K_KOLOM[k][0];
    if (m.warna && KOL_ITEM[n]) return m.cocok ? gayaPart(m) : { fg: m.warna.fg, tebal: m.tebal };
    return m.beda && (n === 'P/N robbing' || n === 'P/N check') ? { fg: '7C3AED', tebal: true } : null; };
  // di PDF, kolom tingkat order tidak diulang pada part kedua dan seterusnya
  const kosongPdf = (r, k) => meta[r].lanjut && !KOL_ITEM[K_KOLOM[k][0]] && !['Project', 'Order'].includes(K_KOLOM[k][0]);
  return { isi, gaya, kosongPdf };
}
function kGambar() {
  grid('k-tabel', kTampil, K_KOLOM.map(k => [k[0], k[1], 0, k[3]]), {
    sel: (o, [nama, f]) => KOL_ITEM[nama] && o.item.length ? '<td class="berpita">' + o.item.map(b => '<div class="pita ' + kategori(b.st).k + (cocokItem(b) ? ' tebal' : '') + (pnCocok(o.c, b.pn) ? ' cocok' : '') + '">' + esc(b[KOL_ITEM[nama]]) + '</div>').join('') + '</td>' : '<td' + (nama === 'Description' ? ' style="min-width:280px;white-space:normal"' : '') + (o.cek === BEDA_PN && (nama === 'P/N robbing' || nama === 'P/N check') ? ' class="beda"' : '') + '>' + (nama === 'Completeness' ? '<span class="tag ' + (o.lengkap === LENGKAP[0][0] ? 'ok' : o.lengkap === LENGKAP[3][0] ? 'no' : 'gap') + '">' + esc(f(o)) + '</span>' : esc(f(o))) + '</td>',
    klik: o => o.c ? detail(o.c) : toast('This order is not yet linked to any case.'),
    sesudah: l => { const n = l.filter(o => o.cek === BEDA_PN).length; $('k-jumlah').innerHTML = l.length + ' order' + (l.length < kTampil.length ? ' of ' + kTampil.length : '') + (n ? ' · <span class="tag beda">' + n + ' orders with a different P/N</span>' : '') +
      '<br>Part status: ' + KATEGORI.map(x => '<span class="tag ' + x.k + '">' + x.label + ': ' + l.reduce((a, o) => a + o.item.filter(b => kategori(b.st) === x).length, 0) + '</span>').join(' '); } });
}
const bagianKomparasi = (list, ringkas) => [
  { judul: 'Robbing orders', maks: K_KOLOM.length, kepala: K_KOLOM.map(k => k[0]), lebar: K_KOLOM.map(k => k[2]), ...barisKomparasi(list) },
  ...(ringkas ? [{ judul: 'Project comparison', maks: 14, kepala: K_KEPALA, lebar: [16, 13, 12, 9, 9, 10, 10, 11, 10, 11, 9, 9, 14, 11], isi: ringkas.map(r => r.map(String)) }] : [])];
['k-proyek','k-jenis','k-status','k-lengkap'].forEach(i => $(i).onchange = kSaring); $('k-cari').oninput = kSaring;
$('k-reset').onclick = () => { bersih('k-tabel'); ['k-proyek','k-jenis','k-status','k-lengkap','k-cari'].forEach(i => $(i).value = ''); kSaring(); };
function unduhKomparasi(bentuk) {
  const l = keadaan('k-tabel').hasil, tersaring = l.length < ordo.length || Object.keys(keadaan('k-tabel').f).length > 0;
  laporkan(bentuk, 'JC and MDR comparison', bagianKomparasi(l, tersaring ? null : komparasi.baris), l.length + (tersaring ? ' of ' + ordo.length : '') + ' orders | created ' + stempel() + ketSaring('k-tabel', K_KOLOM));
}
$('k-xlsx').onclick = () => unduhKomparasi('Excel');
$('k-pdf').onclick = () => unduhKomparasi('PDF');

const statusMdr = c => !c.orders || !c.orders.length ? c.mdrStatus || 'Cannot be checked' : c.calon ? 'Possible order, please check' : c.orders[0].status;
const orderTeks = c => c.orders && c.orders.length ? c.orders.map(o => (c.calon ? 'Possible: ' : '') + o.jenis + ' ' + o.no).join('\n') : c.mdrStatus || '';
const orderDesk = c => (c.orders || []).map(o => o.desc).join('\n');
const orderStat = c => (c.orders || []).map(o => o.status).join('\n');
const namaSumber = v => v === 'WA' ? 'WAG Part Transfer' : v;
const temuanMdr = c => c.src && c.src.length === 1 && c.src[0] === 'MDR' ? '<span class="tag st">Finding from MDR</span> ' : '';
const orderHtml = c => c.orders && c.orders.length ? temuanMdr(c) + (c.calon ? '<span class="tag gap">Possible, please check</span>' : '') + c.orders.map(o => '<div class="ord"><div><b>' + esc(o.jenis + ' ' + o.no) + '</b> <span class="tag st">' + esc(o.status) + '</span></div><small>' + esc(o.desc) + '</small></div>').join('') : '<span class="tag' + (c.mdrStatus === 'No MDR yet' ? ' gap' : '') + '">' + esc(c.mdrStatus || '') + '</span>';
const proyekAktif = reg => projek.filter(p => p.reg === reg && idTampil.includes(p.id));
const lfMs = reg => cfg.lf && cfg.lf[reg] ? +Engine.tgl(cfg.lf[reg]) : 0;
const lfTeks = reg => !proyekAktif(reg).length ? '-' : cfg.lf && cfg.lf[reg] ? tgl(cfg.lf[reg]) : 'Not filled in';
const lfKurang = () => [...new Set(projek.filter(p => idTampil.includes(p.id)).map(p => p.reg))].filter(r => !(cfg.lf && cfg.lf[r]));
let menu = 'beranda';
const PERAN = [['viewer', 'Viewer (view only)'], ['editor', 'Editor'], ['admin', 'Admin']];
const namaPeran = p => p === 'admin' ? 'Admin' : p === 'editor' ? 'Editor' : 'Viewer';
const bisaUbah = () => !!sesi && (sesi.peran === 'admin' || sesi.peran === 'editor');
const bisaAdmin = () => !!sesi && sesi.peran === 'admin';
function ingatkanLf() {
  const k = lfKurang(), el = $('lf-warn');
  el.hidden = !k.length || ['panduan', 'skrip', 'akun', 'master'].includes(menu);
  if (el.hidden) return;
  el.innerHTML = '<div><b>Last Flight Date not filled in: ' + esc(k.join(', ')) + '</b><small>The robbing date fit for this aircraft cannot be confirmed yet, and the Base or Line direction is still estimated from the Start Date.' +
    (bisaAdmin() ? '' : ' Please ask an admin to fill it in.') + '</small></div>' + (bisaAdmin() && menu !== 'proyek' ? '<button type="button">Fill in now</button>' : '');
  if (el.querySelector('button')) el.querySelector('button').onclick = () => lihat('proyek');
}
/** Posisi tanggal kasus terhadap masa grounded pesawat donor: sejak Last Flight Date sampai RTS */
function periode(c) {
  const ps = proyekAktif(c.donor);
  if (!ps.length) return 'Donor is not a running project';
  const lfd = lfMs(c.donor);
  if (!lfd) return 'Last Flight not filled in';
  if (!c.d) return 'No date';
  const akhir = ps.map(p => Engine.tgl(p.revRts || p.planRts || p.rts)).filter(Boolean);
  if (c.d < lfd) return 'Before Last Flight';
  return akhir.length && c.d > Math.max(...akhir) ? 'After RTS' : 'While grounded';
}
const jadwal = p => '<div class="jadwal">' + [['Last Flight', lfTeks(p.reg)], ['Start Date', p.mulai], ['Plan RTS', p.planRts], ['Revised RTS', p.revRts]].map(([k, v]) => '<span' + (v === 'Not filled in' ? ' class="kosong"' : '') + '><small>' + k + '</small><b>' + esc(v || '-') + '</b></span>').join('') + '</div>';
const KOLOM = [['Date', c => c.tanggal || 'No date'], ['Last Flight donor', c => lfTeks(c.donor)], ['Project period', periode], ['Direction', c => '<span class="tag ' + ['bb', 'bl', ''][kelompok(c)] + '">' + esc(c.arah) + '</span>', 1, c => [c.arah]], ['Donor', c => c.donor], ['Recipient', c => c.recip],
  ['P/N', c => c.pn], ['Part', namaPart], ['S/N donor', c => c.sn], ['Recipient S/N', c => c.snR], ['Donor Order', c => c.posisi], ['Recipient Order', c => c.ordR], ['No. RMS', c => c.rms], ['Qty', c => c.qty], ['UMR', c => c.umr], ['UMR status', c => c.umrStatus], ['No. PO (MRM)', poMrm], ['No. PO (UMR)', c => c.poUmr], ['Order MDR / JC', orderHtml, 1, c => orderTeks(c).split('\n')], ['Source', c => c.src.map(namaSumber).join(', ')], ['Material (MRM)', c => c.matStatus],
  ['Incomplete', c => c.tindak === 'Done' ? '<span class="tag ok">Done</span>' : c.gap.map(g => '<span class="tag gap">' + esc(g) + '</span>').join(''), 1, c => c.tindak === 'Done' ? ['Done'] : c.gap]];
/** Urutan kolom per tabel. Data diurutkan sebelum dipotong per halaman, jadi berlaku untuk seluruh baris */
const URUT = {};
const kunciUrut = v => {
  const t = String(v == null ? '' : v).replace(/<[^>]*>/g, ' ').trim();
  if (!t || t === '-' || t === 'No date' || t === 'Not filled in') return null;
  if (/^(\d{4}-\d{2}-\d{2}|\d{1,2} [A-Za-z]{3} \d{4})/.test(t)) { const d = Engine.tgl(t); if (d) return +d; }
  return /^-?\d+(\.\d+)?%?$/.test(t) ? parseFloat(t) : t.toLowerCase();
};
function urutkan(id, list, nilai) {
  const u = URUT[id]; if (!u || !nilai[u.i]) return list;
  return list.map(x => [x, kunciUrut(nilai[u.i](x))]).sort((a, b) => a[1] === b[1] ? 0 : a[1] === null ? 1 : b[1] === null ? -1 :
    u.arah * (typeof a[1] === 'number' && typeof b[1] === 'number' ? a[1] - b[1] : String(a[1]).localeCompare(String(b[1]), 'id', { numeric: true }))).map(x => x[0]);
}
function tandaiUrut(id) {
  $(id).querySelectorAll('thead th').forEach((th, i) => {
    if (!th.textContent.trim()) return;
    const u = URUT[id], aktif = u && u.i === i;
    th.classList.add('bisa-urut'); th.tabIndex = 0; th.title = 'Click to sort';
    th.classList.toggle('naik', !!aktif && u.arah === 1); th.classList.toggle('turun', !!aktif && u.arah === -1);
    th.setAttribute('aria-sort', aktif ? (u.arah === 1 ? 'ascending' : 'descending') : 'none');
    th.onclick = () => { URUT[id] = !aktif ? { i, arah: 1 } : u.arah === 1 ? { i, arah: -1 } : null; ULANG[id](); };
    th.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); th.onclick(); } };
  });
}
const ulangGrid = id => () => { GRID[id].hal = 0; GRID[id].gambar(); };
const ULANG = { tabel: ulangGrid('tabel'), 'pw-tab': ulangGrid('pw-tab'), 't-tabel': ulangGrid('t-tabel'), 'm-tabel': ulangGrid('m-tabel'), 'k-tabel': ulangGrid('k-tabel'), 'k-ringkas': () => komparasi(), 'u-tabel': ulangGrid('u-tabel'), 'a-daftar': () => muatAkun() };
const nilaiKolom = kolom => kolom.map(k => k[1]);
/** Tabel dengan filter per kolom (pilih banyak, seperti Excel), urut, dan halaman */
const GRID = {}, UKURAN = [10, 25, 50, 100, 250, 0];
const keadaan = id => GRID[id] || (GRID[id] = { f: {}, hal: 0, per: 25, hasil: [] });
const bersih = id => { const g = keadaan(id); g.f = {}; g.lg = {}; g.hal = 0; };
// filter legend: beberapa pilihan dalam satu legend = salah satu, antar legend = semuanya
const LG_COCOK = {
  mrm: (x, v, ambil) => ambil(x).some(b => !MRM_ABAIKAN.test(b.st) && v.has(namaMrm(b.st))),
  umr: (x, v) => v.has(x.umr ? namaUmr(x) : LG_TANPA_UMR),
  beda: x => cekPn(x) === BEDA_PN
};
const LG_TANPA_UMR = 'No UMR yet';
const lolosLg = (x, g, ambil) => Object.entries(g.lg || {}).every(([jenis, v]) => !v.size || LG_COCOK[jenis](x, v, ambil));
// kolom berisi gabungan: filter memakai tiap item, tabel tetap menampilkan gabungannya
const pecah = v => String(v ?? '').split(/,\s*|\n/).filter(Boolean);
const statusMat = v => { const h = [...String(v ?? '').matchAll(/(.+?)\s*\(\d+\)(?:,\s*|$)/g)].map(m => m[1].trim()); return h.length ? [...new Set(h)] : pecah(v); };
const PECAH = { 'Material (MRM)': statusMat };
['P/N', 'P/N robbing', 'P/N material (MRM)', 'No. PO (MRM)', 'No. PO (UMR)', 'UMR', 'No. RMS', 'S/N donor', 'Recipient S/N', 'Donor Order', 'Recipient Order', 'Source', 'Incomplete'].forEach(k => PECAH[k] = pecah);
const nilaiSel = (x, k) => { const v = k[3] ? k[3](x) : PECAH[k[0]] ? PECAH[k[0]](k[1](x)) : k[1](x); return (Array.isArray(v) ? (v.length ? v : ['']) : [v]).map(a => String(a ?? '').trim()); };
const lolos = (x, g, kolom, kecuali) => Object.entries(g.f).every(([i, set]) => +i === kecuali || !kolom[i] || nilaiSel(x, kolom[i]).some(v => set.has(v)));
const IKON_SARING = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>';
function grid(id, list, kolom, o = {}) {
  const g = keadaan(id), ulang = () => grid(id, list, kolom, o);
  g.gambar = ulang;
  const dasar = list.filter(x => lolos(x, g, kolom));
  g.hasil = urutkan(id, dasar.filter(x => lolosLg(x, g, o.ambil || itemKasus)), kolom.map(k => k[1]));
  const n = g.hasil.length, per = g.per || n || 1, jmlHal = Math.max(1, Math.ceil(n / per));
  g.hal = Math.min(g.hal, jmlHal - 1);
  const l = g.hasil.slice(g.hal * per, g.hal * per + per);
  const el = $(id), geser = el.scrollLeft;
  const sel = o.sel || ((x, k) => k[4] ? '<td class="' + k[4].kelas + '">' + k[4].html(x) + '</td>' : '<td' + (k[1] === orderHtml ? ' class="mdr"' : '') + '>' + (k[2] ? k[1](x) : esc(k[1](x))) + '</td>');
  el.innerHTML = '<table><thead><tr>' + kolom.map(k => '<th>' + k[0] + '</th>').join('') + '</tr></thead><tbody>' +
    l.map(x => '<tr>' + kolom.map(k => sel(x, k)).join('') + '</tr>').join('') + '</tbody></table>' + (n ? '' : '<p class="sub" style="padding:0 10px">No data.</p>');
  el.scrollLeft = geser;
  el.querySelectorAll('tbody tr').forEach((tr, i) => tr.onclick = () => (o.klik || detail)(l[i]));
  tandaiUrut(id);
  el.querySelectorAll('thead th').forEach((th, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'saring-kol' + (g.f[i] ? ' aktif' : ''); b.innerHTML = IKON_SARING;
    b.title = 'Column filter ' + kolom[i][0]; b.setAttribute('aria-label', b.title);
    b.onclick = ev => { ev.stopPropagation(); bukaSaring(b, list, kolom, g, i, ulang); };
    b.onkeydown = ev => ev.stopPropagation();
    th.appendChild(b);
  });
  let h = $(id + '-hlm');
  if (!h) { h = document.createElement('div'); h.id = id + '-hlm'; h.className = 'halaman'; el.after(h); }
  const aktif = Object.keys(g.f).length, tombol = (a, label, teks, mati) => '<button type="button" data-h="' + a + '" aria-label="' + label + '"' + (mati ? ' disabled' : '') + '>' + teks + '</button>';
  h.innerHTML = '<label>Rows per page <select>' + UKURAN.map(u => '<option value="' + u + '"' + (u === g.per ? ' selected' : '') + '>' + (u || 'All') + '</option>').join('') + '</select></label>' +
    '<span class="nav-hal">' + tombol(0, 'First page', '«', !g.hal) + tombol(g.hal - 1, 'Previous page', '‹', !g.hal) + '<span>Page ' + (g.hal + 1) + ' / ' + jmlHal + '</span>' +
    tombol(g.hal + 1, 'Next page', '›', g.hal >= jmlHal - 1) + tombol(jmlHal - 1, 'Last page', '»', g.hal >= jmlHal - 1) + '</span>' +
    '<span class="sub">' + (n ? (g.hal * per + 1) + ' to ' + (g.hal * per + l.length) + ' of ' + n : '0 rows') + '</span>' +
    (aktif ? '<button type="button" class="hapus-saring">Clear column filters (' + aktif + ')</button>' : '');
  h.querySelector('select').onchange = ev => { g.per = +ev.target.value; g.hal = 0; ulang(); };
  h.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { g.hal = +b.dataset.h; ulang(); el.scrollTop = 0; });
  if (aktif) h.querySelector('.hapus-saring').onclick = () => { bersih(id); ulang(); };
  if (o.sesudah) o.sesudah(g.hasil, dasar);
}
let tutupSaring = () => {};
function bukaSaring(tbl, list, kolom, g, i, ulang) {
  tutupSaring();
  // seperti Excel: pilihan mengikuti filter kolom lain yang sedang aktif
  const hit = new Map();
  list.filter(x => lolos(x, g, kolom, i)).forEach(x => new Set(nilaiSel(x, kolom[i])).forEach(v => hit.set(v, (hit.get(v) || 0) + 1)));
  const urutNilai = (a, b) => { const x = kunciUrut(a), y = kunciUrut(b); return x === y ? 0 : x === null ? 1 : y === null ? -1 : typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'id', { numeric: true }); };
  const semua = [...hit.keys()].sort(urutNilai), pilih = new Set(semua.filter(v => !g.f[i] || g.f[i].has(v)));
  const tampilan = v => v ? bulanTeks(tgl(v)) : '(Empty)';
  const p = document.createElement('div'); p.className = 'popsaring'; p.setAttribute('role', 'dialog');
  p.innerHTML = '<b>' + esc(kolom[i][0]) + '</b><input type="search" placeholder="Search values"><label class="semua"><input type="checkbox"> (Select all)</label><label class="tambah" style="display:none"><input type="checkbox"> Add to the active filter</label><div class="daftar"></div><div class="galat"></div>' +
    '<div class="aksi"><button type="button" data-a="hapus">Clear filter</button><button type="button" data-a="batal">Cancel</button><button type="button" class="utama" data-a="ok">Apply</button></div>';
  document.body.appendChild(p);
  const cari = p.querySelector('input[type=search]'), kotakSemua = p.querySelector('.semua input'), daftar = p.querySelector('.daftar');
  // seperti "Add current selection to filter" di Excel
  const barisTambah = p.querySelector('.tambah'), kotakTambah = barisTambah.querySelector('input');
  const cocok = () => { const q = cari.value.trim().toLowerCase(); return q ? semua.filter(v => (tampilan(v) + ' ' + v).toLowerCase().includes(q)) : semua; };
  const tandaSemua = () => { const c = cocok(), k = c.filter(v => pilih.has(v)).length; kotakSemua.checked = !!k && k === c.length; kotakSemua.indeterminate = !!k && k < c.length; };
  const isiDaftar = () => {
    const c = cocok();
    daftar.innerHTML = c.slice(0, 300).map(v => '<label><input type="checkbox" data-i="' + semua.indexOf(v) + '"' + (pilih.has(v) ? ' checked' : '') + '> <span>' + esc(tampilan(v)) + '</span><em>' + hit.get(v) + '</em></label>').join('') +
      (c.length > 300 ? '<div class="sub">' + (c.length - 300) + ' more values, type to search.</div>' : c.length ? '' : '<div class="sub">No matches.</div>');
    tandaSemua();
  };
  daftar.onchange = ev => { const v = semua[ev.target.dataset.i]; ev.target.checked ? pilih.add(v) : pilih.delete(v); tandaSemua(); };
  kotakSemua.onchange = () => { cocok().forEach(v => kotakSemua.checked ? pilih.add(v) : pilih.delete(v)); isiDaftar(); };
  cari.oninput = () => { // saat mencari, hasil pencarian otomatis terpilih
    if (cari.value.trim()) { pilih.clear(); cocok().forEach(v => pilih.add(v)); } else { pilih.clear(); semua.forEach(v => { if (!g.f[i] || g.f[i].has(v)) pilih.add(v); }); }
    barisTambah.style.display = g.f[i] && cari.value.trim() ? '' : 'none';
    isiDaftar();
    // popup bertambah tinggi: geser ke atas agar tombol tetap terlihat
    if (innerWidth > 900) p.style.top = Math.max(8, Math.min(parseFloat(p.style.top) || 8, innerHeight - p.offsetHeight - 8)) + 'px';
  };
  const terap = () => {
    const hasil = cocok().filter(v => pilih.has(v));
    if (!hasil.length) return p.querySelector('.galat').textContent = 'Select at least one value.';
    const baru = new Set(hasil);
    if (g.f[i] && cari.value.trim() && kotakTambah.checked) g.f[i].forEach(v => baru.add(v));
    if (semua.every(v => baru.has(v))) delete g.f[i]; else g.f[i] = baru;
    g.hal = 0; tutup(); ulang();
  };
  cari.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); terap(); } };
  const luar = ev => { if (!p.contains(ev.target)) tutup(); }, esc_ = ev => { if (ev.key === 'Escape') tutup(); };
  // tutup hanya bila tombolnya benar-benar bergeser setelah popup muncul
  const awal = tbl.getBoundingClientRect();
  const gulir = ev => { const k = tbl.getBoundingClientRect(); if (innerWidth > 900 && !p.contains(ev.target) && Math.abs(k.left - awal.left) + Math.abs(k.top - awal.top) > 4) tutup(); };
  function tutup() { p.remove(); document.removeEventListener('pointerdown', luar, true); document.removeEventListener('keydown', esc_); document.removeEventListener('scroll', gulir, true); tutupSaring = () => {}; }
  tutupSaring = tutup;
  p.querySelector('[data-a=ok]').onclick = terap;
  p.querySelector('[data-a=batal]').onclick = tutup;
  p.querySelector('[data-a=hapus]').onclick = () => { delete g.f[i]; g.hal = 0; tutup(); ulang(); };
  isiDaftar();
  if (innerWidth > 900) {
    const r = tbl.getBoundingClientRect();
    p.style.left = Math.max(8, Math.min(r.left, innerWidth - p.offsetWidth - 8)) + 'px';
    p.style.top = Math.max(8, Math.min(r.bottom + 4, innerHeight - p.offsetHeight - 8)) + 'px';
    cari.focus();
  }
  document.addEventListener('pointerdown', luar, true); document.addEventListener('keydown', esc_); document.addEventListener('scroll', gulir, true);
}
/** Registrasi yang dikenal: pemilik order dan yang tertulis lengkap di uraian */
function kenalReg(orders) {
  const k = new Set();
  (orders || []).forEach(([ac, , , desc]) => { k.add(Engine.reg(ac)); (String(desc || '').match(/\bPK\s*[-=]?\s*G[A-Z]{2}\b/gi) || []).forEach(x => k.add(Engine.reg(x))); });
  return k;
}
/** Pesawat penerima yang disebut uraian order. Kosong: uraian tidak menyebut penerima */
function tujuanOrder(desc, ac, kenal) {
  const s = Engine.lengkapReg(desc, kenal), t = new Set();
  for (const m of s.matchAll(/\b(?:taken|transfer\w*|support\w*|robb\w*|for|to)\b[\s.:,\-]*(?:(?:for|to|by|support\w*|a\/c|ac|aircraft)\b[\s.:,\-]*)*PK\s*[-=]?\s*([A-Z]{3})\b/gi)) t.add('PK-' + m[1].toUpperCase());
  t.delete(ac);
  // "... FROM PK-XXX" tanpa "taken/support": pesawat pemilik order justru penerima
  const d = !/taken|support/i.test(s) && s.match(/\bfrom\s+PK\s*[-=]?\s*([A-Z]{3})\b/i);
  if (d && 'PK-' + d[1].toUpperCase() !== ac) t.add(ac);
  return t;
}
/** Sudahkah robbing dibuatkan MDR: pasangan langsung, lalu REF logbook dan P/N pada seluruh order pesawat donor */
function cekMdr(list, orders, mulai) {
  const perAc = new Map(), rinci = new Map();
  (orders || []).forEach(([ac, no, jenis, desc, mat, status]) => {
    const reg = Engine.reg(ac);
    rinci.set(String(no), { no: String(no), jenis, desc: String(desc || ''), status: String(status || '').trim() || 'No status' });
    if (!perAc.has(reg)) perAc.set(reg, { pn: new Map(), ref: new Map() });
    const x = perAc.get(reg), tambah = (m, k) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(String(no)); };
    [...String(mat).split('\n'), ...[...String(desc).matchAll(/\bP\/?N\s*[:.]?\s*([A-Z0-9][A-Z0-9\-\/.]+)/gi)].map(m => m[1])].map(Engine.pn).filter(Boolean).forEach(p => tambah(x.pn, p));
    const r = String(desc).match(/\b([AC])ML\b[\s.]*(?:SEQ)?[\s.:]*(?:NO\b)?[\s.:]*C?\s*0*(\d{1,3})/i);
    if (r) tambah(x.ref, (r[1].toUpperCase() === 'A' ? 'T' : 'C') + Number(r[2]));
  });
  const sebut = s => [...s].slice(0, 3).join(', ') + (s.size > 3 ? ' and ' + (s.size - 3) + ' more' : '');
  const ambil = no => rinci.get(no) || { no, jenis: 'MDR', desc: '', status: 'Not in e-Monitoring' };
  // order yang sudah pasti milik suatu baris tidak ditawarkan lagi sebagai kemungkinan
  const milik = new Map();
  list.forEach(c => { if (!c.terhapus) String(c.mdr || '').split(', ').filter(Boolean).forEach(no => { if (!milik.has(no)) milik.set(no, []); milik.get(no).push(c); }); });
  const kenal = kenalReg(orders);
  list.forEach(c => {
    const set = (st, bukti, calon) => { c.mdrStatus = st; c.mdrBukti = bukti || ''; c.orders = (calon ? [...calon].slice(0, 3) : String(c.mdr || '').split(', ').filter(Boolean)).map(ambil); c.calon = !!calon; c.gap = c.gap.filter(g => g !== 'MDR'); if (st === 'No MDR yet') c.gap.push('MDR'); };
    if (c.mdr) return c.perluRms ? set('Please check', 'Order ' + c.mdr + ': SEQ number matches, P/N does not yet') : set('MDR exists', 'Order ' + c.mdr);
    const reg = Engine.reg(c.donor), x = perAc.get(reg);
    if (!x) return set('Cannot be checked', 'Donor aircraft is outside the monitored projects');
    const lfd = lfMs(reg);
    if (lfd && c.d && c.d < lfd) return set('Cannot be checked', 'Robbing date is before the Last Flight Date');
    const od = String(c.posisi || '').match(/^([TC])[A-Z]{2}\d{4}(\d{2,3})[A-Z]\d+$/), lewatRef = od && x.ref.get(od[1] + Number(od[2]));
    // P/N alternatif dari UMR ikut dicari
    const pns = [c.pn, ...(c.pnLain || [])].filter(Boolean), lewatPn = new Set(pns.flatMap(p => [...(x.pn.get(p) || [])]));
    // order yang uraiannya menyebut penerima lain bukan bukti untuk baris ini
    const lain = new Set();
    const saring = asal => {
      const cocok = [...(asal || [])].filter(no => {
        const tj = tujuanOrder(rinci.get(no).desc, reg, kenal), ok = !c.recip || c.recip === reg || !tj.size || tj.has(c.recip);
        if (!ok) lain.add(no);
        return ok;
      });
      const bebas = cocok.filter(no => !milik.has(no)), sebutPenerima = bebas.filter(no => tujuanOrder(rinci.get(no).desc, reg, kenal).has(c.recip));
      // order milik baris lain hanya dicurigai dobel bila tanggalnya berdekatan (maksimal 7 hari)
      const pakai = cocok.filter(no => (milik.get(no) || []).some(o => o.recip === c.recip && o.pn === c.pn && (!o.d || !c.d || Math.abs(o.d - c.d) <= 7 * 864e5)));
      return { bebas, sebutPenerima, pakai };
    };
    const ref = saring(lewatRef), per = saring(lewatPn), calonRef = ref.sebutPenerima.length ? ref.sebutPenerima : ref.bebas;
    if (calonRef.length) return set('Please check', 'Logbook REF matches donor order ' + c.posisi + ': ' + sebut(new Set(calonRef)), calonRef);
    // part umum muncul di banyak order sehingga P/N saja tidak membuktikan apa pun, kecuali uraiannya menyebut penerima
    const calonPn = per.sebutPenerima.length ? per.sebutPenerima : per.bebas;
    if (calonPn.length > 5 || (calonPn.length && lewatPn.size > 5 && !per.sebutPenerima.length)) return set('Cannot be checked', 'Common part: P/N appears in ' + lewatPn.size + ' orders, AML/CML REF needed');
    if (calonPn.length) return set('Please check', 'Same P/N on ' + sebut(new Set(calonPn)), calonPn);
    const dobel = [...new Set([...ref.pakai, ...per.pakai])];
    if (dobel.length) return set('Please check', 'Order ' + sebut(new Set(dobel)) + ' is already recorded on another row with the same recipient and P/N. Check for duplicate data', dobel);
    if (!pns.length && !od) return set('Cannot be checked', 'P/N and donor order are empty');
    if (!lfd && mulai[reg] && c.d && c.d < mulai[reg]) return set('Cannot be checked', 'Last Flight Date not filled in');
    set('No MDR yet', 'No donor aircraft order matches by P/N or logbook REF' + (lain.size ? '. Orders for other aircraft ignored: ' + sebut(lain) : ''));
  });
}
let pwArah = 0, pwUmr = '', pwAc = '';
const ARAH_JUDUL = ['Base to Base', 'Base to Line', 'Other or unknown direction'];
const statusUmr = c => c.umr ? c.umrStatus || 'No portal status' : 'No UMR yet';
let pwKunci = statusUmr;
function pesawat() {
  const p = $('pw').value, l = kasus.filter(c => c.donor === p), g = i => l.filter(c => kelompok(c) === i);
  if (p !== pwAc) { pwAc = p; pwUmr = ''; pwArah = 0; bersih('pw-tab'); }
  const ke = i => () => { pwArah = i + 1; pwUmr = ''; pesawat(); $('pw-saklar').scrollIntoView({ behavior: 'smooth' }); };
  kartu('pw-kpi', [['Items taken', l.length, '#0b2a45', p, () => buka({ 'f-donor': p })], [BB, g(0).length, WARNA[0], '', ke(0)], [BL, g(1).length, WARNA[1], '', ke(1)],
    ['Needs follow-up', l.filter(perlu).length, '#d97706', '', () => { $('t-donor').value = p; tindak(); lihat('tindak'); }], ['Without UMR', l.filter(c => c.gap.includes('UMR')).length, '#b91c1c', '', () => buka({ 'f-donor': p, 'f-gap': 'UMR' })]]);
  grafik('pw-ke', hitungPer(l, c => c.recip).slice(0, 15), k => buka({ 'f-donor': p, 'f-recip': k }));
  // klik status UMR, MDR, atau periode menyaring tabel di bawahnya
  $('pw-proyek').innerHTML = proyekAktif(p).map(x => '<div class="box"><h3>' + esc(x.jenis) + '</h3><div class="sub">' + esc([x.hangar, 'Revision ' + x.rev].filter(Boolean).join(' · ')) + '</div>' + jadwal(x) + progres('Jobcard', x.jcC, x.jcT) + progres('MDR', x.mdrC, x.mdrT, 'h') + '</div>').join('') +
    '<div class="box"><h3>Fit with the running project</h3><div class="sub">Case dates compared with Last Flight Date and RTS. Click to filter.</div><div id="pw-periode"></div></div>';
  const saringTab = kunci => k => { pwKunci = kunci; pwUmr = k; if (pwArah && !g(pwArah - 1).some(c => kunci(c) === k)) pwArah = 0; pesawat(); $('pw-saklar').scrollIntoView({ behavior: 'smooth' }); };
  grafik('pw-umr', hitungPer(l, statusUmr), saringTab(statusUmr));
  grafik('pw-mdr', hitungPer(l, statusMdr), saringTab(statusMdr));
  grafik('pw-periode', hitungPer(l, periode), saringTab(periode));
  const isiTab = i => (i ? g(i - 1) : l).filter(c => !pwUmr || pwKunci(c) === pwUmr);
  $('pw-saklar').innerHTML = ['All data', BB, BL, 'Other / unknown direction'].map((n, i) => '<button type="button" role="tab" aria-selected="' + (i === pwArah) + '" class="' + (i === pwArah ? 'on' : '') + '">' + n + ' (' + isiTab(i).length + ')</button>').join('');
  [...$('pw-saklar').children].forEach((b, i) => b.onclick = () => { pwArah = i; pesawat(); });
  const baris = isiTab(pwArah);
  $('pw-saring').innerHTML = (pwUmr ? 'Filtered by ' + (pwKunci === statusMdr ? 'MDR order status' : pwKunci === periode ? 'Project period' : 'UMR status') + ': <b>' + esc(pwUmr) + '</b> <button type="button" id="pw-lepas">Clear filter</button> ' : '');
  if (pwUmr) $('pw-lepas').onclick = () => { pwUmr = ''; pesawat(); };
  grid('pw-tab', baris, P_KOLOM(), { sesudah: (h, d) => legendaPart('pw-legenda', 'pw-tab', d) });
}
/** Dialog pilihan arah sebelum mengunduh. Hasil: daftar kelompok terpilih, atau null bila batal */
function pilihArah(list, bentuk, awal) {
  return new Promise(selesai => {
    const el = $('modal'), n = [0, 1, 2].map(i => list.filter(c => kelompok(c) === i).length);
    // awal diisi (Per Pesawat): "Semua data" adalah satu tabel gabungan, pilihan awalnya sama dengan tab yang tampil
    const gabung = awal !== undefined, kotak = (i, teks) => '<label class="cek"><input type="checkbox" class="c-arah" value="' + i + '"' + (!gabung || i === awal ? ' checked' : '') + '> ' + teks + '</label>';
    el.innerHTML = '<form novalidate><h3>Download ' + bentuk + '</h3><p>' + (gabung ? 'Each choice becomes its own table in one file.' : 'Each direction is arranged separately in one file.') + '</p>' +
      (gabung ? kotak(-1, '<b>All data, one table (' + list.length + ')</b>') : '<label class="cek"><input type="checkbox" id="c-semua" checked> <b>All data (' + list.length + ')</b></label>') +
      ARAH_JUDUL.map((a, i) => kotak(i, a + ' (' + n[i] + ')')).join('') +
      '<div id="m-galat"></div><div class="aksi"><button type="button" id="m-batal">Cancel</button><button type="submit" class="utama">Download</button></div></form>';
    el.hidden = false;
    const cek = [...el.querySelectorAll('.c-arah')], tutup = v => { el.hidden = true; el.innerHTML = ''; selesai(v); };
    if (!gabung) {
      $('c-semua').onchange = () => cek.forEach(c => c.checked = $('c-semua').checked);
      cek.forEach(c => c.onchange = () => $('c-semua').checked = cek.every(x => x.checked));
    }
    $('m-batal').onclick = () => tutup(null);
    el.querySelector('form').onsubmit = e => { e.preventDefault(); const v = cek.filter(c => c.checked).map(c => Number(c.value)); if (!v.length) return $('m-galat').textContent = 'Select at least one direction.'; tutup(v); };
  });
}
/** Satu tabel per arah; masing-masing lembar Excel sendiri dan halaman PDF sendiri */
const perArah = (list, arah, kol, awalan = '') => arah.map(i => ({ ...tabelData(awalan + ARAH_JUDUL[i].replace(' or unknown', ''), list.filter(c => kelompok(c) === i), kol), baru: true }));
function buka(f) {
  bersih('tabel');
  ['f-arah','f-donor','f-recip','f-gap','f-tipe','f-bulan','f-cari'].forEach(i => $(i).value = f[i] || '');
  lihat('kasus'); saring();
}
function saring() {
  const v = i => $(i).value, q = v('f-cari').toLowerCase();
  tampil = kasus.filter(c => (!v('f-arah') || c.arah === v('f-arah')) && (!v('f-donor') || c.donor === v('f-donor')) && (!v('f-recip') || c.recip === v('f-recip')) &&
    (!v('f-tipe') || c.tipe === v('f-tipe')) && (!v('f-bulan') || c.tanggal.startsWith(v('f-bulan'))) &&
    (!v('f-gap') || (v('f-gap') === 'Complete' ? !c.gap.length : c.gap.some(g => g.split(' (')[0] === v('f-gap')))) &&
    (!q || [c.pn, c.part, c.umr, c.rms, c.mdr, c.posisi, c.donor, c.recip].join(' ').toLowerCase().includes(q)));
  keadaan('tabel').hal = 0; gambar();
}
function gambar() {
  grid('tabel', tampil, KOLOM, { sesudah: l => $('jumlah').textContent = l.length + ' cases' + (l.length < tampil.length ? ' of ' + tampil.length : '') });
}
const KELAS_UMUR = [['0 to 7 days', 0, 7, '#15803d'], ['8 to 30 days', 8, 30, '#d97706'], ['31 to 90 days', 31, 90, '#ea580c'], ['More than 90 days', 91, 1e9, '#b91c1c'], ['No date', null, null, '#64748b']];
let kelasUmur = -1;
function tindak() {
  const d = $('t-donor').value, l = kasus.filter(c => perlu(c) && (!d || c.donor === d)).sort((a, b) => (umur(b) ?? -1) - (umur(a) ?? -1));
  const di = (c, [, a, b]) => a === null ? umur(c) === null : umur(c) !== null && umur(c) >= a && umur(c) <= b;
  kartu('umur', KELAS_UMUR.map((k, i) => [k[0], l.filter(c => di(c, k)).length, k[3], kelasUmur === i ? 'currently shown' : 'click to filter', () => { kelasUmur = kelasUmur === i ? -1 : i; tindak(); }]));
  const t = kelasUmur < 0 ? l : l.filter(c => di(c, KELAS_UMUR[kelasUmur]));
  const kol = [['Age (days)', c => umur(c) ?? '-'], ...KOLOM, ['PIC', c => c.pic]];
  grid('t-tabel', t, kol);
}
// ---------- Monitor UMR: part Base yang diambil Line ----------
// 0 = belum ada UMR (UMR batal dianggap belum ada), 1 = perlu konfirmasi, 2 = ada UMR
const kelasUmr = c => !c.umr || /cancel/i.test(c.umrStatus) ? 0 : c.umrSrc === 'portal suggestion' ? 1 : 2;
const NAMA_UMR = ['No UMR yet', 'Needs confirmation', 'Has UMR'];
// ---------- Komparasi order JC/MDR dan material MRM per part (Per Pesawat dan Monitor UMR) ----------
let petaOrder = null, petaSumber = null;
function barisMrm(reg, no) {
  if (petaSumber !== data.mdr) { petaSumber = data.mdr; petaOrder = new Map(); (data.mdr || []).concat((data.orderSemua || []).filter(o => o[6]).map(o => ({ Order: o[1], _proyek: o[0], _baris: o[6] }))).forEach(m => { const k = String(m.Order || '').trim(); if (k) { if (!petaOrder.has(k)) petaOrder.set(k, []); petaOrder.get(k).push(m); } }); }
  const l = petaOrder.get(String(no).trim()) || [], sama = l.filter(m => String(m._proyek || '').toUpperCase().trim() === reg);
  return (sama.length ? sama : l).slice(-1)[0];
}
const pecahBaris = v => [...new Set(String(v || '').split('\n').map(x => x.trim()).filter(Boolean))];
// true bila P/N material sama dengan part yang di-robbing (termasuk P/N alternatif)
// tanda hubung dan titik diabaikan: RD-FW8790-51 sama dengan RDFW8790-51
const kunciPn = v => Engine.pn(v).replace(/[^A-Z0-9]/g, '');
const pnCocok = (c, pn) => !!(c && c.pn) && pn !== '-' && !!kunciPn(pn) && [c.pn, ...(c.pnLain || [])].some(v => kunciPn(v) === kunciPn(pn));
// satu baris per part material dari seluruh order milik kasus
function itemKasus(c) {
  const hasil = [];
  (c.orders || []).forEach(o => {
    const m = barisMrm(c.donor, o.no) || {}, b = m._baris || [];
    if (b.length) b.forEach(x => hasil.push({ no: o.no, pn: String(x[0] || '-').toUpperCase(), st: x[1] || '-', po: x[2] || '-' }));
    else {
      const pn = pecahBaris(m['Material Requirement']).map(x => x.toUpperCase());
      (pn.length ? pn : ['-']).forEach((x, i) => hasil.push({ no: o.no, pn: x, st: i ? '-' : m._mat || '-', po: i ? '-' : m._po || '-' }));
    }
  });
  return hasil;
}
function cekPn(c) {
  const bahan = itemKasus(c).map(b => b.pn).filter(x => x !== '-').map(kunciPn).filter(Boolean);
  return c.pn && bahan.length ? ([c.pn, ...(c.pnLain || [])].some(v => bahan.includes(kunciPn(v))) ? 'Same P/N' : 'Different P/N') : '';
}
const nilaiItem = (c, k) => itemKasus(c).map(b => b[k]);
const teksOrder = c => c.orders && c.orders.length ? orderTeks(c) : c.mdrStatus || '';
const pita = k => ({ kelas: 'berpita', html: c => itemKasus(c).map(b => '<div class="pita ' + kategori(b.st).k + (pnCocok(c, b.pn) ? ' cocok' : '') + '">' + esc(b[k]) + '</div>').join('') });
const BANDING = [
  // label (Possible, Finding from MDR, No MDR yet) selalu di atas nomor order, rata tengah
  ['Order JC / MDR', c => '<div class="order-sel">' + (c.calon ? '<span class="tag gap">Possible</span>' + (c.orders || []).map(o => '<span>' + esc(o.jenis + ' ' + o.no) + '</span>').join('')
    : (c.orders || []).length ? temuanMdr(c) + c.orders.map(o => '<b>' + esc(o.jenis + ' ' + o.no) + '</b>').join('') : '<span class="tag' + (c.mdrStatus === 'No MDR yet' ? ' gap' : '') + '">' + esc(c.mdrStatus || '-') + '</span>') + '</div>', 1, c => teksOrder(c).split('\n')],
  ['Order description', orderDesk, 0, c => orderDesk(c).split('\n'), { kelas: 'uraian', html: c => esc(orderDesk(c)).replace(/\n/g, '<br>') }],
  ['Order status', orderStat, 0, c => orderStat(c).split('\n'), { kelas: 'berpita', html: c => esc(orderStat(c)).replace(/\n/g, '<br>') }],
  ['P/N material (MRM)', c => nilaiItem(c, 'pn').join('\n'), 0, c => nilaiItem(c, 'pn'), pita('pn')],
  ['Material status (MRM)', c => nilaiItem(c, 'st').join('\n'), 0, c => nilaiItem(c, 'st'), pita('st')],
  ['No. PO (MRM)', c => nilaiItem(c, 'po').join('\n'), 0, c => nilaiItem(c, 'po'), pita('po')],
  ['P/N check', cekPn, 0, c => [cekPn(c)], { kelas: '', html: c => cekPn(c) === BEDA_PN ? '<span class="tag beda">' + BEDA_PN + '</span>' : esc(cekPn(c)) }]];
const DIGANTI = ['Order MDR / JC', 'Material (MRM)', 'No. PO (MRM)', 'Order text', 'Order status'];
// sisipkan kolom komparasi tepat setelah kolom part
const denganBanding = (kolom, banding) => { const l = kolom.filter(k => !DIGANTI.includes(k[0])), i = l.findIndex(k => k[0] === 'Part' || k[0] === 'Part name'); return [...l.slice(0, i + 1), ...banding, ...l.slice(i + 1)]; };
// legend status di atas tabel: satu panel, satu baris per jenis warna
const lgChip = (warna, teks, jumlah, kelas = '') => '<span class="lg-chip ' + kelas + '"><i style="background:' + warna + '"></i>' + teks + (jumlah == null ? '' : '<b>' + jumlah.toLocaleString('en-GB') + '</b>') + '</span>';
// chip yang bisa diklik untuk memfilter tabel
const lgTombol = (g, jenis, nilai, warna, teks, jumlah, kelas = '') => { const aktif = !!(g.lg && g.lg[jenis] && g.lg[jenis].has(nilai));
  return '<button type="button" class="lg-chip ' + kelas + (aktif ? ' on' : '') + '" aria-pressed="' + aktif + '" data-lg="' + jenis + '" data-v="' + esc(nilai) + '" title="Click to filter the table"><i style="background:' + warna + '"></i><span>' + esc(teks) + '</span><b>' + jumlah.toLocaleString('en-GB') + '</b></button>'; };
const lgBaris = (judul, isi) => '<div class="lg-baris"><span class="lg-judul">' + judul + '</span><div>' + isi + '</div></div>';
// satu bar bertumpuk: lebar segmen sebanding jumlahnya
const lgBar = (jenis, isi) => { const total = isi.reduce((a, s) => a + s[1], 0);
  return '<div class="lg-bar">' + isi.filter(s => s[1]).map(([teks, n, warna]) => '<span data-lg="' + jenis + '" data-v="' + esc(teks) + '" style="flex-grow:' + n + ';--w:' + warna + '" title="' + esc(teks) + ': ' + n.toLocaleString('en-GB') + ' (' + Math.round(n / total * 100) + '%)">' + (n / total >= .03 ? n.toLocaleString('en-GB') : '') + '</span>').join('') + '</div>'; };
// satu baris legend; pilihan yang sedang aktif tetap tampil walaupun jumlahnya 0
function lgKelompok(g, jenis, judul, isi) {
  const ada = new Set(isi.map(x => x[0]));
  const semua = [...isi, ...[...((g.lg && g.lg[jenis]) || [])].filter(v => !ada.has(v)).map(v => [v, 0, '#94a3b8'])];
  return lgBaris(judul, lgBar(jenis, semua) + semua.map(([t, n, w]) => lgTombol(g, jenis, t, w, t, n)).join(''));
}
const lgCatatan = tambahan => '<div class="lg-catatan"><span class="lg-contoh">P/N</span>Colour block = P/N matches the robbed part' + (tambahan || '') + '</div>';
// id = tabel yang difilter; list = data sebelum filter legend; denganUmr menambah baris status UMR
function legendaPart(el, id, list, ambil = itemKasus, denganUmr = false) {
  const g = keadaan(id), beda = list.filter(c => cekPn(c) === BEDA_PN).length, pilih = g.lg || (g.lg = {});
  const aktif = Object.values(pilih).some(v => v.size);
  let html = lgKelompok(g, 'mrm', 'Material Status MRM Base', indikatorMrm(list.flatMap(c => ambil(c))).map(([t, n, w]) => [t, n, '#' + w]));
  if (denganUmr) html += lgKelompok(g, 'umr', 'UMR status <small>row colour, lighter</small>', [...indikatorUmr(list).map(([t, n, w]) => [t, n, w]), [LG_TANPA_UMR, list.filter(c => !c.umr).length, '#cbd5e1']]);
  if (beda || (pilih.beda && pilih.beda.size)) html += lgBaris('P/N check', lgTombol(g, 'beda', '1', '#7c3aed', 'Parts with a different P/N', beda, 'beda'));
  $(el).innerHTML = html + lgCatatan(denganUmr ? ' <em>·</em> Plain text = similar P/N, please check' : '') +
    (aktif ? '<div class="lg-reset"><button type="button">Clear legend filter</button></div>' : '');
  const ulang = () => { g.hal = 0; g.gambar(); };
  $(el).onclick = e => {
    if (e.target.closest('.lg-reset button')) { g.lg = {}; return ulang(); }
    const t = e.target.closest('[data-lg]');
    if (!t) return;
    const set = pilih[t.dataset.lg] || (pilih[t.dataset.lg] = new Set());
    set.has(t.dataset.v) ? set.delete(t.dataset.v) : set.add(t.dataset.v);
    ulang();
  };
}
const BANDING_EKSPOR = [['Order JC / MDR', teksOrder, 20], ['Order description', orderDesk, 40], ['Order status', orderStat, 14], ['P/N material (MRM)', null, 20, 'pn'], ['Material status (MRM)', null, 28, 'st'], ['No. PO (MRM)', null, 16, 'po'], ['P/N check', cekPn, 13]];
// warna blok dibuat tipis seperti aliran pada diagram: warna kategori dicampur putih
const tipis = (hex, a = .2) => hex.match(/../g).map(h => Math.round(255 - (255 - parseInt(h, 16)) * a).toString(16).padStart(2, '0')).join('').toUpperCase();
const gayaPart = m => m.cocok ? { fg: m.warna.fg, bg: tipis(m.warna.fg), tebal: true } : { fg: m.warna.fg };
// ekspor: satu baris per part material supaya tiap part punya warna status sendiri
function tabelBanding(judul, list, kolom, ambil = itemKasus, banding = BANDING_EKSPOR) {
  const kol = denganBanding(kolom, banding), isi = [], meta = [];
  list.forEach(c => { const it = ambil(c); (it.length ? it : [null]).forEach((b, i) => {
    isi.push(kol.map(k => String((k[3] ? (b ? b[k[3]] : '') : k[1](c)) ?? '')));
    meta.push({ lanjut: i > 0, warna: b ? kategori(b.st) : null, cocok: !!b && pnCocok(c, b.pn), beda: cekPn(c) === BEDA_PN });
  }); });
  return { judul, maks: kol.length, kepala: kol.map(k => k[0]), lebar: kol.map(k => k[2]), isi,
    gaya: (r, k) => meta[r].warna && kol[k][3] ? gayaPart(meta[r]) : meta[r].beda && (kol[k][0] === 'P/N' || kol[k][0] === 'P/N check') ? { fg: '7C3AED', tebal: true } : null,
    // di PDF, kolom tingkat kasus tidak diulang pada part material kedua dan seterusnya
    kosongPdf: (r, k) => meta[r].lanjut && !kol[k][3] && !['P/N', 'Date'].includes(kol[k][0]) };
}

const M_KOLOM_DASAR = [['Date', c => c.tanggal || 'No date'], ['Base aircraft', c => c.donor], ['Taken by (Line)', c => c.recip], ['P/N', c => c.pn], ['Part', namaPart], ['Qty', c => c.qty],
  ['UMR', c => c.umr], ['Group', c => '<span class="tag ' + ['gap', '', 'ok'][kelasUmr(c)] + '">' + NAMA_UMR[kelasUmr(c)] + '</span>', 1, c => [NAMA_UMR[kelasUmr(c)]]],
  ['UMR status', c => c.umrStatus], ['No. PO (UMR)', c => c.poUmr], ['No. PO (MRM)', poMrm], ['Order MDR / JC', orderHtml, 1, c => orderTeks(c).split('\n')], ['Material (MRM)', c => c.matStatus], ['No. RMS', c => c.rms], ['Age (days)', c => umur(c) ?? '-']];
const M_KOLOM = denganBanding(M_KOLOM_DASAR, BANDING);
const P_KOLOM = () => denganBanding(KOLOM, BANDING);
function monitor() {
  const d = $('m-donor').value, a = $('m-ada').value, q = $('m-cari').value.trim().toLowerCase();
  const dasar = kasus.filter(c => c.arah === BL && (!d || c.donor === d) && (!q || [c.pn, namaPart(c), c.umr, c.recip, c.donor].join(' ').toLowerCase().includes(q)));
  const pilih = v => { $('m-ada').value = v; keadaan('m-tabel').hal = 0; monitor(); };
  kartu('m-kpi', [['Parts taken by Line', dasar.length, '#1b3650', 'show all', () => pilih('')],
    ...[['#b91c1c', 'request the UMR number from the taker'], ['#d97706', 'number is still an app suggestion'], ['#15803d', 'monitor the replacement']].map((w, i) => [NAMA_UMR[i], dasar.filter(c => kelasUmr(c) === i).length, w[0], w[1], () => pilih(String(i))])]);
  const l = dasar.filter(c => a === '' || kelasUmr(c) === +a).sort((x, y) => String(y.tanggal).localeCompare(String(x.tanggal)));
  $('m-salin').hidden = a !== '0';
  grid('m-tabel', l, M_KOLOM, { sesudah: (h, d) => { $('m-jumlah').textContent = h.length + ' part'; legendaPart('m-legenda', 'm-tabel', d); } });
}
['m-donor', 'm-ada'].forEach(i => $(i).onchange = () => { keadaan('m-tabel').hal = 0; monitor(); });
$('m-cari').oninput = () => { keadaan('m-tabel').hal = 0; monitor(); };
// yang perlu diperiksa sebelum membuat UMR baru, agar tidak dobel
const cekDulu = c => c.umr && /cancel/i.test(c.umrStatus) ? 'UMR ' + c.umr + ' cancelled, create a new one' : /^candidate/.test(c.umrSrc) ? 'Check first, ' + c.umrSrc : '';
const perPengambil = l => [...l.reduce((m, c) => m.set(c.recip || '-', [...(m.get(c.recip || '-') || []), c]), new Map())].sort((a, b) => b[1].length - a[1].length);
const tertua = l => [...l].sort((a, b) => (umur(b) ?? -1) - (umur(a) ?? -1));
const TAGIHAN = [['Taker (Line)', c => c.recip, 13], ['Age (days)', c => umur(c) ?? '-', 8], ['Date', c => c.tanggal, 13], ['Donor (Base)', c => c.donor, 12], ['P/N', c => c.pn, 20], ['Part', namaPart, 28], ['Qty', c => c.qty, 7], ['S/N donor', c => c.sn, 14], ['No. RMS', c => c.rms, 13], ['Donor Order', c => c.posisi, 15], ['TOC approval', c => c.toc, 10], ['Order MDR / JC', orderTeks, 20], ['Order text', orderDesk, 40], ['Order status', orderStat, 16], ['Material (MRM)', c => c.matStatus, 30], ['No. PO (MRM)', poMrm, 16], ['Requested by', c => /TOC/.test(c.oleh) ? '' : c.oleh, 18], ['Reason / problem', c => c.alasan, 40], ['Check first', cekDulu, 24], ['UMR No. (filled by Line)', () => '', 18]];
function unduhMonitor(bentuk) {
  const l = keadaan('m-tabel').hasil, donor = $('m-donor').value || 'All Base aircraft', ket = l.length + ' part | ' + donor + ' | created ' + stempel() + ketSaring('m-tabel', M_KOLOM);
  if ($('m-ada').value === '0') {
    const g = perPengambil(l);
    return laporkan(bentuk, 'UMR requests for Line robbing', [
      { judul: 'Summary per taker', maks: 4, kepala: ['Taker (Line)', 'No UMR yet', 'Oldest age (days)', 'Donor'], lebar: [18, 16, 18, 40], isi: g.map(([p, x]) => [p, x.length, Math.max(...x.map(c => umur(c) ?? 0)), [...new Set(x.map(c => c.donor))].join(', ')]) },
      tabelBanding('UMR requests', g.flatMap(([, x]) => tertua(x)), TAGIHAN)], ket);
  }
  const EKSPOR = [['Date', c => c.tanggal, 13], ['Base aircraft', c => c.donor, 13], ['Taken by (Line)', c => c.recip, 13], ['P/N', c => c.pn, 20], ['Part', namaPart, 30], ['Qty', c => c.qty, 7], ['UMR', c => c.umr, 20], ['Group', c => NAMA_UMR[kelasUmr(c)], 17], ['UMR status', c => c.umrStatus, 22], ['No. PO (UMR)', c => c.poUmr, 16], ['No. PO (MRM)', poMrm, 16], ['Order MDR / JC', orderTeks, 20], ['Order text', orderDesk, 40], ['Order status', orderStat, 16], ['Material (MRM)', c => c.matStatus, 30], ['No. RMS', c => c.rms, 15], ['Age (days)', c => umur(c) ?? '-', 9]];
  laporkan(bentuk, 'UMR monitor for Base parts taken by Line', [tabelBanding('UMR Monitor', l, EKSPOR)], ket);
}
// teks tagihan per pesawat pengambil, untuk ditempel ke grup WhatsApp
function pesanTagihan(l) {
  return 'Please create a UMR number for the Base aircraft parts already taken:\n' + perPengambil(l).map(([p, x]) => '\n*' + p + '* (' + x.length + ' part)\n' +
    tertua(x).map((c, i) => (i + 1) + '. ' + [namaPart(c), 'P/N ' + c.pn, c.qty && 'qty ' + c.qty, 'from ' + c.donor, c.rms && 'RMS ' + c.rms, tgl(c.tanggal), cekDulu(c)].filter(Boolean).join(' | ')).join('\n')).join('\n') + '\n\nPlease reply with the UMR number. Thank you.';
}
$('m-salin').onclick = async () => {
  const l = keadaan('m-tabel').hasil; if (!l.length) return toast('No parts to request.', true);
  const teks = pesanTagihan(l);
  let ok = false;
  try { await navigator.clipboard.writeText(teks); ok = true; } catch (e) {
    const t = document.createElement('textarea'); t.value = teks; document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch (x) {} t.remove();
  }
  toast(ok ? 'Request message for ' + l.length + ' parts copied. Paste it in WhatsApp.' : 'Copy failed. Use the Excel download.', !ok);
};
$('m-xlsx').onclick = () => unduhMonitor('Excel'); $('m-pdf').onclick = () => unduhMonitor('PDF');
function sampah() {
  $('sampah').innerHTML = dihapus.length ? dihapus.map((c, i) => '<p>' + esc([c.tanggal, c.donor, c.recip, c.pn, namaPart(c)].join(' | ')) + ' (deleted by ' + esc(c.terhapus.oleh) + ') ' + (bisaUbah() ? '<button data-i="' + i + '">Restore</button>' : '') + '</p>').join('') : '<div class="sub">None.</div>';
  $('sampah').querySelectorAll('button').forEach(b => b.onclick = () => ubah('pulihkan', dihapus[b.dataset.i].terhapus.id, {}));
}

// ---------- Detail dan CRUD ----------
const BIDANG = [['tanggal','Date','date'],['arah','Direction','arah'],['donor','Donor'],['recip','Recipient'],['pn','P/N'],['part','Part'],['sn','S/N donor'],['qty','Qty'],['umr','UMR'],['rms','No. RMS'],['mdr','Order JC/MDR'],['posisi','Donor order / position'],['tl','Tech log donor'],['pic','PIC'],['tindak','Follow-up','tindak'],['alasan','Reason / problem','lebar'],['catatan','Notes','lebar']];
async function ubah(aksi, id, isian) {
  if (!bisaUbah()) return false;
  $('status').textContent = 'Saving...';
  try {
    const h = await call('aksiKasus', sesi.token, aksi, id, isian);
    // perbarui di browser tanpa membaca ulang semua sheet
    let o = data.edit.find(x => x.id === h.id);
    if (!o) data.edit.push(o = { id: h.id, aksi: id ? (aksi === 'hapus' ? 'hapus' : 'ubah') : 'tambah', data: {}, hapus: '' });
    Object.assign(o.data, isian); o.oleh = sesi.nama; o.waktu = new Date().toISOString().slice(0, 16).replace('T', ' ');
    if (aksi === 'hapus') o.hapus = 'ya';
    if (aksi === 'pulihkan') { o.hapus = ''; if (o.aksi === 'hapus') o.aksi = 'ubah'; }
    hitung(); $('status').textContent = 'Changes saved.'; toast('Changes saved.'); return true;
  } catch (e) { $('status').textContent = e.message; toast(e.message, true); return false; }
}
function detail(c) {
  const baru = !c; c = c || { tanggal: Engine.fmt(new Date()), log: [], gap: [], kunci: [] };
  // pakai kunci yang sudah pernah diubah bila ada, agar satu kasus tetap satu baris
  const id = baru ? '' : (data.edit.find(o => c.kunci.includes(o.id)) || { id: c.id }).id;
  const arah = [...new Set([BB, BL, ...kasus.map(x => x.arah)])];
  const input = ([k, l, t]) => {
    const v = k === 'arah' ? (c.arah || BB) : c[k] || '', m = bisaUbah() ? '' : ' disabled';
    const el = t === 'arah' || t === 'tindak' ? '<select name="' + k + '"' + m + '>' + (t === 'arah' ? arah : ['', 'In progress', 'Done']).map(o => '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>'
      : t === 'lebar' ? '<textarea name="' + k + '" rows="2"' + m + '>' + esc(v) + '</textarea>' : '<input name="' + k + '" type="' + (t || 'text') + '" value="' + esc(v) + '"' + m + '>';
    return '<label class="' + (t === 'lebar' ? 'lebar' : '') + '">' + l + el + '</label>';
  };
  $('laci').innerHTML = '<button id="tutup" style="float:right">Close</button><h2>' + (baru ? 'New case' : esc(c.donor || '?') + ' → ' + esc(c.recip || '?')) + '</h2><div class="sub">' + esc(baru ? '' : namaPart(c)) + '</div>' +
    (baru || !proyekAktif(c.donor).length ? '' : '<p class="lf-info' + (lfMs(c.donor) ? '' : ' kosong') + '">Last Flight Date ' + esc(c.donor) + ': <b>' + esc(lfTeks(c.donor)) + '</b> · ' + esc(periode(c)) + '</p>') +
    (c.gap.length ? '<p>' + c.gap.map(g => '<span class="tag gap">' + esc(g) + '</span>').join('') + '</p>' : '') +
    (baru ? '' : '<h3>History</h3><ul class="riwayat">' + c.log.map(x => '<li><small>' + esc((x.t ? Engine.fmt(x.t) : 'no date') + ' · ' + namaSumber(x.sumber)) + '</small>' + esc(x.teks) + '</li>').join('') + '</ul><div class="sub">Source: ' + esc(c.src.map(namaSumber).join(', ')) + (c.dasar ? ' · Direction basis: ' + esc(c.dasar) : '') + (c.umrSrc ? ' · UMR source: ' + esc(c.umrSrc) : '') + '</div>' +
      '<p class="sub">No. PO (MRM): <b>' + esc(poMrm(c) || 'none yet') + '</b> · No. PO (UMR): <b>' + esc(c.poUmr || 'none yet') + '</b></p>') +
    (baru || !umrKasus(c).length ? '' : '<h3>UMR data from portal</h3>' + umrKasus(c).slice(0, 5).map(umrBidang).join('<br>')) +
    '<h3>Case data</h3><form class="form" id="form">' + BIDANG.map(input).join('') + '</form>' +
    (bisaUbah() ? '<p><button class="utama" id="d-simpan">Save</button> ' + (baru ? '' : '<button class="bahaya" id="d-hapus">Delete case</button>') + '</p>' : '<p class="sub">Your account can only view data.</p>');
  $('laci').hidden = false; $('tabir').hidden = false; $('laci').scrollTop = 0;
  const awal = Object.fromEntries(new FormData($('form')));
  $('tutup').onclick = tutupLaci;
  if (!bisaUbah()) return;
  $('d-simpan').onclick = async () => {
    const kini = Object.fromEntries(new FormData($('form')));
    ['donor', 'recip'].forEach(k => kini[k] = Engine.reg(kini[k]) || kini[k].trim());
    const beda = Object.fromEntries(Object.entries(kini).filter(([k, v]) => baru ? v : v !== awal[k]));
    if (baru && !(kini.donor && kini.recip && kini.pn)) return toast('Fill in at least donor, recipient and P/N.', true);
    if (!Object.keys(beda).length) return tutupLaci();
    if (await ubah('simpan', id, beda)) tutupLaci();
  };
  if (!baru) $('d-hapus').onclick = async () => { if (await dialog({ judul: 'Delete this case?', pesan: 'The source sheet is not changed and the case can be restored.', ok: 'Delete', bahaya: true }) && await ubah('hapus', id, {})) tutupLaci(); };
}
const tutupLaci = () => { $('laci').hidden = true; $('tabir').hidden = true; };
$('tabir').onclick = tutupLaci;
function lihat(v) {
  $('valid').hidden = !MENU_DATA.includes(v);
  menu = v; ingatkanLf();
  ['beranda','komparasi','pesawat','eksekutif','monitor','kasus','tindak','umr','laporan','panduan','skrip','proyek','master','akun'].forEach(i => $(i).hidden = i !== v);
  document.querySelectorAll('[data-v]').forEach(b => { b.classList.toggle('on', b.dataset.v === v); if (b.dataset.v === v) $('judul').textContent = b.textContent; });
  tutupLaci(); $('nav').classList.remove('buka'); document.querySelector('main').scrollTop = 0;
}

// ---------- Data UMR ----------
const U_SARING = ['status','category','aircraftType','aircraftRegistration','robbingFrom','umrTag'];
const U_NAMA = ['All statuses', 'All categories', 'All aircraft types', 'All aircraft', 'All donors', 'All tags'];
const U_LABEL = { lastFlight: 'Last Flight donor', umrNo: 'UMR No.', umrDate: 'UMR date', aircraftRegistration: 'Aircraft', aircraftType: 'Type', partNumber: 'P/N', altPartNumber: 'Alternate P/N', description: 'Part name', quantity: 'Qty',
  robbingFrom: 'Robbing from', status: 'Status', umrTag: 'Tag', category: 'Category', matType: 'Material type', pGr: 'Purchasing group', dueDate: 'Due date', hilNotification: 'HIL notification', purchaseOrder: 'PO',
  awb: 'AWB', inbound: 'Inbound', trackingNo: 'Tracking / PR', eta: 'ETA', batch: 'Batch', requestedBy: 'Requested by', acProblem: 'A/C problem', msComm: 'MS comment', edd: 'EDD', msao: 'MSAO' };
const lewat = u => !!u.dueDate && u.dueDate.slice(0, 10) < Engine.fmt(new Date()).slice(0, 10) && !/installed|cancel|returned/i.test(u.status);
let uTampil = [], uHal = 0, uSemua = [];
const hitungUmr = (list, f) => { const m = new Map(); list.forEach(u => { const k = f(u); if (k) m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]); };
function batang(el, rows, klik) {
  const maks = Math.max(1, ...rows.map(r => r[1]));
  $(el).innerHTML = rows.length ? rows.map(([k, n]) => '<div class="baris" title="' + esc(k) + '"><span>' + esc(k) + '</span><div class="bar" style="width:' + Math.max(1, n / maks * 100) + '%"><i style="width:100%;background:' + WARNA[0] + '"></i></div><em>' + n + '</em></div>').join('') : '<div class="sub">No data yet. Upload the UMR XML in Master Data.</div>';
  $(el).querySelectorAll('.baris').forEach((b, i) => b.onclick = () => klik(rows[i][0]));
}
/** Rentang tanggal UMR, dipakai untuk menentukan tanggal unduhan berikutnya */
function rentang(list) {
  const d = list.map(u => String(u.umrDate || '').slice(0, 10)).filter(x => /^\d{4}-/.test(x)).sort();
  return d.length ? [d[0], d[d.length - 1]] : null;
}
function tampilRentang() {
  const r = rentang(uSemua), buka_ = rentang(uSemua.filter(u => !/installed|cancel|returned/i.test(u.status)));
  const teks = r ? '<b>UMR stored: ' + tgl(r[0]) + ' to ' + tgl(r[1]) + '</b><br>For new items, download from <b>' + tgl(r[1]) + '</b>.' +
    (buka_ ? '<br>To also update the status of older items, download from <b>' + tgl(buka_[0]) + '</b> (oldest UMR not yet Installed, Cancelled or Returned).' : '') : 'No UMR data stored yet.';
  document.querySelectorAll('.rentang-umr').forEach(e => e.innerHTML = teks);
}
function tampilRentangRms() {
  const list = [...new Map(data.rms.map(r => [String(r['Proposal Number']), r])).values()]
    .map(r => ({ d: Engine.tgl(r['Created On']), s: String(r['Status'] || '') })).filter(x => x.d).sort((a, b) => a.d - b.d);
  const hari = x => tgl(Engine.fmt(x.d).slice(0, 10)), sap = x => Engine.fmt(x.d).slice(0, 10).split('-').reverse().join('.');
  const buka_ = list.filter(x => !/closed|cancel|reject/i.test(x.s))[0], akhir = list[list.length - 1];
  const teks = list.length ? '<b>RMS stored: ' + hari(list[0]) + ' to ' + hari(akhir) + '</b><br>For new RMS, set Created On from <b>' + sap(akhir) + '</b>.' +
    (buka_ ? '<br>To also update the status of older RMS, start from <b>' + sap(buka_) + '</b> (oldest RMS not yet Closed, Cancel or Rejected).' : '') : 'No RMS data stored yet.';
  document.querySelectorAll('.rentang-rms').forEach(e => e.innerHTML = teks);
}
function umrHalaman() {
  const m = new Map(); data.umr.forEach(u => m.set(u.id || JSON.stringify(u), u));
  m.forEach(u => u.lastFlight = u.robbingFrom ? lfTeks(Engine.reg(u.robbingFrom)) : '-');
  uSemua = [...m.values()].sort((a, b) => String(b.umrDate).localeCompare(String(a.umrDate)));
  U_SARING.forEach((k, i) => isi('u-f-' + k, U_NAMA[i], uSemua.map(u => u[k])));
  tampilRentang();
  tampilRentangRms();
  const pilih = (k, v) => { $('u-f-' + k).value = v; umrSaring(); $('u-tabel').scrollIntoView(); };
  kartu('u-kpi', [['UMR items', uSemua.length, '#0b2a45', '', () => umrReset()], ['UMR numbers', new Set(uSemua.map(u => u.umrNo)).size, WARNA[0], 'one number can have several items'],
    ['Available', uSemua.filter(u => u.status === 'Available').length, '#15803d', '', () => pilih('status', 'Available')],
    ['Installed', uSemua.filter(u => u.status === 'Installed').length, '#0f766e', '', () => pilih('status', 'Installed')],
    ['Past due date', uSemua.filter(lewat).length, '#b91c1c', 'not yet installed or cancelled', () => { umrReset(); $('u-lewat').checked = true; umrSaring(); }],
    ['Names a donor', uSemua.filter(u => u.robbingFrom).length, WARNA[1], 'robbing from column filled in']]);
  batang('u-status', hitungUmr(uSemua, u => u.status), k => pilih('status', k));
  batang('u-kat', hitungUmr(uSemua, u => u.category), k => pilih('category', k));
  batang('u-ac', hitungUmr(uSemua, u => u.aircraftRegistration).slice(0, 15), k => pilih('aircraftRegistration', k));
  batang('u-dari', hitungUmr(uSemua, u => u.robbingFrom).slice(0, 15), k => pilih('robbingFrom', k));
  umrSaring();
}
function umrReset() { bersih('u-tabel'); U_SARING.forEach(k => $('u-f-' + k).value = ''); $('u-cari').value = ''; $('u-lewat').checked = false; umrSaring(); }
function umrSaring() {
  const q = $('u-cari').value.toLowerCase();
  uTampil = uSemua.filter(u => U_SARING.every(k => !$('u-f-' + k).value || u[k] === $('u-f-' + k).value) && (!$('u-lewat').checked || lewat(u)) &&
    (!q || [u.umrNo, u.partNumber, u.altPartNumber, u.description, u.acProblem, u.purchaseOrder, u.awb, u.hilNotification].join(' ').toLowerCase().includes(q)));
  keadaan('u-tabel').hal = 0; umrGambar();
}
const U_TABEL = ['umrDate', 'umrNo', 'aircraftRegistration', 'category', 'partNumber', 'description', 'quantity', 'status', 'robbingFrom', 'lastFlight', 'dueDate', 'purchaseOrder', 'awb', 'eta', 'acProblem'];
function umrGambar() {
  const kol = U_TABEL.map(k => [U_LABEL[k], u => k === 'umrDate' ? String(u[k] || '').slice(0, 10) : k === 'acProblem' ? String(u[k] || '').slice(0, 80) : u[k] || '', k]);
  grid('u-tabel', uTampil, kol, {
    sel: (u, [, f, k]) => '<td>' + (k === 'dueDate' && lewat(u) ? '<span class="tag gap">' + esc(f(u)) + '</span>' : esc(f(u))) + '</td>',
    klik: umrDetail,
    sesudah: l => $('u-jumlah').textContent = l.length + ' items' + (l.length < uTampil.length ? ' of ' + uTampil.length : '') });
}
const umrBidang = u => '<table><tbody>' + Engine.UMR_COLS.filter(k => k !== 'id' && u[k]).map(k => '<tr><th>' + U_LABEL[k] + '</th><td style="white-space:pre-wrap">' + esc(u[k]) + '</td></tr>').join('') + '</tbody></table>';
function umrDetail(u) {
  const terkait = kasus.filter(c => c.umr.split(', ').includes(u.umrNo));
  $('laci').innerHTML = '<button id="tutup" style="float:right">Tutup</button><h2>UMR ' + esc(u.umrNo) + '</h2><div class="sub">' + esc(u.aircraftRegistration + ' | ' + u.status) + '</div>' + umrBidang(u) +
    '<h3>Robbing cases with this UMR number</h3>' + (terkait.length ? terkait.map((c, i) => '<p><button data-i="' + i + '">' + esc(c.donor + ' to ' + c.recip + ' | ' + c.pn) + '</button></p>').join('') : '<div class="sub">None.</div>');
  $('laci').hidden = false; $('laci').scrollTop = 0; $('tutup').onclick = () => $('laci').hidden = true;
  $('laci').querySelectorAll('[data-i]').forEach(b => b.onclick = () => detail(terkait[b.dataset.i]));
}
/** UMR milik sebuah kasus: nomor sama, diutamakan baris dengan P/N yang sama */
function umrKasus(c) {
  const no = (c.umr || '').split(', ').filter(Boolean), l = data.umr.filter(u => no.includes(u.umrNo));
  const cocok = l.filter(u => [u.partNumber, u.altPartNumber].some(p => p && Engine.pn(p) === c.pn));
  return cocok.length ? cocok : l;
}
const U_EKSPOR = [['UMR No.', 'umrNo', 12], ['Date', 'umrDate', 16], ['Aircraft', 'aircraftRegistration', 10], ['Category', 'category', 13], ['P/N', 'partNumber', 18], ['Part name', 'description', 30], ['Qty', 'quantity', 6], ['Status', 'status', 20], ['Robbing from', 'robbingFrom', 12], ['Last Flight donor', 'lastFlight', 14], ['Due date', 'dueDate', 11], ['PO', 'purchaseOrder', 12], ['AWB', 'awb', 12], ['ETA', 'eta', 11], ['A/C problem', 'acProblem', 40]];
const U_LAIN = Engine.UMR_COLS.filter(k => k !== 'id' && !U_EKSPOR.some(x => x[1] === k)).map(k => [U_LABEL[k], k, k === 'acProblem' || k === 'msComm' ? 45 : 14]);
const tabelUmr = (list, kol) => ({ judul: 'UMR items', maks: U_EKSPOR.length, kepala: kol.map(k => k[0]), lebar: kol.map(k => k[2]), isi: list.map(u => kol.map(k => String(u[k[1]] || ''))) });
const rekapUmr = (judul, list, f) => ({ judul, kepala: [judul, 'Item count'], lebar: [34, 14], isi: hitungUmr(list, f) });
function susunUmr(list) {
  return [rekapUmr('UMR status', list, u => u.status), rekapUmr('Category', list, u => u.category), rekapUmr('Aircraft', list, u => u.aircraftRegistration), tabelUmr(list, [...U_EKSPOR, ...U_LAIN])];
}
$('u-xlsx').onclick = () => laporkan('Excel', 'UMR Data', susunUmr(keadaan('u-tabel').hasil), keadaan('u-tabel').hasil.length + ' items | created ' + stempel() + ketSaring('u-tabel', U_TABEL.map(k => [U_LABEL[k]])));
$('u-pdf').onclick = () => laporkan('PDF', 'UMR Data', [tabelUmr(keadaan('u-tabel').hasil, U_EKSPOR)], keadaan('u-tabel').hasil.length + ' items | created ' + stempel() + ketSaring('u-tabel', U_TABEL.map(k => [U_LABEL[k]])));
U_SARING.forEach(k => $('u-f-' + k).onchange = umrSaring); $('u-cari').oninput = umrSaring; $('u-lewat').onchange = umrSaring; $('u-reset').onclick = umrReset;

// ---------- Ekspor ----------
const RINCI = [['Date', c => c.tanggal, 16], ['Direction', c => c.arah, 16], ['Donor', c => c.donor, 12], ['Last Flight donor', c => lfTeks(c.donor), 16], ['Recipient', c => c.recip, 14], ['P/N', c => c.pn, 20], ['Part name', namaPart, 28], ['S/N donor', c => c.sn, 14], ['Recipient S/N', c => c.snR, 14], ['Donor Order', c => c.posisi, 16], ['Recipient Order', c => c.ordR, 16], ['No. RMS', c => c.rms, 15], ['Qty', c => c.qty, 8], ['UMR', c => c.umr, 17], ['Order MDR / JC', orderTeks, 20], ['Order text', orderDesk, 40], ['Order status', orderStat, 18], ['Incomplete', c => c.tindak === 'Done' ? 'Done' : c.gap.join(', '), 30], ['Project period', periode, 22], ['UMR status', c => c.umrStatus, 18], ['No. PO (MRM)', poMrm, 16], ['No. PO (UMR)', c => c.poUmr, 16], ['Material (MRM)', c => c.matStatus, 30], ['Source', c => c.src.map(namaSumber).join(', '), 14]];
const PENUH = [...RINCI, ['Direction basis', c => c.dasar, 40], ['MDR matching basis', c => c.mdrBukti, 40], ['RMS status', c => c.rmsStatus, 14], ['Order JC/MDR', c => c.mdr, 18], ['Approval TOC', c => c.toc, 9], ['Tech log donor', c => c.tl, 16], ['PIC', c => c.pic, 8], ['Reason', c => c.alasan, 50], ['Notes', c => c.catatan, 30]];
const baris = (list, kol) => list.map(c => kol.map(k => String(k[1](c) ?? '')));
const tabelData = (judul, list, kol = RINCI) => ({ judul, maks: kol === PENUH ? RINCI.length : kol.length, kepala: kol.map(k => k[0]), lebar: kol.map(k => k[2]), isi: baris(list, kol) });
const rekap = (judul, kunci, list, f, maks) => ({ judul, kepala: [kunci, BB, BL, 'Other', 'Total'], lebar: [34, 14, 14, 12, 10], isi: hitungPer(list, f).slice(0, maks).map(([k, v]) => [k, ...v, jml(v)]) });
const urut = b => (b.isi.sort((x, y) => x[0].localeCompare(y[0])), b);
/** Susun isi laporan: daftar bagian, dipakai bersama oleh Excel dan PDF */
function susun(jenis, list, donor, arah = [0, 1, 2]) {
  list = list.filter(c => arah.includes(-1) || arah.includes(kelompok(c)));
  const kpi = { judul: 'Summary', kepala: ['Measure', 'Count'], lebar: [34, 12], isi: [['Total cases', list.length], [BB, list.filter(c => c.arah === BB).length], [BL, list.filter(c => c.arah === BL).length], ['Needs follow-up', list.filter(perlu).length], ['Without UMR', list.filter(c => c.gap.includes('UMR')).length]] };
  if (jenis === 'ringkasan') return [kpi, urut(rekap('Per month', 'Month', list, c => c.tanggal.slice(0, 7), 99)), rekap('Per donor', 'Donor', list, c => c.donor, 30), rekap('Per recipient', 'Recipient', list, c => c.recip, 30), rekap('Most frequent parts', 'P/N', list, c => c.pn, 30)];
  if (jenis === 'tindak') return [kpi, ...perArah(list.filter(perlu).sort((a, b) => (umur(b) ?? -1) - (umur(a) ?? -1)), arah, [['Age (days)', c => umur(c) ?? '', 8], ...RINCI, ['PIC', c => c.pic, 8]])];
  if (jenis === 'pesawat') {
    const ds = donor ? [donor] : proyek;
    return ds.flatMap(d => { const l = list.filter(c => c.donor === d); return [{ judul: d + ' running projects', baru: true, kepala: ['Maintenance Type', 'Revision', 'Last Flight', 'Start Date', 'Plan RTS', 'Revised RTS'], lebar: [50, 14, 18, 18, 18, 18], isi: proyekAktif(d).map(x => [x.jenis, x.rev, lfTeks(d), x.mulai, x.planRts, x.revRts].map(v => String(v || '-'))) },
      { judul: d + ' period fit', kepala: ['Period', BB, BL, 'Other', 'Total'], lebar: [40, 16, 16, 14, 12], isi: hitungPer(l, periode).map(([k, v]) => [k, ...v, jml(v)]) }, { ...rekap(d + ' recipients', 'Recipient', l, c => c.recip, 99) }, ...arah.map(i => ({ ...tabelBanding(d + ' ' + (i < 0 ? 'All data' : ARAH_JUDUL[i].replace(' or unknown', '')), i < 0 ? l : l.filter(c => kelompok(c) === i), RINCI), baru: true }))]; });
  }
  return [kpi, ...perArah(list, arah, PENUH)];
}
// filter kolom yang aktif ditulis di kepala berkas
const ketSaring = (id, kolom) => { const k = Object.keys(keadaan(id).f).map(i => kolom[i] && kolom[i][0]).filter(Boolean); return k.length ? ' | Column filter: ' + k.join(', ') : ''; };
const stempel = () => tgl(new Date().toLocaleString('sv').slice(0, 16));
function unduh(blob, namaFile) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = namaFile; document.body.appendChild(a); a.click(); a.remove();
}
async function excel(judul, bagian, ket) {
  const wb = new ExcelJS.Workbook(), pakai = new Set();
  const garis = { style: 'thin', color: { argb: 'FFCBD5E1' } };
  for (const b of bagian) {
    let n = b.judul.replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 28); while (pakai.has(n)) n += '.'; pakai.add(n);
    const ws = wb.addWorksheet(n, { views: [{ state: 'frozen', ySplit: 4 }], pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '4:4' } });
    ws.columns = b.lebar.map(width => ({ width }));
    ws.getCell('A1').value = judul + ' | ' + b.judul; ws.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF0B2A45' } };
    ws.getCell('A2').value = ket; ws.getCell('A2').font = { italic: true, color: { argb: 'FF64748B' } };
    [b.kepala, ...b.isi].forEach((r, i) => {
      const row = ws.getRow(4 + i); row.values = r;
      for (let k = 1; k <= b.kepala.length; k++) {
        const x = row.getCell(k);
        x.border = { top: garis, bottom: garis, left: garis, right: garis }; x.alignment = { vertical: 'top', wrapText: true };
        if (!i) { x.font = { bold: true, color: { argb: 'FFFFFFFF' } }; x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2A45' } }; }
        else {
          const warna = x.value === BB ? 'FFDBEAFE' : x.value === BL ? 'FFFFEDD5' : i % 2 ? null : 'FFF8FAFC';
          if (warna) x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: warna } };
          const s = i && b.gaya && b.gaya(i - 1, k - 1);
          if (s) { x.font = { bold: s.tebal, color: { argb: 'FF' + s.fg } }; if (s.bg) x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + s.bg } }; }
        }
      }
    });
    ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + b.isi.length, column: b.kepala.length } };
  }
  unduh(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), judul.replace(/[^\w -]/g, '') + ' ' + tgl(Engine.fmt(new Date())) + '.xlsx');
}
// huruf bawaan PDF tidak punya tanda panah dan karakter di luar Latin-1
const latin = v => String(v).replace(/→/g, 'to').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x09\x0a\x20-\x7e\xa0-\xff]/g, ' ');
function pdf(judul, bagian, ket) {
  // tabel berkolom banyak memakai kertas A3 agar nomor tidak terpotong
  const a3 = bagian.some(b => Math.min(b.kepala.length, b.maks || 11) > 14), LH = a3 ? 420 : 297, TG = a3 ? 297 : 210;
  const doc = new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: a3 ? 'a3' : 'a4' });
  let y = 26;
  for (const b of bagian) {
    if (y > TG - 40 || b.baru && y > 26) { doc.addPage(); y = 26; }
    doc.setFontSize(12); doc.setTextColor(11, 42, 69); doc.text(latin(b.judul) + ' (' + b.isi.length + ' rows)', 10, y);
    // PDF data lengkap memakai kolom inti agar tetap terbaca
    const n = Math.min(b.kepala.length, b.maks || 11), total = b.lebar.slice(0, n).reduce((a, c) => a + c, 0);
    const kolom = {}; b.lebar.slice(0, n).forEach((w, i) => kolom[i] = { cellWidth: total > 120 ? w / total * (LH - 20) : w * 2.2 });
    doc.autoTable({ startY: y + 3, head: [b.kepala.slice(0, n).map(latin)], body: (b.isi.length ? b.isi : [['No data']]).map((r, i) => r.slice(0, n).map((v, k) => b.kosongPdf && b.isi.length && b.kosongPdf(i, k) ? '' : latin(v))),
      margin: { left: 10, right: 10, top: 24, bottom: 12 }, styles: { fontSize: n > 16 ? 6 : 7.5, cellPadding: n > 16 ? 1 : 1.4, overflow: 'linebreak', lineColor: [203, 213, 225], lineWidth: .1 }, headStyles: { fillColor: [11, 42, 69] }, alternateRowStyles: { fillColor: [248, 250, 252] }, columnStyles: b.isi.length ? kolom : {},
      didParseCell: d => { const s = d.section === 'body' && b.isi.length && b.gaya && b.gaya(d.row.index, d.column.index); if (s) Object.assign(d.cell.styles, { textColor: '#' + s.fg, fontStyle: s.tebal ? 'bold' : 'normal' }, s.bg ? { fillColor: '#' + s.bg } : {}); } });
    y = doc.lastAutoTable.finalY + 10;
  }
  const hal = doc.getNumberOfPages();
  for (let i = 1; i <= hal; i++) {
    doc.setPage(i); doc.setFillColor(11, 42, 69); doc.rect(0, 0, LH, 16, 'F');
    doc.setTextColor(255); doc.setFontSize(13); doc.text(latin(judul), 10, 10); doc.setFontSize(8); doc.text(latin(ket), LH - 10, 10, { align: 'right' });
    doc.setTextColor(100); doc.text('Page ' + i + ' of ' + hal, LH - 10, TG - 6, { align: 'right' });
  }
  doc.save(judul.replace(/[^\w -]/g, '') + ' ' + tgl(Engine.fmt(new Date())) + '.pdf');
}
async function laporkan(bentuk, judul, bagian, ket, info) {
  bagian = bagian.map(b => ({ ...b, isi: b.isi.map(r => r.map(x => typeof x === 'string' ? bulanTeks(tgl(x)) : x)) })); ket = tgl(ket) + (lfKurang().length ? ' | Last Flight Date not filled in: ' + lfKurang().join(', ') : '');
  bagian = [...bagian, { judul: 'Data validity', maks: 5, kepala: ['Data', 'Type', 'Updated', 'Method', 'Notes'], lebar: [44, 10, 30, 30, 56], isi: barisValid().map(b => [b.p, b.j || '-', b.teks, b.cara, b.ket || '-']) }];
  const el = $(info || 'status'); el.textContent = 'Building ' + bentuk + '...';
  try { bentuk === 'Excel' ? await excel(judul, bagian, ket) : pdf(judul, bagian, ket); el.textContent = bentuk + ' downloaded.'; toast(bentuk + ' downloaded.'); }
  catch (e) { el.textContent = 'Failed to build the report: ' + e.message; toast('Failed to build the report: ' + e.message, true); }
}
async function dariHalaman(bentuk) {
  const d = $('l-donor').value, a = $('l-dari').value, b = $('l-sampai').value, jenis = $('l-jenis').value;
  if (jenis === 'komparasi') return laporkan(bentuk, 'JC and MDR comparison', bagianKomparasi(ordo.filter(o => !d || o.p.reg === d), komparasi.baris.filter(r => !d || r[0].startsWith(d))), (d || 'All projects') + ' | created ' + stempel(), 'l-info');
  if (jenis === 'umr') {
    const l = uSemua.filter(u => (!d || u.robbingFrom === d) && (!a || u.umrDate.slice(0, 10) >= a) && (!b || u.umrDate && u.umrDate.slice(0, 10) <= b));
    const bagian = susunUmr(l);
    return laporkan(bentuk, 'UMR Data', bentuk === 'PDF' ? [...bagian.slice(0, 3), tabelUmr(l, U_EKSPOR)] : bagian, (d || 'All donors') + ' | ' + (a || cfg.mulai) + ' to ' + (b || 'today') + ' | created ' + stempel(), 'l-info');
  }
  const list = kasus.filter(c => (!d || c.donor === d) && (!a || c.tanggal >= a) && (!b || c.tanggal && c.tanggal <= b));
  const ket = (d || 'All donors') + ' | ' + (a || cfg.mulai) + ' to ' + (b || 'today') + ' | created ' + stempel();
  const arah = await pilihArah(jenis === 'tindak' ? list.filter(perlu) : jenis === 'pesawat' ? list.filter(c => d ? c.donor === d : proyek.includes(c.donor)) : list, bentuk, jenis === 'pesawat' ? -1 : undefined);
  if (arah) laporkan(bentuk, 'Robbing ' + $('l-jenis').selectedOptions[0].text, susun(jenis, list, d, arah), ket, 'l-info');
}
$('l-xlsx').onclick = () => dariHalaman('Excel'); $('l-pdf').onclick = () => dariHalaman('PDF');
async function perPesawat(bentuk) {
  const p = $('pw').value, semua = kasus.filter(c => c.donor === p);
  const g = keadaan('pw-tab'), list = urutkan('pw-tab', semua.filter(c => (!pwUmr || pwKunci(c) === pwUmr) && lolos(c, g, P_KOLOM())), P_KOLOM().map(k => k[1]));
  const arah = await pilihArah(list, bentuk, pwArah - 1);
  if (arah) laporkan(bentuk, 'Robbing donor ' + p, susun('pesawat', list, p, arah), list.length + (list.length < semua.length ? ' of ' + semua.length : '') + ' cases | created ' + stempel() + (pwUmr ? ' | Filters: ' + pwUmr : '') + ketSaring('pw-tab', P_KOLOM()));
}
$('pw-xlsx').onclick = () => perPesawat('Excel'); $('pw-pdf').onclick = () => perPesawat('PDF');
async function hasilFilter(bentuk) {
  const list = keadaan('tabel').hasil, arah = await pilihArah(list, bentuk);
  if (arah) laporkan(bentuk, 'Robbing filtered results', perArah(list, arah, bentuk === 'Excel' ? PENUH : RINCI), list.filter(c => arah.includes(kelompok(c))).length + ' cases | created ' + stempel() + ketSaring('tabel', KOLOM));
}
function unduhTindak(bentuk) {
  const l = keadaan('t-tabel').hasil, d = $('t-donor').value;
  laporkan(bentuk, 'Robbing follow-up', [tabelData('Follow-up', l, [['Age (days)', c => umur(c) ?? '-', 10], ...RINCI, ['PIC', c => c.pic, 14]])], l.length + ' cases | ' + (d || 'All donors') + (kelasUmur < 0 ? '' : ' | ' + KELAS_UMUR[kelasUmur][0]) + ' | created ' + stempel() + ketSaring('t-tabel', [['Age (days)'], ...KOLOM, ['PIC']]));
}
$('t-xlsx').onclick = () => unduhTindak('Excel'); $('t-pdf').onclick = () => unduhTindak('PDF');
$('ekspor').onclick = () => hasilFilter('Excel'); $('ekspor-pdf').onclick = () => hasilFilter('PDF');

// ---------- Executive Report: part pesawat Base yang belum terpenuhi (Base → Line) ----------
// material robbing (yang dicetak tebal) dengan status ini dianggap sudah terpenuhi
const ER_TUNTAS = /^\s*(dlvr|avail|preloaded|work done)|delivered/i;
const erTuntas = st => MRM_ABAIKAN.test(st) || ER_TUNTAS.test(st) && !/partial/i.test(st);
// status order: kosong, atau "Open, ..." selain "Open, Part Avail"
const erStatusOrder = s => { const t = String(s || '').trim(); return !t || /^(-|tanpa status|no status)$/i.test(t) || /^open\b/i.test(t) && !/part\s*avail/i.test(t); };
const erBold = c => itemKasus(c).filter(b => pnCocok(c, b.pn));
function erLolos(c) {
  const o = c.orders || [];
  if (o.length && !o.some(x => erStatusOrder(x.status))) return false;
  const bold = erBold(c);
  // order yang masih "Kemungkinan": cukup satu part robbing sudah sampai untuk dianggap terpenuhi
  return !bold.length || !(c.calon ? bold.some(b => erTuntas(b.st)) : bold.every(b => erTuntas(b.st)));
}
const erData = () => semuaKasus.filter(c => kelompok(c) === 1 && proyek.includes(c.donor) && (c.arah !== 'Line → Line' || c.src[0] === 'Manual') && erLolos(c));
const erHangar = c => [...new Set(proyekAktif(c.donor).map(p => String(p.hangar || '').trim()).filter(Boolean))].join(', ') || '-';
const erSisip = (kolom, k) => { const i = kolom.findIndex(x => x[0] === 'Donor'); return [...kolom.slice(0, i), k, ...kolom.slice(i)]; };
// di Executive Report hanya material robbing (yang punya riwayat robbing) yang ditampilkan, material penunjang tidak
// bila tidak ada P/N yang sama persis, tampilkan P/N yang mirip (beda dash number atau 1 karakter) untuk dicek
function jarakSatu(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
const dasarPn = v => { const t = Engine.pn(v), i = t.lastIndexOf('-'); return i > 0 ? t.slice(0, i).replace(/[^A-Z0-9]/g, '') : ''; };
function pnMirip(a, b) {
  const x = kunciPn(a), y = kunciPn(b);
  return x.length >= 7 && y.length >= 7 && (!!dasarPn(a) && dasarPn(a) === dasarPn(b) || jarakSatu(x, y));
}
const erMirip = c => erBold(c).length || !c.pn ? [] : itemKasus(c).filter(b => b.pn !== '-' && [c.pn, ...(c.pnLain || [])].filter(Boolean).some(v => pnMirip(v, b.pn)));
const erMaterial = c => { const t = erBold(c); return t.length ? t : erMirip(c); };
const erCek = c => erMirip(c).length ? 'Similar P/N, check' : cekPn(c);
// warna baris menurut status UMR; status gabungan mengikuti yang paling belum selesai (urutan daftar ini)
const ER_UMR = [['Payment / hold', 'FEF0F0', /payment|\bPI\b|hold/i], ['Sourcing / PO', 'FFF3E7', /approved|sourcing|\bBDP\b|\bPO\b|AOG/i], ['Repair / process', 'FFFAE2', /repair|release|readiness|verify/i],
  ['Shipping', 'EDF4FD', /shipment|custom|\bRIC\b|\bQI\b|MRIR/i], ['Available / Installed', 'EDF9F1', /available|installed/i], ['Cancelled / no status', 'F3F5F8', /[\s\S]*/]];
const erWarnaUmr = c => c.umr ? ER_UMR.find(x => x[2].test(String(c.umrStatus || ''))) : null;
const ER_MATERIAL = ['P/N & status (MRM)', 'No. PO (MRM)'];
// kolom berisi angka (nomor, qty, jumlah) dibuat rata tengah
const erAngka = n => /^(no\b|no\.|qty|total qty|umr$|has umr|umr needs|no umr|donor order|recipient order)/i.test(String(n).trim());
const erPita = k => ({ kelas: 'berpita', html: c => { const tebal = erBold(c).length;
  return erMaterial(c).map(b => '<div class="pita ' + kategori(b.st).k + (tebal ? ' cocok' : '') + '">' + esc(b[k]) + '</div>').join(''); } });
const ER_PNST = 'P/N & status (MRM)';
const erGabung = c => erMaterial(c).map(b => ({ ...b, pnst: b.pn + '\n' + b.st }));
const erPitaGabung = { kelas: 'berpita', html: c => { const tebal = erBold(c).length;
  return erMaterial(c).map(b => '<div class="pita gabung ' + kategori(b.st).k + (tebal ? ' cocok' : '') + '">' + esc(b.pn) + '<br>' + esc(b.st) + '</div>').join(''); } };
const ER_BANDING = BANDING.filter(x => x[0] !== 'Material status (MRM)').map(x => {
  if (x[0] === 'P/N material (MRM)') return [ER_PNST, c => erGabung(c).map(b => b.pnst).join('\n'), 0, c => erMaterial(c).flatMap(b => [b.pn, b.st]), erPitaGabung];
  if (x[0] === 'No. PO (MRM)') return [x[0], c => erMaterial(c).map(b => b.po).join('\n'), 0, c => erMaterial(c).map(b => b.po), erPita('po')];
  return x[0] === 'P/N check' ? [x[0], erCek, 0, c => [erCek(c)], { kelas: '', html: c => cekPn(c) === BEDA_PN ? '<span class="tag beda">' + erCek(c) + '</span>' : esc(erCek(c)) }] : x; });
const ER_BANDING_EKSPOR = BANDING_EKSPOR.filter(x => x[3] !== 'st').map(x => x[3] === 'pn' ? [ER_PNST, null, 28, 'pnst'] : x[0] === 'P/N check' ? ['P/N check', erCek, 13] : x);
function erTabel(list) {
  const kol = erSisip(RINCI, ['Hangar', erHangar, 12]), b = tabelBanding('Data', list, kol, erGabung, ER_BANDING_EKSPOR), warna = [], dasar = b.gaya;
  list.forEach(c => { for (let i = 0; i < Math.max(1, erMaterial(c).length); i++) warna.push(erWarnaUmr(c)); });
  b.gaya = (r, k) => { const s = dasar(r, k); return warna[r] && !ER_MATERIAL.includes(b.kepala[k]) ? { fg: '1E293B', ...s, bg: warna[r][1] } : s; };
  return b;
}
const erPerDonor = list => [...new Set(list.map(c => c.donor))].sort().map(d => ({ donor: d, list: list.filter(c => c.donor === d), hangar: erHangar({ donor: d }) }));
// warna data bar summary: merah untuk qty terbanyak, kuning untuk terkecil (peringkat, agar satu angka besar tidak mendominasi)
function erBar(r) {
  const nilai = [...new Set(r.isi.map(v => v[3]))].sort((a, b) => a - b), maks = nilai[nilai.length - 1] || 1;
  return q => { const t = nilai.length > 1 ? nilai.indexOf(q) / (nilai.length - 1) : 1, campur = (a, b) => Math.round(a + (b - a) * t);
    return { panjang: .08 + .92 * Math.sqrt(q / maks), rgb: [campur(250, 236), campur(214, 130), campur(110, 118)] }; };
}
const erKolom = () => denganBanding(erSisip(KOLOM, ['Hangar', erHangar]), ER_BANDING);
// ringkasan per part number: jumlah qty dibandingkan dengan UMR; qty kosong dihitung 1
const erQty = c => parseInt(String(c.qty || '').trim(), 10) || 1;
const ER_RINGKAS = [['No', 8], ['P/N', 28], ['Part name', 56], ['Total qty', 14], ['Has UMR', 14], ['UMR needs confirmation', 18], ['No UMR yet', 16], ['UMR status (qty)', 66], ['UMR No.', 56]];
function erRingkas(list) {
  const peta = new Map();
  list.forEach(c => { const k = kunciPn(c.pn); if (!peta.has(k)) peta.set(k, []); peta.get(k).push(c); });
  const jumlah = l => l.reduce((a, c) => a + erQty(c), 0), terbanyak = l => hitungPer(l.filter(Boolean), x => x).sort((a, b) => b[1].length - a[1].length).map(x => x[0])[0] || '-';
  const baris = [...peta].map(([k, l]) => {
    const st = new Map();
    l.filter(c => kelasUmr(c)).forEach(c => { const n = String(c.umrStatus || '').trim() || 'No status'; st.set(n, (st.get(n) || 0) + erQty(c)); });
    return { k, v: [k ? terbanyak(l.map(c => c.pn)) : 'No P/N', k ? terbanyak(l.map(c => c.part)) : '-', jumlah(l), ...[2, 1, 0].map(n => jumlah(l.filter(c => kelasUmr(c) === n))),
      [...st].sort((a, b) => b[1] - a[1]).map(([n, q]) => n + ': ' + q).join(', ') || '-', [...new Set(l.filter(c => kelasUmr(c)).map(c => c.umr))].join(', ') || '-'] };
  }).sort((a, b) => !a.k - !b.k || b.v[2] - a.v[2] || String(a.v[0]).localeCompare(String(b.v[0])));
  const isi = baris.map((b, i) => [i + 1, ...b.v]);
  return { isi, total: ['', 'TOTAL', baris.filter(b => b.k).length + ' P/N', ...[3, 4, 5, 6].map(i => isi.reduce((a, r) => a + r[i], 0)), '', ''] };
}
// kondisi satu kasus = kondisi terburuk dari material robbing yang belum terpenuhi
const ER_KONDISI = { 'MATERIAL NOT RECORDED': '#8a7ca8', 'NO ORDER NUMBER YET': '#4f7f78' };
const ER_WARNA_MRM = { kritis: '#b4534b', proses: '#c29447', kirim: '#4f74a8' };
const erWarnaKondisi = k => ER_KONDISI[k] || ER_WARNA_MRM[kategori(k).k] || '#8793a3';
// status material terburuk yang belum terpenuhi (NIL STOCK, lalu repair, lalu shipment, lalu lainnya)
function erKondisi(c) {
  if (!(c.orders || []).length) return 'NO ORDER NUMBER YET';
  const sisa = erBold(c).filter(b => !erTuntas(b.st));
  if (!sisa.length) return 'MATERIAL NOT RECORDED';
  return namaMrm(sisa.sort((a, b) => KATEGORI.indexOf(kategori(a.st)) - KATEGORI.indexOf(kategori(b.st)))[0].st);
}
const erUrutKondisi = k => k === 'MATERIAL NOT RECORDED' ? 8 : k === 'NO ORDER NUMBER YET' ? 9 : KATEGORI.indexOf(kategori(k));
const ER_WARNA_UMR = ['#b4534b', '#d9822b', '#c9a227', '#4a7fc1', '#4f9a6a', '#94a3b8'];
const namaUmr = c => String(c.umrStatus || '').trim() || 'No status';
// [status, jumlah, warna, warna baris], diurutkan menurut kelompok warna lalu jumlah
function indikatorUmr(list) {
  return hitungPer(list.filter(c => c.umr), namaUmr).map(([nama, v]) => {
    const i = ER_UMR.findIndex(u => u[2].test(nama === 'No status' ? '' : nama));
    return { i, isi: [nama, jml(v), ER_WARNA_UMR[i], ER_UMR[i][1]] };
  }).sort((a, b) => a.i - b.i || b.isi[1] - a.isi[1]).map(x => x.isi);
}
/** Dua bar bertumpuk (status material dan status UMR) untuk halaman dashboard PDF dan Excel */
function erBarStatus(list) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d');
  const F = (u, b) => (b || 400) + ' ' + u + 'px "Segoe UI", Arial, sans-serif';
  const ukur = (t, u, tebal) => { x.font = F(u, tebal); return x.measureText(t).width; };
  const teks = (t, a, b, u, warna, tebal) => { x.font = F(u, tebal); x.fillStyle = warna; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(t, a, b); return x.measureText(t).width; };
  const bars = [['Material Status MRM Base', 'material lines', indikatorMrm(list.flatMap(erBold)).map(([t, n, w]) => [t, n, '#' + w])],
    ['UMR status', 'items', [...indikatorUmr(list), ['No UMR yet', list.filter(c => !c.umr).length, '#cbd5e1']]]].map(([judul, satuan, isi]) => {
    const total = isi.reduce((a, s) => a + s[1], 0);
    let k = 400, baris = 0;
    const chip = isi.map(([j, n, w]) => { const angka = n.toLocaleString('en-GB') + (total ? ' (' + Math.round(n / total * 100) + '%)' : ''), lebar = 28 + ukur(j + '  ', 20) + ukur(angka, 20, 700) + 28;
      if (k + lebar > 2400 && k > 400) { k = 400; baris++; }
      const hasil = { j, angka, w, a: k, baris }; k += lebar; return hasil; });
    return { judul, satuan, isi, total, chip, tinggi: 110 + baris * 30 };
  });
  cv.width = 2400; cv.height = 20 + bars.reduce((a, b) => a + b.tinggi + 30, 0);
  x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
  const kotakKecil = (a, b, w) => { x.globalAlpha = .72; x.fillStyle = w; x.beginPath(); x.roundRect(a, b, 20, 20, 5); x.fill(); x.globalAlpha = 1; };
  let y = 20;
  bars.forEach(({ judul, satuan, isi, total, chip, tinggi }) => {
    const ada = isi.filter(s => s[1]);
    teks(judul, 24, y + 22, 27, '#1e293b', 700); teks(total.toLocaleString('en-GB') + ' ' + satuan, 24, y + 56, 22, '#64748b');
    // segmen kecil diberi lebar minimal agar warnanya tetap terlihat
    const L = 1976, minimal = 14, lebih = ada.filter(s => s[1] / total * L < minimal).length, sisa = ada.reduce((a, s) => a + (s[1] / total * L < minimal ? 0 : s[1]), 0);
    let a = 400; x.save(); x.beginPath(); x.roundRect(400, y, L, 46, 8); x.clip(); x.fillStyle = '#f1f5f9'; x.fillRect(400, y, L, 46);
    ada.forEach(([, n, w]) => { const lb = n / total * L < minimal ? minimal : n / sisa * (L - lebih * minimal);
      x.globalAlpha = .72; x.fillStyle = w; x.fillRect(a, y, lb - 2, 46); x.globalAlpha = 1;
      if (lb > 70) { x.textAlign = 'center'; x.font = F(24, 700); x.fillStyle = '#0f172a'; x.textBaseline = 'middle'; x.fillText(n.toLocaleString('en-GB'), a + lb / 2 - 1, y + 24); } a += lb; });
    x.restore();
    chip.forEach(c => { const atas = y + 64 + c.baris * 30; kotakKecil(c.a, atas, c.w); const l = teks(c.j + '  ', c.a + 28, atas + 10, 20, '#475569'); teks(c.angka, c.a + 28 + l, atas + 10, 20, '#1e293b', 700); });
    y += tinggi + 30;
  });
  return { url: cv.toDataURL('image/png'), rasio: cv.height / cv.width };
}
/** Diagram ringkasan setinggi 1200. Lebar 2400 untuk PDF dan Excel; di layar mengikuti lebar halaman */
function erDiagram(cv, list, lebar = 2400) {
  cv.width = lebar; cv.height = 1200;
  const dx = lebar - 2400, kartu = (lebar - 48 - 2 * 14) / 3;
  const x = cv.getContext('2d'), F = (u, b) => (b || 400) + ' ' + u + 'px "Segoe UI", Arial, sans-serif';
  const INK = '#1e293b', ABU = '#64748b', GARIS = '#e2e8f0', NAVY = '#33557a';
  const kotak = (a, b, w, h, r, isi, tepi) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fillStyle = isi; x.fill(); if (tepi) { x.strokeStyle = tepi; x.lineWidth = 2; x.stroke(); } };
  const teks = (t, a, b, u, warna, tebal, rata) => { x.font = F(u, tebal); x.fillStyle = warna; x.textAlign = rata || 'left'; x.textBaseline = 'middle'; x.fillText(t, a, b); };
  kotak(0, 0, lebar, 1200, 0, '#fff');
  // kartu angka: putih dengan garis warna tipis
  const ada = list.filter(c => c.umr), tanpaPo = ada.filter(c => !String(c.poUmr || '').trim()).length;
  [['Unfulfilled items', list.length, NAVY, ''], ['No UMR', list.length - ada.length, '#94a3b8', 'of ' + list.length.toLocaleString('en-GB') + ' items'],
    ['UMR without PO', tanpaPo, '#d9822b', 'of ' + ada.length.toLocaleString('en-GB') + ' items with UMR']].forEach(([j, n, w, ket], i) => {
    const a = 24 + i * (kartu + 14), angka = n.toLocaleString('en-GB'); kotak(a, 24, kartu, 132, 14, '#fff', GARIS); kotak(a + 18, 46, 7, 88, 4, w); teks(j, a + 46, 64, 27, ABU, 600); teks(angka, a + 46, 117, 54, INK, 700);
    x.font = F(54, 700); const geser = x.measureText(angka).width; if (ket) teks(ket, a + 64 + geser, 122, 24, ABU);
  });
  kotak(24, 180, 1620 + dx, 996, 14, '#fff', GARIS); teks('Item flow: Hangar → Aircraft Donor → Part condition', 52, 222, 30, INK, 600);
  if (!list.length) teks('No data.', 834 + dx / 2, 680, 30, ABU, 400, 'center');
  else {
    const hit = f => list.reduce((m, c) => m.set(f(c), (m.get(f(c)) || 0) + 1), new Map());
    const hangar = [...hit(erHangar).keys()].sort(), donor = [...hit(c => c.donor).keys()].sort((a, b) => erHangar({ donor: a }).localeCompare(erHangar({ donor: b })) || a.localeCompare(b));
    const kondisi = [...new Set(list.map(erKondisi))].sort((a, b) => erUrutKondisi(a) - erUrutKondisi(b) || a.localeCompare(b));
    const WH = ['#4a6d94', '#5e8c7d', '#7d739b', '#a57b5b'], warnaH = h => WH[hangar.indexOf(h) % WH.length];
    const atas = 264, tinggi = 892, sela = 44, selaK = 6, slot = Math.min(46, (tinggi - selaK * (kondisi.length - 1)) / kondisi.length);
    // tiap status di kolom kanan punya jatah tinggi sendiri supaya labelnya tidak bertumpuk
    const jmlK = kondisi.map(k => list.filter(c => erKondisi(c) === k).length);
    let skala = (tinggi - sela * (Math.max(hangar.length, donor.length) - 1)) / list.length;
    const tinggiK = () => jmlK.reduce((a, n) => a + Math.max(slot, n * skala), 0) + selaK * (kondisi.length - 1);
    while (tinggiK() > tinggi + .5 && skala > .001) skala *= .98;
    const susun = (kunci, f) => { const n = hit(f), total = list.length * skala + sela * (kunci.length - 1); let y = atas + (tinggi - total) / 2;
      return new Map(kunci.map(k => { const s = { y, h: (n.get(k) || 0) * skala, n: n.get(k) || 0, masuk: y, keluar: y }; y += s.h + sela; return [k, s]; })); };
    const A = susun(hangar, erHangar), B = susun(donor, c => c.donor);
    let yK = atas + (tinggi - tinggiK()) / 2;
    const C = new Map(kondisi.map((k, i) => { const h = jmlK[i] * skala, ruang = Math.max(slot, h), y = yK + (ruang - h) / 2; yK += ruang + selaK; return [k, { y, h, n: jmlK[i], masuk: y, keluar: y }]; }));
    const pita = (dari, ke, x1, x2, n, warna) => { const h = n * skala, y1 = dari.keluar, y2 = ke.masuk, m = (x1 + x2) / 2; dari.keluar += h; ke.masuk += h;
      x.beginPath(); x.moveTo(x1, y1); x.bezierCurveTo(m, y1, m, y2, x2, y2); x.lineTo(x2, y2 + h); x.bezierCurveTo(m, y2 + h, m, y1 + h, x1, y1 + h); x.closePath(); x.globalAlpha = .22; x.fillStyle = warna; x.fill(); x.globalAlpha = 1; };
    donor.forEach(d => { const c = list.find(v => v.donor === d); pita(A.get(erHangar(c)), B.get(d), 268, 760 + dx / 2, B.get(d).n, warnaH(erHangar(c))); });
    donor.forEach(d => kondisi.forEach(k => { const n = list.filter(c => c.donor === d && erKondisi(c) === k).length; if (n) pita(B.get(d), C.get(k), 778 + dx / 2, 1050 + dx, n, erWarnaKondisi(k)); }));
    const simpul = (s, a, warna, judul, kanan) => { kotak(a, s.y, 18, Math.max(3, s.h), 4, warna); const t = s.y + s.h / 2, tx = kanan ? a + 32 : a - 14, rata = kanan ? 'left' : 'right';
      teks(judul, tx, t - 14, 25, INK, 600, rata); teks(s.n + ' items (' + Math.round(s.n / list.length * 100) + '%)', tx, t + 17, 22, ABU, 400, rata); };
    hangar.forEach(h => simpul(A.get(h), 250, warnaH(h), h));
    donor.forEach(d => simpul(B.get(d), 760 + dx / 2, '#475569', d));
    kondisi.forEach(k => { const s = C.get(k), t = s.y + s.h / 2, a = 1050 + dx, ket = s.n + ' (' + Math.round(s.n / list.length * 100) + '%)';
      kotak(a, t - Math.max(3, s.h) / 2, 18, Math.max(3, s.h), 4, erWarnaKondisi(k));
      x.font = F(22, 400); const lKet = x.measureText(ket).width;
      let nama = k; x.font = F(22, 600); while (x.measureText(nama).width > 1612 + dx - (a + 32) - lKet - 14 && nama.length > 8) nama = nama.slice(0, -2).trimEnd() + '…';
      teks(nama, a + 32, t, 22, INK, 600); x.font = F(22, 600); teks(ket, a + 32 + x.measureText(nama).width + 14, t, 22, ABU, 400); });
  }
  // status UMR ditampilkan apa adanya dari portal; warna batang mengikuti warna baris tabel
  const status = hitungPer(ada, c => String(c.umrStatus || '').trim() || 'No status').map(([k, v]) => [k, jml(v), ER_WARNA_UMR[ER_UMR.findIndex(u => u[2].test(k === 'No status' ? '' : k))]]);
  kotak(1668 + dx, 180, 708, 996, 14, '#fff', GARIS); teks('UMR status (' + ada.length.toLocaleString('en-GB') + ' items)', 1696 + dx, 222, 30, INK, 600);
  const maks = Math.max(1, ...status.map(r => r[1])), jarak = Math.min(60, 900 / Math.max(1, status.length));
  status.forEach(([k, n, w], i) => { const a = 1668 + dx, y = 256 + (i + .5) * jarak; teks(k, a + 28, y, Math.min(23, jarak * .8), INK); kotak(a + 370, y - 9, 230, 18, 6, '#f1f5f9'); kotak(a + 370, y - 9, Math.max(10, n / maks * 230), 18, 6, w); teks(n.toLocaleString('en-GB'), a + 680, y, 24, INK, 600, 'right'); });
}

let erDasar = null;
// tinggi di layar tetap (maks. 512 px), lebar diagram mengisi halaman pada zoom berapa pun
const erLebar = () => Math.max(2400, Math.round(($('er-diagram').parentNode.clientWidth - 16) * 1200 / 512));
const erGambarLayar = () => erDiagram($('er-diagram'), erDasar || [], erLebar());
new ResizeObserver(() => { if (erDasar && $('er-diagram').parentNode.clientWidth && erLebar() !== $('er-diagram').width) requestAnimationFrame(erGambarLayar); }).observe($('er-diagram').parentNode);
const erPilih = new Set(), erKunci = c => c.id || [c.donor, c.recip, c.pn, c.tanggal, c.posisi].join('|');
function eksekutif() {
  const semua = erData();
  const ada = new Set(semua.map(erKunci)); [...erPilih].forEach(k => { if (!ada.has(k)) erPilih.delete(k); });
  grid('er-tab', semua, erKolom(), { ambil: erBold, sesudah: (h, d) => { erDasar = h; erGambarLayar(); legendaPart('er-legenda', 'er-tab', d, erBold, true);
    erCentang(h); } });
}
// kolom centang untuk memilih baris yang akan diunduh
function erCentang(hasil) {
  const g = keadaan('er-tab'), per = g.per || hasil.length || 1, hal = hasil.slice(g.hal * per, g.hal * per + per), el = $('er-tab');
  const kotak = (aktif, label) => '<input type="checkbox" aria-label="' + label + '"' + (aktif ? ' checked' : '') + '>';
  const info = () => $('er-terpilih').textContent = erPilih.size ? erPilih.size + ' rows selected' : '';
  const th = document.createElement('th'); th.className = 'er-cek'; th.innerHTML = kotak(hasil.length && hasil.every(c => erPilih.has(erKunci(c))), 'Select all filtered rows');
  el.querySelector('thead tr').prepend(th);
  th.firstChild.onchange = e => { hasil.forEach(c => e.target.checked ? erPilih.add(erKunci(c)) : erPilih.delete(erKunci(c))); eksekutif(); };
  el.querySelectorAll('tbody tr').forEach((tr, i) => {
    const td = document.createElement('td'); td.className = 'er-cek'; td.innerHTML = kotak(erPilih.has(erKunci(hal[i])), 'Select row'); tr.prepend(td);
    td.onclick = e => e.stopPropagation();
    const w = erWarnaUmr(hal[i]), judul = [...el.querySelectorAll('thead th')].map(x => x.textContent.trim());
    [...tr.children].forEach((x, k) => { if (erAngka(judul[k])) x.style.textAlign = 'center'; if (w && !ER_MATERIAL.some(n => judul[k].startsWith(n))) x.style.background = '#' + w[1]; });
    td.firstChild.onchange = e => { e.target.checked ? erPilih.add(erKunci(hal[i])) : erPilih.delete(erKunci(hal[i])); info(); };
  });
  info();
}
ULANG['er-tab'] = ulangGrid('er-tab');

function erPilihData(bentuk) {
  const semua = erData(), saring = erDasar || [], pilih = semua.filter(c => erPilih.has(erKunci(c)));
  return new Promise(selesai => {
    const el = $('modal'), opsi = [['All data', semua], ['Shown data (filters)', saring], ['Ticked rows', pilih]], awal = pilih.length ? 2 : saring.length < semua.length ? 1 : 0;
    el.innerHTML = '<form novalidate><h3>Download ' + bentuk + '</h3>' + opsi.map(([n, l], i) => '<label class="cek"><input type="radio" name="er-data" value="' + i + '"' + (i === awal ? ' checked' : '') + (l.length ? '' : ' disabled') + '> ' + n + ' (' + l.length + ')</label>').join('') +
      '<div class="aksi"><button type="button" id="m-batal">Cancel</button><button type="submit" class="utama">Download</button></div></form>';
    el.hidden = false;
    const tutup = v => { el.hidden = true; el.innerHTML = ''; selesai(v); };
    $('m-batal').onclick = () => tutup(null);
    el.querySelector('form').onsubmit = e => { e.preventDefault(); const r = el.querySelector('input[name=er-data]:checked'); if (r) tutup([opsi[r.value][0], opsi[r.value][1]]); };
  });
}
function erNamaBerkas(list) {
  const unik = f => [...new Set(list.map(f).filter(x => x && x !== '-'))].sort().join('+');
  const w = new Date().toLocaleString('sv').slice(0, 16);
  return ['Executive Report', 'Donor ' + (unik(c => c.donor) || '-'), unik(erHangar).replace(/, /g, '+') || 'No Hangar', tgl(w.slice(0, 10)), w.slice(11).replace(':', '.')].join('_').replace(/[\\/:*?"<>|]/g, '-').replace(/ /g, '-');
}
// legend layar yang ikut diekspor: blok warna status material dan warna baris status UMR
function erLegenda(list) {
  const beda = list.filter(c => cekPn(c) === BEDA_PN).length;
  return {
    status: [...indikatorMrm(list.flatMap(erBold)).map(([t, n, w]) => ({ teks: t + ': ' + n, bg: tipis(w), fg: w }))],
    beda: beda ? [{ teks: beda + ' parts with a different P/N', bg: 'F3E8FF', fg: '7E22CE' }] : [],
    umr: [...indikatorUmr(list).map(([t, n, , bg]) => ({ teks: t + ': ' + n, bg, fg: '1E293B' })), { teks: 'White = no UMR yet', bg: 'FFFFFF', fg: '1E293B' }],
    catatan: 'Colour block with bold text = P/N matches the robbed part; no block = similar P/N, please check.'
  };
}
async function erExcel(judul, ket, list, gambar, nama) {
  const wb = new ExcelJS.Workbook(), garis = { style: 'thin', color: { argb: 'FFCBD5E1' } };
  const kepala = (ws, sub) => { ws.getCell('A1').value = judul + ' | ' + sub; ws.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF0B2A45' } }; ws.getCell('A2').value = ket; ws.getCell('A2').font = { italic: true, color: { argb: 'FF64748B' } }; };
  const halaman = { orientation: 'landscape', paperSize: 8, fitToPage: true, fitToWidth: 1 };
  const lembar = n => wb.addWorksheet(n, { views: [{ state: 'frozen', ySplit: 4 }], pageSetup: { ...halaman, fitToHeight: 0, printTitlesRow: '4:4' }, headerFooter: { oddFooter: '&RPage &P of &N' } });
  const tulis = (ws, baris, gaya) => baris.forEach((v, i) => {
    const row = ws.getRow(4 + i); row.values = v;
    for (let k = 1; k <= baris[0].length; k++) {
      const x = row.getCell(k);
      x.border = { top: garis, bottom: garis, left: garis, right: garis }; x.alignment = { vertical: 'top', wrapText: true, ...(erAngka(baris[0][k - 1]) ? { horizontal: 'center' } : {}) };
      const s = !i ? { fg: 'FFFFFF', bg: '0B2A45', tebal: true } : gaya(i - 1, k - 1);
      if (s) { x.font = { bold: s.tebal, color: { argb: 'FF' + (s.fg || '1E293B') } }; if (s.bg) x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + s.bg } }; }
    }
  });
  // legend ditulis sebagai sel berwarna mulai dari baris yang diminta
  const legendaXlsx = (ws, baris, judulnya, isi) => [{ teks: judulnya }, ...isi].forEach((k, i) => {
    const x = ws.getRow(baris).getCell(i + 1); x.value = k.teks; x.alignment = { vertical: 'middle', wrapText: true };
    x.font = { bold: !i, size: 9, color: { argb: 'FF' + (k.fg || '475569') } };
    if (k.bg) { x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + k.bg } }; x.border = { top: garis, bottom: garis, left: garis, right: garis }; }
    ws.getRow(baris).height = 40;
  });
  const d = wb.addWorksheet('Diagram', { pageSetup: { ...halaman, fitToHeight: 1 }, views: [{ showGridLines: false }] });
  kepala(d, 'Diagram'); d.columns = Array.from({ length: 8 }, () => ({ width: 24 })); d.addImage(wb.addImage({ base64: gambar, extension: 'png' }), { tl: { col: 0, row: 3 }, ext: { width: 1400, height: 700 } });
  const dua = erBarStatus(list);
  d.addImage(wb.addImage({ base64: dua.url, extension: 'png' }), { tl: { col: 0, row: 39 }, ext: { width: 1400, height: Math.round(1400 * dua.rasio) } });
  d.getCell('A' + (41 + Math.ceil(1400 * dua.rasio / 20))).value = erLegenda(list).catatan;
  erPerDonor(list).forEach(g => {
    const b = erTabel(g.list), sub = 'Aircraft Donor ' + g.donor + ' (' + g.hangar + ') - ' + g.list.length + ' items';
    b.isi = b.isi.map(r => r.map(v => bulanTeks(tgl(v))));
    const ws = lembar(g.donor); ws.columns = b.lebar.map(width => ({ width })); kepala(ws, sub); tulis(ws, [b.kepala, ...b.isi], b.gaya);
    // baris 3: legend, ikut beku di atas tabel dan tercetak di halaman pertama sheet
    const lgs = erLegenda(g.list); legendaXlsx(ws, 3, 'Legend:', [...lgs.status, ...lgs.umr, ...(lgs.beda.length ? [{ teks: 'P/N check:' }, ...lgs.beda] : [])]);
    ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + b.isi.length, column: b.kepala.length } };
    const r = erRingkas(g.list), bar = erBar(r), maks = Math.max(1, ...r.isi.map(v => v[3])), wr = lembar('Summary ' + g.donor);
    wr.columns = ER_RINGKAS.map(k => ({ width: k[1] })); kepala(wr, 'Summary P/N - ' + sub);
    tulis(wr, [ER_RINGKAS.map(k => k[0]), ...r.isi, r.total], i => i === r.isi.length ? { tebal: true } : null);
    r.isi.forEach((v, i) => wr.addConditionalFormatting({ ref: 'D' + (5 + i), rules: [{ type: 'dataBar', priority: i + 1, gradient: false, minLength: 8, maxLength: 100, cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: maks }],
      color: { argb: 'FF' + bar(v[3]).rgb.map(n => n.toString(16).padStart(2, '0')).join('').toUpperCase() } }] }));
  });
  // ExcelJS tidak menulis warna isi data bar untuk Excel 2010 ke atas, jadi disisipkan sendiri
  const zip = await JSZip.loadAsync(await wb.xlsx.writeBuffer());
  for (const f of Object.keys(zip.files).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))) {
    const xml = await zip.file(f).async('string');
    if (!xml.includes('<x14:dataBar')) continue;
    const warna = new Map([...xml.matchAll(/<color rgb="(\w+)"\/><\/dataBar><extLst>.*?<x14:id>(.*?)<\/x14:id>/g)].map(m => [m[2], m[1]]));
    zip.file(f, xml.replace(/<x14:cfRule type="dataBar" id="(.*?)">.*?<\/x14:dataBar>/g, (t, id) => t.replace('</x14:dataBar>', '<x14:fillColor rgb="' + warna.get(id) + '"/></x14:dataBar>')));
  }
  unduh(await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' }), nama + '.xlsx');
}
// kolom PDF dibatasi agar tetap terbaca di A3 lanskap; Excel memuat semua kolom
const ER_PDF = [['Date', 17], ['Direction', 17], ['Hangar', 17], ['Donor', 15], ['Recipient', 16], ['P/N', 24], ['Part name', 30], ['Order JC / MDR', 24], ['Order description', 50], ['Order status', 22], ['P/N & status (MRM)', 40], ['No. PO (MRM)', 19], ['No. RMS', 17], ['UMR', 19], ['UMR status', 19], ['No. PO (UMR)', 19]];
function erPdf(judul, ket, list, gambar, nama) {
  const ix0 = erTabel([]).kepala, ix = ER_PDF.map(k => ix0.indexOf(k[0])), total = ER_PDF.reduce((a, k) => a + k[1], 0);
  const doc = new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' }), bagian = [];
  // diagram mengecil bila legend di bawahnya perlu lebih banyak baris
  const dua = erBarStatus(list), tBar = 400 * dua.rasio, tDiagram = Math.min(200, 255 - tBar);
  doc.addImage(gambar, 'PNG', 210 - tDiagram, 24, tDiagram * 2, tDiagram, undefined, 'FAST');
  const lg = erLegenda(list), beda = list.filter(c => cekPn(c) === BEDA_PN).length;
  doc.addImage(dua.url, 'PNG', 10, 282 - tBar, 400, tBar, undefined, 'FAST');
  doc.setFontSize(7); doc.setTextColor(71, 85, 105); doc.text(lg.catatan + (beda ? ' ' + beda + ' parts have a different P/N.' : ''), 14, 287);
  erPerDonor(list).forEach(g => {
    const b = erTabel(g.list); doc.addPage();
    bagian.push([doc.getNumberOfPages(), 'Aircraft Donor: ' + g.donor + ' (' + g.hangar + ') - ' + g.list.length + ' items']);
    doc.autoTable({ startY: 21, showHead: 'everyPage', rowPageBreak: 'avoid', head: [ER_PDF.map(k => k[0])],
      body: b.isi.map((r, i) => ix.map(k => b.kosongPdf(i, k) ? '' : latin(bulanTeks(tgl(r[k]))))),
      margin: { left: 10, right: 10, top: 21, bottom: 12 }, styles: { fontSize: 7, cellPadding: 1.3, overflow: 'linebreak', lineColor: [203, 213, 225], lineWidth: .1 }, headStyles: { fillColor: [11, 74, 139] },
      columnStyles: Object.fromEntries(ER_PDF.map((k, i) => [i, { cellWidth: k[1] / total * 400, halign: erAngka(k[0]) ? 'center' : 'left' }])),
      didParseCell: d => { if (erAngka(ER_PDF[d.column.index][0])) d.cell.styles.halign = 'center';
        const s = d.section === 'body' && b.gaya(d.row.index, ix[d.column.index]); if (s) Object.assign(d.cell.styles, { textColor: '#' + s.fg, fontStyle: s.tebal ? 'bold' : 'normal' }, s.bg ? { fillColor: '#' + s.bg } : {}); } });
  });
  const r = erRingkas(list), lebarR = ER_RINGKAS.reduce((a, k) => a + k[1], 0);
  const bar = erBar(r);
  doc.addPage();
  bagian.push([doc.getNumberOfPages(), 'Summary of all aircraft']);
  doc.setTextColor(11, 42, 69); doc.setFontSize(12); doc.text('Summary per Part Number', 10, 23);
  doc.autoTable({ startY: 27, showHead: 'everyPage', showFoot: 'lastPage', rowPageBreak: 'avoid', head: [ER_RINGKAS.map(k => k[0])], body: r.isi.map(v => v.map(x => latin(String(x)))), foot: [r.total.map(String)],
    margin: { left: 10, right: 10, top: 21, bottom: 12 }, styles: { fontSize: 7.5, cellPadding: 1.4, overflow: 'linebreak', lineColor: [203, 213, 225], lineWidth: .1 }, headStyles: { fillColor: [11, 74, 139] }, footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: 'bold' }, alternateRowStyles: { fillColor: [248, 250, 252] },
    // data bar digambar di bawah angka Qty total
    willDrawCell: d => { if (d.section !== 'body' || d.column.index !== 3) return;
      const c = d.cell, w = bar(r.isi[d.row.index][3]);
      doc.setFillColor(...(d.row.index % 2 ? [255, 255, 255] : [248, 250, 252])); doc.rect(c.x, c.y, c.width, c.height, 'F');
      doc.setFillColor(...w.rgb); doc.rect(c.x + .6, c.y + .7, (c.width - 1.2) * w.panjang, Math.min(c.height - 1.4, 4), 'F');
      c.styles.fillColor = false; doc.setTextColor(30, 41, 59); },
    columnStyles: Object.fromEntries(ER_RINGKAS.map((k, i) => [i, { cellWidth: k[1] / lebarR * 400, halign: erAngka(k[0]) ? 'center' : 'left' }])), didParseCell: d => { if (erAngka(ER_RINGKAS[d.column.index][0])) d.cell.styles.halign = 'center'; } });
  const hal = doc.getNumberOfPages();
  for (let i = 1; i <= hal; i++) {
    doc.setPage(i); doc.setFillColor(11, 42, 69); doc.rect(0, 0, 420, 16, 'F');
    doc.setTextColor(255); doc.setFontSize(14); doc.text(latin(judul), 10, 10);
    const kini = bagian.filter(x => x[0] <= i).pop(); if (kini) { doc.setFontSize(11); doc.text(latin(kini[1]), 210, 10, { align: 'center' }); } doc.setFontSize(8); doc.text(latin(ket), 410, 10, { align: 'right' });
    doc.setTextColor(100); doc.text('Page ' + i + ' of ' + hal, 410, 295, { align: 'right' });
  }
  doc.save(nama + '.pdf');
}
async function erUnduh(bentuk) {
  const pilihan = await erPilihData(bentuk);
  if (!pilihan) return;
  const [cakupan, l] = pilihan, list = urutkan('er-tab', l, erKolom().map(k => k[1]));
  toast('Building ' + bentuk + '...');
  try {
    const cv = document.createElement('canvas'); erDiagram(cv, list);
    const gambar = cv.toDataURL('image/png'), ket = cakupan + ': ' + list.length + ' items | created ' + stempel(), judul = 'Executive Report - Robbing Control';
    bentuk === 'Excel' ? await erExcel(judul, ket, list, gambar, erNamaBerkas(list)) : erPdf(judul, ket, list, gambar, erNamaBerkas(list));
    toast(bentuk + ' downloaded.');
  } catch (e) { toast('Failed to build the report: ' + e.message, true); }
}
$('er-xlsx').onclick = () => erUnduh('Excel'); $('er-pdf').onclick = () => erUnduh('PDF');

// ---------- Unggah ----------
const catat = t => { const li = document.createElement('li'); li.textContent = t; $('log').prepend(li); };
const siap = { rms: null, umr: null };
const keBaris = (jenis, objek, nama) => ({ nama, header: KOL[jenis], rows: objek.map(o => KOL[jenis].map(h => o[h] instanceof Date ? Engine.fmt(o[h]) : String(o[h] == null ? '' : o[h]))) });
async function bacaRms(file) {
  if (/\.(mhtml|mht|htm|html)$/i.test(file.name)) {
    // export "Spreadsheet" SAP berupa tabel HTML di dalam MHTML
    const teks = await file.text(), awal = teks.search(/<html/i);
    const doc = new DOMParser().parseFromString(awal < 0 ? teks : teks.slice(awal), 'text/html');
    return Engine.table([...doc.querySelectorAll('tr')].map(tr => [...tr.cells].map(x => x.textContent.replace(/\s+/g, ' ').trim())), 'Proposal Number');
  }
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  return wb.SheetNames.flatMap(s => Engine.table(XLSX.utils.sheet_to_json(wb.Sheets[s], { header: 1, defval: '', raw: true }), 'Proposal Number'));
}
async function bacaUmr(file) { return Engine.obj(Engine.UMR_COLS, Engine.parseUmrXml(await file.text())); }
async function pilihBerkas(k, file) {
  siap[k] = null; $('k-' + k).classList.remove('siap'); $('h-' + k).textContent = file ? 'Reading file...' : '';
  if (file) try {
    const l = await (k === 'rms' ? bacaRms : bacaUmr)(file);
    if (!l.length) throw new Error('no rows recognised. Check that the file is correct.');
    siap[k] = keBaris(k.toUpperCase(), l, file.name);
    const r = rentang(k === 'umr' ? l : l.map(o => { const d = Engine.tgl(o['Created On']); return { umrDate: d ? Engine.fmt(d) : '' }; }));
    $('h-' + k).textContent = l.length.toLocaleString('en-GB') + ' rows ready to upload.' + (r ? (k === 'umr' ? ' UMR date ' : ' Created On ') + tgl(r[0]) + ' to ' + tgl(r[1]) + '.' : ''); $('k-' + k).classList.add('siap');
  } catch (e) { $('h-' + k).textContent = 'Failed: ' + e.message; }
  $('up-kirim').disabled = !(siap.rms && siap.umr);
}
$('up-rms').onchange = e => pilihBerkas('rms', e.target.files[0]);
$('up-umr').onchange = e => pilihBerkas('umr', e.target.files[0]);
$('up-kirim').onclick = async () => {
  $('up-kirim').disabled = true; $('up-kirim').classList.add('sibuk'); $('up-info').textContent = 'Uploading...';
  try {
    const h = await call('simpanDua', sesi.token, siap.rms, siap.umr);
    ['rms', 'umr'].forEach(k => { $('up-' + k).value = ''; pilihBerkas(k); });
    await muat(); toast('Data updated. RMS ' + h.rms.baru + ' new rows, UMR ' + h.umr.baru + ' new rows.');
  } catch (e) { toast(e.message, true); $('up-info').textContent = e.message; $('up-kirim').disabled = false; }
  $('up-kirim').classList.remove('sibuk');
};
function infoUnggah(u) {
  $('up-info').textContent = u ? 'Last updated ' + new Date(u.waktu).toLocaleString('sv').slice(0, 16) + ' by ' + u.oleh + ' (RMS ' + u.rms + ' rows, UMR ' + u.umr + ' rows).' : 'Never updated through this app.';
}

// ---------- Skrip ekspor UMR ----------
const skripUmr = new TextDecoder().decode(Uint8Array.from(atob($('sk-data').textContent.trim()), x => x.charCodeAt(0)));
$('sk-kode').textContent = skripUmr;
$('sk-salin').onclick = async () => {
  try { await navigator.clipboard.writeText(skripUmr); }
  catch (e) {
    const a = document.createElement('textarea'); a.value = skripUmr; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove();
    if (!ok) return toast('Copy failed. Use the Download script button.', true);
  }
  toast('Script copied.');
};
$('sk-unduh').onclick = () => unduh(new Blob([skripUmr], { type: 'text/javascript' }), 'umr-export.js');

// ---------- Admin ----------
async function muatAdmin() { gambarPilihan(); }
function gambarPilihan() {
  $('s-proyek').innerHTML = projek.map(p => '<label><input type="checkbox" value="' + esc(p.id) + '"' + (idTampil.includes(p.id) ? ' checked' : '') + '><span><b>' + esc(p.reg) + '</b> <span class="tag">' + esc(p.hangar) + '</span><small>' + esc(p.jenis) + ' · rev ' + esc(p.rev) + '</small><small>JC ' + angkaBulat(p.jcC) + '/' + angkaBulat(p.jcT) + ' · MDR ' + angkaBulat(p.mdrC) + '/' + angkaBulat(p.mdrT) + '</small></span></label>').join('') || '<div class="sub">The e-Monitoring project list has not been read yet.</div>';
  $('s-proyek').onchange = () => gambarLf(isianLf());
  gambarLf({});
}
const isianLf = () => Object.fromEntries([...$('s-lf').querySelectorAll('input')].map(x => [x.dataset.reg, x.value]));
const ketLf = (r, v) => v !== ((cfg.lf || {})[r] || '') ? 'Not saved yet, click Save' : v ? 'Saved' : 'Not filled in';
function gambarLf(ketikan) {
  const regs = [...new Set([...$('s-proyek').querySelectorAll('input:checked')].map(x => (projek.find(p => p.id === x.value) || {}).reg).filter(Boolean))];
  const hariIni = new Date().toLocaleString('sv').slice(0, 10);
  $('s-lf').innerHTML = regs.map(r => { const v = r in ketikan ? ketikan[r] : (cfg.lf || {})[r] || '';
    return '<label' + (v ? '' : ' class="kosong"') + '><b>' + esc(r) + '</b><input type="date" data-reg="' + esc(r) + '" max="' + hariIni + '" value="' + esc(v) + '"><small>' + ketLf(r, v) + '</small></label>'; }).join('');
  // jangan gambar ulang saat diketik, cukup perbarui penanda kotaknya
  $('s-lf').querySelectorAll('input').forEach(x => x.addEventListener('input', () => {
    const l = x.closest('label'); l.classList.toggle('kosong', !x.value); l.querySelector('small').textContent = ketLf(x.dataset.reg, x.value);
  }));
}
$('s-simpan').onclick = async () => {
  const ids = [...$('s-proyek').querySelectorAll('input:checked')].map(x => x.value);
  $('s-simpan').disabled = true;
  try { await call('simpanTampil', sesi.token, ids, isianLf()); await muat(); gambarPilihan(); toast('Project settings saved.'); }
  catch (e) { toast(e.message, true); }
  $('s-simpan').disabled = false;
};
const bolehSimpan = v => { try { v === null ? sessionStorage.removeItem('rt') : sessionStorage.setItem('rt', v); } catch (e) { /* tanpa penyimpanan, cukup di memori */ } };
async function terapkanSesi(s) {
  sesi = s; bolehSimpan(s ? s.token : null); ingatkanLf();
  document.querySelectorAll('.edt').forEach(b => b.hidden = !bisaUbah());
  document.querySelectorAll('.adm').forEach(b => b.hidden = !s || s.peran !== 'admin');
  $('siapa').hidden = $('avatar').hidden = $('sandi').hidden = !s;
  if (s) { $('siapa').innerHTML = '<b>' + esc(s.nama) + '</b>' + namaPeran(s.peran); $('avatar').textContent = s.nama.slice(0, 1).toUpperCase(); }
  tutupLaci(); sampah();
  if (s && s.peran === 'admin') { try { await muatAdmin(); await muatAkun(); } catch (e) { toast(e.message, true); } }
}
const ISIAN_ID = 'Employee ID (6 digits)';
$('masuk').onclick = async () => {
  try { await call('keluar', sesi.token); } catch (e) { /* sesi lokal tetap ditutup */ }
  akhiriSesi();
};
/** Muat ulang halaman supaya data yang sudah terbaca ikut hilang dari layar dan memori */
function akhiriSesi(pesan) {
  sesi = null; bolehSimpan(null);
  try { pesan ? sessionStorage.setItem('rt-pesan', pesan) : sessionStorage.removeItem('rt-pesan'); } catch (e) { /* abaikan */ }
  location.reload();
}
async function bukaAplikasi(s) {
  sesi = s; bolehSimpan(s.token);
  $('gerbang').hidden = true; document.body.classList.remove('terkunci'); $('g-sandi').value = '';
  await muat();
  await terapkanSesi(s);
}
$('g-form').onsubmit = async e => {
  e.preventDefault();
  $('g-ok').disabled = true; $('g-galat').textContent = '';
  try {
    const s = await call('masuk', $('g-id').value.trim(), $('g-sandi').value);
    await bukaAplikasi(s);
    toast('Welcome, ' + s.nama + '.' + (s.peran === 'admin' && antre ? ' ' + antre + ' account registration(s) awaiting approval in Manage Accounts.' : ''));
  } catch (x) { $('g-galat').textContent = x.message.replace(/^Error: /, ''); }
  $('g-ok').disabled = false;
};
$('g-daftar').onclick = async () => {
  let ada = true;
  try { ada = await call('adaAkun'); } catch (x) { $('g-galat').textContent = x.message; return; }
  if (ada) return daftarBaru();
  let s;
  await dialog({ judul: 'Create the first admin account', pesan: 'The admin code is in the execution log after running the setup function in Apps Script.', isian: [{ k: 'kode', label: 'Admin code', tipe: 'password' }, { k: 'nama', label: 'Full name' }, { k: 'u', label: ISIAN_ID }, { k: 'p', label: 'Password (at least 8 characters)', tipe: 'password' }], ok: 'Create account',
    kirim: async v => s = await call('buatAdminPertama', v.kode, v.u, v.nama, v.p) });
  if (s) await bukaAplikasi(s);
};
async function daftarBaru() {
  if (await dialog({ judul: 'Register', pesan: 'The account can be used once an admin approves it.', ok: 'Send registration',
    isian: [{ k: 'nama', label: 'Full name' }, { k: 'u', label: ISIAN_ID }, { k: 'p', label: 'Password (at least 8 characters)', tipe: 'password' }, { k: 'p2', label: 'Repeat password', tipe: 'password' }],
    kirim: async v => { if (v.p !== v.p2) throw new Error('The repeated password does not match.'); await call('daftarSendiri', v.u, v.nama, v.p); } }))
    toast('Registration sent. Please wait for admin approval.');
}
$('sandi').onclick = async () => {
  if (await dialog({ judul: 'Change password', isian: [{ k: 'l', label: 'Old password', tipe: 'password' }, { k: 'b', label: 'New password (at least 8 characters)', tipe: 'password' }, { k: 'u', label: 'Repeat new password', tipe: 'password' }],
    kirim: async v => { if (v.b !== v.u) throw new Error('The repeated password does not match.'); await call('gantiSandi', sesi.token, v.l, v.b); } })) toast('Password changed.');
};
let antre = 0;
async function muatAkun() {
  const l = urutkan('a-daftar', await call('daftarAkun', sesi.token), [a => a.user, a => a.nama, a => a.peran, a => a.aktif]);
  $('a-daftar').innerHTML = '<table><thead><tr><th>Employee ID</th><th>Name</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>' + l.map((a, i) => '<tr><td><b>' + esc(a.user) + '</b></td><td>' + esc(a.nama) + '</td><td>' + namaPeran(a.peran) + '</td><td><span class="tag ' + (a.aktif === 'ya' ? 'ok">Active' : a.aktif === 'tunggu' ? 'gap">Awaiting approval' : 'no">Inactive') + '</span></td><td style="text-align:right">' + (a.aktif === 'tunggu' ? '<button class="hijau" data-s="' + i + '">Approve</button> ' : '<button data-u="' + i + '">Edit</button> ') + (a.user === sesi.user ? '' : '<button class="bahaya" data-h="' + i + '">' + (a.aktif === 'tunggu' ? 'Reject' : 'Delete') + '</button>') + '</td></tr>').join('') + '</tbody></table>';
  tandaiUrut('a-daftar');
  antre = l.filter(a => a.aktif === 'tunggu').length;
  const m = document.querySelector('[data-v=akun] .lbl'); if (m) m.textContent = 'Manage Accounts' + (antre ? ' (' + antre + ')' : '');
  $('a-daftar').querySelectorAll('[data-s]').forEach(b => b.onclick = async () => {
    const a = l[b.dataset.s];
    if (await dialog({ judul: 'Approve account ' + a.user + '?', pesan: 'Make sure you know the applicant named ' + a.nama + '.', ok: 'Approve',
      isian: [{ k: 'peran', label: 'Role', nilai: 'viewer', opsi: PERAN }],
      kirim: v => call('simpanAkun', sesi.token, { user: a.user, nama: a.nama, peran: v.peran, aktif: 'ya' }, false) })) { await muatAkun(); toast('Account approved.'); }
  });
  $('a-daftar').querySelectorAll('[data-u]').forEach(b => b.onclick = () => formAkun(l[b.dataset.u]));
  $('a-daftar').querySelectorAll('[data-h]').forEach(b => b.onclick = async () => {
    const a = l[b.dataset.h];
    if (await dialog({ judul: 'Delete account ' + a.user + '?', pesan: 'The owner of this account will no longer be able to sign in.', ok: 'Delete', bahaya: true, kirim: () => call('hapusAkun', sesi.token, a.user) })) { await muatAkun(); toast('Account deleted.'); }
  });
}
async function formAkun(a) {
  const baru = !a; a = a || { user: '', nama: '', peran: 'viewer', aktif: 'ya' };
  if (await dialog({ judul: baru ? 'Add account' : 'Edit account ' + a.user, isian: [{ k: 'user', label: ISIAN_ID, nilai: a.user, kunci: !baru }, { k: 'nama', label: 'Full name', nilai: a.nama },
    { k: 'peran', label: 'Role', nilai: a.peran, opsi: PERAN }, { k: 'aktif', label: 'Status', nilai: a.aktif, opsi: [['ya', 'Active'], ['tidak', 'Inactive']] },
    { k: 'sandi', label: baru ? 'Password (at least 8 characters)' : 'New password (leave empty to keep)', tipe: 'password' }], kirim: v => call('simpanAkun', sesi.token, v, baru) })) { await muatAkun(); toast('Account saved.'); }
}
$('a-tambah').onclick = () => formAkun(null);
// ---------- Sembunyikan / tampilkan grafik, pilihan diingat per halaman ----------
document.querySelectorAll('[data-grafik]').forEach(b => {
  const k = b.dataset.grafik, atur = sembunyi => {
    $('grafik-' + k).hidden = sembunyi;
    b.classList.toggle('tertutup', sembunyi); b.setAttribute('aria-expanded', !sembunyi);
    b.querySelector('span').textContent = sembunyi ? 'Show charts' : 'Hide charts';
  };
  let awal = false;
  try { awal = localStorage.getItem('rt-grafik-' + k) === '1'; } catch (e) { /* abaikan */ }
  atur(awal);
  b.onclick = () => {
    const sembunyi = !$('grafik-' + k).hidden;
    atur(sembunyi);
    try { localStorage.setItem('rt-grafik-' + k, sembunyi ? '1' : ''); } catch (e) { /* abaikan */ }
  };
});
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => lihat(b.dataset.v));
['f-arah','f-donor','f-recip','f-gap','f-tipe','f-bulan'].forEach(i => $(i).onchange = saring);
$('f-cari').oninput = saring; $('reset').onclick = () => buka({});
$('menuToggle').onclick = () => $('nav').classList.toggle('buka');
$('pw').onchange = pesawat; $('lingkup').onchange = () => { hitung(); buka({}); lihat('beranda'); }; $('t-donor').onchange = tindak;
$('tambah').onclick = () => detail(null);
$('segar').onclick = muat;
// ---------- Sidebar: tersembunyi otomatis, bisa dikunci ----------
const kunciMenu = v => {
  document.querySelector('.app').classList.toggle('tetap', v); $('pin').lastChild.textContent = v ? 'Auto-hide' : 'Pin menu';
  try { localStorage.setItem('rt-pin', v ? '1' : ''); } catch (e) { /* abaikan */ }
};
document.querySelectorAll('.menu button, #pin').forEach(b => [...b.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).forEach(n => { const l = document.createElement('span'); l.className = 'lbl'; l.textContent = n.textContent.trim(); b.title = l.textContent; n.replaceWith(l); }));
$('pin').onclick = () => { kunciMenu(!document.querySelector('.app').classList.contains('tetap')); $('pin').blur(); };
try { if (localStorage.getItem('rt-pin')) kunciMenu(true); } catch (e) { /* abaikan */ }
(async () => {
  let t = '', pesan = '';
  try { t = sessionStorage.getItem('rt') || ''; pesan = sessionStorage.getItem('rt-pesan') || ''; sessionStorage.removeItem('rt-pesan'); } catch (e) { /* abaikan */ }
  $('g-galat').textContent = pesan;
  if (t) {
    $('g-ok').disabled = true;
    try { const s = await call('cekSesi', t); if (s) return void await bukaAplikasi(s); bolehSimpan(null); }
    catch (e) { $('g-galat').textContent = e.message; }
    $('g-ok').disabled = false;
  }
  $('g-id').focus();
})();
})();
