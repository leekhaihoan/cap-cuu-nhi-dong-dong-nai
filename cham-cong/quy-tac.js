/* Giao diện chỉnh sửa dùng chung đường tính với bảng kết quả và file tải. */
var SuaQT = (function () {
  'use strict';
  const C = CotCC;
  let ds, cong, rieng, tab, nguoi, bang, dangLuu = false, banLuu, trangCu;
  const icon = (d) => '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  const xoa = icon('M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7');
  const fx = icon('M3 7h18M3 12h18M3 17h18M7 5v4m10 1v4M9 15v4');
  const lich = icon('M3 6h18v15H3zM7 3v5M17 3v5M3 11h18M7 15h3m4 0h3');
  const mat = icon('M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0');
  const nhom = icon('M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 21v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2M17 5a4 4 0 0 1 0 7m1 3q4 1 4 6');
  const don = icon('M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a7 5 0 0 1 7-5h2a7 5 0 0 1 7 5v2');
  const soViet = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:4});
  const soHien = x => x == null ? '–' : soViet.format(x);
  function giaTri(c,x) {
    if (x == null) return '–';
    if (typeof x === 'boolean') return x ? 'Đạt' : 'Không đạt';
    return C.tyLe(mau,c) ? soHien(x*100) + '%' : soHien(x);
  }
  const qt = () => $('suaQuyTac');
  function banKy(d) {
    const gio = {};
    cotGio().forEach(c => { gio[c] = d.gio[c] ? soGio(d.gio[c]) : ''; });
    return {ky:d.ky,gio,ten:d.ten || '',boT7CN:!!d.boT7CN,boLe:!!d.boLe};
  }
  function banCong(q) {
    return {ten:q.ten || '',dich:q.dich,trai:q.trai,phep:q.phep,phai:q.phai,so:q.phai === '#' ? soGio(q.so) : ''};
  }
  function mo(nhap, muc) {
    if (dangLuu || !suaDuoc() || (xls && !xls.kq)) return;
    trangCu = window.scrollY;
    ds = (nhap ? nhap.ds : quyTac.dong).map(banKy);
    cong = (nhap ? nhap.cong : quyTac.mo.tinh).map(banCong);
    rieng = (nhap ? nhap.rieng : quyTac.mo.rieng).map(banKy);
    tab = muc || 'cong';
    bang = ketQua && xls && xls.kq && xls.kq.bang;
    nguoi = pdf ? pdf.nguoi : [];
    $('ungDung').hidden = true;
    qt().hidden = false;
    qt().innerHTML =
      '<div class="qt-dau"><div><h1 id="tieuDeSua" tabindex="-1">Sửa quy tắc chấm công</h1>' +
      '<span id="qtMau">' + (mau === 'moi' ? 'Mẫu bệnh viện · Cột G đến R' : NHAN_MAU.cu) + '</span></div><div id="qtTuyChon"></div></div>' +
      '<div class="qt-khung"><nav class="qt-tab" aria-label="Loại quy tắc">' +
      '<button data-tab="cong">' + fx + ' Công thức theo cột</button>' +
      '<button data-tab="ky">' + lich + ' Ký hiệu theo ngày</button></nav>' +
      '<div id="qtNoiDung"></div></div>' +
      '<div class="qt-khung qt-xem"><div class="qt-tua"><h2>' + mat + ' Xem trước thay đổi</h2><span id="qtTomTat" aria-live="polite"></span></div>' +
      '<div id="qtXem"></div></div>' +
      '<div class="qt-cuoi"><div id="qtLoi" role="alert"></div><div class="qt-hanh-dong">' +
      '<button class="qt-link" id="qtMacDinh">Khôi phục mặc định</button><span class="qt-day"></span>' +
      '<button class="nut" id="qtHuy">Hủy</button><button class="nut chinh" id="qtLuu">Lưu quy tắc</button></div></div>';
    ve(); window.scrollTo(0,0); $('tieuDeSua').focus({preventScroll:true});
  }
  function dong() {
    qt().hidden = true; qt().innerHTML = ''; $('ungDung').hidden = false;
    nguoi = bang = banLuu = null;
    veQuyTac();
    window.scrollTo(0,trangCu); $('moQuyTac').focus({preventScroll:true});
  }
  function lua(v,chu,hien) {
    return '<option value="' + esc(v) + '"' + (v === hien ? ' selected' : '') + '>' + esc(chu) + '</option>';
  }
  function chonNguoi(q,i,batBuoc) {
    const ten = new Map();
    nguoi.forEach(p => ten.set(C.khoa(p.ten), C.gon(p.ten)));
    const coTen = !!q.ten && ten.has(C.khoa(q.ten));
    const nhap = q.nhap || (q.ten && !coTen);
    const chon = nhap ? '@' : C.khoa(q.ten);
    return '<div class="qt-phamvi' + (q.ten || nhap ? ' ca-nhan' : '') + '">' +
      (q.ten || nhap ? don : nhom) + '<select data-k="ten" aria-label="Áp dụng cho dòng ' + (i+1) + '">' +
      lua('',batBuoc ? 'Chọn một người' : 'Tất cả mọi người',chon) +
      Array.from(ten,([k,v]) => lua(k,v,chon)).join('') + lua('@','Nhập họ tên…',chon) +
      '</select>' + (nhap ? '<input data-k="nhap" maxlength="150" aria-label="Họ tên đầy đủ dòng ' + (i+1) + '" placeholder="Họ và tên đầy đủ" value="' + esc(q.ten) + '">' : '') + '</div>';
  }
  function chonCot(q,key,nhan,i) {
    const ten = C.nhan(mau,bang && bang.nTheo);
    const dsCot = key === 'dich' ? C.dich(mau) : Object.keys(ten);
    const cot = dsCot.map(c => lua(c,c + ' · ' + ten[c],q[key])).join('');
    return '<select aria-label="' + nhan + ' dòng ' + (i+1) + '" data-k="' + key + '">' +
      (key === 'phai' ? lua('#','Nhập số',q[key]) : '') + cot + '</select>';
  }
  function nutXoa(i,loai) {
    return '<button class="qt-xoa" data-xoa title="Xóa dòng" aria-label="Xóa ' + loai + ' dòng ' + (i+1) + '">' + xoa + '</button>';
  }
  function veCong(q,i) {
    return '<div class="qt-luoi qt-cong" data-loai="cong" data-i="' + i + '">' +
      '<div class="qt-ai"><small>Áp dụng cho</small>' + chonNguoi(q,i,false) + '</div>' +
      '<div class="qt-dich"><small>Cột kết quả</small>' + chonCot(q,'dich','Cột kết quả',i) + '</div><b class="qt-bang">=</b>' +
      '<div class="qt-trai"><small>Cột nguồn</small>' + chonCot(q,'trai','Cột nguồn',i) + '</div>' +
      '<div class="qt-phep"><small>Phép tính</small><select aria-label="Phép tính dòng ' + (i+1) + '" data-k="phep">' +
      ['+','-','*','/'].map((k,j) => lua(k,C.phep[k] + ' ' + ['Cộng','Trừ','Nhân','Chia'][j],q.phep)).join('') + '</select></div>' +
      '<div class="qt-phai"><small>Số hoặc cột thứ hai</small><div>' + chonCot(q,'phai','Số hoặc cột thứ hai',i) +
      (q.phai === '#' ? '<input data-k="so" aria-label="Giá trị dòng ' + (i+1) + '" inputmode="decimal" placeholder="Số" value="' + esc(q.so) + '">' : '') +
      '</div></div>' + nutXoa(i,'công thức') + '</div>';
  }
  function veKy(arr,loai) {
    const caNhan = loai === 'rieng';
    if (!arr.length) return '';
    return '<div class="cuon"><table class="sua-qt"><thead><tr>' + (caNhan ? '<th>Áp dụng cho</th>' : '') + '<th>Ký hiệu</th>' +
      cotGio().map(c => '<th title="' + esc(tenCot(c)) + '">' + c + '</th>').join('') +
      '<th>Bỏ T7, CN</th><th>Bỏ ngày lễ</th><th></th></tr></thead><tbody>' +
      arr.map((d,i) => {
        const nhan = (caNhan ? 'riêng ' : '') + 'dòng ' + (i+1);
        return '<tr data-loai="' + loai + '" data-i="' + i + '">' + (caNhan ? '<td>' + chonNguoi(d,i,true) + '</td>' : '') +
          '<td class="ky"><textarea rows="1" aria-label="Ký hiệu ' + nhan + '" data-k="ky" spellcheck="false">' + esc(d.ky) + '</textarea></td>' +
          cotGio().map(c => '<td data-cot="' + c + '"><input class="gio" data-k="' + c + '" inputmode="decimal" aria-label="Giờ ' + c + ' ' + nhan + '" value="' + esc(d.gio[c]) + '"></td>').join('') +
          ['boT7CN','boLe'].map((k,j) => '<td class="t7" data-nghi="' + (j ? 'Bỏ lễ' : 'Bỏ T7, CN') + '"><input type="checkbox" data-k="' + k + '" aria-label="Bỏ ' + (j ? 'ngày lễ ' : 'T7, CN ') + nhan + '"' + (d[k] ? ' checked' : '') + '></td>').join('') +
          '<td>' + nutXoa(i,caNhan ? 'ký hiệu riêng' : 'ký hiệu') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function ve() {
    qt().querySelectorAll('[data-tab]').forEach(el => el.setAttribute('aria-pressed',String(el.dataset.tab === tab)));
    const them = (id,chu) => '<button class="nut qt-them" data-them="' + id + '">＋ ' + chu + '</button>';
    $('qtNoiDung').innerHTML = tab === 'cong' ?
      '<div class="qt-tua"><p>Chọn cột kết quả từ <b>' + (mau === 'moi' ? 'G đến R' : 'G đến N') + '</b>. Công thức riêng chỉ thay công thức chung ở cùng cột của người đó.</p>' +
      them('cong','Thêm công thức') + '</div>' +
      (cong.length ? '<div class="qt-bieu">' + cong.map(veCong).join('') + '</div>' :
      '<p class="qt-trong">Đang dùng cách tính mặc định. Chọn “Thêm công thức” để điều chỉnh giờ.</p>') +
      '<div class="qt-ghichu"><span class="qt-i">i</span><div>' +
      (mau === 'moi' ? 'Mặc định <b>K = J − L</b>. Khi chỉ đặt công thức cho K, tổng J sẽ bằng K + L.' : 'Mặc định M trong trình sửa là tỷ lệ <b>N/G</b>. Bản theo mẫu giữ công thức sẵn có của file, kể cả khi khác N/G.') +
      ' <details><summary>Cách tính</summary>Máy cộng giờ theo ký hiệu trước khi tính từng cột. Khi dùng chính cột kết quả làm nguồn, máy lấy giá trị ban đầu của cột đó. ' +
      (mau === 'moi' ? 'Khi đặt K mà không đặt J, công thức của K dùng tổng J ban đầu. M và N hiển thị theo phần trăm. Q và R mặc định bằng 1 nếu đạt, 0 nếu không đạt.' : 'M hiển thị theo phần trăm.') +
      ' Ví dụ, 0,5 tương ứng 50%. Các cột khác dùng kết quả đã tính. Họ tên phải khớp đầy đủ, kể cả dấu.</details><div id="qtXuat" hidden></div></div></div>' :
      '<div class="qt-tua"><h2>Quy tắc riêng</h2>' + them('rieng','Thêm cho một người') + '</div>' +
      '<div class="qt-vd"><p><b>Chỉ thay đổi ký hiệu bạn nhập cho người bạn chọn.</b> Các ký hiệu khác của người đó vẫn theo quy tắc chung.</p>' +
      '<p>Ví dụ, nếu bạn đặt <b>TN = 6 giờ</b> cho bác sĩ An, thì <b>+</b> và <b>TN/TD</b> của bác sĩ An vẫn tính như cũ. Những người khác vẫn tính TN theo quy tắc chung.</p>' +
      '<p>Với ký hiệu riêng, hãy nhập lại số giờ và tích các ngày cần bỏ qua. Hai ô bỏ cuối tuần và ngày lễ không tự lấy theo quy tắc chung.</p></div>' + veKy(rieng,'rieng') +
      '<div class="qt-tua"><h2>Quy tắc chung</h2>' + them('ds','Thêm ký hiệu') + '</div>' +
      '<p class="nhac">' + cotGio().map(c => esc(tenCot(c))).join(' · ') + '. Mỗi ô nhập từ 0 đến 24 giờ. Phân cách ký hiệu bằng dấu phẩy. Để trống giờ nếu không tính công. Khi trùng ngày nghỉ, chỉ bỏ một lần.</p>' + veKy(ds,'ds');
    xem();
  }
  function giaiTrinh(k) {
    return (k.kyRieng ? '<div>Đã áp dụng bảng ký hiệu riêng.</div>' : '') +
      k.apDung.map(a => '<div>' + esc(a.chu) + ' → ' + giaTri(a.cot,a.k) + (a.ten ? ' (riêng)' : '') + '</div>').join('');
  }
  function chuanKy(d,caNhan) {
    const gio = {};
    cotGio().forEach(c => { if (d.gio[c] !== '') gio[c] = C.so(d.gio[c]); });
    return {ky:d.ky.split(/[,;]/).map(x=>x.trim()).filter(Boolean).join(', '),gio,
      ...(caNhan ? {ten:C.gon(d.ten)} : {}), ...(d.boT7CN ? {boT7CN:true} : {}), ...(d.boLe ? {boLe:true} : {})};
  }
  function baoLoi(loi) {
    $('qtLoi').textContent = loi.slice(0,3).join(' ') + (loi.length > 3 ? ' Còn ' + (loi.length-3) + ' lỗi.' : '');
    $('qtLuu').disabled = !!loi.length || dangLuu;
  }
  function xem() {
    const chung = ds.map(d=>chuanKy(d,false)), caNhan = rieng.map(d=>chuanKy(d,true));
    const tinhMoi = cong.map(q => ({ten:C.gon(q.ten),dich:q.dich,trai:q.trai,phep:q.phep,phai:q.phai,...(q.phai === '#' ? {so:C.so(q.so)} : {})}));
    const bo = C.lap(mau,chung,tinhMoi,caNhan), loi = bo.loi.slice();
    const trung = C.doiChieu(bo,nguoi,bang && bang.dong);
    const nhac = $('qtXuat');
    if (nhac) {
      const thay = [...new Set(cong.map(q=>q.dich).filter(c=>C.tuyChinh(mau,c) ||
        (c==='G' && bang && nguoi.some(p=>C.tuyChinh(mau,c,p.dong,xls.kq)))))];
      nhac.hidden = !thay.length;
      nhac.textContent = thay.length ? 'Cột ' + thay.join(', ') + ' có công thức trong mẫu. Chọn “Tải bản tùy chỉnh” để lấy kết quả mới. Bản theo mẫu giữ công thức gốc.' : '';
    }
    loi.push(...trung.loi);
    if (cong.some(q => q.nhap && !C.gon(q.ten))) loi.push('Cần nhập họ tên cho công thức riêng.');
    if (chung.some(d => !d.ky)) loi.push('Điền ký hiệu hoặc xóa dòng trống.');
    banLuu = null;
    const ket = $('qtXem'), tom = $('qtTomTat');
    if (loi.length) {
      tom.textContent = 'Cần kiểm tra';
      ket.innerHTML = '<p class="qt-trong">Chỉnh lại quy tắc để xem kết quả.</p>';
      baoLoi(loi); return;
    }
    banLuu = C.dongGoi(chung,tinhMoi,caNhan);
    if (!nguoi.length || !bang) {
      tom.textContent = '';
      ket.innerHTML = '<p class="qt-trong">Chọn bảng chấm công và mẫu Excel phù hợp để so sánh giờ từng người.</p>';
      baoLoi([]); return;
    }
    const moi = mau === 'moi';
    const mac = moi ? ['H','J','L','K'] : CC.COT;
    const chon = [...cong,...quyTac.mo.tinh].flatMap(q=>[q.dich,q.trai,q.phai]).filter(c=>c!=='#' && !mac.includes(c));
    const cot = [...new Set([...chon,...mac])];
    let dem = 0;
    const dsXem = nguoi.filter(p=>p.dong).map(p => {
      const k = C.tinh(bo,p,pdf.thang,pdf.nam,p.g,p.l,trung,bang.nTheo), cu = p.tinhCot;
      if (!k.loi.length && cot.some(c=>k.xem[c] !== cu.xem[c])) dem++;
      if (k.chiTiet.khongRoLe) loi.push('Chưa có lịch lễ cho tháng này.');
      k.apDung.forEach(q=>{
        if (!bang.cot[q.cot]) loi.push('Mẫu Excel thiếu cột ' + q.cot + '.');
      });
      if (!moi) CC.COT.forEach(c => {
        const a = bang.cot[c] && bang.cot[c] + p.dong;
        if ((!a || (xls.kq.o[a] && xls.kq.o[a].f)) && (k.kyRieng || k.apDung.some(q=>q.cot === c)))
          loi.push(p.ten + ' không thể ghi cột ' + c + ' vì thiếu cột hoặc ô đã có công thức.');
      });
      k.loi.forEach(s => loi.push(p.ten + ' · ' + s));
      return {p,k,cu};
    });
    tom.textContent = dem + '/' + dsXem.length + ' người thay đổi';
    const scroll = ket.querySelector('.cuon');
    const top = scroll && scroll.scrollTop, left = scroll && scroll.scrollLeft;
    ket.innerHTML = (trung.vang.length ? '<p class="canh">Không có tên trong PDF, chưa áp dụng cho ' + esc(trung.vang.join(', ')) + '.</p>' : '') +
      '<div class="cuon"><table class="qt-bang-xem"><thead><tr><th>Họ và tên</th><th>Quy tắc áp dụng</th>' +
      cot.map(c => '<th>' + c + ' · ' + (moi && c === 'K' ? 'Chuyên môn' : C.nhan(mau,bang.nTheo)[c]) + '</th>').join('') +
      '</tr></thead><tbody>' + dsXem.map(({p,k,cu}) => {
        const tt = [k.kyRieng ? 'Ký hiệu riêng' : ''].concat(k.apDung.map(a=>a.chu)).filter(Boolean).join(' · ') || 'Theo ký hiệu';
        return '<tr><td>' + esc(p.ten) + (k.rieng ? ' <span class="qt-rieng">Riêng</span>' : '') + '</td>' +
          '<td class="qt-bt">' + (k.loi.length ? '<span class="la">Cần kiểm tra</span>' : esc(tt)) + '</td>' +
          cot.map(c => '<td data-nhan="' + c + ' · ' + C.nhan(mau,bang.nTheo)[c] + '">' + (k.loi.length ? '–' : cu.loi.length ? '– → <strong>' + giaTri(c,k.xem[c]) + '</strong>' : cu.xem[c] === k.xem[c] ? giaTri(c,k.xem[c]) :
            '<span class="qt-truoc">' + giaTri(c,cu.xem[c]) + ' → </span><strong>' + giaTri(c,k.xem[c]) + '</strong>') + '</td>').join('') + '</tr>';
      }).join('') + '</tbody></table></div><p class="qt-duoi">Tháng ' + (pdf.thang || '?') + '/' + (pdf.nam || '?') +
      ' <span>Trước → <strong>Sau khi sửa</strong></span></p>';
    ket.querySelector('.cuon').scrollTop = top; ket.querySelector('.cuon').scrollLeft = left;
    baoLoi([...new Set(loi)]);
  }
  function mang(loai) { return {ds,cong,rieng}[loai]; }
  function nhap(e) {
    const el = e.target, row = el.closest('[data-loai]'), key = el.dataset.k;
    if (dangLuu || !row || !key || (el.tagName === 'SELECT') !== (e.type === 'change')) return;
    const {loai,i} = row.dataset, q = mang(loai)[i];
    if (key === 'ten') {
      q.nhap = el.value === '@';
      q.ten = !el.value || q.nhap ? '' : el.selectedOptions[0].text;
    } else if (key === 'nhap') { q.nhap = true; q.ten = el.value; }
    else if (el.type === 'checkbox') q[key] = el.checked;
    else if (loai === 'cong' || key === 'ky') q[key] = el.value;
    else q.gio[key] = el.value;
    if (el.tagName === 'SELECT' && (key === 'ten' || key === 'phai')) {
      ve();
      const sel = qt().querySelector('[data-loai="' + loai + '"][data-i="' + i + '"]');
      (sel.querySelector('[data-k="' + (key === 'ten' ? 'nhap' : 'so') + '"]') || sel.querySelector('[data-k="' + key + '"]')).focus();
    } else xem();
  }
  async function luu() {
    xem();
    if (!banLuu || $('qtLuu').disabled || !suaDuoc()) return;
    dangLuu = true;
    const ver = quyTac.ver;
    qt().inert = true;
    $('qtLuu').textContent = 'Đang lưu…';
    try {
      const ok = await luuQuyTac(banLuu);
      if (!ok) await taiQuyTac(mau);
      dong(); tinh();
      bao(ok ? 'Đã lưu quy tắc và cập nhật kết quả.' : quyTac.ver !== ver ?
        'Quy tắc đã thay đổi ở máy khác. Chưa lưu và đã tải bản mới nhất.' : 'Tài khoản chưa có quyền lưu quy tắc.');
    } catch (e) {
      if (e.dangNhap) return hetPhien();
      if ($('qtLoi')) $('qtLoi').textContent = e.mang ? 'Chưa lưu được. Kiểm tra kết nối mạng.' : 'Chưa lưu được. ' + e.message;
    } finally {
      dangLuu = false; qt().inert = false;
      if ($('qtLuu')) $('qtLuu').textContent = 'Lưu quy tắc';
    }
  }
  function bam(e) {
    const el = e.target.closest('button');
    if (!el || dangLuu || !suaDuoc()) return;
    const loai = el.dataset.them;
    if (el.dataset.tab) { tab = el.dataset.tab; ve(); }
    else if (loai) {
      if (loai === 'cong') {
        const cot = [...new Set([...(mau === 'moi' ? ['J','H','L'] : CC.COT),...C.dich(mau)])];
        const c = cot.find(k=>!cong.some(q=>!q.ten && q.dich === k)) || cot[0];
        cong.push({ten:'',dich:c,trai:c,phep:'*',phai:'#',so:'1'});
      } else mang(loai).push(banKy({ky:'',gio:{}}));
      ve();
      const o = qt().querySelector('[data-loai="' + loai + '"][data-i="' + (mang(loai).length-1) + '"] ' +
        (loai === 'cong' ? '[data-k="so"]' : loai === 'ds' ? '[data-k="ky"]' : '[data-k="ten"]'));
      o.focus(); if (o.select) o.select();
    } else if (el.hasAttribute('data-xoa')) {
      const row = el.closest('[data-loai]');
      mang(row.dataset.loai).splice(+row.dataset.i,1); ve();
    } else if (el.id === 'qtMacDinh') {
      if (confirm('Khôi phục ký hiệu mặc định và bỏ mọi công thức, ngoại lệ của mẫu này trong bản nháp? Chỉ có hiệu lực sau khi lưu.')) {
        ds = macDinh().map(banKy); cong = []; rieng = []; ve();
      }
    } else if (el.id === 'qtHuy') dong();
    else if (el.id === 'qtLuu') luu();
  }
  qt().addEventListener('click',bam);
  qt().addEventListener('input',nhap);
  qt().addEventListener('change',nhap);
  return {mo,giaiTrinh};
})();
