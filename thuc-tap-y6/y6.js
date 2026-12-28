/* Thực tập Y6. Quyền thực tế và phạm vi dữ liệu do RPC kiểm tra ở từng lần gọi. */
(function () {
  'use strict';
  const app = $('y6'), view = $('page'), menu = $('tabs');
  const tabs = {home:'Ngày hôm nay', schedule:'Lịch học và trực', attendance:'Điểm danh', log:'Nhật ký khám', targets:'Sổ chỉ tiêu', members:'Thành viên'};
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
  function create(){
    if(profile.vaiTro!=='admin')return;
    cleanup();notify('');
    run(async()=>{
      await Y6Dot.create({rpc,run,today,add,date,notify,view,
        cancel:term?()=>go(tab):null,
        created:async r=>{
          term=r.id;tab='members';
          await load('Đã tạo đợt thực tập.'+(r.skipped?' Có '+r.skipped+' bác sĩ không còn phù hợp. Hãy kiểm tra lại phân công.':''));
        }});
      menu.replaceChildren();
    });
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
      $('create').hidden=$('settings').hidden=$('accounts').hidden=dot.role!=='admin';
      const data=await rpc('get',{dot:term});
      if(seq!==request)return;
      const members=data.members||[], names=new Map(members.map(m=>[m.uid,m.ten]));
      const renderContext={
        ...data, members, dot,role:dot.role,uid:profile.uid,today:today(),esc,date,add,notify,go,run,
        name:id=>id?names.get(id)||'Chưa xác định':'Bác sĩ phụ trách đợt',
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
    tab=(Object.hasOwn(tabs,dest)||dest==='settings')&&(!['members','settings'].includes(dest)||ctx.role==='admin')?dest:'home';
    $('settings').setAttribute('aria-pressed',String(tab==='settings'));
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
      if(tab==='settings')Y6Dot.setup(ctx);
    }catch(e){notify('Không mở được mục này. Hãy tải lại trang. '+e.message,true);}
    if(menu.getBoundingClientRect().top<0)menu.scrollIntoView({block:'start'});
  }
  function home(c) {
    const me=c.role==='sv',admin=c.role==='admin',open=!c.dot.dong;
    const all=c.shifts.filter(x=>!x.huy).sort((a,b)=>(a.ngay+a.tu).localeCompare(b.ngay+b.tu));
    const today=all.filter(x=>x.ngay===c.today);
    const active=c.members.filter(x=>x.active),sv=active.filter(x=>x.role==='sv');
    const nav=(id,label,shift='',student='',cls='')=>'<button class="small '+cls+'" data-page="'+id+'" data-shift="'+esc(shift)+'" data-user="'+esc(student)+'">'+label+'</button>';
    const row=(title,sub,btn,lead='')=>'<div class="list-row dash-row">'+lead+'<div class="grow"><b>'+esc(title)+'</b><div class="muted">'+esc(sub)+'</div></div>'+btn+'</div>';
    const panel=(t,body,extra='')=>'<section class="panel"><div class="between"><h3>'+t+'</h3>'+extra+'</div>'+body+'</section>';
    const kind=x=>x.loai==='sang'?'Khám sáng':'Trực học';
    const goal=c.targets?.kham||3;
    const tasks=[],pending=new Map();
    let confirmed=0,total=0,approved=0,needed=0;
    const att=x=>c.attendance.filter(r=>r.shift===x.id&&x.sv.includes(r.sv));
    const todo=x=>x.sv.length-att(x).filter(r=>r.status!=='scanned').length;
    for(const x of today){
      const a=att(x);
      confirmed+=a.filter(r=>['late','present'].includes(r.status)).length;total+=x.sv.length;
      if(!me&&open&&!x.chung&&todo(x)>0)tasks.push(row(kind(x)+' · '+x.tu,todo(x)+' lượt chưa chốt',nav('attendance','Đối chiếu',x.id)));
      if(x.loai!=='sang')continue;
      for(const id of x.sv){
        if(a.some(r=>r.sv===id&&['absent','excused'].includes(r.status)))continue;
        const records=c.logs.filter(l=>l.shift===x.id&&l.sv===id&&l.key==='kham'&&l.mode==='real');
        needed+=goal;approved+=Math.min(goal,records.filter(r=>r.status==='approved').length);
        if(me&&records.length<goal)tasks.push(row('Khám dưới giám sát',records.length+' / '+goal+' lượt đã ghi',nav('log','Ghi lượt khám',x.id,id,'primary')));
      }
    }
    if(open)for(const r of c.logs.filter(r=>r.status===(me?'revise':'pending'))){
      const k=r.shift+r.sv;
      if(!pending.has(k))pending.set(k,{...r,count:0});
      pending.get(k).count++;
    }
    for(const r of pending.values()){
      const x=all.find(j=>j.id===r.shift);if(!x)continue;
      const initials=c.name(r.sv).trim().split(/\s+/).slice(-2).map(n=>n.charAt(0)).join('');
      tasks.push(row(me?'Cần bổ sung':c.name(r.sv),date(x.ngay)+' · '+r.count+(me?' mục cần sửa':' mục chờ duyệt'),nav('log',me?'Bổ sung':'Xem ›',r.shift,r.sv),me?'':'<span class="avatar" aria-hidden="true">'+esc(initials)+'</span>'));
    }
    const inTerm=open&&c.today>=c.dot.tu&&c.today<=c.dot.den,prep=open&&admin&&!sv.length;
    const now=Y6Lich.plan(c,c.today),daily=today.find(x=>x.chung);
    const scans=daily?att(daily).filter(r=>r.scanned_at).length:0;
    const mine=me&&daily?att(daily)[0]:null;
    const clock=t=>new Date(t).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    const lines=prep?['Thêm sinh viên cho đợt.']:!open?['Xem lại lịch và sổ chỉ tiêu của đợt.']:
      [now.time,now.dem.length?'Trực đêm · '+esc(now.dem.join(', ')):'',
        !inTerm?'':admin?(daily?'Đã quét '+scans+' / '+daily.sv.length+' sinh viên':'Chưa mở mã điểm danh'):''];
    const banner=(admin&&daily?'<div class="scan-ring" style="--pct:'+Math.round(scans/daily.sv.length*100)+'%"><b>'+scans+'/'+daily.sv.length+'</b></div>':'')+
      '<div class="grow"><h2>'+(!open?'Đợt đã khóa sổ':prep?'Chuẩn bị đợt thực tập':esc(now.text)||'Hôm nay không có lịch học')+'</h2><div>'+lines.filter(Boolean).join('<br>')+'</div></div><div class="row">'+
      (prep?nav('members','Thêm sinh viên'):
        (inTerm&&admin?nav('qr','Mở mã QR','','','qr-main')+nav('attendance','Giờ quét'):nav('schedule','Xem lịch')))+'</div>';
    // Thẻ của sinh viên chỉ nêu việc của chính em đó. Lịch học ghi chung cả đợt nên ai cũng thấy.
    const myCard=()=>{
      const st=mine?.status,done=['present','late'].includes(st),due=now.text||daily;
      const label=done?'Đã điểm danh'+(mine.scanned_at?' lúc '+clock(mine.scanned_at):''):st==='absent'?'Vắng':st==='excused'?'Vắng có phép':'Chưa điểm danh';
      const events=[{benh_an:'Hôm nay có lịch trình bệnh án',chuyen_de:'Hôm nay có lịch trình chuyên đề',thi:'Hôm nay có lịch thi'}[now.hoc],
        now.dem.some(t=>Y6Lich.sameName(t,c.name(c.uid)))?'Đêm nay bạn có lịch trực đêm':''].filter(Boolean);
      return '<div class="grow"><h2>'+esc(c.name(c.uid))+'</h2>'+(events.length?'<ul class="my-events">'+events.map(t=>'<li>'+t+'</li>').join('')+'</ul>':'')+'</div>'+
        '<div class="my-status">'+(inTerm&&due?'<b class="'+(done?'ok':st==='excused'?'':'no')+'" role="status">'+label+'</b>'+nav('attendance',mine?'Xem điểm danh':'Quét mã QR'):nav('schedule','Xem lịch'))+'</div>';
    };
    const metric=today.length?'<div class="row daily-stats">'+(me?'':'<span>Có mặt <b>'+confirmed+' / '+total+'</b></span>')+
      (needed?'<span>Lượt khám đạt chỉ tiêu <b>'+approved+' / '+needed+'</b></span>':'')+'</div>':'';
    const people=me?'':'<details class="panel"><summary>Theo dõi '+sv.length+' sinh viên</summary>'+sv.map(m=>{
      const s=Y6So.stats(c,m.uid);
      return row(m.ten+' · Nhóm '+m.nhom+' · Tổ '+m.to,(s.actual.kham||0)+' lượt khám được duyệt · '+(s.actual.cex||0)+' lần quan sát trực tiếp',nav('targets','Sổ chỉ tiêu','',m.uid));
    }).join('')+'</details>';
    const days=[...new Set((c.calendar||[]).map(x=>x.ngay))].filter(d=>d>c.today).sort().slice(0,4);
    const right=days.map(d=>{
      const p=Y6Lich.plan(c,d);
      return row(p.text||'Trực đêm',date(d)+(p.dem.length?' · Trực đêm '+p.dem.join(', '):''),'');
    }).join('')||'<p class="muted tall">Chưa ghi lịch sắp tới.</p>';
    const extra=tasks.length>4?'<details class="more"><summary>Xem thêm '+(tasks.length-4)+' mục</summary>'+tasks.slice(4).join('')+'</details>':'';
    c.el.innerHTML='<div class="between"><div><h2>Ngày hôm nay</h2><div class="muted">'+date(c.today)+' · Giờ Việt Nam</div></div>'+
      '<span class="pill good">'+(me?'Nhóm '+esc(sv[0]?.nhom)+' · Tổ '+esc(sv[0]?.to):sv.length+' sinh viên')+'</span></div>'+
      '<div class="shift-hero row">'+(me&&open?myCard():banner)+'</div>'+metric+
      '<div class="grid2 dash-panels">'+panel(me?'Việc cần làm':'Nhật ký và điểm danh',tasks.slice(0,4).join('')+extra||'<p class="muted tall">Không có việc chờ xử lý.</p>',tasks.length?'<span class="pill warn">'+tasks.length+' cần xem</span>':'')+
      panel('Sắp tới',right,nav('schedule','Cả tuần'))+'</div>'+people+
      '<p class="muted">Chỉ khám khi được đồng ý và có giám sát. Không ghi thông tin định danh bệnh nhi.</p>';
    c.el.onclick=e=>{
      const b=e.target.closest('[data-page]');if(!b)return;
      if(b.dataset.page==='qr'){
        go('attendance');
        $('qr-open')?.click();
      }else go(b.dataset.page,b.dataset.shift||null,b.dataset.user||null);
    };
  }
  menu.onclick=e=>{
    if(!e.target.dataset.tab)return;
    go(e.target.dataset.tab);
    if(window.matchMedia('(max-width:810px)').matches)menu.scrollIntoView({block:'start'});
  };
  $('dots').onchange=e=>{term=e.target.value;tab='home';load();};
  $('logout').onclick=logout;
  $('create').onclick=create;
  $('settings').onclick=()=>go('settings');
  $('reload').onclick=()=>load('Đã cập nhật.');
  window.addEventListener('pagehide',cleanup);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&ctx&&!busy&&(today()!==ctx.today||Date.now()-loadedAt>15*60000))load();
  });
  vaoCongCu('thuc-tap-y6',p=>{profile=p;$('dangTai').hidden=true;app.hidden=false;load();});
})();
