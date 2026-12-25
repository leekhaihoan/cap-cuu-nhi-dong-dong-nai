(function () {
  'use strict';
  var qs = new URLSearchParams(location.search);
  var dich = CONG_CU.find(function (c) { return c.id === qs.get('ve'); });
  var doi = qs.get('doi') === '1';
  function denDich(p) {
    if (!dich) return location.replace('../');
    if (!duocVao(dich.id, p)) return location.replace('../?tuChoi=1');
    var tuan = dich.id === 'lich-tuan' && /^#\d{4}-\d{2}-\d{2}$/.test(location.hash) ? location.hash : '';
    location.replace('../' + dich.duong + tuan);
  }
  function sauDangNhap(p) {
    // Điều hướng sang trang mới cần có phiên truy cập trong trình duyệt.
    var daLuu;
    try { daLuu = JSON.parse(localStorage.getItem('capcuu.lichTuan.phien')); } catch (e) {}
    if (!daLuu || daLuu.uid !== p.uid) {
      MC.dangXuat();
      $('loi').textContent = 'Hãy cho phép lưu dữ liệu trang web trong trình duyệt để đăng nhập.';
      $('vao').disabled = false;
      return;
    }
    if (!doi && !p.phaiDoi) return denDich(p);
    $('formDn').hidden = $('khach').hidden = true;
    $('formDoi').hidden = false;
    $('tieuDe').textContent = p.phaiDoi ? 'Đổi mật khẩu lần đầu' : 'Đổi mật khẩu';
    $('goiY').textContent = (p.ten || p.ma) + ' · Hãy đặt mật khẩu có ít nhất 8 ký tự, gồm cả chữ và số.';
    $('huy').textContent = p.phaiDoi ? 'Đăng xuất' : 'Hủy';
    $('huy').onclick = function () { if (p.phaiDoi) thoatCongCu(); else denDich(p); };
    $('moi').focus();
  }
  function nhap(loi) {
    $('formDn').hidden = $('khach').hidden = false;
    $('formDoi').hidden = true;
    $('loi').textContent = loi || '';
    $('vao').disabled = false;
    $('tieuDe').textContent = 'Đăng nhập';
    $('goiY').textContent = 'Dùng tài khoản do khoa cấp.';
  }
  document.querySelectorAll('[data-hien]').forEach(function (nut) {
    nut.onclick = function () {
      var o = $(nut.dataset.hien);
      o.type = o.type === 'password' ? 'text' : 'password';
      nut.textContent = o.type === 'password' ? 'Hiện' : 'Ẩn';
    };
  });
  $('formDn').onsubmit = function (ev) {
    ev.preventDefault();
    $('loi').textContent = '';
    $('vao').disabled = true;
    $('vaoKhach').hidden = true;
    MC.dangNhap($('ma').value, $('mk').value).then(function (p) {
      $('mk').value = '';
      sauDangNhap(p);
    }, function (e) {
      if (MC.phien()) MC.dangXuat();
      nhap(e.tuChoi ? e.message : e.mang ? 'Không kết nối được máy chủ. Hãy kiểm tra mạng và thử lại.'
        : e.status === 429 ? 'Đã thử quá nhiều lần. Vui lòng thử lại sau.'
        : 'Đăng nhập không thành công. Kiểm tra mã và mật khẩu hoặc liên hệ quản trị viên.');
      $('mk').select();
    }).finally(function () { $('vaoKhach').hidden = false; });
  };
  $('formDoi').onsubmit = function (ev) {
    ev.preventDefault();
    var mk = $('moi').value;
    if (!/[A-Za-z]/.test(mk) || !/[0-9]/.test(mk)) { $('loi').textContent = 'Mật khẩu cần có cả chữ và số.'; return; }
    if (mk !== $('lap').value) { $('loi').textContent = 'Hai mật khẩu chưa khớp.'; return; }
    $('loi').textContent = '';
    $('doi').disabled = $('huy').disabled = true;
    MC.ham('doi-mat-khau', {password: mk}).then(function () {
      $('formDoi').reset();
      doi = false;
      return MC.toi().then(sauDangNhap);
    }).catch(function (e) {
      if (e.dangNhap || e.tuChoi) return thoatCongCu(true);
      $('loi').textContent = e.message;
    }).finally(function () { $('doi').disabled = $('huy').disabled = false; });
  };
  if (MC.phien() && MC.phien().refresh) {
    $('khach').hidden = true;
    $('goiY').textContent = 'Đang kiểm tra phiên đăng nhập…';
    MC.toi().then(sauDangNhap, function (e) {
      MC.dangXuat();
      nhap(e.tuChoi ? e.message : 'Vui lòng đăng nhập lại.');
    });
  } else nhap(qs.has('het') ? 'Phiên đã hết hạn hoặc tài khoản đã thay đổi. Vui lòng đăng nhập lại.' : '');
})();
