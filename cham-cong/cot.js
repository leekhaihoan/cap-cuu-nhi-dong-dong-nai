/* Quy tắc theo người và phép tính trên tổng tháng. Không chạy mã hay công thức do người dùng nhập. */
var CotCC = (function (cc) {
  'use strict';
  const phep = {'+': '+', '-': '−', '*': '×', '/': '÷'};
  const tenCot = {
    moi: {G:'Giờ chuẩn', H:'Giờ trực', I:'G − H', J:'Tổng giờ', K:'Chuyên môn', L:'Giờ học',
      M:'Tỷ lệ K/J', N:'Tỷ lệ L/J', O:'50% G', P:'50% I', Q:'J ≥ O', R:'J ≥ P'},
    cu: {G:'Giờ chuẩn', H:'Phép năm', I:'Ốm, thai sản', J:'Ra trực', K:'Không lương', L:'Học, công tác', M:'Tỷ lệ N/G', N:'Chuyên môn'}
  };
  function dich(mau) { return Object.keys(tenCot[mau]); }
  // Tên cột theo đúng công thức N của file đang mở.
  function nhan(mau,nTheo) {
    return mau==='moi' && nTheo==='K' ? {...tenCot.moi, N:'Tỷ lệ L/K'} : tenCot[mau];
  }
  // N đọc L và J (hoặc K ở bản mẫu trước). Khai báo cả hai để thứ tự tính đúng với mọi file.
  const nguonMacDinh = {
    moi: {I:'GH',K:'JL',M:'KJ',N:'LJK',O:'G',P:'I',Q:'JO',R:'JP'},
    cu: {M:'NG'}
  };
  function tyLe(mau,c) {return c==='M' || (mau==='moi' && c==='N');}
  function chia(a,b) { return b == null ? null : b ? a / b : 0; }
  function macDinh(mau,c,v,nTheo) {
    if (mau === 'cu') return chia(v.N,v.G);
    switch (c) {
      case 'I': return v.G == null ? null : v.G - v.H;
      case 'J': return v.K + v.L;
      case 'K': return v.J - v.L;
      case 'M': return chia(v.K,v.J);
      case 'N': return chia(v.L,nTheo === 'K' ? v.K : v.J);
      case 'O': return v.G == null ? null : v.G / 2;
      case 'P': return v.I == null ? null : v.I / 2;
      case 'Q': return v.O == null ? null : v.J >= v.O;
      case 'R': return v.P == null ? null : v.J >= v.P;
    }
  }
  // Một bảng quy tắc có thể chạy trên mẫu gốc hoặc bản sao tùy chỉnh.
  function cotTuyChinh(mau,c) {return mau==='moi' ? 'IMNOPQR'.includes(c) : c==='M';}
  function tuyChinh(mau,c,dong,xls) {
    const dia = xls && xls.bang.cot[c] && xls.bang.cot[c]+dong;
    return cotTuyChinh(mau,c) || (c==='G' && !!(dia && xls.o[dia] && xls.o[dia].f));
  }
  function gon(s) { return String(s || '').normalize('NFC').replace(/\s+/g,' ').trim(); }
  function khoa(s) { return gon(s).toLowerCase(); }
  function so(s) {
    if (typeof s === 'number') return s;
    if (typeof s !== 'string' || !/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(s.trim())) return NaN;
    return Number(s.trim().replace(',', '.'));
  }
  function moTa(q) {
    return q.dich + ' = ' + q.trai + ' ' + phep[q.phep] + ' ' + (q.phai === '#' ? String(q.so).replace('.',',') : q.phai);
  }
  // Tương thích với du_lieu kiểu mảng. Phần mở rộng không thêm ký hiệu giả
  // và vắng hoàn toàn khi chỉ có quy tắc theo ngày của v2.1.
  function dongGoi(dong, tinh, rieng) {
    const ds = dong.map(d => ({ky:d.ky, gio:d.gio, ...(d.boT7CN ? {boT7CN:true} : {}), ...(d.boLe ? {boLe:true} : {})}));
    if (tinh.length || rieng.length) ds[0].moRong = {v:1, tinh, rieng};
    return ds;
  }
  function doc(dong) {
    const m = Array.isArray(dong) && dong[0] && dong[0].moRong;
    if (!Array.isArray(dong) || dong.some((d,i) => i > 0 && d && d.moRong !== undefined))
      throw new Error('Cấu trúc quy tắc bổ sung không hợp lệ.');
    if (m === undefined) return {tinh:[], rieng:[]};
    if (!m || m.v !== 1 || !Array.isArray(m.tinh) || !Array.isArray(m.rieng))
      throw new Error('Không đọc được quy tắc bổ sung. Cần kiểm tra phiên bản trước khi sửa hoặc xuất file.');
    return {tinh:m.tinh, rieng:m.rieng};
  }
  function lap(mau, dong, tinh, rieng) {
    const moi = mau === 'moi', cot = dich(mau), nguon = Object.keys(tenCot[mau]);
    const chung = cc.lapBang(dong), loi = chung.loi.slice(), ten = new Map(), nhom = new Map(), ky = new Map();
    if (!Object.keys(chung.bang).length) loi.push('Cần có ít nhất một ký hiệu chung.');
    function caNhan(q, dong) {
      if (!q || typeof q !== 'object' || (q.ten != null && typeof q.ten !== 'string')) {
        loi.push(dong + ' sai định dạng.'); return null;
      }
      const t = gon(q.ten);
      if (t.length > 150 || (q.ten && !t)) { loi.push(dong + ' cần họ tên hợp lệ.'); return null; }
      if (t) ten.set(khoa(t), t);
      return khoa(t);
    }
    function kiemKy(d, nhan) {
      if (!d || typeof d.ky !== 'string' || !d.gio || typeof d.gio !== 'object' ||
          Object.keys(d.gio).some(k => !(moi ? ['H','J'] : cc.COT).includes(k))) loi.push(nhan + ' không đúng cột của mẫu.');
    }
    dong.forEach((d,i) => kiemKy(d, 'Ký hiệu dòng ' + (i+1)));
    rieng.forEach((d,i) => {
      const nhan = 'Ký hiệu riêng dòng ' + (i+1), n = caNhan(d,nhan);
      if (!n || typeof d.ky !== 'string' || !cc.khoa(d.ky.replace(/[,;]/g,''))) {
        loi.push(nhan + ' cần họ tên và ký hiệu.'); return;
      }
      kiemKy(d,nhan);
      if (!ky.has(n)) ky.set(n,[]);
      ky.get(n).push(d);
    });
    const bang = new Map([['',chung.bang]]);
    ky.forEach((ds,n) => {
      const b = cc.lapBang(ds);
      b.loi.forEach(s => loi.push(ten.get(n) + ' · ' + s));
      bang.set(n, Object.assign({}, chung.bang, b.bang));
    });
    tinh.forEach((q,i) => {
      const nhan = 'Công thức ' + (i+1), n = caNhan(q,nhan);
      if (n == null) return;
      if (!cot.includes(q.dich) || !nguon.includes(q.trai) || !Object.keys(phep).includes(q.phep) ||
          !(q.phai === '#' || nguon.includes(q.phai))) {
        loi.push(nhan + ' có phép tính hoặc cột không hợp lệ.'); return;
      }
      if (q.phai === '#' && !Number.isFinite(so(q.so))) loi.push(nhan + ' cần một số hợp lệ.');
      if (q.phai === '#' && q.phep === '/' && so(q.so) === 0) loi.push(nhan + ' không thể chia cho 0.');
      if (!nhom.has(n)) nhom.set(n,{});
      const bo = nhom.get(n);
      if (bo[q.dich]) loi.push('Cột ' + q.dich + ' có hai công thức cho ' + (ten.get(n) || 'tất cả mọi người') + '. Chỉ giữ một công thức.');
      bo[q.dich] = q;
    });
    // Sắp theo quan hệ phụ thuộc sau khi thay thế công thức chung bằng công thức riêng.
    // Cột đích xuất hiện ngay trong công thức của nó luôn chỉ số giờ ban đầu.
    const keHoach = new Map();
    function xep(n) {
      const bo = Object.assign({},nhom.get(''),nhom.get(n)), thuTu = [], dangXet = [];
      const tuK = moi && !!bo.K && !bo.J;
      const tuDong = {...nguonMacDinh[mau]};
      if (tuK) tuDong.J = 'KL';
      let vong = false;
      function tham(c) {
        if (vong || thuTu.includes(c)) return;
        if (dangXet.includes(c)) {
          loi.push((ten.get(n) || 'Quy tắc chung') + ' có vòng phụ thuộc ' +
            dangXet.slice(dangXet.indexOf(c)).concat(c).join(' → ') + '. Hãy đổi cột nguồn.');
          vong = true; return;
        }
        const q = bo[c];
        if (!q && !tuDong[c]) return;
        dangXet.push(c);
        // Nếu chỉ đặt K, có thể dùng J ban đầu để tính K. Sau đó J khớp với file nộp.
        (q ? [q.trai,q.phai] : [...tuDong[c]]).forEach(k => {
          if (k !== c && k !== '#' && !(tuK && c==='K' && k==='J')) tham(k);
        });
        dangXet.pop(); thuTu.push(c);
      }
      cot.forEach(tham);
      keHoach.set(n,{bo,thuTu,tuK});
    }
    xep('');
    if (!loi.length) ten.forEach((_,n) => xep(n));
    return {mau,loi,ten,bang,keHoach};
  }
  // Chỉ khớp họ tên đầy đủ. Không lưu số dòng vì thứ tự có thể đổi theo tháng.
  function doiChieu(bo, ds, excel) {
    const loi = [], vang = [], chan = new Set();
    bo.ten.forEach((t,n) => {
      const co = ds.filter(p => khoa(p.ten) === n);
      const cot = (excel || []).filter(p => khoa(p.ten) === n);
      if (co.length > 1 || cot.length > 1) {
        chan.add(n);
        loi.push('Trùng tên ' + t + '. Chưa áp dụng quy tắc riêng. Hãy phân biệt họ tên trong bảng hoặc bỏ quy tắc riêng.');
      } else if (!co.length) vang.push(t);
      else if (excel && !co[0].dong) {
        chan.add(n); loi.push(t + ' có quy tắc riêng nhưng chưa ghép được dòng Excel.');
      }
    });
    return {loi,vang,chan};
  }
  function tinh(bo, p, thang, nam, g, l, doiChieu, nTheo) {
    const moi = bo.mau === 'moi', n = khoa(p.ten), rieng = bo.ten.has(n) && !(doiChieu && doiChieu.chan.has(n));
    const id = rieng ? n : '', kh = bo.keHoach.get(id), chiTiet = cc.tinhGio(p.ngay, bo.bang.get(id) || bo.bang.get(''), thang, nam);
    const goc = moi ? cc.xemMoi(g,chiTiet.gio.H,chiTiet.gio.J,l == null ? 0 : l,nTheo)
      : {...chiTiet.gio,G:g,M:chia(chiTiet.gio.N,g)};
    const v = {...goc}, loi = [], apDung = [];
    function docSo(k,c) {
      const x = k===c || (kh.tuK && c==='K' && k==='J') ? goc[k] : v[k];
      return typeof x==='boolean' ? Number(x) : x;
    }
    for (const c of kh.thuTu) {
      const q = kh.bo[c];
      if (!q) { v[c] = macDinh(bo.mau,c,v,nTheo); continue; }
      const a = docSo(q.trai,c), b = q.phai === '#' ? so(q.so) : docSo(q.phai,c);
      const nhan = moTa(q) + ' · ';
      if (!Number.isFinite(a) || !Number.isFinite(b)) { loi.push(nhan + 'thiếu số liệu ở cột nguồn.'); break; }
      if (q.phep === '/' && b === 0) { loi.push(nhan + 'không thể chia cho 0.'); break; }
      const k = q.phep === '+' ? a+b : q.phep === '-' ? a-b : q.phep === '*' ? a*b : a/b;
      if (!Number.isFinite(k) || Math.abs(k) > Number.MAX_SAFE_INTEGER || (k < 0 && !(moi && (c==='Q'||c==='R')))) {
        loi.push(nhan + (k < 0 ? 'kết quả âm.' : 'số giờ quá lớn.')); break;
      }
      v[c] = +k.toPrecision(15);
      apDung.push({cot:c, ten:gon(q.ten), chu:moTa(q), a,b,k:v[c]});
    }
    if (!loi.length && moi && v.L > v.J) loi.push('Giờ học L lớn hơn tổng giờ J. Kiểm tra lại giờ học và công thức.');
    if (!loi.length && moi && kh.bo.J && kh.bo.K &&
        Math.abs(v.J-v.L-v.K)>Math.max(1e-9,1e-12*Math.abs(v.K))) {
      loi.push('J và K có hai công thức không khớp J = K + L. Hãy bỏ một trong hai hoặc chỉnh lại công thức.');
    }
    const ghi = {};
    for (const c of moi ? ['H','J'] : cc.COT) ghi[c]=v[c];
    for (const c of Object.keys(kh.bo)) ghi[c]=v[c];
    return {chiTiet,goc,xem:v,ghi,loi,apDung,rieng,kyRieng:rieng && bo.bang.has(id)};
  }
  return {phep,tenCot,nhan,dich,tyLe,tuyChinh,gon,khoa,so,moTa,doc,dongGoi,lap,doiChieu,tinh};
})(typeof module !== 'undefined' ? require('./tinh.js') : CC);
if (typeof module !== 'undefined') module.exports = CotCC;
