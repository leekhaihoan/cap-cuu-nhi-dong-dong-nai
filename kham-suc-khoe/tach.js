/* Khám sức khỏe dịch vụ – phần tính toán, không đụng giao diện (chạy được bằng node để thử):
   tách họ tên, mã người bệnh, ngày sinh, ngày khám, số phiếu từ chữ đọc được trên ảnh phiếu thu; đọc ngày; đọc file Excel danh sách cũ. */
var KSK = (function () {
  'use strict';

  function hai(n) { return (n < 10 ? '0' : '') + n; }
  // mỗi ký tự → chữ thường không dấu, GIỮ NGUYÊN độ dài để vị trí tìm thấy trên bản không dấu dùng lại được trên bản gốc
  function khongDau(s) {
    return s.split('').map(function (c) {
      var b = c.normalize ? c.normalize('NFD').charAt(0) : c;
      return (b === 'đ' || b === 'Đ' ? 'd' : b).toLowerCase();
    }).join('');
  }
  function sach(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  // "4/12/2017", "04-12-2017", "4.12.2017" → "04/12/2017"; sai thì ''
  function chuanNgay(s) {
    var m = String(s || '').match(/(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4})/);
    if (!m) return '';
    var d = +m[1], t = +m[2], y = +m[3];
    if (t < 1 || t > 12 || y < 1900 || y > 2100 || d < 1 || new Date(Date.UTC(y, t - 1, d)).getUTCDate() !== d) return '';   // ngày có thật (không có 31/02)
    return hai(d) + '/' + hai(t) + '/' + y;
  }
  function isoTuVN(s) { var v = chuanNgay(s); return v ? v.slice(6) + '-' + v.slice(3, 5) + '-' + v.slice(0, 2) : ''; }
  function vnTuIso(iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }

  // chữ đọc được trên phiếu thu khám chữa bệnh (viện phí) → các trường; trường nào không thấy để '' và ghi vào thieu,
  // điều đáng ngờ ghi vào canh. homNay ('yyyy-mm-dd', để thử) mặc định là hôm nay.
  function tachPhieu(chu, homNay) {
    var t = String(chu || '').normalize ? String(chu || '').normalize('NFC') : String(chu || ''), b = khongDau(t);
    var kq = {ho_ten: '', ma_bn: '', ngay_sinh: '', ngay_kham: '', so_phieu: '', laKsk: /kham\s*suc\s*khoe/.test(b), thieu: [], canh: []};
    function sau(re) { var m = re.exec(b); return m ? m.index + m[0].length : -1; }
    function cuoiDong(i) { var j = b.indexOf('\n', i); return j < 0 ? b.length : j; }
    if (!homNay) { var d = new Date(); homNay = d.getFullYear() + '-' + hai(d.getMonth() + 1) + '-' + hai(d.getDate()); }

    // họ tên: sau "tên người bệnh:" – chữ "Họ và", "Ngày sinh" in ở mép phiếu (hay bị cong) thường bị đọc sai,
    // còn "tên người bệnh" đọc được. Dừng ở "Mã", "Ngày sinh", "Phái", chữ có số ("Mã" đọc thành "M3…")
    // hoặc chữ không viết hoa (rác sau tên; phiếu in hoa đầu mỗi tiếng của tên).
    var i = sau(/ten\s*ng[a-z]{2,4}\s*b[a-z]{1,3}h\s*[:;.,]?\s*/), hetTen = -1;
    if (i < 0) i = sau(/ho\s*va\s*ten\s*[:;.]?\s*/);
    var dauTen = i;
    if (i >= 0) {
      var ten = [];
      hetTen = cuoiDong(i);
      var dung = /\s(ma\s*[:;s.]?\s*\d|ngay\s*sinh|phai\s*:)/.exec(b.slice(i, hetTen));
      t.slice(i, dung ? i + dung.index : hetTen).split(/\s+/).some(function (w) {
        w = w.replace(/[^A-Za-zÀ-ỹĐđ0-9]/g, '');
        if (!w) return ten.length > 0;
        if (/\d/.test(w) || (ten.length && w.charAt(0) === w.charAt(0).toLowerCase())) return true;
        ten.push(w);
      });
      kq.ho_ten = ten.join(' ');
    }
    // ngày sinh: ngay sau chữ "Ngày sinh"; nhãn đọc mất thì lấy ngày dạng ngày/tháng/năm đầu tiên (ngày khám in bằng chữ)
    i = sau(/ngay\s*sinh\s*[:;.]?\s*/);
    if (i >= 0) kq.ngay_sinh = chuanNgay(t.slice(i, i + 16));
    var m = kq.ngay_sinh ? null : /(^|\D)(\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{4})(?!\d)/.exec(t);
    if (m) kq.ngay_sinh = chuanNgay(m[2]);
    // mã người bệnh: số sau "Mã" ở dòng họ tên. "Mã:" hay bị đọc thành "M3…", "Mãs…": regex lùi lại bỏ ký tự đọc nhầm
    // để còn 8 số; không thấy chữ "Mã" thì lấy số 8 chữ số đứng riêng trên dòng họ tên.
    // shortcut: coi mã có 8 số (theo phiếu 12/2026); mã dài hơn mà "Mã" bị đọc nhầm thì sẽ thiếu số đầu – người nhập so với ảnh.
    m = /(^|[^a-z])m[a-z]?\S?\s*(\d{8,10})(?!\d)/.exec(dauTen >= 0 ? b.slice(dauTen) : b) ||
      (dauTen >= 0 ? /(^|\D)(\d{8})(?!\d)/.exec(b.slice(dauTen, hetTen)) : null);
    if (m) kq.ma_bn = m[2];
    // ngày khám = ngày in trên phiếu: "Ngày 30 tháng 11 năm 2026"; năm bị che (ngón tay cầm phiếu) thì lấy năm nay
    m = /ngay\s*(\d{1,2})\s*thang\s*(\d{1,2})\s*nam\s*(\d{4})?/.exec(b);
    if (m && +m[1] >= 1 && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12) {
      var nam = m[3] ? +m[3] : +homNay.slice(0, 4), duoi = '-' + hai(+m[2]) + '-' + hai(+m[1]);
      if (!m[3] && nam + duoi > homNay) nam--;
      if (!m[3]) kq.canh.push('Không đọc được năm trên phiếu: ngày khám tạm lấy năm ' + nam + '.');
      kq.ngay_kham = nam + duoi;
      if (kq.ngay_kham > homNay || nam < +homNay.slice(0, 4) - 1) kq.canh.push('Ngày khám đọc ra ' + vnTuIso(kq.ngay_kham) + ': kiểm tra lại theo phiếu.');
    }
    m = /so\s*phieu\s*[:;.]?\s*(\d{3,20})/.exec(b);
    if (m) kq.so_phieu = m[1];
    // số đọc nhầm (2026 → 2076) thì ngày sinh rơi sau ngày khám
    if (kq.ngay_sinh && isoTuVN(kq.ngay_sinh) > (kq.ngay_kham || homNay)) kq.canh.push('Ngày sinh ' + kq.ngay_sinh + ' sau ngày khám: máy đọc nhầm số, sửa lại theo phiếu.');

    if (!kq.ho_ten) kq.thieu.push('họ tên');
    if (!kq.ma_bn) kq.thieu.push('mã');
    if (!kq.ngay_sinh) kq.thieu.push('ngày sinh');
    if (!kq.ngay_kham) kq.thieu.push('ngày khám');
    return kq;
  }

  // ô ngày trong Excel: số (ngày kiểu Excel) hoặc chữ "d/m/yyyy" → "dd/mm/yyyy"
  function ngayExcel(v) {
    if (typeof v === 'number' && v > 1000 && v < 80000) {
      var d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
      return hai(d.getUTCDate()) + '/' + hai(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear();
    }
    if (v instanceof Date && !isNaN(v)) return hai(v.getDate()) + '/' + hai(v.getMonth() + 1) + '/' + v.getFullYear();
    return chuanNgay(v);
  }
  // các dòng của file Excel danh sách đang dùng (mảng các mảng) → [{ho_ten, ma_bn, ngay_sinh, ngay_kham (iso), ghi_chu}]
  // Tìm dòng tiêu đề có "Họ và tên", nhận cột theo chữ tiêu đề nên đổi thứ tự cột vẫn đọc được.
  function tachExcel(dong) {
    var kq = {ds: [], boQua: 0, loi: ''}, h = -1, cot = {};
    for (var r = 0; r < dong.length && h < 0; r++) {
      (dong[r] || []).forEach(function (o, c) { if (/ho\s*(va\s*)?ten/.test(khongDau(sach(o)))) { h = r; cot.ten = c; } });
    }
    if (h < 0) { kq.loi = 'Không thấy dòng tiêu đề có "Họ và tên".'; return kq; }
    (dong[h] || []).forEach(function (o, c) {
      var x = khongDau(sach(o));
      if (/sinh/.test(x)) cot.sinh = c;
      else if (/^ma(\s|$)/.test(x)) cot.ma = c;   // "Mã", "Mã BN", "Mã y tế"
      else if (/ngay\s*kham/.test(x)) cot.kham = c;
      else if (/ghi\s*chu/.test(x)) cot.gc = c;
    });
    if (cot.kham == null) { kq.loi = 'Không thấy cột "Ngày khám".'; return kq; }
    for (r = h + 1; r < dong.length; r++) {
      var d = dong[r] || [], ten = sach(d[cot.ten]);
      if (!ten || /^\d+$/.test(ten)) continue;   // dòng trống, dòng số thứ tự cột
      var kham = isoTuVN(ngayExcel(d[cot.kham]));
      if (!kham) { kq.boQua++; continue; }
      kq.ds.push({ho_ten: ten, ma_bn: cot.ma == null ? '' : String(d[cot.ma]).replace(/\D/g, '').slice(0, 20),
        ngay_sinh: cot.sinh == null ? '' : ngayExcel(d[cot.sinh]) || sach(d[cot.sinh]), ngay_kham: kham, ghi_chu: cot.gc == null ? '' : sach(d[cot.gc])});
    }
    return kq;
  }

  // khóa so trùng: họ tên không dấu + ngày sinh + ngày khám
  function khoaTrung(x) { return khongDau(sach(x.ho_ten)) + '|' + chuanNgay(x.ngay_sinh) + '|' + x.ngay_kham; }

  return {khongDau: khongDau, chuanNgay: chuanNgay, isoTuVN: isoTuVN, vnTuIso: vnTuIso, tachPhieu: tachPhieu,
    ngayExcel: ngayExcel, tachExcel: tachExcel, khoaTrung: khoaTrung};
})();
if (typeof module !== 'undefined') module.exports = KSK;
