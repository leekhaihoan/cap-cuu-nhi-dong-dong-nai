# Công cụ hỗ trợ bác sĩ – Khoa Cấp cứu, Bệnh viện Nhi Đồng Đồng Nai

GitHub Pages phục vụ giao diện, Supabase xác thực và lưu dữ liệu nội bộ. Các file chấm công được xử lý trên thiết bị.

## Thực tập Y6

[Hướng dẫn cho khoa và cách cài máy chủ](thuc-tap-y6/README.md). Quản trị viên tạo đợt và phân công tại [Thực tập Y6](https://leekhaihoan.github.io/cap-cuu-nhi-dong-dong-nai/thuc-tap-y6/). Quyền hướng dẫn và quyền sinh viên được quản lý riêng theo đợt.

## Tài khoản và thực tập Y6 từ bản 2.4

- Trong **Quản lý tài khoản**, quản trị viên chọn **Đổi tên** với hồ sơ quản trị hoặc **Chỉnh sửa** với nhân viên và sinh viên. Không xóa quản trị viên hoặc người còn trong đợt thực tập. Chọn **Khóa** để dừng sử dụng và giữ lịch sử.
- **Quyền khách** cho phép bật hoặc tắt tra mã ICD-10, tra thuốc và lịch công khai theo buổi trong tuần này. Mặc định tắt lịch. Không trả tên nhân viên, nội dung lịch nội bộ hoặc dữ liệu Y6 cho khách. Tra cứu dùng dữ liệu tĩnh đã xuất bản trên GitHub Pages, ẩn một công cụ không thu hồi bản sao các tệp công khai.
- Cài đặt sau các quyền nền hiện có bằng [SQL Y6](thuc-tap-y6/supabase/thiet-lap.sql) rồi [SQL quản lý khách](lich-tuan/supabase/khach-v24.sql). Tham khảo [hướng dẫn thực tập](thuc-tap-y6/README.md) để thiết lập và dùng lại mẫu đợt.

## Đăng nhập và phân quyền từ bản 2.0

- Mở [trang đăng nhập](https://leekhaihoan.github.io/cap-cuu-nhi-dong-dong-nai/dang-nhap/) hoặc chọn **Tiếp tục với tư cách khách** để tra ICD-10 và tra thuốc.
- Sau khi xác minh hồ sơ, trang chủ chỉ hiện thêm công cụ được cấp. Tài khoản cần đổi mật khẩu phải hoàn thành bước này trước khi xem dữ liệu nội bộ.
- Quản trị viên mở **Quản lý tài khoản** từ trang chủ hoặc từ Lịch tuần. Ba quyền nội bộ được lưu ở `nhan_su.lich` kết hợp với `vai_tro`, `nhan_su.ksk` và `nhan_su.cc`. Tài khoản cũ giữ quyền lịch khi nâng cấp. Quản trị viên luôn được dùng tất cả công cụ.
- Nâng cấp máy chủ 1.9 bằng `lich-tuan/supabase/nang-cap-quyen-lich.sql`, sau đó `cham-cong/supabase/thiet-lap.sql`. Triển khai lại hàm `tai-khoan` từ `lich-tuan/supabase/tai-khoan/index.ts` với cấu hình xác thực hiện có. Chạy các tệp `thu-phan-quyen.sql` trên bản thử nghiệm để kiểm tra chính sách.
- Nếu chưa triển khai, giao diện nhận diện máy chủ 1.9 và giữ quyền xem lịch trước đây. Quy tắc mẫu mới khi đó chỉ đọc từ mặc định.


- Trang các công cụ: https://leekhaihoan.github.io/cap-cuu-nhi-dong-dong-nai/
- Tra mã ICD-10: https://leekhaihoan.github.io/cap-cuu-nhi-dong-dong-nai/tra-icd/
- Pha thuốc & liều kháng sinh nhi: https://leekhaihoan.github.io/cap-cuu-nhi-dong-dong-nai/pha-thuoc/ (máy tính chỉ số: `…/pha-thuoc/#tinh`)
- Xếp lịch làm việc tuần: https://leekhaihoan.github.io/cap-cuu-nhi-dong-dong-nai/lich-tuan/ (đuôi `#yyyy-mm-dd` mở thẳng tuần chứa ngày đó)
- Khám sức khỏe dịch vụ: https://leekhaihoan.github.io/cap-cuu-nhi-dong-dong-nai/kham-suc-khoe/
- Tính % thời gian chuyên môn: https://leekhaihoan.github.io/cap-cuu-nhi-dong-dong-nai/cham-cong/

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

## Công cụ pha thuốc & liều kháng sinh nhi (`pha-thuoc/`)

- Tìm theo tên thuốc hoặc hoạt chất (có dấu hoặc không), lọc theo nhóm (kháng sinh, kháng nấm, kháng vi rút, thuốc khác). Đuôi `#chữ gõ` thì tìm sẵn.
- Mỗi thuốc: liều trẻ em (liều thường dùng, chỉnh theo eGFR, lọc máu liên tục, theo dõi nồng độ, lưu ý), hướng dẫn pha – cách dùng, bảo quản sau pha, ghi chú.
- Khung **Tính chỉ số người bệnh** (`pha-thuoc/#tinh` mở thẳng; từ bản 1.6 không còn ô riêng ở trang chủ): diện tích da (Mosteller), BMI, eGFR Schwartz 2009, cân nặng lý tưởng (Traub–Johnson), cân nặng hiệu chỉnh khi thừa cân, dịch duy trì (Holliday–Segar), tình trạng dinh dưỡng theo z-score BMI/tuổi của WHO (2006 đến 5 tuổi, 2007 từ 5–19 tuổi), cân nặng hiệu chỉnh theo BMI 50th (BMI trung vị WHO × chiều cao²). Không lưu số liệu. Công thức ở `pha-thuoc/tinh.js`; bảng WHO ở `du-lieu/who-bmi.js`, tạo bằng `python -I tao-du-lieu/tao-who-bmi.py <thư mục 6 file Excel WHO> du-lieu/who-bmi.js` (link tải ở đầu script).
- Kiểm thử: `tao-du-lieu/kiem-thu-thuoc.html` (công thức + dữ liệu).

### Dữ liệu thuốc

`du-lieu/thuoc.js` tạo bằng `tao-du-lieu/tao-thuoc.py` từ hai bảng Google Sheets của khoa Dược mà trang
https://caoquocviet7.github.io/Huong-dan-su-dung-thuoc/ đọc (tab RAW: pha – bảo quản; bảng liều kháng sinh nhi).
Đây là **bản chép có sửa**, không tự cập nhật theo bảng gốc. Script ghi rõ từng chỗ sửa (`SUA_THUOC`, `SUA_LIEU`), mục liều bổ sung (`LIEU_BO_SUNG`, hiện nhãn "bổ sung – chưa duyệt") và tự dừng nếu bảng gốc đổi làm chỗ sửa không còn khớp:

```
python -I tao-du-lieu/tao-thuoc.py <bang-pha.xlsx> <bang-lieu.csv> du-lieu/thuoc.js
```

(đường tải hai bảng ghi ở đầu script; tải vào thư mục tạm, không đưa lên kho.)

Chữ viết tắt thống nhất theo bảng pha của khoa Dược: **TTM = tiêm tĩnh mạch, Tr.TM = truyền tĩnh mạch**. Bảng liều gốc viết TTM = truyền, TMC = tiêm TM chậm; script tự đổi.

## Xếp lịch làm việc tuần (`lich-tuan/`)

- `lich-tuan/xep.js`: dữ liệu mặc định (bác sĩ, nút ký hiệu, khoa, số bác sĩ mỗi buổi), tuần mẫu 23–29/11/2026, bộ xếp lịch và phần kiểm tra quy tắc – không đụng giao diện, chạy được bằng node.
- `lich-tuan/index.html`: bảng lịch, hộp chọn ô, cài đặt, in, tải ảnh, sao lưu.
- Mỗi ô `{a: sáng, b: chiều, t: ghi thêm, ga/gb: 1 = người dùng tự chọn}`. Máy chỉ xếp các buổi chưa tự chọn của bác sĩ có mức khám (TK) và không để "cố định".
- Quy tắc nằm ở hai nơi: cài đặt từng bác sĩ (mức khám, chỉ đúng mức, cố định, số buổi phòng khám, X, ra trực, ngày ra trực cố định, tăng cường) và điểm phạt `W` trong `danhGia()`. Đổi quy tắc thì sửa `danhGia()` rồi chạy `tao-du-lieu/kiem-thu-lich.html` (bộ kiểm trong trang đó viết lại từ quy tắc của bác sĩ, phải sửa theo).
- Bác sĩ theo thời gian: `tu` (vào khoa), `den` (rời khoa), `coDinhTu`/`coDinhDen` (việc cố định có thời hạn, vd đi học H). Tuần nào chỉ hiện bác sĩ có mặt tuần đó (`bsTrongTuan`); ngày đi học/rời khoa thì máy không xếp; ít ngày làm thì số buổi phòng khám, X, RT tự giảm.
- Điều kiện thêm (Cài đặt): `cd.dk` cho từng bác sĩ (không xếp / hạn chế / ưu tiên / luôn xếp một việc vào thứ, buổi, có thể giới hạn từ ngày – đến ngày) và `cd.dkBuoi` (ít nhất / nhiều nhất bao nhiêu bác sĩ làm một việc trong một buổi). Bộ xếp và phần kiểm tra đều dùng.

### Nối Supabase (dùng chung, có tài khoản)

- `lich-tuan/supabase/thiet-lap.sql`: bảng `nhan_su` (vai trò `admin` quản trị, `xep` xếp lịch, `xem` chỉ xem), `cai_dat` (một dòng), `lich_tuan` (mỗi tuần một dòng), RLS, trigger tăng `phien_ban`.
- `lich-tuan/supabase/tai-khoan/index.ts`: Edge Function `tai-khoan` (tạo, sửa vai trò, khóa, xóa tài khoản, đặt lại mật khẩu – chỉ quản trị viên; ai cũng tự đổi mật khẩu). Triển khai với **Verify JWT tắt** (hàm tự xác thực).
- Dự án đang dùng: `lich-tuan-cap-cuu` (`xuiuwaigjqjoumutjlkf.supabase.co`, Singapore, gói miễn phí), đã tắt tự đăng ký. `lich-tuan/supabase/thu-phan-quyen.sql`: thử phân quyền trên cơ sở dữ liệu thật rồi tự hủy.
- `lich-tuan/may-chu.js`: `MAY_CHU = {url, key}` – địa chỉ dự án và khóa **công khai** `sb_publishable_…`. Điền vào thì trang bắt đăng nhập, đọc/ghi lịch trên máy chủ: mỗi tuần lưu kèm `phien_ban=eq.N`, máy nào lưu sau sẽ được báo tải lại thay vì ghi đè; 30 giây dò thay đổi một lần.
- Đăng nhập bằng mã (vd `khoa`) → địa chỉ nội bộ `khoa@lichcapcuu.invalid` (không gửi thư). Mật khẩu ban đầu do trang tạo ngẫu nhiên trên máy quản trị viên, chỉ hiện một lần, bắt đổi ở lần đăng nhập đầu.
- Cài đặt lần đầu: chạy `thiet-lap.sql` trong SQL Editor → tạo Edge Function `tai-khoan` → tạo tài khoản quản trị (Authentication → Users → Add user, `hoan@lichcapcuu.invalid`, Auto Confirm) rồi chạy lệnh `insert` ở cuối `thiet-lap.sql` → điền `MAY_CHU` → quản trị viên đăng nhập (lần đầu trang tự đưa cài đặt mặc định và tuần mẫu 23/11 lên) → mục **Tài khoản** tạo cho các bác sĩ.
- Thử trên máy: đặt `localStorage['capcuu.lichTuan.mayChuThu'] = '{"url":"http://127.0.0.1:8772","key":"…"}'` để trỏ trang sang máy chủ giả lập (không nằm trong kho).

## Khám sức khỏe dịch vụ (`kham-suc-khoe/`)

- `kham-suc-khoe/tach.js`: tách họ tên, mã người bệnh, ngày sinh, ngày khám, số phiếu từ chữ đọc được trên phiếu thu (dò theo chữ "tên người bệnh", "Mã", "Ngày sinh", "Ngày … tháng … năm …", "Số phiếu" trên bản không dấu; nhãn in mờ ở mép phiếu hay bị đọc sai nên có cách lấy dự phòng); đọc file Excel danh sách cũ; so trùng. Chạy được bằng node. Kiểm thử: `tao-du-lieu/kiem-thu-ksk.html`.
- `kham-suc-khoe/index.html`: đọc chữ bằng Tesseract.js 5.1.1 (tiếng Việt) ngay trong trình duyệt, ảnh không gửi đi; danh sách theo tháng, bảng số ca, Excel (SheetJS 0.20.3), in.
- Dùng chung `lich-tuan/may-chu.js` (đăng nhập, phiên, `MC.api`) nên một lần đăng nhập dùng được cả hai công cụ.
- Máy chủ: chạy `kham-suc-khoe/supabase/thiet-lap.sql` sau `lich-tuan/supabase/thiet-lap.sql`; thử phân quyền bằng `kham-suc-khoe/supabase/thu-phan-quyen.sql` (tự hủy). Quyền theo `nhan_su.ksk` ('' / 'xem' / 'nhap' = thêm, sửa), quản trị viên chọn ở mục Tài khoản của trang Lịch tuần. Xóa: chỉ quản trị viên và người có vai trò `xep` (xếp lịch) đang có quyền xem hoặc nhập mục này.
- Thông tin người bệnh (tên, mã, ngày sinh của trẻ; từ bản 1.7 không nhập địa chỉ nữa, cột `dia_chi` cũ vẫn giữ dữ liệu đã nhập) chỉ nằm trên Supabase sau đăng nhập; không đưa ảnh phiếu hay danh sách thật vào kho.

## Tính % thời gian chuyên môn (`cham-cong/`)

### Sửa quy tắc từ bản 2.3

Mở **Chấm công → Sửa quy tắc** bằng tài khoản quản trị hoặc tài khoản có quyền sửa. Nạp PDF và mẫu Excel trước để đối chiếu số liệu từng người. Quy tắc được lưu theo mẫu đang chọn.

- **Ký hiệu theo ngày** cho phép đặt giờ, bỏ cuối tuần và bỏ ngày lễ cho riêng một người. Nếu chỉ đặt TN bằng 6 giờ cho một người, các ký hiệu khác của người này vẫn theo quy tắc chung. TN của người khác không đổi.
- **Công thức theo cột** tính sau khi cộng giờ của tháng. Chọn cột G–R ở mẫu bệnh viện hoặc G–N ở mẫu cũ. Có thể cộng, trừ, nhân, chia với số nhập tay hoặc với một cột khác. Quy tắc riêng thay công thức chung cùng cột cho đúng người. Họ tên phải khớp đầy đủ và có dấu. Khi trùng tên, hãy phân biệt hai người trước khi áp dụng.
- Cột kết quả xuất hiện trong chính công thức của nó sẽ dùng giá trị ban đầu. Các cột khác dùng giá trị đã tính. Tỷ lệ 50% tương ứng 0,5. Q và R mặc định tương ứng 1 nếu đạt và 0 nếu không đạt. Khi chỉ đặt K ở mẫu mới, công thức đó có thể đọc J ban đầu, rồi J cuối cùng bằng K + L. Nếu đặt cả J và K, hai kết quả phải khớp với L.
- Khi quy tắc thay một ô có công thức, **Tải bản tùy chỉnh** ghi số vào ô đã chọn. **Tải bản theo mẫu** giữ công thức Excel gốc. Với mẫu cũ, tỷ lệ xem nhanh M mặc định là N/G, có thể khác công thức M trong file của đơn vị. Giữ bản gốc để dùng cho lần sau.
- PDF và Excel ở trên máy người dùng. Người được quyền xem quy tắc chấm công có thể thấy họ tên đã lưu trong ngoại lệ. Không đưa file thật, họ tên hoặc quy tắc nội bộ vào GitHub.

Máy chủ đã có hai bảng chỉ cần chạy phần từ `-- BẮT ĐẦU NÂNG CẤP 2.3` đến hết trong [SQL chấm công](cham-cong/supabase/thiet-lap.sql). Hai bảng tiếp tục kiểm tra phiên bản. Dữ liệu `moRong` lưu ở dòng đầu tiên, gồm phiên bản định dạng, công thức và ký hiệu riêng. Trang cũ thiếu phần này sẽ bị từ chối khi ghi đè lên quy tắc mới. Sau nâng cấp, tải lại các trang đang mở.

Kiểm thử công thức bằng `node --test tao-du-lieu/kiem-thu-quy-tac/*.cjs`.

### Cách đọc bảng chấm công và mẫu Excel

Theo công văn 9072/BYT-TCCB (bảng thống kê phụ cấp ưu đãi nghề theo NĐ 350). Từ bản 1.9 phải đăng nhập (cùng tài khoản Lịch làm việc tuần) và được cấp quyền `nhan_su.cc` ('dung' = dùng, 'sua' = dùng + sửa quy tắc; quản trị viên luôn sửa được) ở mục Tài khoản. Người dùng chọn 2 file, mọi việc làm trên máy:

- File PDF bảng chấm công (Mẫu C01a-HD, có lớp chữ): đọc bằng pdf.js 3.11.174 (cdnjs, tải khi chọn file). `cham-cong/tinh.js` (`CC.docBang`) xếp chữ theo vị trí: hàng số ngày 01…31 cho tâm từng cột ngày; số TT ở cột trái là mốc từng dòng người, chữ khác ở cột trái (". HỢP ĐỒNG…", "Ký hiệu chấm công") là hết dòng; ghép các mẩu chữ (pdf.js tách ở ký tự có dấu, ô xuống dòng như "-/H/T" + "D").
- Mẫu cũ tính N/G. Quy tắc giờ là danh sách dòng `{ky: 'TN, +, Tr', gio: {N: 8}}` (các cột N, L, J, H, I, K; ký hiệu so không phân biệt hoa thường, dấu); thêm `boT7CN: true` thì ngày thứ 7, chủ nhật ghi ký hiệu đó không tính giờ (TS; thứ tính theo tháng/năm đầu bảng chấm công). Lưu trên máy chủ ở bảng `cc_quy_tac` (một dòng, lưu kèm `phien_ban` để hai máy không ghi đè nhau; SQL ở `cham-cong/supabase/thiet-lap.sql`, thử quyền bằng `thu-phan-quyen.sql`); máy chủ chưa có thì dùng `CC.MAC_DINH`. `CC.lapBang` kiểm ký hiệu trùng, giờ 0–24, cả khi tải về. Ký hiệu chưa có quy tắc thì không tính và được liệt kê.
- File Excel mẫu cũ dùng `cham-cong/excel.js` (`XL`) mở bằng JSZip 3.10.1, tìm trang có hàng mã cột "(A)…(N)" và cột "Họ và tên", dòng người = các dòng có STT là số. Ghép tên (không phân biệt dấu cách, cách gõ dấu; không khớp thì so không dấu). Điền bằng cách sửa thẳng XML của trang đó: chỉ đổi giá trị các ô H, I, J, K, L, N; ô có công thức không đụng; bỏ giá trị cũ lưu sẵn của ô công thức và bật `fullCalcOnLoad` để Excel tính lại khi mở. Định dạng, ô gộp, trang khác giữ nguyên.
- Mẫu mới NĐ 350 được tự nhận diện hoặc chọn thủ công. Ký hiệu tính giờ trực H và tổng giờ J. Khi xuất, ứng dụng ghi giá trị số K bằng tổng giờ J trừ L. Ô J của file giữ công thức K+L do bệnh viện đặt sẵn. M tính K/J, N tính L/J và cả hai trả 0 khi mẫu số bằng 0. File theo bản mẫu trước có N = L/K vẫn được nhận, xem trước và xuất theo đúng công thức trong file đó (`bang.nTheo`). Nếu toàn bộ cột tên trống, phần mềm điền tên theo thứ tự PDF và thêm dòng khi cần.
- Lịch học .xlsx là đầu vào tùy chọn của mẫu mới. Cột A là tên, cột có tiêu đề “Tháng 1” đến “Tháng 12” chứa số tiết. Đối chiếu tháng và tên từng người, mỗi tiết tính 4 giờ. Lịch có thể gộp nhiều khoa, chỉ ghép người có dòng trong mẫu Excel (`Hoc.doiChieu`), tên khác tự bỏ qua và tên gần giống chỉ được gợi ý. Với người đã ghép, ô số tiết trống ghi 0 vào L. Nếu không chọn lịch học hoặc không ghép người đó, giữ nguyên L. Các mục cần kiểm tra không khóa việc tải. Người có lỗi tính giờ, như L vượt J, được giữ nguyên dòng để điền tay.
- Mỗi dòng quy tắc có hai tùy chọn độc lập `boT7CN` và `boLe`. Ngày được nhận diện theo tiêu đề tháng, năm và cột ngày trong PDF. Lịch lễ 2026 và 2027 theo ngày nghỉ lễ của khối công lập, tách khỏi ngày nghỉ bù và hoán đổi. Khi dùng tùy chọn bỏ lễ với năm chưa có lịch hoặc PDF thiếu tháng, năm, ứng dụng chặn xuất để tránh tính sai. Cần đối chiếu thông báo mới cho từng năm trước khi bổ sung vào `cham-cong/tinh.js`.
- Kiểm thử: `tao-du-lieu/kiem-thu-cc.html` (cần mạng để tải JSZip). File chấm công, bảng thống kê thật có tên nhân viên: không đưa vào kho.

## Thêm công cụ mới

1. Tạo thư mục `<ten-cong-cu>/index.html`, chép phần đầu của `tra-icd/index.html` (dùng `../chung/khung.css`, `../chung/khung.js`, `<body data-goc="../" data-cong-cu="<ten-cong-cu>">`, `<header id="dau">`, `<footer id="cuoi">`).
2. Thêm một dòng vào `CONG_CU` trong `chung/khung.js`. Khai báo quyền trong `duocVao`. Với công cụ nội bộ, dùng `vaoCongCu` trước khi tải dữ liệu và thiết lập quyền tương ứng trên máy chủ.
3. Dữ liệu dùng chung (vd danh mục ICD) để ở `du-lieu/`, công cụ khác nạp lại được.

## Cấu trúc

```
index.html            trang các công cụ
tra-icd/index.html    công cụ tra mã ICD-10
pha-thuoc/            công cụ pha thuốc, liều kháng sinh nhi, tính chỉ số (tinh.js)
kham-suc-khoe/        khám sức khỏe dịch vụ (tach.js = tách trường, index.html = giao diện, supabase/ = SQL)
cham-cong/            tính % thời gian chuyên môn (tinh.js = đọc bảng chấm công, tính giờ; excel.js = đọc/điền file Excel; supabase/ = SQL quyền, bảng quy tắc)
lich-tuan/            xếp lịch làm việc tuần (xep.js = tính toán, index.html = giao diện, may-chu.js = nối Supabase, supabase/ = SQL + Edge Function)
chung/                đầu trang, chân trang, kiểu chữ/màu, logo
du-lieu/icd10.js      danh mục ICD-10 (tạo tự động)
du-lieu/thuoc.js      danh mục thuốc tiêm truyền + liều trẻ em (tạo tự động)
du-lieu/who-bmi.js    bảng BMI theo tuổi của WHO 0–19 tuổi (tạo tự động)
tao-du-lieu/          script tạo dữ liệu, trang kiểm thử
```

Logo thuộc Bệnh viện Nhi Đồng Đồng Nai (lấy từ trang chính thức benhviennhidongnai.org.vn). Công cụ hỗ trợ tra cứu, không thay thế quy định chuyên môn và mã hóa chính thức.
