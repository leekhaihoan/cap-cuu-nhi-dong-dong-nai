/* Các tác vụ quản trị đợt. Dữ liệu chỉ thay đổi sau khi máy chủ xác nhận. */
(function(){
  'use strict';
  const copyNotice='<p class="muted">Mẫu giữ thời lượng, chỉ tiêu và phân công nhóm, tổ của bác sĩ. Sinh viên, lịch cụ thể, điểm danh và chữ ký của đợt trước không đi kèm.</p>';
  function details(dot){
    return '<label>Tên đợt<input name="ten" maxlength="120" placeholder="HIU · Y6 · Đợt 1" required></label>'+
      '<div class="grid2"><label>Ngày bắt đầu<input type="date" name="tu" required></label>'+
      '<label>Ngày kết thúc<input type="date" name="den" required></label></div><div class="note" role="status" id="duration"></div>'+
      (dot?'<p class="muted">Ngày của từng ca giữ nguyên. Trước khi rút ngắn đợt, hãy chuyển hoặc hủy các ca nằm ngoài khoảng mới.</p>':'');
  }
  function dates(f,d,add,date){
    const x=f.elements;
    x.ten.value=d.ten;x.tu.value=d.tu;x.den.value=d.den;
    function display(){
      const n=(Date.parse(x.den.value)-Date.parse(x.tu.value))/86400000+1;
      x.den.setCustomValidity(n>0&&n<=366?'':'Thời lượng hợp lệ từ 1 đến 366 ngày.');
      $('duration').textContent=n>0&&n<=366?n+' ngày · '+date(x.tu.value)+' – '+date(x.den.value):'Kiểm tra khoảng ngày, tối đa 366 ngày.';
    }
    x.tu.onchange=x.den.oninput=x.tu.oninput=display;display();
    return days=>{if(x.tu.value)x.den.value=add(x.tu.value,days-1);display();};
  }
  function setup(c){
    if(c.role!=='admin')return;
    const d=c.dot,open=!d.dong;
    c.el.innerHTML='<section class="panel stack"><div class="between"><h2>Thiết lập đợt</h2><button data-goto="home">Quay lại</button></div>'+
      (open?'<form id="editDot" class="stack">'+details(d)+'<div><button class="primary">Lưu thay đổi</button></div></form>':
      '<div class="note">Đợt này đã khóa sổ. Bạn vẫn có thể lưu cấu hình để dùng cho đợt mới.</div>')+'</section>'+
      '<div class="columns"><section class="panel stack"><h3>Lưu mẫu cho đợt sau</h3>'+copyNotice+
      '<form id="saveTemplate" class="stack"><label>Tên mẫu<input name="name" maxlength="100" required placeholder="Ví dụ HIU · 4 tuần · Hô hấp"></label><div><button class="primary">Lưu mẫu</button></div></form>'+
      '<div role="status" id="savedMessage" hidden></div></section>'+
      '<section class="panel stack"><h3>Cấu hình áp dụng</h3><div class="list-row"><div class="grow">Bác sĩ phụ trách<br><small>'+c.members.filter(m=>m.role==='bs'&&m.active).length+' bác sĩ đang hoạt động</small></div><button data-goto="members">Nhóm và tổ</button></div>'+
      '<div class="list-row"><div class="grow">Chỉ tiêu theo đợt</div><button data-goto="targets">Sổ chỉ tiêu</button></div>'+
      '<p class="muted">Lưu thay đổi ở từng mục trước khi tạo mẫu. Dùng + Tạo đợt để chọn mẫu đã lưu.</p></section></div>'+
      '<section class="panel stack"><h3>Xóa đợt thực tập</h3><p class="muted">Xóa hẳn đợt này gồm '+c.members.filter(m=>m.role==='sv').length+' sinh viên trong danh sách, '+
      c.attendance.length+' lượt điểm danh, '+(c.signs||[]).length+' chữ ký và toàn bộ lịch. Không lấy lại được. Tài khoản đăng nhập và các chỉ tiêu đã ghi nhớ vẫn còn.</p>'+
      '<form id="deleteDot" class="stack"><label>Gõ lại tên đợt để xác nhận<input name="ten" autocomplete="off" required placeholder="'+esc(d.ten)+'"></label>'+
      '<div><button class="danger">Xóa đợt này</button></div></form></section>';
    c.el.onclick=e=>{const b=e.target.closest('[data-goto]');if(b)c.go(b.dataset.goto);};
    $('deleteDot').onsubmit=async e=>{
      e.preventDefault();
      if(e.target.elements.ten.value.trim()!==d.ten)return c.notify('Tên đợt gõ vào chưa đúng.',true);
      let done=false;
      await c.run(async()=>{await c.api('delete_term',{ten:d.ten});done=true;});
      if(done){c.go('home');await c.refresh('Đã xóa đợt '+d.ten+'.');}
    };
    if(open){
      const f=$('editDot');dates(f,d,c.add,c.date);
      f.onsubmit=e=>{
        e.preventDefault();
        const info=Object.fromEntries(new FormData(f));info.ten=info.ten.trim();
        if(!info.ten)return c.notify('Nhập tên đợt.',true);
        const conflict=c.shifts.find(x=>!x.huy&&(x.ngay<info.tu||x.ngay>info.den));
        if(conflict)return c.notify('Ca ngày '+c.date(conflict.ngay)+' nằm ngoài khoảng vừa chọn. Hãy kiểm tra lịch.',true);
        c.run(async()=>{
          await c.api('update_term',{...info,previous_term:{ten:d.ten,tu:d.tu,den:d.den}});
          await c.refresh('Đã cập nhật đợt thực tập.');
        });
      };
    }
    $('saveTemplate').onsubmit=e=>{
      e.preventDefault();const name=e.target.elements.name.value.trim();
      if(!name)return c.notify('Đặt tên cho mẫu.',true);
      c.run(async()=>{
        await c.api('save_template',{name});
        const ack=$('savedMessage');ack.hidden=false;ack.className='note';ack.textContent='Đã lưu mẫu “'+name+'”. Khi tạo đợt mới, chọn mẫu này trong Cấu hình.';
        $('saveTemplate').reset();
      });
    };
  }
  async function create({rpc,run,today,add,date,notify,view,cancel,created}){
    const templates=await rpc('templates');
    const d=today();
    view.innerHTML='<section class="panel stack welcome"><h2>Tạo đợt thực tập</h2><form id="newDot" class="stack">'+
      '<label>Cấu hình<select name="template_id"><option value="">Mặc định · 4 tuần</option>'+
      templates.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+' · '+t.days+' ngày</option>').join('')+'</select></label>'+
      '<div id="templateInfo" class="note"></div>'+copyNotice+details()+
      '<div class="row"><button class="primary">Tạo đợt</button>'+(cancel?'<button type="button" id="cancelCreate">Quay lại</button>':'')+'</div></form></section>';
    const f=$('newDot'),x=f.elements;
    const change=dates(f,{ten:'',tu:d,den:add(d,27)},add,date);
    const choose=()=>{
      const t=templates.find(t=>t.id===x.template_id.value);
      const note=$('templateInfo');
      note.textContent=!t?'Tự lấy lại các chỉ tiêu và số lượng đã lưu gần nhất.':t.bs_count+' bác sĩ · '+t.disease_count+' chỉ tiêu. Chỉ thêm bác sĩ còn hoạt động.';
      change(t?.days||28);
    };
    x.template_id.onchange=x.tu.onchange=choose;choose();
    if(cancel)$('cancelCreate').onclick=cancel;
    f.onsubmit=ev=>{
      ev.preventDefault();
      const data=Object.fromEntries(new FormData(f));data.ten=data.ten.trim();
      if(!data.template_id)delete data.template_id;
      if(!data.ten)return notify('Nhập tên đợt.',true);
      run(async()=>{const r=await rpc('create',data);await created(r);});
    };
  }
  window.Y6Dot={setup,create};
})();
