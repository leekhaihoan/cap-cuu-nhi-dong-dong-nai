/* Khung chung cho mọi công cụ: đầu trang (logo, tên khoa), chân trang, danh sách công cụ và vài hàm dùng chung.
   Thêm công cụ mới: tạo thư mục <ten-cong-cu>/index.html theo mẫu tra-icd/index.html, rồi thêm một dòng vào CONG_CU. */
var PHIEN_BAN = '1.0', NGAY_PHIEN_BAN = '28/11/2026';

var CONG_CU = [
  {id: 'tra-icd', ten: 'Tra mã ICD-10', duong: 'tra-icd/',
    mo: 'Tìm mã bệnh theo tên, chữ viết tắt hoặc mã; ghép bệnh chính và bệnh kèm theo, chép nhanh sang phần mềm bệnh viện.',
    hinh: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'}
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

function hinhCongCu(c, lop) {
  return '<svg class="' + lop + '" viewBox="0 0 24 24" aria-hidden="true">' + c.hinh + '</svg>';
}
// <body data-goc="../" data-cong-cu="tra-icd">: data-goc = đường về thư mục gốc
function veKhung() {
  var b = document.body, goc = b.getAttribute('data-goc') || '', id = b.getAttribute('data-cong-cu') || '';
  var cc = null;
  CONG_CU.forEach(function (c) { if (c.id === id) cc = c; });
  var dau = $('dau');
  if (dau) dau.innerHTML =
    '<a class="dau-logo" href="' + goc + '" title="Về trang các công cụ">' +
      '<img src="' + goc + 'chung/logo-bv.png" alt="Bệnh viện Nhi Đồng Đồng Nai" width="600" height="142"></a>' +
    '<div class="dau-khoa"><b>Khoa Cấp cứu</b><span>' + (cc ? esc(cc.ten) : 'Công cụ hỗ trợ bác sĩ') + '</span></div>' +
    (cc ? '<a class="dau-ve" href="' + goc + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg>Các công cụ</a>' : '');
  var cuoi = $('cuoi');
  if (cuoi) cuoi.innerHTML = (cuoi.innerHTML ? cuoi.innerHTML + ' · ' : '') +
    'Phiên bản ' + PHIEN_BAN + ' (' + NGAY_PHIEN_BAN + '). Công cụ hỗ trợ tra cứu cho bác sĩ, không thay thế quy định chuyên môn và mã hóa chính thức.';
}
document.addEventListener('DOMContentLoaded', veKhung);
