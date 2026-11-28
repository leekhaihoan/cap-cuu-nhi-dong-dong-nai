# -*- coding: utf-8 -*-
"""Tạo file du-lieu/icd10.js (danh mục ICD-10 đầy đủ) cho công cụ tra mã ICD của Khoa Cấp cứu.

Nguồn: danh mục ICD-10 ban hành kèm TT 06/2026/TT-BYT (áp dụng từ 01/07/2026, đã gồm sửa đổi QĐ 1849/QĐ-BYT),
bản điện tử FHIR của HL7 Việt Nam:
  https://downloads.fhir.hl7.org.vn/core/0.10.0/terminology/clinical/CodeSystem-vn-icd10-cs.full.json
File JSON nguồn (10,5 MB) không đưa vào kho; tải về một thư mục riêng rồi chạy:
  python -I tao-du-lieu/tao-icd.py <CodeSystem-vn-icd10-cs.full.json> du-lieu/icd10.js

Lấy mọi mã đang hiệu lực dùng để ghi (mã lá: 3, 4 hoặc 5 ký tự), kèm tên tiếng Anh, hướng dẫn mã hóa (bao gồm/loại trừ),
cờ sử dụng của WHO (không dùng làm bệnh chính, nên dùng mã chi tiết hơn…). Thêm từ khóa, chữ viết tắt hay gõ ở Nhi khoa
và danh sách mã hay dùng tại Cấp cứu Nhi (MA_HAY_DUNG). Sửa từ khóa / mã hay dùng ở file này rồi chạy lại, không sửa icd10.js.
"""
import json
import re
import sys
import unicodedata
from datetime import date

SRC, OUT = sys.argv[1], sys.argv[2]

# Mã hay dùng tại Cấp cứu Nhi: hiện thành nút bấm nhanh khi ô tìm còn trống và xếp lên đầu kết quả tìm.
# Mỗi dòng: "mã=tên ngắn trên nút".
MA_HAY_DUNG = [
    ('Hô hấp', """J18.9=Viêm phổi; J18.0=Viêm phế quản phổi; J21.9=Viêm tiểu phế quản; J21.0=Viêm tiểu phế quản do RSV;
        J15.7=Viêm phổi Mycoplasma; J45.9=Hen phế quản; J46=Cơn hen ác tính; J05.0=Viêm thanh quản cấp (croup);
        J20.9=Viêm phế quản cấp; J06.9=Nhiễm khuẩn hô hấp trên; J00=Viêm mũi họng cấp; J02.9=Viêm họng cấp;
        J03.9=Viêm amidan cấp; H66.9=Viêm tai giữa; J96.00=Suy hô hấp cấp típ I; T17.9=Dị vật đường thở"""),
    ('Truyền nhiễm – nhiễm trùng', """A97.0=SXH Dengue; A97.1=SXH có dấu hiệu cảnh báo; A97.2=SXH Dengue nặng; B08.4=Tay chân miệng;
        B08.5=Viêm họng mụn nước (herpangina); J11.1=Cúm; U07.1=COVID-19; B01.9=Thủy đậu; B05.9=Sởi; A37.9=Ho gà;
        B34.9=Nhiễm siêu vi; A41.9=Nhiễm khuẩn huyết; R57.2=Sốc nhiễm khuẩn"""),
    ('Tiêu hóa', """A09.0=Tiêu chảy cấp nhiễm trùng; A09.9=Viêm dạ dày ruột (chưa rõ căn nguyên); A08.0=Tiêu chảy do Rotavirus;
        E86=Mất nước; R11=Nôn ói; K56.1=Lồng ruột; K35.8=Viêm ruột thừa cấp; K40.3=Thoát vị bẹn nghẹt;
        K92.2=Xuất huyết tiêu hóa; R10.4=Đau bụng; K59.0=Táo bón; T18.9=Dị vật đường tiêu hóa"""),
    ('Thần kinh', """R56.0=Sốt co giật; R56.8=Co giật; G40.9=Động kinh; G41.9=Trạng thái động kinh; G03.9=Viêm màng não;
        G00.9=Viêm màng não mủ; A86=Viêm não do virus; R40.2=Hôn mê"""),
    ('Sốt – chuyển hóa – huyết học', """R50.9=Sốt; E16.2=Hạ đường huyết; E87.1=Hạ natri máu; E87.6=Hạ kali máu;
        E10.1=Nhiễm toan ceton (ĐTĐ típ 1); E43=Suy dinh dưỡng nặng; D64.9=Thiếu máu; D69.3=Xuất huyết giảm tiểu cầu;
        D69.0=Ban xuất huyết dạng thấp (Henoch)"""),
    ('Dị ứng – ngộ độc – côn trùng', """T78.2=Sốc phản vệ; T78.4=Dị ứng; L50.9=Mày đay; A05.9=Ngộ độc thực phẩm;
        T39.1=Ngộ độc paracetamol; T60.0=Ngộ độc thuốc trừ sâu; T63.4=Ong đốt; T63.0=Rắn cắn"""),
    ('Chấn thương – tai nạn', """S06.00=Chấn động não; S06.90=Chấn thương sọ não (tổn thương nội sọ); S00.9=Chấn thương phần mềm vùng đầu;
        S01.0=Vết thương da đầu; S53.0=Trật đầu xương quay (kéo trật khuỷu); T30.0=Bỏng; T75.1=Đuối nước;
        T75.4=Điện giật; W19=Té ngã (nguyên nhân); W54=Chó cắn (nguyên nhân)"""),
    ('Sơ sinh', """P59.9=Vàng da sơ sinh; P36.9=Nhiễm khuẩn huyết sơ sinh; P22.9=Suy hô hấp sơ sinh; P80.9=Hạ thân nhiệt sơ sinh;
        P07.3=Sinh non"""),
    ('Khác', """N39.0=Nhiễm trùng tiểu; N00.9=Viêm cầu thận cấp; N04.9=Hội chứng thận hư; N44=Xoắn tinh hoàn;
        M30.3=Bệnh Kawasaki; I40.9=Viêm cơ tim cấp; I47.1=Nhịp nhanh trên thất; L03.9=Viêm mô tế bào; L01.0=Chốc;
        H10.9=Viêm kết mạc; R21=Phát ban"""),
]

# Từ khóa thêm cho từng mã. Khóa là mã (J18.9) hoặc mã 3 ký tự (J18 = mọi mã con).
KW = {
    'A97': 'SXH, SXHD, sốt xuất huyết, dengue', 'A97.1': 'SXH có dấu hiệu cảnh báo, SXH DHCB',
    'A97.2': 'SXH nặng, sốc SXH, sốc dengue', 'B08.4': 'tay chân miệng, TCM, EV71, enterovirus',
    'B08.5': 'herpangina, viêm họng mụn nước',
    'A09': 'tiêu chảy cấp, TCC, rối loạn tiêu hóa, RLTH, viêm dạ dày ruột cấp',
    'K52.9': 'rối loạn tiêu hóa, RLTH', 'A08': 'tiêu chảy do virus', 'A08.0': 'tiêu chảy do rota, rotavirus',
    'A03': 'lỵ, tiêu đàm máu, tiêu nhầy máu', 'E86': 'mất nước', 'R11': 'ói, nôn ói', 'R50': 'sốt',
    'R56.0': 'sốt co giật, SCG, co giật do sốt cao', 'J21': 'VTPQ', 'J21.0': 'RSV', 'J12.1': 'RSV',
    'J18': 'VP', 'J18.0': 'VPQP', 'J15.7': 'mycoplasma', 'J05.0': 'croup, viêm thanh khí phế quản',
    'J45': 'hen, suyễn, HPQ, cơn hen', 'J46': 'cơn hen nặng, hen ác tính, cơn hen cấp nặng',
    'J00': 'cảm lạnh, cảm, VMH', 'J06.9': 'NKHHT, NTHHT, nhiễm khuẩn hô hấp trên',
    'J22': 'NKHHD, nhiễm khuẩn hô hấp dưới', 'J96': 'SHH, suy hô hấp', 'P22': 'suy hô hấp sơ sinh, SHH sơ sinh',
    'J10': 'cúm A, cúm B, influenza', 'J11': 'cúm', 'U07.1': 'covid, corona, SARS-CoV-2', 'U10': 'MIS-C, MISC',
    'B05': 'sởi', 'B01': 'trái rạ, thủy đậu', 'B26': 'quai bị', 'A37': 'ho gà',
    'T17': 'dị vật đường thở, hóc dị vật', 'T18': 'nuốt dị vật, nuốt đồng xu, nuốt pin',
    'T78.2': 'phản vệ, SPV', 'T78.0': 'phản vệ do thức ăn', 'T88.6': 'sốc phản vệ do thuốc, phản vệ do thuốc',
    'T78.3': 'phù Quincke', 'L50': 'mề đay, nổi mề đay',
    'T63.4': 'ong đốt, ong chích, kiến cắn', 'T63.0': 'rắn cắn', 'T63.2': 'bọ cạp cắn, bò cạp', 'W54': 'chó cắn',
    'W55': 'mèo cắn, chuột cắn', 'T39.1': 'ngộ độc paracetamol, quá liều paracetamol, acetaminophen',
    'T60': 'ngộ độc thuốc trừ sâu', 'T60.0': 'phospho hữu cơ, PHC', 'A05': 'ngộ độc thực phẩm, NĐTP',
    'T62': 'ngộ độc thức ăn, ngộ độc nấm', 'T51': 'ngộ độc rượu', 'T58': 'ngộ độc khí CO, ngộ độc khí than',
    'S06': 'CTSN, chấn thương sọ não, chấn thương đầu', 'S00': 'chấn thương phần mềm, trầy xước',
    'S01.0': 'vết thương da đầu, VTDĐ', 'S53.0': 'kéo trật khớp khuỷu, trật khớp khuỷu, bán trật đầu xương quay',
    'S52': 'gãy xương cẳng tay, gãy tay', 'S42': 'gãy xương cánh tay', 'S72': 'gãy xương đùi',
    'S82': 'gãy xương cẳng chân', 'T30': 'phỏng', 'T75.1': 'đuối nước, chết đuối', 'T75.4': 'điện giật',
    'T67.0': 'sốc nhiệt', 'M30.3': 'Kawasaki', 'I47.1': 'SVT, nhịp nhanh kịch phát trên thất, NNKPTT',
    'N39.0': 'NTT, nhiễm trùng tiểu, nhiễm khuẩn tiết niệu', 'N00': 'VCTC, viêm cầu thận cấp',
    'N04': 'HCTH, thận hư', 'N47': 'nghẹt bao quy đầu', 'K40.3': 'thoát vị bẹn nghẹt, TVB nghẹt',
    'K56.1': 'lồng ruột, LR', 'K35': 'VRT', 'K92.2': 'XHTH', 'D69.3': 'XHGTC, ITP',
    'D69.0': 'Henoch, Schonlein Henoch, ban xuất huyết dạng thấp', 'P59': 'vàng da sơ sinh, VDSS',
    'P36': 'nhiễm trùng sơ sinh, NTSS, nhiễm khuẩn sơ sinh', 'P80': 'hạ thân nhiệt sơ sinh',
    'E16.2': 'hạ đường huyết, HĐH', 'E87.1': 'hạ natri máu, hạ Na', 'E87.6': 'hạ K', 'E87.2': 'toan chuyển hóa, toan máu',
    'E10.1': 'DKA, nhiễm toan ceton', 'G40': 'ĐK', 'G41': 'TTĐK', 'G00': 'VMNM, viêm màng não mủ', 'G03': 'VMN',
    'A83.0': 'viêm não Nhật Bản', 'A41': 'NKH, nhiễm trùng huyết, nhiễm khuẩn huyết, sepsis',
    'R57.2': 'sốc nhiễm khuẩn, SNK', 'R57.1': 'sốc mất nước', 'L01': 'chốc lở', 'L03': 'VMTB, viêm mô tế bào',
    'H10': 'đau mắt đỏ, VKM', 'H65': 'VTG', 'H66': 'VTG', 'E43': 'SDD nặng', 'E44': 'SDD', 'E46': 'SDD',
    'R04.0': 'chảy máu mũi', 'R21': 'phát ban, nổi ban', 'B09': 'sốt phát ban', 'B34.9': 'nhiễm siêu vi, sốt siêu vi',
    'R68.1': 'quấy khóc', 'R63.3': 'bú kém, biếng ăn', 'R06.2': 'khò khè', 'J38.5': 'co thắt thanh quản',
    'K21': 'GERD, trào ngược', 'R51': 'nhức đầu', 'R55': 'xỉu', 'D50': 'thiếu máu thiếu sắt', 'B54': 'sốt rét',
    'A01.0': 'thương hàn', 'B15': 'viêm gan A', 'Z03': 'theo dõi', 'J69.0': 'hít sặc, sặc sữa, viêm phổi hít',
    'P24': 'hít phân su, hít sặc sơ sinh', 'P07': 'sinh non, non tháng', 'P05': 'nhẹ cân',
    'R40': 'rối loạn tri giác, RLTG, lơ mơ', 'Q21.0': 'TLT', 'Q21.1': 'TLN', 'Q25.0': 'còn ống động mạch, COĐM, PDA',
}

# Tên gọi khác, chữ viết tắt: mã có một cụm trong nhóm thì được thêm các cụm còn lại làm từ khóa
DONG_NGHIA = """nhiễm trùng|nhiễm khuẩn; viêm phổi|VP; viêm phế quản phổi|VPQP; viêm tiểu phế quản|VTPQ; viêm phế quản|VPQ;
nôn|ói|mửa; sốt xuất huyết|SXH; thuỷ đậu|trái rạ; amydan|amidan|amiđan; động kinh|ĐK; viêm màng não|VMN;
đái tháo đường|tiểu đường|ĐTĐ; tăng huyết áp|cao huyết áp|THA; nhiễm trùng đường tiết niệu|nhiễm trùng tiểu|NTT;
suy hô hấp|SHH; ngộ độc|tác động độc hại|nhiễm độc; dị vật|hóc; bỏng|phỏng; suy dinh dưỡng|SDD;
hen phế quản|suyễn|HPQ; sốc|shock; nhiễm trùng hệ thống|nhiễm trùng huyết|nhiễm khuẩn huyết|NKH|sepsis;
lồng ruột|LR; viêm ruột thừa|VRT; mày đay|mề đay; virus|siêu vi|vi rút; vi khuẩn|VK; giảm thể tích|mất nước;
tràn khí màng phổi|TKMP; tràn dịch màng phổi|TDMP; viêm tai giữa|VTG; viêm mũi họng|VMH;
hội chứng thận hư|HCTH; hội chứng|HC; xuất huyết tiêu hoá|XHTH; chấn thương|CT; vết thương|VT;
ngạt nước|đuối nước; say nắng|sốc nhiệt; tác động của dòng điện|điện giật; tiểu máu|đái máu; bí tiểu|bí đái;
viêm dạ dày - ruột|viêm dạ dày ruột|viêm dạ dày cấp; xuất huyết|XH; gãy|gẫy"""

TYPO = [('tụỵ', 'tuỵ')]


def nfc(s):
    return unicodedata.normalize('NFC', s)


def fold(s):
    s = unicodedata.normalize('NFD', s.lower())
    return ''.join(ch for ch in s if not unicodedata.combining(ch)).replace('đ', 'd')


def words(s):
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', fold(s).replace('.', '')).strip() + ' '


def clean(s):
    s = nfc((s or '').strip()).replace('|', '/').replace('\n', ' ')
    s = re.sub(r'(?<=\w)- (?=\w)', '-', s)     # "COVID- 19" → "COVID-19"
    for a, b in TYPO:
        s = s.replace(a, b)
    return re.sub(r'\s+', ' ', s)


def prop(x, k):
    for p in x.get('property', []):
        if p['code'] == k:
            return p.get('valueBoolean', p.get('valueString', p.get('valueInteger')))
    return None


# Khoảng 1.000 đoạn hướng dẫn trong file nguồn bị đan chữ ở đầu đoạn (lỗi trích từ PDF, vd "m-Lụocạ ki htráừc :( Avi6ê9m.8 †)").
# Nhận ra bằng luật âm tiết tiếng Việt trên 6 chữ đầu: hai dấu thanh trong một âm tiết, phụ âm/vần không có trong tiếng Việt,
# chữ xen số. Đoạn lỗi thì bỏ hẳn. Tên riêng nước ngoài có dấu ở đầu đoạn (vd Schönberg) cũng bị bỏ – chấp nhận.
TONE = set('\u0300\u0301\u0303\u0309\u0323')
SYL = re.compile(r'^(ngh|ng|gh|gi|kh|nh|ph|qu|th|tr|ch|[bcdđghklmnpqrstvx])?[aăâeêioôơuưy]+(ch|ng|nh|[cmnpt])?$')


def chu_hong(w):
    if re.search(r'[^\W\d_]\d[^\W\d_]', w):
        return True
    if not re.search(r'[^\x00-\x7fđĐ]', w):
        return False
    for q in re.split(r'\W+', w.lower()):
        if not re.search(r'[^\x00-\x7fđ]', q):    # phần không có chữ có dấu (mã, tên nước ngoài): bỏ qua
            continue
        dq = unicodedata.normalize('NFD', q)
        if sum(c in TONE for c in dq) > 1:
            return True
        base = nfc(''.join(c for c in dq if c not in TONE))
        if base and not SYL.match(base):
            return True
    return False


def doan_hong(v):
    return any(chu_hong(w) for w in v.split()[:6])


def en_of(x):
    for d in x.get('designation', []):
        if d.get('language', 'en').startswith('en'):
            return clean(d.get('value'))
    return clean(x.get('definition', ''))


d = json.load(open(SRC, encoding='utf-8'))
allc = []


def walk(cs):
    for x in cs:
        allc.append(x)
        walk(x.get('concept', []))


walk(d['concept'])

nhom, rows, hd, hd_hong, ten_hong = [], [], [], 0, []
for x in allc:
    c = x['code']
    if not re.match(r'^[A-Z]\d\d(\.\d{1,2})?$', c) or prop(x, 'inactive'):
        continue
    n = clean(x['display'])
    g = clean(prop(x, 'coding-guidance'))
    if g and doan_hong(g):
        hd_hong += 1
    elif g:
        hd.append(c + '|' + g)
    if any(chu_hong(w) for w in n.split()[:6]):
        ten_hong.append(c + ' ' + n)
    if len(c) == 3:
        nhom.append(c + '|' + n)
    if not prop(x, 'leaf'):
        continue
    fl = ''.join(f for f, k in [('p', 'not-primary-diagnosis'), ('d', 'discouraged-primary-diagnosis'),
                                ('s', 'superseded-by-more-specific'), ('f', 'female-only'), ('m', 'male-only')] if prop(x, k))
    rows.append([c, n, en_of(x), fl])

codes = {r[0] for r in rows}
fav, fav_set, loi = [], set(), []
for ten, s in MA_HAY_DUNG:
    items = []
    for it in re.split(r';\s*', s.strip()):
        c, nm = [t.strip() for t in it.split('=')]
        if c not in codes:
            loi.append('Mã hay dùng không có trong danh mục: ' + c)
        items.append([c, nm])
        fav_set.add(c)
    fav.append({'ten': ten, 'ma': items})
for k in KW:
    if not any(c == k or c.startswith(k + '.') for c in codes):
        loi.append('Từ khóa không khớp mã nào: ' + k)

syn = [[p.strip() for p in g.split('|')] for g in re.split(r';\s*', DONG_NGHIA.strip())]
syn = [[(p, words(p)) for p in g] for g in syn]

lines, nkw = [], 0
for c, n, en, fl in rows:
    ks = list(dict.fromkeys(KW[k] for k in (c[:3], c) if k in KW))
    s = words(n + ' ' + ' '.join(ks))
    for g in syn:
        if any(w in s for _, w in g):
            ks += [p for p, w in g if w not in s]
    if ks:
        nkw += 1
    lines.append(('*' if c in fav_set else '') + '|'.join([c, n, en, ', '.join(ks), fl]).rstrip('|'))

out = {
    'phienBan': d.get('version', ''), 'ngayTao': date.today().isoformat(),
    'nguon': 'Danh mục ICD-10 ban hành kèm Thông tư 06/2026/TT-BYT (áp dụng từ 01/07/2026, gồm sửa đổi theo QĐ 1849/QĐ-BYT); '
             'bản điện tử FHIR của cộng đồng HL7 Việt Nam',
    'hayDung': fav, 'nhom': '\n'.join(nhom), 'ma': '\n'.join(lines), 'huongDan': '\n'.join(hd),
}
js = ('// Tạo tự động bởi tao-du-lieu/tao-icd.py – không sửa tay.\n'
      'var ICD10 = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
open(OUT, 'w', encoding='utf-8', newline='\n').write(js)
for l in loi:
    print(l)
print('Đã ghi %d mã (%d có từ khóa, %d mã hay dùng), %d nhóm 3 ký tự, %d hướng dẫn; %d byte'
      % (len(lines), nkw, len(fav_set), len(nhom), len(hd), len(js.encode('utf-8'))))
print('Bỏ %d đoạn hướng dẫn bị lỗi chữ trong file nguồn.' % hd_hong)
if ten_hong:
    print('Tên mã có chữ lạ (giữ nguyên, nên xem lại):', len(ten_hong), ten_hong[:15])
