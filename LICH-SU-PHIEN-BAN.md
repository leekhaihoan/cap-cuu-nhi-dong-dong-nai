# Lịch sử phiên bản

Mỗi lần phát hành: đổi `PHIEN_BAN`/`NGAY_PHIEN_BAN` trong `chung/khung.js` → thêm mục vào file này → commit → gắn nhãn git `v<số>`.
Bản sao nguyên vẹn của từng bản: tải theo nhãn trên GitHub (mục Tags), và một bản trong thư mục `phien-ban/<số>/` trên máy (không đưa lên mạng).

## 2.9 – 31/12/2026

- Sổ chỉ tiêu Y6 chia hai mục, bắt buộc và cộng điểm, ở phần tạo chỉ tiêu, bảng chung, sổ của sinh viên và tờ A4. Chỉ tiêu đã có thuộc mục bắt buộc cho đến khi quản trị viên đổi. Mục cộng điểm có số điểm mỗi lượt và tổng điểm.
- Nút xem tờ A4 đổi tên thành Xem phiếu chỉ tiêu. Sinh viên xem được phiếu của mình với tên và giờ ký, không có nét ký.
- Nâng cấp máy chủ bằng `thuc-tap-y6/supabase/thiet-lap.sql` trước khi đưa trang lên.

## 2.8 – 29/12/2026

- Chấm công: lịch học có thể gộp nhiều khoa. Chỉ lấy giờ của người có tên trong file Excel mẫu, tên khác tự bỏ qua. Tên rút gọn, khác dấu hoặc gần giống được đưa lên đầu bảng để xem lại. Bỏ ô xác nhận trước khi tải.
- Các mục cần kiểm tra chỉ còn là lời nhắc, luôn tải được file Excel. Người có lỗi tính giờ (ví dụ giờ học lớn hơn tổng giờ) được giữ nguyên dòng trong file để điền tay, những người khác vẫn được điền.

## 2.7.1 – 29/12/2026

- Chấm công: nút tải Excel không còn bị khóa im lặng với con trỏ quay vòng. Khi chưa đủ điều kiện, trang ghi rõ lý do ngay dưới nút và có liên kết đến chỗ cần xử lý. Các điều kiện kiểm tra trước khi tải giữ nguyên.

## 2.7 – 28/12/2026

- Mục Sắp tới của Y6 chỉ hiện ngày trình bệnh án, trình chuyên đề và thi. Trực đêm chỉ báo cho sinh viên trong ngày trực.
- Bảng chỉ tiêu gộp cả đợt vào một bảng, mỗi chỉ tiêu một cột, không chia theo nhóm A, B, C.
- Thêm trang Hướng dẫn cho sinh viên, có bản mẫu để quản trị viên sửa và lưu.
- Nâng cấp máy chủ bằng `thuc-tap-y6/supabase/thiet-lap.sql` trước khi đưa trang lên.

## 2.6 – 28/12/2026

- Lịch học và trực của Y6 còn hai hàng **Lịch học** và **Trực đêm**, bảy cột từ thứ Hai đến Chủ nhật. Quản trị viên bấm vào ô để chọn trình bệnh án, trình chuyên đề, thi, hoặc gõ tên sinh viên trực. Người khác chỉ xem.
- Thêm ghi chú giờ thực tập mặc định tại khoa. Bỏ lọc loại ca, xếp nhanh và thêm ca. Ca điểm danh đã lập được giữ nguyên.
- Điểm danh buổi sáng bằng một mã QR chung mỗi ngày, không cần xếp ca. Mã đổi sau 20 giây. Quản trị viên xem giờ quét của từng em theo ngày. Lý do khi sửa điểm danh tự gõ, không bắt buộc. Trang Ca hôm nay đổi tên thành Ngày hôm nay. Thẻ của sinh viên hiện tên, trạng thái điểm danh và lịch riêng trong ngày.
- Sổ chỉ tiêu do quản trị viên tự đặt tên và số lượng, không còn chỉ tiêu có sẵn. Bỏ mục điều chỉnh chỉ tiêu của đợt và đối chiếu từng sáng. Bảy mặt bệnh đặt sẵn bị gỡ ở đợt chưa có nhật ký.
- Bác sĩ hoặc điều dưỡng ký xác nhận từng chỉ tiêu ngay trên điện thoại của sinh viên. Quản trị viên xem, in cả sổ trên tờ A4 kèm chữ ký và hủy được chữ ký nghi giả. Bỏ tab Nhật ký khám, dữ liệu cũ vẫn giữ và lượt đã duyệt vẫn được tính.
- Đợt mới tự lấy lại chỉ tiêu đã lưu gần nhất. Thêm xóa đợt thực tập trong Thiết lập đợt.
- Nâng cấp máy chủ bằng `thuc-tap-y6/supabase/thiet-lap.sql` trước khi đưa trang lên.

## 2.5 – 28/12/2026

- Chấm công nhận mẫu thống kê mới của bệnh viện (tháng 11/2026, Khoa Khám Bệnh và Khoa Cấp Cứu). Cột N tính L/J thay cho L/K. Bản 2.4 từ chối các file này.
- File theo mẫu trước có N = L/K vẫn dùng được. Bảng xem trước và tên cột theo đúng công thức của file đang mở.

## 2.4 – 26/12/2026

- Làm rõ thao tác chỉnh sửa, khóa và xóa tài khoản. Quản trị viên có thể đổi tên hiển thị của tài khoản quản trị. Bổ sung nút mắt ở cả ba ô mật khẩu.
- Quản trị viên chọn công cụ dành cho khách. Giữ mặc định ICD-10 và tra thuốc. Tùy chọn lịch khám công khai chỉ hiển thị buổi có phân công trong tuần, không công khai lịch nội bộ.
- Thực tập Y6 có trang Ca hôm nay, lịch tuần, bảng chỉ tiêu theo mặt bệnh và duyệt nhật ký trên điện thoại. Cho phép sửa đợt, phân nhiều nhóm và tổ cho một bác sĩ, lưu mẫu đợt mới.
- Nâng cấp máy chủ theo thứ tự `thuc-tap-y6/supabase/thiet-lap.sql` và `lich-tuan/supabase/khach-v24.sql`. Giữ dữ liệu học tập và quyền các đợt cũ.

## 2.3 – 25/12/2026

- Đặt công thức với số hoặc cột, áp dụng chung hoặc theo tên, xem trước thay đổi và đặt ngoại lệ theo từng ký hiệu.
- Bản theo mẫu giữ công thức Excel gốc. Khi thay ô có công thức, có thể tải thêm bản tùy chỉnh.
- Hai bảng quy tắc trên Supabase chặn trang cũ ghi mất công thức và ngoại lệ. Giữ nguyên quyền truy cập và dữ liệu đã lưu.

## 2.2 – 25/12/2026

- Thêm **Thực tập Y6** cho quản trị viên, bác sĩ hướng dẫn và sinh viên được phân công. Mỗi đợt có danh sách và thời hạn riêng.
- Tạo một hoặc nhiều tài khoản từ danh sách dán vào, phân nhóm học và tổ trực. Tài khoản sinh viên bị giới hạn ở máy chủ. Khi tạo hàng loạt nhân viên trên CSDL mới, bỏ trống quyền lịch sẽ không cấp quyền xem.
- Xếp và kiểm tra ca sáng, trực học, điểm danh QR đổi sau 60 giây, xác nhận chuyên cần, nhật ký khám có duyệt và 14 chỉ tiêu điều chỉnh theo đợt.
- Hướng dẫn cài đặt và kiểm thử ở [Thực tập Y6](thuc-tap-y6/README.md).

## 2.1 – 25/12/2026

- Tính giờ theo từng ký hiệu với hai lựa chọn độc lập **Bỏ T7, CN** và **Bỏ ngày lễ**. Lịch 2026 và 2027 dùng tháng, năm trong PDF, không tự loại ngày nghỉ bù hay ngày hoán đổi.
- Mẫu mới nhận thêm bảng Excel số tiết học tại bệnh viện. Đối chiếu tên trước khi điền L, mỗi tiết 4 giờ và ô trống tính 0 giờ. Không chọn bảng học thì giữ nguyên L.
- Ứng dụng lấy tổng giờ J từ chấm công và ghi số giờ K bằng J trừ L. File nộp giữ các công thức J = K + L, M = K/J và N = L/K.

## 2.0 – 25/12/2026

- Trang đăng nhập chung, chế độ khách chỉ có tra mã ICD-10 và tra thuốc. Kiểm tra quyền cả khi mở liên kết trực tiếp.
- Quản lý tài khoản từ trang chủ, cấp riêng quyền lịch tuần, khám sức khỏe và chấm công. Giữ lối tắt từ lịch cho quản trị viên.
- Tính giờ theo mẫu cũ hoặc mẫu NĐ 350. Mẫu mới ghi H, K và giữ nguyên công thức N = L/K. Có thể đối chiếu từng ngày trước khi xuất Excel.

## 1.9 – 15/12/2026

**Có gì mới (Tính % thời gian chuyên môn), theo yêu cầu 15/12/2026:** tùy chỉnh quy tắc tính giờ theo ký hiệu, và giới hạn người dùng theo tài khoản.

- **Phải đăng nhập** (cùng tài khoản với Lịch làm việc tuần, Khám sức khỏe) và được cấp quyền. Quản trị viên cấp ở mục **Tài khoản** của trang Lịch tuần, cột mới **Tính % chuyên môn**: Không / **Dùng** (đọc bảng chấm công, điền Excel, xem quy tắc) / **Sửa quy tắc**. Quản trị viên luôn sửa được; mặc định mọi tài khoản khác là Không. Tạo tài khoản hàng loạt: thêm trường thứ 5 (`dung`, `sua`).
- Mục **Quy tắc tính giờ theo ký hiệu** (cuối trang): người có quyền sửa bấm **Sửa quy tắc** → mỗi dòng là các ký hiệu (cách nhau dấu phẩy) và số giờ cho từng cột N, L, J, H, I, K; thêm, xóa dòng, **Lấy lại quy tắc mặc định**, **Lưu quy tắc**. Máy báo ký hiệu trùng ở hai dòng, giờ không phải số hoặc ngoài 0–24. Lưu xong bảng kết quả đang mở tự tính lại.
- Quy tắc lưu trên máy chủ của khoa (một bản chung cho mọi người). Hai máy cùng sửa: máy lưu sau không ghi đè mà được báo tải bản mới. Chưa ai sửa thì dùng đúng quy tắc của bản 1.8.
- Đăng xuất thì bỏ luôn hai file và kết quả đang mở trên máy đó. Hai file vẫn chỉ đọc trên máy, không gửi lên.
- **Quy tắc mặc định sửa thêm** (bác sĩ yêu cầu 15/12/2026, trước khi đẩy): **CT** không tính giờ, không điền; **TS** không tính ngày thứ 7, chủ nhật; thêm **RT/-/TD** = 4 giờ J + 8 giờ N; **H/TD** đổi thành 8 giờ L + 8 giờ N (-/H/TD giữ 4 giờ L + 8 giờ N). Khung sửa quy tắc có thêm ô **Bỏ T7, CN** cho từng dòng (thứ trong tuần tính theo tháng/năm ghi ở đầu bảng chấm công; không đọc được tháng/năm thì vẫn tính mọi ngày và nhắc đỏ).
- **Máy chủ:** cột `cc` trong `nhan_su`, bảng `cc_quy_tac`, hàm `private.quyen_cc()` (`cham-cong/supabase/thiet-lap.sql`); hàm `tai-khoan` nhận thêm `cc`. Trang đăng nhập dùng chung (`lich-tuan/may-chu.js`) đọc `nhan_su?select=*` để thêm cột quyền không làm hỏng trang cũ.

**Đã thử:** 39/39 phép thử `tao-du-lieu/kiem-thu-cc.html` (phép mới: quy tắc mặc định, quy tắc tự đặt có giờ thập phân và ký hiệu có dấu, báo lỗi, dữ liệu hỏng từ máy chủ, CT, RT/-/TD, H/TD, TS bỏ thứ 7/chủ nhật, không rõ tháng/năm, cờ Bỏ T7, CN đọc từ máy chủ). Với máy chủ giả lập: tạo 3 tài khoản Dùng / Sửa quy tắc / Không ở mục Tài khoản, đổi quyền bằng ô chọn; người Không bị chặn (vẫn giữ đăng nhập), người Dùng không thấy nút sửa và máy chủ từ chối sửa/thêm, người Sửa quy tắc lưu được; hai máy cùng sửa; lấy lại mặc định; bắt đổi mật khẩu lần đầu; đăng xuất xóa file đang mở. File thật tháng 11 (chỉ trên máy): với quy tắc bản đầu giống hệt bản 1.8 (28 người, 27 được điền, 24 đạt); đổi quy tắc H thì bảng tự tính lại. Với quy tắc mặc định đã sửa: vẫn 24 đạt; 2 người có TS bớt 7 và 6 ngày thứ 7/chủ nhật (cột I 240 → 184, 152 → 104 giờ); 1 người có 2 ngày H/TD thêm 8 giờ L; tháng 11 không có CT, RT/-/TD. Bỏ/đánh lại ô Bỏ T7, CN của dòng Ts rồi lưu: tính lại đúng, máy chủ giả lập giữ đúng cờ. Khổ 1280 và 375 px.

**Máy chủ thật (15/12/2026):** đã chạy `cham-cong/supabase/thiet-lap.sql`; `thu-phan-quyen.sql` (tự hủy) đúng hết: quyền sai bị chặn, người Dùng không thêm/sửa được, người Sửa quy tắc thêm và sửa được (phiên bản tăng, sửa theo phiên bản cũ không ghi đè), quy tắc không phải danh sách bị chặn, tự cấp quyền bị chặn, người không có quyền và người bị khóa không đọc/sửa được, quản trị viên sửa được, chưa đăng nhập bị chặn. Sau đó: không còn tài khoản thử, chưa có quy tắc nào (trang dùng quy tắc mặc định), chưa ai ngoài quản trị viên có quyền. Triển khai lại hàm `tai-khoan` (mã khớp file, Verify JWT vẫn tắt). Kiểm từ ngoài: chưa đăng nhập bị chặn ở `cc_quy_tac`, `nhan_su` và hàm tài khoản.

## 1.8 – 15/12/2026

**Có gì mới:** công cụ **Tính % thời gian chuyên môn** (`cham-cong/`) theo công văn 9072/BYT-TCCB, bác sĩ yêu cầu 15/12/2026.

- Chọn file PDF bảng chấm công (Mẫu C01a-HD) và file Excel bảng thống kê; máy đọc ký hiệu từng ngày, cộng giờ theo quy tắc rồi điền vào các cột (N) chuyên môn, (L) học tập/công tác, (J) ra trực/nghỉ bù, (H) phép năm, (I) ốm/thai sản, (K) không lương; tải về file Excel đã điền. Không đụng ô có công thức; Excel tự tính lại tỷ lệ, kết quả 50% khi mở.
- Quy tắc: TN, +, Tr, TD, TN/TD 8 giờ N; H 8 giờ L; -/H, H/- 4 N + 4 L; NL, -/ không tính; RT 8 giờ J; -/RT, RT/- 4 N + 4 J; P 8 giờ H; -/P, P/- 4 N + 4 H; Ts, Vs, CÔ, O, DS 8 giờ I; No 8 giờ K; O/-, -/O 4 N + 4 I. Ngày có trực ghép (bác sĩ chọn khi gặp trong bảng tháng 11): H/TD, -/H/TD 4 giờ L + 8 giờ N; RT/TD 8 giờ J + 8 giờ N; P/TD 8 giờ H + 8 giờ N.
- Trang báo: ký hiệu chưa có quy tắc (không tính), người có trong bảng chấm công mà không có trong Excel và ngược lại, tháng của 2 file khác nhau. Bảng xem trước có tỷ lệ N ÷ G.
- Hai file chỉ đọc trên máy đang dùng, không gửi đi, không lưu.

**Đã thử:** 32/32 phép thử `tao-du-lieu/kiem-thu-cc.html` (dữ liệu dựng theo vị trí chữ của file thật, tên giả; dựng file .xlsx nhỏ để thử điền). Chạy với file thật tháng 11/2026 của khoa (chỉ trên máy, không đưa vào kho): đọc đủ 28 người, đối chiếu tay vài dòng khớp; 27/27 người trong Excel ghép được tên (1 người có trong bảng chấm công nhưng không có dòng trong Excel); file tạo ra mở bằng openpyxl không khác file gốc ngoài 162 ô được điền (224 ô công thức, định dạng, ô gộp giữ nguyên). Khổ 1280 và 375 px. **Chưa mở thử bằng Microsoft Excel thật** (máy thử không có Excel).

## 1.7.1 – 03/12/2026

**Sửa lỗi (Khám sức khỏe dịch vụ):** khoa báo chụp phiếu "không đọc được Mã với ngày sinh".

- **Nguyên nhân:** Mã và Ngày sinh in ở nửa phải dòng họ tên. Phiếu cong làm nửa phải dòng lệch xuống, chữ nhỏ, nên khi đọc cả phiếu máy đọc sai ("Mã:26098274" thành "n0: nên") hoặc ghép ngày sinh vào dòng địa chỉ ("129/07/2026").
- **Sửa:** sau lần đọc cả phiếu, trang tìm dòng "tên người bệnh", cắt vùng từ sau tên tới mép phải (cao hơn, thấp hơn dòng để bù phiếu cong) **từ ảnh gốc**, phóng cho rộng khoảng 2000 px, đọc lại ở chế độ "chữ rời" (Tesseract psm 11), rồi lấy Mã, Ngày sinh từ lần đọc lại này (ưu tiên hơn lần đầu; đọc lại ra rác thì giữ lần đầu). Xong trả máy đọc về chế độ mặc định. Mỗi ảnh lâu thêm khoảng 1 giây trên máy tính. Mã nguồn: `KSK.vungDongTen`, `KSK.boSung` (`kham-suc-khoe/tach.js`), `docLaiMa`, `catVung` (`kham-suc-khoe/index.html`).

**Đã thử:** 30/30 phép thử `tao-du-lieu/kiem-thu-ksk.html` (5 phép mới); đọc 2 ảnh phiếu thật bác sĩ gửi bằng đúng hàm của trang (ảnh chỉ trên máy, đã xóa bản chép): phiếu 03/12 trước ra thiếu cả Mã lẫn Ngày sinh, nay đúng cả hai ("26098274", "20/07/2026"); phiếu 30/11 vẫn đúng đủ trường; lần đọc ảnh sau vẫn ở chế độ mặc định. Chưa thử trên iPhone thật (máy yếu hơn thì lâu hơn).

## 1.7 – 03/12/2026

**Có gì mới (Khám sức khỏe dịch vụ), theo yêu cầu 03/12/2026:** bỏ cột **Địa chỉ**, thay bằng cột **Mã** (mã người bệnh in trên phiếu thu, vd "Mã:26098274") đặt giữa Họ và tên và Ngày sinh.

- Danh sách, bản in, hộp nhập/sửa, xem trước khi nhập Excel, file Excel xuất ra: cột Mã thay cột Địa chỉ. Ô Mã chỉ giữ chữ số.
- Chụp phiếu: máy điền mã sau chữ "Mã" ở dòng họ tên (cả khi "Mã:" bị đọc thành "M3…", "Mãs…"; mất chữ "Mã" thì lấy số 8 chữ số trên dòng họ tên). Thiếu mã thì báo như các trường khác. Bỏ phần tách địa chỉ.
- Nhập file Excel cũ: đọc cột "Mã" nếu có; cột địa chỉ bỏ qua.
- **Máy chủ:** thêm cột `ma_bn` (chỉ chữ số, mặc định rỗng) vào bảng `kham_suc_khoe` – lệnh ở `kham-suc-khoe/supabase/thiet-lap.sql`, chạy được nhiều lần. **Đã chạy trên dự án thật ngày 03/12/2026** (trước khi đẩy trang); `kham-suc-khoe/supabase/thu-phan-quyen.sql` (tự hủy, thêm phép thử mã) cho kết quả đúng: người nhập lưu được mã, mã có chữ bị chặn, các quyền xem/sửa/xóa như cũ; từ ngoài: máy chủ nhận cột `ma_bn`, người chưa đăng nhập vẫn bị chặn. Cột `dia_chi` giữ nguyên để không mất địa chỉ đã nhập trước đó (trang không hiện nữa).

**Đã thử:** 25/25 phép thử `tao-du-lieu/kiem-thu-ksk.html` (mã dính chữ, "M3…", mất chữ "Mã", số điện thoại cuối phiếu không bị lấy làm mã, Excel có/không có cột Mã); trang với máy chủ giả lập: thêm, sửa mã, chữ lẫn trong ô mã bị bỏ, xuất Excel đúng cột; khổ 1280 px.

## 1.6.1 – 03/12/2026

**Sửa lỗi (Khám sức khỏe dịch vụ):** chụp phiếu thu mà không ra họ tên (bác sĩ báo kèm 2 ảnh, 03/12/2026).

- **Nguyên nhân:** máy đọc đúng tên, nhưng các chữ nhãn in nhỏ ở mép trái phiếu ("Họ và", "Địa chỉ", "Ngày sinh") hay bị đọc sai khi phiếu cong hoặc chụp xa ("Họ và" → "=c sẽ", "Họ về"; "Địa chỉ" → "5e cït", "Đẹ chí"). Bộ tách cũ tìm họ tên theo chữ "Họ và tên" nên không thấy. Ngoài ra "Mã" hay bị đọc thành "M3…" làm tên dính số mã.
- **Sửa (`kham-suc-khoe/tach.js`):** tìm họ tên theo "tên người bệnh" (phần này đọc ổn), dừng ở chữ có số hoặc chữ không viết hoa đầu (rác sau tên). Không thấy nhãn ngày sinh thì lấy ngày dạng ngày/tháng/năm đầu tiên trên phiếu (ngày khám in bằng chữ nên không nhầm); ngày bị dính số ("129/07/2026") thì bỏ trống, không đoán. Không thấy nhãn địa chỉ thì lấy dòng ngay dưới dòng họ tên; địa chỉ bỏ phần rác, số tiền, ngày, "Phái" bị đọc dính vào.
- **Nhắc thêm (màu đỏ):** năm trên phiếu bị ngón tay che thì ngày khám tạm lấy năm nay và nhắc; ngày sinh sau ngày khám (vd 2026 đọc thành 2076) hoặc năm khám đọc ra quá cũ/tương lai thì nhắc sửa. Lời nhắc chụp lại ghi rõ: chụp gần, phiếu phẳng, đủ sáng, ngón tay không che chữ.
- Đã thử phóng to ảnh (2560 px), đổi cách lọc ảnh: không ổn định (tốt cho ảnh này, kém cho ảnh kia) nên giữ cách thu ảnh cũ.

**Đã thử:** 23/23 phép thử `tao-du-lieu/kiem-thu-ksk.html` (7 phép mới, chữ rác giống lỗi đọc thật, tên giả); đọc lại 2 ảnh bác sĩ gửi và ảnh phiếu 30/11 trên máy (ảnh không lưu, đã xóa bản chép): cả 3 ra đúng họ tên; ảnh 30/11 vẫn đủ 5 trường. Chưa thử trên iPhone thật.

## 1.6 – 01/12/2026

**Có gì mới (Pha thuốc & liều kháng sinh nhi → khung Tính chỉ số người bệnh):**

- Bỏ ô riêng "Tính diện tích da, eGFR" ở trang các công cụ, vì khung tính đã nằm sẵn trong công cụ Pha thuốc (link cũ `pha-thuoc/#tinh` vẫn mở thẳng khung tính). Mô tả ô Pha thuốc ghi thêm phần tính chỉ số.
- **Tình trạng dinh dưỡng** theo z-score BMI theo tuổi, giới của WHO: Suy dinh dưỡng nặng (< −3), Suy dinh dưỡng (< −2), Bình thường, Dư cân, Béo phì. Đến 5 tuổi (60 tháng) theo chuẩn tăng trưởng WHO 2006: dư cân > +2, béo phì > +3, từ +1 ghi "nguy cơ dư cân"; 5–19 tuổi theo tham chiếu WHO 2007: dư cân > +1, béo phì > +2. Hiện z và số tháng tuổi đã dùng. Ngoài ±3 SD tính z theo cách của WHO. Từ 19 tuổi: nhắc dùng BMI người lớn.
- **Cân nặng hiệu chỉnh theo BMI 50th** = BMI trung vị (M) của WHO theo tuổi, giới × chiều cao (m)²; chỉ cần chiều cao, tuổi, giới.
- Dòng tóm tắt người bệnh trên danh sách thuốc có thêm CN BMI 50th và tình trạng dinh dưỡng (khi không bình thường).
- Bảng WHO (`du-lieu/who-bmi.js`, L-M-S từng tháng tuổi 0–228) tạo bằng `tao-du-lieu/tao-who-bmi.py` từ 6 file Excel của WHO (0–2, 2–5 tuổi chuẩn 2006; 5–19 tuổi tham chiếu 2007); script đối chiếu các cột SD của WHO với số tính lại, lệch thì dừng.

**Hạn chế:** chỉ đánh giá theo BMI/tuổi (gầy còm, dư cân, béo phì), chưa đánh giá thấp còi (chiều cao/tuổi) hay nhẹ cân (cân nặng/tuổi). Tuổi nhập bằng năm tròn (vd "3") được tính là đúng 36 tháng – nhập lẻ (3,5 năm hoặc 42 tháng) thì sát hơn.

**Đã thử:** 47/47 phép thử trong `tao-du-lieu/kiem-thu-thuoc.html` (12 phép mới, số đối chiếu chép từ bảng WHO: trung vị, cột SD2, SD3neg, SD4/SD4neg, ngưỡng từng nhóm tuổi, đổi ngưỡng 60/61 tháng); trang thật: trẻ 10 tuổi dư cân, trẻ 30 tháng bình thường / béo phì / suy dinh dưỡng nặng, thiếu giới, thiếu tuổi, trên 19 tuổi; khổ 1280 và 375 px.

## 1.5 – 30/11/2026

**Có gì mới (Khám sức khỏe dịch vụ):**

- Mỗi dòng của danh sách có nút **Sửa** và **Xóa** ở cuối dòng (trước đây phải bấm vào dòng mới mở được hộp sửa, nút xóa nằm trong hộp). Trên điện thoại, cột nút được ghim bên phải nên không bị khuất khi bảng cuộn ngang. Bản in không có cột này.
- Quyền xóa theo yêu cầu: chỉ **quản trị viên** và người có vai trò **Xếp lịch** (`xep`, chọn ở cột Lịch tuần của mục Tài khoản) được xóa, miễn là có quyền Xem hoặc Nhập ở cột Khám sức khỏe. Người chỉ có quyền Nhập thì thêm và sửa được, không xóa được.
- Máy chủ từ chối xóa thì trang báo rõ (trước đây trang báo "Đã xóa" dù máy chủ không xóa dòng nào).
- Mục Tài khoản (trang Lịch tuần) có dòng giải thích các quyền này.

**Máy chủ:** thay chính sách `xoa ksk` trong `kham-suc-khoe/supabase/thiet-lap.sql` (dùng `private.vai_tro()` của lịch tuần). Đã chạy trên dự án thật ngày 30/11/2026; `kham-suc-khoe/supabase/thu-phan-quyen.sql` (tự hủy) cho kết quả đúng: người nhập không xếp lịch xóa 0 dòng, người xếp lịch chỉ xem xóa được, người xếp lịch không có quyền mục này xóa 0 dòng, quản trị viên xóa được.

**Đã thử:** máy chủ giả lập với 4 tài khoản (quản trị; xếp lịch + xem; nhập; xếp lịch + nhập): nút hiện đúng theo quyền, sửa, xóa từ nút trên dòng và trong hộp, bị từ chối thì báo lỗi; khổ 1280 và 375 px; 16/16 phép thử tách phiếu.

## 1.4.1 – 30/11/2026

**Có gì mới:** đầu mọi trang ghi tác giả "BSCKI. Lê Khải Hoàn" và email liên hệ leekhaihoan@gmail.com (theo yêu cầu). Trên máy tính, dòng này nằm bên phải hàng đầu trang; trên điện thoại, nó xuống một dòng ngay dưới tên khoa. Sửa ở `TAC_GIA`, `EMAIL_TAC_GIA` trong `chung/khung.js`.

**Đã thử:** khổ 1366, 490 và 375 px; không tràn ngang.

## 1.4 – 30/11/2026

**Có gì mới:** công cụ **Khám sức khỏe dịch vụ** (`kham-suc-khoe/`).
- Chụp hoặc chọn ảnh phiếu thu (nhiều ảnh một lần). Máy đọc chữ ngay trên máy đang dùng bằng Tesseract.js 5.1.1 (tải từ jsDelivr khi bấm lần đầu, kèm bộ chữ tiếng Việt). Ảnh không gửi đi đâu, không lưu lại.
- Máy điền sẵn họ tên, ngày sinh, địa chỉ, ngày khám (ngày in trên phiếu) và số phiếu. Người nhập so với ảnh, sửa rồi mới lưu.
  - Phiếu không có chữ "khám sức khỏe" thì máy báo.
  - Nhập trùng thì máy báo: cùng số phiếu thì máy chủ chặn; cùng tên, ngày sinh, ngày khám thì máy hỏi lại.
- Danh sách theo tháng (STT, họ và tên, ngày sinh, địa chỉ, ngày khám, ghi chú): thêm tay, sửa, xóa, tìm tên.
- Bảng số ca từng tháng trong năm; bấm vào tháng để xem danh sách tháng đó.
- Xuất Excel đúng mẫu "DANH SÁCH KHÁM SỨC KHOẺ DỊCH VỤ THÁNG … NĂM …" (SheetJS 0.20.3, tải khi bấm), in A4.
- Nhập danh sách cũ từ file Excel: nhận cột theo chữ tiêu đề, đọc ô ngày dạng chữ hoặc dạng số của Excel, bỏ người đã có.
- Lưu trên Supabase dự án `lich-tuan-cap-cuu`, dùng chung tài khoản và phiên đăng nhập với Lịch làm việc tuần.
  - Mỗi tài khoản có thêm quyền "Khám sức khỏe": không, xem, hoặc nhập. Quản trị viên chọn ở mục Tài khoản (trang Lịch tuần); quản trị viên luôn được nhập.

**Máy chủ:** `kham-suc-khoe/supabase/thiet-lap.sql` (cột `nhan_su.ksk`, bảng `kham_suc_khoe`, RLS, hàm đếm `ksk_thong_ke`). Edge Function `tai-khoan` thêm quyền `ksk` khi tạo, sửa và liệt kê tài khoản.
- Đã cài lên dự án thật ngày 30/11/2026: chạy SQL, triển khai lại `tai-khoan` (mã khớp file, Verify JWT vẫn tắt).
- Phân quyền thử trên cơ sở dữ liệu thật bằng `kham-suc-khoe/supabase/thu-phan-quyen.sql` (tự hủy), đúng hết:
  - người được nhập: thêm, sửa được, trùng số phiếu bị chặn;
  - người chỉ xem: không sửa, xóa, thêm được;
  - người không có quyền, chưa đăng nhập hoặc bị khóa: không đọc được gì;
  - quản trị viên xóa được; không ai tự cấp quyền được.

**Đã thử:**
- 16 phép thử tách trường và đọc Excel (`tao-du-lieu/kiem-thu-ksk.html`, chữ mẫu tên giả).
- Đọc ảnh phiếu thu thật bác sĩ gửi (chỉ trên máy, không đưa vào kho): đúng cả họ tên, ngày sinh, địa chỉ, ngày khám, số phiếu.
- Với máy chủ giả lập:
  - lưu; quét lại cùng phiếu thì bị báo trùng;
  - nhập Excel (kể cả nhập lại cùng file); xuất Excel; thêm tay, sửa, xóa, tìm tên;
  - bảng số ca; chọn tháng;
  - quyền nhập, xem, không quyền (người xem cố ghi thẳng lên máy chủ bị chặn), bắt đổi mật khẩu lần đầu.
- Khổ máy tính và khổ hẹp.

**Chưa thử:** ảnh chụp nghiêng, mờ, thiếu sáng; điện thoại thật; in ra giấy.

**Hạn chế:**
- Máy đọc chữ có thể sai dấu, sai số, nên luôn phải so với ảnh trước khi lưu.
- Ảnh chụp màn hình Excel đọc rất kém, nên danh sách cũ phải nhập bằng chính file Excel.
- Lần đầu đọc ảnh cần mạng để tải bộ chữ (vài MB).

## 1.3 – 28/11/2026

**Có gì mới ở Xếp lịch làm việc tuần:**
- **Nối Supabase:** lịch mọi tuần lưu trên máy chủ; lùi về tuần nào cũng xem lại được; khi tự xếp, máy đọc 8 tuần trước từ máy chủ để luân phiên. Hai người cùng sửa một tuần thì người lưu sau được báo tải lại, không ghi đè nhau.
- **Tài khoản, ba vai trò:** quản trị (BS Hoàn), xếp lịch (BS Khoa), chỉ xem (các bác sĩ còn lại). Người chỉ xem không thấy nút sửa, máy chủ cũng chặn ghi.
  - Quản trị viên tạo tài khoản hàng loạt từ danh sách bác sĩ trên lịch; mật khẩu ban đầu ngẫu nhiên, chỉ hiện một lần, bắt đổi ở lần đăng nhập đầu.
  - Quản trị viên đổi được vai trò, khóa, đặt lại mật khẩu, xóa tài khoản.
- **Bác sĩ theo thời gian:** ngày vào khoa, ngày rời khoa, việc cố định có thời hạn (vd H đến hết ngày học cuối). Tuần cũ vẫn giữ đúng người của tuần đó.
- **Điều kiện thêm:** cho từng bác sĩ (không xếp / hạn chế / ưu tiên / luôn xếp một việc vào thứ, buổi nào) và cho cả khoa (ít nhất / nhiều nhất bao nhiêu bác sĩ làm một việc trong một buổi).

**Đã thử:**
- 46 phép thử (`tao-du-lieu/kiem-thu-lich.html`), thêm 6 phép cho bác sĩ mới, học xong, rời khoa, điều kiện thêm.
- Với máy chủ giả lập tự viết (không nằm trong kho):
  - đăng nhập, lần đầu tự đưa dữ liệu lên, tự xếp và lưu;
  - tạo 14 tài khoản, bắt đổi mật khẩu lần đầu;
  - quyền xem và quyền xếp lịch; người xem cố ghi thẳng lên máy chủ thì bị từ chối;
  - hai máy cùng sửa một tuần, phiên hết hạn giữa chừng, người xem thấy thay đổi mới;
  - khóa, đặt lại mật khẩu, xóa tài khoản.

**Máy chủ:** dự án Supabase `lich-tuan-cap-cuu` (mã `xuiuwaigjqjoumutjlkf`, vùng Singapore, gói miễn phí), tổ chức "Cap cuu Nhi Dong Dong Nai" của tài khoản Supabase đăng nhập bằng GitHub leekhaihoan.
- Đã chạy `supabase/thiet-lap.sql`, triển khai Edge Function `tai-khoan` (tắt Verify JWT), tắt tự đăng ký tài khoản (Allow new users to sign up).
- Tài khoản quản trị `hoan` do bác sĩ tự tạo; quyền quản trị cấp bằng lệnh ở cuối `thiet-lap.sql`.
- Phân quyền đã thử trên cơ sở dữ liệu thật bằng `supabase/thu-phan-quyen.sql` (người dùng giả, tự hủy): đúng cho cả bốn trường hợp (xếp lịch, chỉ xem, ngoài khoa/chưa đăng nhập/bị khóa, quản trị).
- Đã gọi thử hàm `tai-khoan` khi chưa đăng nhập (bị từ chối đúng), đọc lịch khi chưa đăng nhập (bị chặn).

**Chưa thử:** đăng nhập thật bằng tài khoản `hoan` trên trang (chỉ bác sĩ biết mật khẩu), tạo tài khoản thật cho các bác sĩ, máy ở khoa, iPhone/iPad.

## 1.2 – 28/11/2026

**Có gì mới:** công cụ **Xếp lịch làm việc tuần** (`lich-tuan/`) cho bác sĩ khoa Khám bệnh – Cấp cứu, trình bày theo mẫu lịch tuần 23–29/11/2026.
- Mỗi ô bấm chọn việc cho cả ngày, buổi sáng, buổi chiều ("sáng/chiều"; một ký hiệu = cả ngày). Nút có sẵn: TK1, TK2, TK3, X (đen), H, RT (đỏ), PK (xanh dương), PKTT (tím), TS (đỏ, cho BS Hương); thêm nút mới với chữ và màu tự chọn.
- **Tự xếp lịch** theo 15 quy tắc bác sĩ gửi: BS Định, Thanh/Hải luôn H, BS Hương luôn TS (BS Hùng PKTT theo ảnh mẫu); TK1 chỉ BS Định, Hoàn, Mạnh; TK2 BS Trọng, Thắng, Huệ; mỗi buổi đủ TK1, TK2, TK3, chiều ít nhất 2 TK3; không phòng khám cả ngày; số buổi phòng khám từng người; BS Mạnh ra trực thứ 5; mỗi người 1 buổi X, 1 ngày ra trực; sáng thứ 2 có 4 phòng khám (luân phiên theo tuần), chiều 3, buổi nào cũng ít nhất 2; tránh ra trực thứ 2 hai tuần liền. Bấm lại để có phương án khác; có Hoàn tác.
- Ô anh/chị tự chọn được giữ nguyên khi tự xếp (dấu chấm vàng). Ngày nghỉ lễ: cả cột hiện "LỄ". Chỉnh riêng một bác sĩ trong tuần (nghỉ phép, trực cuối tuần).
- BS trại tăng cường sáng/chiều tự chép từ tuần trước, chọn bằng nút khoa (9 khoa, thêm được). BS tăng cường sáng/chiều luân phiên (trừ BS Định, BS Hoàn), chọn người đang khám TK buổi đó. Trực trưa, ghi chú tự điền.
- Phần **kiểm tra quy tắc** báo chỗ cần sửa / lưu ý sau mỗi lần chỉnh tay; số đếm TK1·TK2·TK3 và phòng khám mỗi buổi, số buổi PK, X, RT mỗi người (chỉ trên màn hình).
- In A4 ngang một trang; tải ảnh PNG (thư viện html2canvas 1.4.1 tải từ cdnjs khi bấm); sao lưu/khôi phục file. Lịch lưu trong trình duyệt của máy đang dùng.
- Chân trang mỗi công cụ đổi được câu cuối (`data-chu-cuoi`).

**Cách xếp:** tìm ngẫu nhiên có làm nguội (simulated annealing) trên điểm phạt, quy tắc quan trọng phạt nặng hơn; ~0,2 giây trên máy tính thường. Tuần có ngày lễ: số buổi phòng khám mỗi người tự giảm theo số ngày làm (3–4 → 2–3), quy tắc không đạt được thì hiện "lưu ý".

**Đã thử:**
- 40 phép thử (`tao-du-lieu/kiem-thu-lich.html`), trong đó có bộ kiểm 15 quy tắc viết độc lập với bộ xếp lịch: 5 phương án tuần 30/11, 8 tuần liên tiếp, tuần có lễ, ô tự chọn, nghỉ phép cả tuần.
- Trên trang: tự xếp, chỉnh ô, xếp lại giữ ô tự chọn, ngày lễ, BS tăng cường, BS trại, cài đặt (thêm nút, thêm khoa), chỉnh riêng tuần, làm trống + hoàn tác, ghi chú, sao lưu/khôi phục, phím Enter, chuyển tuần; khổ 1366 px và 375 px; bản in PDF (Edge) một trang A4 ngang; ảnh PNG.

**Chưa thử:** máy ở khoa, iPhone/iPad thật, in ra giấy thật. Khoa chưa dùng thử để xem cách xếp có hợp thực tế không.

**Hạn chế:**
- Lịch chỉ nằm trong trình duyệt của một máy; máy khác muốn xem thì gửi ảnh/PDF, muốn sửa tiếp thì sao lưu ra file rồi khôi phục.
- Thứ 7, Chủ nhật máy không tự xếp.
- Ý nghĩa ký hiệu (TK, X, TS…) và những người ngoài luân phiên (BS Hùng, Hương, Thanh/Hải) là theo ảnh mẫu, chỉnh trong Cài đặt.
- Tuần mẫu 23–29/11 (tên bác sĩ, lịch) nằm trong mã của trang công khai để làm lịch sử ban đầu.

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
