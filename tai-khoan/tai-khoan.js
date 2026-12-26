/* Trang quản trị. Cấp quyền qua Edge Function kiểm tra vai trò ở máy chủ. */
(function () {
  'use strict';

  const trang = $('ungDung');
  let danhSach = [], uid, coQuyenLich = false, ketQua = [], dangLam = false;
  let khach = null;
  const canhXoa = 'Quyền xếp lịch kèm quyền xem hoặc nhập Khám sức khỏe cho phép xóa hồ sơ khám.';
  const congCu = [
    ['lich', 'Lịch tuần', [['', 'Không truy cập'], ['xem', 'Xem lịch'], ['xep', 'Xếp lịch']]],
    ['ksk', 'Khám sức khỏe', [['', 'Không truy cập'], ['xem', 'Xem'], ['nhap', 'Nhập và sửa']]],
    ['cc', 'Chấm công', [['', 'Không truy cập'], ['dung', 'Sử dụng'], ['sua', 'Sửa quy tắc']]]
  ];

  function laQuanTri(r) { return r.vai_tro === 'admin' || r.user_id === uid; }
  function docKhach() {
    return {icd: $('khachIcd').checked, thuoc: $('khachThuoc').checked, lich: $('khachLich').checked};
  }
  function xemKhach() {
    const ds = tenQuyenKhach(docKhach());
    $('xemTruocKhach').textContent = ds.length ? 'Khách sẽ thấy ' + ds.join(' · ') : 'Mọi công cụ sẽ yêu cầu đăng nhập.';
  }
  function hienKhach(q) {
    khach = q;
    $('khachIcd').checked = q.icd;
    $('khachThuoc').checked = q.thuoc;
    $('khachLich').checked = q.lich;
    $('tomTatKhach').textContent = tenQuyenKhach(q).join(' · ') || 'Đã tắt truy cập khách';
    $('formKhach').hidden = false;
    $('loiKhach').hidden = true;
    xemKhach();
  }
  async function taiKhach() {
    try { hienKhach(await MC.quyenKhach()); }
    catch (e) {
      khach = null;
      $('tomTatKhach').textContent = 'Không thể tải';
      $('formKhach').hidden = true;
      $('loiKhach').hidden = false;
    }
  }
  function luuKhach(e) {
    e.preventDefault();
    if (!khach || dangLam) return;
    const q = docKhach();
    if (Object.keys(q).every(k => q[k] === khach[k])) return bao('Chưa có thay đổi.');
    const ds = tenQuyenKhach(q);
    if (!confirm(ds.length ? 'Cho phép mọi người sử dụng các công cụ sau mà không đăng nhập?\n' + ds.join('\n') :
      'Tắt truy cập khách và yêu cầu đăng nhập vào tất cả công cụ?')) return;
    thucHien('Đang lưu quyền khách…', async () => {
      hienKhach(await MC.api('POST', '/rest/v1/rpc/luu_quyen_khach', {
        p_icd:q.icd, p_thuoc:q.thuoc, p_lich:q.lich, p_ban:khach.ban
      }));
      bao('Đã lưu quyền khách.');
    });
  }
  function lichCua(r) {
    if (r.vai_tro === 'xep' || laQuanTri(r)) return 'xep';
    return r.lich === false ? '' : 'xem';
  }
  function thongBaoLoi(loi, taiLai) {
    $('baoLoiTk').textContent = loi;
    $('taiLai').hidden = !taiLai;
    $('loiTk').hidden = false;
    $('loiTk').scrollIntoView({block: 'nearest'});
  }
  function khoaNut(ban) {
    dangLam = ban;
    trang.querySelectorAll('button, textarea, input, select').forEach(el => { el.disabled = ban; });
    $('themTk').disabled = ban || !danhSach.length;
    trang.setAttribute('aria-busy', String(ban));
  }
  async function thucHien(noiDung, viec) {
    if (dangLam) return;
    $('loiTk').hidden = true;
    $('tienDo').textContent = noiDung;
    khoaNut(true);
    try {
      await viec();
    } catch (e) {
      if (e.dangNhap || e.status === 401) {
        thoatCongCu(true);
        return;
      }
      if (e.status === 403) {
        trang.hidden = true;
        location.replace('../?tuChoi=1');
        return;
      }
      thongBaoLoi(e.mang ? 'Không kết nối được máy chủ. Hãy tải lại danh sách trước khi thử lại.' : e.message, true);
    } finally {
      $('tienDo').textContent = '';
      khoaNut(false);
    }
  }

  async function taiDsTk() {
    const j = await MC.ham('danh-sach');
    if (!j || !Array.isArray(j.nhan_su) || !j.nhan_su.length) throw new Error('Chưa tải được danh sách tài khoản.');
    danhSach = j.nhan_su;
    const [sv, ganDot] = await Promise.all([
      MC.api('GET','/rest/v1/nhan_su?select=user_id&y6_sv=eq.true').catch(() => null),
      MC.api('POST','/rest/v1/rpc/tai_khoan_y6_gan_dot',{}).catch(() => null)
    ]);
    const ids = new Set((Array.isArray(sv) ? sv : []).map(x => x.user_id));
    const dungY6 = new Set(Array.isArray(ganDot) ? ganDot : []);
    danhSach.forEach(r => {
      r.y6_sv = ids.has(r.user_id);
      r.ganDot = Array.isArray(ganDot) ? dungY6.has(r.user_id) : null;
      r.daKiemTra = Array.isArray(sv) && Array.isArray(ganDot);
    });
    // Máy chủ 1.9 bỏ qua trường lich khi ghi. Không cho phép chọn "Không truy cập" trên máy chủ này.
    coQuyenLich = danhSach.every(r => typeof r.lich === 'boolean');
    $('mayChuCu').hidden = coQuyenLich;
    $('mauKhong').hidden = !coQuyenLich;
    $('dsTk').innerHTML = danhSach.map(theNguoi).join('') +
      '<div id="khongCoTk" class="tk-dem" hidden>Không tìm thấy tài khoản phù hợp.</div>';
    locDanhSach();
  }
  function locDanhSach() {
    const cum = boDau($('timTk').value.trim()), loc = $('locTk').value;
    let so = 0;
    trang.querySelectorAll('.tk-the').forEach((el, i) => {
      const r = danhSach[i], khop = boDau(r.ho_ten + ' ' + r.ma_dang_nhap).includes(cum);
      el.hidden = !khop || (loc && loc !== (r.hoat_dong ? 'mo' : 'khoa'));
      if (!el.hidden) so++;
    });
    if ($('khongCoTk')) $('khongCoTk').hidden = so > 0;
    $('demTk').textContent = so + ' / ' + danhSach.length + ' tài khoản';
  }
  function theNguoi(r, i) {
    const qt = laQuanTri(r);
    const vietTat = String(r.ho_ten).trim().split(/\s+/).slice(-2).map(s => s.charAt(0)).join('').toUpperCase();
    const quyen = qt ? 'Quản trị viên' : r.y6_sv ? 'Sinh viên Y6' : [lichCua(r), r.ksk, r.cc].filter(Boolean).length + ' / 3 công cụ';
    const cuoi = r.dang_nhap_cuoi ? 'Đăng nhập gần nhất ' + new Date(r.dang_nhap_cuoi).toLocaleString('vi-VN',
      {day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit'}) : 'Chưa đăng nhập';
    return '<section class="tk-the" data-i="' + i + '">' +
      '<div class="tk-nguoi"><div class="tk-ten"><span class="tk-avatar" aria-hidden="true">' + esc(vietTat) + '</span>' +
      '<div><b>' + esc(r.ho_ten) + '</b><small>' + esc(r.ma_dang_nhap) + '</small></div></div>' +
      '<span class="tk-quyen">' + quyen + '</span>' +
      '<span class="tk-nhan' + (r.hoat_dong ? '">Hoạt động' : ' tk-khoa">Đã khóa') + '</span>' +
      '<button type="button" class="tk-sua" data-viec="mo" aria-expanded="false" aria-controls="bangTk' + i +
      '" aria-label="' + (qt ? 'Đổi tên ' : 'Chỉnh sửa và phân quyền cho ') + esc(r.ho_ten) + '">' +
      (qt ? 'Đổi tên' : 'Chỉnh sửa') + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></div>' +
      '<div class="tk-bang" id="bangTk' + i + '" hidden><small>' + esc(cuoi) +
      (r.phai_doi_mk ? ' · Chưa đổi mật khẩu tạm' : '') + '</small>' +
      '<div class="tk-form"></div></div></section>';
  }
  function nut(viec, chu, mauDo) {
    return '<button type="button" class="nut' + (mauDo ? ' tk-do' : '') + '" data-viec="' + viec + '">' + chu + '</button>';
  }
  function tenQuanTri(vung, r) {
    vung.innerHTML = '<form autocomplete="off"><label>Tên hiển thị<input name="ho_ten" maxlength="120" required></label>' +
      '<p class="tk-mo">Thay đổi tên không ảnh hưởng đến mã đăng nhập và quyền quản trị. Không thể khóa hoặc xóa quản trị viên tại đây.</p>' +
      '<div class="tk-hang tk-cuoi">' + nut('huy','Hủy') + '<button class="nut chinh" type="submit">Lưu thay đổi</button></div></form>';
    const form = vung.querySelector('form');
    form.elements.ho_ten.value = r.ho_ten;
    form.addEventListener('submit', e => {
      e.preventDefault();
      const ten = form.elements.ho_ten.value.trim().replace(/\s+/g, ' ');
      if (!ten) return thongBaoLoi('Hãy nhập tên hiển thị.', false);
      if (ten === r.ho_ten) return bao('Chưa có thay đổi.');
      thucHien('Đang đổi tên…', async () => {
        const moi = await MC.api('POST', '/rest/v1/rpc/doi_ten_quan_tri', {p_uid:r.user_id,p_ten:ten,p_cu:r.ho_ten});
        dongBang();
        if (r.user_id === uid) await MC.toi();
        bao('Đã đổi tên thành ' + esc(moi) + '.');
        await taiDsTk();
      });
    });
  }
  function veForm(vung, r) {
    if (r && laQuanTri(r)) return tenQuanTri(vung, r);
    const giaTri = r ? {lich: lichCua(r), ksk: r.ksk, cc: r.cc} : {lich: coQuyenLich ? '' : 'xem'};
    vung.innerHTML = '<form autocomplete="off"><div class="tk-cot doi">' +
      '<label class="' + (r ? 'tk-ho' : '') + '">Họ tên<input name="ho_ten" value="' + esc(r && r.ho_ten) + '" maxlength="120" required></label>' +
      (r ? '' : '<label>Mã đăng nhập<input name="ma_dang_nhap" required minlength="2" maxlength="40" pattern="[a-zA-Z0-9._\\-]{2,40}" autocapitalize="none" spellcheck="false" title="Dùng 2–40 chữ không dấu, số, dấu chấm, gạch nối hoặc gạch dưới"></label>') +
      '</div><div class="tk-cot">' + congCu.map(([k, nhan, ds]) => {
        return '<label>' + nhan + '<select name="' + k + '">' + ds.map(([ma, ten]) => {
          if (k === 'lich' && !ma && !coQuyenLich) return '';
          return '<option value="' + ma + '"' + (ma === giaTri[k] ? ' selected' : '') + '>' + ten + '</option>';
        }).join('') + '</select></label>';
      }).join('') + '</div><p role="status" class="tk-canh" hidden>' + canhXoa + '</p>' +
      '<div class="tk-hang tk-cuoi">' + (r ? '<div class="tk-tac-vu">' +
      nut('mk', 'Đặt lại mật khẩu') + nut('khoa', r.hoat_dong ? 'Khóa' : 'Mở khóa') +
      (r.daKiemTra && !r.ganDot ? nut('xoa', 'Xóa tài khoản', true) : '') + '</div>' : '') +
      nut('huy', 'Hủy') + '<button class="nut chinh" type="submit">' + (r ? 'Lưu thay đổi' : 'Tạo tài khoản') + '</button></div></form>';
    const form = vung.querySelector('form');
    if (r && r.y6_sv) {
      form.querySelectorAll('select').forEach(el => { el.closest('label').hidden = true; });
      form.insertAdjacentHTML('afterbegin','<p>Sinh viên chỉ được phân công theo đợt tại <a href="../thuc-tap-y6/?muc=members">Thực tập Y6</a>.</p>');
    }
    if (r && (!r.daKiemTra || r.ganDot)) {
      const lyDo = !r.daKiemTra ? 'Chưa kiểm tra được liên kết Y6. Hãy tải lại trước khi xóa tài khoản.' :
        'Tài khoản còn trong đợt Y6. Hãy khóa để giữ lịch sử. Chỉ gỡ khỏi đợt khi chưa có dữ liệu, rồi mới xóa tài khoản.';
      form.querySelector('.tk-cuoi').insertAdjacentHTML('beforebegin', '<p class="tk-mo">' + lyDo + '</p>');
    }
    function canhBao() {
      form.querySelector('.tk-canh').hidden = !(form.elements.lich.value === 'xep' && form.elements.ksk.value);
    }
    canhBao();
    form.addEventListener('change', canhBao);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      d.ho_ten = d.ho_ten.trim();
      if (!d.ho_ten) return thongBaoLoi('Hãy nhập họ tên.', false);
      if (!coQuyenLich && !d.lich) return thongBaoLoi('Máy chủ chưa hỗ trợ tắt quyền xem lịch.', true);
      if (!r) {
        d.ma_dang_nhap = d.ma_dang_nhap.toLowerCase();
        return taoTaiKhoan([d]);
      }
      if (laQuanTri(r)) return;
      // Chỉ ghi các trường đã sửa để không ghi đè quyền khác vừa thay đổi.
      const sua = {user_id: r.user_id};
      if (r.ho_ten !== d.ho_ten) sua.ho_ten = d.ho_ten;
      if (giaTri.lich !== d.lich) Object.assign(sua, quyenLich(d.lich));
      ['ksk', 'cc'].forEach(k => { if ((giaTri[k] || '') !== d[k]) sua[k] = d[k]; });
      if (Object.keys(sua).length === 1) return bao('Chưa có thay đổi.');
      ghi('sua', sua, 'Đã cập nhật ' + r.ho_ten + '.');
    });
  }
  function quyenLich(giaTri) {
    const q = {vai_tro: giaTri === 'xep' ? 'xep' : 'xem'};
    if (coQuyenLich) q.lich = !!giaTri;
    return q;
  }
  function dongBang() {
    trang.querySelectorAll('.tk-sua[aria-expanded="true"]').forEach(el => {
      el.setAttribute('aria-expanded', 'false');
      const bang = $(el.getAttribute('aria-controls'));
      bang.hidden = true;
      const form = bang.querySelector('.tk-form');
      if (form) form.textContent = '';
    });
    $('themTk').setAttribute('aria-expanded', 'false');
    $('taoTk').hidden = true;
    $('loiTk').hidden = true;
  }
  function moBang(el, r) {
    const mo = el.getAttribute('aria-expanded') === 'false';
    dongBang();
    if (!mo) return;
    const bang = $(el.getAttribute('aria-controls'));
    el.setAttribute('aria-expanded', 'true');
    bang.hidden = false;
    if (r) {
      veForm(bang.querySelector('.tk-form'), r);
    } else {
      veForm($('taoDon'));
      cheDoTao(false);
    }
  }
  function cheDoTao(nhieu) {
    $('taoMot').setAttribute('aria-pressed', String(!nhieu));
    $('taoNhieu').setAttribute('aria-pressed', String(nhieu));
    $('taoDon').hidden = nhieu;
    $('taoLoat').hidden = !nhieu;
    (nhieu ? $('dsTaoTk') : $('taoDon').querySelector('input')).focus();
  }

  function ghi(viec, duLieu, thongBao) {
    thucHien('Đang cập nhật…', async () => {
      await MC.ham(viec, duLieu);
      dongBang();
      bao(esc(thongBao));
      await taiDsTk();
    });
  }
  function taoMatKhau() {
    const tap = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const a = crypto.getRandomValues(new Uint32Array(14));
    return Array.from(a, (x,i) => {
      const kyTu = i === 0 ? tap.slice(0,24) : i === 1 ? '23456789' : tap;
      return kyTu[x % kyTu.length];
    }).join('');
  }
  function thaoTac(e) {
    const nut = e.target.closest('[data-viec]');
    if (!nut || dangLam) return;
    const viec = nut.dataset.viec;
    if (viec === 'huy') return dongBang();
    const the = nut.closest('.tk-the'), r = the && danhSach[the.dataset.i];
    if (!r) return;
    if (viec === 'mo') return moBang(nut, r);
    if (laQuanTri(r)) return;
    const ai = r.ho_ten + ' (' + r.ma_dang_nhap + ')';
    if (viec === 'mk' && confirm('Đặt lại mật khẩu cho ' + ai + '? Mật khẩu cũ sẽ không dùng được nữa.')) {
      thucHien('Đang đặt lại mật khẩu…', async () => {
        const mk = taoMatKhau();
        await MC.ham('dat-lai-mat-khau', {user_id:r.user_id, password:mk});
        hienKetQua([{ten:r.ho_ten, ma:r.ma_dang_nhap, mk}], 'Mật khẩu mới');
        await taiDsTk();
      });
    }
    if (viec === 'khoa') {
      const chu = r.hoat_dong ? 'Khóa' : 'Mở khóa';
      if (confirm(chu + ' tài khoản ' + ai + '?')) {
        ghi('sua', {user_id:r.user_id, hoat_dong:!r.hoat_dong}, 'Đã ' + chu.toLowerCase() + ' tài khoản ' + ai + '.');
      }
    }
    if (viec === 'xoa' && r.daKiemTra && !r.ganDot && confirm('Xóa vĩnh viễn tài khoản ' + ai + '? Thao tác này không thể hoàn tác. Có thể chọn Khóa để giữ tài khoản.')) {
      ghi('xoa', {user_id:r.user_id}, 'Đã xóa tài khoản ' + ai + '.');
    }
  }

  // Gợi ý từ danh sách bác sĩ. Không tải lịch bệnh nhân hoặc khởi tạo lịch.
  function maDaCo() {
    return new Set(danhSach.map(r => String(r.ma_dang_nhap).toLowerCase().split('@')[0]));
  }
  function goiYTaiKhoan() {
    thucHien('Đang lấy gợi ý từ lịch…', async () => {
      const ds = await MC.api('GET', '/rest/v1/cai_dat?select=du_lieu&id=eq.chung');
      const bs = ds && ds[0] && ds[0].du_lieu && ds[0].du_lieu.bs;
      const co = maDaCo(), them = [], ngay = new Date();
      const homNay = new Date(ngay.getTime() - ngay.getTimezoneOffset() * 60000).toISOString().slice(0,10);
      const o = $('dsTaoTk');
      o.value.split('\n').forEach(d => co.add((d.split('|')[1] || '').trim().toLowerCase()));
      (bs || []).forEach(b => {
        if (b.den && b.den < homNay) return;
        String(b.ngan || '').split('/').forEach(s => {
          const ten = s.trim(), ma = boDau(ten).replace(/[^a-z0-9]/g, '');
          if (ma.length < 2 || co.has(ma)) return;
          co.add(ma);
          them.push('BS ' + ten + ' | ' + ma + ' | ' + (b.id === 'khoa' ? 'xep' : 'xem'));
        });
      });
      $('nhacGoiY').textContent = them.length ? 'Đã thêm ' + them.length + ' gợi ý. Kiểm tra lại tên và quyền trước khi tạo.' : 'Không có gợi ý mới.';
      if (them.length) {
        o.value = [o.value.trim(), ...them].filter(Boolean).join('\n');
        nhacLoat();
      }
    });
  }
  function chuan(s) { return boDau(s).replace(/\s+/g,''); }
  function docDong(s) {
    const cot = s.split('|').map(v => v.trim()), [ho_ten, ma, l, k, c] = cot;
    const lich = chuan(l || (coQuyenLich ? '' : 'xem')).replace(/^xeplich$/, 'xep').replace(/^(chixem|xemlich)$/, 'xem').replace(/^khong(truycap)?$/, '');
    const ksk = chuan(k).replace(/^khong(truycap)?$/, '').replace(/^nhapvasua$/, 'nhap');
    const cc = chuan(c).replace(/^khong(truycap)?$/, '').replace(/^suaquytac$/, 'sua').replace(/^sudung$/, 'dung');
    const d = {ho_ten, ma_dang_nhap:(ma || '').toLowerCase(), lich, ksk, cc};
    if (cot.length > 5 || !ho_ten || ho_ten.length > 120 || !/^[a-z0-9._-]{2,40}$/.test(d.ma_dang_nhap) ||
        !congCu.every(([key,,options]) => options.some(([v]) => v === d[key]))) return null;
    return d;
  }
  function nhacLoat() {
    const coXoa = $('dsTaoTk').value.split('\n').map(docDong).filter(d => d && d.lich === 'xep' && d.ksk);
    $('canhLoat').hidden = !coXoa.length;
    $('canhLoat').textContent = canhXoa + ' Vui lòng kiểm tra ' + coXoa.map(d => d.ma_dang_nhap).join(', ') + '.';
  }
  function taoHangLoat(e) {
    e.preventDefault();
    const ds = [], dong = $('dsTaoTk').value.split('\n');
    for (let i = 0; i < dong.length; i++) {
      if (!dong[i].trim()) continue;
      const d = docDong(dong[i]);
      if (!d) return thongBaoLoi('Dòng ' + (i + 1) + ' chưa đúng mẫu. Kiểm tra họ tên, mã và các quyền.', false);
      if (!d.lich && !coQuyenLich) return thongBaoLoi('Dòng ' + (i + 1) + ' yêu cầu tắt quyền xem lịch. Máy chủ chưa hỗ trợ quyền này.', false);
      ds.push(d);
    }
    if (!ds.length) return thongBaoLoi('Hãy nhập ít nhất một tài khoản.', false);
    nhacLoat();
    taoTaiKhoan(ds);
  }
  function taoTaiKhoan(ds) {
    const co = maDaCo();
    for (const d of ds) {
      if (co.has(d.ma_dang_nhap)) return thongBaoLoi('Mã ' + d.ma_dang_nhap + ' đã tồn tại hoặc bị trùng trong danh sách.', false);
      co.add(d.ma_dang_nhap);
    }
    const quyenXoa = ds.filter(d => d.lich === 'xep' && d.ksk);
    if (!confirm('Tạo ' + ds.length + ' tài khoản?' + (quyenXoa.length ? '\n' + canhXoa : ''))) return;
    thucHien('Đang tạo tài khoản…', async () => {
      const kq = [];
      for (const d of ds) {
        $('tienDo').textContent = 'Đang tạo tài khoản ' + (kq.length + 1) + ' / ' + ds.length + '…';
        const mk = taoMatKhau(), dong = {ten:d.ho_ten, ma:d.ma_dang_nhap};
        try {
          await MC.ham('tao', {ho_ten:d.ho_ten, ma_dang_nhap:d.ma_dang_nhap, ...quyenLich(d.lich), ksk:d.ksk, cc:d.cc, password:mk});
          dong.mk = mk;
        } catch (e) {
          dong.loi = e.message;
          if (e.dangNhap || e.status === 403 || e.mang) {
            dong.loi += '. Đã dừng tạo các tài khoản tiếp theo. Hãy kiểm tra lại danh sách.';
            kq.push(dong);
            break;
          }
        }
        kq.push(dong);
      }
      $('dsTaoTk').value = '';
      $('nhacGoiY').textContent = '';
      nhacLoat();
      hienKetQua(kq, 'Đã tạo ' + kq.filter(r => r.mk).length + ' / ' + ds.length + ' tài khoản');
      await taiDsTk();
    });
  }

  // Chỉ giữ mật khẩu tạm trong bộ nhớ cho tới khi đóng kết quả hoặc rời trang.
  function hienKetQua(ds, tieuDe) {
    dongBang();
    ketQua = ds;
    $('tenKq').textContent = tieuDe;
    $('dsKq').innerHTML = ds.map((r,i) => {
      return '<div class="tk-kq"><strong>' + esc(r.ten) + '<small>' + esc(r.ma) + '</small></strong>' +
        (r.mk ? '<code>' + esc(r.mk) + '</code><button type="button" class="nut" data-chep="' + i +
          '" aria-label="Chép thông tin đăng nhập cho ' + esc(r.ten) + '">Chép</button>' :
          '<span class="tk-do">' + esc(r.loi) + '</span>') + '</div>';
    }).join('');
    $('chepTk').hidden = ds.filter(r => r.mk).length < 2;
    $('ketQuaTk').querySelector('.tk-mo').hidden = !ds.some(r => r.mk);
    $('ketQuaTk').hidden = false;
    $('dsTk').hidden = $('themTk').hidden = true;
    $('ketQuaTk').focus();
  }
  function anKetQua() {
    ketQua = [];
    $('dsKq').textContent = $('baoChep').textContent = '';
    $('ketQuaTk').hidden = true;
    $('dsTk').hidden = $('themTk').hidden = false;
  }
  function chepThongTin(ds) {
    const chu = new URL('../', location.href).href + '\n' + ds.filter(r => r.mk).map(r =>
      r.ten + ' · Mã đăng nhập ' + r.ma + ' · Mật khẩu tạm ' + r.mk
    ).join('\n') + '\nVui lòng đổi mật khẩu khi đăng nhập.';
    chep(chu, ok => { $('baoChep').textContent = ok ? 'Đã chép. Gửi riêng cho từng người.' : 'Không chép được. Hãy chọn và chép thủ công.'; });
  }
  function taiLai() {
    dongBang();
    thucHien('Đang tải danh sách…', () => Promise.all([taiDsTk(),taiKhach()]));
  }
  vaoCongCu('tai-khoan', function (p) {
    if (!p || p.vaiTro !== 'admin') return;
    uid = p.uid;
    $('dangTai').hidden = true;
    trang.hidden = false;
    $('formKhach').addEventListener('change', xemKhach);
    $('formKhach').addEventListener('submit', luuKhach);
    $('taiKhach').addEventListener('click', taiKhach);
    $('huyKhach').addEventListener('click', () => { if (khach) hienKhach(khach); });
    $('timTk').addEventListener('input', locDanhSach);
    $('locTk').addEventListener('change', locDanhSach);
    $('themTk').addEventListener('click', () => moBang($('themTk')));
    $('taoMot').addEventListener('click', () => cheDoTao(false));
    $('taoNhieu').addEventListener('click', () => cheDoTao(true));
    $('goiY').addEventListener('click', goiYTaiKhoan);
    $('dsTaoTk').addEventListener('input', nhacLoat);
    $('taoLoat').addEventListener('submit', taoHangLoat);
    trang.addEventListener('click', thaoTac);
    $('dsKq').addEventListener('click', e => {
      const nut = e.target.closest('[data-chep]');
      if (nut) chepThongTin([ketQua[nut.dataset.chep]]);
    });
    $('chepTk').addEventListener('click', () => chepThongTin(ketQua));
    $('anKq').addEventListener('click', anKetQua);
    $('taiLai').addEventListener('click', taiLai);
    window.addEventListener('pagehide', () => { anKetQua(); trang.hidden = true; });
    window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    taiLai();
  });
})();
