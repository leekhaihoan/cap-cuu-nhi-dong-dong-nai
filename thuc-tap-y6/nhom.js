/* Quyền tài khoản nhân viên và tư cách sinh viên tách riêng ở cả hai phía. */
(function () {
  'use strict';
  let modal;
  function cleanup(){
    if(modal){modal.replaceChildren(); modal.remove();modal=null;}
  }
  function temporary(){
    const chars='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes,(x,i)=>i===0?chars[x%24]:i===1?String(x%10):chars[x%chars.length]).join('');
  }
  function results(c,rows){
    cleanup();
    const el=modal=document.createElement('dialog');
    el.setAttribute('aria-label','Kết quả tạo tài khoản');
    el.className='credentials';
    el.innerHTML='<div class="stack"><h2>Đã xếp vào đợt '+rows.filter(r=>r.ok).length+' / '+rows.length+' sinh viên</h2>'+
      '<p>Mật khẩu tạm chỉ xuất hiện tại đây. Chuyển riêng cho từng người và yêu cầu đổi khi đăng nhập. Không chia sẻ cả danh sách.</p>'+
      '<div>'+rows.map(r=>'<div class="list-row"><div class="grow"><b>'+esc(r.name)+'</b> · '+esc(r.ma)+
        (r.problem?'<div class="note warn">'+esc(r.problem)+'</div>':'')+'</div>'+
        (r.pw?'<code>'+esc(r.pw)+'</code>':'')+'</div>').join('')+'</div>'+
      '<div><button class="primary" id="finishUsers">Đã xem và đóng</button></div></div>';
    document.body.appendChild(el);
    function finish(){cleanup();c.refresh();}
    el.addEventListener('cancel',e=>{e.preventDefault();});
    el.querySelector('#finishUsers').onclick=finish;
    el.showModal();
  }
  function group(n){return ['A','B','C'][Math.floor(n/5)%3];}
  function parse(text,offset){
    const items=text.split(/\r?\n/).filter(v=>v.trim()).map((line,i)=>{
      const parts=line.split(/[|\t]/).map(v=>v.trim());
      const [name,login,g,t]=parts, ma=String(login||'').toLowerCase();
      const nhom=(g||group(offset+i)).toUpperCase(),to=Number(t||((offset+i)%5+1));
      if(parts.length>4||!name||name.length>120||!/^[a-z0-9._-]{2,40}$/.test(ma)||!/^[ABC]$/.test(nhom)||!Number.isInteger(to)||to<1||to>5)
        throw new Error('Kiểm tra dòng '+(i+1)+'. Nhập họ tên, mã đăng nhập 2–40 ký tự không dấu, nhóm A–C và tổ 1–5.');
      return {name,ma,nhom,to};
    });
    if(!items.length||items.length>30)throw new Error('Nhập từ 1 đến 30 sinh viên mỗi lần.');
    if(new Set(items.map(r=>r.ma)).size!==items.length)throw new Error('Danh sách có mã đăng nhập trùng nhau.');
    return items;
  }
  function options(a,selected){return a.map(x=>'<option'+(x===selected?' selected':'')+'>'+x+'</option>').join('');}
  function fields(m){
    if(m.role==='bs'){
      const pick=(label,key,opts,chosen)=>'<fieldset><legend>'+label+'</legend><div class="row checklist">'+opts.map(x=>
        '<label><input type="checkbox" name="'+key+'" value="'+x+'"'+(chosen.includes(x)?' checked':'')+'>'+x+'</label>').join('')+'</div></fieldset>';
      return pick('Nhóm học phụ trách','nhoms',['A','B','C'],m.nhoms||[m.nhom])+pick('Tổ trực phụ trách','tos',[1,2,3,4,5],m.tos||[])+
        '<p class="muted">Chọn một hoặc nhiều nhóm và tổ bác sĩ phụ trách. Có thể bỏ trống.</p>';
    }
    return '<div class="grid2"><label>Nhóm học<select name="nhom">'+options(['A','B','C'],m.nhom)+'</select></label>'+
      (m.role==='sv'?'<label>Tổ trực<select name="to">'+options([1,2,3,4,5],m.to)+'</select></label>':'')+'</div>';
  }
  function render(c){
    if(c.role!=='admin')return;
    const el=c.el, open=!c.dot.dong;
    const students=c.members.filter(m=>m.role==='sv'),staff=c.members.filter(m=>m.role==='bs');
    const member=(m,i)=>{
      const learned=x=>[...c.attendance,...c.logs].some(r=>r.shift===x.id&&r.sv===m.uid);
      const used=(c.signs||[]).some(r=>r.sv===m.uid)||c.shifts.some(x=>!x.huy&&(x.bs===m.uid||x.sv.includes(m.uid))&&(!x.chung||learned(x)));
      return '<div class="list-row"><div class="grow"><b>'+esc(m.ten)+'</b> · '+esc(m.ma)+
        '<div class="muted">'+(m.role==='sv'?'Nhóm '+esc(m.nhom)+' · Tổ '+m.to:
          esc([(m.nhoms||[m.nhom]).filter(Boolean).length?'Nhóm '+(m.nhoms||[m.nhom]).join(', '):'',m.tos?.length?'Tổ '+m.tos.join(', '):''].filter(Boolean).join(' · ')||'Theo từng ca'))+
          (m.active?'':' · Tài khoản đã khóa')+'</div></div>'+
        (open&&m.active?'<button class="small" data-edit="'+i+'">'+(m.role==='bs'?'Sửa phân công':'Sửa nhóm')+'</button>':'')+
        (open&&!used?'<button class="small danger" data-remove="'+i+'">Gỡ khỏi đợt</button>':'')+'</div>';
    };
    const list=(role,title)=>'<section class="panel"><h3>'+title+'</h3>'+
      (c.members.map((m,i)=>m.role===role?member(m,i):'').join('')||'<p class="muted tall">Chưa có thành viên.</p>')+'</section>';
    el.innerHTML='<div class="between"><h2>Thành viên của đợt</h2><a href="../tai-khoan/">Khóa tài khoản, đặt lại mật khẩu</a></div>'+
      (open?'<section class="panel stack"><div class="row"><button class="primary" data-new>Tạo sinh viên</button><button data-add="bs">Thêm bác sĩ</button><button data-add="sv">Thêm sinh viên đã có mã</button></div>'+
        '<div class="muted">Bác sĩ cần có tài khoản của khoa. Tài khoản sinh viên chỉ có quyền học tập theo đợt và tra cứu công khai.</div><div id="memberForm" hidden></div></section>':'')+
      '<div class="columns">'+list('sv','Sinh viên · '+students.length)+list('bs','Người hướng dẫn · '+staff.length)+'</div>'+
      (open?'<div class="between panel"><div class="grow"><b>Khóa sổ đợt thực tập</b><p class="muted">Dừng mọi thay đổi, thu hồi quyền xem của người học và người hướng dẫn. Quản trị viên vẫn xem được lịch sử.</p></div><button class="danger" id="closeTerm">Khóa sổ</button></div>':'<div class="note">Đợt đã khóa sổ.</div>');
    if(!open)return;
    const area=el.querySelector('#memberForm');
    const show=h=>{area.innerHTML=h;area.hidden=false;area.scrollIntoView({block:'nearest'});};
    const cancel='<button type="button" data-back>Hủy</button>';
    const accounts=async()=>await MC.api('GET','/rest/v1/nhan_su?select=user_id,ma_dang_nhap,ho_ten,hoat_dong,y6_sv,vai_tro,lich,ksk,cc&order=ho_ten');
    function enroll(rows){
      const form=area.querySelector('form');
      form.onsubmit=ev=>{
        ev.preventDefault();
        c.run(async()=>{
          if(!confirm('Tạo '+rows.length+' tài khoản sinh viên và xếp vào đợt '+c.dot.ten+'?'))return;
          const report=[];
          for(const r of rows){
            const line={ma:r.ma,name:r.name};
            const password=temporary();
            area.querySelector('[role=status]').textContent='Đang tạo tài khoản '+(report.length+1)+' / '+rows.length+'…';
            try{
              const added=await MC.ham('tao',{ho_ten:r.name,ma_dang_nhap:r.ma,password,lich:false,vai_tro:'xem',cc:'',ksk:''});
              line.pw=password;
              await c.api('member',{uid:added.user_id,role:'sv',nhom:r.nhom,to:r.to});
              line.ok=true;
            }catch(e){
              line.problem=(line.pw?'Đã tạo tài khoản nhưng chưa xếp vào đợt. Dùng “Thêm sinh viên đã có mã”. ':'')+e.message;
            }
            report.push(line);
            if(line.problem&&(!MC.phien()||line.problem.includes('kết nối')))break;
          }
          for (const r of rows.slice(report.length))report.push({name:r.name,ma:r.ma,problem:'Chưa thực hiện do kết nối bị ngắt.'});
          area.replaceChildren();results(c,report);
        });
      };
    }
    function newStudents(text=''){
      show('<form class="stack"><h3>Tạo một hoặc nhiều sinh viên</h3>'+
        '<label>Họ tên | Mã đăng nhập | Nhóm | Tổ<textarea name="paste" rows="5" autocomplete="off" spellcheck="false" required placeholder="Nguyễn Văn An | hiu01 | A | 1"></textarea></label>'+
        '<p class="muted">Dán từ Excel hoặc dùng dấu |, mỗi người một dòng, không dán tiêu đề. Bỏ trống nhóm và tổ để tự xếp theo thứ tự, 5 em mỗi nhóm và 5 tổ luân phiên. Chỉ nhập thông tin người học đã được phép sử dụng.</p>'+
        '<div class="row"><button class="primary">Xem trước</button>'+cancel+'</div></form>');
      const form=area.querySelector('form');form.elements.paste.value=text;
      form.onsubmit=ev=>{
        ev.preventDefault();
        c.run(async()=>{
          const input=form.elements.paste.value,rows=parse(input,students.length);
          const taken=new Set((await accounts()).map(r=>r.ma_dang_nhap.toLowerCase()));
          const duplicated=rows.filter(x=>taken.has(x.ma));
          if(duplicated.length)throw new Error('Mã đã có tài khoản, hãy thêm từ danh sách có sẵn hoặc đổi mã. '+duplicated.map(x=>x.ma).join(', '));
          show('<form class="stack"><h3>Kiểm tra '+rows.length+' sinh viên</h3><div class="scroll"><table><thead><tr><th>Họ tên</th><th>Mã</th><th>Nhóm</th><th>Tổ</th></tr></thead><tbody>'+
            rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.ma)+'</td><td>'+r.nhom+'</td><td>'+r.to+'</td></tr>').join('')+
            '</tbody></table></div><div role="status">Mỗi tài khoản có một mật khẩu tạm riêng. Không cấp công cụ nhân viên.</div><div class="row"><button class="primary">Tạo và xếp nhóm</button><button type="button" id="retype">Sửa danh sách</button>'+cancel+'</div></form>');
          $('retype').onclick=()=>newStudents(input);enroll(rows);
        });
      };
    }
    async function existing(role,current){
      const m=current||{role,nhom:role==='sv'?group(students.length):group(staff.length*5),to:students.length%5+1};
      const valid=current?[]:(await accounts()).filter(x=>x.hoat_dong&&!c.members.some(y=>y.uid===x.user_id)&&
        (role==='bs'?!x.y6_sv:x.vai_tro==='xem'&&!x.lich&&!x.ksk&&!x.cc));
      if(!current&&!valid.length){show('<div class="note">Chưa có tài khoản phù hợp để thêm. '+(role==='sv'?'Dùng Tạo sinh viên.':'Tạo tài khoản bác sĩ tại mục Quản lý tài khoản trước.')+'</div>');return;}
      show('<form class="stack"><h3>'+(current?'Sửa nhóm · '+esc(m.ten):role==='bs'?'Chọn bác sĩ hướng dẫn':'Chọn sinh viên có tài khoản')+'</h3>'+
        (current?'': '<label>Tài khoản<select name="uid" required><option value="">Chọn tài khoản</option>'+valid.map(x=>'<option value="'+esc(x.user_id)+'">'+esc(x.ho_ten)+' · '+esc(x.ma_dang_nhap)+'</option>').join('')+'</select></label>')+
        fields(m)+(current?'<p class="muted">Lịch đã xếp giữ nguyên.</p>':'')+
        '<div class="row"><button class="primary">Lưu thành viên</button>'+cancel+'</div></form>');
      const f=area.querySelector('form');
      f.onsubmit=e=>{
        e.preventDefault();
        c.run(async()=>{
          const uid=current?m.uid:f.elements.uid.value;
          if(!current&&role==='sv'&&!confirm('Xác nhận đây là tài khoản sinh viên. Tài khoản này sẽ không thể cấp quyền nhân viên, kể cả sau khi gỡ khỏi đợt.'))return;
          const data=new FormData(f);
          await c.api('member',{uid,role,...(role==='sv'?{nhom:data.get('nhom'),to:Number(data.get('to'))}:
            {nhoms:data.getAll('nhoms'),tos:data.getAll('tos').map(Number)})});
          await c.refresh('Đã lưu thành viên.');
        });
      };
    }
    el.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const a=b.dataset;
      if('back' in a){area.replaceChildren();area.hidden=true;}
      if('new' in a)newStudents();
      if(a.add)c.run(()=>existing(a.add));
      if('edit' in a){const m=c.members[+a.edit];c.run(()=>existing(m.role,m));}
      if('remove' in a)c.run(async()=>{
        const m=c.members[+a.remove];
        if(!confirm('Gỡ '+m.ten+' khỏi đợt này? Tài khoản vẫn được giữ.'))return;
        await c.api('remove',{uid:m.uid});await c.refresh('Đã gỡ khỏi đợt.');
      });
      if(b.id==='closeTerm')c.run(async()=>{
        if(prompt('Khóa sổ vĩnh viễn “'+c.dot.ten+'”? Sinh viên và bác sĩ mất quyền truy cập đợt. Gõ KHÓA để xác nhận.')!=='KHÓA')return;
        await c.api('close',{});await c.refresh('Đã khóa sổ đợt.');
      });
    };
  }
  window.Y6Nhom={render,cleanup};
})();
