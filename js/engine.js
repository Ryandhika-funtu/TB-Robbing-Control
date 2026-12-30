/* Mesin Robbing Tracker: parser chat, parser XML UMR, penyusun kasus. Dipakai di browser dan Node. */
const Engine = (() => {
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const HARI = 86400000;
  const s = v => v == null ? '' : String(v).trim();
  // registrasi PK selalu 3 huruf: apa pun yang menempel sesudahnya dipisah (PK-GIHOPS = PK-GIH OPS)
  const pisahReg = v => v.replace(/PK(?:\s*[-=]\s*|(?=G)|\s+(?=G[A-Z]{2}(?:OPS|OPR)))([A-Z]{3})(?=[A-Z0-9])/gi, 'PK-$1 ');
  const reg = v => { const g = pisahReg(s(v)).toUpperCase().match(/PK\s*[-=]?\s*([A-Z]{3})\b/); return g ? 'PK-' + g[1] : ''; };
  // uraian order sering menulis registrasi tanpa "PK-" (mis. "TAKEN FOR GPU"): lengkapi bila kodenya dikenal
  // Perbaikan salah ketik uraian order. Hanya dipakai untuk membaca; teks yang tampil tetap asli.
  // Hanya kata sebelum registrasi (paling jauh 3 kata) yang diperbaiki agar kata lain tidak ikut berubah.
  const miripSatu = (a, b) => {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) ||
      a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  };
  const kataBaku = k => {
    const w = k.toUpperCase().replace(/(.)\1+/g, '$1');
    if (/^(FO|FOE|FOR|FPR|FIR|FR|FOT)$/.test(w)) return 'FOR';
    if (/^(FROM|FRM|FORM|FOM|FRO)$/.test(w)) return 'FROM';
    if (/^(SUP|SUPO|SPOT|SPRT|SUPRT)$/.test(w) || w.length >= 5 && w[0] === 'S' && miripSatu(w.replace(/(ED|S)$/, ''), 'SUPORT')) return 'SUPPORT';
    if (w === 'TRF' || w.length >= 7 && /TRANSFER(ED)?$/.test(w) || w.length >= 6 && miripSatu(w.replace(/(ED|ING|D)$/, ''), 'TRANSFER')) return 'TRANSFER';
    if (w.length >= 4 && w.length <= 6 && /^(T|H)/.test(w) && miripSatu(w, 'TAKEN')) return 'TAKEN';
    if (/^(ROBING|ROBED|ROBNG|ROBIG|ROBIN)$/.test(w)) return 'ROBBING';
    return k;
  };
  const rapiUraian = v => pisahReg(String(v == null ? '' : v))
    .replace(/\b(G[A-Z]{2})(OPS|OPR)\b/gi, '$1 $2')
    .replace(/P\s*[-=.,_]?\s*K[\s\-=.,_]*(G[A-Z]{2})\b/gi, (x, r) => ' PK-' + r.toUpperCase())
    .replace(/\b(taken|takn|tken|for|suport|support|transfer)(?=(?:for|support|suport|suppor|to)\b)/gi, '$1 ')
    .replace(/\b[A-Z]{2,16}\b(?=(?:[\s.:,\-\/]+[A-Z\/]{1,16}){0,2}[\s.:,\-\/]*\b(?:PK-G[A-Z]{2}|GPU)\b)/gi, kataBaku)
    .replace(/[ \t]{2,}/g, ' ');
  const lengkapReg = (v, kenal) => rapiUraian(v).replace(/\b((?:taken|transfer\w*|support\w*|robb\w*|for|to|from)[\s.:,\-]+(?:(?:for|to|by|support\w*|a\/c|ac|aircraft)[\s.:,\-]+)*)(G[A-Z]{2})\b/gi,
    (x, awal, k) => k.toUpperCase() === 'GPU' || kenal && kenal.has('PK-' + k.toUpperCase()) ? awal + 'PK-' + k.toUpperCase() : x);
  const pn = v => { let t = s(v).toUpperCase().split(':')[0].replace(/^[\s.*_~]+/, '').split(/[\s,(\/]/)[0].replace(/[.*_~]+$/, '');
    return t.length >= 4 && /\d/.test(t) ? t : ''; };
  const umrList = v => [...new Set(s(v).match(/(?<!\d)80\d{7}(?!\d)/g) || [])];
  const tgl = v => {
    if (v instanceof Date) return isNaN(v) ? null : v;
    const t = s(v); let g;
    if (!t) return null;
    if ((g = t.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/))) return new Date(+g[1], g[2] - 1, +g[3], +(g[4] || 0), +(g[5] || 0));
    if ((g = t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/))) return new Date(+g[3], g[2] - 1, +g[1]);
    if ((g = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d\d))?/))) return new Date(+g[3], g[1] - 1, +g[2], +(g[4] || 0), +(g[5] || 0));
    const d = new Date(t.replace(/(\d)(st|nd|rd|th)\b/i, '$1')); return isNaN(d) ? null : d;
  };
  const fmt = d => d ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') : '';

  // ---------- Chat WhatsApp ----------
  const WA_COLS = ['Message ID','Timestamp Masuk DB','Request Date','Sender','Item No','Recipient A/C Reg','Recipient Part Name','Recipient P/N','Recipient S/N','Recipient QTY','Reason / Problem','Recipient UMR','Robbing Application No','Donor A/C Reg / ESN','Donor P/N','Donor S/N','Tech Log Donor','Status Row','Approval TOC','Type'];
  const LINE = /^\u200e?\[(\d\d)\/(\d\d)\/(\d\d), (\d{1,2})\.(\d\d)\.(\d\d)(?:\s*([AP]M))?\] (.*?): (.*)$/;
  function messages(text) {
    const out = [];
    for (let l of text.split('\n')) {
      l = l.replace(/\r$/, '').replace(/\u202f/g, ' ');
      const m = l.match(LINE);
      if (m) {
        let h = +m[4]; if (m[7]) h = h % 12 + (m[7] === 'PM' ? 12 : 0);
        out.push({ t: new Date(2000 + +m[3], m[2] - 1, +m[1], h, +m[5], +m[6]), who: m[8].replace(/^~\s*/, ''), txt: m[9] });
      } else if (out.length) out[out.length - 1].txt += '\n' + l;
    }
    return out;
  }
  const LAB = [['reg','a\\s*\\/\\s*c\\s*reg|ac\\s*reg|aircraft\\s*reg'],['esn','esn|apu\\s*s\\/?n'],['pn','p\\s*\\/\\s*n|part\\s*number|pn'],['sn','s\\s*\\/\\s*n|serial\\s*number'],['umr','umr(?:\\s*no\\.?)?'],['tl','tech\\s*log[^:]*'],['name','part\\s*name'],['qty','q\'?ty|quantity'],['why','reason|problem\\s*description'],['app','part\\s*robbing\\s*application\\s*number']]
    .map(([k, p]) => [k, new RegExp('^(?:(?:recipient|donor)\\s*)?(?:' + p + ')\\s*[:=][ \\t]*(.*)', 'i')]);
  function parseForm(txt) {
    const items = []; let side = null, cur = null, pend = [];
    for (const line of txt.split('\n')) {
      const l = line.replace(/^[\s\-•*_>\d.)\u200e]+/, '').replace(/\*/g, '').replace(/\u200e|<This message was edited>/g, '');
      if (/^recipient\b/i.test(l)) { side = 'r'; cur = { r: {}, d: {} }; items.push(cur); pend.push(cur); }
      else if (/^donor\b(?!\s*(a\/c|p\/n))/i.test(l)) side = 'd';
      if (!side) continue;
      for (const [k, re] of LAB) {
        const g = l.match(re);
        if (!g) continue;
        const v = g[1].trim();
        if (side === 'r') {
          if (k === 'pn' && cur.r.pn && pn(v) !== pn(cur.r.pn)) { cur = { r: { reg: cur.r.reg }, d: {} }; items.push(cur); pend.push(cur); }
          if (!(k in cur.r)) cur.r[k] = v;
        } else pend.forEach(it => { if (!(k in it.d)) it.d[k] = v; });
        break;
      }
      if (side === 'd' && /^(thanks|regards|salam)/i.test(l)) { pend = []; side = null; }
    }
    return items;
  }
  function parseChat(text, since) {
    const rows = []; let gagal = 0;
    for (const m of messages(text)) {
      if (since && m.t < since) continue;
      if (!/recipient/i.test(m.txt) || !/donor/i.test(m.txt) || !/a\/c\s*reg/i.test(m.txt)) continue;
      const head = m.txt.slice(0, 700);
      const toc = /silahkan\s+dilanjutkan/i.test(head) || (/TOC/.test(m.who) && /approved|dilanjutkan/i.test(head));
      const jenis = /cross\s*-?\s*change|x-change/i.test(head) ? 'Cross Change' : 'Transfer';
      const g = m.txt.match(/as below\s*:?\s*([^\n]*)/i);
      let rd = g ? tgl(g[1].replace(/[:*]/g, '').replace(/([a-z])(\d)/i, '$1 $2').trim()) : null;
      if (!rd || Math.abs(rd - m.t) > 45 * HARI) rd = m.t;
      let n = 0;
      for (const { r, d } of parseForm(m.txt)) {
        if (!reg(r.reg) || !pn(r.pn)) continue;
        n++;
        rows.push(['WAG-' + m.t.getTime(), m.t.getMonth() + 1 + '/' + m.t.getDate() + '/' + m.t.getFullYear() + ' ' + m.t.toTimeString().slice(0, 8),
          MON[rd.getMonth()] + ' ' + rd.getDate() + ', ' + rd.getFullYear(), m.who, n, r.reg, r.name, r.pn, r.sn, r.qty, r.why, r.umr, r.app,
          d.reg || d.esn, d.pn, d.sn, d.tl, 'Active', toc ? 'Ya' : 'Belum', jenis].map(s));
      }
      if (!n) gagal++;
    }
    return { rows, gagal };
  }
  const obj = (head, rows) => rows.map(r => Object.fromEntries(head.map((h, i) => [s(h), r[i]])));
  /* Cari baris judul yang memuat kolom kunci, lalu ubah menjadi objek */
  function table(values, key) {
    const i = values.findIndex(r => r.some(c => s(c) === key));
    return i < 0 ? [] : obj(values[i], values.slice(i + 1).filter(r => r.some(c => s(c) !== '')));
  }
  /* Gabungkan permintaan, balasan TOC, dan susulan UMR menjadi satu kasus (reg + P/N, jeda < 7 hari) */
  function groupWA(list) {
    const rows = list.map(x => ({ x, t: tgl(x['Timestamp Masuk DB']) || tgl(x['Request Date']), a: reg(x['Recipient A/C Reg']), p: pn(x['Recipient P/N']) }))
      .filter(o => o.t && o.a && o.p).sort((a, b) => a.t - b.t);
    const out = [], last = {};
    for (const o of rows) {
      const k = o.a + '|' + o.p, u = umrList(o.x['Recipient UMR']);
      // dua unit dengan P/N sama bisa berjalan bersamaan: cocokkan juga nomor UMR-nya
      const buka = (last[k] = last[k] || []).filter(c => o.t - c.end < 7 * HARI).reverse();
      let c = u.length ? buka.find(c => u.some(n => c.umr.has(n))) || buka.find(c => !c.umr.size) : buka[0];
      if (!c) {
        c = { a: o.a, p: o.p, start: o.t, end: o.t, umr: new Set(), x: {}, toc: false, batal: false, first: o.x, log: [] };
        out.push(c); last[k].push(c);
      }
      c.end = o.t; u.forEach(n => c.umr.add(n));
      const balasTOC = o.x['Approval TOC'] === 'Ya' || /\bTOC\b/.test(s(o.x['Sender']));
      c.log.push({ t: o.t, sumber: 'WA', teks: (balasTOC ? 'TOC approval' : c.log.length ? 'Follow-up request' : 'Request in group') + (u.length ? ', UMR ' + u.join(', ') : '') });
      for (const [key, v] of Object.entries(o.x)) if (s(v) && !/^(-|will\s*(be)?\s*update.*)$/i.test(s(v))) c.x[key] = v;
      if (o.x['Approval TOC'] === 'Ya' || /\bTOC\b/.test(s(o.x['Sender']))) c.toc = true;
      else if (o.x['Approval TOC'] === 'Belum') c.belum = true;
      if (o.x['Jenis'] === 'Cross Change') c.cross = true;
      if (/cancel|batal/i.test(s(o.x['Status Row']))) c.batal = true;
    }
    return out;
  }

  // ---------- XML hasil skrip ekspor UMR ----------
  const unesc = t => t.replace(/&#10;/g, '\n').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const UMR_COLS = ['id','umrNo','umrDate','aircraftRegistration','aircraftType','partNumber','altPartNumber','description','quantity','robbingFrom','status','umrTag','category',
    'matType','pGr','dueDate','hilNotification','purchaseOrder','awb','inbound','trackingNo','eta','batch','requestedBy','acProblem','msComm','edd','msao'];
  // tanggal dan angka pengisi dari portal dianggap kosong
  const bersih = v => /^(0000-00-00|1000-01-01)/.test(v) || v === '0' || v === '-' ? '' : v;
  function parseUmrXml(xml) {
    const sheet = nama => {
      const w = xml.match(new RegExp('<Worksheet ss:Name="' + nama + '">([\\s\\S]*?)</Worksheet>'));
      if (!w) return [];
      const rows = (w[1].match(/<Row>[\s\S]*?<\/Row>/g) || []).map(r => [...r.matchAll(/<Data ss:Type="\w+">([\s\S]*?)<\/Data>/g)].map(m => unesc(m[1])));
      return rows.length ? obj(rows[0], rows.slice(1)) : [];
    };
    const rinci = new Map(sheet('Detail').map(o => [s(o.idDetUmr), o]));
    return sheet('Daftar').map(o => {
      const d = rinci.get(s(o.id)) || {};
      const x = { ...o, acProblem: d.umr_acProblem, msComm: d.msComm, edd: d.edd, msao: d.umr_msao };
      return UMR_COLS.map((k, i) => i < 9 ? s(x[k]) : bersih(s(x[k])));
    });
  }

  // ---------- Penyusun kasus ----------
  const DEF = { base: 'GAH1,GAH3', pesawatBase: '', mulai: '2026-01-01' };
  function build({ wa = [], rms = [], umr = [], mdr = [], donor: daftar = [], b2b = [], edit = [], kenalReg }, cfg = {}) {
    cfg = { ...DEF, ...cfg };
    const set = v => new Set(s(v).toUpperCase().split(',').map(x => x.trim()).filter(Boolean));
    const BASE = set(cfg.base), PBASE = set(cfg.pesawatBase), mulai = tgl(cfg.mulai);
    // riwayat hangar GAH1/GAH3 per pesawat: [mulai, akhir hari RTS]
    const RIW = new Map();
    (cfg.riwayat || []).forEach(p => { const a = reg(p.reg), m = +tgl(p.mulai), s2 = +tgl(p.revRts || p.planRts);
      if (!a || !m || !s2 || !/HANGAR\s*[13]\b/i.test(p.hangar || '')) return;
      if (!RIW.has(a)) RIW.set(a, []); RIW.get(a).push([m, s2 + 864e5 - 1]); });
    const diRiwayat = (a, d) => !!d && (RIW.get(a) || []).some(w => +d >= w[0] && +d <= w[1]);
    const stasiun = (st, a) => { st = s(st).toUpperCase(); if (!st) return null; return BASE.has(st); };
    const cases = [], idx = new Map();
    // pesawat proyek dianggap di base sebagai penerima hanya sejak proyeknya berjalan
    const awalP = cfg.mulaiProyek || {}, akhirP = cfg.selesaiProyek || {}, diBase = (a, d) => PBASE.has(a) && (!awalP[a] || !!d && d >= awalP[a]) && (!akhirP[a] || !d || d <= akhirP[a]);
    const add = (k, c) => { if (!idx.has(k)) idx.set(k, []); idx.get(k).push(c); };
    const dekat = (keys, d, hari, ok) => keys.flatMap(k => idx.get(k) || []).filter(c => (!d || Math.abs(c.d - d) <= hari * HARI) && ok(c)).sort((a, b) => Math.abs(a.d - d) - Math.abs(b.d - d))[0];
    const hitungKunci = {};
    const kunci = (c, k) => { const n = hitungKunci[k] = (hitungKunci[k] || 0) + 1; c.kunci.push(n > 1 ? k + '#' + n : k); };
    const baru = o => { const c = { donor: '', recip: '', pn: '', part: '', qty: '', sn: '', snR: '', tipe: 'Transfer', toc: '', umr: '', umrSrc: '', umrStatus: '', rms: '', rmsStatus: '', mdr: '', oleh: '', stD: '', stR: '', batal: false, src: [], gap: [], log: [], kunci: [], status: '', posisi: '', tl: '', alasan: '', pic: '', catatan: '', tindak: '', matStatus: '', ordR: '', ...o }; cases.push(c); add(c.recip + '|' + c.pn, c); return c; };

    for (const w of groupWA(wa)) {
      const x = w.x, donorRaw = s(x['Donor A/C Reg / ESN']);
      // isian penerima sering kosong atau sama dengan donor; registrasi aslinya tertulis pada kolom alasan
      const don = reg(donorRaw), lain = [...new Set((s(x['Reason / Problem']).toUpperCase().match(/\bPK\s*[-=]?\s*[A-Z]{3}\b/g) || []).map(reg))].filter(r => r !== don);
      const asli = (!w.a || w.a === don) && lain.length === 1 ? lain[0] : '';
      if (asli) w.log = w.log.concat({ t: w.start, sumber: 'App', teks: 'Recipient ' + asli + ' taken from the reason column (recipient field: ' + (w.a || 'empty') + ')' });
      const nc = baru({ log: w.log, alasan: s(x['Reason / Problem']), tl: s(x['Tech Log Donor']), d: w.start, recip: asli || w.a, pn: w.p, donor: reg(donorRaw) || donorRaw, part: s(x['Recipient Part Name']), qty: s(x['Recipient QTY']), sn: s(x['Donor S/N']), snR: s(x['Recipient S/N']),
        tipe: w.cross ? 'Cross Change' : 'Transfer', toc: w.toc ? 'Ya' : w.belum ? 'Belum' : '', umr: [...w.umr].join(', '), umrSrc: w.umr.size ? 'chat' : '', batal: w.batal, oleh: s((w.first || {})['Sender']), src: ['WA'] });
      kunci(nc, 'W:' + s(w.first['Message ID']) + '|' + w.a + '|' + w.p);
    }
    // berkas yang lebih baru (belakangan) menang atas yang lama
    const unik = (list, k) => [...new Map(list.map(x => [k(x), x])).values()];
    rms = unik(rms, x => s(x['Proposal Number'])); mdr = unik(mdr, x => s(x['Order']) + '|' + reg(x['_proyek'])); umr = unik(umr, x => s(x.id) || JSON.stringify(x));
    const R = rms.map(r => ({ r, d: tgl(r['Created On']) })).filter(o => o.d && s(o.r['Proposal Number'])).sort((a, b) => a.d - b.d);
    const rmsDonor = new Set();
    const rmsUrung = [], rmsAktif = [];
    // order donor SAP: T (AML) atau C (CML) + 2 huruf registrasi + tanggal DDMM + nomor seq + akhiran, mis. TPM200228M1
    const logbook = new Map(), jejak = [];
    const sepakat = (list, a) => {
      const l = list.map(x => s(x).toUpperCase()).filter(Boolean), kelas = new Set(l.map(x => stasiun(x, a)));
      return kelas.size === 1 ? [...new Set(l)].join('/') : '';
    };
    for (const { r, d } of R) {
      const no = s(r['Proposal Number']);
      const a = reg(r['Recipient A/C']), don = reg(r['Donor A/C']), p = pn(r['Recipient P/N']) || pn(r['Donor P/N']), st = s(r['Status']).toUpperCase();
      rmsDonor.add(don);
      if (don && a) jejak.push({ don, a, d, st: s(r['Station Recipient']) });
      const batal = /CANCEL|REJECT/.test(st);
      (batal ? rmsUrung : rmsAktif).push({ no, don, a, d, pns: [pn(r['Recipient P/N']), pn(r['Donor P/N'])].filter(Boolean) });
      if (batal) continue;
      let c = dekat([a + '|' + p, a + '|' + pn(r['Donor P/N'])], d, 30, c => !c.rms && (!c.donor || !don || c.donor === don));
      if (!c) c = baru({ d, recip: a, pn: p, donor: don, part: s(r['Donor P/N Descr.']), sn: s(r['Donor S/N']) });
      kunci(c, 'R:' + no); c.log.push({ t: d, sumber: 'RMS', teks: 'RMS ' + no + (st ? ', status ' + st : '') });
      c.rms = no; c.rmsStatus = st; c.donor = c.donor || don;
      const terisi = v => /^(|-|will\s*(be)?\s*update.*)$/i.test(s(v)) ? '' : s(v);
      c.sn = terisi(c.sn) || terisi(r['Donor S/N']); c.snR = terisi(c.snR) || terisi(r['Recipient S/N']);
      const od = s(r['Donor Order']).toUpperCase(), g = od.match(/^([TC])[A-Z]{2}(\d{4})(\d{2,3})[A-Z]\d+$/);
      if ('Donor Order' in r) { c.ordD = od; c.ordR = s(r['Recipient Order']); } c.posisi = c.posisi || od;
      if (od) c.log[c.log.length - 1].teks += ', donor order ' + od + (c.ordR ? ', recipient order ' + c.ordR : '');
      if (g) { const k = don + '|' + g[1] + '|' + Number(g[3]) + '|' + a; if (!logbook.has(k)) logbook.set(k, []); logbook.get(k).push({ c, tgl: g[2], pns: [pn(r['Donor P/N']), pn(r['Recipient P/N'])].filter(Boolean) }); } c.stD = s(r['Station Donor']); c.stR = s(r['Station Recipient']); c.src.push('RMS');
      if (/CROSS/i.test(s(r['Status Dokumen']))) c.tipe = 'Cross Change';
    }
    const byRms = new Map(cases.filter(c => c.rms).map(c => [c.rms, c]));
    const mdrDonor = new Set();
    // MDR yang menyebut REF AML/CML diproses lebih dulu agar pasangan RMS-nya tidak direbut pencocokan P/N
    const REF = /\b([AC])ML\b[\s.]*(?:SEQ)?[\s.:]*(?:NO\b)?[\s.:]*C?\s*0*(\d{1,3})(?:\s+(\d{4})\d{2}\b)?/i;
    for (const m of [...mdr].sort((x, y) => REF.test(s(y['Description'])) - REF.test(s(x['Description'])))) {
      const order = s(m['Order']); if (!order) continue;
      let donor = reg(m['_proyek']);
      const asliDesc = s(m['Description']), desc = lengkapReg(asliDesc, kenalReg);
      // "... FROM PK-XXX" tanpa "taken/support": pesawat proyek justru penerima
      const dari = !/taken|support/i.test(desc) && desc.match(/\bfrom\s+(PK\s*-?\s*[A-Z]{3})\b/i);
      const balik = dari && reg(dari[1]) !== donor ? reg(dari[1]) : '';
      const sesudah = desc.match(/(?:support|for|to)\b(.*)$/i);
      const a = balik ? donor : reg(m['Recipient A/C']) || (sesudah && reg(sesudah[1])) || (reg(desc) !== donor ? reg(desc) : '');
      // kandidat P/N: kolom P/N, "PN:" pada uraian, lalu tiap baris kebutuhan material
      const pns = [pn(m['Part Number']), ...[...desc.matchAll(/\bP\/?N\s*[:.]?\s*([A-Z0-9][A-Z0-9\-\/.]+)/gi)].map(x => pn(x[1])),
        ...s(m['Material Requirement']).split('\n').map(pn)].filter(Boolean);
      if (balik) donor = balik; else mdrDonor.add(donor);
      let c = byRms.get(s(m['RMS Proposal No.'])), catatRef = '';
      const ref = desc.match(REF);
      if (!c && ref && a) {
        const calon = (logbook.get(donor + '|' + (ref[1].toUpperCase() === 'A' ? 'T' : 'C') + '|' + Number(ref[2]) + '|' + a) || []).filter(x => !ref[3] || x.tgl === ref[3]);
        const cocok = calon.filter(x => x.pns.some(p => pns.includes(p)));
        const label = ref[1].toUpperCase() + 'ML seq ' + Number(ref[2]);
        if (cocok.length === 1) { c = cocok[0].c; catatRef = 'Matched with RMS by ' + label + ' and P/N'; }
        else if (!cocok.length && calon.length === 1 && !calon[0].c.mdr) { c = calon[0].c; c.perluRms = true; catatRef = 'Suspected RMS pair by ' + label + ' only (P/N not matching yet)'; }
      }
      let stSeq = '';
      if (!c && ref && a) {
        const calon = logbook.get(donor + '|' + (ref[1].toUpperCase() === 'A' ? 'T' : 'C') + '|' + Number(ref[2]) + '|' + a) || [];
        stSeq = sepakat(calon.map(x => x.c.stR), a);
      }
      if (!c && a) c = dekat(pns.map(p => a + '|' + p), null, 0, c => !c.mdr && (!c.donor || c.donor === donor));
      if (!c) c = baru({ d: tgl(m['Date']), recip: a, pn: pns[0] || '', donor, part: asliDesc });
      kunci(c, 'M:' + donor + '|' + order); c.log.push({ t: tgl(m['Date']), sumber: (m['_jenis'] || 'MDR') + ' ' + (m['_sumber'] || 'Master Tracking'), teks: 'Order ' + order + ': ' + asliDesc + (m['_mat'] ? '\nMaterial (MRM): ' + m['_mat'] : '') });
      if (m['_mat']) c.matStatus = m['_mat'];
      if (stSeq) c.stSeq = stSeq;
      if (catatRef) c.log.push({ t: null, sumber: 'Matching', teks: catatRef });
      pns.forEach(p => add(c.recip + '|' + p, c));
      c.mdr = c.mdr ? c.mdr + ', ' + order : order; if (!c.src.includes('MDR')) c.src.push('MDR');
    }

    // Register manual tim: daftar donor dan register base ke base
    const cari = (a, p, don, d, tag) => (idx.get(a + '|' + p) || []).filter(c => !c[tag] && (!c.donor || !don || c.donor === don) && (!c.d || !d || Math.abs(c.d - d) <= 45 * HARI))
      .sort((x, y) => (x.d && d ? Math.abs(x.d - d) : 1e15) - (y.d && d ? Math.abs(y.d - d) : 1e15))[0];
    const isiKosong = v => /^(|-|will\s*(be)?\s*update.*)$/i.test(s(v)) ? '' : s(v);
    for (const r of daftar) {
      const a = reg(r['Recipient A/C Reg']), don = reg(r['Donor A/C Reg']), p = pn(r['P/N']), d = tgl(r['Tanggal Request']);
      if (!a && !don) continue;
      let c = a && p ? cari(a, p, don, d, 'dariDonor') : null;
      if (!c) c = baru({ d, recip: a, pn: p, donor: don });
      c.dariDonor = true; kunci(c, 'D:' + don + '|' + a + '|' + p + '|' + fmt(d)); c.src.push('Donor List');
      c.donor = c.donor || don; c.d = c.d || d; c.part = c.part || s(r['Part Name']); c.qty = c.qty || s(r['Qty']);
      c.sn = isiKosong(c.sn) || isiKosong(r['S/N Part Donor']); c.status = s(r['Status']); c.pic = s(r['PIC']);
      c.alasan = c.alasan || s(r['Reason / Problem Description']); c.tl = isiKosong(c.tl) || isiKosong(r['Tech Log Donor']);
      const u = umrList(r['No UMR / PO']).join(', ');
      if (!c.umr && u) { c.umr = u; c.umrSrc = 'daftar donor'; }
      c.log.push({ t: d, sumber: 'Donor List', teks: [c.status, s(r['No UMR / PO']), s(r['Free Text'])].filter(Boolean).join(', ') || 'Recorded' });
    }
    for (const r of b2b) {
      const a = reg(r['Recipient A/C']), don = reg(r['Donor A/C']), p = pn(r['Part Number']), d = tgl(r['Tanggal']);
      if (!a && !don) continue;
      let c = a && p ? cari(a, p, don, d, 'dariB2B') : null;
      if (!c) c = baru({ d, recip: a, pn: p, donor: don });
      c.dariB2B = true; kunci(c, 'B:' + don + '|' + a + '|' + p + '|' + fmt(d)); c.src.push('Register B2B');
      c.donor = c.donor || don; c.d = c.d || d; c.part = c.part || s(r['Part Name']); c.sn = isiKosong(c.sn) || isiKosong(r['Serial Number']);
      c.posisi = s(r['Donor Order']); c.catatan = s(r['Catatan']);
      c.log.push({ t: d, sumber: 'Register B2B', teks: ['Donor order ' + s(r['Donor Order']), s(r['MDR / Job Card Ref.']), s(r['Hangar'])].filter(Boolean).join(', ') });
    }

    // UMR yang menyebut "robbing from" adalah bukti robbing: gabungkan ke kasus yang sama, atau buat kasus baru
    const punyaNo = new Map();
    cases.forEach(c => c.umr.split(', ').filter(Boolean).forEach(n => { if (!punyaNo.has(n)) punyaNo.set(n, []); punyaNo.get(n).push(c); }));
    for (const u of umr) {
      const asalPart = s(u.robbingFrom), don = reg(asalPart) || asalPart, a = reg(u.aircraftRegistration);
      if (!don || !a || /cancel/i.test(u.status)) continue;
      const p = pn(u.partNumber), alt = pn(u.altPartNumber), d = tgl(u.umrDate);
      const sama = c => c.recip === a && (c.pn === p || (alt && c.pn === alt));
      let c = (punyaNo.get(u.umrNo) || []).find(x => sama(x) && !x.dariUmr);
      if (!c) c = [p, alt].filter(Boolean).map(x => cari(a, x, don, d, 'dariUmr')).find(x => x && !x.umr);
      if (!c) c = baru({ d, recip: a, pn: p, donor: don, part: s(u.description), qty: s(u.quantity), alasan: s(u.acProblem) });
      c.dariUmr = true; kunci(c, 'U:' + u.id); c.src.push('UMR');
      if (!c.umr) { c.umr = u.umrNo; c.umrSrc = 'portal'; }
      c.donor = c.donor || don; c.d = c.d || d; c.part = c.part || s(u.description); c.umrStatus = u.status;
      c.log.push({ t: d, sumber: 'UMR', teks: 'UMR ' + u.umrNo + ', robbing from ' + asalPart + ', status ' + u.status });
    }

    // Perubahan manual dari aplikasi menang atas semua sumber
    const BIDANG = ['donor','recip','pn','part','sn','qty','umr','rms','mdr','status','posisi','tl','alasan','pic','catatan','tindak'];
    const pakai = (c, o) => {
      BIDANG.forEach(k => { if (k in o.data) c[k] = o.data[k]; });
      if (o.data.recip) c.recipManual = true;
      if ('umr' in o.data) c.umrSrc = o.data.umr ? 'manual' : '';
      if (o.data.tanggal) c.d = tgl(o.data.tanggal);
      c.arahManual = o.data.arah || ''; c.diubah = [o.oleh, o.waktu].filter(Boolean).join(', ');
      c.log.push({ t: tgl(o.waktu), sumber: 'App', teks: (o.aksi === 'tambah' ? 'Recorded' : 'Changed') + ' by ' + (o.oleh || '-') });
    };
    for (const o of edit) {
      if (o.aksi === 'tambah') { const c = baru({ d: tgl(o.data.tanggal), src: ['Manual'] }); c.kunci = [o.id]; pakai(c, o); }
    }
    const peta = new Map(); cases.forEach(c => c.kunci.forEach(k => peta.set(k, c)));
    for (const o of edit) {
      const c = peta.get(o.id);
      if (!c || o.aksi === 'tambah' && !o.hapus) continue;
      if (o.aksi === 'hapus' || o.hapus) c.terhapus = o; else pakai(c, o);
    }

    // order tanpa baris RMS: lihat stasiun pesawat penerima pada RMS lain selama proyek donor
    const dugaStasiun = c => {
      const awal = awalP[c.donor] ? awalP[c.donor] - 14 * HARI : 0, sejak = jejak.filter(x => x.a === c.recip && (!awal || x.d >= awal));
      let st = sepakat(sejak.filter(x => x.don === c.donor).map(x => x.st), c.recip);
      if (st) return [st, 'pair ' + c.donor + ' to ' + c.recip];
      if (sejak.some(x => x.don === c.donor && x.st)) return null; // pasangan yang sama tercatat di base dan line
      st = sepakat(sejak.map(x => x.st), c.recip);
      return st ? [st, 'aircraft ' + c.recip] : null;
    };
    const byNo = {}, byRP = {};
    for (const u of umr) {
      (byNo[u.umrNo] = byNo[u.umrNo] || []).push(u);
      for (const f of ['partNumber', 'altPartNumber']) { const p = pn(u[f]); if (p) (byRP[reg(u.aircraftRegistration) + '|' + p] = byRP[reg(u.aircraftRegistration) + '|' + p] || []).push(u); }
    }
    for (const c of cases) {
      const match = u => reg(u.aircraftRegistration) === c.recip && (pn(u.partNumber) === c.pn || pn(u.altPartNumber) === c.pn);
      let hit = c.umr ? c.umr.split(', ').flatMap(n => byNo[n] || []).filter(match) : [];
      if (!c.umr && c.d) {
        const near = (byRP[c.recip + '|' + c.pn] || []).filter(u => { const x = (tgl(u.umrDate) - c.d) / HARI; return x >= -45 && x <= 14; });
        const nos = [...new Set(near.map(u => u.umrNo))];
        if (nos.length === 1) { hit = near; c.umr = nos[0]; c.umrSrc = 'portal suggestion'; }
        else if (nos.length > 1) c.umrSrc = 'candidate: ' + nos.join(', ');
        // tidak ada UMR atas nama penerima: cari UMR atas nama donor tanpa "robbing from" (pemenuhan donor)
        if (!c.umr && !c.umrSrc && c.donor && c.donor !== c.recip) {
          const milik = (byRP[c.donor + '|' + c.pn] || []).filter(u => !s(u.robbingFrom) && !/cancel/i.test(u.status) && Math.abs(tgl(u.umrDate) - c.d) <= 21 * HARI);
          const no = [...new Set(milik.map(u => u.umrNo))];
          if (no.length === 1) {
            hit = milik; c.umr = no[0]; c.umrSrc = 'portal suggestion';
            c.log.push({ t: tgl(milik[0].umrDate), sumber: 'UMR', teks: 'UMR ' + no[0] + ' in the donor\'s name, likely donor fulfilment' });
          }
        }
      }
      // status dan PO dari UMR: baris yang cocok, atau seluruh baris nomor UMR itu bila P/N berbeda
      const barisUmr = hit.length ? hit : c.umrSrc === 'portal suggestion' ? [] : c.umr.split(', ').flatMap(n => byNo[n] || []);
      const gabung = f => [...new Set(barisUmr.map(f).map(s).filter(Boolean))].join(', ');
      c.umrStatus = c.umrStatus || gabung(u => u.status);
      c.poUmr = hit.length || barisUmr.length === 1 ? gabung(u => u.purchaseOrder) : '';
      if (hit.length) { c.pnLain = [...new Set(hit.flatMap(u => [pn(u.partNumber), pn(u.altPartNumber)]).filter(Boolean))]; c.umrStatus = hit[0].status; c.part = c.part || hit[0].description; }
      const dp = [...new Set(hit.map(u => reg(u.robbingFrom)).filter(Boolean))];

      // penerima sama dengan donor atau kosong: cari registrasi lain pada teks alasan, robbing from, dan pesan UMR
      if (!c.recipManual && c.donor && (!c.recip || c.recip === c.donor)) {
        const teks = [c.alasan, ...barisUmr.flatMap(u => [u.robbingFrom, u.acProblem, u.msComm])].map(s).join(' ').toUpperCase();
        const lain = [...new Set((teks.match(/\bPK\s*[-=]?\s*[A-Z]{3}\b/g) || []).map(reg))].filter(r => r !== c.donor);
        if (lain.length === 1) {
          c.log.push({ t: c.d, sumber: 'App', teks: 'Recipient ' + lain[0] + ' taken from the text column (recipient field: ' + (c.recip || 'empty') + ')' });
          c.recip = lain[0];
          c.recipDugaan = true;
        }
      }
      // UMR atas nama pesawat donor berarti pelengkapan donor, bukan permintaan penerima
      const umrDonor = barisUmr.length > 0 && barisUmr.every(u => reg(u.aircraftRegistration) === c.donor);

      // Arah robbing (tidak memakai penanda TB/TL): persetujuan TOC > stasiun RMS > daftar pesawat base > UMR > asal data WA
      let dBase = stasiun(c.stD, c.donor); // stasiun RMS dipakai dulu: pesawat proyek bisa saja masih terbang saat diambil
      // pesawat proyek yang sedang grounded tetap donor Base, apa pun stasiun yang tertulis pada RMS
      if (dBase === null && PBASE.has(c.donor)) dBase = true;
      else if (dBase === null && diRiwayat(c.donor, c.d)) dBase = true;
      else if (dBase === false && (diBase(c.donor, c.d) || diRiwayat(c.donor, c.d))) {
        dBase = true; c.stDKeliru = true;
        c.log.push({ t: c.d, sumber: 'App', teks: 'Donor station on the RMS reads ' + c.stD + '. The aircraft is in a base project, so the RMS entry is likely wrong' });
      }
      let rBase = null, dasar = '';
      // UMR hanya penentu bila stasiun tidak diketahui; UMR batal dan UMR atas nama donor tidak dihitung
      if (c.recip && c.recip === c.donor) dasar = 'Recipient is the same as donor, check';
      else if (c.toc === 'Ya' && !(c.stR && stasiun(c.stR, c.recip) && diRiwayat(c.recip, c.d))) { rBase = false; dasar = 'TOC approval' + (c.stR && stasiun(c.stR, c.recip) ? ' (RMS reads ' + c.stR + ')' : ''); }
      else if (diRiwayat(c.recip, c.d)) {
        rBase = true; dasar = 'Hangar project in e-Monitoring';
        if (c.stR && !stasiun(c.stR, c.recip)) { c.stRKeliru = true; c.log.push({ t: c.d, sumber: 'App', teks: 'Recipient station on the RMS reads ' + c.stR + '. The aircraft is in a base project according to e-Monitoring history' }); }
      }
      else if (c.stR) { rBase = stasiun(c.stR, c.recip); dasar = 'RMS station ' + c.stR; }
      else if (c.stSeq) { rBase = stasiun(c.stSeq.split('/')[0], c.recip); dasar = 'RMS station ' + c.stSeq + ' (SEQ number)'; }
      else if (diBase(c.recip, c.d)) { rBase = true; dasar = 'Base aircraft list'; }
      else if (c.umr && !umrDonor && !/cancel/i.test(c.umrStatus)) { rBase = false; dasar = 'Suspected: UMR exists, needs confirmation'; }
      else if (c.mdr && c.recip && dugaStasiun(c)) { const [st, ket] = dugaStasiun(c); rBase = stasiun(st.split('/')[0], c.recip); dasar = 'Suspected: RMS station ' + st + ' (' + ket + ')'; }
      else if (c.src.includes('WA')) { rBase = false; dasar = 'Suspected: origin WAG Part Transfer'; }
      else if (c.src.includes('UMR') && !umrDonor) { rBase = false; dasar = 'Suspected: requested via UMR'; }
      if (c.mdr && dBase === null) dBase = true; // MDR diterbitkan pada pesawat donor di base
      const L = v => v ? 'Base' : 'Line';
      const asal = dBase !== null ? L(dBase) : reg(c.donor) ? 'Non-project aircraft' : c.donor && c.donor !== '-' ? 'Component' : 'Donor not written';
      c.arah = asal + ' → ' + (rBase === null ? 'Unknown' : L(rBase));
      c.dasar = dasar;
      if (c.arahManual) { c.arah = c.arahManual; c.dasar = 'Filled manually'; }

      if (c.recipDugaan || (c.recip && c.recip === c.donor)) c.gap.push('Recipient needs confirmation');
      if (!c.umr) c.gap.push('UMR');
      else if (c.umrSrc === 'portal suggestion') c.gap.push('UMR needs confirmation');
      if (!c.donor) c.gap.push('Donor');
      if (c.stDKeliru) c.gap.push('Wrong RMS donor station');
      if (c.stRKeliru) c.gap.push('Wrong RMS recipient station');
      if (c.perluRms) c.gap.push('RMS needs confirmation');
      // baris WA tanpa RMS aktif: bila proposalnya dibatalkan dan tidak ada pengganti, sebut nomornya
      const sepadan = x => x.don === c.donor && x.a === c.recip && x.pns.includes(c.pn) && !!c.d && Math.abs(x.d - c.d) <= 7 * HARI;
      const urung = !c.rms && c.src.includes('WA') && !rmsAktif.some(sepadan) ? rmsUrung.filter(sepadan) : [];
      if (urung.length) {
        c.rmsBatal = urung.map(x => x.no).join(', ');
        c.gap.push('RMS cancelled (No. ' + c.rmsBatal + ')');
        urung.forEach(x => c.log.push({ t: x.d, sumber: 'RMS', teks: 'RMS ' + x.no + ' cancelled. Confirm with the team whether the part was taken' }));
      } else if (!c.rms && rmsDonor.has(c.donor)) c.gap.push('RMS not found');
      if (c.rms && c.ordD === '') c.gap.push('Donor Order empty');
      if (c.rms && c.ordR === '') c.gap.push('Recipient Order empty');
      if (c.src.length === 1 && c.src[0] === 'WA') c.gap.push('Only from WAG Part Transfer so far');
      if (!c.mdr && mdrDonor.has(c.donor)) c.gap.push('MDR');
      if (c.toc === 'Belum') c.gap.push('Approval TOC');
      if (dp.length && c.donor && !dp.includes(c.donor)) c.gap.push('Donor differs from portal (' + dp.join(', ') + ')');
      c.tanggal = fmt(c.d);
      // nilai tindak lanjut yang tersimpan sebelum aplikasi berbahasa Inggris
      c.tindak = { Selesai: 'Done', Proses: 'In progress' }[c.tindak] || c.tindak;
      c.id = c.kunci[0] || '';
      if (/dlvr/i.test(c.status)) c.gap = c.gap.filter(g => g !== 'UMR needs confirmation');
      c.log.sort((a, b) => (a.t || 8.64e15) - (b.t || 8.64e15));
    }
    return cases.filter(c => c.src[0] === 'Manual' || !c.d || !mulai || c.d >= mulai).sort((a, b) => (b.d || 0) - (a.d || 0));
  }
  return { rapiUraian, lengkapReg, reg, pn, tgl, fmt, table, obj, parseChat, parseUmrXml, groupWA, build, WA_COLS, UMR_COLS, DEF };
})();
if (typeof module !== 'undefined') module.exports = Engine;
