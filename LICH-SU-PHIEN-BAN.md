# Lịch sử phiên bản

Mỗi lần phát hành: đổi `PHIEN_BAN`/`NGAY_PHIEN_BAN` trong `chung/khung.js` → thêm mục vào file này → commit → gắn nhãn git `v<số>`.
Bản sao nguyên vẹn của từng bản: tải theo nhãn trên GitHub (mục Tags), và một bản trong thư mục `phien-ban/<số>/` trên máy (không đưa lên mạng).

## 1.0 – 28/11/2026

**Có gì:** trang các công cụ của Khoa Cấp cứu (logo bệnh viện, chừa chỗ thêm công cụ khác); công cụ tra mã ICD-10:
tìm theo tên có/không dấu, chữ viết tắt nhi khoa, tên tiếng Anh, mã; nhiều bệnh trong một lần gõ; bệnh chính + bệnh kèm theo;
chép mã / chẩn đoán; nhắc mã không làm bệnh chính, mã có mã chi tiết hơn, thiếu mã nguyên nhân bên ngoài; ghi chú bao gồm/loại trừ;
mã hay dùng tại Cấp cứu Nhi (92 mã, 9 nhóm), mã dùng gần đây.

**Dữ liệu:** 14.214 mã theo TT 06/2026/TT-BYT (bản FHIR HL7 Việt Nam 2026-07-01).

**Dùng ở đâu:** https://drlekimlong-svg.github.io/cap-cuu-nhi-dong-dong-nai/

**Đã thử:** trên máy tính (Chrome mới) khổ 1280 px và khổ điện thoại 375 px; 42 phép thử tìm mã và sắp xếp chẩn đoán (`tao-du-lieu/kiem-thu.html`) đều đạt; nút chép chạy khi bấm thật.

**Chưa thử:** máy tính ở khoa Cấp cứu, iPhone/iPad thật, dán vào phần mềm bệnh viện. Các bác sĩ khoa chưa duyệt danh sách mã hay dùng và chữ viết tắt.

**Hạn chế:** không chạy khi không có mạng ở lần mở đầu; ~960 ghi chú bao gồm/loại trừ lỗi chữ ở nguồn đã bị bỏ; ngăn cách mã khi chép cố định là "; ".
