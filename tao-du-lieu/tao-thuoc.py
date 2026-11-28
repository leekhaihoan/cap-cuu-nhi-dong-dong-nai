"""Tạo du-lieu/thuoc.js cho công cụ Pha thuốc tiêm truyền.

Nguồn: bảng "Hướng dẫn pha – bảo quản thuốc tiêm truyền" của khoa Dược trên Google Sheets (tab RAW)
và bảng liều kháng sinh trẻ em (tab Liều) – hai bảng mà trang caoquocviet7.github.io/Huong-dan-su-dung-thuoc/ đọc.
Tải về (thư mục tạm):
  bảng pha : https://docs.google.com/spreadsheets/d/1DO8R4PXVcGI3emc9l1DNpZ3u7Q_PRQefJtBusTJ7IAc/export?format=xlsx
  bảng liều: https://docs.google.com/spreadsheets/d/1anCNXIAlI_8WRK5hZWTywTBc1fNA_qOt/export?format=csv
Chạy:  python -I tao-du-lieu/tao-thuoc.py <bang-pha.xlsx> <bang-lieu.csv> du-lieu/thuoc.js

Chỗ sửa nằm ở SUA_THUOC, SUA_LIEU, LIEU_BO_SUNG. Mỗi chỗ sửa phải còn khớp với nguồn;
khoa Dược đổi bảng làm chỗ sửa không khớp thì script dừng để người sửa xem lại.
"""
import csv, datetime, io, json, re, sys, unicodedata
import openpyxl

NHOM = ['Kháng sinh', 'Kháng nấm', 'Kháng vi rút', 'Thuốc khác']

# (tên thuốc trong bảng gốc, trường, chữ cũ, chữ mới); chữ cũ '' = trường đang trống
SUA_THUOC = [
    ('Amphot 50mg', 'nhom', 'Kháng sinh', 'Kháng nấm'),
    ('Caspofungin Acetate (Gland Pharma Limited) Ấn Độ', 'nhom', 'Kháng sinh', 'Kháng nấm'),
    # câu lưu ý nằm nhầm ở cột Phân loại; cột Ghi chú đã có đúng câu này
    ('Bactrim', 'nhom', 'Không được tiêm bắp hoặc tiêm tĩnh mạch nhanh.\nKhông trộn lẫn với các thuốc khác.', 'Kháng sinh'),
    ('Bactrim', 'hc', 'Sulfamethoxazole 400mg + Trimethoprim 80mg', 'Sulfamethoxazol 400mg + Trimethoprim 80mg'),
    ('Metronidazol 750mg/150ml', 'hc', '750mg/150mg', '750mg/150ml'),
    ('Colistin 1MIU (Imexpharm)', 'dang', 'Bôt', 'Bột'),
    ('Colistin 1MIU (Imexpharm)', 'hc', 'Colistin 1 MIU', 'Colistin 1MIU'),
    ('Haemoctin SDH 250/500 IU Bột đông khô pha tiêm', 'ten', ' Bột đông khô pha tiêm', ''),
    ('Haemoctin SDH 250/500 IU Bột đông khô pha tiêm', 'dang', '', 'Bột đông khô pha tiêm'),
    ('Tenamyd - Cefotaxime 1000', 'ten', 'Tenamyd - Cefotaxime 1000', 'Cefotaxime 1000 (Tenamyd)'),
    ('Antipec 1g', 'hc', 'Cefepime 1g', 'Cefepim 1g'),
    ('MEDIVERNOL', 'hc', 'Ceftriaxone 1g', 'Ceftriaxon 1g'),
    ('Gentamicin Kabi 40mg/ml', 'hc', '40mg/ 1ml', '40mg/ml'),
    # lỗi đánh máy
    ('Ceftazidim 1000 (Tenamyd)', 'gc', 'bẳng', 'bằng'),
    ('Cefuroxim 1g (VCP)', 'pha', '10m nước', '10ml nước'),
    ('Cefuroxim 1g (VCP)', 'bq', 'Dung dich', 'Dung dịch'),
    ('MEDIVERNOL', 'bq', 'Dung dich', 'Dung dịch'),
    ('MEDIVERNOL', 'gc', 'dung dich ringer', 'dung dịch Ringer'),
    ('MEDIVERNOL', 'gc', 'khâc', 'khác'),
    ('Zavicefta 2,5g', 'bq', 'tối đa tối đa', 'tối đa'),
    ('Bidicarlin 1,6g', 'pha', 'tuyền', 'truyền'),
    ('Ticarlinat 1,6g', 'gc', 'Aminoglysid', 'Aminoglycosid'),
    ('Blizadon 200 (AmVi)', 'gc', 'fuconazol', 'fluconazol'),
    ('Oxacillin 1g (Minh Dân)', 'pha', 'T.TM:', 'TTM:'),
    ('Oxacillin 1g (Minh Dân)', 'pha', 'Nacl', 'NaCl'),
    ('Oramycin 750mg', 'pha', 'Tr: TM', 'Tr.TM'),
    ('Tygacil', 'pha', 'NaCl 0,9 hoặc', 'NaCl 0,9% hoặc'),
    ('Meropenem/Anfarm', 'pha', 'NaCl 0,9 hoặc', 'NaCl 0,9% hoặc'),
    ('Clindamycin-Hameln 150mg/ml Injection', 'gc', 'sinh,đặc', 'sinh, đặc'),
    ('Clindacine 300 (Vĩnh Phúc)', 'gc', 'với với', 'với'),
    # dịch truyền pha sẵn, NSX không ghi bảo quản sau mở: áp quy tắc [1] như các dòng Ciprofloxacin, Metronidazol
    ('Blizadon 200 (AmVi)', 'bq', '- Nhà sản xuất không có thông tin.', '- NSX không có hướng dẫn bảo quản sau mở.\n- Dùng ngay sau khi mở, nếu dùng không hết phải bỏ đi [1].'),
    ('Klevaflu Sol.Inf', 'bq', '- Nhà sản xuất không có thông tin', '- NSX không có hướng dẫn bảo quản sau mở.\n- Dùng ngay sau khi mở, nếu dùng không hết phải bỏ đi [1].'),
    ('Inlezone 600mg', 'bq', '- Nhà sản xuất không có thông tin', '- NSX không có hướng dẫn bảo quản sau mở.\n- Dùng ngay sau khi mở, nếu dùng không hết phải bỏ đi [1].'),
    ('ASHZOLID', 'bq', '- Không có hướng dẫn bảo quản sau khi mở túi.', '- NSX không có hướng dẫn bảo quản sau mở túi.\n- Dùng ngay sau khi mở, nếu dùng không hết phải bỏ đi [1].'),
]
BO_THUOC = ['Cefotaxime 1000 (TENAMYD)']  # trùng sản phẩm với "Tenamyd - Cefotaxime 1000" (dòng đó ghi đủ nồng độ hơn)

BO_LIEU = ['Cefoperazone']  # không có thuốc nào trong danh mục pha (kể cả tab "Thuoc khong SD")
ST24 = "Stanford Children's – liều kháng sinh khi suy thận ở trẻ em (01/2024)"
ST26 = "Stanford Children's – bảng tra nhanh liều kháng sinh (03/2026)"
AL26 = "Children's of Alabama – liều khi lọc máu liên tục (02/2026)"
NE26 = 'UNMC/Nebraska Medicine – chỉnh liều theo thận (04/2026)'
# (tên liều, trường, chữ cũ, chữ mới, lý do hiện trên trang – None nếu chỉ là lỗi đánh máy)
SUA_LIEU = [
    ('Meropenem', 'dose', 'VMN: 120 mg/kg/ng chia 3 lần/ng (TM,Tr.TM)\nTối đa: 3g/ng', 'VMN: 120 mg/kg/ng chia 3 lần/ng (TM,Tr.TM). Tối đa: 2g/liều, 6g/ng',
     'VMN: tối đa 6 g/ngày (bảng gốc ghi 3 g/ngày) – ' + ST24 + '; ' + ST26),
    ('Cefepime', 'crrt', '50% liều mỗi 24h', '50 mg/kg/liều mỗi 8-12h, tối đa 2 g/liều (gần như liều thường)',
     'Lọc máu liên tục: gần liều thường (bảng gốc ghi 50% liều mỗi 24h) – ' + ST24 + '; ' + AL26),
    ('Cefepime', 'gfr', 'Tối đa x 2 g/liều', 'Tối đa 2 g/liều', None),
    ('Fluconazole', 'dose', 'Nhiễm trùng thần kinh trung ương: 1000 mg/ng (Tr.TM)',
     'Nhiễm nấm thần kinh trung ương (Cryptococcus): 12 mg/kg/ng chia 1 lần/ng (Tr.TM). Tối đa 800 mg/ng',
     'Nhiễm nấm thần kinh trung ương: 12 mg/kg/ngày, tối đa 800 mg (bảng gốc ghi 1000 mg/ngày, không theo cân nặng) – WHO 2022 (Cryptococcus); ' + ST26),
    ('Fluconazole', 'gfr', '<10 mL/min: 50% liều mỗi 48h', '<10 mL/min: 50% liều mỗi 24h',
     'eGFR < 10: 50% liều mỗi 24h (bảng gốc ghi mỗi 48h – cách dùng cho thẩm phân phúc mạc) – ' + ST24 + '; ' + NE26),
    ('Fluconazole', 'crrt', '100% sau mỗi chu kỳ lọc', '6-12 mg/kg/liều mỗi 24h, tối đa 800 mg\nCTNT ngắt quãng: 100% liều sau mỗi lần chạy thận',
     'Lọc máu liên tục: 6–12 mg/kg mỗi 24h (bảng gốc chỉ có cách dùng khi chạy thận ngắt quãng) – ' + ST24 + '; ' + AL26),
    ('Piperacillin/Tazobactam', 'crrt', '35-50 mg/kg/liều mỗi 8h', '100 mg/kg/liều (theo piperacillin) mỗi 8h, tối đa 4 g/liều',
     'Lọc máu liên tục: 100 mg/kg mỗi 8h (bảng gốc ghi 35–50 mg/kg) – ' + ST24 + '; ' + AL26),
    ('Trimethoprim/Sulfamethoxazole', 'dose', '15-20 mg/kg/ng chia 4 lần/ng (Uống)\n8-12 mg/kg/ng chia 2-4 lần/ng (TM)',
     'Liều tính theo trimethoprim (TMP)\nNhiễm khuẩn thường: 8-12 mg/kg/ng chia 2 lần/ng (uống hoặc Tr.TM). Tối đa 160 mg TMP/liều\n'
     'PCP, nhiễm khuẩn nặng: 15-20 mg/kg/ng chia 3-4 lần/ng (uống hoặc Tr.TM). Tối đa 320 mg TMP/liều',
     'Ghi rõ liều theo TMP; 15–20 mg/kg/ngày là liều PCP/nhiễm khuẩn nặng cho cả uống và Tr.TM – ' + ST26 + '; ' + NE26),
    ('Trimethoprim/Sulfamethoxazole', 'gfr', '40-20 mL/min: 70% liều mỗi 6h\n<20 mL/min: 50% liều mỗi 6h',
     '> 30 mL/min: không chỉnh\n15-30 mL/min: 50% liều\n< 15 mL/min: không khuyến cáo; nếu buộc dùng: 25-50% liều, theo dõi sát',
     'Chỉnh theo eGFR (bảng gốc giảm liều từ 40 mL/min) – ' + ST24 + '; ' + NE26),
    ('Trimethoprim/Sulfamethoxazole', 'crrt', '50% liều mỗi 8h', 'Không hiệu chỉnh',
     'Lọc máu liên tục: không chỉnh (bảng gốc ghi 50% liều mỗi 8h) – ' + ST24 + '; ' + AL26),
    ('Acyclovir', 'dose', '30-45 mg/kg/ng chia 3 lần/ng (Tr.TM)',
     '< 3 tháng (HSV): 20 mg/kg/liều mỗi 8h = 60 mg/kg/ng (Tr.TM)\n≥ 3 tháng: 30-45 mg/kg/ng chia 3 lần/ng (Tr.TM)',
     'Thêm liều trẻ < 3 tháng (HSV): 20 mg/kg mỗi 8h – ' + ST24),
    ('Acyclovir', 'crrt', 'CVVH: 5-10 mg/kg/liều mỗi 24h\nCVVHD/CVVHDF: 5-10 mg/kg/12-24h', '10 mg/kg/liều mỗi 12h\nViêm não: 10-15 mg/kg/liều mỗi 12-24h',
     'Lọc máu liên tục: 10 mg/kg mỗi 12h (bảng gốc 5–10 mg/kg mỗi 24h) – ' + AL26 + '; ' + ST24),
    ('Caspofungin', 'dose', 'Tối đa: 150mg/ng', 'Tối đa: liều tải 70 mg; liều duy trì 50 mg/ng (nhãn FDA cho tới 70 mg/ng nếu đáp ứng kém)',
     'Liều tối đa 70 mg (bảng gốc ghi 150 mg/ngày) – nhãn FDA Cancidas; ' + ST24 + '; ' + ST26),
    ('Ceftazidime/Avibactam', 'dose', '(Tr.TM, TB)', '(Tr.TM trong 2 giờ)', 'Chỉ truyền tĩnh mạch trong 2 giờ, không tiêm bắp – nhãn FDA Avycaz'),
    ('Ceftazidime/Avibactam', 'dose', '3 – 6 tháng:', 'Liều tính theo ceftazidim\n3 – 6 tháng:', None),
    ('Ceftazidime/Avibactam', 'gfr', '50-31 mL/min:', 'Trẻ ≥ 2 tuổi:\n50-31 mL/min:', None),
    ('Ceftazidime/Avibactam', 'note', 'Truyền tĩnh mạch nếu liều > 1g/lần', 'Chỉ truyền tĩnh mạch (mọi liều)', None),
    ('Colistin', 'gfr', '50 – 70 mL/min', '50 – 79 mL/min', None),
    ('Colistin', 'gfr', '<30 mL/min: 1,5 mg/kg/ng chia mỗi 36h', '10 – 29 mL/min: 1,5 mg/kg/liều mỗi 36h',
     'eGFR 10–29: 1,5 mg/kg/LIỀU mỗi 36 giờ (bảng gốc ghi mg/kg/ngày) – nhãn FDA Coly-Mycin M'),
    ('Amphotericin B', 'note', 'Pha thuốc với glucose 5% nồng độ 100 ug/ml',
     'Liều cho dạng deoxycholat (quy ước); dạng liposome liều khác hẳn (3–5 mg/kg/ng)\nPha thuốc với glucose 5% nồng độ 100 µg/ml',
     'Ghi rõ liều cho dạng deoxycholat, tránh nhầm với dạng liposome – ' + ST26 + '; ' + NE26),
    ('Vancomycin', 'dose', 'TE 3th', 'TE 3 tháng', None),
    ('Vancomycin', 'dose', 'chia chia', 'chia', None),
    ('Vancomycin', 'dose', '3.600 mg/ng', '3600 mg/ng', None),
    ('Vancomycin', 'mon', 'Theo dõi nồng độ đáy (trough), mục tiêu 10–15 mg/L:\nMục tiêu 10-15mg/L',
     'Hướng dẫn 2020 khuyến cáo chỉnh liều theo AUC 400–600 (ưu tiên phần mềm Bayes); thuật toán theo nồng độ đáy dưới đây là của bảng gốc.\n'
     'Theo dõi nồng độ đáy (trough), mục tiêu 10–15 mg/L:',
     'Thêm khuyến cáo theo dõi theo AUC – ASHP/IDSA/PIDS/SIDP 2020'),
    ('Vancomycin', 'mon', 'sau 72g', 'sau 72 giờ', None),
    ('Vancomycin', 'mon', 'sau 6-8g', 'sau 6-8 giờ', None),
    ('Vancomycin', 'mon', 'sau 6g', 'sau 6 giờ', None),
    ('Vancomycin', 'mon', 'sau 12g', 'sau 12 giờ', None),
    ('Imipenem/Cilastatin', 'gfr', '75-80%liều', '75-80% liều', None),
]
# điểm nguồn khác nhau hoặc chưa đối chiếu được: không sửa, hiện "cần khoa xem lại"
XEM_LIEU = {
    'Levofloxacin': ['Lọc máu liên tục: ' + ST24 + ' ghi dùng liều thường (< 5 tuổi mỗi 12–24h, ≥ 5 tuổi mỗi 24h), bảng gốc ghi mỗi 48h. Mới có một nguồn.'],
    'Cefotaxime': ['Nhiều nguồn ghi tối đa 2 g/liều (VMN: 50 mg/kg mỗi 6h, tối đa 2 g); bảng gốc ghi 3 g/liều.',
                   'Liều khi lọc máu liên tục chưa đối chiếu được; các beta-lactam khác dùng gần liều thường.'],
    'Ceftazidime': ['200–300 mg/kg/ngày và tối đa 12 g/ngày không thấy trong ' + ST24 + ' và SmPC (tối đa 6 g/ngày; xơ nang ≥ 40 kg: 9 g/ngày) – có thể lấy từ phác đồ xơ nang.'],
    'Gentamicin': ['Béo phì: nguồn khác dùng cân nặng hiệu chỉnh EBW + 0,4 × (TBW − EBW); chưa thấy nguồn dùng 0,7 × TBW.'],
    'Amikacin': ['Béo phì: nguồn khác dùng cân nặng hiệu chỉnh EBW + 0,4 × (TBW − EBW); chưa thấy nguồn dùng 0,7 × TBW.'],
    'Colistin': ['Lọc máu liên tục: đồng thuận quốc tế (người lớn) dùng liều CAO hơn bình thường; chưa có số liệu trẻ em.'],
    'Amphotericin B': [NE26 + ' ghi dạng deoxycholat không chỉnh theo eGFR; bảng gốc ghi giảm 50% hoặc dùng cách ngày.'],
    'Imipenem/Cilastatin': ['Lọc máu liên tục: "50% liều mỗi 24h" bằng mức cho người vô niệu; chưa có nguồn đối chiếu.'],
    'Cefuroxime': ['Liều khi lọc máu liên tục chưa đối chiếu được; các beta-lactam khác dùng gần liều thường.'],
    'Ticarcillin/Clavulanic': ['Chưa đối chiếu được nguồn (thuốc đã ngừng lưu hành ở Mỹ).'],
}
# mục liều mới (tra ngày 28/11/2026 từ nhãn FDA, SmPC EU/UK, Stanford Children's, IDSA 2011, WFH 2020): hiện nhãn 'bổ sung – chưa duyệt'.
# Viết tắt theo bảng liều gốc (TTM = truyền, TMC = tiêm TM chậm) – script tự đổi như bảng liều.
LIEU_BO_SUNG = json.loads(r'''[
 {
  "k": [
   "benzylpenicillin",
   "benzylpenicilin",
   "penicillin g",
   "penicilin g"
  ],
  "name": "Benzylpenicillin (Penicillin G)",
  "dose": "25.000–100.000 IU/kg/liều mỗi 4–6h (TTM). Tối đa: 4 MIU/liều (Stanford)\nNK nặng do liên cầu, não mô cầu (viêm phổi, VNTMNK): 150.000–300.000 IU/kg/ng chia mỗi 4–6h (FDA)\nViêm phổi do phế cầu MIC ≤ 2: 200.000–250.000 IU/kg/ng chia mỗi 4–6h (IDSA 2011)\nVMN do phế cầu, não mô cầu: 250.000 IU/kg/ng chia mỗi 4h × 7–14 ng. Tối đa 12–20 MIU/ng (FDA)\nBạch hầu: 150.000–250.000 IU/kg/ng chia mỗi 6h × 7–10 ng (FDA)\nGiang mai bẩm sinh/thần kinh (sau sơ sinh): 50.000 IU/kg mỗi 4–6h × 10–14 ng (FDA)\nSơ sinh: theo phác đồ sơ sinh",
  "gfr": "Nhãn FDA (chung, không ghi riêng trẻ em) – chỉ chỉnh khi suy thận nặng:\nCrCl < 10 mL/min/1,73m²: liều nạp đủ, sau đó ½ liều nạp mỗi 8–10h\nTăng ure máu, CrCl > 10 mL/min/1,73m²: liều nạp đủ, sau đó ½ liều nạp mỗi 4–5h\nStanford: cần chỉnh khi CrCl < 50 mL/min (bảng chi tiết là tài liệu nội bộ, không công khai)",
  "mon": "Na, K máu và công thức máu lúc đầu và ít nhất mỗi tuần khi dùng TM; theo dõi K sát hơn nếu suy thận, bệnh tim (Stanford)",
  "note": "Muối kali: 1,68 mEq K + 0,3 mEq Na mỗi 1 MIU (Pfizerpen); muối natri: 1,68 mEq Na mỗi 1 MIU. Liều > 10 MIU phải truyền chậm (nguy cơ tăng K máu, rối loạn điện giải). Chạy thận nhân tạo làm giảm nồng độ penicillin G.",
  "src": "Nhãn FDA Pfizerpen (rev 06/2024); Nhãn FDA Penicillin G natri Sandoz 2020; Stanford Children's ASP 2026; IDSA/PIDS CAP 2011 (Bảng 5)",
  "urls": [
   "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=efef4846-9497-41af-8dd6-518f86eca7f2",
   "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=23b6d4a3-b273-4e10-9da9-1376933fdbdf",
   "https://www.stanfordchildrens.org/content/dam/sch/content-public/pdf/antimicrobial-stewardship-program/antibiogram-and-antimicrobial-dosing-quick-reference.pdf",
   "https://deprod.stanfordchildrens.org/content/dam/sch/content-public/pdf/antimicrobial-stewardship-program/antimicrobial-monitoring-guideline.pdf",
   "https://academic.oup.com/cid/article/53/7/e25/424286"
  ]
 },
 {
  "k": [
   "cefazolin",
   "cefazolin natri"
  ],
  "name": "Cefazolin",
  "dose": "25–50 mg/kg/ng chia 3–4 lần (TMC, TTM, TB); NK nặng tới 100 mg/kg/ng (FDA)\nStanford: 16,5–50 mg/kg/liều mỗi 8h (TTM)\nViêm phổi do MSSA: 150 mg/kg/ng chia mỗi 8h (IDSA 2011)\nTối đa: 2 g/liều (Stanford)\nSơ sinh: theo phác đồ sơ sinh",
  "gfr": "Trẻ em – nhãn FDA (tính theo liều ngày bình thường):\n70–40 mL/min: 60% liều ngày, chia mỗi 12h\n40–20 mL/min: 25% liều ngày, chia mỗi 12h\n20–5 mL/min: 10% liều ngày, mỗi 24h\nTrẻ em – Stanford (tính theo liều/lần, mL/min/1,73m²):\n30–49: mỗi 12h\n10–19: 50% liều, mỗi 12h\n< 10: 50% liều, mỗi 24h. Tối đa 1 g\nChạy thận ngắt quãng: cho liều sau lọc",
  "crrt": "Stanford: không chỉnh (CKRT xếp cùng cột CrCl > 50 mL/min/1,73m²)",
  "note": "FDA: chưa xác lập an toàn ở sơ sinh, trẻ sinh non – không khuyến cáo. Bảng Stanford bỏ trống khoảng CrCl 20–29.",
  "src": "Nhãn FDA Cefazolin (Fresenius Kabi, rev 01/2019); Stanford Children's ASP 2026 + bảng chỉnh liều thận (rev 1/2024); IDSA/PIDS CAP 2011 (Bảng 5)",
  "urls": [
   "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=47a8928f-708d-418a-829b-36eded96bac0",
   "https://www.stanfordchildrens.org/content/dam/sch/content-public/pdf/antimicrobial-stewardship-program/antibiogram-and-antimicrobial-dosing-quick-reference.pdf",
   "https://www.stanfordchildrens.org/content-public/pdf/antimicrobial-stewardship-program/pediatric-renal-antibiotic-dosing-recommendations.pdf",
   "https://academic.oup.com/cid/article/53/7/e25/424286"
  ],
  "xem": [
   "Nhãn FDA và Stanford chỉnh liều theo thận theo hai cách khác nhau (mốc eGFR khác nhau) – chọn một cách, không trộn."
  ]
 },
 {
  "k": [
   "oxacillin",
   "oxacilin"
  ],
  "name": "Oxacillin",
  "dose": "< 40 kg (FDA): NK nhẹ–vừa 50 mg/kg/ng chia mỗi 6h; NK nặng 100 mg/kg/ng chia mỗi 4–6h (TB, TM)\nViêm phổi do MSSA: 150–200 mg/kg/ng chia mỗi 6–8h (IDSA 2011)\n≥ 40 kg (FDA): 250–500 mg mỗi 4–6h (nhẹ–vừa); 1 g mỗi 4–6h (nặng)\nTối đa: nhãn FDA không ghi\nSơ sinh: theo phác đồ sơ sinh",
  "gfr": "Nhãn FDA: nghi ngờ hoặc biết có suy thận → cân nhắc giảm tổng liều và đo nồng độ để tránh độc thần kinh; không có bảng chỉnh liều cụ thể\nTrẻ em: chưa có khuyến cáo riêng",
  "note": "Bảng Stanford không có oxacillin (dùng nafcillin).",
  "src": "Nhãn FDA Oxacillin (OneSource rev 12/2025; Fresenius Kabi 2020); IDSA/PIDS CAP 2011 (Bảng 5)",
  "urls": [
   "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4972ec74-1d9a-de9b-e063-6394a90af786",
   "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9d37aae5-78d6-4b72-832a-7152c3a7068e",
   "https://academic.oup.com/cid/article/53/7/e25/424286"
  ],
  "xem": [
   "Nhãn FDA chỉ có liều thấp, không ghi liều tối đa và cách chỉnh theo thận; liều 150–200 mg/kg/ng chỉ từ IDSA 2011 (viêm phổi do MSSA)."
  ]
 },
 {
  "k": [
   "sulbactam",
   "ampicillin sulbactam",
   "ampicilin sulbactam",
   "ampicillin/sulbactam"
  ],
  "name": "Ampicillin/Sulbactam",
  "dose": "Tính theo ampicilin: 50 mg/kg/liều mỗi 6h (TTM) = 200 mg ampicilin + 100 mg sulbactam/kg/ng. Tối đa 2 g ampicilin/liều (Stanford)\nNhãn FDA (≥ 1 tuổi, NK da – mô mềm): 300 mg/kg/ng (tổng ampicilin + sulbactam) chia mỗi 6h\n≥ 40 kg: liều người lớn 1,5–3 g mỗi 6h. Sulbactam tối đa 4 g/ng\nĐường TM thường không quá 14 ngày (FDA)\nSơ sinh: theo phác đồ sơ sinh",
  "gfr": "Trẻ em – Stanford (giữ liều, giãn khoảng cách; mL/min/1,73m²):\n15–29: mỗi 12h\n5–14: mỗi 24h\nChạy thận ngắt quãng, thẩm phân phúc mạc: mỗi 12–24h\nNhãn FDA (liều 1,5–3 g; mL/min/1,73m²): ≥ 30: mỗi 6–8h; 15–29: mỗi 12h; 5–14: mỗi 24h",
  "crrt": "Stanford: không chỉnh (CKRT xếp cùng cột CrCl > 50 mL/min/1,73m²)",
  "note": "Lọ 1 g/0,5 g = 1,5 g tổng. FDA: an toàn, hiệu quả ở trẻ em chỉ xác lập từ 1 tuổi; chưa xác lập cho NK ổ bụng ở trẻ em.",
  "src": "Nhãn FDA Unasyn (rev 11/2025); Stanford Children's ASP 2026 + bảng chỉnh liều thận (rev 1/2024)",
  "urls": [
   "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=12eeb72a-403d-41be-bae4-4cb930862884",
   "https://www.stanfordchildrens.org/content/dam/sch/content-public/pdf/antimicrobial-stewardship-program/antibiogram-and-antimicrobial-dosing-quick-reference.pdf",
   "https://www.stanfordchildrens.org/content-public/pdf/antimicrobial-stewardship-program/pediatric-renal-antibiotic-dosing-recommendations.pdf"
  ]
 },
 {
  "k": [
   "tigecyclin",
   "tigecycline"
  ],
  "name": "Tigecyclin",
  "dose": "8–11 tuổi: 1,2 mg/kg mỗi 12h (TTM). Tối đa 50 mg/liều\n12–17 tuổi: 50 mg mỗi 12h\nThời gian 5–14 ngày (EU)\nChỉ dùng khi không có kháng sinh khác thay thế",
  "gfr": "Không hiệu chỉnh (kể cả chạy thận nhân tạo)",
  "note": "Không dùng < 8 tuổi (đổi màu răng). FDA: cảnh báo đóng khung tăng tử vong do mọi nguyên nhân; tránh dùng ở trẻ em trừ khi không có lựa chọn khác. EU: chỉ định NK da – mô mềm phức tạp (trừ bàn chân đái tháo đường), NK ổ bụng phức tạp; trẻ em nên truyền trong 60 phút. Suy gan nặng (Child-Pugh C): giảm 50% liều (EU, kể cả trẻ em).",
  "src": "Nhãn FDA Tygacil (rev 3/2025); SmPC EU Tygacil (EMA)",
  "urls": [
   "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2ccdb48e-c14a-4eeb-348c-4920ccfd7465",
   "https://www.ema.europa.eu/en/documents/product-information/tygacil-epar-product-information_en.pdf"
  ],
  "xem": [
   "Nhãn FDA vẫn ghi không khuyến cáo dưới 18 tuổi (liều trẻ em dựa trên dược động học); EU chỉ định từ 8 tuổi."
  ]
 },
 {
  "k": [
   "tobramycin",
   "tobramycin sulfat"
  ],
  "name": "Tobramycin",
  "dose": "Liều quy ước: 2,5 mg/kg/liều mỗi 8h (TM) (Stanford)\nNhãn FDA (> 1 tuần tuổi): 6–7,5 mg/kg/ng chia 3–4 lần (TB, TM)\nLiều cao khoảng cách dài (> 28 ngày tuổi; không dùng khi suy thận, lọc máu, bỏng rộng): 5–7,5 mg/kg mỗi 24h (Stanford; hướng dẫn aminoglycosid 2026 ghi 5–7 mg/kg)\nXơ nang: 12–15 mg/kg mỗi 24h (Stanford)\nSơ sinh: theo phác đồ sơ sinh",
  "gfr": "Trẻ em – Stanford, liều quy ước (mL/min/1,73m²):\n30–50: mỗi 12–18h\n10–29: mỗi 18–24h\n< 10: mỗi 48–72h\nChạy thận ngắt quãng: 2 mg/kg, liều tiếp theo theo nồng độ\nLiều cao khoảng cách dài: chỉnh theo nồng độ\nNhãn FDA: liều nạp 1 mg/kg, sau đó giảm liều hoặc giãn khoảng cách theo creatinin máu và nồng độ thuốc",
  "crrt": "Stanford không ghi riêng; lọc máu thuộc trường hợp không dùng liều cao khoảng cách dài → dùng liều quy ước, chỉnh theo nồng độ",
  "mon": "Liều cao khoảng cách dài: Cmax 15–30, đáy < 0,3 mcg/mL\nLiều quy ước: Cmax 6–12 (NK tiết niệu 4–6), đáy < 0,5–1 mcg/mL (Stanford 2026)\nĐỉnh: 1h sau khi truyền xong; đáy: ngay trước liều kế; mẫu ngẫu nhiên (liều cao khoảng cách dài): 6–14h sau khi bắt đầu truyền\nFDA: tránh nồng độ > 12 mcg/mL kéo dài; đáy > 2 mcg/mL gợi ý tích lũy\nCreatinin, nước tiểu mỗi 24h khi nằm viện; cân nhắc đo thính lực nếu dùng > 7 ngày",
  "note": "Béo phì (TBW > 125% IBW): dùng ABW = IBW + 0,4 × (TBW − IBW) (Stanford); FDA: cân nặng nạc + 40% phần dư. Ống 80 mg/2 ml = 40 mg/ml. Thời gian thường 7–10 ngày (FDA).",
  "src": "Nhãn FDA Tobramycin (Fresenius Kabi, rev 12/2023); Stanford Children's ASP 2026, bảng chỉnh liều thận (rev 1/2024), Guidelines for Aminoglycoside Use (cập nhật 8/2026)",
  "urls": [
   "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d6dd9460-b030-479a-b3e3-03606e6fcad1",
   "https://www.stanfordchildrens.org/content/dam/sch/content-public/pdf/antimicrobial-stewardship-program/antibiogram-and-antimicrobial-dosing-quick-reference.pdf",
   "https://www.stanfordchildrens.org/content-public/pdf/antimicrobial-stewardship-program/pediatric-renal-antibiotic-dosing-recommendations.pdf",
   "https://www.stanfordchildrens.org/content-public/pdf/antimicrobial-stewardship-program/aminoglycoside-guideline.pdf"
  ]
 },
 {
  "k": [
   "fosfomycin natri",
   "fosfomycin"
  ],
  "name": "Fosfomycin (tiêm truyền)",
  "dose": "1–12 tháng (≤ 10 kg): 200–300 mg/kg/ng chia 3 lần (TTM)\n1–12 tuổi (10–40 kg): 200–400 mg/kg/ng chia 3–4 lần\n≥ 12 tuổi và ≥ 40 kg: 12–24 g/ng chia 2–3 lần; VMN 16–24 g/ng chia 3–4 lần. Tối đa 8 g/liều\nMức cao: NK nặng (như VMN) hoặc vi khuẩn nhạy vừa\nSơ sinh: theo phác đồ sơ sinh",
  "gfr": "Trẻ em: chưa có khuyến cáo (SmPC)\nNgười lớn (CrCl Cockcroft–Gault):\n40–80 mL/min: không chỉnh (thận trọng khi dùng liều cao)\n40 mL/min: 70% liều, chia 2–3 lần\n30 mL/min: 60% liều, chia 2–3 lần\n20 mL/min: 40% liều, chia 2–3 lần\n10 mL/min: 20% liều, chia 1–2 lần\nLiều đầu tăng 100% (tối đa 8 g)\nChạy thận ngắt quãng (mỗi 48h): 2 g sau mỗi lần lọc",
  "crrt": "Người lớn: CVVHF sau màng lọc (post-dilution) không chỉnh liều\nTrẻ em: chưa có khuyến cáo",
  "mon": "Na, K máu định kỳ, nhất là khi dùng kéo dài",
  "note": "Chỉ dùng khi kháng sinh thường khuyến cáo ban đầu không phù hợp (EMA 2020). Liều trẻ em dựa trên dữ liệu rất hạn chế. Natri cao: 0,32 g Na mỗi 1 g fosfomycin – nguy cơ tăng Na máu, quá tải dịch. Gói 2 g: truyền ≥ 15 phút. Không phải fosfomycin trometamol uống.",
  "src": "SmPC Fomicyt 40 mg/ml (UK, rev 08/2024); EMA Article 31 referral fosfomycin – Annex III (2020)",
  "urls": [
   "https://www.medicines.org.uk/emc/product/100356/smpc",
   "https://www.ema.europa.eu/documents/referral/fosfomycin-article-31-referral-annex-iii_en.pdf"
  ],
  "xem": [
   "Tờ hướng dẫn FOSFOMED 2G trong danh mục khoa Dược ghi CHỐNG CHỈ ĐỊNH trẻ dưới 12 tuổi – đối chiếu tờ hướng dẫn của từng biệt dược trước khi dùng.",
   "Dữ liệu ở trẻ em rất hạn chế (EMA 2020); chỉnh theo thận chỉ có cho người lớn."
  ]
 },
 {
  "k": [
   "ganciclovir"
  ],
  "name": "Ganciclovir",
  "dose": "Điều trị CMV (Stanford): tấn công 5 mg/kg/liều mỗi 12h (TTM trong 1h); dự phòng 5 mg/kg mỗi 24h\n≥ 12 tuổi (EU): tấn công 5 mg/kg mỗi 12h × 14–21 ng (điều trị) hoặc × 7–14 ng (điều trị sớm/pre-emptive); duy trì 5 mg/kg/ng × 7 ng/tuần hoặc 6 mg/kg/ng × 5 ng/tuần\n< 12 tuổi (EU): chưa có khuyến cáo liều điều trị\nDự phòng toàn bộ, sơ sinh – 16 tuổi (EU): liều (mg) = 3 × BSA × CrCl Schwartz, 1 lần/ng\nSơ sinh: theo phác đồ sơ sinh",
  "gfr": "Trẻ em – Stanford, liều duy trì (mL/min/1,73m²):\n> 70: 5 mg/kg mỗi 24h\n50–69: 2,5 mg/kg mỗi 24h\n25–49: 1,25 mg/kg mỗi 24h\n10–24: 0,625 mg/kg mỗi 24h\n< 10: 0,625 mg/kg × 3 lần/tuần\nChạy thận: 0,625 mg/kg × 3 lần/tuần, sau lọc\nNgười lớn và ≥ 12 tuổi (FDA, EU), liều tấn công (mL/min):\n≥ 70: 5 mg/kg mỗi 12h; 50–69: 2,5 mg/kg mỗi 12h; 25–49: 2,5 mg/kg mỗi 24h; 10–24: 1,25 mg/kg mỗi 24h; < 10: 1,25 mg/kg × 3 lần/tuần sau lọc\nLiều 3 × BSA × CrCl Schwartz đã tính theo thận, không chỉnh thêm (EU)",
  "crrt": "Stanford: 1,25 mg/kg mỗi 24h (liều duy trì)",
  "mon": "Công thức máu, tiểu cầu thường xuyên. Không bắt đầu nếu BC trung tính < 500/µL, tiểu cầu < 25.000/µL hoặc Hb < 8 g/dL",
  "note": "FDA: chưa xác lập an toàn, hiệu quả ở trẻ em. BSA (Mosteller) = √(cao cm × nặng kg / 3600). CrCl Schwartz = k × cao (cm) / creatinin (mg/dL), nếu > 150 thì lấy 150; k = 0,33 (< 1 tuổi nhẹ cân), 0,45 (< 2 tuổi), 0,55 (trai 2–< 13 tuổi, gái 2–16 tuổi), 0,7 (trai 13–16 tuổi) – theo phương pháp Jaffe. Stanford: liều tấn công cao hơn xem phác đồ ghép.",
  "src": "Stanford Children's ASP 2026 + bảng chỉnh liều thận (rev 1/2024); SmPC Cymevene (UK, rev 11/2026); Nhãn FDA Ganciclovir (Fresenius Kabi)",
  "urls": [
   "https://www.stanfordchildrens.org/content/dam/sch/content-public/pdf/antimicrobial-stewardship-program/antibiogram-and-antimicrobial-dosing-quick-reference.pdf",
   "https://www.stanfordchildrens.org/content-public/pdf/antimicrobial-stewardship-program/pediatric-renal-antibiotic-dosing-recommendations.pdf",
   "https://www.medicines.org.uk/emc/product/10242/smpc",
   "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=35addab5-09db-4f8a-9c69-6fbce33ecc37"
  ],
  "xem": [
   "Nhãn FDA: chưa xác lập ở trẻ em; SmPC EU: không có liều điều trị cho trẻ < 12 tuổi – liều điều trị trẻ em chỉ từ Stanford.",
   "CrCl trong công thức 3 × BSA × CrCl là Schwartz cũ (hệ số k), khác eGFR 0,413 của khung Tính chỉ số."
  ]
 },
 {
  "k": [
   "voriconazol",
   "voriconazole"
  ],
  "name": "Voriconazol",
  "dose": "2–< 12 tuổi và 12–14 tuổi < 50 kg (FDA): nạp 9 mg/kg mỗi 12h × 24h đầu, sau đó 8 mg/kg mỗi 12h (TTM) – aspergillus xâm lấn, nấm Candida máu/mô sâu, Scedosporium, Fusarium\nNấm Candida thực quản: 4 mg/kg mỗi 12h, không nạp\n12–14 tuổi ≥ 50 kg và ≥ 15 tuổi: liều người lớn – nạp 6 mg/kg mỗi 12h × 24h, sau đó 4 mg/kg mỗi 12h (Candida máu: 3–4 mg/kg)\nChỉnh từng bước 1 mg/kg theo đáp ứng, dung nạp\nTối đa: 400 mg/liều (Stanford)",
  "gfr": "Không chỉnh liều\nDạng TM chứa SBECD tích lũy khi CrCl < 50 mL/min → nên chuyển uống, trừ khi lợi ích lớn hơn nguy cơ (FDA, người lớn)\nTrẻ em: FDA chưa xác lập chỉnh liều theo thận; Stanford: không chỉnh, thận trọng khi eGFR < 30, chuyển đường ruột khi được",
  "crrt": "Stanford: không chỉnh (CKRT xếp cùng cột CrCl > 50 mL/min/1,73m²)",
  "mon": "Đo nồng độ đáy ngày 5 và 4 ngày sau mỗi lần đổi liều; lặp lại 1 tuần sau lần đầu\nMục tiêu 1–5,5 mcg/mL (bệnh nặng: một số chuyên gia nhắm ≥ 2); > 5,5 tăng độc tính thị giác, thần kinh, gan (Stanford)\nMen gan, điện giải, QTc",
  "note": "< 2 tuổi: chưa xác lập. Truyền 1–3h, tối đa 3 mg/kg/giờ. Suy gan: trẻ em chưa xác lập; người lớn Child-Pugh A–B giảm ½ liều duy trì. Nhiều tương tác thuốc (ức chế mạnh CYP3A4).",
  "src": "Nhãn FDA VFEND (rev 11/2026); Stanford Children's ASP 2026, bảng chỉnh liều thận (rev 1/2024), Azole TDM Guidance (cập nhật 5/2025)",
  "urls": [
   "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=08d08721-1f4c-478a-8abf-d9c402d50553",
   "https://labeling.pfizer.com/ShowLabeling.aspx?id=618",
   "https://www.stanfordchildrens.org/content-public/pdf/antimicrobial-stewardship-program/pediatric-renal-antibiotic-dosing-recommendations.pdf",
   "https://www.stanfordchildrens.org/content-public/pdf/antimicrobial-stewardship-program/azole-antifungal-therapeutic-drug-monitoring-guidance.pdf"
  ],
  "xem": [
   "FDA và Stanford khác nhau về liều nạp, liều duy trì và tuổi bắt đầu dùng liều người lớn."
  ]
 },
 {
  "k": [
   "anidulafungin"
  ],
  "name": "Anidulafungin",
  "dose": "≥ 1 tháng tuổi: nạp 3 mg/kg (tối đa 200 mg) ngày 1, sau đó 1,5 mg/kg (tối đa 100 mg) 1 lần/ng (TTM)\nThời gian: ít nhất 14 ngày sau lần cấy dương tính cuối\n< 1 tháng: chưa xác lập (EU: không khuyến cáo)",
  "gfr": "Không hiệu chỉnh (kể cả chạy thận nhân tạo)",
  "note": "Chỉ định trẻ em: nấm Candida máu, Candida xâm lấn; chưa xác lập cho nấm thực quản (FDA). Không thẩm tách được, dùng không cần theo giờ lọc. Không chỉnh liều khi suy gan. Truyền ≤ 1,1 mg/phút; nồng độ pha cuối 0,77 mg/mL. Chứa fructose: tránh ở người không dung nạp fructose di truyền (EU).",
  "src": "Nhãn FDA Eraxis (rev 5/2023); SmPC Ecalta (UK, rev 10/2025)",
  "urls": [
   "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a88d9010-55fb-4a02-baff-042cd27688ea",
   "https://www.medicines.org.uk/emc/product/454/smpc"
  ]
 },
 {
  "k": [
   "yeu to dong mau viii",
   "yeu to viii",
   "factor viii",
   "haemoctin"
  ],
  "name": "Yếu tố đông máu VIII",
  "dose": "Số IU cần = cân nặng (kg) × mức FVIII muốn tăng (% = IU/dL) × 0,5 (1 IU/kg làm tăng FVIII 1–2%)\nChảy máu khớp sớm, cơ, miệng: 20–40%, lặp mỗi 12–24h, ít nhất 1 ngày\nChảy máu khớp, cơ rộng hơn, tụ máu: 30–60%, mỗi 12–24h × 3–4 ngày hoặc hơn\nChảy máu đe dọa tính mạng: 60–100%, mỗi 8–24h đến khi hết nguy hiểm\nTiểu phẫu (kể cả nhổ răng): 30–60%, mỗi 24h, ít nhất 1 ngày đến khi lành\nĐại phẫu: 80–100% trước và sau mổ, mỗi 8–24h đến khi vết mổ lành, sau đó ít nhất 7 ngày giữ 30–60%\nDự phòng dài hạn (thể nặng): 20–40 IU/kg mỗi 2–3 ngày\nTrẻ nhỏ: có thể cần khoảng cách ngắn hơn hoặc liều cao hơn",
  "mon": "Đo hoạt tính FVIII để chỉnh liều; đại phẫu bắt buộc theo dõi đông máu (SmPC). WFH: đo đỉnh 15–30 phút sau tiêm; khi mổ hoặc chảy máu nặng cần tiêm nhiều lần thì đo cả đáy. Theo dõi xuất hiện chất ức chế (inhibitor)",
  "note": "Tiêm TM chậm, không quá 2–3 mL/phút. Trẻ nhẹ cân, thừa cân có thể cần chỉnh liều. Thời gian bán thải ngắn hơn ở trẻ nhỏ (WFH). WFH 2020, Bảng 7-2 – mức liều cao, hemophilia A (đỉnh IU/dL, số ngày): khớp 40–60 (1–2); cơ nông 40–60 (2–3); cơ thắt lưng chậu, cơ sâu 80–100 (1–2) rồi 30–60 (3–5); nội sọ 80–100 (1–7) rồi 50 (8–21); họng – cổ 80–100 (1–7) rồi 50 (8–14); tiêu hóa 80–100 (7–14) rồi 50; thận 50 (3–5); vết rách sâu 50 (5–7); đại phẫu: trước mổ 80–100, sau mổ 60–80 (ngày 1–3), 40–60 (ngày 4–6), 30–50 (ngày 7–14); tiểu phẫu: trước mổ 50–80, sau mổ 30–80 (ngày 1–5).",
  "src": "SmPC Haemoctin 250/500/1000 (UK, Biotest Pharma, rev 09/2025); WFH Guidelines for the Management of Hemophilia, 3rd ed. 2020",
  "urls": [
   "https://www.medicines.org.uk/emc/product/579/smpc",
   "https://www1.wfh.org/publications/files/pdf-1863.pdf",
   "https://doi.org/10.1111/hae.14046"
  ],
  "xem": [
   "Liều theo SmPC Haemoctin bản Anh (250/500/1000) và WFH 2020; đối chiếu tờ hướng dẫn Haemoctin SDH trong hộp thuốc."
  ]
 }
]''')
THEM_TU_KHOA = {'Ticarcillin/Clavulanic': ['ticarcilin']}  # bảng pha ghi "Ticarcilin" (một chữ l)


def bo_dau(s):
    s = unicodedata.normalize('NFD', str(s or '').lower())
    return ''.join(c for c in s if unicodedata.category(c) != 'Mn').replace('đ', 'd')


def sach(s):
    """Bỏ khoảng trắng thừa từng dòng, bỏ dòng trống, gạch đầu dòng thống nhất '- '."""
    dong = []
    for d in str(s or '').replace('\r', '').split('\n'):
        d = re.sub(r'[ \t ]+', ' ', d).strip()
        if d:
            dong.append(re.sub(r'^-(?=\S)', '- ', d))
    return '\n'.join(dong)


def sua(ban_ghi, truong, cu, moi, nhan):
    gt = ban_ghi[truong]
    if cu == '':
        assert gt == '', f'{nhan}: {truong} không còn trống ({gt!r})'
        ban_ghi[truong] = moi
    else:
        assert cu in gt, f'{nhan}: không thấy {cu!r} trong {truong} ({gt[:80]!r})'
        ban_ghi[truong] = gt.replace(cu, moi).strip()


def doc_bang_pha(duong):
    ws = openpyxl.load_workbook(duong, data_only=True)['RAW']
    rows = [['' if v is None else v for v in r] for r in ws.iter_rows(values_only=True)]
    cot = {'ten': 'ten thuoc', 'hc': 'hoat chat', 'dang': 'dang bao che', 'pha': 'huong dan pha',
           'bq': 'bao quan', 'gc': 'ghi chu', 'nhom': 'phan loai', 'ngay': 'thoi gian nhap'}
    for i, r in enumerate(rows[:12]):
        tieu_de = [bo_dau(c) for c in r]
        vi_tri = {k: next((j for j, c in enumerate(tieu_de) if v in c), None) for k, v in cot.items()}
        if vi_tri['ten'] is not None and vi_tri['pha'] is not None:
            break
    else:
        raise SystemExit('Không thấy dòng tiêu đề trong tab RAW')
    ds = []
    for r in rows[i + 1:]:
        g = {k: r[j] if j is not None and j < len(r) else '' for k, j in vi_tri.items()}
        if not (g['ten'] or g['hc']) or not g['pha']:
            continue
        ngay = g['ngay']
        rec = {k: sach(g[k]) for k in cot if k != 'ngay'}
        rec['ten'] = rec['ten'] or rec['hc']
        rec['ngay'] = ngay.strftime('%d/%m/%Y') if isinstance(ngay, datetime.datetime) else ''
        ds.append(rec)
    return ds


NOI_SAU = ('Tối đa', 'đạt được liều', 'mỗi', 'glucose', '>', 'CN:', 'sau đó', 'nếu')


def noi_dong(s):
    """Bảng liều chép từ PDF nên hay xuống dòng giữa câu ("Tối đa 1↵g/liều"): nối lại dòng tiếp theo
    khi nó bắt đầu bằng chữ thường hoặc '(' hay dòng trước dừng ở chữ chưa hết câu."""
    ra = []
    for d in s.split('\n'):
        if ra and (d[0].islower() or d[0] == '(' or ra[-1].endswith(NOI_SAU)):
            ra[-1] += ' ' + d
        else:
            ra.append(d)
    return '\n'.join(ra)


def doi_viet_tat(d):
    """Bảng liều viết TTM = truyền, TMC = tiêm TM chậm; bảng pha (và công cụ) viết TTM = tiêm TM, Tr.TM = truyền."""
    for f in ('dose', 'gfr', 'crrt', 'mon', 'note'):
        if d.get(f):
            d[f] = re.sub(r'\bTMC\b', 'TTM chậm', re.sub(r'\bTTM\b', 'Tr.TM', d[f]))


def doc_bang_lieu(duong):
    truong = {'Hoạt chất khớp': 'k', 'Tên hiển thị': 'name', 'Liều thường dùng': 'dose', 'Chỉnh liều theo eGFR': 'gfr',
              'Liều CRRT': 'crrt', 'Theo dõi nồng độ': 'mon', 'Lưu ý liều': 'note'}
    ds = []
    for r in csv.DictReader(io.open(duong, encoding='utf-8')):
        d = {truong[k]: noi_dong(sach(v)) for k, v in r.items() if k in truong}
        d['k'] = [bo_dau(x).strip() for x in re.split(r'[;,]', d['k']) if x.strip()]
        doi_viet_tat(d)
        d['src'] ='Bảng liều kháng sinh nhi kèm bảng pha thuốc (Nelson 2022, Micromedex, UpToDate, Stanford 2023, DTQG 2023, Harriet Lane 23rd)'
        ds.append(d)
    return ds


def theo_ngay(s):  # 'dd/mm/yyyy' → 'yyyymmdd' để so sánh
    return s[6:] + s[3:5] + s[:2]


def khoa(ten):
    return re.sub(r'[^a-z0-9]+', '-', bo_dau(ten)).strip('-')


def main(pha_xlsx, lieu_csv, ra_js):
    thuoc = doc_bang_pha(pha_xlsx)
    theo_ten = {}
    for t in thuoc:
        theo_ten.setdefault(t['ten'], []).append(t)
    for ten, truong, cu, moi in SUA_THUOC:
        assert ten in theo_ten, f'Không thấy thuốc {ten!r}'
        for t in theo_ten[ten]:
            sua(t, truong, cu, moi, ten)
    for ten in BO_THUOC:
        assert ten in theo_ten, f'Không thấy thuốc cần bỏ {ten!r}'
    thuoc = [t for t in thuoc if t['ten'] not in BO_THUOC]
    # dòng trùng tên: phải trùng cả nội dung, giữ ngày nhập muộn nhất
    gon = {}
    for t in thuoc:
        k = bo_dau(t['ten'])
        if k in gon:
            a = {f: v for f, v in gon[k].items() if f != 'ngay'}
            b = {f: v for f, v in t.items() if f != 'ngay'}
            assert a == b, f'Hai dòng cùng tên khác nội dung: {t["ten"]}'
            if theo_ngay(t['ngay']) > theo_ngay(gon[k]['ngay']):
                gon[k] = t
        else:
            gon[k] = t
    thuoc = list(gon.values())
    for t in thuoc:
        assert t['nhom'] in NHOM, f'{t["ten"]}: phân loại lạ {t["nhom"]!r}'

    lieu = [d for d in doc_bang_lieu(lieu_csv) if d['name'] not in BO_LIEU]
    theo_lieu = {d['name']: d for d in lieu}
    for ten, truong, cu, moi, ly_do in SUA_LIEU:
        assert ten in theo_lieu, f'Không thấy liều {ten!r}'
        sua(theo_lieu[ten], truong, cu, moi, ten)
        if ly_do:
            theo_lieu[ten].setdefault('sua', []).append(ly_do)
    for ten, ghi_chu in XEM_LIEU.items():
        assert ten in theo_lieu, f'Không thấy liều {ten!r}'
        theo_lieu[ten]['xem'] = ghi_chu
    for ten, them in THEM_TU_KHOA.items():
        theo_lieu[ten]['k'] += them
    for d in LIEU_BO_SUNG:
        assert d['name'] not in theo_lieu, f'Liều bổ sung trùng tên {d["name"]}'
        d = dict(d, bs=1)
        doi_viet_tat(d)
        lieu.append(d)
        theo_lieu[d['name']] = d

    # gắn liều: hoạt chất (bỏ dấu) chứa từ khóa; liều phối hợp (avibactam…) đứng trước trong bảng nên khớp trước
    dung = set()
    for t in thuoc:
        hc = bo_dau(t['hc'] + ' ' + t['ten'])
        khop = [d for d in lieu if any(k in hc for k in d['k'])]
        t['lieu'] = khoa(khop[0]['name']) if khop else ''
        if khop:
            dung.add(khop[0]['name'])
        if len(khop) > 1:
            print('  nhiều liều khớp:', t['ten'], '→', [d['name'] for d in khop], '– lấy', khop[0]['name'])
    print('Chưa có liều:', sorted({t['hc'] for t in thuoc if not t['lieu']}))
    thua = [d['name'] for d in lieu if d['name'] not in dung]
    assert not thua, f'Liều không gắn vào thuốc nào: {thua}'

    thuoc.sort(key=lambda t: (bo_dau(t['hc']), bo_dau(t['ten'])))
    LIEU = {khoa(d['name']): {f: d[f] for f in ('name', 'dose', 'gfr', 'crrt', 'mon', 'note', 'src', 'urls', 'bs', 'sua', 'xem') if d.get(f)} for d in lieu}
    ngay = max((t['ngay'] for t in thuoc if t['ngay']), key=theo_ngay)
    with open(ra_js, 'w', encoding='utf-8', newline='\n') as f:
        f.write('/* Tạo tự động bằng tao-du-lieu/tao-thuoc.py – không sửa tay. */\n')
        f.write('var THUOC_NGAY = ' + json.dumps(ngay) + ';\n')
        f.write('var LIEU = {\n' + ',\n'.join(json.dumps(k) + ': ' + json.dumps(v, ensure_ascii=False) for k, v in LIEU.items()) + '\n};\n')
        f.write('var THUOC = [\n' + ',\n'.join(json.dumps(t, ensure_ascii=False) for t in thuoc) + '\n];\n')
    print(f'{len(thuoc)} thuốc, {len(LIEU)} mục liều ({len(LIEU_BO_SUNG)} bổ sung), dữ liệu đến {ngay} → {ra_js}')


if __name__ == '__main__':
    main(*sys.argv[1:4])
