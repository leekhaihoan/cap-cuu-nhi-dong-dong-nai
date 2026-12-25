const test = require('node:test');
const a = require('node:assert/strict');
const CC = require('../../cham-cong/tinh.js'), C = require('../../cham-cong/cot.js');
const ten = 'Nguyễn Minh An';
const p = {ten,dong:4,ngay:{1:'TN',2:'+',3:'Tr',4:'TN',5:'TN',6:'TN'}};
const q = (dich,trai,phep,phai,ten='') => ({dich,trai,phep,ten,...(typeof phai === 'string' ? {phai} : {phai:'#',so:phai})});
function bo(cong=[],rieng=[],mau='moi') {return C.lap(mau,mau==='moi'?CC.MAU_MOI:CC.MAC_DINH,cong,rieng);}
function tinh(b,x=p,l=8,g=168) { a.deepEqual(b.loi,[]);return C.tinh(b,x,9,2026,g,l,C.doiChieu(b,[x])); }
for (const mau of ['moi','cu']) test('v2.1 · giữ mặc định '+mau,()=>{
  const mac = mau==='moi'?CC.MAU_MOI:CC.MAC_DINH;
  a.deepEqual(C.doc(mac),{tinh:[],rieng:[]});
  a.deepEqual(C.dongGoi(mac,[],[]),mac);
  const b = bo([],[],mau);
  for (const d of mac) for (const kh of d.ky.split(',')) {
    const x={ten,ngay:{1:kh,5:kh,7:kh}};
    const truoc=CC.tinhGio(x.ngay,CC.lapBang(mac).bang,9,2026), sau=tinh(b,x,0);
    a.deepEqual(sau.chiTiet,truoc);
    if (mau==='moi') {
      a.deepEqual(sau.ghi,{H:truoc.gio.H,J:truoc.gio.J});
      a.deepEqual(sau.xem, CC.xemMoi(168,truoc.gio.H,truoc.gio.J,0));
    } else a.deepEqual(sau.ghi,truoc.gio);
  }
});
test('cộng trừ nhân chia với số và cột, số thập phân',()=>{
  a.equal(C.so(' 1,25 '),1.25);a.equal(C.so('0.5'),0.5);
  for(const [op,x,y] of [['+',42,48],['-',38,32],['*',80,320],['/',20,5]]) {
    a.equal(tinh(bo([q('J','J',op,2)])).ghi.J,x);
    a.equal(tinh(bo([q('J','J',op,'H')])).ghi.J,y);
  }
});
test('cột nguồn dùng kết quả cuối, tự tham chiếu dùng giờ gốc',()=>{
  const b=bo([q('H','K','/',2),q('J','J','-',4),q('L','L','*',1.5)]);
  a.deepEqual(tinh(b).ghi,{J:36,L:12,H:12});
  a.deepEqual(tinh(b).xem,CC.xemMoi(168,12,36,12));
  a.equal(tinh(b).xem.M,24/36);a.equal(tinh(b).xem.N,12/24);
});
test('mẫu cũ cho phép ghi cột khác',()=>{
  a.equal(tinh(bo([q('N','G','-','L'),q('L','H','+',5)],[],'cu')).ghi.N,163);
});
test('ghi đè theo từng cột, không cộng dồn, không khớp tên rút gọn hoặc sai dấu',()=>{
  const b=bo([q('J','J','*',2),q('J','J','-','H','  NGUYỄN  Minh An '.normalize('NFD')),q('H','H','+',2)]);
  a.equal(tinh(b).ghi.J,30); a.equal(tinh(b).ghi.H,10);
  for(const t of ['Minh An','Nguyen Minh An','Nguyễn Minh Ân']) a.equal(tinh(b,{...p,ten:t}).ghi.J,80);
});
test('khóa tên trùng trong PDF hoặc Excel, không lấy dòng đầu',()=>{
  const b=bo([q('J','J','+',10,ten)]);
  for(const [pdf,xls] of [[[p,p],[p]],[[p],[p,p]],[[{...p,dong:null}],[p]]]) {
    const khop=C.doiChieu(b,pdf,xls);
    a.ok(khop.loi.length);a.equal(C.tinh(b,p,9,2026,168,8,khop).ghi.J,40);
  }
  a.deepEqual(C.doiChieu(b,[],[]).vang,[ten]);
});
test('ký hiệu riêng thay trọn giờ và hai cờ nghỉ, các tên khác giữ nguyên',()=>{
  for(const [boT7CN,boLe,j] of [[false,false,32],[true,false,20],[false,true,26],[true,true,14]]) {
    const b=bo([],[{ky:'TN',ten,gio:{J:6},boT7CN,boLe}]);
    a.equal(tinh(b).ghi.J,j);a.equal(tinh(b,{...p,ten:'An'}).ghi.J,40);
  }
});
test('không cho ký hiệu trùng cùng người, hai người được đặt riêng',()=>{
  const d={ky:'TN',ten,gio:{J:6}};
  a.ok(bo([],[d,d]).loi.length);a.deepEqual(bo([],[d,{...d,ten:'Lê An'}]).loi,[]);
});
test('chặn trùng đích, chu trình chung, chu trình cá nhân và vòng qua K',()=>{
  for(const arr of [[q('H','J','+',2),q('J','H','+',2)],[q('H','J','+',2),q('J','H','+',2,ten)],[q('L','K','/',2)]])
    a.match(bo(arr).loi.join(''),/vòng/);
  a.match(bo([q('J','H','+',1),q('J','J','-',2)]).loi.join(''),/hai công thức/);
});
test('chặn chia 0, giờ âm, L > J, thiếu G và kết quả không hợp lệ',()=>{
  a.match(bo([q('J','J','/',0)]).loi.join(''),/chia cho 0/);
  a.match(tinh(bo([q('H','J','/','L')]),p,0).loi.join(''),/chia cho 0/);
  a.match(tinh(bo([q('H','H','-',9)])).loi.join(''),/âm/);
  a.match(tinh(bo(),p,41).loi.join(''),/lớn hơn/);
  a.ok(tinh(bo([q('H','G','/',2)]),p,0,null).loi.length);
  a.ok(tinh(bo([q('J','J','*',1e308)])).loi.length);
});
test('chặn cột ngoài vùng kết quả, phép lạ, số không hợp lệ',()=>{
  for(const c of ['A','B','F','S','Z','GG',''])a.ok(bo([q(c,'J','+',1)]).loi.length);
  for(const c of 'OPQR') a.ok(bo([q(c,'J','+',1)],[],'cu').loi.length);
  for(const c of 'GM')a.ok(bo([],[{ky:'TN',ten,gio:{[c]:8}}],'cu').loi.length);
  a.ok(bo([q('J','J','^',2)]).loi.length);
  for(const s of ['',' ','Infinity','1+3','1.2,4','1e5',false,[]]) a.ok(Number.isNaN(C.so(s)));
  a.throws(()=>C.doc([{moRong:{v:2}}]));
});
test('đóng và mở lại cả hai loại quy tắc, v2.1 vẫn đọc được ký hiệu',()=>{
  const tinh=[q('J','J','*',1.25,ten)], rieng=[{ky:'TN',ten,gio:{J:6},boLe:true}];
  const ban=JSON.parse(JSON.stringify(C.dongGoi(CC.MAU_MOI,tinh,rieng)));
  a.deepEqual(C.doc(ban),{tinh,rieng});a.deepEqual(CC.lapBang(ban).bang,CC.QUY_TAC_MOI);
});
