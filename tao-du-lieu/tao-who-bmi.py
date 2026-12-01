"""Tạo du-lieu/who-bmi.js: bảng BMI theo tuổi của WHO (L, M, S theo từng tháng tuổi 0–228, nam và nữ).

Nguồn (tải 6 file vào một thư mục tạm):
  Chuẩn tăng trưởng WHO 2006, 0–5 tuổi – https://www.who.int/toolkits/child-growth-standards/standards/body-mass-index-for-age-bmi-for-age
    .../child-growth-standards/indicators/body-mass-index-for-age/bmi_boys_0-to-2-years_zcores.xlsx   (WHO viết "zcores")
    .../child-growth-standards/indicators/body-mass-index-for-age/bmi_girls_0-to-2-years_zscores.xlsx
    .../child-growth-standards/indicators/body-mass-index-for-age/bmi_boys_2-to-5-years_zscores.xlsx
    .../child-growth-standards/indicators/body-mass-index-for-age/bmi_girls_2-to-5-years_zscores.xlsx
  Tham chiếu tăng trưởng WHO 2007, 5–19 tuổi – https://www.who.int/tools/growth-reference-data-for-5to19-years/indicators/bmi-for-age
    .../growth-reference-5-19-years/bmi-for-age-(5-19-years)/bmi-boys-z-who-2007-exp.xlsx
    .../growth-reference-5-19-years/bmi-for-age-(5-19-years)/bmi-girls-z-who-2007-exp.xlsx
  (... = https://cdn.who.int/media/docs/default-source/child-growth)
Chạy:  python -I tao-du-lieu/tao-who-bmi.py <thư mục 6 file> du-lieu/who-bmi.js

0–23 tháng lấy bảng 0–2 tuổi (chiều dài nằm), 24–60 tháng bảng 2–5 tuổi (chiều cao đứng), 61–228 tháng bảng 2007.
Script đối chiếu các cột SD của WHO với số tính lại từ L, M, S; lệch quá sai số làm tròn thì dừng.
"""
import glob, json, os, sys
import openpyxl

TEP = [  # (mẫu tên file, giới, tháng đầu, tháng cuối lấy từ file này, sai số làm tròn của cột SD)
    ('bmi_boys_0-to-2-years_*.xlsx', 'nam', 0, 23, 0.051),
    ('bmi_boys_2-to-5-years_*.xlsx', 'nam', 24, 60, 0.051),
    ('bmi-boys-z-who-2007-exp.xlsx', 'nam', 61, 228, 0.0006),
    ('bmi_girls_0-to-2-years_*.xlsx', 'nu', 0, 23, 0.051),
    ('bmi_girls_2-to-5-years_*.xlsx', 'nu', 24, 60, 0.051),
    ('bmi-girls-z-who-2007-exp.xlsx', 'nu', 61, 228, 0.0006),
]
COT_SD = {'SD4neg': -4, 'SD3neg': -3, 'SD2neg': -2, 'SD1neg': -1, 'SD0': 0, 'SD1': 1, 'SD2': 2, 'SD3': 3, 'SD4': 4}


def doc(thu_muc, mau, tu, den, sai):
    ten = glob.glob(os.path.join(thu_muc, mau))
    assert len(ten) == 1, ('không thấy hoặc thấy nhiều file', mau, ten)
    dong = list(openpyxl.load_workbook(ten[0], read_only=True, data_only=True).worksheets[0].iter_rows(values_only=True))
    cot = [str(c).strip() for c in dong[0]]
    i = {c: cot.index(c) for c in ('Month', 'L', 'M', 'S')}
    ra = {}
    for r in dong[1:]:
        if r[i['Month']] is None:
            continue
        thang, L, M, S = int(r[i['Month']]), float(r[i['L']]), float(r[i['M']]), float(r[i['S']])
        if not tu <= thang <= den:
            continue
        sd = {k: M * (1 + L * S * k) ** (1 / L) for k in (-3, -2, -1, 0, 1, 2, 3)}
        # ngoài ±3 SD, WHO kéo dài thẳng (khoảng cách SD2–SD3) chứ không theo L, M, S – trang cũng tính z như vậy
        sd[4], sd[-4] = sd[3] + (sd[3] - sd[2]), sd[-3] - (sd[-2] - sd[-3])
        for c, k in COT_SD.items():
            if c in cot:
                assert abs(sd[k] - float(r[cot.index(c)])) <= sai, (mau, thang, c, sd[k], r[cot.index(c)])
        ra[thang] = [L, M, S]
    assert sorted(ra) == list(range(tu, den + 1)), (mau, 'thiếu tháng')
    return ra


def main(thu_muc, ra_js):
    bang = {'nam': {}, 'nu': {}}
    for mau, gioi, tu, den, sai in TEP:
        bang[gioi].update(doc(thu_muc, mau, tu, den, sai))
    for gioi in bang:
        assert sorted(bang[gioi]) == list(range(229)), gioi
    so = {g: [bang[g][t] for t in range(229)] for g in bang}
    with open(ra_js, 'w', encoding='utf-8', newline='\n') as f:
        f.write('/* Tạo tự động bằng tao-du-lieu/tao-who-bmi.py – không sửa tay.\n'
                '   BMI theo tuổi của WHO: phần tử thứ n = [L, M, S] lúc n tháng tuổi (0–228). M = BMI trung vị (bách phân vị 50).\n'
                '   0–23 tháng: chuẩn WHO 2006 (chiều dài nằm); 24–60 tháng: chuẩn WHO 2006 (chiều cao đứng); 61–228 tháng: tham chiếu WHO 2007. */\n')
        f.write('var WHO_BMI = {\n')
        for g in ('nam', 'nu'):
            f.write('"%s": [\n' % g + ',\n'.join(json.dumps(x, separators=(',', ':')) for x in so[g]) + ('\n],\n' if g == 'nam' else '\n]\n'))
        f.write('};\n')
    print('ok', ra_js, {g: len(so[g]) for g in so})


if __name__ == '__main__':
    main(*sys.argv[1:3])
