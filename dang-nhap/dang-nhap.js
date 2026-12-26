(function () {
  'use strict';
  var qs = new URLSearchParams(location.search);
  var dich = CONG_CU.find(function (c) { return c.id === qs.get('ve'); });
  var doi = qs.get('doi') === '1';
  function taiQuyenKhach() {
    $('khach').hidden = $('loiKhach').hidden = true;
    MC.quyenKhach().then(function (q) {
      var ds = tenQuyenKhach(q);
      $('moTaKhach').textContent = ds.join(' · ');
      $('khach').hidden = !ds.length || $('formDn').hidden;
    }, function () { $('loiKhach').hidden = $('formDn').hidden; });
  }
  $('taiKhach').onclick = taiQuyenKhach;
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
    $('formDn').hidden = $('khach').hidden = $('loiKhach').hidden = true;
    $('formDoi').hidden = false;
    $('tieuDe').textContent = p.phaiDoi ? 'Đổi mật khẩu lần đầu' : 'Đổi mật khẩu';
    $('goiY').textContent = (p.ten || p.ma) + ' · Hãy đặt mật khẩu có ít nhất 8 ký tự, gồm cả chữ và số.';
    $('huy').textContent = p.phaiDoi ? 'Đăng xuất' : 'Hủy';
    $('huy').onclick = function () { if (p.phaiDoi) thoatCongCu(); else denDich(p); };
    $('moi').focus();
  }
  function nhap(loi) {
    $('formDn').hidden = false;
    taiQuyenKhach();
    $('formDoi').hidden = true;
    $('loi').textContent = loi || '';
    $('vao').disabled = false;
    $('tieuDe').textContent = 'Đăng nhập';
    $('goiY').textContent = 'Dùng tài khoản do khoa cấp.';
  }
  document.querySelectorAll('[data-hien]').forEach(function (nut) {
    var o = $(nut.dataset.hien), ten = {mk:'mật khẩu',moi:'mật khẩu mới',lap:'mật khẩu nhập lại'}[o.id];
    function hien(bat) {
      o.type = bat ? 'text' : 'password';
      nut.title = (bat ? 'Ẩn ' : 'Hiện ') + ten;
      nut.setAttribute('aria-label', nut.title);
      nut.innerHTML = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        (bat ? '<path d="M3 3l18 18M9 5.5A11 11 0 0 1 22 12q-.8 1.7-2.4 3.4M5.5 5.8Q3.5 8.4 2 12q5.2 10.3 15.7 5.7M10 10a3 3 0 0 0 4 4"/>' :
          '<path d="M2 12C7 2 17 2 22 12C17 22 7 22 2 12Z"/><circle cx="12" cy="12" r="3"/>') + '</svg>';
    }
    hien(false);
    nut.onclick = function () { hien(o.type === 'password'); };
    o.form.addEventListener('submit', function () { hien(false); });
    window.addEventListener('pagehide', function () { hien(false); });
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
