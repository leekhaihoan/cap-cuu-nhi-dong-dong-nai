/* Công thức tính chỉ số người bệnh nhi – dùng ở pha-thuoc/index.html và tao-du-lieu/kiem-thu-thuoc.html.
   Hàm trả null khi thiếu số liệu hoặc số liệu ngoài khoảng hợp lý (nhập nhầm đơn vị, gõ thừa số). */
var GIOI_HAN = {kg: [0.3, 250], cm: [25, 230], umol: [5, 2500]};

function trongKhoang(v, loai) {
  return typeof v === 'number' && isFinite(v) && v >= GIOI_HAN[loai][0] && v <= GIOI_HAN[loai][1];
}

// Diện tích da (Mosteller): √(chiều cao cm × cân nặng kg / 3600), m²
function tinhDienTichDa(kg, cm) {
  return trongKhoang(kg, 'kg') && trongKhoang(cm, 'cm') ? Math.sqrt(cm * kg / 3600) : null;
}

function tinhBMI(kg, cm) {
  return trongKhoang(kg, 'kg') && trongKhoang(cm, 'cm') ? kg / Math.pow(cm / 100, 2) : null;
}

// eGFR Schwartz cải tiến (bedside, 2009): 0,413 × chiều cao cm / creatinin mg/dL → mL/phút/1,73 m².
// Creatinin µmol/L ÷ 88,4 = mg/dL. Công thức cho trẻ 1–18 tuổi, creatinin đo phương pháp enzym.
function tinhEGFR(cm, scr, donVi) {
  var umol = donVi === 'mg' ? scr * 88.4 : scr;
  if (!trongKhoang(cm, 'cm') || !trongKhoang(umol, 'umol')) return null;
  return 0.413 * cm / (umol / 88.4);
}

// Cân nặng lý tưởng trẻ em (Traub & Johnson 1980): dưới 152,4 cm (5 feet): cm² × 1,65 / 1000;
// từ 152,4 cm: nam 39 + 2,27 × (số inch trên 60), nữ 42,2 + 2,27 × (số inch trên 60). Chưa chọn giới thì null.
function tinhCanNangLyTuong(cm, gioi) {
  if (!trongKhoang(cm, 'cm')) return null;
  if (cm < 152.4) return cm * cm * 1.65 / 1000;
  if (gioi !== 'nam' && gioi !== 'nu') return null;
  return (gioi === 'nam' ? 39 : 42.2) + 2.27 * (cm / 2.54 - 60);
}

// Dịch duy trì Holliday–Segar: 100/50/20 mL/kg/ngày và 4/2/1 mL/kg/giờ; giới hạn 2.400 mL/ngày, 100 mL/giờ
function tinhDichDuyTri(kg) {
  if (!trongKhoang(kg, 'kg')) return null;
  var ngay = kg <= 10 ? 100 * kg : kg <= 20 ? 1000 + 50 * (kg - 10) : 1500 + 20 * (kg - 20);
  var gio = kg <= 10 ? 4 * kg : kg <= 20 ? 40 + 2 * (kg - 10) : 60 + (kg - 20);
  return {ngay: Math.min(ngay, 2400), gio: Math.min(gio, 100), gioiHan: ngay > 2400};
}

// "12,5" hay "12.5" đều được
function docSo(s) {
  s = String(s == null ? '' : s).replace(',', '.').trim();
  return s && !isNaN(s) ? parseFloat(s) : null;
}
// số kiểu Việt Nam, bỏ số 0 thừa sau dấu phẩy: 1.600 – 0,78 – 25
function vietSo(x, le) {
  var s = x.toFixed(le), p;
  if (le > 0) s = s.replace(/\.?0+$/, '');
  p = s.split('.');
  return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (p[1] ? ',' + p[1] : '');
}
