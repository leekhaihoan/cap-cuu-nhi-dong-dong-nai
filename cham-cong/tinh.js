/* Tính giờ chuyên môn từ bảng chấm công (Mẫu C01a-HD, file PDF) – phần tính toán, không đụng giao diện (chạy được bằng node để thử).
   Đầu vào: chữ của từng trang PDF kèm vị trí (pdf.js getTextContent) → mỗi người: các ký hiệu theo ngày → số giờ theo từng cột của bảng
   thống kê (H phép, I ốm/thai sản, J ra trực/nghỉ bù, K không lương, L học/công tác, N chuyên môn vị trí 1). */
var CC = (function () {
  'use strict';

  var COT = ['N', 'L', 'J', 'H', 'I', 'K'];
  function khoa(k) {   // so ký hiệu không phân biệt hoa thường, dấu (Ố = O, CÔ = CO), khoảng trắng
    k = String(k || '').normalize ? String(k || '').normalize('NFD') : String(k || '');
    return k.replace(/[\u0300-\u036f\s]/g, '').replace(/[đĐ]/g, 'D').toUpperCase();
  }
  // Quy tắc mặc định (bác sĩ đưa 15/12/2026): mỗi dòng = các ký hiệu → số giờ cộng vào từng cột cho mỗi ngày;
  // boT7CN = ngày thứ 7, chủ nhật ghi ký hiệu đó thì không tính giờ (TS).
  // Từ bản 1.9 quy tắc lưu trên máy chủ, người được quyền sửa ngay trong trang; máy chủ chưa có thì dùng bảng này.
  var MAC_DINH = [
    {ky: 'TN, +, Tr, TD, TN/TD', gio: {N: 8}},
    {ky: 'H', gio: {L: 8}},
    {ky: '-/H, H/-', gio: {N: 4, L: 4}},
    {ky: 'NL, -/, CT', gio: {}},
    {ky: 'RT', gio: {J: 8}},
    {ky: '-/RT, RT/-', gio: {N: 4, J: 4}},
    {ky: 'P', gio: {H: 8}},
    {ky: '-/P, P/-', gio: {N: 4, H: 4}},
    {ky: 'Ts', gio: {I: 8}, boT7CN: true},
    {ky: 'Vs, CÔ, O, DS', gio: {I: 8}},
    {ky: 'No', gio: {K: 8}},
    {ky: 'O/-, -/O', gio: {N: 4, I: 4}},
    // ngày có trực đêm (TD) ghép với ký hiệu khác: phần kia tính như thường + 8 giờ N cho phiên trực (bác sĩ chọn 15/12/2026)
    {ky: 'H/TD', gio: {L: 8, N: 8}},
    {ky: '-/H/TD', gio: {L: 4, N: 8}},
    {ky: 'RT/TD', gio: {J: 8, N: 8}},
    {ky: 'RT/-/TD', gio: {J: 4, N: 8}},
    {ky: 'P/TD', gio: {H: 8, N: 8}}
  ];
  // Mẫu mới: một ô là một ký hiệu trọn vẹn, kể cả tổ hợp trực đêm.
  var MAU_MOI = [
    {ky: 'Tr, TD', gio: {H: 8}},
    {ky: '+, TN, TN/TD', gio: {K: 8}},
    {ky: '-/H, H/-', gio: {K: 4}},
    {ky: 'H, NL, CT, RT, P, Pc, TS, VS, CO, Ố, DS, No, N, Nb, O/P', gio: {}},
    {ky: '-/RT, RT/-, -/P, P/-, O/-, -/O, -/CT, CT/-, -/No, No/-, H/-/TD, -/H/TD, -/RT/TD, RT/-/TD, CT/-/TD, -/CT/TD', gio: {K: 4}},
    {ky: 'H/TD, P/TD, RT/TD, CT/TD', gio: {H: 8}}
  ];
  // dòng quy tắc → {bang: {khóa ký hiệu: {cột: giờ}}, loi: [...]}. Kiểm cả quy tắc tải từ máy chủ: chỉ nhận 6 cột, giờ 0–24, ký hiệu không trùng.
  function lapBang(dong) {
    var bang = {}, loi = [], o = {};
    if (!Array.isArray(dong)) return {bang: bang, loi: ['Quy tắc không đúng dạng.']};
    dong.forEach(function (d, i) {
      var g = {}, gio = d && d.gio || {};
      COT.forEach(function (c) {
        if (gio[c] === '' || gio[c] == null) return;
        var v = Number(String(gio[c]).replace(',', '.'));
        if (!(v >= 0 && v <= 24)) loi.push('Dòng ' + (i + 1) + ': giờ cột ' + c + ' phải là số từ 0 đến 24.');
        else if (v) g[c] = v;
      });
      if (d && d.boT7CN === true) g.boT7CN = true;
      String(d && d.ky || '').split(/[,;]/).forEach(function (k) {
        var kk = khoa(k);
        if (!kk) return;
        if (o[kk]) loi.push('Ký hiệu "' + k.trim() + '" có ở cả dòng ' + o[kk] + ' và dòng ' + (i + 1) + '.');
        else { o[kk] = i + 1; bang[kk] = g; }
      });
    });
    return {bang: bang, loi: loi};
  }
  var QUY_TAC = lapBang(MAC_DINH).bang;

  // ghép các mẩu chữ (pdf.js tách chữ ở ký tự có dấu) theo thứ tự đọc; hở > 1 điểm thì thêm dấu cách
  function ghep(ds, cach) {
    ds = ds.slice().sort(function (a, b) { return Math.abs(a.y - b.y) > 2 ? a.y - b.y : a.x - b.x; });
    var s = '', truoc = null;
    ds.forEach(function (i) {
      if (truoc && cach && (Math.abs(i.y - truoc.y) > 2 || i.x - (truoc.x + truoc.w) > 1)) s += ' ';
      s += i.s; truoc = i;
    });
    return s.replace(/\s+/g, cach ? ' ' : '').trim();
  }

  // trang = {items: [{s, x, y (tính từ trên xuống), w}]}. Trả {thang, nam, nguoi: [{tt, ten, ngay: {1: 'TN', …}}], loi}
  function docBang(trang) {
    var kq = {thang: 0, nam: 0, nguoi: [], loi: ''}, tam = null;
    trang.forEach(function (tr) {
      var it = tr.items.filter(function (i) { return String(i.s).trim(); });
      // hàng số ngày 01…31 (hàng có nhiều số 2 chữ số nhất; số TT 10, 11… cũng là 2 chữ số): tâm từng cột ngày
      var so = it.filter(function (i) { return /^\d{2}$/.test(i.s.trim()) && +i.s >= 1 && +i.s <= 31; }), dem = {}, yNgay = 0;
      so.forEach(function (i) { var y = Math.round(i.y); dem[y] = (dem[y] || 0) + 1; if (!dem[yNgay] || dem[y] > dem[yNgay]) yNgay = y; });
      var tam1 = {};
      so.forEach(function (i) { if (Math.abs(i.y - yNgay) < 2) tam1[+i.s] = i.x + i.w / 2; });
      if (Object.keys(tam1).length >= 28) tam = tam1;
      if (!tam) return;
      var ds = Object.keys(tam).map(Number), buoc = (tam[ds[ds.length - 1]] - tam[ds[0]]) / (ds[ds.length - 1] - ds[0]);
      var tenTu = 0, tenDen = tam[ds[0]] - buoc / 2;
      // cột TT: chữ đứng trước cột họ tên. Số nguyên = đầu dòng một người; chữ khác (". HỢP ĐỒNG…", "Ký hiệu chấm công") = hết dòng trên
      var tt = it.filter(function (i) { return /^\d{1,3}$/.test(i.s.trim()) && i.y > yNgay + 5 && i.x < tenDen - 100; });
      if (!tt.length) return;
      tenTu = Math.min.apply(null, tt.map(function (i) { return i.x + i.w; })) + 3;
      var moc = it.filter(function (i) { return i.y > yNgay + 5 && (i.x < tenTu || (i.x < tenDen && /^\s*\./.test(i.s))); })
        .map(function (i) { return i.y; }).sort(function (a, b) { return a - b; });
      if (!kq.thang) {
        var m = /th[aá]ng\s*(\d{1,2})\s*n[aă]m\s*(\d{4})/i.exec(ghep(it.filter(function (i) { return i.y < yNgay; }), true));
        if (m) { kq.thang = +m[1]; kq.nam = +m[2]; }
      }
      tt.sort(function (a, b) { return a.y - b.y; }).forEach(function (a) {
        var tu = a.y - 4, den = (moc.filter(function (y) { return y > a.y + 1; })[0] || 1e9) - 4;
        var trong = it.filter(function (i) { return i.y >= tu && i.y < den && i !== a; });
        var ten = ghep(trong.filter(function (i) { return i.x >= tenTu && i.x + i.w / 2 < tenDen; }), true), ngay = {};
        ds.forEach(function (d) {
          var o = trong.filter(function (i) { return Math.abs(i.x + i.w / 2 - tam[d]) <= buoc / 2; });
          if (o.length) ngay[d] = ghep(o, false);
        });
        if (ten) kq.nguoi.push({tt: +a.s, ten: ten, ngay: ngay});
      });
    });
    if (!tam) kq.loi = 'Không thấy hàng số ngày 01…31 của bảng chấm công.';
    else if (!kq.nguoi.length) kq.loi = 'Không thấy dòng người nào trong bảng chấm công.';
    return kq;
  }

  // ký hiệu theo ngày → giờ từng cột (bang = lapBang(...).bang, mặc định QUY_TAC); ký hiệu chưa có quy tắc thì không tính, ghi vào la.
  // thang, nam để biết thứ của ngày (quy tắc boT7CN); không có thì vẫn tính mọi ngày và trả khongRoThu = true để trang nhắc.
  function tinhGio(ngay, bang, thang, nam) {
    var g = {N: 0, L: 0, J: 0, H: 0, I: 0, K: 0}, la = [], chiTiet = [], khongRoThu = false;
    bang = bang || QUY_TAC;
    Object.keys(ngay).forEach(function (d) {
      var q = bang[khoa(ngay[d])];
      var ct = {ngay: +d, kh: ngay[d], gio: {}, la: !q};
      chiTiet.push(ct);
      if (!q) { la.push({ngay: +d, kh: ngay[d]}); return; }
      if (q.boT7CN) {
        if (!thang || !nam) khongRoThu = true;
        else { var t = new Date(nam, thang - 1, +d).getDay(); if (t === 0 || t === 6) return; }
      }
      COT.forEach(function (c) { if (q[c]) { g[c] += q[c]; ct.gio[c] = q[c]; } });
    });
    return {gio: g, la: la, chiTiet: chiTiet, khongRoThu: khongRoThu};
  }

  // so tên: bỏ khác biệt dấu cách, hoa thường, cách viết dấu (NFC); không khớp thì so không dấu
  function tenChuan(s) { s = String(s || ''); return (s.normalize ? s.normalize('NFC') : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
  function tenKhongDau(s) { return khoa(s).toLowerCase(); }
  // dsExcel: [{ten, dong}] → mỗi người PDF được gắn dong (hoặc null)
  function ghepTen(nguoi, dsExcel) {
    var daDung = {};
    function tim(f) { return function (p) {
      if (p.dong) return;
      var k = dsExcel.filter(function (e) { return !daDung[e.dong] && f(e.ten) === f(p.ten); });
      if (k.length === 1) { p.dong = k[0].dong; daDung[k[0].dong] = 1; }
    }; }
    nguoi.forEach(function (p) { p.dong = null; });
    nguoi.forEach(tim(tenChuan));
    nguoi.forEach(tim(tenKhongDau));
    return dsExcel.filter(function (e) { return !daDung[e.dong]; });
  }

  // Giữ nguyên mẫu đã có danh sách. Chỉ xếp theo thứ tự PDF khi mẫu mới còn trống toàn bộ tên.
  function ghepBang(nguoi, bang) {
    if (bang.mau !== 'moi' || bang.dong.some(function (d) { return d.ten; })) {
      return ghepTen(nguoi, bang.dong.filter(function (d) { return d.ten; }));
    }
    nguoi.forEach(function (p, i) { p.dong = bang.hangMa + 1 + i; });
    return [];
  }

  // Phản ánh đúng công thức của bảng tính. Hai tỷ lệ M và N có mẫu số khác nhau.
  function xemMoi(g, h, k, l) {
    var j = k + l, i = g == null ? null : g - h;
    return {G: g, H: h, I: i, J: j, K: k, L: l, M: j ? k / j : 0, N: k ? l / k : 0,
      O: g == null ? null : g / 2, P: i == null ? null : i / 2,
      Q: g == null ? null : j >= g / 2, R: i == null ? null : j >= i / 2};
  }

  return {MAU_MOI: MAU_MOI, QUY_TAC_MOI: lapBang(MAU_MOI).bang, ghepBang: ghepBang, xemMoi: xemMoi,
    MAC_DINH: MAC_DINH, lapBang: lapBang, QUY_TAC: QUY_TAC, COT: COT, khoa: khoa, docBang: docBang, tinhGio: tinhGio, ghepTen: ghepTen, ghep: ghep};
})();
if (typeof module !== 'undefined') module.exports = CC;
