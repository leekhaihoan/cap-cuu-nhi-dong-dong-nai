/* Đọc và điền bảng thống kê (file .xlsx) bằng cách sửa thẳng XML trong file (JSZip): chỉ đổi giá trị các ô cần điền,
   giữ nguyên công thức, định dạng, ô gộp, các trang khác. Cần JSZip và DOMParser (trình duyệt). */
var XL = (function () {
  'use strict';
  var NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  var NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

  function xml(s) { return new DOMParser().parseFromString(s, 'application/xml'); }
  function the(el, ten) { return [].slice.call(el.getElementsByTagName(ten)); }
  function cotSo(c) { var n = 0; for (var i = 0; i < c.length; i++) n = n * 26 + c.charCodeAt(i) - 64; return n; }
  function oCua(a) { var m = /^([A-Z]+)(\d+)$/.exec(a || ''); return m ? {c: m[1], r: +m[2]} : null; }
  function boDau(s) {
    s = String(s || ''); if (s.normalize) s = s.normalize('NFD');
    return s.replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
  }
  function chu(c, ss) {
    var t = c.getAttribute('t'), v = the(c, 'v')[0];
    if (t === 's') return v ? ss[+v.textContent] || '' : '';
    if (t === 'inlineStr') return the(c, 't').map(function (x) { return x.textContent; }).join('');
    return v ? v.textContent : '';
  }

  // tìm bảng: hàng mã cột "(A) (B) … (N)", cột "Họ và tên" phía trên; dòng người = các dòng ngay dưới có STT là số
  function timBang(o) {
    var maCot = {}, hangMa = 0, cotTen = '', thang = 0, nam = 0;
    Object.keys(o).forEach(function (a) {
      var m = /^\(([A-Z])\)$/.exec(String(o[a].v).trim()), p = oCua(a);
      if (m && p) { (maCot[p.r] = maCot[p.r] || {})[m[1]] = p.c; }
    });
    Object.keys(maCot).forEach(function (r) { if (maCot[r].N && (!hangMa || Object.keys(maCot[r]).length > Object.keys(maCot[hangMa]).length)) hangMa = +r; });
    if (!hangMa) return null;
    var cot = maCot[hangMa];
    Object.keys(o).forEach(function (a) {
      var p = oCua(a), s = boDau(o[a].v), m;
      if (p.r < hangMa && /^ho (va )?ten/.test(s)) cotTen = p.c;
      if (p.r < hangMa && (m = /thang\s*(\d{1,2})\s*\/\s*(\d{4})/.exec(s))) { thang = +m[1]; nam = +m[2]; }
    });
    cotTen = cotTen || cot.B;
    var cotStt = cot.A, dong = [];
    if (!cotTen || !cotStt) return null;
    for (var r = hangMa + 1; o[cotStt + r] && /^\d+$/.test(String(o[cotStt + r].v).trim()); r++) {
      var ten = String((o[cotTen + r] || {}).v || '').trim();
      if (ten) dong.push({dong: r, ten: ten, g: cot.G && o[cot.G + r] ? parseFloat(o[cot.G + r].v) || 0 : 0});
    }
    return {cot: cot, cotTen: cotTen, hangMa: hangMa, dong: dong, thang: thang, nam: nam};
  }

  // buf (ArrayBuffer file .xlsx) → {zip, duong, sheet (DOM), o (các ô), bang, tenTrang}; không thấy bảng thì ném lỗi
  function doc(buf) {
    var kq = {};
    return JSZip.loadAsync(buf).then(function (zip) {
      kq.zip = zip;
      var ssF = zip.file('xl/sharedStrings.xml');
      return Promise.all([zip.file('xl/workbook.xml').async('string'), zip.file('xl/_rels/workbook.xml.rels').async('string'), ssF ? ssF.async('string') : '']);
    }).then(function (t) {
      var wb = xml(t[0]), rels = the(xml(t[1]), 'Relationship'), ss = t[2] ? the(xml(t[2]), 'si').map(function (si) {
        return the(si, 't').map(function (x) { return x.textContent; }).join('');
      }) : [];
      kq.wbXml = wb;
      var trang = the(wb, 'sheet');
      return trang.reduce(function (p, sh) {
        return p.then(function (xong) {
          if (xong) return xong;
          var rid = sh.getAttributeNS(NS_R, 'id') || sh.getAttribute('r:id');
          var rel = rels.filter(function (r) { return r.getAttribute('Id') === rid; })[0];
          if (!rel) return null;
          var dich = rel.getAttribute('Target'), duong = dich.charAt(0) === '/' ? dich.slice(1) : 'xl/' + dich.replace(/^\.\//, '');
          var f = kq.zip.file(duong);
          return f ? f.async('string').then(function (s) {
            var sd = xml(s), o = {};
            the(sd, 'c').forEach(function (c) { o[c.getAttribute('r')] = {el: c, v: chu(c, ss), f: the(c, 'f').length > 0}; });
            var bang = timBang(o);
            return bang ? {duong: duong, sheet: sd, o: o, bang: bang, tenTrang: sh.getAttribute('name')} : null;
          }) : null;
        });
      }, Promise.resolve(null));
    }).then(function (x) {
      if (!x) throw new Error('không thấy bảng có hàng mã cột (A)…(N) và cột "Họ và tên"');
      for (var k in x) kq[k] = x[k];
      return kq;
    });
  }

  // ghi số vào ô (tạo ô nếu chưa có, lấy định dạng ô cùng cột dòng trên); ô có công thức thì không đụng, trả false
  function ghiSo(kq, dia, so) {
    var o = kq.o[dia], sd = kq.sheet, c;
    if (o && o.f) return false;
    if (o) { c = o.el; c.removeAttribute('t'); while (c.firstChild) c.removeChild(c.firstChild); }
    else {
      var p = oCua(dia), hang = the(sd, 'row').filter(function (r) { return +r.getAttribute('r') === p.r; })[0];
      if (!hang) {
        hang = sd.createElementNS(NS, 'row'); hang.setAttribute('r', p.r);
        var sau = the(sd, 'row').filter(function (r) { return +r.getAttribute('r') > p.r; })[0];
        the(sd, 'sheetData')[0].insertBefore(hang, sau || null);
      }
      c = sd.createElementNS(NS, 'c'); c.setAttribute('r', dia);
      var tren = kq.o[p.c + (p.r - 1)];
      if (tren && tren.el.getAttribute('s')) c.setAttribute('s', tren.el.getAttribute('s'));
      var sauO = the(hang, 'c').filter(function (x) { var q = oCua(x.getAttribute('r')); return q && cotSo(q.c) > cotSo(p.c); })[0];
      hang.insertBefore(c, sauO || null);
      kq.o[dia] = {el: c, v: '', f: false};
    }
    var v = sd.createElementNS(NS, 'v'); v.textContent = String(so); c.appendChild(v);
    kq.o[dia].v = String(so);
    return true;
  }

  // dien: [{dong, gio: {N: 160, …}}] → Blob .xlsx; trả kèm danh sách ô có công thức đã bỏ qua.
  // Giá trị cũ lưu sẵn của các ô công thức bị xóa (công thức giữ nguyên) và bật "tính lại khi mở"
  // để Excel tự tính tỷ lệ theo số mới, không hiện số cũ.
  function dien(kq, dsDien) {
    var boQua = [];
    dsDien.forEach(function (x) {
      Object.keys(x.gio).forEach(function (k) {
        var cot = kq.bang.cot[k];
        if (cot && !ghiSo(kq, cot + x.dong, x.gio[k])) boQua.push(cot + x.dong);
      });
    });
    Object.keys(kq.o).forEach(function (a) {
      var o = kq.o[a];
      if (!o.f) return;
      the(o.el, 'v').forEach(function (v) { o.el.removeChild(v); });
      o.el.removeAttribute('t');
    });
    var wb = kq.wbXml, calc = the(wb, 'calcPr')[0];
    if (!calc) {
      calc = wb.createElementNS(NS, 'calcPr');
      var sau = ['oleSize', 'customWorkbookViews', 'pivotCaches', 'smartTagPr', 'smartTagTypes', 'webPublishing', 'fileRecoveryPr', 'webPublishObjects', 'extLst']
        .map(function (t) { return the(wb, t)[0]; }).filter(Boolean)[0];
      wb.documentElement.insertBefore(calc, sau || null);
    }
    calc.setAttribute('fullCalcOnLoad', '1');
    var ser = new XMLSerializer();
    kq.zip.file(kq.duong, ser.serializeToString(kq.sheet), {createFolders: false});
    kq.zip.file('xl/workbook.xml', ser.serializeToString(wb), {createFolders: false});
    return kq.zip.generateAsync({type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
      .then(function (blob) { return {blob: blob, boQua: boQua}; });
  }

  return {doc: doc, dien: dien, timBang: timBang};
})();
