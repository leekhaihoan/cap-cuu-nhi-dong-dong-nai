-- Thực tập Y6 • chạy cả tệp sau khi đã cài quyền lịch tuần, KSK và chấm công.
-- Các bảng nằm trong schema riêng, bật RLS và không cấp quyền trực tiếp.
-- Chỉ thao tác qua y6(). Quyền được tính lại từ auth.uid() ở mỗi yêu cầu.
begin;

alter table public.nhan_su add column if not exists y6_sv boolean not null default false;
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid='public.nhan_su'::regclass and conname='y6_tach_quyen') then
    alter table public.nhan_su add constraint y6_tach_quyen check (
      not y6_sv or (vai_tro='xem' and not lich and ksk='' and cc=''));
  end if;
end $$;

create schema if not exists y6_kho;
revoke all on schema y6_kho from public,anon,authenticated;
grant usage on schema y6_kho to authenticated;

create table if not exists y6_kho.dot (
  id uuid primary key default gen_random_uuid(),
  ten text not null check(length(ten) between 1 and 120),
  tu date not null, den date not null, dong boolean not null default false,
  targets jsonb not null default '{"kham":3,"trinh":1,"nguy":6,"spo2":5,"hohap":5,"tuoi":4,"than":3,"gd":3,"giao":4,"lieu":5,"hs":2,"mp":4,"ba":2,"cex":2}',
  check(den>=tu and den-tu<366)
);
-- 2.4. Danh sách chỉ tiêu, id là topic trong sổ. Số lượng 0 chỉ để theo dõi,
-- còn active=false mới ẩn chỉ tiêu khỏi danh sách ghi mới.
alter table y6_kho.dot add column if not exists diseases jsonb not null default '[]';
-- 2.6. Chỉ tiêu do quản trị viên tự đặt tên, đợt mới bắt đầu bằng danh sách trống.
alter table y6_kho.dot alter column diseases set default '[]';
-- Mẫu độc lập với dữ liệu học tập. Chỉ lưu cấu hình và mã tài khoản BS.
create table if not exists y6_kho.mau (
  id uuid primary key default gen_random_uuid(),
  ten text not null check(length(ten) between 1 and 100),
  so_ngay int not null check(so_ngay between 1 and 366),
  targets jsonb not null, diseases jsonb not null, bs jsonb not null,
  tao_luc timestamptz not null default clock_timestamp()
);
create unique index if not exists mau_ten on y6_kho.mau(lower(ten));
create table if not exists y6_kho.tv (
  dot uuid references y6_kho.dot, uid uuid references public.nhan_su(user_id),
  role text not null check(role in ('bs','sv')),
  nhom text check (nhom in ('A','B','C')), "to" int check ("to" between 1 and 5),
  primary key(dot,uid),
  check(role<>'sv' or (nhom is not null and "to" is not null))
);
alter table y6_kho.tv add column if not exists nhoms text[] not null default '{}';
alter table y6_kho.tv add column if not exists tos int[] not null default '{}';
-- Tương thích đợt cũ và giữ nhom là nhóm đầu để máy chưa tải lại vẫn đọc được.
update y6_kho.tv set nhoms=array[nhom] where role='bs' and nhom is not null and cardinality(nhoms)=0;
create index if not exists tv_uid on y6_kho.tv(uid);
create table if not exists y6_kho.ca (
  id uuid primary key default gen_random_uuid(), dot uuid not null references y6_kho.dot,
  ngay date not null, loai text not null check(loai in ('sang','truc')),
  tu time not null, den time not null check (den>tu),
  bs uuid not null, sv uuid[] not null check(cardinality(sv)>0), huy boolean not null default false,
  foreign key(dot,bs) references y6_kho.tv(dot,uid)
);
-- 2.6. Buổi điểm danh chung, mỗi ngày một buổi cho cả đợt. Tự lập khi quản trị viên mở mã, không cần bác sĩ phụ trách.
alter table y6_kho.ca add column if not exists chung boolean not null default false;
alter table y6_kho.ca alter column bs drop not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid='y6_kho.ca'::regclass and conname='ca_co_bs') then
    alter table y6_kho.ca add constraint ca_co_bs check(chung or bs is not null);
  end if;
end $$;
create unique index if not exists ca_chung on y6_kho.ca(dot,ngay) where chung;
create index if not exists ca_dot on y6_kho.ca(dot,bs);
create index if not exists ca_ngay on y6_kho.ca(ngay) where not huy;
create table if not exists y6_kho.qr (
  shift uuid primary key references y6_kho.ca, code text not null, expires timestamptz not null
);
-- Mã vừa thay còn nhận thêm vài giây để kịp gửi khi mạng chậm.
alter table y6_kho.qr add column if not exists truoc text;
alter table y6_kho.qr add column if not exists truoc_het timestamptz;
create table if not exists y6_kho.dd (
  shift uuid references y6_kho.ca, sv uuid, status text not null check(status in ('scanned','present','late','absent','excused')),
  scanned_at timestamptz, reason text not null default '' check(length(reason)<=200),
  primary key(shift,sv)
);
create table if not exists y6_kho.so (
  id uuid primary key default gen_random_uuid(), shift uuid not null references y6_kho.ca,
  sv uuid not null, key text not null, mode text not null, topic text not null,
  status text not null default 'pending' check(status in ('pending','approved','revise')),
  feedback text not null default '', version int not null default 1, request_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  unique(shift,sv,request_id)
);
create unique index if not exists so_mot_lan on y6_kho.so(shift,sv,key) where key in ('short','giao','mp','cex');
-- 2.6. Bảng lịch chung của đợt, mỗi ngày một ô lịch học và một ô trực đêm. Tách khỏi ca điểm danh.
create table if not exists y6_kho.lich (
  dot uuid references y6_kho.dot, ngay date, hang text check(hang in ('hoc','dem')),
  noi_dung text not null check(length(noi_dung) between 1 and 1000),
  primary key(dot,ngay,hang),
  check(hang<>'hoc' or noi_dung in ('benh_an','chuyen_de','thi'))
);
-- 2.6. Chữ ký xác nhận từng lượt chỉ tiêu, người hướng dẫn ký ngay trên máy của sinh viên.
-- net là các nét, mỗi nét gồm x,y nối tiếp trong khung 0–1000. Chỉ quản trị viên đọc được nét ký.
create table if not exists y6_kho.chu_ky (
  id uuid primary key default gen_random_uuid(), dot uuid not null references y6_kho.dot,
  sv uuid not null, topic text not null, nguoi text not null check(length(nguoi) between 2 and 80),
  net jsonb not null, luc timestamptz not null default clock_timestamp(),
  huy boolean not null default false, request_id uuid not null,
  unique(sv,request_id)
);
create index if not exists chu_ky_dot on y6_kho.chu_ky(dot,sv);
-- 2.6. Bộ chỉ tiêu lưu gần nhất, dùng lại cho đợt mới. Còn giữ khi đợt gốc bị xóa.
create table if not exists y6_kho.nho (
  mot boolean primary key default true check(mot), diseases jsonb not null
);
-- 2.7. Hướng dẫn ngày đầu cho sinh viên, dùng chung mọi đợt.
create table if not exists y6_kho.huong_dan (
  mot boolean primary key default true check(mot), muc jsonb not null
);
create table if not exists y6_kho.vet (
  luc timestamptz not null default clock_timestamp(), boi uuid not null, dot uuid not null,
  viec text not null, muc uuid, sv uuid, truoc jsonb, sau jsonb
);
-- Bỏ bảy mặt bệnh đặt sẵn của bản 2.4 ở đợt chưa ai sửa và chưa có nhật ký hay chữ ký.
do $$ declare cu jsonb := '[
  {"id":"hohap","name":"Hô hấp","target":0,"active":true},
  {"id":"tuanhoan","name":"Tuần hoàn","target":0,"active":true},
  {"id":"matnuoc","name":"Mất nước","target":0,"active":true},
  {"id":"trigiac","name":"Tri giác và thần kinh","target":0,"active":true},
  {"id":"sot","name":"Sốt","target":0,"active":true},
  {"id":"chanthuong","name":"Chấn thương","target":0,"active":true},
  {"id":"khac","name":"Khác","target":0,"active":true}
]';
begin
  update y6_kho.dot d set diseases='[]' where d.diseases=cu and not d.dong
    and not exists(select 1 from y6_kho.so b join y6_kho.ca h on h.id=b.shift where h.dot=d.id)
    and not exists(select 1 from y6_kho.chu_ky b where b.dot=d.id);
  update y6_kho.mau set diseases='[]' where diseases=cu;
  insert into y6_kho.nho(diseases) select d.diseases from y6_kho.dot d join y6_kho.vet v on v.dot=d.id and v.viec='targets'
    where d.diseases<>'[]' and d.diseases<>cu order by v.luc desc limit 1 on conflict do nothing;
end $$;
alter table y6_kho.dot enable row level security;
alter table y6_kho.mau enable row level security;
alter table y6_kho.tv enable row level security;
alter table y6_kho.ca enable row level security;
alter table y6_kho.qr enable row level security;
alter table y6_kho.dd enable row level security;
alter table y6_kho.so enable row level security;
alter table y6_kho.vet enable row level security;
alter table y6_kho.lich enable row level security;
alter table y6_kho.chu_ky enable row level security;
alter table y6_kho.nho enable row level security;
alter table y6_kho.huong_dan enable row level security;
revoke all on all tables in schema y6_kho from public,anon,authenticated;

-- Khóa theo đợt cho mỗi lần ghi: kiểm tra quyền, mã QR, phiên bản và lưu vết cùng một giao dịch.
create or replace function y6_kho.xu_ly(a text,p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog,y6_kho,pg_temp
set timezone='Asia/Ho_Chi_Minh' as $$
declare
  me uuid := auth.uid(); qt boolean; r text; d dot%rowtype; c ca%rowtype; l so%rowtype;
  u uuid; k uuid; sid uuid; n public.nhan_su%rowtype;
  x jsonb; oldrow jsonb; outrow jsonb; stat text; why text; tok text; exp timestamptz;
  ky text; md text; tp text; rq uuid;
  mau_dot mau%rowtype; copied int := 0; expected int := 0;
  new_name text; first_day date; last_day date;
  groups_bs text[]; teams_bs int[]; topics jsonb; all_sv uuid[];
begin
  select vai_tro='admin' into qt from public.nhan_su
    where user_id=me and hoat_dong and not phai_doi_mk;
  if qt is null then raise exception 'Hãy đăng nhập bằng tài khoản đang hoạt động và đổi mật khẩu lần đầu.'; end if;
  if a='list' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'ten',b.ten,'tu',b.tu,'den',b.den,'dong',b.dong,
      'role',case when qt then 'admin' else t.role end) order by b.dong,b.tu desc,b.ten),'[]')
      from dot b left join tv t on t.dot=b.id and t.uid=me
      where qt or (t.uid is not null and not b.dong and b.den>=current_date));
  end if;
  if a in ('create','update_term','save_template','templates','close','member','remove','targets','shifts','calendar','signatures','unsign','delete_term','guide') and not qt then
    raise exception 'Chỉ quản trị viên mới được thực hiện thao tác này.';
  end if;
  if a='templates' then
    return (select coalesce(jsonb_agg(jsonb_build_object(
      'id',m.id,'name',m.ten,'bs_count',jsonb_array_length(m.bs),'days',m.so_ngay,
      'disease_count',(select count(*) from jsonb_array_elements(m.diseases) j
        where (j->>'active')::boolean)
    ) order by m.tao_luc desc,m.id),'[]') from mau m);
  end if;
  if a in ('create','update_term') then
    new_name:=trim(regexp_replace(p->>'ten','[[:space:]]+',' ','g'));
    if jsonb_typeof(p->'ten') is distinct from 'string' or length(new_name) not between 1 and 120 then
      raise exception 'Tên đợt cần từ 1 đến 120 ký tự.'; end if;
    begin
      if p->>'tu' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or p->>'den' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
        raise exception 'Ngày bắt đầu hoặc ngày kết thúc không hợp lệ.'; end if;
      first_day:=(p->>'tu')::date; last_day:=(p->>'den')::date;
    exception when invalid_datetime_format or datetime_field_overflow then
      raise exception 'Ngày bắt đầu hoặc ngày kết thúc không hợp lệ.';
    end;
    if first_day is null or last_day is null or last_day<first_day or last_day-first_day>=366 then
      raise exception 'Chọn ngày bắt đầu và ngày kết thúc theo thứ tự, tối đa 366 ngày kể cả hai đầu.'; end if;
  end if;
  if a='create' then
    if nullif(p->>'template_id','') is null then
      -- Chỉ tiêu đang hiện của lần lưu gần nhất đi theo đợt mới.
      insert into dot(ten,tu,den,diseases) values(new_name,first_day,last_day,coalesce((
        select jsonb_agg(j order by ord) from nho,jsonb_array_elements(nho.diseases) with ordinality as i(j,ord)
        where (j->>'active')::boolean),'[]')) returning * into d;
    else
      perform pg_advisory_xact_lock(hashtext('y6-lich-tv'));
      select * into mau_dot from mau where id=(p->>'template_id')::uuid;
      if not found then raise exception 'Không tìm thấy mẫu đã chọn.'; end if;
      insert into dot(ten,tu,den,targets,diseases)
        values(new_name,first_day,last_day,mau_dot.targets,mau_dot.diseases) returning * into d;
      expected:=jsonb_array_length(mau_dot.bs);
      -- Không tái cấp quyền cho người đã khóa, bị xóa hoặc trở thành SV.
      insert into tv(dot,uid,role,nhom,nhoms,tos)
        select d.id,b.uid,'bs',b.nhoms[1],b.nhoms,b.tos
        from jsonb_to_recordset(mau_dot.bs) b(uid uuid,nhoms text[],tos int[])
        join public.nhan_su ns on ns.user_id=b.uid
        where ns.hoat_dong and not ns.y6_sv order by ns.user_id for share of ns;
      get diagnostics copied = row_count;
    end if;
    insert into vet(boi,dot,viec,muc,sau) values(me,d.id,a,d.id,to_jsonb(d) ||
      jsonb_build_object('template_id',mau_dot.id,'bs_count',copied,'skipped',expected-copied));
    return jsonb_build_object('id',d.id,'bs_count',copied,'skipped',expected-copied);
  end if;
  k:=(p->>'dot')::uuid;
  if a='get' then
    select * into d from dot where id=k;
  else
    -- Hai đợt khác nhau cũng không được xếp trùng ca hoặc đổi lẫn vai trò.
    if a in ('member','shifts') then perform pg_advisory_xact_lock(hashtext('y6-lich-tv')); end if;
    select * into d from dot where id=k for update;
  end if;
  if qt then r:='admin'; else select role into r from tv where dot=k and uid=me; end if;
  if d.id is null or r is null or (not qt and (d.dong or current_date>d.den)) then
    raise exception 'Không có quyền truy cập đợt thực tập này.';
  end if;
  if a='get' then
    return (with access_ca as (
      select h.* from ca h where h.dot=k and (qt or (r='bs' and h.bs=me) or (r='sv' and me=any(h.sv)))
    ) select jsonb_build_object(
      'members',coalesce((select jsonb_agg(jsonb_build_object('uid',v.uid,'ten',b.ho_ten,'ma',
        case when r='sv' and v.uid<>me then '' else b.ma_dang_nhap end,
        'nhom',v.nhom,'to',v."to",'role',v.role,'active',b.hoat_dong,
        'nhoms',case when r='sv' then '{}'::text[] else v.nhoms end,
        'tos',case when r='sv' then '{}'::int[] else v.tos end) order by b.ma_dang_nhap)
        from tv v join public.nhan_su b on b.user_id=v.uid where v.dot=k and
        (qt or v.uid=me or exists(select 1 from access_ca h where h.bs=v.uid or (r='bs' and v.uid=any(h.sv))))),'[]'),
      'shifts',coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'ngay',h.ngay,'loai',h.loai,
        'tu',to_char(h.tu,'HH24:MI'),'den',to_char(h.den,'HH24:MI'),'bs',h.bs,
        'sv',case when r='sv' then array[me] else h.sv end,'huy',h.huy,'chung',h.chung) order by h.ngay,h.tu,h.id) from access_ca h),'[]'),
      'attendance',coalesce((select jsonb_agg(case when r='sv' then to_jsonb(b)-'reason' else to_jsonb(b) end) from dd b join access_ca h on h.id=b.shift
        where r<>'sv' or b.sv=me),'[]'),
      'logs',coalesce((select jsonb_agg(to_jsonb(b)-'request_id' order by b.created_at,b.id) from so b join access_ca h on h.id=b.shift
        where r<>'sv' or b.sv=me),'[]'),
      'calendar',coalesce((select jsonb_agg(jsonb_build_object('ngay',i.ngay,'hang',i.hang,'noi_dung',i.noi_dung)
        order by i.ngay,i.hang) from lich i where i.dot=k),'[]'),
      'signs',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'sv',b.sv,'topic',b.topic,'nguoi',b.nguoi,'luc',b.luc)
        order by b.luc,b.id) from chu_ky b where b.dot=k and not b.huy
        and (qt or b.sv=me or exists(select 1 from access_ca h where b.sv=any(h.sv)))),'[]'),
      'guide',(select muc from huong_dan),
      'targets',d.targets,'diseases',d.diseases));
  end if;
  -- Nét ký chỉ trả cho quản trị viên, để sinh viên không lấy lại chữ ký của bác sĩ.
  if a='signatures' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'topic',b.topic,'nguoi',b.nguoi,'luc',b.luc,'net',b.net)
      order by b.luc,b.id),'[]') from chu_ky b where b.dot=k and b.sv=(p->>'sv')::uuid and not b.huy);
  end if;
  -- Đọc cấu hình để lưu mẫu vẫn được phép sau khóa sổ. Không ghi lại vào đợt.
  if a='save_template' then
    new_name:=trim(regexp_replace(p->>'name','[[:space:]]+',' ','g'));
    if jsonb_typeof(p->'name') is distinct from 'string' or length(new_name) not between 1 and 100 then
      raise exception 'Tên mẫu cần từ 1 đến 100 ký tự.'; end if;
    insert into mau(ten,so_ngay,targets,diseases,bs)
      select new_name,d.den-d.tu+1,d.targets,d.diseases,
        coalesce(jsonb_agg(jsonb_build_object('uid',v.uid,'nhoms',v.nhoms,'tos',v.tos) order by v.uid),'[]')
      from tv v where v.dot=k and v.role='bs'
      on conflict do nothing returning * into mau_dot;
    if not found then raise exception 'Tên mẫu đã có, hãy chọn tên khác.'; end if;
    insert into vet(boi,dot,viec,muc,sau) values(me,k,a,mau_dot.id,to_jsonb(mau_dot));
    return jsonb_build_object('id',mau_dot.id,'name',mau_dot.ten);
  end if;
  -- Xóa hẳn cả đợt đã khóa lẫn đang mở. Tài khoản, mẫu và bộ chỉ tiêu ghi nhớ vẫn còn.
  if a='delete_term' then
    if p->>'ten' is distinct from d.ten then raise exception 'Tên đợt gõ vào chưa đúng.'; end if;
    outrow:=jsonb_build_object('sinh_vien',(select count(*) from tv where dot=k and role='sv'),
      'diem_danh',(select count(*) from dd b join ca h on h.id=b.shift where h.dot=k),
      'nhat_ky',(select count(*) from so b join ca h on h.id=b.shift where h.dot=k),
      'chu_ky',(select count(*) from chu_ky b where b.dot=k));
    delete from qr where shift in (select h.id from ca h where h.dot=k);
    delete from dd where shift in (select h.id from ca h where h.dot=k);
    delete from so where shift in (select h.id from ca h where h.dot=k);
    delete from chu_ky b where b.dot=k;
    delete from lich i where i.dot=k;
    delete from ca h where h.dot=k;
    delete from tv t where t.dot=k;
    delete from dot where id=k;
    insert into vet(boi,dot,viec,muc,truoc,sau) values(me,k,a,k,to_jsonb(d),outrow);
    return outrow;
  end if;
  -- Hướng dẫn không thuộc riêng đợt nào nên sửa được cả khi đợt đang xem đã khóa.
  if a='guide' then
    x:=p->'guide';
    if jsonb_typeof(x) is distinct from 'array' or jsonb_array_length(x) not between 1 and 20 then
      raise exception 'Hướng dẫn cần từ 1 đến 20 mục.'; end if;
    if exists(select 1 from jsonb_array_elements(x) j where jsonb_typeof(j->'title') is distinct from 'string'
      or jsonb_typeof(j->'body') is distinct from 'string'
      or length(trim(j->>'title')) not between 1 and 120 or length(trim(j->>'body')) not between 1 and 4000) then
      raise exception 'Mỗi mục cần tiêu đề tối đa 120 ký tự và nội dung tối đa 4000 ký tự.'; end if;
    select jsonb_agg(jsonb_build_object('title',trim(j->>'title'),'body',trim(j->>'body')) order by ord)
      into outrow from jsonb_array_elements(x) with ordinality as i(j,ord);
    select muc into oldrow from huong_dan;
    insert into huong_dan(muc) values(outrow) on conflict(mot) do update set muc=excluded.muc;
    insert into vet(boi,dot,viec,muc,truoc,sau) values(me,k,a,k,oldrow,outrow);
    return '{}';
  end if;
  if d.dong then raise exception 'Đợt thực tập đã chốt.'; end if;

  if a='update_term' then
    oldrow:=jsonb_build_object('ten',d.ten,'tu',d.tu,'den',d.den);
    if p ? 'previous_term' and p->'previous_term' is distinct from oldrow then
      raise exception 'Đợt vừa được sửa, vui lòng tải lại trước khi lưu.'; end if;
    if exists(select 1 from ca h where h.dot=k and not h.huy and h.ngay not between first_day and last_day) then
      raise exception 'Khoảng ngày mới bỏ sót ca đã xếp. Hãy kiểm tra lại lịch của đợt.'; end if;
    if exists(select 1 from lich i where i.dot=k and i.ngay not between first_day and last_day) then
      raise exception 'Khoảng ngày mới bỏ sót ô lịch học hoặc trực đêm đã ghi. Hãy xóa các ô đó trước.'; end if;
    update dot set ten=new_name,tu=first_day,den=last_day where id=k;
    outrow:=jsonb_build_object('ten',new_name,'tu',first_day,'den',last_day);
  elsif a='close' then
    update dot set dong=true where id=k;
    delete from qr where shift in (select id from ca where dot=k);
  elsif a='targets' then
    if (p ? 'previous_targets' and p->'previous_targets' is distinct from d.targets)
      or (p ? 'previous_diseases' and p->'previous_diseases' is distinct from d.diseases) then
      raise exception 'Chỉ tiêu vừa được sửa, vui lòng tải lại trước khi lưu.'; end if;
    x:=coalesce(p->'targets',case when p ? 'diseases' then '{}'::jsonb end);
    if jsonb_typeof(x) is distinct from 'object' or exists(select 1 from jsonb_each(x) j
      where not (d.targets ? j.key) or j.value::text !~ '^(0|[1-9][0-9]{0,2})$'
      or (j.key in ('kham','trinh') and j.value='0'::jsonb)) then raise exception 'Bộ chỉ tiêu không hợp lệ.'; end if;
    topics:=d.diseases;
    if p ? 'diseases' then
      topics:=p->'diseases';
      if jsonb_typeof(topics) is distinct from 'array' or jsonb_array_length(topics) not between 0 and 50 then
        raise exception 'Tối đa 50 chỉ tiêu.'; end if;
      if exists(select 1 from jsonb_array_elements(topics) j
        where jsonb_typeof(j->'id') is distinct from 'string' or j->>'id' !~ '^[a-z][a-z0-9_-]{0,39}$'
          or j->>'id' in ('constructor','prototype','thieu','tuchoi','quatai','thieu_bs')
          or jsonb_typeof(j->'name') is distinct from 'string'
          or length(trim(regexp_replace(j->>'name','[[:space:]]+',' ','g'))) not between 1 and 120
          or jsonb_typeof(j->'active') is distinct from 'boolean'
          or (j ? 'points' and (jsonb_typeof(j->'points') is distinct from 'number'
            or j->>'points' !~ '^(100|[0-9]{1,2}([.][0-9]{1,2})?)$'))
          or (j ? 'bonus' and jsonb_typeof(j->'bonus') is distinct from 'boolean')
          or jsonb_typeof(j->'target') is distinct from 'number'
          or j->>'target' !~ '^(0|[1-9][0-9]{0,2})$') then
        raise exception 'Mỗi chỉ tiêu cần tên 1–120 ký tự, số lượng 0–999 và điểm mỗi lượt 0–100, tối đa hai số lẻ.'; end if;
      -- Ghi đúng các thuộc tính đã biết. bonus là chỉ tiêu cộng điểm, không ghi nghĩa là bắt buộc. points là điểm mỗi lượt của mục cộng điểm. Bảo toàn thứ tự do quản trị viên chọn.
      select coalesce(jsonb_agg(jsonb_build_object('id',j->'id','name',trim(regexp_replace(j->>'name','[[:space:]]+',' ','g')),
        'target',j->'target','active',j->'active')
        ||case when (j->>'bonus')::boolean then '{"bonus":true}'::jsonb
          ||case when (j->>'points')::numeric>0 then jsonb_build_object('points',j->'points') else '{}' end else '{}' end order by ord),'[]')
        into topics from jsonb_array_elements(topics) with ordinality as items(j,ord);
      if (select count(distinct (j->>'id'))<>count(*) or count(distinct lower(j->>'name'))<>count(*)
          from jsonb_array_elements(topics) j) then
        raise exception 'Tên chỉ tiêu bị trùng.'; end if;
      if exists(select 1 from so b join ca h on h.id=b.shift where h.dot=k and b.key<>'short'
          and not exists (select 1 from jsonb_array_elements(topics) j where j->>'id'=b.topic)) then
        raise exception 'Chỉ tiêu đã có nhật ký, hãy ẩn thay vì xóa.'; end if;
      if exists(select 1 from chu_ky b where b.dot=k and not b.huy
          and not exists (select 1 from jsonb_array_elements(topics) j where j->>'id'=b.topic)) then
        raise exception 'Chỉ tiêu đã có chữ ký, hãy ẩn thay vì xóa.'; end if;
    end if;
    oldrow:=jsonb_build_object('targets',d.targets,'diseases',d.diseases);
    update dot set targets=targets||x,diseases=topics where id=k
      returning jsonb_build_object('targets',targets,'diseases',diseases) into outrow;
    if p ? 'diseases' and topics<>'[]' then
      insert into nho(diseases) values(topics) on conflict(mot) do update set diseases=excluded.diseases;
    end if;
  elsif a in ('member','remove') then
    u:=(p->>'uid')::uuid;
    select to_jsonb(t) into oldrow from tv t where dot=k and uid=u;
    if a='remove' then
      if exists(select 1 from ca h where h.dot=k and not h.huy and (h.bs=u or u=any(h.sv)) and not (h.chung
          and not exists(select 1 from dd b where b.shift=h.id and b.sv=u)
          and not exists(select 1 from so b where b.shift=h.id and b.sv=u))) then
        raise exception 'Đã có lịch phân công. Hãy giữ hồ sơ và khóa tài khoản nếu cần.';
      end if;
      if exists(select 1 from chu_ky b where b.dot=k and b.sv=u and not b.huy) then
        raise exception 'Sinh viên đã có chữ ký trong sổ chỉ tiêu. Hãy giữ hồ sơ và khóa tài khoản nếu cần.';
      end if;
      -- Chỉ dọn phân công đã hủy, chưa từng ghi nhận học tập. Bản cũ vẫn nằm trong vet.
      delete from qr where shift in (select h.id from ca h where h.dot=k and h.chung and h.sv=array[u]);
      delete from ca h where h.dot=k and (h.huy or h.chung) and (h.bs=u or h.sv=array[u]);
      update ca h set sv=array_remove(h.sv,u) where h.dot=k and (h.huy or h.chung) and u=any(h.sv);
      delete from tv where dot=k and uid=u;
      if not found then raise exception 'Chưa có thành viên này.'; end if;
    else
      select * into n from public.nhan_su where user_id=u and hoat_dong for update;
      if not found then raise exception 'Tài khoản chưa có hoặc đã bị khóa.'; end if;
      groups_bs:='{}'; teams_bs:='{}';
      if p->>'role'='sv' then
        if n.vai_tro<>'xem' or n.lich or n.ksk<>'' or n.cc<>'' or exists(select 1 from tv where uid=u and role='bs') then
          raise exception 'Không dùng tài khoản có quyền nhân viên làm sinh viên.';
        end if;
        update public.nhan_su set y6_sv=true where user_id=u;
      elsif p->>'role'='bs' and not n.y6_sv then
        if (not (p ? 'nhoms') and jsonb_array_length(oldrow->'nhoms')>1)
          or (not (p ? 'tos') and jsonb_array_length(oldrow->'tos')>0) then
          raise exception 'Bác sĩ có phân công nhiều nhóm hoặc tổ, hãy tải lại trang trước khi sửa.'; end if;
        if p ? 'nhoms' then
          if jsonb_typeof(p->'nhoms') is distinct from 'array' or jsonb_array_length(p->'nhoms')>3 then
            raise exception 'Chọn các nhóm A, B, C.'; end if;
          groups_bs:=array(select jsonb_array_elements_text(p->'nhoms'));
        elsif nullif(p->>'nhom','') is not null then
          groups_bs:=array[p->>'nhom'];
        end if;
        if not groups_bs <@ array['A','B','C'] or
          cardinality(groups_bs)<>(select count(distinct g) from unnest(groups_bs) g) then
          raise exception 'Nhóm hướng dẫn không hợp lệ hoặc bị trùng.'; end if;
        if p ? 'tos' then
          if jsonb_typeof(p->'tos') is distinct from 'array' or jsonb_array_length(p->'tos')>5
            or exists(select 1 from jsonb_array_elements_text(p->'tos') j where j is null or j !~ '^[1-5]$') then
            raise exception 'Chọn các tổ trực từ 1 đến 5.'; end if;
          teams_bs:=array(select jsonb_array_elements_text(p->'tos')::int);
          if cardinality(teams_bs)<>(select count(distinct g) from unnest(teams_bs) g) then
            raise exception 'Tổ trực phụ trách bị trùng.'; end if;
        end if;
      else raise exception 'Tài khoản không phù hợp với vai trò này.'; end if;
      if oldrow is not null and oldrow->>'role' is distinct from p->>'role' then
        raise exception 'Không đổi vai trò của thành viên đã ghi nhận trong đợt.'; end if;
      insert into tv as t(dot,uid,role,nhom,"to",nhoms,tos)
        values(k,u,p->>'role',case when p->>'role'='sv' then p->>'nhom' else groups_bs[1] end,
          case when p->>'role'='sv' then (p->>'to')::int end,groups_bs,teams_bs)
        on conflict(dot,uid) do update set nhom=excluded.nhom,"to"=excluded."to",nhoms=excluded.nhoms,tos=excluded.tos
        returning to_jsonb(t) into outrow;
    end if;

  elsif a='calendar' then
    ky:=p->>'hang'; why:=trim(both E' \n\r\t' from coalesce(p->>'noi_dung',''));
    if ky is null or ky not in ('hoc','dem') or coalesce(p->>'ngay','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Ô lịch không hợp lệ.'; end if;
    first_day:=(p->>'ngay')::date;
    if first_day not between d.tu and d.den then raise exception 'Ngày nằm ngoài đợt thực tập.'; end if;
    if ky='hoc' and why not in ('','benh_an','chuyen_de','thi') then
      raise exception 'Chọn trình bệnh án, trình chuyên đề hoặc thi.'; end if;
    if length(why)>1000 then raise exception 'Danh sách trực đêm tối đa 1000 ký tự.'; end if;
    select to_jsonb(i) into oldrow from lich i where i.dot=k and i.ngay=first_day and i.hang=ky;
    if p ? 'previous' and coalesce(p->>'previous','') is distinct from coalesce(oldrow->>'noi_dung','') then
      raise exception 'Ô này vừa được sửa ở máy khác. Hãy bấm Cập nhật rồi sửa lại.'; end if;
    if why='' then
      delete from lich i where i.dot=k and i.ngay=first_day and i.hang=ky;
    else
      insert into lich as i(dot,ngay,hang,noi_dung) values(k,first_day,ky,why)
        on conflict(dot,ngay,hang) do update set noi_dung=excluded.noi_dung returning to_jsonb(i) into outrow;
    end if;

  elsif a='sign' then
    if r<>'sv' then raise exception 'Chỉ ký trên máy của sinh viên trong đợt.'; end if;
    u:=me; tp:=p->>'topic'; rq:=nullif(p->>'request_id','')::uuid;
    if rq is null then raise exception 'Hãy tải lại trang rồi ký lại.'; end if;
    -- Gửi lại sau lỗi mạng thì không ghi thêm lượt.
    if exists(select 1 from chu_ky b where b.sv=me and b.request_id=rq) then return '{}'; end if;
    if current_date<d.tu then raise exception 'Đợt thực tập chưa bắt đầu.'; end if;
    select j into x from jsonb_array_elements(d.diseases) j where j->>'id'=tp and (j->>'active')::boolean;
    if x is null then raise exception 'Chỉ tiêu không còn trong sổ. Hãy bấm Cập nhật.'; end if;
    new_name:=trim(regexp_replace(p->>'nguoi','[[:space:]]+',' ','g'));
    if jsonb_typeof(p->'nguoi') is distinct from 'string' or length(new_name) not between 2 and 80 then
      raise exception 'Ghi họ tên người ký, từ 2 đến 80 ký tự.'; end if;
    if p->'net' is null or length((p->'net')::text)>24000 then raise exception 'Chữ ký không hợp lệ, hãy ký lại.'; end if;
    if (p->'net')::text !~ '^\[\[(1000|[0-9]{1,3})(, (1000|[0-9]{1,3}))*\](, \[(1000|[0-9]{1,3})(, (1000|[0-9]{1,3}))*\])*\]$' then
      raise exception 'Chữ ký không hợp lệ, hãy ký lại.'; end if;
    if exists(select 1 from jsonb_array_elements(p->'net') j where jsonb_array_length(j)%2<>0)
      or (select sum(jsonb_array_length(j)) from jsonb_array_elements(p->'net') j)<12 then
      raise exception 'Chữ ký quá ngắn, hãy ký lại.'; end if;
    -- Lượt đã duyệt qua nhật ký của bản trước vẫn được tính. Mục theo dõi nhận tối đa 200 lượt.
    if (select count(*) from chu_ky b where b.dot=k and b.sv=me and b.topic=tp and not b.huy)
      +(select count(*) from so b join ca h on h.id=b.shift where h.dot=k and not h.huy and b.sv=me and b.topic=tp
        and b.key='kham' and b.status='approved')>=coalesce(nullif((x->>'target')::int,0),200) then
      raise exception 'Chỉ tiêu này đã đủ số lượng.'; end if;
    insert into chu_ky as b(dot,sv,topic,nguoi,net,request_id) values(k,me,tp,new_name,p->'net',rq)
      returning b.id,to_jsonb(b)-'net' into sid,outrow;
  elsif a='unsign' then
    sid:=(p->>'id')::uuid;
    update chu_ky b set huy=true where b.id=sid and b.dot=k and not b.huy returning b.sv,to_jsonb(b)-'net' into u,outrow;
    if not found then raise exception 'Chữ ký này không còn trong sổ.'; end if;

  elsif a='shifts' then
    if jsonb_typeof(p->'shifts') is distinct from 'array' or jsonb_array_length(p->'shifts') not between 1 and 300 then
      raise exception 'Chọn ít nhất một ca học.'; end if;
    for x in select value from jsonb_array_elements(p->'shifts') loop
      sid:=nullif(x->>'id','')::uuid; oldrow:=null;
      if sid is not null then
        select to_jsonb(h) into oldrow from ca h where h.dot=k and h.id=sid and not h.chung;
        if not found then raise exception 'Ca học không thuộc đợt này.'; end if;
        if exists(select 1 from dd where shift=sid) or exists(select 1 from so where shift=sid) then
          raise exception 'Ca đã có điểm danh hoặc sổ học, không thể thay đổi lịch sử.'; end if;
        delete from qr where shift=sid;
      else sid:=gen_random_uuid(); end if;
      c:=jsonb_populate_record(null::ca,jsonb_build_object('id',sid,'dot',k,'ngay',x->>'ngay','loai',x->>'loai',
        'tu',x->>'tu','den',x->>'den','bs',x->>'bs','sv',x->'sv','huy',coalesce((x->>'huy')::boolean,false),'chung',false));
      if c.ngay not between d.tu and d.den or c.den<=c.tu or
        x->>'tu' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or x->>'den' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
        raise exception 'Ngày hoặc giờ ca học không hợp lệ.'; end if;
      if coalesce(array_ndims(c.sv),0)<>1 or
          (select count(*) from tv v join public.nhan_su b on b.user_id=v.uid
            where v.dot=k and v.uid=any(c.sv) and v.role='sv' and (c.huy or b.hoat_dong))<>cardinality(c.sv)
        or not exists(select 1 from tv v join public.nhan_su b on b.user_id=v.uid where v.dot=k
          and v.uid=c.bs and v.role='bs' and (c.huy or b.hoat_dong)) then
        raise exception 'Cần bác sĩ và sinh viên hợp lệ trong đợt, không lặp sinh viên.'; end if;
      if not c.huy and exists(select 1 from ca h join dot b on b.id=h.dot where h.ngay=c.ngay and h.id<>sid and not h.huy and not h.chung and not b.dong
        and ((h.sv && c.sv and h.loai=c.loai) or (h.tu<c.den and c.tu<h.den and (h.bs=c.bs or h.sv && c.sv)))) then
        raise exception 'Trùng lịch bác sĩ, sinh viên hoặc trùng buổi học của sinh viên ngày %.',to_char(c.ngay,'DD/MM/YYYY'); end if;
      insert into ca select c.* on conflict(id) do update set ngay=c.ngay,loai=c.loai,
        tu=c.tu,den=c.den,bs=c.bs,sv=c.sv,huy=c.huy;
      insert into vet(boi,dot,viec,muc,truoc,sau) values(me,k,a,sid,oldrow,to_jsonb(c));
    end loop;
    return '{}';
  else
    if a in ('open','stop','attend','review') and r='sv' then raise exception 'Chỉ người hướng dẫn được xác nhận.'; end if;
    if a in ('log','scan') and r<>'sv' then raise exception 'Chỉ sinh viên được gửi mục này.'; end if;
    if a='review' then
      select b.* into l from so b join ca h on h.id=b.shift where b.id=(p->>'id')::uuid and h.dot=k;
      sid:=l.shift;
    elsif a in ('open','stop','scan') and nullif(p->>'shift','') is null then
      -- Buổi chung hôm nay. Dòng dot đã khóa nên không lập trùng.
      if a<>'scan' and not qt then raise exception 'Chỉ quản trị viên mở mã điểm danh.'; end if;
      if current_date not between d.tu and d.den then raise exception 'Hôm nay nằm ngoài đợt thực tập.'; end if;
      select h.id into sid from ca h where h.dot=k and h.ngay=current_date and h.chung;
      if a='open' then
        all_sv:=array(select v.uid from tv v join public.nhan_su b on b.user_id=v.uid
          where v.dot=k and v.role='sv' and b.hoat_dong order by b.ma_dang_nhap);
        if sid is null then
          if cardinality(all_sv)=0 then raise exception 'Đợt chưa có sinh viên để điểm danh.'; end if;
          insert into ca(dot,ngay,loai,tu,den,sv,chung) values(k,current_date,'sang','07:00','16:00',all_sv,true)
            returning id into sid;
        else
          update ca h set sv=h.sv||array(select s from unnest(all_sv) s where not s=any(h.sv)) where h.id=sid;
        end if;
      end if;
      if sid is null then raise exception 'Bác sĩ chưa mở mã điểm danh hôm nay.'; end if;
    else sid:=(p->>'shift')::uuid; end if;
    select * into c from ca h where h.id=sid and h.dot=k and not h.huy and
      (qt or (r='bs' and h.bs=me) or (r='sv' and (me=any(h.sv) or (h.chung and a='scan'))));
    if not found then raise exception 'Ca đã hủy hoặc không được phân công.'; end if;
    if c.ngay>current_date then raise exception 'Chưa đến ngày học.'; end if;

    if a in ('open','scan') and c.ngay<>current_date then raise exception 'Chỉ điểm danh QR trong ngày học.'; end if;
    if a='open' then
      tok:=upper(left(gen_random_uuid()::text,8));
      exp:=clock_timestamp()+case when c.chung then interval '20 seconds' else interval '60 seconds' end;
      insert into qr as q(shift,code,expires) values(sid,tok,exp) on conflict(shift) do update set code=tok,expires=exp,
        truoc=case when c.chung then q.code end,truoc_het=least(q.expires,clock_timestamp())+interval '10 seconds';
      return jsonb_build_object('code',tok,'expires',exp,'total',cardinality(c.sv),
        'scanned',(select count(*) from dd where shift=sid and scanned_at is not null));
    elsif a='stop' then
      delete from qr where shift=sid;
    elsif a='scan' then
      u:=me;
      tok:=upper(trim(p->>'code'));
      if not exists(select 1 from qr where shift=sid and (
          (code=tok and expires+case when c.chung then interval '10 seconds' else interval '0' end>clock_timestamp())
          or (truoc=tok and truoc_het>clock_timestamp()))) then
        raise exception 'Mã QR không đúng hoặc đã hết hạn.'; end if;
      -- Sinh viên được thêm vào đợt sau khi mở mã.
      if not me=any(c.sv) then update ca set sv=sv||me where id=sid; end if;
      insert into dd as b(shift,sv,status,scanned_at)
        values(sid,me,case when c.chung then 'present' else 'scanned' end,clock_timestamp())
        on conflict do nothing returning to_jsonb(b) into outrow;
      if not found then raise exception 'Em đã điểm danh buổi này rồi.'; end if;
    elsif a='attend' then
      u:=(p->>'sv')::uuid; stat:=p->>'status'; why:=trim(coalesce(p->>'reason',''));
      if u is null or not u=any(c.sv) or stat is null or stat not in ('present','late','absent','excused') then
        raise exception 'Sai người hoặc trạng thái điểm danh.'; end if;
      select to_jsonb(b) into oldrow from dd b where shift=sid and sv=u;
      -- Lý do do người hướng dẫn tự ghi, có thể để trống.
      if length(why)>200 then raise exception 'Lý do tối đa 200 ký tự.'; end if;
      if stat in ('absent','excused') and exists(select 1 from so where shift=sid and sv=u and status='approved') then
        raise exception 'Đã duyệt sổ cho buổi này, không thể ghi vắng.'; end if;
      insert into dd as b(shift,sv,status,reason) values(sid,u,stat,why)
        on conflict(shift,sv) do update set status=stat,reason=why returning to_jsonb(b) into outrow;

    elsif a='log' then
      u:=me; ky:=p->>'key'; md:=p->>'mode'; tp:=p->>'topic'; rq:=nullif(p->>'request_id','')::uuid;
      if exists(select 1 from dd where shift=sid and sv=u and status in ('absent','excused')) then
        raise exception 'Ca này đã ghi vắng, hãy nhờ bác sĩ đối soát.'; end if;
      -- Không lưu ghi chú tự do, ảnh hay mã bệnh án. Mọi trường do SV gửi đều thuộc danh mục.
      if ky is null or md is null or tp is null
        or (ky<>'short' and coalesce((d.targets->>ky)::int,0)=0)
        or (ky in ('kham','trinh','short') and c.loai<>'sang')
        or (ky='short' and tp not in ('thieu','tuchoi','quatai','thieu_bs'))
        or (ky<>'short' and not exists(select 1 from jsonb_array_elements(d.diseases) j
          where j->>'id'=tp and (j->>'active')::boolean))
        or md not in ('real','sim','observe')
        or (ky in ('kham','short') and md<>'real')
        or (ky in ('lieu','hs','mp') and md<>'sim')
        or (ky in ('ba','cex','trinh','gd','giao','spo2','hohap') and md='sim') then
        raise exception 'Chọn đúng chỉ tiêu và hình thức thực hiện.'; end if;
      if nullif(p->>'id','') is null then
        if rq is not null and exists(select 1 from so where shift=sid and sv=u and request_id=rq) then return '{}'; end if;
        if ky in ('short','giao','mp','cex') and exists(select 1 from so where shift=sid and sv=u and key=ky) then
          raise exception 'Chỉ ghi nhận một mục này mỗi ca học.'; end if;
        insert into so(shift,sv,key,mode,topic,request_id) values(sid,u,ky,md,tp,rq) returning * into l;
      else
        select to_jsonb(b) into oldrow from so b where id=(p->>'id')::uuid and shift=sid and sv=u;
        update so set topic=tp,mode=md,status='pending',version=version+1,feedback=''
          where id=(p->>'id')::uuid and shift=sid and sv=u and key=ky and status='revise'
            and version=(p->>'version')::int returning * into l;
        if not found then raise exception 'Chỉ sửa được mục đã trả lại và đúng phiên bản.'; end if;
      end if;
      outrow:=to_jsonb(l);
    elsif a='review' then
      stat:=p->>'status'; why:=coalesce(p->>'feedback',''); u:=l.sv; oldrow:=to_jsonb(l);
      if stat is null or stat not in ('approved','revise') or (stat='revise' and why='')
        or why not in ('','dat','xemlai','bosung','chua_lam','bu','tot') then
        raise exception 'Chọn kết quả và nhận xét phù hợp.'; end if;
      if stat='approved' and exists(select 1 from dd where shift=sid and sv=u and status in ('absent','excused')) then
        raise exception 'Không duyệt sổ khi sinh viên đã ghi vắng.'; end if;
      update so set status=stat,feedback=why,version=version+1
        where id=l.id and version=(p->>'version')::int and status='pending' returning * into l;
      if not found then raise exception 'Mục đã được xử lý hoặc thay đổi, vui lòng tải lại.'; end if;
      outrow:=to_jsonb(l);
    else raise exception 'Thao tác không hợp lệ.'; end if;
  end if;
  insert into vet(boi,dot,viec,muc,sv,truoc,sau) values(me,k,a,coalesce(l.id,sid,k),u,oldrow,outrow);
  return '{}';
end $$;

-- Tách hàm đặc quyền khỏi schema public. Chỉ authenticated được gọi.
revoke all on function y6_kho.xu_ly(text,jsonb) from public,anon;
grant execute on function y6_kho.xu_ly(text,jsonb) to authenticated;
create or replace function public.y6(p_action text,p_data jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
  select y6_kho.xu_ly(p_action,p_data)
$$;
revoke all on function public.y6(text,jsonb) from public,anon;
grant execute on function public.y6(text,jsonb) to authenticated;
notify pgrst, 'reload schema';
-- Kiểm tra cấu hình, không đọc hồ sơ. Mong đợi true, true, 12, 12, true, false và ngày tại Việt Nam.
select to_regprocedure('public.y6(text,jsonb)') is not null as rpc_y6,
  exists(select 1 from pg_constraint where conrelid='public.nhan_su'::regclass and conname='y6_tach_quyen') as tach_quyen,
  count(*) as so_bang,count(*) filter(where relrowsecurity) as bat_rls,
  has_function_privilege('authenticated','public.y6(text,jsonb)','execute') as dang_nhap,
  has_function_privilege('anon','public.y6(text,jsonb)','execute') as khach,
  (now() at time zone 'Asia/Ho_Chi_Minh')::date as ngay_vn
from pg_class where relnamespace='y6_kho'::regnamespace and relkind='r';
commit;
