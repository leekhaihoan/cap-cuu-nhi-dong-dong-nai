/* Phân công thực hành độc lập với lịch làm việc nhân viên. */
(function(){
  'use strict';
  const dow=d=>(new Date(d+'T00:00:00Z').getUTCDay()+6)%7;
  const dayName=d=>['T2','T3','T4','T5','T6','T7','CN'][dow(d)];
  const between=(d,start,end)=>d>=start&&d<=end;
  const overlap=(x,y)=>x.tu<y.den&&y.tu<x.den;
  const label=x=>x.loai==='sang'?'Khám sáng':'Trực học';
  const gid=m=>m.nhom+' · Tổ '+m.to;
  const empty=t=>'<div class="muted tall">'+esc(t)+'</div>';
  function validate(c,rows){
    if(!rows.length)throw new Error('Chưa chọn ca nào để lưu.');
    if(rows.length>300)throw new Error('Chỉ lưu tối đa 300 ca mỗi lần. Hãy chọn ít ngày hơn.');
    const pool=c.shifts.filter(x=>!x.huy);
    for(const x of rows){
      const prefix=c.date(x.ngay)+' · '+label(x)+'. ';
      if(!between(x.ngay,c.dot.tu,c.dot.den)||!x.tu||!x.den||x.tu>=x.den)throw new Error(prefix+'Kiểm tra ngày và giờ bắt đầu, kết thúc.');
      if(!x.bs||!x.sv.length)throw new Error(prefix+'Cần có bác sĩ và sinh viên tham gia.');
      for(const y of pool){
        if(y.ngay!==x.ngay||(x.id&&x.id===y.id))continue;
        if(y.bs===x.bs&&overlap(x,y))throw new Error(prefix+c.name(x.bs)+' đã có ca cùng giờ.');
        const both=x.sv.find(id=>y.sv.includes(id));
        if(both&&(x.loai===y.loai||overlap(x,y)))throw new Error(prefix+c.name(both)+' đã có ca cùng loại hoặc trùng giờ.');
      }
      pool.push(x);
    }
  }
  function render(c){
    const el=c.el,admin=c.role==='admin'&&!c.dot.dong;
    const sv=c.members.filter(m=>m.active&&m.role==='sv'),bs=c.members.filter(m=>m.active&&m.role==='bs');
    const start=c.dot.tu,end=c.dot.den;
    const focus=c.shifts.find(x=>x.id===c.shiftId)?.ngay||(between(c.today,start,end)?c.today:start);
    const firstMonday=c.add(start,-dow(start));
    const weeks=[];
    for(let d=firstMonday;d<=end;d=c.add(d,7))weeks.push(d);
    const mon=d=>c.add(d,-dow(d));
    const weekRange=d=>c.date(d<start?start:d)+' – '+c.date(c.add(d,6)>end?end:c.add(d,6));
    const list=x=>x.sv.map(id=>c.name(id)).join(', ');
    const teachers=(name,chosen,title)=>'<label>'+esc(title)+'<select name="'+name+'" required><option value="">Chọn bác sĩ</option>'+bs.map(m=>'<option value="'+esc(m.uid)+'"'+(m.uid===chosen?' selected':'')+'>'+esc(m.ten)+' · '+esc(m.ma)+'</option>').join('')+'</select></label>';
    const time=(tu,den)=>'<div class="grid2"><label>Bắt đầu<input type="time" name="tu" value="'+tu+'" required></label><label>Kết thúc<input type="time" name="den" value="'+den+'" required></label></div>';
    const cancel='<button type="button" data-back>Hủy</button>';
    const can=bs.length&&sv.length;
    el.innerHTML='<div class="between"><h2>'+(c.role==='sv'?'Lịch của tôi':'Lịch học và trực')+'</h2><div class="row">'+
      (admin&&can?'<button data-new="auto" class="primary">Xếp nhanh</button><button data-new="one">+ Thêm ca</button>':'')+
      '<button id="printY6">In lịch</button></div></div>'+
      (admin&&!can?'<div class="note">Cần ít nhất một bác sĩ và một sinh viên đang hoạt động. <button id="addPeople">Thêm thành viên</button></div>':'')+
      '<div class="panel stack no-print" id="shiftForm" hidden></div>'+
      '<div class="grid2 no-print"><label>Tuần học<select id="week">'+weeks.map((d,i)=>'<option value="'+d+'"'+(mon(focus)===d?' selected':'')+'>Tuần '+(i+1)+' · '+weekRange(d)+'</option>').join('')+
      '<option value="">Toàn đợt</option></select></label><label>Loại ca<select id="kind"><option value="">Tất cả</option><option value="sang">Khám sáng</option><option value="truc">Trực học</option></select></label></div>'+
      '<div class="stack" id="calendar"></div>';
    const area=$('shiftForm');
    const back=()=>{area.replaceChildren();area.hidden=true;};
    const show=html=>{area.innerHTML=html;area.hidden=false;area.scrollIntoView({block:'nearest'});};
    const used=x=>c.logs.some(r=>r.shift===x.id)||c.attendance.some(r=>r.shift===x.id);
    const dateLabel=d=>dayName(d)+' · '+c.date(d);
    let selectedDay=focus;
    function groupLabel(x){
      const morning=x.loai==='sang';
      const who=c.members.filter(m=>x.sv.includes(m.uid));
      const ids=[...new Set(who.map(m=>morning?m.nhom:m.to))].sort();
      return (morning?'Nhóm ':'Tổ ')+ids.join(', ');
    }
    function grid(w,byDay,kind){
      const days=Array.from({length:7},(_,i)=>c.add(w,i));
      if(!days.includes(selectedDay)||!byDay.has(selectedDay))selectedDay=days.find(d=>byDay.has(d))||days.find(d=>between(d,start,end));
      const cell=(d,k)=>{
        if(!between(d,start,end))return '<span class="off" aria-label="Ngoài đợt"></span>';
        const xs=(byDay.get(d)||[]).filter(x=>!x.huy&&x.loai===k);
        const label=xs.length?xs.map(x=>x.tu+' · '+groupLabel(x)).join(', '):'Chưa có ca';
        return '<button class="slot '+k+'" data-day="'+d+'" data-kind="'+k+'" aria-label="'+esc(dateLabel(d)+' · '+(k==='sang'?'Khám sáng':'Trực học')+' · '+label)+'" aria-pressed="'+(selectedDay===d&&(!chosenKind||chosenKind===k))+'">'+
          (xs.length?'<b>'+esc(groupLabel(xs[0]))+'</b><small>'+xs[0].tu+(xs.length>1?' · +'+(xs.length-1):'')+'</small>':'–')+'</button>';
      };
      return '<section class="panel no-print week-panel"><div class="week-grid"><span></span>'+
        days.map(d=>'<div class="week-heading'+(d===c.today?' today':'')+'">'+dayName(d)+'<b>'+d.slice(8)+'/'+d.slice(5,7)+'</b></div>').join('')+
        ['sang','truc'].filter(k=>!kind||k===kind).map(k=>'<b class="week-kind">'+(k==='sang'?'Khám sáng':'Trực học')+'</b>'+days.map(d=>cell(d,k)).join('')).join('')+
        '</div></section>';
    }
    let chosenKind='',entryForDay;
    function calendar(){
      chosenKind='';
      const w=$('week').value, kind=$('kind').value;
      const selected=c.shifts.filter(x=>(!w||mon(x.ngay)===w)&&(!kind||kind===x.loai)&&(!x.huy||c.role==='admin'));
      const items=selected.filter(x=>!x.huy);
      const byDay=new Map();
      selected.forEach(x=>{if(!byDay.has(x.ngay))byDay.set(x.ngay,[]);byDay.get(x.ngay).push(x);});
      const board=w?grid(w,byDay,kind):'';
      const entry=x=>'<div class="list-row"><div class="grow"><div class="time">'+x.tu+' – '+x.den+' · '+label(x)+(x.huy?' · Đã hủy':'')+'</div><b>'+esc(c.name(x.bs))+'</b>'+
        (c.role==='sv'?'':'<div class="muted">'+esc(list(x))+'</div>')+'</div><div class="row">'+
        (x.huy?'':(admin&&!used(x)?'<button class="small" data-edit="'+x.id+'">Sửa ca</button>':'')+
        '<button class="small" data-dd="'+x.id+'">Điểm danh</button>'+(x.ngay<=c.today?'<button class="small" data-so="'+x.id+'">Nhật ký</button>':''))+'</div></div>';
      entryForDay=entry;
      $('calendar').innerHTML='<div class="between"><b>'+items.filter(x=>x.loai==='sang').length+' ca sáng · '+items.filter(x=>x.loai==='truc').length+' ca trực học</b><span class="muted">'+(w?weekRange(w):'Toàn đợt')+'</span></div>'+
        board+(byDay.size?[...byDay].map(([d,xs])=>'<section class="panel'+(w&&d!==selectedDay?' print-only':'')+'"><div class="between"><h3>'+dateLabel(d)+'</h3>'+(d===c.today?'<span class="pill good">Hôm nay</span>':'')+'</div>'+xs.map(entry).join('')+'</section>').join(''):
        '<div class="panel">Chưa có lịch cho khoảng đã chọn.</div>');
    }
    $('week').onchange=$('kind').onchange=calendar;calendar();
    $('printY6').onclick=()=>window.print();
    if($('addPeople'))$('addPeople').onclick=()=>c.go('members');
    async function save(rows){
      validate(c,rows);
      await c.api('shifts',{shifts:rows});
      c.shiftId=rows[0].id||null;
      const first=rows[0].ngay;
      await c.refresh('Đã lưu '+rows.length+' ca học.');
      if($('week')){$('week').value=mon(first);$('week').onchange();$('calendar').querySelector('[data-day="'+first+'"][data-kind="'+rows[0].loai+'"]')?.click();}
    }
    function one(x,day=focus,kind='sang'){
      show('<h3>'+(x?'Sửa phân công':'Thêm ca học')+'</h3><form class="stack"><div class="grid2">'+
        '<label>Ngày học<input type="date" min="'+start+'" max="'+end+'" value="'+(x?.ngay||focus)+'" name="ngay" required></label>'+
        '<label>Loại ca<select name="loai"><option value="sang">Khám sáng</option><option value="truc"'+(x?.loai==='truc'?' selected':'')+'>Trực học</option></select></label></div>'+
        time(x?.tu||'07:00',x?.den||'10:30')+teachers('bs',x?.bs,'Bác sĩ hướng dẫn')+
        '<fieldset class="stack"><legend>Sinh viên tham gia</legend><div class="row"><select aria-label="Chọn nhanh" name="pick"><option value="">Chọn nhóm hoặc tổ</option>'+
        ['A','B','C',1,2,3,4,5].map(g=>'<option value="'+g+'">'+(typeof g==='number'?'Tổ ':'Nhóm ')+g+'</option>').join('')+'</select></div>'+
        '<div class="grid3 checklist">'+sv.map(m=>'<label><input type="checkbox" name="sv" value="'+m.uid+'"'+(x?.sv.includes(m.uid)?' checked':'')+'><span>'+esc(m.ten)+'<br><small>'+esc(m.ma)+' · '+gid(m)+'</small></span></label>').join('')+'</div></fieldset>'+
        '<div class="row"><button class="primary">Lưu ca</button>'+cancel+(x?'<button type="button" class="danger" data-cancel="'+x.id+'">Hủy ca học</button>':'')+'</div></form>');
      const f=area.querySelector('form'),k=f.elements;
      if(!x){k.ngay.value=day;k.loai.value=kind;if(bs.length===1)k.bs.value=bs[0].uid;}
      k.pick.insertAdjacentHTML('afterend','<button class="small" type="button" id="unpick">Bỏ chọn hết</button><small>Chọn lần lượt để ghép nhiều nhóm hoặc tổ trong cùng ca.</small>');
      k.pick.onchange=()=>{
        f.querySelectorAll('[name=sv]').forEach((z,i)=>{if(sv[i].nhom===k.pick.value||String(sv[i].to)===k.pick.value)z.checked=true;});
        k.pick.value='';
      };
      $('unpick').onclick=()=>f.querySelectorAll('[name=sv]').forEach(z=>z.checked=false);
      k.loai.onchange=()=>{const t=k.loai.value==='truc';k.tu.value=t?'16:30':'07:00';k.den.value=t?'19:30':'10:30';};
      if(!x)k.loai.onchange();
      f.onsubmit=e=>{
        e.preventDefault();const d=new FormData(f);
        c.run(()=>save([{id:x?.id,ngay:d.get('ngay'),loai:d.get('loai'),tu:d.get('tu'),den:d.get('den'),bs:d.get('bs'),sv:d.getAll('sv'),huy:false}]));
      };
    }
    function quick(){
      const groups=['A','B','C'].filter(g=>sv.some(m=>m.nhom===g));
      const teams=[1,2,3,4,5].filter(t=>sv.some(m=>m.to===t));
      const days=[];
      for(let d=start;d<=end;d=c.add(d,1))if(dow(d)<5)days.push(d);
      if(!days.length){show('<p>Đợt chỉ có cuối tuần. Hãy dùng Thêm ca để xếp từng buổi.</p>'+cancel);return;}
      show('<h3>Xếp lịch theo nhóm hoặc tổ</h3><form class="stack"><label>Kiểu xếp<select name="loai"><option value="truc">Trực học · Luân phiên tổ theo ngày</option><option value="sang">Khám sáng · Theo nhóm</option></select></label>'+
        time('16:30','19:30')+'<div class="stack" id="arrange"></div>'+
        '<fieldset class="stack"><legend>Chọn ngày từ thứ hai đến thứ sáu</legend><div class="muted">Bỏ chọn ngày nghỉ, ngày định hướng hoặc thi. Cuối tuần xếp riêng bằng Thêm ca.</div>'+
        '<div class="row"><button type="button" id="allDates" class="small">Chọn cả đợt</button><button type="button" id="noneDates" class="small">Bỏ chọn</button></div>'+
        '<div class="grid3 checklist">'+days.map(d=>'<label><input type="checkbox" name="ngay" value="'+d+'"'+(d>=c.today?' checked':'')+'>'+dateLabel(d)+'</label>').join('')+'</div></fieldset>'+
        '<div class="row"><button class="primary">Xem lịch dự kiến</button>'+cancel+'</div></form><div id="preview" class="stack"></div>');
      const f=area.querySelector('form'),k=f.elements,preview=$('preview');
      const choose=()=>{
        const t=k.loai.value==='truc';k.tu.value=t?'16:30':'07:00';k.den.value=t?'19:30':'10:30';
        const assigned=(v,fallback)=>{
          const matches=bs.filter(b=>t?b.tos?.includes(v):(b.nhoms||[b.nhom]).includes(v));
          return matches.length>1?null:matches[0]?.uid||fallback;
        };
        $('arrange').innerHTML=t?'<div class="grid2">'+teams.map(i=>teachers('team'+i,assigned(i,bs[(i-1)%bs.length].uid),'Tổ '+i+' · '+sv.filter(m=>m.to===i).length+' sinh viên')).join('')+'</div><div class="muted">Xoay tổ theo ngày được chọn. Ưu tiên tổ có ít lượt trực trong đợt, tránh lặp cùng tổ hai ngày liền.</div>':
          '<div class="grid3">'+groups.map(g=>teachers('group'+g,assigned(g,bs.length===1?bs[0].uid:null),'Nhóm '+g)).join('')+'</div><div class="note">Các nhóm chọn cùng bác sĩ sẽ học chung trong một ca, dùng chung mã QR. Kiểm tra sĩ số trước khi công bố.</div>';
      };
      f.oninput=()=>preview.replaceChildren();
      f.onchange=()=>preview.replaceChildren();
      k.loai.onchange=choose;choose();
      function check(on){f.querySelectorAll('[name=ngay]').forEach(y=>y.checked=on);preview.replaceChildren();}
      $('allDates').onclick=()=>check(true);$('noneDates').onclick=()=>check(false);
      f.onsubmit=e=>{
        e.preventDefault();
        c.run(async()=>{
          const d=new FormData(f),rows=[];
          const work=teams.map(t=>{
            const ids=sv.filter(m=>m.to===t).map(m=>m.uid);
            const allocated=c.shifts.filter(s=>!s.huy&&s.loai==='truc'&&s.sv.some(i=>ids.includes(i)));
            return {team:t,ids,count:allocated.reduce((n,s)=>n+s.sv.filter(i=>ids.includes(i)).length,0)/ids.length,
              dates:allocated.map(s=>s.ngay)};
          });
          for(const ngay of d.getAll('ngay')){
            const common={ngay,tu:d.get('tu'),den:d.get('den'),loai:d.get('loai'),huy:false};
            if(common.loai==='sang'){
              const merged=new Map();
              for(const g of groups){
                const doctor=d.get('group'+g);
                if(!merged.has(doctor))merged.set(doctor,[]);
                merged.get(doctor).push(...sv.filter(m=>m.nhom===g).map(m=>m.uid));
              }
              merged.forEach((ids,bs)=>rows.push({...common,bs,sv:ids}));
            }else{
              const round=Math.floor(rows.length/teams.length);
              const rank=m=>(teams.indexOf(m.team)+round)%teams.length;
              const near=m=>Number(m.dates.includes(c.add(ngay,-1))||m.dates.includes(c.add(ngay,1)));
              const chosen=work.filter(m=>!m.dates.includes(ngay)).sort((a,b)=>a.count-b.count||near(a)-near(b)||rank(a)-rank(b))[0];
              if(!chosen)throw new Error('Tất cả các tổ đã có lịch trực ngày '+c.date(ngay)+'.');
              chosen.count++;chosen.dates.push(ngay);
              rows.push({...common,bs:d.get('team'+chosen.team),sv:chosen.ids});
            }
          }
          validate(c,rows);
          preview.innerHTML='<h3>'+rows.length+' ca dự kiến</h3><div class="note">Kiểm tra các ngày nghỉ, thời gian nghỉ và bác sĩ giám sát trước khi công bố. Chỉ lưu nếu toàn bộ ca hợp lệ.</div><div class="scroll"><table><thead><tr><th>Ngày</th><th>Giờ</th><th>Bác sĩ</th><th>Sinh viên</th></tr></thead><tbody>'+
            rows.map(x=>'<tr><td>'+dateLabel(x.ngay)+'</td><td>'+x.tu+' – '+x.den+'</td><td>'+esc(c.name(x.bs))+'</td><td>'+esc(list(x))+'</td></tr>').join('')+
            '</tbody></table></div><div class="row"><button id="publish" class="primary">Công bố '+rows.length+' ca</button>'+cancel+'</div>';
          $('publish').onclick=()=>c.run(()=>save(rows));
          preview.scrollIntoView({block:'start'});
        });
      };
    }
    el.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      const a=b.dataset;
      if(a.day){
        selectedDay=a.day;chosenKind=a.kind;
        document.querySelectorAll('#calendar .slot').forEach(s=>s.setAttribute('aria-pressed',String(s===b)));
        $('calendar').querySelectorAll('[data-detail]').forEach(x=>x.remove());
        const shifts=c.shifts.filter(x=>x.ngay===selectedDay&&x.loai===chosenKind&&(!x.huy||admin));
        $('calendar').querySelectorAll('.panel:not(.week-panel)').forEach(p=>p.classList.add('print-only'));
        $('calendar').insertAdjacentHTML('beforeend','<section class="panel no-print" data-detail><h3>'+dateLabel(selectedDay)+' · '+(chosenKind==='sang'?'Khám sáng':'Trực học')+'</h3>'+
          (shifts.map(entryForDay).join('')||empty('Chưa xếp ca trong buổi này.')+(admin&&can?'<button data-new="picked">+ Thêm ca</button>':''))+'</section>');
        return;
      }
      if(a.dd)return c.go('attendance',a.dd);
      if(a.so)return c.go('log',a.so);
      if(!admin)return;
      if('back' in a)back();
      if(a.new==='one')one();
      if(a.new==='picked')one(null,selectedDay,chosenKind);
      if(a.new==='auto')quick();
      if(a.edit)one(c.shifts.find(x=>x.id===a.edit));
      if(a.cancel)c.run(async()=>{
        const x=c.shifts.find(x=>x.id===a.cancel);
        if(confirm('Hủy ca '+label(x)+' ngày '+c.date(x.ngay)+'? Sinh viên sẽ không còn được điểm danh hay ghi sổ cho ca này.')){
          await c.api('shifts',{shifts:[{...x,huy:true}]});await c.refresh('Đã hủy ca học.');
        }
      });
    };
  }
  window.Y6Lich={render};
})();
