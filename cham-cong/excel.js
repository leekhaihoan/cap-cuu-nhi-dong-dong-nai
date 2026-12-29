/* Điền bảng thống kê .xlsx bằng JSZip và DOMParser. Bản nộp giữ công thức gốc.
   Chỉ bản tùy chỉnh mới thay ô công thức được chỉ định bằng kết quả số. */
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

  // Dòng tiêu đề và công thức phân biệt hai mẫu có cùng mã cột, kể cả khi tên còn trống.
  function congThuc(o, a) {
    var f = o[a] && o[a].f && the(o[a].el, 'f')[0];
    return f ? f.textContent.toUpperCase().replace(/[\s$]/g, '') : '';
  }
  // Mẫu bệnh viện từ 28/12/2026 tính N = L/J. Bản phát hành trước đó tính N = L/K. Nhận cả hai theo công thức trong file.
  function mauSoN(f, d) {
    return f.indexOf('L' + d + '/J' + d) >= 0 ? 'J' : f.indexOf('L' + d + '/K' + d) >= 0 ? 'K' : '';
  }
  function mauBang(o, cot, hang) {
    function t(k) { return boDau((o[cot[k] + (hang - 1)] || {}).v); }
    var d = hang + 1, f = congThuc(o, cot.N + d), m = congThuc(o, cot.M + d);
    var moi = /so ngay truc/.test(t('H')) || /ty le thoi gian/.test(t('N')) ||
      mauSoN(f, d) || m.indexOf('K' + d + '/J' + d) >= 0;
    if (!moi) {
      if (o[cot.N + d] && o[cot.N + d].f) throw new Error('Không nhận ra mẫu có công thức ở cột N. Kiểm tra lại file Excel.');
      return 'cu';
    }
    if ('ABGHIJKLMNOPQR'.split('').some(function (k) { return k !== cot[k]; }) ||
      !/^ho (va )?ten/.test(t('B')) || !mauSoN(f, d) || m.indexOf('K' + d + '/J' + d) < 0)
      throw new Error('Mẫu mới cần đúng các cột B, G–R và công thức M = K/J, N = L/J. Hãy chọn file mẫu gốc.');
    return 'moi';
  }

  // tìm bảng: hàng mã cột "(A) (B) … (N)", cột "Họ và tên" phía trên; dòng người = các dòng ngay dưới có STT là số
  function timBang(o) {
    var maCot = {}, hangMa = 0, cotTen = '', thang = 0, nam = 0;
    Object.keys(o).forEach(function (a) {
      var m = /^\(([A-Z])\)$/.exec(String(o[a].v).trim()), p = oCua(a);
      if (p && String(o[a].v).trim() === '®') m = ['', 'R']; // Excel tự đổi (R) thành ®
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
    var mau = mauBang(o, cot, hangMa), nhomJ = {};
    var nTheo = mau === 'moi' ? mauSoN(congThuc(o, 'N' + (hangMa + 1)), hangMa + 1) : '';
    for (var r = hangMa + 1; o[cotStt + r] && /^\d+$/.test(String(o[cotStt + r].v).trim()); r++) {
      var ten = String((o[cotTen + r] || {}).v || '').trim();
      if (mau === 'cu') {
        // Không thay ô trống hoặc công thức chưa có kết quả bằng số 0 khi dùng G làm nguồn.
        var gCu = cot.G && o[cot.G + r] ? o[cot.G + r].v : null;
        if (ten) dong.push({dong: r, ten: ten, g: gCu != null && String(gCu).trim() && Number.isFinite(+gCu) && +gCu >= 0 ? +gCu : null});
      } else {
        var g = (o['G' + r] || {}).v, l = (o['L' + r] || {}).v;
        // Các ô dùng chung công thức chỉ chứa nội dung ở đầu nhóm.
        // Từ chối bản chỉnh sai phép chia để phần xem nhanh không khác file tải về.
        var sai = ['M','N'].some(function (k) {
          var f = congThuc(o, k + r), tyLe = k === 'M' ? 'K' + r + '/J' + r : 'L' + r + '/' + nTheo + r;
          return f && f !== tyLe && f !== 'IFERROR(' + tyLe + ',0)';
        });
        // J là công thức của bệnh viện. Chỉ chấp nhận K+L hoặc ô thuộc cùng nhóm công thức.
        var j = o['J' + r], fJ = j && j.f && the(j.el, 'f')[0], nd = congThuc(o, 'J' + r);
        var nhom = fJ && fJ.getAttribute('t') === 'shared' ? fJ.getAttribute('si') : null;
        if (nd === 'K' + r + '+L' + r) {
          if (nhom !== null) nhomJ[nhom] = true;
        } else if (nd || nhom === null || !nhomJ[nhom]) sai = true;
        if (sai || 'IJMNOPQR'.split('').some(function (k) { return !o[k + r] || !o[k + r].f; }) ||
            ['H','K','L'].some(function (k) { return o[k + r] && o[k + r].f; }))
          throw new Error('Cấu trúc công thức không đúng mẫu mới ở dòng ' + r + '. Hãy chọn lại file mẫu gốc.');
        if ((g && (!isFinite(+g) || +g < 0)) || (l && (!isFinite(+l) || +l < 0)))
          throw new Error('Kiểm tra số giờ ở G' + r + ' và L' + r + '.');
        if (!ten && o['B' + r] && o['B' + r].f) throw new Error('Ô tên B' + r + ' có công thức. Hãy dùng mẫu gốc hoặc điền danh sách trước.');
        dong.push({dong: r, ten: ten, g: g ? +g : null, l: +l || 0});
      }
    }
    if (!dong.length) return null;
    return {mau: mau, nTheo: nTheo, cot: cot, cotTen: cotTen, hangMa: hangMa, dong: dong, thang: thang, nam: nam};
  }

  // buf (ArrayBuffer file .xlsx) → {zip, duong, sheet (DOM), o (các ô), bang, tenTrang}; không thấy bảng thì ném lỗi
  function doc(buf, mau) {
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
            return bang ? {chiSo: trang.indexOf(sh), duong: duong, sheet: sd, o: o, bang: bang, tenTrang: sh.getAttribute('name')} : null;
          }) : null;
        });
      }, Promise.resolve(null));
    }).then(function (x) {
      if (!x) throw new Error('không thấy bảng có hàng mã cột (A)…(N) và cột "Họ và tên"');
      if (mau && mau !== 'auto' && mau !== x.bang.mau) throw new Error('Mẫu đã chọn không khớp với file Excel. Hãy dùng Tự nhận diện hoặc đổi mẫu.');
      for (var k in x) kq[k] = x[k];
      return kq;
    });
  }

  // ghi số vào ô (tạo ô nếu chưa có, lấy định dạng ô cùng cột dòng trên); ô có công thức thì không đụng, trả false
  function ghiSo(kq, dia, so, laTen) {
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
    var v = sd.createElementNS(NS, laTen ? 'is' : 'v');
    c.appendChild(v);
    if (laTen) {
      c.setAttribute('t', 'inlineStr'); // tên luôn là văn bản, kể cả khi bắt đầu bằng dấu =
      v = v.appendChild(sd.createElementNS(NS, 't'));
    }
    v.textContent = String(so);
    kq.o[dia].v = String(so);
    return true;
  }

  // Mẫu H/K có sẵn 8 dòng và nhiều công thức dùng chung. Dòng bổ sung dùng
  // công thức độc lập theo dòng đầu, không sao chép chỉ số nhóm (si) của Excel.
  function moRong(kq, cuoi) {
    var ds = kq.bang.dong, dau = ds[0].dong, chot = ds[ds.length - 1].dong, so = cuoi - chot;
    if (so <= 0) return;
    var sd = kq.sheet, o = kq.o, hang = the(sd, 'row'), mau = hang.filter(function (h) { return +h.getAttribute('r') === chot; })[0];
    var than = mau.previousElementSibling, nguon = {};
    if (!than || chot - dau < 2) than = mau;
    'IJMNOPQR'.split('').forEach(function (k) {
      var f = the(o[k + dau].el, 'f')[0].textContent;
      if (!f) throw new Error('Thiếu công thức gốc ở ô ' + k + dau + '.');
      nguon[k] = f;
    });
    function dich(s, keoDai) {
      return s.replace(/(\$?[A-Z]+\$?)(\d+)/g, function (a, c, r) {
        return +r > chot || (keoDai && +r === chot) ? c + (+r + so) : a;
      });
    }
    // Dời khối chữ ký và ghi chú, gồm cả địa chỉ trong bản đồ ô để tránh ghi đè.
    hang.slice().reverse().forEach(function (h) {
      var r = +h.getAttribute('r');
      if (r <= chot) return;
      h.setAttribute('r', r + so);
      the(h, 'c').forEach(function (c) {
        var a = c.getAttribute('r'), b = dich(a);
        c.setAttribute('r', b); o[b] = o[a]; delete o[a];
      });
    });
    ['mergeCell','dimension','autoFilter','conditionalFormatting','dataValidation','hyperlink'].forEach(function (k) {
      var attr = k === 'conditionalFormatting' || k === 'dataValidation' ? 'sqref' : 'ref';
      the(sd, k).forEach(function (e) {
        if (e.hasAttribute(attr)) e.setAttribute(attr, dich(e.getAttribute(attr), k !== 'mergeCell' && k !== 'hyperlink'));
      });
    });
    the(kq.wbXml, 'definedName').forEach(function (e) {
      if (+e.getAttribute('localSheetId') !== kq.chiSo || !/^_xlnm\.(Print_Area|_FilterDatabase)$/.test(e.getAttribute('name'))) return;
      e.textContent = e.textContent.replace(/![^!,]+/g, function (v) { return dich(v, true); });
    });
    // Giữ đường viền chân bảng ở dòng cuối. Dòng mới không kế thừa
    // thông tin cá nhân hoặc giờ quản lý L của người ở dòng trước.
    var cuoiMau = mau.cloneNode(true), sau = mau.nextSibling;
    var kieu = {};
    the(than, 'c').forEach(function (c) { kieu[oCua(c.getAttribute('r')).c] = c.getAttribute('s'); });
    the(mau, 'c').forEach(function (c) {
      var s = kieu[oCua(c.getAttribute('r')).c];
      if (s) c.setAttribute('s', s);
    });
    var coChung = ds.every(function (d) { return (o['T' + d.dong] || {}).v === (o['T' + dau] || {}).v; });
    for (var n = chot + 1; n <= cuoi; n++) {
      var row = (n === cuoi ? cuoiMau : than).cloneNode(true);
      row.setAttribute('r', n);
      the(row, 'c').forEach(function (c) {
        var k = oCua(c.getAttribute('r')).c, a = k + n, f = nguon[k];
        c.setAttribute('r', a);
        if (k === 'T' && coChung && !the(c, 'f').length) return;
        c.removeAttribute('t'); c.textContent = '';
        if (f) {
          var el = sd.createElementNS(NS, 'f');
          el.textContent = f.replace(/\b([A-Z]+)(\d+)\b/g, function (v, cot, r) { return +r === dau ? cot + n : v; });
          c.appendChild(el);
        }
        o[a] = {el: c, v: '', f: !!f};
      });
      mau.parentNode.insertBefore(row, sau);
      ghiSo(kq, 'A' + n, +o['A' + chot].v + n - chot);
      if (ds[0].g != null) ghiSo(kq, 'G' + n, ds[0].g);
    }
  }

  // Giữ L cũ khi không nhập lịch học. Các dòng mở rộng không lấy L của dòng mẫu.
  function gioHoc(kq, x) {
    if (Object.prototype.hasOwnProperty.call(x.gio, 'L')) return x.gio.L;
    var dong = kq.bang.dong.find(function (d) { return d.dong === x.dong; });
    return dong ? dong.l : 0;
  }

  // Công thức dùng chung của Excel chỉ chứa nội dung ở ô đầu nhóm.
  // Tách riêng nhóm dọc bị sửa để không làm mất công thức của các dòng khác.
  function tachNhom(kq, dia, f) {
    var si = f.getAttribute('si'), ds = [];
    function khongHoTro() {
      throw new Error('Không tách được nhóm công thức tại ' + dia + '. Dùng mẫu có công thức riêng từng dòng hoặc tải bản chuẩn.');
    }
    if (!/^\d+$/.test(si)) khongHoTro();
    Object.keys(kq.o).forEach(function (a) {
      var o = kq.o[a], g = o.f && the(o.el, 'f')[0];
      if (g && g.getAttribute('t') === 'shared' && g.getAttribute('si') === si) ds.push({dia:a, f:g});
    });
    var goc = ds.find(function (d) { return d.f.hasAttribute('ref'); });
    var m = goc && /^([A-Z]+)(\d+):\1(\d+)$/.exec(goc.f.getAttribute('ref'));
    if (!m || goc.dia !== m[1]+m[2] || ds.length !== +m[3] - +m[2] + 1) khongHoTro();
    var ct = goc.f.textContent;
    if (!ct) khongHoTro();
    // Chỉ dịch tham chiếu A1 tương đối. Giữ nguyên chuỗi, tên trang và hàng cố định ($).
    var cacDong = ds.map(function (d) {
      var a = oCua(d.dia);
      if (a.c !== m[1] || a.r < +m[2] || a.r > +m[3] ||
          (d !== goc && (d.f.hasAttribute('ref') || d.f.textContent))) khongHoTro();
      return ct.split(/("(?:[^"]|"")*"|'(?:[^']|'')*')/g).map(function (phan, i) {
        if (i % 2) return phan;
        // Không phỏng đoán bảng có cấu trúc, liên kết ngoài hoặc vùng nguyên hàng.
        if (/[\[\]]|:\s*\$?\d/.test(phan)) khongHoTro();
        return phan.replace(/(^|[^\p{L}\p{N}_.])(\$?[A-Z]{1,3})(\d+)(?![\p{L}\p{N}_.!(])/giu, function (s, dau, cot, hang) {
          var r = +hang + a.r - +m[2];
          if (r < 1 || r > 1048576) khongHoTro();
          return dau + cot + r;
        });
      }).join('');
    });
    ds.forEach(function (d,i) {
      ['t','ref','si'].forEach(function (k) { d.f.removeAttribute(k); });
      d.f.textContent = cacDong[i];
    });
  }

  // Bỏ bộ nhớ đệm thứ tự tính khi một số ô đã chuyển từ công thức sang số.
  // Excel sẽ lập lại thứ tự này khi tính lại file, kể cả với các trang tính khác.
  async function boChuoiTinh(kq, ser) {
    if (!kq.zip.file('xl/calcChain.xml')) return;
    for (var path of ['xl/_rels/workbook.xml.rels','[Content_Types].xml']) {
      var rel = path.indexOf('rels') >= 0, s = xml(await kq.zip.file(path).async('string'));
      the(s, rel ? 'Relationship' : 'Override').forEach(function (e) {
        if (rel ? /\/calcChain$/.test(e.getAttribute('Type')) : e.getAttribute('PartName') === '/xl/calcChain.xml')
          e.parentNode.removeChild(e);
      });
      kq.zip.file(path, ser.serializeToString(s), {createFolders:false});
    }
    kq.zip.remove('xl/calcChain.xml');
  }

  // Người có loi: true chỉ được điền tên (nếu mẫu trống tên), các ô giờ giữ nguyên để sửa tay.
  // dien: [{dong, gio: {N: 160, …}}] → Blob .xlsx; trả kèm danh sách ô có công thức đã bỏ qua.
  // Giá trị cũ lưu sẵn của các ô công thức bị xóa (công thức giữ nguyên) và bật "tính lại khi mở"
  // để Excel tự tính tỷ lệ theo số mới, không hiện số cũ.
  function dien(kq, dsDien, mau, tuyChinh) {
    var boQua = [], b = kq.bang, moi = b.mau === 'moi', daThay = false;
    function ghiCot(x, k, giaTri) {
      var cot = b.cot[k], dia = cot + x.dong, o = kq.o[dia];
      if (!cot) throw new Error('Mẫu Excel thiếu cột ' + k + '. Hãy chọn lại mẫu.');
      if (!Number.isFinite(giaTri) || (giaTri < 0 && !(moi && (k === 'Q' || k === 'R'))))
        throw new Error('Cần kết quả số hợp lệ tại ' + dia + '.');
      var rieng = moi ? 'IMNOPQR'.includes(k) : k === 'M';
      if (rieng || (o && o.f)) {
        if (tuyChinh !== true || !(rieng || k === 'G')) {
          boQua.push(dia);
          return;
        }
        if (o && o.f) {
          var f = the(o.el,'f')[0], t = f.getAttribute('t');
          if (t === 'shared') tachNhom(kq,dia,f);
          else if ((t && t !== 'normal') || f.hasAttribute('ref'))
            throw new Error('Không thể thay một ô trong công thức mảng tại ' + dia + '. Hãy dùng mẫu có công thức riêng từng dòng.');
          o.f = false;
          daThay = true;
        }
      }
      if (!ghiSo(kq,dia,giaTri)) throw new Error('Không ghi được ô ' + dia + '.');
    }
    if (mau && mau !== 'auto' && mau !== b.mau) throw new Error('Mẫu đã chọn không khớp với file Excel.');
    dsDien.forEach(function (x) {
      if (!Number.isInteger(x.dong) || (!moi && !b.dong.some(function (d) { return d.dong === x.dong; })))
        throw new Error('Dòng Excel không hợp lệ.');
      Object.keys(x.gio).forEach(function (k) {
        if (!(moi ? /^[G-R]$/ : /^[G-N]$/).test(k)) throw new Error('Cột kết quả không hợp lệ.');
      });
    });
    if (moi) {
      var cuoi = b.dong[b.dong.length - 1].dong, coTen = b.dong.some(function (d) { return d.ten; });
      dsDien.forEach(function (x) {
        if (x.dong <= b.hangMa || x.dong > b.hangMa + Math.max(b.dong.length, dsDien.length))
          throw new Error('Dòng Excel không hợp lệ.');
        if (coTen && !(kq.o['B' + x.dong] || {}).v) throw new Error('Không thể điền vào dòng chưa ghép tên.');
        cuoi = Math.max(cuoi, x.dong);
        if (x.loi) return;
        var l = gioHoc(kq, x);
        if (![x.gio.H, x.gio.J, l].every(function (v) { return Number.isFinite(v) && v >= 0; }) || l > x.gio.J)
          throw new Error('Kiểm tra giờ H, J và L ở dòng ' + x.dong + '. Giờ học không thể lớn hơn tổng giờ.');
        if ('K' in x.gio && (!Number.isFinite(x.gio.K) || x.gio.K < 0 ||
            Math.abs(x.gio.K + l - x.gio.J) > Math.max(1e-9, 1e-12 * x.gio.J)))
          throw new Error('Cột K không phù hợp với J = K + L tại dòng ' + x.dong + '.');
      });
      moRong(kq, cuoi);
    }
    dsDien.forEach(function (x) {
      if (moi && !coTen) {
        if (!x.ten || !ghiSo(kq, 'B' + x.dong, x.ten, true)) throw new Error('Không điền được tên tại dòng ' + x.dong + '.');
      }
      if (x.loi) return;
      if (moi) {
        // Tính ngược một lần trong ứng dụng. Giữ nguyên J = K + L của mẫu,
        // tuyệt đối không đặt công thức K = J − L trong file nộp.
        ghiCot(x, 'K', 'K' in x.gio ? x.gio.K : x.gio.J - gioHoc(kq, x));
      }
      Object.keys(x.gio).forEach(function (k) {
        if (!moi || (k !== 'J' && k !== 'K')) ghiCot(x,k,x.gio[k]);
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
    return (daThay ? boChuoiTinh(kq, ser) : Promise.resolve())
      .then(function () { return kq.zip.generateAsync({type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); })
      .then(function (blob) { return {blob: blob, boQua: boQua}; });
  }

  return {doc: doc, dien: dien, timBang: timBang};
})();
