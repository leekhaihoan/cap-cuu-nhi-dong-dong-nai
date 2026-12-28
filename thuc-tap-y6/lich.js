/* Lịch học và trực đêm của cả đợt. Chỉ quản trị viên sửa, máy chủ kiểm tra lại quyền ở mỗi lần lưu. */
(function(){
  'use strict';
  const dow=d=>(new Date(d+'T00:00:00Z').getUTCDay()+6)%7;
  const dayName=d=>['T2','T3','T4','T5','T6','T7','CN'][dow(d)];
  const between=(d,start,end)=>d>=start&&d<=end;
  const HOC={benh_an:'Trình bệnh án',chuyen_de:'Trình chuyên đề',thi:'Thi'};
  const HANG={hoc:'Lịch học',dem:'Trực đêm'};
  const GHI_CHU='Mặc định từ 7g đến 16g, thứ Hai đến thứ Sáu, sinh viên thực tập tại khoa nếu không trình chuyên đề hoặc trình bệnh án.';
  const names=t=>String(t||'').split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean);
  // Điện thoại chỉ đủ chỗ cho tên gọi. Bấm vào ô để xem đủ họ tên.
  const short=t=>{const w=t.split(/\s+/);return w.length>2&&!/\d/.test(t)?w[w.length-1]:t;};
  // So tên không phân biệt hoa thường và khoảng trắng, bỏ phần trong ngoặc. Tên gõ không dấu cũng nhận.
  const plain=t=>String(t||'').normalize('NFC').replace(/\(.*?\)/g,' ').trim().replace(/\s+/g,' ').toLowerCase();
  const sameName=(typed,ten)=>{const a=plain(typed),b=plain(ten);return !!a&&(a===b||(a===boDau(a)&&a===boDau(b)));};
  const oldLabel=x=>x.loai==='sang'?'Khám sáng':'Trực học';
  // Nội dung của một ngày, dùng chung với trang Ngày hôm nay.
  function plan(c,d){
    const get=hang=>(Array.isArray(c.calendar)?c.calendar:[]).find(x=>x.ngay===d&&x.hang===hang)?.noi_dung||'';
    const hoc=get('hoc'),inTerm=between(d,c.dot.tu,c.dot.den);
    return {hoc,dem:names(get('dem')),text:HOC[hoc]||(inTerm&&dow(d)<5?'Thực tập tại khoa':''),
      time:!hoc&&inTerm&&dow(d)<5?'7g – 16g':''};
  }
  let last={};
  function render(c){
    const el=c.el,start=c.dot.tu,end=c.dot.den;
    const sv=c.members.filter(m=>m.role==='sv'&&m.active);
    const ready=Array.isArray(c.calendar),admin=c.role==='admin'&&!c.dot.dong,edit=admin&&ready;
    const mon=d=>c.add(d,-dow(d));
    const weeks=[];
    for(let d=mon(start);d<=end;d=c.add(d,7))weeks.push(d);
    const asked=c.shifts.find(x=>x.id===c.shiftId)?.ngay;
    const kept=last.dot===c.dot.id&&(last.week===''||weeks.includes(last.week))?last.week:null;
    const week=asked?mon(asked):kept??mon(between(c.today,start,end)?c.today:start);
    const weekRange=d=>c.date(d<start?start:d)+' – '+c.date(c.add(d,6)>end?end:c.add(d,6));
    const dateLabel=d=>dayName(d)+' · '+c.date(d);
    const value=(d,hang)=>(c.calendar||[]).find(x=>x.ngay===d&&x.hang===hang)?.noi_dung||'';
    el.innerHTML='<div class="between"><h2>Lịch học và trực</h2><button id="printY6">In lịch</button></div>'+
      '<div class="note">'+GHI_CHU+'</div>'+
      (admin&&!ready?'<div class="note warn">Máy chủ chưa được nâng cấp nên chưa sửa được lịch.</div>':'')+
      '<label class="no-print">Tuần học<select id="week">'+weeks.map((d,i)=>'<option value="'+d+'">Tuần '+(i+1)+' · '+weekRange(d)+'</option>').join('')+
      '<option value="">Toàn đợt</option></select></label>'+
      (edit?'<p class="muted no-print">Bấm vào một ô để sửa.</p>':'')+
      '<div class="stack" id="calendar"></div><dialog id="cellBox" class="cell-box"></dialog>';
    const box=$('cellBox');
    $('week').value=week;
    function cell(d,hang){
      if(!between(d,start,end))return '<span class="off" aria-label="Ngoài đợt"></span>';
      const v=value(d,hang),list=hang==='hoc'?(HOC[v]?[HOC[v]]:[]):names(v);
      return '<button class="slot '+(hang==='hoc'?'sang':'truc')+(v?' '+(hang==='hoc'?v:'co'):'')+'" data-day="'+d+'" data-hang="'+hang+'" aria-haspopup="dialog" aria-label="'+
        c.esc(HANG[hang]+' '+dateLabel(d)+' · '+(list.join(', ')||'Để trống'))+'">'+
        (list.length?list.map(x=>'<b><span class="full">'+c.esc(x)+'</span><span class="brief">'+c.esc(hang==='dem'?short(x):x)+'</span></b>').join(''):'–')+'</button>';
    }
    function grid(w){
      const days=Array.from({length:7},(_,i)=>c.add(w,i));
      return '<section class="panel week-panel"><h3>Tuần '+(weeks.indexOf(w)+1)+' · '+weekRange(w)+'</h3><div class="week-grid"><span></span>'+
        days.map(d=>'<div class="week-heading'+(d===c.today?' today':'')+'">'+dayName(d)+'<b>'+d.slice(8)+'/'+d.slice(5,7)+'</b></div>').join('')+
        Object.keys(HANG).map(h=>'<b class="week-kind">'+HANG[h]+'</b>'+days.map(d=>cell(d,h)).join('')).join('')+'</div></section>';
    }
    // Ca có điểm danh lập từ bản trước. Vẫn mở và hủy được, không lập thêm ở đây.
    function oldShifts(w){
      const xs=c.shifts.filter(x=>!x.huy&&!x.chung&&(!w||mon(x.ngay)===w));
      if(!xs.length)return '';
      const used=x=>c.logs.some(r=>r.shift===x.id)||c.attendance.some(r=>r.shift===x.id);
      return '<details class="panel no-print"'+(asked?' open':'')+'><summary>Ca điểm danh đã lập trước đây · '+xs.length+'</summary>'+xs.map(x=>
        '<div class="list-row"><div class="grow"><div class="time">'+dateLabel(x.ngay)+' · '+x.tu+' – '+x.den+' · '+oldLabel(x)+'</div><b>'+c.esc(c.name(x.bs))+'</b>'+
        (c.role==='sv'?'':'<div class="muted">'+c.esc(x.sv.map(id=>c.name(id)).join(', '))+'</div>')+'</div><div class="row">'+
        (admin&&!used(x)?'<button class="small danger" data-cancel="'+x.id+'">Hủy ca</button>':'')+
        '<button class="small" data-dd="'+x.id+'">Điểm danh</button>'+(x.ngay<=c.today?'<button class="small" data-so="'+x.id+'">Nhật ký</button>':'')+'</div></div>').join('')+'</details>';
    }
    function calendar(){
      const w=$('week').value;last={dot:c.dot.id,week:w};
      $('calendar').innerHTML=(w?[w]:weeks).map(grid).join('')+oldShifts(w);
    }
    function save(d,hang,noi_dung){
      c.run(async()=>{
        try{await c.api('calendar',{ngay:d,hang,noi_dung,previous:value(d,hang)});}
        catch(e){
          // Giữ hộp thoại để không mất tên vừa gõ.
          const err=box.querySelector('[role=alert]');
          if(!err)throw e;
          err.textContent=e.message;err.hidden=false;return;
        }
        box.close();
        await c.refresh('Đã lưu '+HANG[hang].toLowerCase()+' ngày '+c.date(d)+'.');
        document.querySelector('#calendar [data-day="'+d+'"][data-hang="'+hang+'"]')?.focus({preventScroll:true});
      });
    }
    function open(d,hang){
      const v=value(d,hang),p=plan(c,d);
      const close='<button type="button" data-close>Đóng</button>';
      let body;
      if(!edit)body='<div>'+(hang==='hoc'?c.esc([p.text||'Không có lịch học',p.time].filter(Boolean).join(' · ')):
        p.dem.map(x=>'<div>'+c.esc(x)+'</div>').join('')||'Chưa có tên sinh viên trực.')+'</div><div class="row">'+close+'</div>';
      else if(hang==='hoc')body='<div class="stack cell-choices">'+Object.entries(HOC).map(([k,t])=>
        '<button type="button" data-hoc="'+k+'" aria-pressed="'+(k===v)+'">'+t+'</button>').join('')+'</div>'+
        '<p class="note warn" role="alert" hidden></p><div class="row">'+(v?'<button type="button" class="danger" data-hoc="">Bỏ chọn</button>':'')+close+'</div>';
      else body='<form class="stack"><label>Tên sinh viên trực<textarea name="ten" rows="6" maxlength="1000" autocomplete="off" spellcheck="false" placeholder="Mỗi dòng một sinh viên">'+c.esc(v)+'</textarea></label>'+
        (sv.length?'<div class="row name-picks" aria-label="Bấm để thêm tên">'+sv.map(m=>'<button type="button" class="small" data-name="'+c.esc(m.ten)+'">+ '+c.esc(m.ten)+'</button>').join('')+'</div>':'')+
        '<p class="note" data-unknown hidden></p><p class="note warn" role="alert" hidden></p><div class="row"><button class="primary">Lưu</button>'+close+'</div></form>';
      box.innerHTML='<div class="stack"><h3>'+HANG[hang]+' · '+dateLabel(d)+'</h3>'+body+'</div>';
      box.setAttribute('aria-label',HANG[hang]+' '+c.date(d));
      box.onclick=e=>{
        const b=e.target.closest('button');if(!b)return;
        if('close' in b.dataset)return box.close();
        if('name' in b.dataset){
          const t=box.querySelector('textarea');t.value=[...names(t.value),b.dataset.name].join('\n');return checkNames();
        }
        if('hoc' in b.dataset)b.dataset.hoc===v?box.close():save(d,hang,b.dataset.hoc);
      };
      const f=box.querySelector('form');
      // Tên lạ vẫn lưu được, chỉ báo để biết em đó không nhận được nhắc trực.
      function checkNames(){
        const typed=names(f.elements.ten.value),odd=typed.filter(t=>!sv.some(m=>sameName(t,m.ten))),note=box.querySelector('[data-unknown]');
        note.hidden=!odd.length;
        note.textContent='Chưa khớp họ tên trong đợt: '+odd.join(', ')+'. Vẫn lưu được, nhưng em đó sẽ không thấy nhắc trực đêm.';
        box.querySelectorAll('[data-name]').forEach(b=>{b.hidden=typed.some(t=>sameName(t,b.dataset.name));});
      }
      if(f){f.elements.ten.oninput=checkNames;checkNames();}
      if(f)f.onsubmit=e=>{e.preventDefault();save(d,hang,names(f.elements.ten.value).join('\n'));};
      box.showModal();
    }
    $('week').onchange=calendar;calendar();
    $('printY6').onclick=()=>window.print();
    $('calendar').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      const a=b.dataset;
      if(a.day)return open(a.day,a.hang);
      if(a.dd)return c.go('attendance',a.dd);
      if(a.so)return c.go('log',a.so);
      if(a.cancel&&admin)c.run(async()=>{
        const x=c.shifts.find(x=>x.id===a.cancel);
        if(confirm('Hủy ca '+oldLabel(x)+' ngày '+c.date(x.ngay)+'? Sinh viên sẽ không còn được điểm danh hay ghi sổ cho ca này.')){
          await c.api('shifts',{shifts:[{...x,huy:true}]});await c.refresh('Đã hủy ca học.');
        }
      });
    };
  }
  window.Y6Lich={render,plan,sameName};
})();
