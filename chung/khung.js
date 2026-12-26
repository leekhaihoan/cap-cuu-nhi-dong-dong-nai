/* Khung chung cho mọi công cụ: đầu trang (logo, tên khoa), chân trang, danh sách công cụ và vài hàm dùng chung.
   Thêm công cụ mới: tạo thư mục <ten-cong-cu>/index.html theo mẫu tra-icd/index.html, rồi thêm một dòng vào CONG_CU. */
var PHIEN_BAN = '2.4', NGAY_PHIEN_BAN = '26/12/2026';

var CONG_CU = [
  {id: 'tra-icd', ten: 'Tra mã ICD-10', duong: 'tra-icd/',
    mo: 'Tìm mã bệnh theo tên, chữ viết tắt hoặc mã; ghép bệnh chính và bệnh kèm theo, chép nhanh sang phần mềm bệnh viện.',
    hinh: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'},
  {id: 'pha-thuoc', ten: 'Pha thuốc & liều kháng sinh nhi', duong: 'pha-thuoc/',
    mo: 'Cách pha, bảo quản sau pha, ghi chú của thuốc tiêm truyền; liều trẻ em, chỉnh liều theo eGFR và khi lọc máu. Tính diện tích da, eGFR, tình trạng dinh dưỡng, cân nặng theo BMI 50th.',
    hinh: '<path transform="rotate(45 12 12)" d="M9 1h6v2h-2.2v3H18v2h-3v10h-2v2h-.4v3h-1.2v-3H11v-2H9V8H6V6h5.2V3H9z"/>'},
  {id: 'lich-tuan', ten: 'Xếp lịch làm việc tuần', duong: 'lich-tuan/',
    mo: 'Lịch tuần bác sĩ khoa Khám bệnh – Cấp cứu: tự xếp theo quy tắc phân công, chỉnh từng ô bằng nút bấm, in hoặc tải ảnh.',
    hinh: '<path fill-rule="evenodd" d="M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zM5 9v11h14V9zm2 2h3v3H7zm5 0h3v3h-3zm-5 5h3v3H7z"/>'},
  {id: 'kham-suc-khoe', ten: 'Khám sức khỏe dịch vụ', duong: 'kham-suc-khoe/',
    mo: 'Chụp phiếu thu để máy điền họ tên, mã, ngày sinh, ngày khám; danh sách và số ca từng tháng, xuất Excel.',
    hinh: '<path fill-rule="evenodd" d="M9 2h6v2h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h3zm0 2v2h6V4zm2 6v3H8v2h3v3h2v-3h3v-2h-3v-3z"/>'},
  {id: 'cham-cong', ten: 'Tính % thời gian chuyên môn', duong: 'cham-cong/',
    mo: 'Đọc bảng chấm công (PDF), cộng giờ theo ký hiệu từng ngày (quy tắc sửa được) và điền vào bảng thống kê (Excel) theo công văn 9072/BYT-TCCB; giữ nguyên công thức của bảng. Cần tài khoản được cấp quyền.',
    hinh: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 3h2v5.4l3.6 2.1-1 1.7L11 13.6z"/>'},
  {id: 'thuc-tap-y6', ten: 'Thực tập Y6', duong: 'thuc-tap-y6/',
    mo: 'Lịch học và trực, điểm danh QR, nhật ký khám và sổ chỉ tiêu.',
    hinh: '<path d="M1 8l11-5 11 5-11 5L1 8zm4 4 7 3 7-3v5q-7 6-14 0zm16-1 2-1v8h-2z"/>'},
  {id: 'tai-khoan', ten: 'Quản lý tài khoản', duong: 'tai-khoan/',
    mo: 'Tạo tài khoản, đặt lại mật khẩu và phân quyền sử dụng từng công cụ.',
    hinh: '<path fill-rule="evenodd" d="M9 2a5 5 0 1 0 0 10A5 5 0 1 0 9 2zm0 2a3 3 0 1 0 0 6 3 3 0 1 0 0-6zM1 21v-2c0-8 16-8 16 0v2h-2v-2c0-5-12-5-12 0v2zm17-9V9h-3V7h3V4h2v3h3v2h-3v3z"/>'}
];

function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c];
  });
}
// bỏ dấu tiếng Việt, chữ thường
function boDau(s) {
  s = String(s || '').toLowerCase();
  if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return s.replace(/đ/g, 'd');
}
// chép vào bộ nhớ tạm; máy cũ hoặc trang không https thì dùng cách cũ
function chep(text, xong) {
  function cachCu() {
    var t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.top = '-1000px';
    document.body.appendChild(t); t.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(t);
    xong(ok);
  }
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { xong(true); }, cachCu);
  else cachCu();
}
var _hen = 0;
function bao(html) {
  var b = $('thongBao');
  if (!b) { b = document.createElement('div'); b.id = 'thongBao'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  b.innerHTML = html; b.className = 'hien';
  clearTimeout(_hen); _hen = setTimeout(function () { b.className = ''; }, 2600);
}

var TAC_GIA = 'BSCKI. Lê Khải Hoàn', EMAIL_TAC_GIA = 'leekhaihoan@gmail.com';   // hiện ở đầu mọi trang

function hinhCongCu(c, lop) {
  return '<svg class="' + lop + '" viewBox="0 0 24 24" aria-hidden="true">' + c.hinh + '</svg>';
}
// <body data-goc="../" data-cong-cu="tra-icd">: data-goc = đường về thư mục gốc; data-chu-cuoi (tùy chọn) thay câu ở chân trang
function veKhung() {
  var b = document.body, goc = b.getAttribute('data-goc') || '', id = b.getAttribute('data-cong-cu') || '';
  var ve = goc + (laTraCuu(id) ? '?khach=1' : '');
  var cc = null;
  CONG_CU.forEach(function (c) { if (c.id === id) cc = c; });
  var dau = $('dau');
  if (dau && id !== 'dang-nhap') dau.innerHTML =
    '<a class="dau-logo" href="' + ve + '" title="Về trang các công cụ">' +
      '<img src="' + goc + 'chung/logo-bv.png" alt="Bệnh viện Nhi Đồng Đồng Nai" width="600" height="142"></a>' +
    '<div class="dau-khoa"><b>Khoa Cấp cứu</b><span>' + (cc ? esc(cc.ten) : 'Công cụ hỗ trợ bác sĩ') + '</span></div>' +
    (cc ? '<a class="dau-ve" aria-label="Các công cụ" href="' + ve + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg>Các công cụ</a>' : '');
  if (dau && id === 'tai-khoan') {
    dau.insertAdjacentHTML('beforeend', '<a class="nut" href="../dang-nhap/?doi=1&ve=tai-khoan">Đổi mật khẩu</a><button class="nut" id="thoatQuanTri">Đăng xuất</button>');
    $('thoatQuanTri').onclick = function () { thoatCongCu(); };
  }
  var cuoi = $('cuoi');
  if (cuoi) cuoi.innerHTML = (cuoi.innerHTML ? cuoi.innerHTML + ' · ' : '') +
    '<b>' + esc(TAC_GIA) + '</b> · <a href="mailto:' + EMAIL_TAC_GIA + '">' + EMAIL_TAC_GIA + '</a> · ' +
    'Phiên bản ' + PHIEN_BAN + ' (' + NGAY_PHIEN_BAN + '). ' +
    esc(b.getAttribute('data-chu-cuoi') || 'Công cụ hỗ trợ tra cứu cho bác sĩ, không thay thế quy định chuyên môn và mã hóa chính thức.');
}
document.addEventListener('DOMContentLoaded', veKhung);


function laTraCuu(id) { return id === 'tra-icd' || id === 'pha-thuoc'; }

function duocVao(id, p, khach) {
  if (!p) return !!khach && ((id === 'tra-icd' && khach.icd === true) || (id === 'pha-thuoc' && khach.thuoc === true));
  if (p.phaiDoi) return false;
  if (laTraCuu(id)) return true;
  if (id === 'thuc-tap-y6') return p.vaiTro === 'admin' || p.y6 === true;
  if (p.sinhVien) return false;
  if (id === 'tai-khoan') return p.vaiTro === 'admin';
  if (id === 'lich-tuan') return p.lich === true;
  if (id === 'kham-suc-khoe') return p.ksk === 'xem' || p.ksk === 'nhap';
  if (id === 'cham-cong') return p.cc === 'dung' || p.cc === 'sua';
  return false;
}

function tenQuyenKhach(q) {
  return [q.icd && 'Tra mã ICD-10', q.thuoc && 'Tra thuốc', q.lich && 'Lịch tuần công khai'].filter(Boolean);
}

// Kiểm tra cả liên kết trực tiếp trước khi nạp dữ liệu tra cứu từ GitHub Pages.
// Phân quyền này điều khiển webapp. Các tệp tra cứu tĩnh không chứa dữ liệu nội bộ.
function vaoTraCuu(tep, khoiDong) {
  var id = document.body.dataset.congCu, tai = $('dangTai');
  function mo() {
    tai.textContent = 'Đang tải dữ liệu tra cứu…';
    return Promise.all(tep.map(function (src) {
      return new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.async = false; s.src = src; s.onload = resolve; s.onerror = reject;
        document.head.appendChild(s);
      });
    })).then(function () {
      $('traCuu').hidden = false;
      if ($('thanhDuoi')) $('thanhDuoi').hidden = false;
      khoiDong();
      tai.hidden = true;
    }).catch(function () {
      $('traCuu').hidden = true;
      tai.innerHTML = 'Không tải được dữ liệu tra cứu. <button class="nut" id="taiLaiTraCuu">Tải lại</button>';
      $('taiLaiTraCuu').onclick = function () { location.reload(); };
    });
  }
  if (MC.phien() && MC.phien().refresh) return vaoCongCu(id, mo);
  return MC.quyenKhach().then(function (q) {
    if (!duocVao(id, null, q)) return location.replace(linkDangNhap(id));
    return mo();
  }, function () {
    tai.innerHTML = 'Không kiểm tra được quyền khách. <button class="nut" id="kiemLaiKhach">Thử lại</button> <a class="nut" href="' + linkDangNhap(id) + '">Đăng nhập</a>';
    $('kiemLaiKhach').onclick = function () { location.reload(); };
  });
}

function linkDangNhap(id, doi) {
  var tuan = id === 'lich-tuan' && /^#\d{4}-\d{2}-\d{2}$/.test(location.hash) ? location.hash : '';
  return (document.body.dataset.goc || '') + 'dang-nhap/?ve=' + encodeURIComponent(id) + (doi ? '&doi=1' : '') + tuan;
}
function thoatCongCu(loi) {
  var id = document.body.dataset.congCu || '';
  MC.dangXuat();
  document.body.hidden = true;
  location.replace(loi ? linkDangNhap(id) + (location.hash ? '' : '&het=1') : (document.body.dataset.goc || '') + 'dang-nhap/');
}

// Chỉ mở công cụ sau khi kiểm tra lại hồ sơ trên máy chủ, kể cả khi vào bằng liên kết trực tiếp.
function vaoCongCu(id, mo) {
  var goc = document.body.dataset.goc || '', tai = $('dangTai');
  if (!MC.bat || !MC.phien() || !MC.phien().refresh) {
    location.replace(linkDangNhap(id));
    return;
  }
  if (tai) { tai.hidden = false; tai.textContent = 'Đang kiểm tra quyền truy cập…'; }
  return MC.toi().then(function (p) {
    if (p.phaiDoi) return location.replace(linkDangNhap(id, true));
    if (id && !duocVao(id, p)) return location.replace(goc + '?tuChoi=1');
    return mo(p);
  }, function (e) {
    if (e.tuChoi || e.dangNhap) return thoatCongCu(true);
    if (!tai) return;
    tai.innerHTML = 'Không thể kiểm tra quyền truy cập. <button class="nut" id="kiemLai">Thử lại</button> <button class="nut" id="roiTrang">Đăng xuất</button>';
    $('kiemLai').onclick = function () { vaoCongCu(id, mo); };
    $('roiTrang').onclick = function () { thoatCongCu(); };
  });
}
