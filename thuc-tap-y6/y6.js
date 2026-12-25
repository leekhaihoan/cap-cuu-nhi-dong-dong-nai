/* Thực tập Y6. Quyền thực tế và phạm vi dữ liệu do RPC kiểm tra ở từng lần gọi. */
(function () {
  'use strict';
  const app = $('y6'), view = $('page'), menu = $('tabs');
  const tabs = {home:'Tổng quan', schedule:'Lịch học và trực', attendance:'Điểm danh', log:'Nhật ký khám', targets:'Sổ chỉ tiêu', members:'Thành viên'};
  const who = {admin:'Điều phối', bs:'Bác sĩ hướng dẫn', sv:'Sinh viên'};
  const today = () => new Date(Date.now()+7*3600000).toISOString().slice(0,10);
  const date = v => String(v).slice(0,10).split('-').reverse().join('/');
  const add = (v,n) => new Date(Date.parse(v+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
  let profile, ctx, term, request = 0, busy = false, loadedAt=0;
  let tab = new URLSearchParams(location.search).get('muc') === 'members' ? 'members' : 'home';
  function notify(msg, error=false) {
    $('error').hidden=!error;
    if (error) {
      $('error').textContent=msg;
      $('error').scrollIntoView({block:'nearest'});
    } else if(msg) bao(esc(msg));
  }
  function logout() { cleanup(); view.replaceChildren(); thoatCongCu(); }
  function cleanup() {
    if(window.Y6QR) Y6QR.cleanup();
    if(window.Y6Nhom) Y6Nhom.cleanup();
  }
  function lock(v) {
    busy=v;
    app.setAttribute('aria-busy',String(v));
    app.inert=v;
  }
  async function run(fn) {
    if (busy) return;
    lock(true); notify('');
    try {await fn();} catch(e) {notify(e.message,true);}
    finally {lock(false);}
  }
  async function rpc(action,data={}) {
    try {return await MC.api('POST','/rest/v1/rpc/y6',{p_action:action,p_data:data});}
    catch(e) {
      if(e.dangNhap) logout();
      if(e.status===403) {cleanup();view.replaceChildren();menu.replaceChildren();}
      if(e.code==='PGRST202'||e.status===404) throw new Error('Máy chủ chưa sẵn sàng cho Thực tập Y6. Vui lòng bấm Cập nhật sau.');
      throw e;
    }
  }
  function create() {
    if(profile.vaiTro!=='admin') return;
    cleanup(); menu.replaceChildren(); notify('');
    const d=today();
    view.innerHTML='<section class="panel welcome stack"><div class="hero">Đào tạo lâm sàng · Khoa Cấp cứu</div>'+
      '<h2>'+(term?'Thêm đợt thực tập':'Tạo đợt thực tập đầu tiên')+'</h2>'+
      '<p class="muted">Mỗi đợt có danh sách, lịch và chỉ tiêu riêng. Đặt ngày kết thúc sau ca cuối cùng. Sinh viên và bác sĩ chỉ truy cập đến hết ngày này theo giờ Việt Nam.</p>'+
      '<form class="stack" id="newDot"><label>Tên đợt<input name="ten" maxlength="100" placeholder="Ví dụ HIU · Y6 · Đợt 1" required></label>'+
      '<div class="grid2"><label>Ngày bắt đầu<input type="date" name="tu" required value="'+d+'"></label>'+
      '<label>Ngày kết thúc<input type="date" name="den" required value="'+add(d,27)+'"></label></div>'+
      '<div class="note" id="duration"></div><div class="row"><button class="primary">Tạo đợt</button>'+
      (term?'<button type="button" id="cancelCreate">Quay lại</button>':'')+'</div></form>'+
      '<p class="muted">Bước tiếp theo · Thêm bác sĩ, tạo tài khoản sinh viên và xếp lịch theo nhóm.</p></section>';
    const form=$('newDot');
    const update=()=>{const x=form.elements, n=(Date.parse(x.den.value)-Date.parse(x.tu.value))/86400000+1;
      $('duration').textContent=n>0?n+' ngày · '+date(x.tu.value)+' – '+date(x.den.value):'Kiểm tra lại khoảng ngày.';};
    form.elements.tu.onchange=()=>{if(form.elements.tu.value) form.elements.den.value=add(form.elements.tu.value,27);update();};
    form.elements.den.onchange=update;update();
    if(term) $('cancelCreate').onclick=()=>go(tab);
    form.onsubmit=ev=>{
      ev.preventDefault();
      const f=Object.fromEntries(new FormData(form)); f.ten=f.ten.trim();
      if(!f.ten||f.tu>f.den) return notify('Hãy nhập tên và khoảng ngày hợp lệ.',true);
      run(async()=>{const r=await rpc('create',f);term=r.id;tab='members';await load('Đã tạo đợt thực tập.');});
    };
  }
  async function load(msg,options={}) {
    cleanup();
    const seq=++request;
    const previous=ctx;
    ctx=null; menu.replaceChildren(); view.innerHTML='<p role="status" class="muted">Đang tải đợt thực tập…</p>';
    try {
      const ds=await rpc('list');
      if(seq!==request)return;
      if(!Array.isArray(ds)) throw new Error('Chưa đọc được danh sách đợt.');
      ds.sort((a,b)=> Number(a.dong)-Number(b.dong) || Number(b.tu<=today()&&b.den>=today())-Number(a.tu<=today()&&a.den>=today()) || b.tu.localeCompare(a.tu));
      const dot=ds.find(x=>x.id===term)||ds[0];
      if(!dot&&profile.vaiTro!=='admin') return location.replace('../?tuChoi=1');
      term=dot?.id;
      $('dots').replaceChildren(...ds.map(x=>new Option(x.ten+(x.dong?' · Đã khóa':''),x.id,false,x.id===term)));
      $('term').hidden=!dot;
      $('identity').textContent=profile.ten+' · '+who[dot?.role||'admin'];
      if(!dot)return create();
      $('range').textContent=date(dot.tu)+' – '+date(dot.den);
      $('create').hidden=dot.role!=='admin';
      const data=await rpc('get',{dot:term});
      if(seq!==request)return;
      const members=data.members||[], names=new Map(members.map(m=>[m.uid,m.ten]));
      const renderContext={
        ...data, members, dot,role:dot.role,uid:profile.uid,today:today(),esc,date,add,notify,go,run,
        name:id=>names.get(id)||'Chưa xác định',
        api:(action,args)=>rpc(action,{...args,dot:dot.id}),
        refresh:async message=>{if(seq===request) await load(message,{keep:true});}
      };
      ctx=renderContext; loadedAt=Date.now();
      const keep=options.keep && previous?.dot.id===term && tab!=='attendance';
      go(tab,keep?previous.shiftId:null,keep?previous.student:null);
      if(msg) notify(msg);
    } catch(e) {
      if(seq!==request)return;
      $('term').hidden=true;
      view.innerHTML='<section class="panel stack"><h2>Chưa mở được đợt thực tập</h2><div>'+esc(e.message)+'</div><div><button id="retry" class="primary">Thử lại</button></div></section>';
      $('retry').onclick=()=>load();
    }
  }
  function go(dest,shiftId=null,student=null) {
    if(!ctx)return;
    cleanup();notify('');
    tab=Object.hasOwn(tabs,dest)&&(dest!=='members'||ctx.role==='admin')?dest:'home';
    ctx.shiftId=shiftId;ctx.student=student;
    menu.innerHTML=Object.keys(tabs).filter(k=>k!=='members'||ctx.role==='admin').map(k=>'<button data-tab="'+k+'"'+(k===tab?' aria-current="page"':'')+'>'+tabs[k]+'</button>').join('');
    // Mỗi mục có vùng DOM riêng, không giữ sự kiện của màn hình trước.
    const el=document.createElement('div');el.className='stack';ctx.el=el;
    view.replaceChildren(el);
    try {
      if(tab==='home')home(ctx);
      if(tab==='schedule')Y6Lich.render(ctx);
      if(tab==='attendance')Y6QR.render(ctx);
      if(tab==='log'||tab==='targets')Y6So.render(ctx,tab);
      if(tab==='members')Y6Nhom.render(ctx);
    }catch(e){notify('Không mở được mục này. Hãy tải lại trang. '+e.message,true);}
    if(menu.getBoundingClientRect().top<0)menu.scrollIntoView({block:'start'});
  }
  function home(c) {
    const me=c.role==='sv',admin=c.role==='admin';
    const all=c.shifts.filter(x=>!x.huy).sort((a,b)=>(a.ngay+a.tu).localeCompare(b.ngay+b.tu));
    const now=all.filter(x=>x.ngay===c.today);
    const active=c.members.filter(x=>x.active),sv=active.filter(x=>x.role==='sv');
    const nav=(id,label,shift='',student='',cls='')=>'<button class="small '+cls+'" data-page="'+id+'" data-shift="'+esc(shift)+'" data-user="'+esc(student)+'">'+label+'</button>';
    const row=(title,sub,btn)=>'<div class="list-row"><div class="grow"><b>'+esc(title)+'</b><div class="muted">'+esc(sub)+'</div></div>'+btn+'</div>';
    const panel=(t,body)=>'<section class="panel"><h3>'+t+'</h3>'+body+'</section>';
    const metric=(t,v,n,desc)=>'<div class="panel metric"><div><span class="muted">'+t+'</span><div><b>'+v+' / '+n+'</b> <small>'+esc(desc)+'</small></div></div><progress value="'+Math.min(v,n)+'" max="'+Math.max(1,n)+'"></progress></div>';
    const tasks=[];
    const goal=c.targets?.kham||3;
    let total=0,confirmed=0,tries=0,need=0,full=0;
    now.forEach(x=>{
      const attend=c.attendance.filter(a=>a.shift===x.id);
      const n=attend.filter(a=>['late','present'].includes(a.status)).length;
      total+=x.sv.length;confirmed+=n;
      const open=x.sv.length-attend.filter(a=>a.status!=='scanned').length;
      if(open>0&&!c.dot.dong)tasks.push(row((x.loai==='sang'?'Khám sáng':'Trực học')+' · '+x.tu,me?(attend.length?'Đã quét, chờ xác nhận':'Chưa điểm danh'):c.name(x.bs)+' · '+open+' lượt cần đối chiếu',nav('attendance','Điểm danh',x.id,'','primary')));
      if(x.loai!=='sang')return;
      x.sv.forEach(id=>{
        if(attend.some(a=>a.sv===id&&['absent','excused'].includes(a.status)))return;
        const records=c.logs.filter(l=>l.shift===x.id&&l.sv===id&&l.key==='kham');
        const approved=records.filter(l=>l.status==='approved'&&l.mode==='real').length;
        need++;tries+=Math.min(goal,approved);
        if(approved>=goal)full++;
        if(me&&records.length<goal)tasks.push(row('Khám có giám sát',records.length+' / '+goal+' lượt đã ghi',nav('log','Ghi lượt khám',x.id,id,'primary')));
      });
    });
    const status=me?'revise':'pending', pending=new Map();
    for(const r of c.logs.filter(r=>r.status===status)){
      const k=r.shift+r.sv;
      if(!pending.has(k))pending.set(k,{...r,count:0});
      pending.get(k).count++;
    }
    pending.forEach(r=>{
      const x=all.find(j=>j.id===r.shift);
      if(x)tasks.push(row((me?'Cần bổ sung':c.name(r.sv))+' · '+date(x.ngay),r.count+(me?' mục cần sửa':' mục chờ duyệt'),nav('log','Mở nhật ký',r.shift,r.sv)));
    });
    if(admin&&!c.dot.dong&&(!sv.length||!active.some(m=>m.role==='bs')))tasks.unshift(row('Chuẩn bị danh sách',sv.length+' sinh viên · '+active.filter(m=>m.role==='bs').length+' bác sĩ',nav('members','Thêm thành viên','','','primary')));
    else if(admin&&!c.dot.dong&&!all.length)tasks.unshift(row('Chưa xếp lịch','Tạo từng ca hoặc xếp nhanh theo nhóm.',nav('schedule','Xếp lịch','','','primary')));
    const next=now.length?now:all.filter(x=>x.ngay>c.today).slice(0,4);
    const calendar=next.map(x=>row((x.loai==='sang'?'Khám sáng':'Trực học')+' · '+x.tu+' – '+x.den,
      (now.length?'':date(x.ngay)+' · ')+c.name(x.bs)+(me?'':' · '+x.sv.length+' SV'),nav('schedule','Xem lịch',x.id))).join('');
    let members='';
    if(!me)members=panel('Theo dõi sinh viên',sv.map(m=>{
      const s=Y6So.stats(c,m.uid);
      return row(m.ten+' · '+m.nhom+' · Tổ '+m.to,(s.actual.kham||0)+' lượt khám được duyệt · '+(s.actual.cex||0)+' lần quan sát trực tiếp',nav('targets','Sổ chỉ tiêu','',m.uid));
    }).join('')||'<div class="muted tall">Chưa có sinh viên trong phạm vi phụ trách.</div>');
    c.el.innerHTML='<div class="between"><div><div class="hero">'+date(c.today)+' · Giờ Việt Nam</div><h2>'+esc(c.dot.ten)+'</h2></div>'+
      (c.dot.dong?'<span class="pill warn">Đã khóa sổ</span>':me?'<span class="pill">Nhóm '+esc(sv[0]?.nhom)+' · Tổ '+esc(sv[0]?.to)+'</span>':nav('schedule','Lịch học và trực'))+'</div>'+
      (now.length?'<div class="grid3 metrics">'+metric('Có mặt hôm nay',confirmed,total,'lượt')+metric('Khám đã duyệt',tries,need*goal,'lượt mục tiêu')+metric('Đủ lượt sáng',full,need,'sinh viên')+'</div>':'')+
      '<div class="columns"><div class="stack">'+panel('Cần theo dõi',tasks.join('')||'<div class="muted tall">Không có việc chờ xử lý.</div>')+members+'</div><div class="stack">'+
      panel(now.length?'Lịch hôm nay':'Lịch sắp tới',calendar||'<div class="muted tall">Chưa có ca sắp tới.</div>')+
      '<div class="note">Khám dưới giám sát và sau khi được đồng ý. Nếu không đủ ca, ghi số lượt thực tế và lý do. Không ghi thông tin định danh bệnh nhi.</div></div></div>';
    c.el.onclick=e=>{const b=e.target.closest('[data-page]');if(b)go(b.dataset.page,b.dataset.shift||null,b.dataset.user||null);};
  }
  menu.onclick=e=>{if(e.target.dataset.tab)go(e.target.dataset.tab);};
  $('dots').onchange=e=>{term=e.target.value;tab='home';load();};
  $('logout').onclick=logout;
  $('create').onclick=create;
  $('reload').onclick=()=>load('Đã cập nhật.');
  window.addEventListener('pagehide',cleanup);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&ctx&&!busy&&(today()!==ctx.today||Date.now()-loadedAt>15*60000))load();
  });
  vaoCongCu('thuc-tap-y6',p=>{profile=p;$('dangTai').hidden=true;app.hidden=false;load();});
})();
