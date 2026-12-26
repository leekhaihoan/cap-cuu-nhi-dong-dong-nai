-- v2.4 · Cài sau quyền lịch và Thực tập Y6. Chạy lại giữ nguyên lựa chọn của khoa.
begin;
create schema if not exists khach_kho;
revoke all on schema khach_kho from public, anon, authenticated;
grant usage on schema khach_kho to anon, authenticated;

create table if not exists khach_kho.cau_hinh (
  id boolean primary key default true check (id),
  icd boolean not null default true,
  thuoc boolean not null default true,
  lich boolean not null default false,
  ban integer not null default 1
);
alter table khach_kho.cau_hinh enable row level security;
revoke all on khach_kho.cau_hinh from public, anon, authenticated;
insert into khach_kho.cau_hinh (id) values (true) on conflict (id) do nothing;

-- Khách chỉ nhận lựa chọn công khai và tối đa 7 cặp sáng / chiều của tuần hiện tại.
-- Không trả JSON lịch, ký hiệu, số lượng, danh tính, ghi chú hay dữ liệu các tuần khác.
create or replace function khach_kho.doc() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c khach_kho.cau_hinh%rowtype;
  thu_hai date := date_trunc('week', now() at time zone 'Asia/Ho_Chi_Minh')::date;
  t jsonb; ngay jsonb;
begin
  select * into strict c from khach_kho.cau_hinh where id;
  if c.lich then
    select du_lieu into t from public.lich_tuan where tuan=thu_hai;
    select jsonb_agg(jsonb_build_object(
      'ngay',thu_hai+d,
      'sang',coalesce(t->'le'->>d,'0') not in ('1','true') and exists (
        select 1 from jsonb_each(case when jsonb_typeof(t->'o')='object' then t->'o' else '{}'::jsonb end) as o
        where o.value->d->>'a' in ('TK1','TK2','TK3','PK','PKTT')),
      'chieu',coalesce(t->'le'->>d,'0') not in ('1','true') and exists (
        select 1 from jsonb_each(case when jsonb_typeof(t->'o')='object' then t->'o' else '{}'::jsonb end) as o
        where o.value->d->>'b' in ('TK1','TK2','TK3','PK','PKTT'))
    ) order by d) into ngay from generate_series(0,6) as s(d);
  end if;
  return jsonb_build_object('icd',c.icd,'thuoc',c.thuoc,'lich',c.lich,'ban',c.ban,'ngay',ngay);
end $$;

create or replace function khach_kho.luu(p_icd boolean,p_thuoc boolean,p_lich boolean,p_ban integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.quyen_lich() is distinct from 'admin' then
    raise exception 'Chỉ quản trị viên mới được thay đổi quyền khách.' using errcode='42501';
  end if;
  if p_icd is null or p_thuoc is null or p_lich is null then raise exception 'Thiếu lựa chọn công cụ.'; end if;
  update khach_kho.cau_hinh set icd=p_icd, thuoc=p_thuoc, lich=p_lich, ban=ban+1 where id and ban=p_ban;
  if not found then raise exception 'Quyền khách đã thay đổi. Hãy tải lại trước khi lưu.'; end if;
  return khach_kho.doc();
end $$;

-- Chỉ thay đổi tên hiển thị. Không cho người gọi ghi mã, vai trò hoặc các cờ của quản trị viên.
create or replace function khach_kho.doi_ten(p_uid uuid,p_ten text,p_cu text)
returns text language plpgsql security definer set search_path = '' as $$
declare ten text := btrim(regexp_replace(p_ten, '[[:space:]]+', ' ', 'g'));
begin
  if auth.uid() is null or private.quyen_lich() is distinct from 'admin' then
    raise exception 'Chỉ quản trị viên mới được đổi tên quản trị viên.' using errcode='42501';
  end if;
  if ten is null or length(ten) not between 1 and 120 or ten ~ '[[:cntrl:]]' then
    raise exception 'Tên hiển thị cần từ 1 đến 120 ký tự.';
  end if;
  update public.nhan_su set ho_ten=ten where user_id=p_uid and vai_tro='admin' and ho_ten=p_cu;
  if not found then raise exception 'Tài khoản đã thay đổi. Hãy tải lại trước khi lưu.'; end if;
  return ten;
end $$;

-- Chỉ quản trị viên dùng danh sách này để giải thích nút Xóa. Khóa ngoại vẫn bảo vệ lịch sử
-- nếu hai người thao tác đồng thời hoặc tài khoản được gắn vào đợt sau lúc mở trang.
create or replace function khach_kho.gan_dot() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.quyen_lich() is distinct from 'admin' then
    raise exception 'Chỉ quản trị viên được xem liên kết tài khoản.' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(distinct uid),'[]'::jsonb) from y6_kho.tv);
end $$;

revoke all on function khach_kho.doc(), khach_kho.luu(boolean,boolean,boolean,integer),
  khach_kho.doi_ten(uuid,text,text), khach_kho.gan_dot() from public,anon,authenticated;
grant execute on function khach_kho.doc() to anon,authenticated;
grant execute on function khach_kho.luu(boolean,boolean,boolean,integer),
  khach_kho.doi_ten(uuid,text,text), khach_kho.gan_dot() to authenticated;

create or replace function public.quyen_khach() returns jsonb
language sql stable security invoker set search_path = '' as $$select khach_kho.doc()$$;
create or replace function public.luu_quyen_khach(p_icd boolean,p_thuoc boolean,p_lich boolean,p_ban integer)
returns jsonb language sql security invoker set search_path = '' as $$select khach_kho.luu(p_icd,p_thuoc,p_lich,p_ban)$$;
create or replace function public.doi_ten_quan_tri(p_uid uuid,p_ten text,p_cu text)
returns text language sql security invoker set search_path = '' as $$select khach_kho.doi_ten(p_uid,p_ten,p_cu)$$;
create or replace function public.tai_khoan_y6_gan_dot() returns jsonb
language sql stable security invoker set search_path = '' as $$select khach_kho.gan_dot()$$;

revoke all on function public.quyen_khach(), public.luu_quyen_khach(boolean,boolean,boolean,integer),
  public.doi_ten_quan_tri(uuid,text,text), public.tai_khoan_y6_gan_dot() from public,anon,authenticated;
grant execute on function public.quyen_khach() to anon,authenticated;
grant execute on function public.luu_quyen_khach(boolean,boolean,boolean,integer),
  public.doi_ten_quan_tri(uuid,text,text), public.tai_khoan_y6_gan_dot() to authenticated;
notify pgrst, 'reload schema';
commit;

select public.quyen_khach()-'ngay' as cau_hinh,
  has_function_privilege('anon','public.quyen_khach()','execute') as khach_doc,
  has_function_privilege('anon','public.luu_quyen_khach(boolean,boolean,boolean,integer)','execute') as khach_ghi,
  has_function_privilege('anon','public.doi_ten_quan_tri(uuid,text,text)','execute') as khach_doi_ten;
