/* Kết nối Supabase cho trang Lịch làm việc tuần: đăng nhập, tải và lưu lịch từng tuần, gọi hàm quản lý tài khoản.
   MAY_CHU: địa chỉ dự án và khóa CÔNG KHAI (sb_publishable_…) – không bao giờ để khóa bí mật ở đây.
   Để trống thì trang chạy kiểu cũ: lưu trong trình duyệt của một máy.
   Gọi thẳng /auth/v1 và /rest/v1 bằng fetch (không dùng thư viện supabase-js) – giống app xếp giường khoa Ngoại. */
// dự án Supabase "lich-tuan-cap-cuu" (tổ chức "Cap cuu Nhi Dong Dong Nai", vùng Singapore), tạo ngày 28/11/2026
var MAY_CHU = {url: 'https://xuiuwaigjqjoumutjlkf.supabase.co', key: 'sb_publishable_LSB6IhxnN7XSY2YALh19ww_s37PFrTx'};

var MC = (function () {
  'use strict';
  var DOMAIN = 'lichcapcuu.invalid', KHO_PHIEN = 'capcuu.lichTuan.phien', HAM = '/functions/v1/tai-khoan';
  var cfg = (function () {
    var c = MAY_CHU;
    // máy chủ thử (chỉ đặt được bằng công cụ của trình duyệt trên chính máy đó)
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
      try { var o = JSON.parse(localStorage.getItem('capcuu.lichTuan.mayChuThu') || 'null'); if (o && o.url && o.key) c = o; } catch (e) {}
    }
    return c && c.url && c.key ? {url: String(c.url).replace(/\/+$/, ''), key: c.key} : null;
  })();
  var phien = null, giaHan = null;
  try { phien = JSON.parse(localStorage.getItem(KHO_PHIEN) || 'null'); } catch (e) {}
  // Đăng xuất, chuyển tài khoản hoặc thay đổi quyền ở thẻ khác.
  window.addEventListener('storage', function (ev) {
    if (ev.key !== KHO_PHIEN && ev.key !== null) return;
    var moi = null;
    try { moi = JSON.parse(localStorage.getItem(KHO_PHIEN) || 'null'); } catch (e) {}
    if (!phien && !moi) return;
    if (!phien || !moi || ['uid', 'phaiDoi', 'vaiTro', 'lich', 'cc', 'ksk'].some(function (k) { return phien[k] !== moi[k]; })) {
      phien = null; du = null;
      document.documentElement.hidden = true;
      location.reload();
    } else phien = moi;
  });
  window.addEventListener('pageshow', function (ev) { if (ev.persisted) location.reload(); });

  /* ---------- gọi máy chủ ---------- */
  function http(method, path, body, token, them) {
    var h = {apikey: cfg.key, 'Content-Type': 'application/json'};
    if (token) h.Authorization = 'Bearer ' + token;
    if (them) Object.keys(them).forEach(function (k) { h[k] = them[k]; });
    var ctl = window.AbortController ? new AbortController() : null;
    var hen = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : null;
    return fetch(cfg.url + path, {method: method, headers: h, keepalive: path === '/auth/v1/logout', body: body == null ? undefined : JSON.stringify(body), signal: ctl ? ctl.signal : undefined})
      .then(function (r) {
        return r.text().then(function (t) {
          clearTimeout(hen);
          var j = null;
          try { j = t ? JSON.parse(t) : null; } catch (e) {}
          if (!r.ok) {
            var err = new Error((j && (j.error || j.msg || j.message || j.error_description)) || 'HTTP ' + r.status);
            err.status = r.status; err.code = j && j.code; throw err;
          }
          return j;
        });
      }, function () { clearTimeout(hen); var e = new Error('Không kết nối được máy chủ'); e.mang = true; throw e; });
  }
  function ghiPhien() { try { if (phien) localStorage.setItem(KHO_PHIEN, JSON.stringify(phien)); else localStorage.removeItem(KHO_PHIEN); } catch (e) {} }
  function nhanToken(j) {
    phien = phien || {};
    phien.access = j.access_token; phien.refresh = j.refresh_token;
    phien.exp = j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600);
    if (j.user) { phien.uid = j.user.id; phien.email = j.user.email; }
    ghiPhien();
  }
  // mã truy cập còn hạn; tự gia hạn khi sắp hết
  function token() {
    if (!phien || !phien.refresh) { var e0 = new Error('Chưa đăng nhập'); e0.dangNhap = true; return Promise.reject(e0); }
    if (phien.exp - 60 > Date.now() / 1000) return Promise.resolve(phien.access);
    if (!giaHan) {
      giaHan = http('POST', '/auth/v1/token?grant_type=refresh_token', {refresh_token: phien.refresh}).then(
        function (j) { giaHan = null; if (!phien || phien.uid !== j.user.id) throw new Error('Phiên đã thay đổi'); nhanToken(j); return phien.access; },
        function (e) { giaHan = null; if (!e.mang) e.dangNhap = true; throw e; });
    }
    return giaHan;
  }
  function api(method, path, body, them, lan2) {
    return token().then(function (t) { return http(method, path, body, t, them); }).catch(function (e) {
      if (e.status === 401 && !lan2 && phien) { phien.exp = 0; return api(method, path, body, them, true); }
      if (e.status === 401) e.dangNhap = true;
      throw e;
    });
  }

  /* ---------- đăng nhập ---------- */
  function emailCua(ma) { ma = String(ma || '').trim().toLowerCase(); return ma.indexOf('@') >= 0 ? ma : ma + '@' + DOMAIN; }
  function dangNhap(ma, mk) {
    return http('POST', '/auth/v1/token?grant_type=password', {email: emailCua(ma), password: mk}).then(function (j) {
      phien = null; nhanToken(j); return toi();
    });
  }
  // thông tin của người đang đăng nhập; lỗi nếu chưa được cấp quyền hoặc đã bị khóa. select=* để thêm cột quyền mới không làm hỏng trang cũ
  function toi() {
    return api('GET', '/rest/v1/nhan_su?select=*&user_id=eq.' + encodeURIComponent(phien.uid)).then(function (r) {
      var e;
      if (!r || !r.length || !phien || r[0].user_id !== phien.uid) { e = new Error('Tài khoản chưa được cấp quyền. Vui lòng liên hệ quản trị viên.'); e.tuChoi = true; throw e; }
      if (r[0].hoat_dong === false) { e = new Error('Tài khoản này đã bị khóa. Xin báo quản trị viên.'); e.tuChoi = true; throw e; }
      phien.ten = r[0].ho_ten; phien.vaiTro = r[0].vai_tro; phien.ma = r[0].ma_dang_nhap; phien.phaiDoi = !!r[0].phai_doi_mk;
      // Máy chủ 1.9 cấp lịch cho cả hai vai trò xem và xếp. Bản 2.0 có cờ riêng.
      phien.lich = phien.vaiTro === 'admin' || (['xem', 'xep'].includes(phien.vaiTro) && (r[0].lich === true || !('lich' in r[0])));
      phien.ksk = r[0].vai_tro === 'admin' ? 'nhap' : (r[0].ksk || '');   // quyền ở công cụ Khám sức khỏe
      phien.cc = r[0].vai_tro === 'admin' ? 'sua' : (r[0].cc || '');      // quyền ở công cụ Tính % thời gian chuyên môn
      phien.sinhVien = r[0].y6_sv === true;
      if (phien.sinhVien) { phien.lich = false; phien.cc = phien.ksk = ''; }
      var nguoi = phien;
      // Không để sự cố riêng của Y6 chặn các công cụ còn lại.
      if (!phien.phaiDoi && phien.vaiTro !== 'admin' && ['', 'thuc-tap-y6', 'dang-nhap'].includes(document.body.dataset.congCu || '')) {
        return api('POST', '/rest/v1/rpc/y6', {p_action:'list', p_data:{}}).then(function (ds) {
          nguoi.y6 = Array.isArray(ds) && ds.length > 0;
        }, function (e) {
          if (e.dangNhap) throw e;
          nguoi.y6 = false;
        }).then(function () {
          if (phien !== nguoi) throw new Error('Phiên đã thay đổi.');
          ghiPhien(); return phien;
        });
      }
      ghiPhien();
      return phien;
    });
  }
  function dangXuat() {
    var t = phien && phien.access;
    if (t) http('POST', '/auth/v1/logout', null, t).catch(function () {});
    phien = null; ghiPhien();
    goc = {}; ver = {}; daHoi = {}; clearTimeout(henDay); hangDoi = false; du = null;
  }
  function ham(viec, them) {
    var b = {action: viec};
    for (var k in them) b[k] = them[k];
    return api('POST', HAM, b);
  }
  // Không dùng token nhân viên khi hỏi cấu hình khách.
  function quyenKhach() {
    if (!cfg) return Promise.reject(new Error('Chưa cấu hình máy chủ.'));
    return http('POST', '/rest/v1/rpc/quyen_khach', {}).then(function (q) {
      if (!q || !['icd', 'thuoc', 'lich'].every(function (k) { return typeof q[k] === 'boolean'; }) ||
          !Number.isInteger(q.ban)) throw new Error('Không đọc được quyền khách.');
      return q;
    });
  }

  /* ---------- đồng bộ lịch ----------
     du = {cd, tuan} như bản một máy. goc[khóa] = JSON đã khớp với máy chủ ('cd' là cài đặt), ver[khóa] = phiên bản trên máy chủ.
     Lưu: so du với goc, gửi những tuần đã đổi (PATCH kèm phien_ban=eq.N; chưa có thì POST). */
  var goc = {}, ver = {}, daHoi = {}, henDay = 0, dangDay = false, hangDoi = false, du = null, bao = {};
  function gan(d, cb) { du = d; bao = cb || {}; }
  function ghiGoc(k, duLieu, pb) { goc[k] = JSON.stringify(duLieu); ver[k] = pb; }
  function trangThai(s, chu) { if (bao.trangThai) bao.trangThai(s, chu); }

  function taiCaiDat() {
    return api('GET', '/rest/v1/cai_dat?select=du_lieu,phien_ban&id=eq.chung').then(function (r) {
      if (r && r.length) { du.cd = r[0].du_lieu; ghiGoc('cd', r[0].du_lieu, r[0].phien_ban); return true; }
      return false;
    });
  }
  // lần đầu (máy chủ còn trống): người xếp lịch đưa cài đặt mặc định và tuần mẫu lên
  function khoiTao(cd, tuanMau) {
    return api('POST', '/rest/v1/cai_dat?select=du_lieu,phien_ban', {id: 'chung', du_lieu: cd}, {Prefer: 'return=representation'}).then(function (r) {
      du.cd = r[0].du_lieu; ghiGoc('cd', r[0].du_lieu, r[0].phien_ban);
      return api('GET', '/rest/v1/lich_tuan?select=tuan&limit=1');
    }).then(function (r) {
      if (r && r.length || !tuanMau) return;
      return api('POST', '/rest/v1/lich_tuan?select=tuan,du_lieu,phien_ban', {tuan: tuanMau.khoa, du_lieu: tuanMau.tuan}, {Prefer: 'return=representation'}).then(function (r2) {
        du.tuan[r2[0].tuan] = r2[0].du_lieu; ghiGoc(r2[0].tuan, r2[0].du_lieu, r2[0].phien_ban);
      });
    });
  }
  // bảo đảm đã có trên máy các tuần từ (khoa − truoc) đến (khoa + sau)
  function damBaoTuan(khoa, truoc, sau, lechTuan) {
    var can = [];
    for (var w = -truoc; w <= sau; w++) { var k = lechTuan(khoa, w); if (!daHoi[k]) can.push(k); }
    if (!can.length) return Promise.resolve(false);
    can.sort();
    var tu = can[0], den = can[can.length - 1];
    return api('GET', '/rest/v1/lich_tuan?select=tuan,du_lieu,phien_ban&tuan=gte.' + tu + '&tuan=lte.' + den).then(function (r) {
      can.forEach(function (k) { daHoi[k] = 1; });
      (r || []).forEach(function (x) {
        if (goc[x.tuan] != null && JSON.stringify(du.tuan[x.tuan]) !== goc[x.tuan]) return;   // đang sửa dở, chưa lưu
        du.tuan[x.tuan] = x.du_lieu; ghiGoc(x.tuan, x.du_lieu, x.phien_ban);
      });
      return true;
    });
  }
  function canDay() {
    var ds = [];
    if (!du || bao.chiDoc) return ds;   // người chỉ xem: không bao giờ gửi gì lên
    if (JSON.stringify(du.cd) !== goc.cd) ds.push('cd');
    Object.keys(du.tuan).forEach(function (k) { if (JSON.stringify(du.tuan[k]) !== goc[k]) ds.push(k); });
    return ds;
  }
  // tải mọi tuần trên máy chủ (sao lưu, khôi phục)
  function taiHet() {
    return api('GET', '/rest/v1/lich_tuan?select=tuan,du_lieu,phien_ban&order=tuan').then(function (r) {
      (r || []).forEach(function (x) {
        daHoi[x.tuan] = 1;
        if (goc[x.tuan] != null && JSON.stringify(du.tuan[x.tuan]) !== goc[x.tuan]) return;
        du.tuan[x.tuan] = x.du_lieu; ghiGoc(x.tuan, x.du_lieu, x.phien_ban);
      });
    });
  }
  function hen(ms) { clearTimeout(henDay); henDay = setTimeout(day, ms == null ? 700 : ms); }
  function luu() { if (canDay().length) { trangThai('cho'); hen(); } }
  function day() {
    if (dangDay) { hangDoi = true; return; }
    var ds = canDay();
    if (!ds.length) { trangThai('xong'); return; }
    dangDay = true; trangThai('dang');
    var loi = null;
    ds.reduce(function (p, k) { return p.then(function () { return day1(k).catch(function (e) { loi = loi || e; }); }); }, Promise.resolve()).then(function () {
      dangDay = false;
      if (loi) {
        if (loi.dangNhap && bao.hetPhien) { bao.hetPhien(); return; }
        trangThai('loi', loi.mang ? 'Mất kết nối – chưa lưu, sẽ thử lại' : 'Chưa lưu được: ' + loi.message);
        hen(loi.mang ? 10000 : 30000);
        return;
      }
      if (hangDoi || canDay().length) { hangDoi = false; hen(50); } else trangThai('xong');
    });
  }
  function day1(k) {
    var la = k === 'cd', bang = la ? 'cai_dat' : 'lich_tuan', loc = la ? 'id=eq.chung' : 'tuan=eq.' + k;
    var duLieu = la ? du.cd : du.tuan[k], json = JSON.stringify(duLieu), sel = la ? 'du_lieu,phien_ban' : 'tuan,du_lieu,phien_ban';
    var buoc = ver[k]
      ? api('PATCH', '/rest/v1/' + bang + '?' + loc + '&phien_ban=eq.' + ver[k] + '&select=' + sel, {du_lieu: duLieu}, {Prefer: 'return=representation'})
      : api('POST', '/rest/v1/' + bang + '?select=' + sel, la ? {id: 'chung', du_lieu: duLieu} : {tuan: k, du_lieu: duLieu}, {Prefer: 'return=representation'});
    return buoc.then(function (r) {
      if (r && r.length) { goc[k] = json; ver[k] = r[0].phien_ban; return; }
      return xungDot(k);       // không dòng nào khớp phiên bản: máy khác đã lưu trước
    }, function (e) {
      if (e.status === 409 || e.code === '23505') return xungDot(k);   // tuần mới nhưng máy khác vừa tạo
      throw e;
    });
  }
  // lấy bản trên máy chủ thay cho bản trên máy này, báo người dùng
  function xungDot(k) {
    var la = k === 'cd';
    return api('GET', '/rest/v1/' + (la ? 'cai_dat?select=du_lieu,phien_ban&id=eq.chung' : 'lich_tuan?select=du_lieu,phien_ban&tuan=eq.' + k)).then(function (r) {
      if (!r || !r.length) { ver[k] = 0; return day1(k); }
      if (la) du.cd = r[0].du_lieu; else du.tuan[k] = r[0].du_lieu;
      ghiGoc(k, r[0].du_lieu, r[0].phien_ban);
      if (bao.xungDot) bao.xungDot(k);
    });
  }
  // xem máy khác có lưu gì mới cho các khóa đang xem không (không đụng tới khóa đang sửa dở)
  function kiemMoi(khoas) {
    if (dangDay || canDay().length) return Promise.resolve([]);
    var ds = khoas.filter(function (k) { return k !== 'cd'; });
    return Promise.all([
      api('GET', '/rest/v1/cai_dat?select=du_lieu,phien_ban&id=eq.chung&phien_ban=neq.' + (ver.cd || 0)),
      ds.length ? api('GET', '/rest/v1/lich_tuan?select=tuan,phien_ban&tuan=in.(' + ds.join(',') + ')') : Promise.resolve([])
    ]).then(function (kq) {
      var doi = [];
      if (kq[0] && kq[0].length && !canDay().length) { du.cd = kq[0][0].du_lieu; ghiGoc('cd', kq[0][0].du_lieu, kq[0][0].phien_ban); doi.push('cd'); }
      var moi = (kq[1] || []).filter(function (x) { return x.phien_ban !== ver[x.tuan]; }).map(function (x) { return x.tuan; });
      if (!moi.length) return doi;
      return api('GET', '/rest/v1/lich_tuan?select=tuan,du_lieu,phien_ban&tuan=in.(' + moi.join(',') + ')').then(function (r) {
        if (canDay().length) return doi;
        (r || []).forEach(function (x) { du.tuan[x.tuan] = x.du_lieu; ghiGoc(x.tuan, x.du_lieu, x.phien_ban); doi.push(x.tuan); });
        return doi;
      });
    });
  }

  return {
    bat: !!cfg, DOMAIN: DOMAIN,
    phien: function () { return phien; },
    vaiTro: function () { return phien && phien.vaiTro; },
    api: api,   // công cụ khác (Khám sức khỏe) dùng chung đăng nhập và cách gọi máy chủ
    dangNhap: dangNhap, toi: toi, dangXuat: dangXuat, ham: ham, quyenKhach: quyenKhach,
    gan: gan, taiCaiDat: taiCaiDat, khoiTao: khoiTao, damBaoTuan: damBaoTuan, taiHet: taiHet, luu: luu, dayNgay: function () { hen(0); },
    conChuaLuu: function () { return dangDay || canDay().length > 0; }, kiemMoi: kiemMoi
  };
})();
