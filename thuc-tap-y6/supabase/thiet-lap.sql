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
create table if not exists y6_kho.tv (
  dot uuid references y6_kho.dot, uid uuid references public.nhan_su(user_id),
  role text not null check(role in ('bs','sv')),
  nhom text check (nhom in ('A','B','C')), "to" int check ("to" between 1 and 5),
  primary key(dot,uid),
  check(role<>'sv' or (nhom is not null and "to" is not null))
);
create index if not exists tv_uid on y6_kho.tv(uid);
create table if not exists y6_kho.ca (
  id uuid primary key default gen_random_uuid(), dot uuid not null references y6_kho.dot,
  ngay date not null, loai text not null check(loai in ('sang','truc')),
  tu time not null, den time not null check (den>tu),
  bs uuid not null, sv uuid[] not null check(cardinality(sv)>0), huy boolean not null default false,
  foreign key(dot,bs) references y6_kho.tv(dot,uid)
);
create index if not exists ca_dot on y6_kho.ca(dot,bs);
create index if not exists ca_ngay on y6_kho.ca(ngay) where not huy;
create table if not exists y6_kho.qr (
  shift uuid primary key references y6_kho.ca, code text not null, expires timestamptz not null
);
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
create table if not exists y6_kho.vet (
  luc timestamptz not null default clock_timestamp(), boi uuid not null, dot uuid not null,
  viec text not null, muc uuid, sv uuid, truoc jsonb, sau jsonb
);
alter table y6_kho.dot enable row level security;
alter table y6_kho.tv enable row level security;
alter table y6_kho.ca enable row level security;
alter table y6_kho.qr enable row level security;
alter table y6_kho.dd enable row level security;
alter table y6_kho.so enable row level security;
alter table y6_kho.vet enable row level security;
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
  if a in ('create','close','member','remove','targets','shifts') and not qt then
    raise exception 'Chỉ quản trị viên mới được thực hiện thao tác này.';
  end if;
  if a='create' then
    d.ten:=trim(coalesce(p->>'ten',''));
    if d.ten!~'[^[:space:]]' or length(d.ten)>120 then raise exception 'Tên đợt cần từ 1 đến 120 ký tự.'; end if;
    begin
      d.tu:=(p->>'tu')::date; d.den:=(p->>'den')::date;
    exception when invalid_datetime_format or datetime_field_overflow then
      raise exception 'Ngày bắt đầu hoặc ngày kết thúc không hợp lệ.';
    end;
    if d.tu is null or d.den is null or not isfinite(d.tu) or not isfinite(d.den)
      or d.den<d.tu or d.den-d.tu>=366 then
      raise exception 'Chọn ngày bắt đầu và ngày kết thúc theo thứ tự, tối đa 366 ngày kể cả hai đầu.'; end if;
    insert into dot(ten,tu,den) values(d.ten,d.tu,d.den) returning * into d;
    insert into vet(boi,dot,viec,muc,sau) values(me,d.id,a,d.id,to_jsonb(d));
    return jsonb_build_object('id',d.id);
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
        'nhom',v.nhom,'to',v."to",'role',v.role,'active',b.hoat_dong) order by b.ma_dang_nhap)
        from tv v join public.nhan_su b on b.user_id=v.uid where v.dot=k and
        (qt or v.uid=me or exists(select 1 from access_ca h where h.bs=v.uid or (r='bs' and v.uid=any(h.sv))))),'[]'),
      'shifts',coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'ngay',h.ngay,'loai',h.loai,
        'tu',to_char(h.tu,'HH24:MI'),'den',to_char(h.den,'HH24:MI'),'bs',h.bs,
        'sv',case when r='sv' then array[me] else h.sv end,'huy',h.huy) order by h.ngay,h.tu,h.id) from access_ca h),'[]'),
      'attendance',coalesce((select jsonb_agg(to_jsonb(b)) from dd b join access_ca h on h.id=b.shift
        where r<>'sv' or b.sv=me),'[]'),
      'logs',coalesce((select jsonb_agg(to_jsonb(b)-'request_id' order by b.created_at,b.id) from so b join access_ca h on h.id=b.shift
        where r<>'sv' or b.sv=me),'[]'),
      'targets',d.targets));
  end if;
  if d.dong then raise exception 'Đợt thực tập đã chốt.'; end if;

  if a='close' then
    update dot set dong=true where id=k;
    delete from qr where shift in (select id from ca where dot=k);
  elsif a='targets' then
    x:=p->'targets';
    if jsonb_typeof(x) is distinct from 'object' or exists(select 1 from jsonb_each(x) j
      where not (d.targets ? j.key) or j.value::text !~ '^(0|[1-9][0-9]{0,2})$'
      or (j.key in ('kham','trinh') and j.value='0'::jsonb)) then raise exception 'Bộ chỉ tiêu không hợp lệ.'; end if;
    oldrow:=d.targets;
    update dot set targets=targets||x where id=k returning targets into outrow;
  elsif a in ('member','remove') then
    u:=(p->>'uid')::uuid;
    select to_jsonb(t) into oldrow from tv t where dot=k and uid=u;
    if a='remove' then
      if exists(select 1 from ca h where h.dot=k and not h.huy and (h.bs=u or u=any(h.sv))) then
        raise exception 'Đã có lịch phân công. Hãy giữ hồ sơ và khóa tài khoản nếu cần.';
      end if;
      -- Chỉ dọn phân công đã hủy, chưa từng ghi nhận học tập. Bản cũ vẫn nằm trong vet.
      delete from ca h where h.dot=k and h.huy and (h.bs=u or h.sv=array[u]);
      update ca h set sv=array_remove(h.sv,u) where h.dot=k and h.huy and u=any(h.sv);
      delete from tv where dot=k and uid=u;
      if not found then raise exception 'Chưa có thành viên này.'; end if;
    else
      select * into n from public.nhan_su where user_id=u and hoat_dong for update;
      if not found then raise exception 'Tài khoản chưa có hoặc đã bị khóa.'; end if;
      if p->>'role'='sv' then
        if n.vai_tro<>'xem' or n.lich or n.ksk<>'' or n.cc<>'' or exists(select 1 from tv where uid=u and role='bs') then
          raise exception 'Không dùng tài khoản có quyền nhân viên làm sinh viên.';
        end if;
        update public.nhan_su set y6_sv=true where user_id=u;
      elsif p->>'role'='bs' and not n.y6_sv then null;
      else raise exception 'Tài khoản không phù hợp với vai trò này.'; end if;
      insert into tv as t(dot,uid,role,nhom,"to")
        values(k,u,p->>'role',nullif(p->>'nhom',''),case when p->>'role'='sv' then (p->>'to')::int end)
        on conflict(dot,uid) do update set nhom=excluded.nhom,"to"=excluded."to" returning to_jsonb(t) into outrow;
    end if;

  elsif a='shifts' then
    if jsonb_typeof(p->'shifts') is distinct from 'array' or jsonb_array_length(p->'shifts') not between 1 and 300 then
      raise exception 'Chọn ít nhất một ca học.'; end if;
    for x in select value from jsonb_array_elements(p->'shifts') loop
      sid:=nullif(x->>'id','')::uuid; oldrow:=null;
      if sid is not null then
        select to_jsonb(h) into oldrow from ca h where h.dot=k and h.id=sid;
        if not found then raise exception 'Ca học không thuộc đợt này.'; end if;
        if exists(select 1 from dd where shift=sid) or exists(select 1 from so where shift=sid) then
          raise exception 'Ca đã có điểm danh hoặc sổ học, không thể thay đổi lịch sử.'; end if;
        delete from qr where shift=sid;
      else sid:=gen_random_uuid(); end if;
      c:=jsonb_populate_record(null::ca,jsonb_build_object('id',sid,'dot',k,'ngay',x->>'ngay','loai',x->>'loai',
        'tu',x->>'tu','den',x->>'den','bs',x->>'bs','sv',x->'sv','huy',coalesce((x->>'huy')::boolean,false)));
      if c.ngay not between d.tu and d.den or c.den<=c.tu or
        x->>'tu' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or x->>'den' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
        raise exception 'Ngày hoặc giờ ca học không hợp lệ.'; end if;
      if coalesce(array_ndims(c.sv),0)<>1 or
          (select count(*) from tv v join public.nhan_su b on b.user_id=v.uid
            where v.dot=k and v.uid=any(c.sv) and v.role='sv' and (c.huy or b.hoat_dong))<>cardinality(c.sv)
        or not exists(select 1 from tv v join public.nhan_su b on b.user_id=v.uid where v.dot=k
          and v.uid=c.bs and v.role='bs' and (c.huy or b.hoat_dong)) then
        raise exception 'Cần bác sĩ và sinh viên hợp lệ trong đợt, không lặp sinh viên.'; end if;
      if not c.huy and exists(select 1 from ca h join dot b on b.id=h.dot where h.ngay=c.ngay and h.id<>sid and not h.huy and not b.dong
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
    else sid:=(p->>'shift')::uuid; end if;
    select * into c from ca h where h.id=sid and h.dot=k and not h.huy and
      (qt or (r='bs' and h.bs=me) or (r='sv' and me=any(h.sv)));
    if not found then raise exception 'Ca đã hủy hoặc không được phân công.'; end if;
    if c.ngay>current_date then raise exception 'Chưa đến ngày học.'; end if;

    if a in ('open','scan') and c.ngay<>current_date then raise exception 'Chỉ điểm danh QR trong ngày học.'; end if;
    if a='open' then
      tok:=upper(left(gen_random_uuid()::text,8));
      exp:=clock_timestamp()+interval '60 seconds';
      insert into qr values(sid,tok,exp) on conflict(shift) do update set code=tok,expires=exp;
      return jsonb_build_object('code',tok,'expires',exp);
    elsif a='stop' then
      delete from qr where shift=sid;
    elsif a='scan' then
      u:=me;
      if not exists(select 1 from qr where shift=sid and code=upper(trim(p->>'code')) and expires>clock_timestamp()) then
        raise exception 'Mã QR không đúng hoặc đã hết hạn.'; end if;
      insert into dd as b(shift,sv,status,scanned_at) values(sid,me,'scanned',clock_timestamp())
        on conflict do nothing returning to_jsonb(b) into outrow;
      if not found then raise exception 'Đã có điểm danh cho ca này.'; end if;
    elsif a='attend' then
      u:=(p->>'sv')::uuid; stat:=p->>'status'; why:=trim(coalesce(p->>'reason',''));
      if u is null or not u=any(c.sv) or stat is null or stat not in ('present','late','absent','excused') then
        raise exception 'Sai người hoặc trạng thái điểm danh.'; end if;
      select to_jsonb(b) into oldrow from dd b where shift=sid and sv=u;
      if (oldrow->>'status' is distinct from 'scanned' and why!~'[^[:space:]]') or length(why)>200 then
        raise exception 'Cần lý do khi xác nhận thủ công hoặc đổi kết quả (tối đa 200 ký tự).'; end if;
      if why not in ('','Lỗi mạng, đã đối chiếu tại chỗ','Lỗi thiết bị, đã đối chiếu tại chỗ',
         'Đã xác nhận tại buổi học','Đã đối chiếu sổ điểm danh','Đi muộn đã xác minh',
         'Vắng sau khi đối chiếu','Đã duyệt nghỉ phép','Điều chỉnh sau đối soát') then
        raise exception 'Chọn lý do điểm danh có sẵn trong danh sách.'; end if;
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
        or (ky<>'short' and tp not in ('hohap','tuanhoan','matnuoc','trigiac','sot','chanthuong','khac'))
        or md not in ('real','sim','observe')
        or (ky in ('kham','short') and md<>'real')
        or (ky in ('lieu','hs','mp') and md<>'sim')
        or (ky in ('ba','cex','trinh','gd','giao','spo2','hohap') and md='sim') then
        raise exception 'Chọn đúng chỉ tiêu, loại thực hành và chủ đề của buổi học.'; end if;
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
-- Kiểm tra cấu hình, không đọc hồ sơ. Mong đợi true, true, 7, 7, true, false và ngày tại Việt Nam.
select to_regprocedure('public.y6(text,jsonb)') is not null as rpc_y6,
  exists(select 1 from pg_constraint where conrelid='public.nhan_su'::regclass and conname='y6_tach_quyen') as tach_quyen,
  count(*) as so_bang,count(*) filter(where relrowsecurity) as bat_rls,
  has_function_privilege('authenticated','public.y6(text,jsonb)','execute') as dang_nhap,
  has_function_privilege('anon','public.y6(text,jsonb)','execute') as khach,
  (now() at time zone 'Asia/Ho_Chi_Minh')::date as ngay_vn
from pg_class where relnamespace='y6_kho'::regnamespace and relkind='r';
commit;
