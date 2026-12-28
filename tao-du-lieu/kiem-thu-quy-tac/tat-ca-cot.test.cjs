'use strict';
const test = require('node:test');
const a = require('node:assert/strict');
const CC = require('../../cham-cong/tinh.js');
const C = require('../../cham-cong/cot.js');

// Tháng 9/2026 có hai ngày lễ 1, 2 và cuối tuần 5, 6.
// Chọn G = 100 để Q và R cho hai kết quả khác nhau.
const ngay = {1:'TN', 2:'+', 3:'Tr', 4:'TN/TD', 5:'TN', 6:'+', 7:'TN',
  8:'P', 9:'No', 10:'RT', 11:'TS', 14:'H'};
const an = {ten:'Nguyễn Minh An', dong:4, ngay};
const binh = {ten:'Trần Minh Bình', dong:5, ngay};
const cot = {moi:'GHIJKLMNOPQR', cu:'GHIJKLMN'};
const goc = {
  moi:{G:100,H:8,I:92,J:48,K:40,L:8,M:40/48,N:8/48,O:50,P:46,Q:false,R:true},
  cu:{G:100,H:8,I:8,J:8,K:8,L:8,M:56/100,N:56}
};
function q(dich,trai,phep,phai,ten='') {
  return {dich,trai,phep,ten,...(typeof phai==='number' ? {phai:'#',so:phai} : {phai})};
}
const lap = (mau,cong,rieng=[]) => C.lap(mau,mau==='moi'?CC.MAU_MOI:CC.MAC_DINH,cong,rieng);
function doc(b,p=an) {
  a.deepEqual(b.loi,[]);
  return C.tinh(b,p,9,2026,100,8,C.doiChieu(b,[an,binh],[an,binh]));
}
function tinh(b,p) {
  const k = doc(b,p);
  a.deepEqual(k.loi,[]);
  return k;
}
function gan(x,y,c) {
  a.ok(Number.isFinite(x) && Math.abs(x-y)<1e-10, c+' nhận '+x+', cần '+y);
}

for (const mau of ['moi','cu']) {
  test(mau+' · đủ cột thống kê, mặc định đúng giờ, tỷ lệ và kết quả so sánh',()=>{
    a.equal([...C.dich(mau)].sort().join(''),cot[mau]);
    const {xem}=tinh(lap(mau,[]));
    for(const c of cot[mau]) {
      const x=goc[mau][c];
      if(typeof x==='boolean') a.equal(xem[c],x);
      else gan(xem[c],x,c);
    }
  });

  test(mau+' · từng cột nhận được công thức riêng và đọc chính giá trị ban đầu',()=>{
    for(const c of cot[mau]) {
      const b=lap(mau,[q(c,c,'+',0.125,an.ten)]);
      const k=tinh(b), banDau=goc[mau][c], sau=Number(banDau)+0.125;
      gan(k.xem[c],sau,c);
      if(mau==='moi' && c==='K') gan(k.ghi.J-k.xem.L,sau,'K qua J − L');
      else gan(k.ghi[c],sau,'Ghi '+c);
      a.equal(tinh(b,binh).xem[c],banDau,'Không thay cột '+c+' của người còn lại');
    }
  });

  test(mau+' · đọc từng cột ở cả hai phía phép tính, kể cả Đạt và Không đạt',()=>{
    for(const c of cot[mau]) {
      // Dùng cột đích không tham gia tính nguồn để tránh tạo vòng.
      const dich=mau==='moi' ? (c==='N'?'O':'N') : (c==='M'?'H':'M');
      const x=Number(goc[mau][c]);
      gan(tinh(lap(mau,[q(dich,c,'/',2)])).xem[dich],x/2,c+' / 2');
      gan(tinh(lap(mau,[q(dich,'G','-',c)])).xem[dich],100-x,'G − '+c);
    }
  });

  test(mau+' · ngoại lệ TN giữ nguyên +, TN/TD, Tr và các ký hiệu còn lại',()=>{
    const c=mau==='moi'?'J':'N';
    const b=lap(mau,[],[{ten:an.ten,ky:'TN',gio:{[c]:6},boT7CN:true,boLe:true}]);
    const k=tinh(b), khac=tinh(b,binh);
    // Bỏ TN ngày lễ và thứ Bảy, đổi TN thứ Hai từ 8 giờ sang 6 giờ.
    a.equal(k.xem[c],goc[mau][c]-18);
    a.equal(khac.xem[c],goc[mau][c]);
    const chiTiet=k.chiTiet.chiTiet;
    a.deepEqual(chiTiet.filter(d=>d.boQua).map(d=>d.ngay),[1,5]);
    a.deepEqual(chiTiet.filter(d=>d.kh!=='TN'),khac.chiTiet.chiTiet.filter(d=>d.kh!=='TN'));
    a.equal(chiTiet.find(d=>d.ngay===7).gio[c],6);
  });
}

test('TN riêng có thể tính cả ngày nghỉ trong khi các ký hiệu chung vẫn bỏ ngày nghỉ',()=>{
  const chung=CC.MAU_MOI.map(d=>d.ky.includes('TN') ? {...d,boLe:true,boT7CN:true} : d);
  const b=C.lap('moi',chung,[],[{ten:an.ten,ky:'TN',gio:{J:6}}]);
  const k=tinh(b), khac=tinh(b,binh);
  // TN ngày 1, 5, 7 tính 6 giờ. TN/TD ngày 4 tính 8 giờ. Cả hai dấu + đều bị bỏ.
  a.equal(k.xem.J,26);
  a.equal(khac.xem.J,16);
  a.deepEqual(k.chiTiet.chiTiet.filter(d=>d.boQua).map(d=>d.ngay),[2,6]);
  a.deepEqual(khac.chiTiet.chiTiet.filter(d=>d.boQua).map(d=>d.ngay),[1,2,5,6]);
  const zero=lap('moi',[],[{ten:an.ten,ky:'TN',gio:{}}]);
  a.equal(tinh(zero).xem.J,24);
  a.equal(tinh(zero,binh).xem.J,48);
});

test('K riêng làm đổi tổng J và các tỷ lệ, J và K mâu thuẫn phải báo lỗi',()=>{
  const b=lap('moi',[q('K','K','-',4,an.ten)]);
  const k=tinh(b);
  a.equal(k.xem.K,36); a.equal(k.xem.J,44); a.equal(k.ghi.J,44);
  gan(k.xem.M,36/44,'M'); gan(k.xem.N,8/44,'N');
  a.equal(tinh(b,binh).xem.J,48);
  const bo=lap('moi',[q('J','J','+',4),q('K','K','-',4,an.ten)]);
  a.ok(bo.loi.length || doc(bo).loi.length,'Không được bỏ qua xung đột J và K');
  const docJ=tinh(lap('moi',[q('K','J','/',2),q('L','L','+',2)]));
  a.equal(docJ.xem.K,24); a.equal(docJ.xem.J,34);
  const khop=tinh(lap('moi',[q('J','J','+',4),q('K','J','-','L')]));
  a.equal(khop.xem.J,52); a.equal(khop.xem.K,44);
});

test('tính lại cột phụ thuộc theo kết quả mới, không phụ thuộc vị trí công thức',()=>{
  const ds=[q('O','P','+',3),q('H','H','+',4),q('G','G','-',10),q('L','L','+',4)];
  for(const cong of [ds,[...ds].reverse()]) {
    const v=tinh(lap('moi',cong)).xem;
    a.equal(v.I,78); a.equal(v.P,39); a.equal(v.O,42);
    a.equal(v.Q,true); a.equal(v.R,true);
    a.equal(v.K,36); gan(v.M,0.75,'M'); gan(v.N,12/48,'N');
  }
  const cu=tinh(lap('cu',[q('N','N','+',4),q('G','G','+',20)])).xem;
  gan(cu.M,0.5,'M cũ');
});

test('cột nguồn trùng đích lấy số gốc, kể cả khi có thay đổi ở cột khác',()=>{
  const k=tinh(lap('moi',[q('I','I','-',4),q('H','H','+',10),q('M','M','/',2),q('L','L','+',2)]));
  a.equal(k.xem.I,88); a.equal(k.xem.P,44);
  gan(k.xem.M,40/48/2,'M');
});

test('quy tắc riêng theo cột và ký hiệu cùng có hiệu lực cho đúng một người',()=>{
  const b=lap('moi',[q('N','N','*',2),q('N','N','/',2,an.ten),q('G','G','+',2)],
    [{ten:an.ten,ky:'TN',gio:{J:4}}]);
  const x=tinh(b).xem, y=tinh(b,binh).xem;
  a.equal(x.G,102); a.equal(y.G,102);
  a.equal(x.J,36); a.equal(y.J,48);
  gan(x.N,(8/36)/2,'N riêng'); gan(y.N,(8/48)*2,'N chung');
});

test('file theo bản mẫu trước vẫn tính N = L/K, kể cả khi K có công thức riêng',()=>{
  const cu=(cong)=>{const b=lap('moi',cong);return C.tinh(b,an,9,2026,100,8,C.doiChieu(b,[an],[an]),'K').xem;};
  gan(cu([]).N,8/40,'N mặc định');
  gan(cu([q('K','K','-',4)]).N,8/36,'N theo K mới');
  a.equal(C.nhan('moi','K').N,'Tỷ lệ L/K');
  a.equal(C.nhan('moi','J').N,'Tỷ lệ L/J');
});

test('phát hiện vòng qua các công thức mặc định của hai mẫu',()=>{
  for(const [mau,ct] of [
    ['moi',q('H','P','+',1)], ['moi',q('G','O','*',2)],
    ['moi',q('L','M','+',1,an.ten)], ['moi',q('O','Q','+',1)],
    ['cu',q('N','M','*',2)]
  ]) a.match(lap(mau,[ct]).loi.join(' '),/vòng/i);
});
