# Lịch sử phiên bản

Mỗi lần phát hành: đổi `PHIEN_BAN`/`NGAY_PHIEN_BAN` trong `chung/khung.js` → thêm mục vào file này → commit → gắn nhãn git `v<số>`.
Bản sao nguyên vẹn của từng bản: tải theo nhãn trên GitHub (mục Tags), và một bản trong thư mục `phien-ban/<số>/` trên máy (không đưa lên mạng).

## 1.1 – 28/11/2026

**Có gì mới:** công cụ **Pha thuốc & liều kháng sinh nhi** (`pha-thuoc/`) và khung **Tính chỉ số người bệnh** (`pha-thuoc/#tinh`, có ô riêng trên trang chủ).
- 57 thuốc tiêm truyền: hướng dẫn pha – cách dùng, bảo quản sau pha, ghi chú (bảng của khoa Dược, nguồn của trang caoquocviet7.github.io/Huong-dan-su-dung-thuoc), tìm có/không dấu, lọc theo nhóm.
- Liều trẻ em cho cả 57 thuốc: liều thường, chỉnh theo eGFR, lọc máu liên tục, theo dõi nồng độ, lưu ý; khung "Đã sửa so với bảng gốc" và "Cần khoa xem lại" ở từng thuốc.
- Tính diện tích da (Mosteller), BMI, eGFR Schwartz 2009, cân nặng lý tưởng (Traub–Johnson), cân nặng hiệu chỉnh khi thừa cân, dịch duy trì (Holliday–Segar); số liệu người bệnh hiện ngay trong phần liều.

**Sửa so với trang gốc:**
- Amphotericin B, Caspofungin (Gland) về nhóm Kháng nấm.
- Bỏ câu lưu ý nằm nhầm ở ô nhóm của Bactrim.
- Ticarcillin ghép đúng liều.
- Bỏ mục liều Cefoperazone (không có thuốc trong danh mục).
- Bỏ 2 dòng trùng, sửa lỗi đánh máy, nối dòng bị ngắt giữa câu trong bảng liều.
- Thống nhất chữ viết tắt: TTM = tiêm TM, Tr.TM = truyền TM. Trang gốc dùng ngược nhau giữa phần pha và phần liều.
- Ghi rõ "liều TRẺ EM" ở đầu trang và ở từng thuốc.

**Liều:**
- Sửa 13 mục theo nguồn (Stanford Children's 2024/2026, Children's of Alabama 2026, UNMC 2026, nhãn FDA, WHO 2022, ASHP/IDSA 2020). Nặng nhất:
  - meropenem viêm màng não: tối đa 6 g/ngày;
  - cefepime và piperacillin/tazobactam khi lọc máu liên tục;
  - fluconazole nấm thần kinh trung ương: 12 mg/kg/ngày, tối đa 800 mg.
- Bổ sung 11 mục: benzylpenicillin, cefazolin, oxacillin, ampicillin/sulbactam, tigecyclin, tobramycin, fosfomycin, ganciclovir, voriconazol, anidulafungin, yếu tố VIII. Các mục này mang nhãn "bổ sung – chưa duyệt", có nguồn và đường dẫn.

**Đã thử:**
- Chrome trên máy tính (1280 px) và khổ điện thoại (375 px).
- 35 phép thử công thức và dữ liệu (`tao-du-lieu/kiem-thu-thuoc.html`) đều đạt; công thức đã đối chiếu với tính tay.

**Chưa thử, chưa duyệt:**
- Chưa thử trên iPhone/iPad thật, chưa thử ở máy của khoa.
- **Dược sĩ, bác sĩ của khoa chưa duyệt** các mục liều đã sửa, liều bổ sung và các điểm "Cần khoa xem lại".

**Hạn chế:**
- Dữ liệu là bản chép ngày 28/11/2026, không tự cập nhật khi khoa Dược sửa Google Sheets; phải chạy lại `tao-du-lieu/tao-thuoc.py`.
- Chưa tính liều mg theo cân nặng.
- Công thức eGFR không dùng cho trẻ dưới 1 tuổi.

## 1.0 – 28/11/2026

**Có gì:** trang các công cụ của Khoa Cấp cứu (logo bệnh viện, chừa chỗ thêm công cụ khác); công cụ tra mã ICD-10:
tìm theo tên có/không dấu, chữ viết tắt nhi khoa, tên tiếng Anh, mã; nhiều bệnh trong một lần gõ; bệnh chính + bệnh kèm theo;
chép mã / chẩn đoán; nhắc mã không làm bệnh chính, mã có mã chi tiết hơn, thiếu mã nguyên nhân bên ngoài; ghi chú bao gồm/loại trừ;
mã hay dùng tại Cấp cứu Nhi (92 mã, 9 nhóm), mã dùng gần đây.

**Dữ liệu:** 14.214 mã theo TT 06/2026/TT-BYT (bản FHIR HL7 Việt Nam 2026-07-01).

**Dùng ở đâu:** https://drlekimlong-svg.github.io/cap-cuu-nhi-dong-dong-nai/ (từ 28/11/2026 kho chuyển sang tài khoản leekhaihoan: https://leekhaihoan.github.io/cap-cuu-nhi-dong-dong-nai/ – link cũ không còn mở được)

**Đã thử:** trên máy tính (Chrome mới) khổ 1280 px và khổ điện thoại 375 px; 42 phép thử tìm mã và sắp xếp chẩn đoán (`tao-du-lieu/kiem-thu.html`) đều đạt; nút chép chạy khi bấm thật.

**Chưa thử:** máy tính ở khoa Cấp cứu, iPhone/iPad thật, dán vào phần mềm bệnh viện. Các bác sĩ khoa chưa duyệt danh sách mã hay dùng và chữ viết tắt.

**Hạn chế:** không chạy khi không có mạng ở lần mở đầu; ~960 ghi chú bao gồm/loại trừ lỗi chữ ở nguồn đã bị bỏ; ngăn cách mã khi chép cố định là "; ".
