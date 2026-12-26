(function () {
  'use strict';
  var qs = new URLSearchParams(location.search);
  function hien(p, khach) {
    var quanTri = p && p.vaiTro === 'admin';
    $('chao').textContent = p ? 'Xin chào, ' + (p.ten || p.ma) : 'Tra cứu dành cho khách';
    $('phien').innerHTML = p
      ? '<a class="nut" href="dang-nhap/?doi=1">Đổi mật khẩu</a><button class="nut" id="thoat">Đăng xuất</button>'
      : '<a class="nut chinh" href="dang-nhap/">Đăng nhập</a>';
    if (p) $('thoat').onclick = function () { thoatCongCu(); };
    var thongTin = {
      'tra-icd': ['Tra mã ICD-10', 'Tìm theo mã, tên bệnh hoặc chữ viết tắt.'],
      'pha-thuoc': ['Tra thuốc', 'Cách pha, liều kháng sinh nhi và các công cụ tính.'],
      'lich-tuan': ['Lịch làm việc tuần', p && p.vaiTro === 'xem' ? 'Xem, in và tải lịch phân công.' : 'Xếp lịch, chỉnh sửa và in lịch phân công.'],
      'kham-suc-khoe': ['Khám sức khỏe dịch vụ', p && p.ksk === 'nhap' ? 'Nhập phiếu, thống kê và xuất Excel.' : 'Xem danh sách và thống kê theo tháng.'],
      'cham-cong': ['Chấm công', 'Tính % thời gian chuyên môn và xuất Excel theo mẫu cũ hoặc mới.']
    };
    CONG_CU.filter(function (c) { return duocVao(c.id, p, khach); }).forEach(function (c) {
      var tt = thongTin[c.id] || [c.ten, c.mo];
      var nhom = laTraCuu(c.id) ? 'traCuu' : c.id === 'tai-khoan' ? 'quanLy' : 'congViec';
      $(nhom).insertAdjacentHTML('beforeend', '<a class="the ' + c.id + '" href="' + c.duong + '">' + hinhCongCu(c, 'bieu-tuong') +
        '<span><b>' + esc(tt[0]) + '</b><small>' + esc(tt[1]) + '</small></span><span aria-hidden="true">›</span></a>');
    });
    if (khach && khach.lich && Array.isArray(khach.ngay)) {
      $('buoiKhach').innerHTML = khach.ngay.map(function (d, i) {
        var thu = i === 6 ? 'CN' : 'Thứ ' + (i + 2);
        function o(co) { return co === true ? '<td aria-label="Có phân công khám">✓</td>' : '<td aria-label="Chưa có dữ liệu">—</td>'; }
        return '<tr><th scope="row">' + thu + ' · ' + esc(String(d.ngay).slice(5).split('-').reverse().join('/')) + '</th>' +
          o(d.sang) + o(d.chieu) + '</tr>';
      }).join('');
      $('lichKhach').hidden = false;
      $('lichKhach').open = !$('traCuu').childElementCount;
    }
    $('tuChoi').hidden = !p || !qs.has('tuChoi');
    $('quanTri').hidden = !quanTri;
    $('noiBo').hidden = !$('congViec').childElementCount;
    $('dangTai').hidden = true;
    $('trangChu').hidden = false;
  }
  if (MC.phien() && MC.phien().refresh) vaoCongCu('', hien);
  else if (qs.get('khach') === '1') MC.quyenKhach().then(function (q) {
    if (!tenQuyenKhach(q).length) return location.replace('dang-nhap/');
    hien(null, q);
  }, function () {
    $('dangTai').innerHTML = 'Không kiểm tra được quyền khách. <button class="nut" id="taiLai">Thử lại</button> <a class="nut" href="dang-nhap/">Đăng nhập</a>';
    $('taiLai').onclick = function () { location.reload(); };
  });
  else location.replace('dang-nhap/');
})();
