/* Xếp lịch làm việc tuần – phần dữ liệu và tính toán, không đụng giao diện (chạy được bằng node để thử).
   Một ô lịch (một bác sĩ, một ngày) = {a: việc buổi sáng, b: việc buổi chiều, t: ghi thêm sau dấu /, ga, gb}.
   ga/gb = 1: buổi đó do người dùng tự chọn, máy giữ nguyên khi tự xếp. Hai buổi cùng một việc thì hiện một ký hiệu (cả ngày). */
var LT = (function () {
  'use strict';

  var NGAY = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];
  var BUOI = ['Sáng', 'Chiều'];
  var LOAI = {TK1: 'TK1', TK2: 'TK2', TK3: 'TK3', PK: 'PK', X: 'X', RT: 'RT'};

  /* ---------- dữ liệu mặc định ---------- */
  function bs(id, stt, ten, ngan, muc, them) {
    var o = {id: id, stt: stt, ten: ten, ngan: ngan, muc: muc, dungMuc: false, coDinh: '',
      pk: [3, 4], x: 1, rt: 1, rtThu: -1, tc: true};
    for (var k in them) o[k] = them[k];
    return o;
  }
  function macDinh() {
    return {
      tieuDe: 'LỊCH TUẦN BÁC SĨ KHOA KHÁM BỆNH - CẤP CỨU',
      ma: [
        {ma: 'TK1', mau: '#1c2321', loai: 'TK1'}, {ma: 'TK2', mau: '#1c2321', loai: 'TK2'},
        {ma: 'TK3', mau: '#1c2321', loai: 'TK3'}, {ma: 'X', mau: '#1c2321', loai: 'X'},
        {ma: 'H', mau: '#d32f2f', loai: ''}, {ma: 'RT', mau: '#d32f2f', loai: 'RT'},
        {ma: 'PK', mau: '#1565c0', loai: 'PK'}, {ma: 'PKTT', mau: '#7b1fa2', loai: ''},
        {ma: 'TS', mau: '#d32f2f', loai: ''}
      ],
      khoa: ['HSTC', 'PTGMHS', 'Hô Hấp', 'Tổng Hợp', 'Tiêu Hóa', 'HSSS', 'Tim Mạch', 'Nhiệt Đới', 'Sơ Sinh'],
      // số BS phòng khám (PK) mỗi buổi, số TK3 tối thiểu buổi chiều
      qt: {pkSangT2: 4, pkChieu: 3, pkToiThieu: 2, tk3Chieu: 2},
      // điều kiện thêm do người dùng đặt trong Cài đặt:
      // dk: từng bác sĩ {bs: id ('' = mọi BS có mức khám), kieu: khong|tranh|uutien|luon, ma, ngay: -1|0..4, buoi: 0 sáng|1 chiều|2 cả ngày, tu, den}
      // dkBuoi: số bác sĩ làm một việc trong một buổi {ma, ngay, buoi, it, nhieu}
      dk: [], dkBuoi: [],
      bs: [
        bs('dinh', '1', 'BS ĐỊNH', 'Định', 1, {coDinh: 'H', tc: false}),
        bs('hoan', '2', 'BS HOÀN', 'Hoàn', 1, {dungMuc: true, pk: [0, 0], tc: false}),
        bs('manh', '3', 'BS MẠNH', 'Mạnh', 1, {pk: [1, 2], rtThu: 3}),
        bs('trong', '4', 'BS TRỌNG', 'Trọng', 2),
        bs('thang', '5', 'BS THẮNG', 'Thắng', 2),
        bs('hue', '6', 'BS HUỆ', 'Huệ', 2),
        bs('dat', '7', 'BS ĐẠT*', 'Đạt', 3),
        bs('huy', '8', 'BS HUY*', 'Huy', 3),
        bs('khoa', '9', 'BS KHOA*', 'Khoa', 3),
        bs('ha', '10', 'BS HÀ*', 'Hà', 3),
        bs('linh', '11', 'BS LINH*', 'Linh', 3),
        bs('hung', '12', 'BS HÙNG', 'Hùng', 3, {coDinh: 'PKTT', tc: false}),
        bs('huong', '1', 'BS HƯƠNG', 'Hương', 0, {coDinh: 'TS', tc: false}),
        bs('thanhhai', '', 'BS THANH/BS HẢI', 'Thanh/Hải', 0, {coDinh: 'H', tc: false})
      ]
    };
  }

  /* ---------- ngày tháng ---------- */
  function hai(n) { return (n < 10 ? '0' : '') + n; }
  function ngayISO(dt) { return dt.getFullYear() + '-' + hai(dt.getMonth() + 1) + '-' + hai(dt.getDate()); }
  function tuISO(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function congNgay(dt, n) { var d = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()); d.setDate(d.getDate() + n); return d; }
  function thuHai(dt) { return congNgay(dt, -((dt.getDay() + 6) % 7)); }
  function khoaTuan(dt) { return ngayISO(thuHai(dt)); }
  function lechTuan(khoa, n) { return ngayISO(congNgay(tuISO(khoa), 7 * n)); }
  function ddmm(dt) { return hai(dt.getDate()) + '/' + hai(dt.getMonth() + 1); }
  function ddmmyyyy(dt) { return ddmm(dt) + '/' + dt.getFullYear(); }

  /* ---------- ô lịch ---------- */
  function oRong() { return {a: '', b: '', t: '', ga: 0, gb: 0}; }
  function phanO(o) {
    if (!o) return [];
    var p = !o.a && !o.b ? [] : o.a === o.b ? [o.a] : [o.a || '–', o.b || '–'];
    if (o.t) p.push(o.t);
    return p;
  }
  // "TK1/H/T" → ô; dùng khi nhập dữ liệu mẫu
  function docO(s, ghim) {
    var o = oRong(), p = String(s || '').split('/');
    if (!s) return o;
    o.a = p[0]; o.b = p.length > 1 ? p[1] : p[0]; o.t = p.slice(2).join('/');
    o.ga = o.gb = ghim ? 1 : 0;
    return o;
  }
  function oCua(tuan, id, d) {
    var r = tuan.o[id];
    if (!r) { r = tuan.o[id] = []; }
    if (!r[d]) r[d] = oRong();
    return r[d];
  }
  function maTheoLoai(cd, loai) {
    for (var i = 0; i < cd.ma.length; i++) if (cd.ma[i].loai === loai) return cd.ma[i].ma;
    return loai;
  }
  function loaiCua(cd, ma) {
    if (!ma || ma === '–') return '';
    for (var i = 0; i < cd.ma.length; i++) if (cd.ma[i].ma === ma) return cd.ma[i].loai || 'K';
    return LOAI[ma] || 'K';
  }
  function bsTheoId(cd, id) {
    for (var i = 0; i < cd.bs.length; i++) if (cd.bs[i].id === id) return cd.bs[i];
    return null;
  }
  /* ---------- bác sĩ theo thời gian: vào khoa (tu), rời khoa (den), việc cố định có thời hạn (coDinhTu, coDinhDen) ----------
     Ngày dạng yyyy-mm-dd; để trống = không giới hạn. Tuần cũ vẫn hiện đúng người của tuần đó. */
  function ngayCuaTuan(khoa, d) { return ngayISO(congNgay(tuISO(khoa), d)); }
  function trongKhoang(iso, tu, den) { return (!tu || iso >= tu) && (!den || iso <= den); }
  function bsTrongTuan(cd, khoa) {
    var cuoi = ngayCuaTuan(khoa, 6);
    return cd.bs.filter(function (b) { return (!b.tu || b.tu <= cuoi) && (!b.den || b.den >= khoa); });
  }
  function coMat(b, iso) { return trongKhoang(iso, b.tu, b.den); }
  function coDinhNgay(b, iso) { return b.coDinh && trongKhoang(iso, b.coDinhTu, b.coDinhDen) ? b.coDinh : ''; }
  // "chiều thứ 6", "thứ 4", "các buổi sáng", "cả tuần"
  function moTaDk(ngay, buoi) {
    var n = ngay >= 0 ? NGAY[ngay].toLowerCase() : '', b = buoi === 0 || buoi === 1 ? BUOI[buoi].toLowerCase() : '';
    return n ? (b ? b + ' ' : '') + n : b ? 'các buổi ' + b : 'cả tuần';
  }

  /* ---------- tuần ---------- */
  function mang(n, v) { var a = []; for (var i = 0; i < n; i++) a.push(typeof v === 'function' ? v() : v); return a; }
  function tuanTrong() {
    return {o: {}, le: mang(7, 0), traiS: mang(7, function () { return []; }), traiC: mang(7, function () { return []; }),
      tcS: mang(7, ''), tcC: mang(7, ''), tcG: {}, trua: mang(7, ''), ghiChu: '', bo: {}};
  }
  // tuần chưa có: điền bác sĩ cố định, chép BS trại tăng cường của tuần trước (theo từng thứ)
  function tuanMoi(du, khoa) {
    var t = tuanTrong(), cd = du.cd;
    bsTrongTuan(cd, khoa).forEach(function (b) {
      for (var d = 0; d < 5; d++) {
        var iso = ngayCuaTuan(khoa, d), m = coMat(b, iso) && coDinhNgay(b, iso);
        if (m) { var o = oCua(t, b.id, d); o.a = o.b = m; }
      }
    });
    ['traiS', 'traiC'].forEach(function (h) {
      for (var d = 0; d < 7; d++) {
        for (var w = 1; w <= 6; w++) {
          var cu = du.tuan[lechTuan(khoa, -w)];
          if (cu && cu[h][d] && cu[h][d].length) { t[h][d] = cu[h][d].slice(); break; }
        }
      }
    });
    return t;
  }
  function layTuan(du, khoa) { return du.tuan[khoa] || tuanMoi(du, khoa); }

  // tuần 23–29/11/2026 theo ảnh bác sĩ gửi: làm lịch sử cho luân phiên và chép BS trại tăng cường
  function tuanMau(cd) {
    var t = tuanTrong(), L = {
      dinh: ['TK1/H/T', '', 'TK1/H', 'H', 'H', '', 'TĐ'],
      hoan: ['RT', '', 'TK2', 'TK1', 'TK1/X'],
      manh: ['PK/TK1', '', 'TK2', 'RT', 'X/TK1'],
      trong: ['TK2/PK', '', 'PK/TK3', 'X/TK2', 'RT'],
      thang: ['TS', '', 'TS', 'X/PK', 'RT'],
      hue: ['PK/TK2', '', 'TK3/PK', 'TK2/X', 'RT'],
      dat: ['PK/TK3', '', 'RT', 'X/PK', 'TK3/PK'],
      huy: ['TK3/PK', '', 'PK/X', 'RT', 'PK/TK3'],
      khoa: ['RT', '', 'TK3/PK', 'PK/TK3', 'X/PK'],
      ha: ['PK/TK3', '', 'RT', 'TK3/PK', 'TK3/PK'],
      linh: ['RT', '', 'TK3/PK', 'PK/TK3', 'PK/TK3'],
      hung: ['PKTT', '', 'PKTT', 'PKTT', 'PKTT'],
      huong: ['TS', '', 'TS', 'TS', 'TS'],
      thanhhai: ['H', '', 'H', 'H', 'H']
    };
    cd.bs.forEach(function (b) {
      (L[b.id] || []).forEach(function (s, d) { if (s) t.o[b.id] = t.o[b.id] || [], t.o[b.id][d] = docO(s, false); });
    });
    t.le[1] = 1;
    t.traiS = [['HSTC', 'PTGMHS'], [], ['Hô Hấp', 'Tổng Hợp'], ['Tiêu Hóa', 'HSTC'], ['Nhiệt Đới', 'PTGMHS', 'HSSS'], [], []];
    t.traiC = [['Sơ Sinh', 'Hô Hấp'], [], ['Tổng Hợp'], ['Tổng Hợp'], ['HSTC', 'Tiêu Hóa'], [], []];
    t.tcS = ['huy', '', 'linh', 'hue', 'dat', '', ''];
    t.tcC = ['ha', '', 'trong', 'khoa', 'linh', '', ''];
    t.trua = ['trong', '', 'linh', 'dat', 'khoa', '', ''];
    t.ghiChu = 'Nghỉ lễ ngày Văn hóa Việt Nam 24/11\nTrưa thứ 6 Bình bệnh án Ngộ độc methadone (BS Đạt)\nSáng T4 họp Khoa cuối năm';
    return t;
  }
  function duLieuDau() {
    var cd = macDinh();
    return {cd: cd, tuan: {'2026-11-23': tuanMau(cd)}};
  }

  /* ---------- lịch sử các tuần trước (cho luân phiên) ---------- */
  function lichSu(du, khoa) {
    var ls = {rtT2: {}, pkT2: {}, tcLan: {}, tcDem: {}};
    for (var w = 1; w <= 8; w++) {
      var t = du.tuan[lechTuan(khoa, -w)];
      if (!t) continue;
      if (!t.le[0]) du.cd.bs.forEach(function (b) {
        var o = t.o[b.id] && t.o[b.id][0];
        if (!o) return;
        if (w === 1 && (loaiCua(du.cd, o.a) === 'RT' || loaiCua(du.cd, o.b) === 'RT')) ls.rtT2[b.id] = 1;
        if (w <= 3 && loaiCua(du.cd, o.a) === 'PK' && !ls.pkT2[b.id]) ls.pkT2[b.id] = w;
      });
      for (var d = 0; d < 7; d++) {
        [t.tcS[d], t.tcC[d]].forEach(function (id, s) {
          if (!id) return;
          ls.tcDem[id] = (ls.tcDem[id] || 0) + 1;
          var lan = -w * 14 + d * 2 + s;
          if (ls.tcLan[id] == null || ls.tcLan[id] < lan) ls.tcLan[id] = lan;
        });
      }
    }
    return ls;
  }

  /* ---------- bài toán ---------- */
  // tuần có ngày lễ: số buổi phòng khám giảm theo số ngày làm (3–4 buổi → 2–3 khi nghỉ 1 ngày)
  function pkTheoNgay(pk, soNgay) {
    if (soNgay >= 5) return pk;
    var lo = Math.round(pk[0] * soNgay / 5);
    return [lo, Math.max(lo, Math.round(pk[1] * soNgay / 5))];
  }
  function soNgayLam(tuan) { var n = 0; for (var d = 0; d < 5; d++) if (!tuan.le[d]) n++; return n; }

  // dangCo = true: lấy đúng các ô đang có (để kiểm tra); false: bỏ trống các buổi máy được xếp (để xếp mới)
  // điều kiện riêng từng bác sĩ áp vào tuần: luon['p:k'] = mã phải xếp; ds = [{p, ks (các buổi), loai, ma, kieu, ngay, buoi}]
  function dieuKien(cd, khoa, ngay, ds) {
    var kq = {luon: {}, ds: []};
    (cd.dk || []).forEach(function (x) {
      if (!x.ma || !x.kieu) return;
      ds.forEach(function (b, p) {
        if (x.bs ? x.bs !== b.id : !(+b.muc > 0)) return;
        var ks = [];
        ngay.forEach(function (d, i) {
          var iso = ngayCuaTuan(khoa, d);
          if ((x.ngay >= 0 && +x.ngay !== d) || !trongKhoang(iso, x.tu, x.den) || !coMat(b, iso) || coDinhNgay(b, iso)) return;
          [0, 1].forEach(function (s) { if (!(x.buoi === 0 || x.buoi === 1) || +x.buoi === s) ks.push(2 * i + s); });
        });
        if (!ks.length) return;
        if (x.kieu === 'luon' && x.bs) ks.forEach(function (k) { kq.luon[p + ':' + k] = x.ma; });
        kq.ds.push({p: p, ks: ks, loai: loaiCua(cd, x.ma), ma: x.ma, kieu: x.kieu, ngay: x.ngay, buoi: x.buoi});
      });
    });
    return kq;
  }

  // dangCo = true: lấy đúng các ô đang có (để kiểm tra); false: bỏ trống các buổi máy được xếp (để xếp mới)
  function taoBaiToan(du, khoa, tuan, dangCo) {
    var cd = du.cd, ngay = [], dsBs = [], g = [], co = [], lab = [], ds = bsTrongTuan(cd, khoa);
    for (var d = 0; d < 5; d++) if (!tuan.le[d]) ngay.push(d);
    var dk = dieuKien(cd, khoa, ngay, ds);
    ds.forEach(function (b, p) {
      var bo = tuan.bo[b.id] || {}, muc = +b.muc || 0, hg = [], hc = [], hl = [], nTu = 0;
      ngay.forEach(function (d) {
        var iso = ngayCuaTuan(khoa, d), o = (tuan.o[b.id] && tuan.o[b.id][d]) || oRong();
        var vang = !coMat(b, iso), cdn = vang ? '' : coDinhNgay(b, iso), tuDongNgay = !vang && !cdn && muc > 0;
        if (tuDongNgay) nTu++;
        [0, 1].forEach(function (s) {
          var ma = s ? o.b : o.a, ghim = s ? o.gb : o.ga, luon = tuDongNgay && dk.luon[p + ':' + hg.length];
          if (dangCo || ghim) { hg.push(loaiCua(cd, ma)); hl.push(ma); hc.push(tuDongNgay ? !!ghim : true); }
          else if (vang) { hg.push(''); hl.push(''); hc.push(true); }                                    // chưa vào / đã rời khoa
          else if (!tuDongNgay) { hg.push(loaiCua(cd, cdn || ma)); hl.push(cdn || ma); hc.push(true); }   // việc cố định
          else if (luon) { hg.push(loaiCua(cd, luon)); hl.push(luon); hc.push(true); }                 // điều kiện "luôn xếp"
          else { hg.push(''); hl.push(''); hc.push(false); }
        });
      });
      // BS chỉ có vài ngày được xếp (vào khoa giữa tuần, hết đi học giữa tuần, tuần có lễ): giảm số buổi theo số ngày
      var x = {id: b.id, ten: b.ten, muc: muc, dungMuc: !!b.dungMuc, tuDong: nTu > 0,
        pk: bo.pk || pkTheoNgay(b.pk, nTu), x: bo.x != null ? bo.x : (nTu ? b.x : 0),
        rt: bo.rt != null ? bo.rt : (nTu >= 3 ? b.rt : 0), rtThu: b.rtThu};
      dsBs.push(x); g.push(hg); co.push(hc); lab.push(hl);
    });
    var dkBuoi = (cd.dkBuoi || []).filter(function (r) { return r.ma && (r.it != null || r.nhieu != null); })
      .map(function (r) { return {loai: loaiCua(cd, r.ma), ma: r.ma, ngay: r.ngay, buoi: r.buoi, it: r.it, nhieu: r.nhieu}; });
    return {ngay: ngay, bs: dsBs, g: g, co: co, lab: lab, qt: cd.qt, ls: lichSu(du, khoa), dk: dk, dkBuoi: dkBuoi, khoa: khoa};
  }

  /* ---------- chấm điểm: càng thấp càng tốt; truyền mảng loi để lấy lời giải thích ---------- */
  var W = {phu: 1000, muc: 3000, pk2: 3000, x: 400, rt: 300, rtThu: 400, pkMin: 500, pkT2: 150, pkC: 150, pkCDu: 40,
    pkBs: 120, mau: 50, tk3C: 100, duoi: 4, rtNgay: 30, rtT2: 150, pkT2ls: [0, 150, 40, 10],
    dkKhong: 800, dkTranh: 60, dkUuTien: 60, dkBuoi: 300};

  function danhGia(bt, g, loi) {
    var qt = bt.qt, nN = bt.ngay.length, K = nN * 2, P = bt.bs.length, c = 0, k, p, i;
    function ghi(m, chu, them) { var o = {m: m, chu: chu}; for (var x in them) o[x] = them[x]; loi.push(o); }
    for (k = 0; k < K; k++) {
      var n1 = 0, n2 = 0, n3 = 0, npk = 0;
      for (p = 0; p < P; p++) {
        var v = g[p][k];
        if (v === 'TK1') n1++; else if (v === 'TK2') n2++; else if (v === 'TK3') n3++; else if (v === 'PK') npk++;
      }
      var s = k & 1, d = bt.ngay[k >> 1], noi = BUOI[s] + ' ' + NGAY[d].toLowerCase();
      if (n1 < 1) { c += W.phu; if (loi) ghi('loi', noi + ': chưa có TK1', {d: d, s: s}); }
      if (n2 < 1) { c += W.phu; if (loi) ghi('loi', noi + ': chưa có TK2', {d: d, s: s}); }
      if (n3 < 1) { c += W.phu; if (loi) ghi('loi', noi + ': chưa có TK3', {d: d, s: s}); }
      if (npk < qt.pkToiThieu) { c += W.pkMin * (qt.pkToiThieu - npk); if (loi) ghi('loi', noi + ': ' + npk + ' BS phòng khám (cần ít nhất ' + qt.pkToiThieu + ')', {d: d, s: s}); }
      if (s === 1) {
        var thieu3 = qt.tk3Chieu - Math.max(n3, 1);
        if (thieu3 > 0) { c += W.tk3C * thieu3; if (loi && n3 > 0) ghi('luu', noi + ': ' + n3 + ' TK3 (thường ít nhất ' + qt.tk3Chieu + ')', {d: d, s: s}); }
        if (npk < qt.pkChieu) { c += W.pkC * (qt.pkChieu - npk); if (loi && npk >= qt.pkToiThieu) ghi('luu', noi + ': ' + npk + ' BS phòng khám (buổi chiều cần ' + qt.pkChieu + ')', {d: d, s: s}); }
        else if (npk > qt.pkChieu) { c += W.pkCDu * (npk - qt.pkChieu); if (loi) ghi('luu', noi + ': ' + npk + ' BS phòng khám (buổi chiều cần ' + qt.pkChieu + ')', {d: d, s: s}); }
      } else if (d === 0 && npk !== qt.pkSangT2) {
        c += W.pkT2 * Math.abs(npk - qt.pkSangT2);
        if (loi && npk >= qt.pkToiThieu) ghi('luu', 'Sáng thứ 2: ' + npk + ' BS phòng khám (cần ' + qt.pkSangT2 + ')', {d: 0, s: 0});
      }
    }
    var rtNgay = mang(nN, 0), tongRT = 0;
    for (p = 0; p < P; p++) {
      var b = bt.bs[p], h = g[p];
      for (k = 0; k < K; k++) {
        var tk = h[k].charAt(0) === 'T' && h[k].charAt(1) === 'K' ? +h[k].charAt(2) : 0;
        if (!tk || !b.muc) continue;
        if (tk < b.muc || (b.dungMuc && tk !== b.muc)) {
          c += W.muc;
          if (loi) ghi('loi', b.ten + ' (TK' + b.muc + ') không xếp ' + h[k] + ' – ' + BUOI[k & 1].toLowerCase() + ' ' + NGAY[bt.ngay[k >> 1]].toLowerCase(), {bs: b.id, d: bt.ngay[k >> 1]});
        } else if (tk > b.muc) c += W.duoi * (tk - b.muc);
      }
      var nRT = 0;
      for (i = 0; i < nN; i++) if (h[2 * i] === 'RT' || h[2 * i + 1] === 'RT') { rtNgay[i]++; tongRT++; nRT++; }
      if (!b.tuDong) continue;
      var nx = 0, npkB = 0, sa = 0, ch = 0;
      for (i = 0; i < nN; i++) {
        var a = h[2 * i], bb = h[2 * i + 1], dd = bt.ngay[i];
        if (a === 'X') nx++;
        if (bb === 'X') nx++;
        if (a === 'PK') { npkB++; sa++; }
        if (bb === 'PK') { npkB++; ch++; }
        if (a === 'PK' && bb === 'PK') { c += W.pk2; if (loi) ghi('loi', b.ten + ': phòng khám cả ngày ' + NGAY[dd].toLowerCase() + ' (chỉ một buổi)', {bs: b.id, d: dd}); }
        if (dd === 0 && (a === 'RT' || bb === 'RT') && bt.ls.rtT2[b.id]) { c += W.rtT2; if (loi) ghi('luu', b.ten + ': ra trực thứ 2 hai tuần liền', {bs: b.id, d: 0}); }
        if (dd === 0 && a === 'PK' && bt.ls.pkT2[b.id]) {
          c += W.pkT2ls[bt.ls.pkT2[b.id]];
          if (loi && bt.ls.pkT2[b.id] === 1) ghi('luu', b.ten + ': phòng khám sáng thứ 2 hai tuần liền (nên luân phiên)', {bs: b.id, d: 0});
        }
      }
      if (nx !== b.x) { c += W.x * Math.abs(nx - b.x); if (loi) ghi('loi', b.ten + ': ' + nx + ' buổi X (cần ' + b.x + ')', {bs: b.id}); }
      if (nRT !== b.rt) { c += W.rt * Math.abs(nRT - b.rt); if (loi) ghi('luu', b.ten + ': ' + nRT + ' ngày ra trực (thường ' + b.rt + ')', {bs: b.id}); }
      if (b.rtThu >= 0 && b.rt > 0) {
        var iT = bt.ngay.indexOf(b.rtThu);
        if (iT >= 0 && h[2 * iT] !== 'RT' && h[2 * iT + 1] !== 'RT') { c += W.rtThu; if (loi) ghi('loi', b.ten + ': chưa ra trực ' + NGAY[b.rtThu].toLowerCase(), {bs: b.id, d: b.rtThu}); }
      }
      var lo = b.pk[0], hi = b.pk[1];
      if (npkB < lo || npkB > hi) {
        c += W.pkBs * (npkB < lo ? lo - npkB : npkB - hi);
        if (loi) ghi('luu', b.ten + ': ' + npkB + ' buổi phòng khám (' + (hi === 0 ? 'không xếp phòng khám' : 'cần ' + (lo === hi ? lo : lo + '–' + hi)) + ')', {bs: b.id});
      }
      if ((npkB === 3 && !(sa === 2 && ch === 1)) || (npkB === 4 && !((sa === 2 && ch === 2) || (sa === 1 && ch === 3)))) {
        c += W.mau;
        if (loi) ghi('luu', b.ten + ': ' + npkB + ' buổi phòng khám nên là ' + (npkB === 3 ? '2 sáng + 1 chiều' : '2 sáng + 2 chiều hoặc 1 sáng + 3 chiều') + ' (đang ' + sa + ' sáng + ' + ch + ' chiều)', {bs: b.id});
      }
    }
    // điều kiện số bác sĩ mỗi buổi (Cài đặt → Điều kiện thêm)
    (bt.dkBuoi || []).forEach(function (r) {
      for (var k2 = 0; k2 < K; k2++) {
        var s2 = k2 & 1, d2 = bt.ngay[k2 >> 1];
        if ((r.ngay >= 0 && +r.ngay !== d2) || ((r.buoi === 0 || r.buoi === 1) && +r.buoi !== s2)) continue;
        var n = 0;
        for (var p2 = 0; p2 < P; p2++) if (r.loai === 'K' ? bt.lab[p2][k2] === r.ma : g[p2][k2] === r.loai) n++;
        var noi2 = BUOI[s2] + ' ' + NGAY[d2].toLowerCase();
        if (r.it != null && n < r.it) { c += W.dkBuoi * (r.it - n); if (loi) ghi('loi', noi2 + ': ' + n + ' ' + r.ma + ' (điều kiện thêm: ít nhất ' + r.it + ')', {d: d2, s: s2}); }
        if (r.nhieu != null && n > r.nhieu) { c += W.dkBuoi * (n - r.nhieu); if (loi) ghi('loi', noi2 + ': ' + n + ' ' + r.ma + ' (điều kiện thêm: nhiều nhất ' + r.nhieu + ')', {d: d2, s: s2}); }
      }
    });
    // điều kiện riêng từng bác sĩ
    (bt.dk ? bt.dk.ds : []).forEach(function (r) {
      var b = bt.bs[r.p], n = 0, mt = moTaDk(r.ngay, r.buoi);
      r.ks.forEach(function (k2) { if (r.loai === 'K' ? bt.lab[r.p][k2] === r.ma : g[r.p][k2] === r.loai) n++; });
      if ((r.kieu === 'khong' || r.kieu === 'tranh') && n) {
        c += (r.kieu === 'khong' ? W.dkKhong : W.dkTranh) * n;
        if (loi) ghi(r.kieu === 'khong' ? 'loi' : 'luu', b.ten + ': ' + r.ma + ' ' + mt + ' (điều kiện thêm: ' + (r.kieu === 'khong' ? 'không xếp' : 'hạn chế') + ')', {bs: b.id});
      } else if (r.kieu === 'uutien' && !n) {
        c += W.dkUuTien;
        if (loi) ghi('luu', b.ten + ': chưa có ' + r.ma + ' ' + mt + ' (điều kiện thêm: ưu tiên)', {bs: b.id});
      } else if (r.kieu === 'luon' && n < r.ks.length) {
        c += W.dkKhong * (r.ks.length - n);
        if (loi) ghi('loi', b.ten + ': chưa xếp ' + r.ma + ' ' + mt + ' (điều kiện thêm: luôn xếp)', {bs: b.id});
      }
    });
    if (nN) {
      var tb = tongRT / nN;
      for (i = 0; i < nN; i++) {
        c += W.rtNgay * (rtNgay[i] - tb) * (rtNgay[i] - tb);
        if (loi && rtNgay[i] - tb >= 1.5) ghi('luu', NGAY[bt.ngay[i]] + ': ' + rtNgay[i] + ' BS ra trực cùng ngày', {d: bt.ngay[i]});
      }
    }
    return c;
  }

  /* ---------- xếp lịch: tìm kiếm ngẫu nhiên có làm nguội (simulated annealing) ---------- */
  function ngauNhien(n) { return Math.floor(Math.random() * n); }
  function tron(a) { for (var i = a.length - 1; i > 0; i--) { var j = ngauNhien(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function chuanBi(bt) {
    var ctx = {tuDong: [], cho: [], tu: [], ngayTu: [], K: bt.ngay.length * 2};
    bt.bs.forEach(function (b, p) {
      var cho = [];
      if (b.tuDong) {
        ctx.tuDong.push(p);
        cho.push('TK' + b.muc);
        if (!b.dungMuc && b.muc < 3) cho.push('TK' + (b.muc + 1));
        if (b.pk[1] > 0) cho.push('PK');
        if (b.x > 0) cho.push('X');
      }
      var tu = [], nt = [];
      for (var k = 0; k < ctx.K; k++) if (!bt.co[p][k]) tu.push(k);
      for (var i = 0; i < bt.ngay.length; i++) if (!bt.co[p][2 * i] && !bt.co[p][2 * i + 1]) nt.push(i);
      ctx.cho.push(cho); ctx.tu.push(tu); ctx.ngayTu.push(nt);
    });
    return ctx;
  }

  function khoiTao(bt, ctx) {
    var g = bt.g.map(function (r) { return r.slice(); });
    ctx.tuDong.forEach(function (p) {
      var b = bt.bs[p], h = g[p], nN = bt.ngay.length, i, k;
      var coRT = 0, coX = 0, coPK = 0;
      for (i = 0; i < nN; i++) if (h[2 * i] === 'RT' || h[2 * i + 1] === 'RT') coRT++;
      for (k = 0; k < ctx.K; k++) { if (h[k] === 'X') coX++; if (h[k] === 'PK') coPK++; }
      var can = b.rt - coRT, nt = tron(ctx.ngayTu[p].slice()), chon = [];
      var iT = b.rtThu >= 0 ? bt.ngay.indexOf(b.rtThu) : -1;
      if (can > 0 && iT >= 0 && nt.indexOf(iT) >= 0) { chon.push(iT); can--; }
      [true, false].forEach(function (ne) {
        nt.forEach(function (i) {
          if (can > 0 && chon.indexOf(i) < 0 && !(ne && bt.ngay[i] === 0 && bt.ls.rtT2[b.id])) { chon.push(i); can--; }
        });
      });
      chon.forEach(function (i) { h[2 * i] = h[2 * i + 1] = 'RT'; });
      var tu = tron(ctx.tu[p].filter(function (k) { return h[k] === ''; }));
      var nX = Math.max(0, b.x - coX), nPK = Math.max(0, b.pk[0] + ngauNhien(b.pk[1] - b.pk[0] + 1) - coPK);
      tu.forEach(function (k) {
        if (nX > 0) { h[k] = 'X'; nX--; return; }
        var ban = h[k ^ 1] === 'PK';
        if (nPK > 0 && !ban) { h[k] = 'PK'; nPK--; return; }
        h[k] = 'TK' + b.muc;
      });
    });
    return g;
  }

  // một bước đổi ngẫu nhiên; trả về danh sách [p, k, giá trị cũ] để hoàn tác, hoặc null
  function buoc(bt, g, ctx) {
    var r = Math.random(), td = ctx.tuDong, p = td[ngauNhien(td.length)], tu = ctx.tu[p], h = g[p];
    if (!tu.length) return null;
    var k, k2, v, cu;
    if (r < 0.15) {
      // hai BS đổi chéo hai buổi cùng loại (sáng–sáng hoặc chiều–chiều): giữ nguyên số đếm của mỗi người và mỗi buổi
      var q = td[ngauNhien(td.length)];
      k = ngauNhien(ctx.K); k2 = (ngauNhien(ctx.K >> 1) << 1) | (k & 1);
      if (q === p || k === k2 || bt.co[p][k] || bt.co[q][k] || bt.co[p][k2] || bt.co[q][k2]) return null;
      var hq = g[q], o4 = [[p, k, h[k]], [q, k, hq[k]], [p, k2, h[k2]], [q, k2, hq[k2]]];
      for (var z = 0; z < 4; z++) if (o4[z][2] === 'RT') return null;
      if (h[k] === hq[k] && h[k2] === hq[k2]) return null;
      if (ctx.cho[q].indexOf(h[k]) < 0 || ctx.cho[q].indexOf(h[k2]) < 0 || ctx.cho[p].indexOf(hq[k]) < 0 || ctx.cho[p].indexOf(hq[k2]) < 0) return null;
      h[k] = o4[1][2]; hq[k] = o4[0][2]; h[k2] = o4[3][2]; hq[k2] = o4[2][2];
      return o4;
    }
    if (r < 0.38) {
      k = tu[ngauNhien(tu.length)];
      if (h[k] === 'RT') return null;
      v = ctx.cho[p][ngauNhien(ctx.cho[p].length)];
      if (v === h[k]) return null;
      cu = h[k]; h[k] = v;
      return [[p, k, cu]];
    }
    if (r < 0.58) {
      k = tu[ngauNhien(tu.length)]; k2 = tu[ngauNhien(tu.length)];
      if (h[k] === h[k2] || h[k] === 'RT' || h[k2] === 'RT') return null;
      cu = h[k]; h[k] = h[k2]; h[k2] = cu;
      return [[p, k, h[k2]], [p, k2, h[k]]];
    }
    if (r < 0.85) {
      var p2 = td[ngauNhien(td.length)];
      k = ngauNhien(ctx.K);
      if (p2 === p || bt.co[p][k] || bt.co[p2][k]) return null;
      var a = h[k], b2 = g[p2][k];
      if (a === b2 || a === 'RT' || b2 === 'RT' || ctx.cho[p2].indexOf(a) < 0 || ctx.cho[p].indexOf(b2) < 0) return null;
      h[k] = b2; g[p2][k] = a;
      return [[p, k, a], [p2, k, b2]];
    }
    // dời ngày ra trực: đổi trọn hai ngày
    var nt = ctx.ngayTu[p], b = bt.bs[p];
    if (nt.length < 2) return null;
    var i = nt[ngauNhien(nt.length)], j = nt[ngauNhien(nt.length)];
    var rti = h[2 * i] === 'RT', rtj = h[2 * j] === 'RT';
    if (i === j || rti === rtj) return null;
    if ((rti && bt.ngay[i] === b.rtThu) || (rtj && bt.ngay[j] === b.rtThu)) return null;
    var o = [[p, 2 * i, h[2 * i]], [p, 2 * i + 1, h[2 * i + 1]], [p, 2 * j, h[2 * j]], [p, 2 * j + 1, h[2 * j + 1]]];
    h[2 * i] = o[2][2]; h[2 * i + 1] = o[3][2]; h[2 * j] = o[0][2]; h[2 * j + 1] = o[1][2];
    return o;
  }

  function giai(bt, tuyChon) {
    tuyChon = tuyChon || {};
    var N = tuyChon.vong || 40000, R = tuyChon.lan || 6, ctx = chuanBi(bt), tot = null, totC = Infinity;
    if (!ctx.tuDong.length) return {g: bt.g, c: danhGia(bt, bt.g)};
    for (var r = 0; r < R; r++) {
      var g = khoiTao(bt, ctx), c = danhGia(bt, g), T0 = 300, T1 = 0.5;
      var gTot = null, cTot = Infinity;
      for (var it = 0; it < N; it++) {
        var doi = buoc(bt, g, ctx);
        if (!doi) continue;
        var c2 = danhGia(bt, g);
        var T = T0 * Math.pow(T1 / T0, it / N);
        if (c2 <= c || Math.random() < Math.exp((c - c2) / T)) {
          c = c2;
          if (c < cTot) { cTot = c; gTot = g.map(function (x) { return x.slice(); }); }
        } else {
          for (var q = doi.length - 1; q >= 0; q--) g[doi[q][0]][doi[q][1]] = doi[q][2];
        }
      }
      if (gTot && cTot < totC) { totC = cTot; tot = gTot; }
      if (totC === 0) break;
    }
    return {g: tot || bt.g, c: totC};
  }

  /* ---------- áp kết quả vào tuần ---------- */
  function sao(x) { return JSON.parse(JSON.stringify(x)); }

  function xepTangCuong(du, khoa, tuan) {
    var cd = du.cd, ls = lichSu(du, khoa), dem = {}, lan = {};
    var tong = {};   // số lần làm tăng cường trong 8 tuần trước + tuần này: ai ít hơn được chọn trước
    cd.bs.forEach(function (b) { dem[b.id] = 0; tong[b.id] = ls.tcDem[b.id] || 0; lan[b.id] = ls.tcLan[b.id] != null ? ls.tcLan[b.id] : -1e6 - Math.random(); });
    for (var d = 0; d < 7; d++) {
      ['S', 'C'].forEach(function (h, s) {
        var o = h === 'S' ? tuan.tcS : tuan.tcC;
        if (tuan.tcG[h + d]) { if (o[d]) { dem[o[d]] = (dem[o[d]] || 0) + 1; tong[o[d]] = (tong[o[d]] || 0) + 1; lan[o[d]] = d * 2 + s; } return; }
        o[d] = '';
        if (d > 4 || tuan.le[d]) return;
        var muc = {}, soMuc = {TK1: 0, TK2: 0, TK3: 0};
        bsTrongTuan(cd, khoa).forEach(function (b) {
          var c = tuan.o[b.id] && tuan.o[b.id][d], l = c ? loaiCua(cd, s ? c.b : c.a) : '';
          if (/^TK/.test(l)) { muc[b.id] = l; soMuc[l]++; }
        });
        var ung = bsTrongTuan(cd, khoa).filter(function (b) { return b.tc && muc[b.id]; });
        // người duy nhất làm TK1 của buổi đó để sau cùng
        function mot(b) { return muc[b.id] === 'TK1' && soMuc.TK1 < 2 ? 1 : 0; }
        ung.sort(function (x, y) { return (mot(x) - mot(y)) || (dem[x.id] - dem[y.id]) || (tong[x.id] - tong[y.id]) || (lan[x.id] - lan[y.id]) || (Math.random() - 0.5); });
        if (ung.length) { var c = ung[0].id; o[d] = c; dem[c]++; tong[c]++; lan[c] = d * 2 + s; }
      });
    }
  }

  // tự xếp cả tuần: giữ các buổi người dùng đã chọn; trả về tuần mới (không sửa tuần cũ) và điểm
  function tuXep(du, khoa, tuyChon) {
    var cd = du.cd, tuan = sao(layTuan(du, khoa)), bt = taoBaiToan(du, khoa, tuan, false), kq = giai(bt, tuyChon);
    bsTrongTuan(cd, khoa).forEach(function (b, p) {
      for (var d = 0; d < 5; d++) {
        var o = oCua(tuan, b.id, d), i = bt.ngay.indexOf(d), iso = ngayCuaTuan(khoa, d);
        [0, 1].forEach(function (s) {
          if (s ? o.gb : o.ga) return;
          var v = '';
          if (i >= 0 && coMat(b, iso)) {
            var k = 2 * i + s;
            v = coDinhNgay(b, iso) || bt.dk.luon[p + ':' + k] || (b.muc > 0 ? maTheoLoai(cd, kq.g[p][k]) : (s ? o.b : o.a));
          }
          if (s) o.b = v; else o.a = v;
        });
      }
    });
    xepTangCuong(du, khoa, tuan);
    return {tuan: tuan, diem: kq.c};
  }

  function kiemTra(du, khoa, tuan) {
    var cd = du.cd, bt = taoBaiToan(du, khoa, tuan, true), loi = [];
    var diem = danhGia(bt, bt.g, loi);
    for (var d = 0; d < 5; d++) {
      if (tuan.le[d]) continue;
      [tuan.tcS[d], tuan.tcC[d]].forEach(function (id, s) {
        var noi = 'BS tăng cường ' + BUOI[s].toLowerCase() + ' ' + NGAY[d].toLowerCase();
        if (!id) { loi.push({m: 'luu', chu: 'Chưa có ' + noi, d: d}); return; }
        var b = bsTheoId(cd, id), o = tuan.o[id] && tuan.o[id][d], ma = o ? (s ? o.b : o.a) : '';
        if (b && !/^TK/.test(loaiCua(cd, ma))) loi.push({m: 'luu', chu: noi + ': ' + b.ten + ' đang xếp ' + (ma || 'trống') + ' (nên là BS đang khám TK)', d: d, bs: id});
      });
    }
    loi.sort(function (x, y) { return (x.m === 'loi' ? 0 : 1) - (y.m === 'loi' ? 0 : 1); });
    return {loi: loi, diem: diem, bt: bt};
  }

  // số đếm từng buổi để hiện dưới bảng: [{d, s, tk1, tk2, tk3, pk}]
  function demBuoi(bt) {
    var kq = [];
    for (var k = 0; k < bt.ngay.length * 2; k++) {
      var o = {d: bt.ngay[k >> 1], s: k & 1, TK1: 0, TK2: 0, TK3: 0, PK: 0, X: 0, RT: 0};
      bt.g.forEach(function (h) { if (o[h[k]] != null) o[h[k]]++; });
      kq.push(o);
    }
    return kq;
  }
  // số buổi PK, X, ngày RT của từng bác sĩ
  function demBs(bt, p) {
    var h = bt.g[p], o = {PK: 0, X: 0, RT: 0, sa: 0, ch: 0};
    for (var i = 0; i < bt.ngay.length; i++) {
      if (h[2 * i] === 'RT' || h[2 * i + 1] === 'RT') o.RT++;
      [0, 1].forEach(function (s) {
        var v = h[2 * i + s];
        if (v === 'PK') { o.PK++; if (s) o.ch++; else o.sa++; }
        if (v === 'X') o.X++;
      });
    }
    return o;
  }

  return {
    NGAY: NGAY, BUOI: BUOI, macDinh: macDinh, duLieuDau: duLieuDau, tuanMau: tuanMau, tuanMoi: tuanMoi, layTuan: layTuan,
    ngayISO: ngayISO, tuISO: tuISO, congNgay: congNgay, thuHai: thuHai, khoaTuan: khoaTuan, lechTuan: lechTuan,
    ddmm: ddmm, ddmmyyyy: ddmmyyyy, oRong: oRong, phanO: phanO, docO: docO, oCua: oCua, loaiCua: loaiCua,
    maTheoLoai: maTheoLoai, bsTheoId: bsTheoId, bsTrongTuan: bsTrongTuan, coDinhNgay: coDinhNgay, coMat: coMat,
    ngayCuaTuan: ngayCuaTuan, moTaDk: moTaDk, pkTheoNgay: pkTheoNgay, soNgayLam: soNgayLam, lichSu: lichSu, taoBaiToan: taoBaiToan, danhGia: danhGia, giai: giai,
    tuXep: tuXep, xepTangCuong: xepTangCuong, kiemTra: kiemTra, demBuoi: demBuoi, demBs: demBs, sao: sao
  };
})();
if (typeof module !== 'undefined') module.exports = LT;
