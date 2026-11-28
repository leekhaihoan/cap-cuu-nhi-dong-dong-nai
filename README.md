# Công cụ hỗ trợ bác sĩ – Khoa Cấp cứu, Bệnh viện Nhi Đồng Đồng Nai

Trang web tĩnh, không cần máy chủ, không lưu thông tin người bệnh. Chạy trên trình duyệt máy tính, iPad, điện thoại.

- Trang các công cụ: https://drlekimlong-svg.github.io/cap-cuu-nhi-dong-dong-nai/
- Tra mã ICD-10: https://drlekimlong-svg.github.io/cap-cuu-nhi-dong-dong-nai/tra-icd/

## Công cụ tra mã ICD-10 (`tra-icd/`)

- Gõ tên bệnh (có dấu hoặc không dấu), chữ viết tắt hay dùng (VP, VTPQ, SXH, TCM, NKH, CTSN…), tên tiếng Anh hoặc mã (J18, j189).
- Nhiều bệnh cùng lúc: ngăn cách bằng `+`, `;` hoặc `/` – mỗi bệnh một nhóm kết quả riêng.
- Mã thêm đầu tiên là **bệnh chính**, các mã sau là **bệnh kèm theo**; đổi được bệnh chính. Chép: tất cả mã, mã bệnh kèm theo, hoặc chẩn đoán đầy đủ (tên + mã).
- Nhắc theo cờ sử dụng của WHO có trong danh mục: mã không dùng làm bệnh chính (vd W54 chó cắn), mã có mã chi tiết hơn (vd S06.0 → S06.00/S06.01); chấn thương, ngộ độc chưa có mã nguyên nhân bên ngoài.
- Nút **i**: nhóm bệnh và ghi chú bao gồm / loại trừ của danh mục; bấm mã trong ghi chú để tra tiếp.
- Ô tìm còn trống: mã hay dùng tại Cấp cứu Nhi và mã dùng gần đây trên máy đó (lưu trong trình duyệt, chỉ có mã).
- Phím: ↑ ↓ chọn, Enter thêm, Esc xóa ô tìm.

### Dữ liệu

`du-lieu/icd10.js` – 14.214 mã đang hiệu lực (đủ các chương, kể cả P sơ sinh, Q dị tật bẩm sinh), tên tiếng Việt và tiếng Anh, theo **danh mục ICD-10 ban hành kèm Thông tư 06/2026/TT-BYT** (áp dụng từ 01/07/2026, gồm sửa đổi của QĐ 1849/QĐ-BYT), lấy từ bản điện tử FHIR của cộng đồng HL7 Việt Nam (`CodeSystem-vn-icd10-cs.full.json`, bản 2026-07-01). Trang nguồn ghi việc tái phân phối cần chủ bộ dữ liệu FHIR đồng ý; nội dung là danh mục do Bộ Y tế ban hành.

Khoảng 960 đoạn ghi chú bao gồm/loại trừ trong file nguồn bị lỗi chữ (đan xen chữ khi trích từ PDF) nên đã bỏ; các mã đó vẫn đủ tên.

Không sửa tay `icd10.js`. Muốn đổi từ khóa, chữ viết tắt, danh sách mã hay dùng: sửa `tao-du-lieu/tao-icd.py` rồi chạy lại:

```
python -I tao-du-lieu/tao-icd.py <CodeSystem-vn-icd10-cs.full.json> du-lieu/icd10.js
```

Sau đó mở `tao-du-lieu/kiem-thu.html` qua máy chủ thử (vd `python -m http.server` ở thư mục gốc): mọi dòng phải ĐẠT.

## Thêm công cụ mới

1. Tạo thư mục `<ten-cong-cu>/index.html`, chép phần đầu của `tra-icd/index.html` (dùng `../chung/khung.css`, `../chung/khung.js`, `<body data-goc="../" data-cong-cu="<ten-cong-cu>">`, `<header id="dau">`, `<footer id="cuoi">`).
2. Thêm một dòng vào `CONG_CU` trong `chung/khung.js` – trang chủ và đầu trang mọi công cụ tự cập nhật.
3. Dữ liệu dùng chung (vd danh mục ICD) để ở `du-lieu/`, công cụ khác nạp lại được.

## Cấu trúc

```
index.html            trang các công cụ
tra-icd/index.html    công cụ tra mã ICD-10
chung/                đầu trang, chân trang, kiểu chữ/màu, logo
du-lieu/icd10.js      danh mục ICD-10 (tạo tự động)
tao-du-lieu/          script tạo dữ liệu, trang kiểm thử
```

Logo thuộc Bệnh viện Nhi Đồng Đồng Nai (lấy từ trang chính thức benhviennhidongnai.org.vn). Công cụ hỗ trợ tra cứu, không thay thế quy định chuyên môn và mã hóa chính thức.
