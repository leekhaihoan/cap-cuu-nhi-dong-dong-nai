/* Lịch học .xlsx. Chỉ đọc cột A và cột có tiêu đề tháng tương ứng.
   Số tiết chưa nhập là null, khác với số 0 đã được ghi rõ trong bảng. */
var Hoc = (function () {
  'use strict';

  function gon(s) { return String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim(); }
  function boDau(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); }

  // Ưu tiên đúng dấu. Ở mỗi lượt, so khớp cả họ tên trước rồi mới xét tên
  // rút gọn theo ranh giới từ. Không chọn dòng đầu nếu có nhiều ứng viên.
  function ghep(tenDayDu, ds) {
    var ten = gon(tenDayDu).toLowerCase();
    if (!ten || !Array.isArray(ds)) return -1;
    for (var luot = 0; luot < 2; luot++) {
      if (luot) ten = boDau(ten);
      var dung = [], ngan = [];
      ds.forEach(function (r, i) {
        var t = gon(r && r.ten).toLowerCase();
        if (!t) return;
        if (luot) t = boDau(t);
        if (ten === t) dung.push(i);
        else if (ten.endsWith(' ' + t)) ngan.push(i);
      });
      var khop = dung.length ? dung : ngan;
      if (khop.length) return khop.length === 1 ? khop[0] : -1;
    }
    return -1;
  }

  function thuong(s) { return gon(s).toLowerCase(); }
  // Khác nhau tối đa một ký tự (thiếu, thừa hoặc gõ nhầm).
  function lechMot(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, x = a.length, y = b.length;
    while (i < x && i < y && a[i] === b[i]) i++;
    while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y--; }
    return x - i <= 1 && y - i <= 1;
  }
  // Tên viết tắt ("Ng. T. Dung"), thiếu tên đệm hoặc sai một ký tự. Chỉ để gợi ý, không tự ghép.
  function ganGiong(ten, tenDayDu) {
    var a = boDau(thuong(ten)).split(/[\s.]+/).filter(Boolean), b = boDau(thuong(tenDayDu)).split(' ');
    if (!a.length) return false;
    if (a.length > 1 && lechMot(a.join(' '), b.join(' '))) return true;
    if (a[a.length - 1] !== b[b.length - 1]) return false;
    var j = 0;
    return a.slice(0, -1).every(function (t) {
      while (j < b.length - 1 && b[j].indexOf(t) !== 0) j++;
      return j++ < b.length - 1;
    });
  }
  // Lịch học có thể gộp nhiều khoa. Chỉ ghép người có dòng trong mẫu Excel (nguoi[k].dong), tên khác bỏ qua.
  // Trả về cho từng dòng lịch: k = người được ghép hoặc -1; kieu = 'dung' | 'dau' (khớp khi bỏ dấu) | 'ngan' (tên rút gọn);
  // gan = những người trong mẫu có tên gần giống nhưng chưa đủ chắc để tự ghép.
  function doiChieu(nguoi, ds) {
    var g = nguoi.map(function (p) { return ghep(p.ten, ds); });
    function kieu(p, d) {
      var a = thuong(p.ten), b = thuong(d.ten);
      return a === b ? 'dung' : boDau(a) === boDau(b) ? 'dau' : 'ngan';
    }
    var kq = ds.map(function (d, i) {
      var ks = nguoi.map(function (_, k) { return k; }).filter(function (k) { return g[k] === i; });
      var ro = ks;
      ['dau', 'dung'].forEach(function (muc) {
        var hon = ks.filter(function (k) { var x = kieu(nguoi[k], d); return x === 'dung' || x === muc; });
        if (hon.length) ro = hon;
      });
      if (ro.length !== 1) return {k: -1, kieu: '', gan: []};
      return {k: ro[0], kieu: kieu(nguoi[ro[0]], d), gan: []};
    });
    var chac = new Set(kq.filter(function (x) { return x.kieu === 'dung'; }).map(function (x) { return x.k; }));
    kq.forEach(function (x, i) {
      if (x.k < 0) nguoi.forEach(function (p, k) {
        if (p.dong && !chac.has(k) && ganGiong(ds[i].ten, p.ten)) x.gan.push(k);
      });
      else if (!nguoi[x.k].dong) { x.k = -1; x.kieu = ''; }
    });
    return kq;
  }

  function the(el, ten) { return Array.from(el.getElementsByTagNameNS('*', ten)); }
  function xml(zip, duong) {
    var f = zip.file(duong);
    if (!f) throw new Error('File lịch học thiếu thành phần của bảng Excel. Hãy chọn lại file .xlsx.');
    return f.async('string').then(function (s) {
      var taiLieu = new DOMParser().parseFromString(s, 'application/xml');
      if (the(taiLieu, 'parsererror').length) throw new Error('Không đọc được cấu trúc file lịch học.');
      return taiLieu;
    });
  }
  function vanBan(el) { return the(el, 't').map(function (t) { return t.textContent; }).join(''); }
  function chu(c, ss) {
    if (!c) return '';
    var kieu = c.getAttribute('t'), v = the(c, 'v')[0], s = v ? v.textContent.trim() : '';
    if (kieu === 'inlineStr') return gon(vanBan(c));
    if (kieu === 's') {
      if (!/^\d+$/.test(s) || ss[+s] == null) throw new Error('Không đọc được văn bản ở ô ' + c.getAttribute('r') + '.');
      return gon(ss[+s]);
    }
    return gon(s);
  }
  function docCot(bang, ss) {
    var ds = [];
    the(bang.trang, 'row').forEach(function (hang) {
      var ten = '', tiet = null, dong = +hang.getAttribute('r');
      if (dong <= bang.dau) return;
      the(hang, 'c').forEach(function (c) {
        var dia = c.getAttribute('r');
        if (dia !== 'A' + dong && dia !== bang.cot + dong) return;
        var s = chu(c, ss);
        if (!s && the(c, 'f').length) throw new Error('Ô ' + dia + ' chưa có kết quả công thức. Mở và lưu lại lịch học bằng Excel.');
        if (!s) return;
        if (dia === 'A' + dong) {
          if (c.getAttribute('t') === 'e' || !/[a-zđ]/i.test(boDau(s.toLowerCase())))
            throw new Error('Kiểm tra lại tên ở ô ' + dia + ' trong lịch học.');
          ten = s;
        } else {
          var n = Number(s.replace(',', '.'));
          if (/^(b|d|e)$/.test(c.getAttribute('t')) || !/^\d+(?:[.,]\d+)?$/.test(s) || !isFinite(n))
            throw new Error('Số tiết ở ô ' + dia + ' phải là số không âm hoặc để trống.');
          tiet = n;
        }
      });
      if (ten) ds.push({ten: ten, tiet: tiet, dong: dong});
      else if (tiet !== null) throw new Error('Lịch học có số tiết nhưng thiếu tên ở ô A' + dong + '.');
    });
    if (!ds.length) throw new Error('Không tìm thấy tên ở cột A bên dưới tiêu đề tháng của lịch học.');
    return ds;
  }

  function doc(buf, thang) {
    if (!/^(0?[1-9]|1[0-2])$/.test(String(thang)))
      return Promise.reject(new Error('Cần xác định tháng chấm công trước khi đọc lịch học.'));
    thang = +thang;
    return JSZip.loadAsync(buf).then(function (zip) {
      return Promise.all([xml(zip, 'xl/workbook.xml'), xml(zip, 'xl/_rels/workbook.xml.rels'),
        zip.file('xl/sharedStrings.xml') ? xml(zip, 'xl/sharedStrings.xml') : null]).then(function (phan) {
        var rels = the(phan[1], 'Relationship'), ss = phan[2] ? the(phan[2], 'si').map(vanBan) : [];
        var bang = null;
        // Xét tất cả các trang để không tự chọn trang đầu khi tháng bị trùng.
        return the(phan[0], 'sheet').reduce(function (doi, sh) {
          return doi.then(function () {
            var rid = sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || sh.getAttribute('r:id');
            var rel = rels.find(function (r) { return r.getAttribute('Id') === rid; });
            if (!rel || rel.getAttribute('TargetMode') === 'External') throw new Error('Không xác định được trang trong lịch học.');
            var dich = rel.getAttribute('Target'), duong = dich.charAt(0) === '/' ? dich.slice(1) : 'xl/' + dich.replace(/^\.\//, '');
            return xml(zip, duong).then(function (trang) {
              the(trang, 'c').forEach(function (c) {
                var dia = /^([A-Z]+)(\d+)$/.exec(c.getAttribute('r'));
                if (!dia || dia[1] === 'A') return;
                var m = /^thang\s*(0?[1-9]|1[0-2])$/.exec(boDau(chu(c, ss).toLowerCase()));
                if (!m || +m[1] !== thang) return;
                if (bang) throw new Error('Lịch học có nhiều cột “Tháng ' + thang + '”. Chỉ giữ một cột cho tháng cần tính.');
                bang = {trang: trang, cot: dia[1], dau: +dia[2]};
              });
            });
          });
        }, Promise.resolve()).then(function () {
          if (!bang) throw new Error('Không tìm thấy tiêu đề “Tháng ' + thang + '” trong lịch học. Kiểm tra tháng của bảng chấm công.');
          return {thang: thang, ds: docCot(bang, ss)};
        });
      });
    });
  }

  return {doc: doc, ghep: ghep, doiChieu: doiChieu};
})();
