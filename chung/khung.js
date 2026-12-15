/* Khung chung cho mọi công cụ: đầu trang (logo, tên khoa), chân trang, danh sách công cụ và vài hàm dùng chung.
   Thêm công cụ mới: tạo thư mục <ten-cong-cu>/index.html theo mẫu tra-icd/index.html, rồi thêm một dòng vào CONG_CU. */
var PHIEN_BAN = '1.9', NGAY_PHIEN_BAN = '15/12/2026';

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
    hinh: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 3h2v5.4l3.6 2.1-1 1.7L11 13.6z"/>'}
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
  var cc = null;
  CONG_CU.forEach(function (c) { if (c.id === id) cc = c; });
  var dau = $('dau');
  if (dau) dau.innerHTML =
    '<a class="dau-logo" href="' + goc + '" title="Về trang các công cụ">' +
      '<img src="' + goc + 'chung/logo-bv.png" alt="Bệnh viện Nhi Đồng Đồng Nai" width="600" height="142"></a>' +
    '<div class="dau-khoa"><b>Khoa Cấp cứu</b><span>' + (cc ? esc(cc.ten) : 'Công cụ hỗ trợ bác sĩ') + '</span></div>' +
    '<div class="dau-tac-gia"><span>Tác giả: <b>' + esc(TAC_GIA) + '</b></span>' +
      '<span>Liên hệ: <a href="mailto:' + esc(EMAIL_TAC_GIA) + '">' + esc(EMAIL_TAC_GIA) + '</a></span></div>' +
    (cc ? '<a class="dau-ve" href="' + goc + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg>Các công cụ</a>' : '');
  var cuoi = $('cuoi');
  if (cuoi) cuoi.innerHTML = (cuoi.innerHTML ? cuoi.innerHTML + ' · ' : '') +
    'Phiên bản ' + PHIEN_BAN + ' (' + NGAY_PHIEN_BAN + '). ' +
    esc(b.getAttribute('data-chu-cuoi') || 'Công cụ hỗ trợ tra cứu cho bác sĩ, không thay thế quy định chuyên môn và mã hóa chính thức.');
}
document.addEventListener('DOMContentLoaded', veKhung);
