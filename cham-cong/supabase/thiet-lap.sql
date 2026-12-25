-- Tính % thời gian chuyên môn – quyền dùng công cụ và quy tắc tính giờ theo ký hiệu (từ bản 1.9)
-- Chạy trong SQL Editor của dự án lich-tuan-cap-cuu SAU lich-tuan/supabase/thiet-lap.sql
-- (dùng chung bảng nhan_su và hàm private.danh_dau_sua). Chạy lại được.
--
-- Quyền riêng cho công cụ này: nhan_su.cc = '' (không vào được), 'dung' (dùng công cụ, xem quy tắc), 'sua' (dùng + sửa quy tắc).
-- Quản trị viên (vai_tro admin) luôn được sửa. Quản trị viên cấp quyền ở mục Quản lý tài khoản.
-- Máy chủ chỉ giữ quy tắc (một dòng). File PDF chấm công và file Excel chỉ được đọc trên máy người dùng, không gửi lên.

alter table public.nhan_su add column if not exists cc text not null default '' check (cc in ('', 'dung', 'sua'));

create or replace function private.quyen_cc() returns text
language sql stable security definer set search_path = '' as $$
  select case when vai_tro = 'admin' then 'sua' else cc end
  from public.nhan_su where user_id = (select auth.uid()) and hoat_dong and not phai_doi_mk
$$;
revoke all on function private.quyen_cc() from public;
grant execute on function private.quyen_cc() to authenticated;

-- du_lieu = [{"ky": "TN, +, Tr", "gio": {"N": 8}}, …]. Chưa có dòng nào thì trang dùng quy tắc mặc định trong cham-cong/tinh.js.
create table if not exists public.cc_quy_tac (
  id text primary key default 'chung' check (id = 'chung'),
  du_lieu jsonb not null check (jsonb_typeof(du_lieu) = 'array' and length(du_lieu::text) <= 65536),
  phien_ban integer not null default 1,
  sua_luc timestamptz not null default now(),
  sua_boi uuid
);
-- mỗi lần lưu tăng phiên bản; trang lưu kèm phien_ban=eq.N nên hai máy cùng sửa không ghi đè nhau
drop trigger if exists danh_dau_sua on public.cc_quy_tac;
create trigger danh_dau_sua before insert or update on public.cc_quy_tac
  for each row execute function private.danh_dau_sua();

alter table public.cc_quy_tac enable row level security;
revoke all on public.cc_quy_tac from anon, authenticated;
grant select, insert, update on public.cc_quy_tac to authenticated;
grant all on public.cc_quy_tac to service_role;

drop policy if exists "doc quy tac cc" on public.cc_quy_tac;
create policy "doc quy tac cc" on public.cc_quy_tac for select to authenticated
  using ((select private.quyen_cc()) in ('dung', 'sua'));
drop policy if exists "them quy tac cc" on public.cc_quy_tac;
create policy "them quy tac cc" on public.cc_quy_tac for insert to authenticated
  with check ((select private.quyen_cc()) = 'sua');
drop policy if exists "sua quy tac cc" on public.cc_quy_tac;
create policy "sua quy tac cc" on public.cc_quy_tac for update to authenticated
  using ((select private.quyen_cc()) = 'sua') with check ((select private.quyen_cc()) = 'sua');

-- Bản 2.0 dùng bảng riêng cho mẫu NĐ 350 để các máy dùng mẫu cũ không ghi đè.
create table if not exists public.cc_quy_tac_moi (
  id text primary key default 'chung' check (id = 'chung'),
  du_lieu jsonb not null check (jsonb_typeof(du_lieu) = 'array' and length(du_lieu::text) <= 65536),
  phien_ban integer not null default 1,
  sua_luc timestamptz not null default now(),
  sua_boi uuid
);
-- mỗi lần lưu tăng phiên bản; trang lưu kèm phien_ban=eq.N nên hai máy cùng sửa không ghi đè nhau
drop trigger if exists danh_dau_sua on public.cc_quy_tac_moi;
create trigger danh_dau_sua before insert or update on public.cc_quy_tac_moi
  for each row execute function private.danh_dau_sua();

alter table public.cc_quy_tac_moi enable row level security;
revoke all on public.cc_quy_tac_moi from anon, authenticated;
grant select, insert, update on public.cc_quy_tac_moi to authenticated;
grant all on public.cc_quy_tac_moi to service_role;

drop policy if exists "doc quy tac cc" on public.cc_quy_tac_moi;
create policy "doc quy tac cc" on public.cc_quy_tac_moi for select to authenticated
  using ((select private.quyen_cc()) in ('dung', 'sua'));
drop policy if exists "them quy tac cc" on public.cc_quy_tac_moi;
create policy "them quy tac cc" on public.cc_quy_tac_moi for insert to authenticated
  with check ((select private.quyen_cc()) = 'sua');
drop policy if exists "sua quy tac cc" on public.cc_quy_tac_moi;
create policy "sua quy tac cc" on public.cc_quy_tac_moi for update to authenticated
  using ((select private.quyen_cc()) = 'sua') with check ((select private.quyen_cc()) = 'sua');

-- BẮT ĐẦU NÂNG CẤP 2.3
-- Máy chủ đã có cả hai bảng chỉ chạy từ đây. Không thay các dòng quy tắc hoặc quyền đang dùng.
begin;
set local lock_timeout = '5s';
create or replace function private.cc_kiem_tra_mo_rong() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  m jsonb := new.du_lieu -> 0 -> 'moRong';
  q jsonb;
  cot text := case when tg_argv[0]='moi' then '^[G-R]$' else '^[G-N]$' end;
  gio text := case when tg_argv[0]='moi' then '^[HJ]$' else '^[HIJKLN]$' end;
begin
  if jsonb_typeof(new.du_lieu) is distinct from 'array' then
    raise exception 'Quy tắc phải là một danh sách.' using errcode='23514';
  end if;
  if exists (select 1 from jsonb_array_elements(new.du_lieu) with ordinality as a(d,i)
             where i>1 and d ? 'moRong') then
    raise exception 'Dữ liệu bổ sung chỉ được đặt ở dòng đầu.';
  end if;
  if m is null then
    if tg_op='UPDATE' and old.du_lieu -> 0 ? 'moRong' then
      raise exception 'Phiên bản cũ thiếu công thức và ngoại lệ. Hãy tải lại trang trước khi sửa.';
    end if;
    return new;
  end if;
  if m->'v' is distinct from '1'::jsonb or jsonb_typeof(m->'tinh') is distinct from 'array'
       or jsonb_typeof(m->'rieng') is distinct from 'array' then
    raise exception 'Sai định dạng công thức hoặc quy tắc riêng.';
  end if;
  for q in select value from jsonb_array_elements(m->'tinh') loop
    if jsonb_typeof(q->'ten') is distinct from 'string' or length(q->>'ten')>150
       or (q->>'ten'<>'' and q->>'ten' !~ '[^[:space:]]')
       or coalesce(q->>'dich','') !~ cot or coalesce(q->>'trai','') !~ cot
       or coalesce(q->>'phep','') not in ('+','-','*','/') then
      raise exception 'Kiểm tra tên, cột và phép tính.';
    end if;
    if q->>'phai'='#' then
      if jsonb_typeof(q->'so') is distinct from 'number' or (q->>'phep'='/' and q->'so'='0'::jsonb) then
        raise exception 'Kiểm tra số nhập và phép chia cho 0.';
      end if;
    elsif coalesce(q->>'phai','') !~ cot then raise exception 'Cột thứ hai không hợp lệ.';
    end if;
  end loop;
  for q in select value from jsonb_array_elements(m->'rieng') loop
    if jsonb_typeof(q->'ten') is distinct from 'string' or length(q->>'ten')>150
       or q->>'ten' !~ '[^[:space:]]' or jsonb_typeof(q->'ky') is distinct from 'string'
       or q->>'ky' !~ '[^,;[:space:]]' or jsonb_typeof(q->'gio') is distinct from 'object'
       or (q ? 'boLe' and jsonb_typeof(q->'boLe')<>'boolean')
       or (q ? 'boT7CN' and jsonb_typeof(q->'boT7CN')<>'boolean') then
      raise exception 'Quy tắc riêng cần họ tên, ký hiệu, giờ và lựa chọn ngày nghỉ hợp lệ.';
    end if;
    if exists (select 1 from jsonb_each(q->'gio') as g(k,v)
               where k !~ gio or jsonb_typeof(v)<>'number' or v<'0'::jsonb or v>'24'::jsonb) then
      raise exception 'Giờ theo ký hiệu phải đúng cột và từ 0 đến 24.';
    end if;
  end loop;
  return new;
end $$;
revoke all on function private.cc_kiem_tra_mo_rong() from public, anon, authenticated;
create or replace trigger cc_kiem_tra_mo_rong before insert or update of du_lieu on public.cc_quy_tac
  for each row execute function private.cc_kiem_tra_mo_rong('cu');
create or replace trigger cc_kiem_tra_mo_rong before insert or update of du_lieu on public.cc_quy_tac_moi
  for each row execute function private.cc_kiem_tra_mo_rong('moi');

-- Chạy kiểm tra với bản ghi giả trong bảng tạm. Không sửa quy tắc thật.
create temporary table cc_thu_23 (du_lieu jsonb) on commit drop;
create trigger cc_thu before insert or update on cc_thu_23
  for each row execute function private.cc_kiem_tra_mo_rong('moi');
do $$
begin
  insert into cc_thu_23 values ('[{"ky":"TN","gio":{"J":8}}]');
  update cc_thu_23 set du_lieu='[{"ky":"TN","gio":{"J":8},"moRong":{"v":1,
    "tinh":[{"dich":"N","trai":"L","phep":"/","phai":"K","ten":""}],
    "rieng":[{"ten":"Test","ky":"TN","gio":{"J":6},"boLe":true}]}}]';
  begin
    update cc_thu_23 set du_lieu='[{"ky":"TN","gio":{"J":8}}]';
    raise exception 'Trang cũ vẫn có thể ghi đè.' using errcode='23514';
  exception when raise_exception then
    if sqlerrm not like 'Phiên bản cũ%' then raise; end if;
  end;
  update cc_thu_23 set du_lieu='[{"ky":"TN","gio":{"J":8},"moRong":{"v":1,"tinh":[],"rieng":[]}}]';
end $$;
select count(*) as so_bang, count(*) filter (where c.relrowsecurity) as bat_rls,
  count(*) filter (where not has_table_privilege('anon',c.oid,'select')) as chan_khach,
  count(*) filter (where t.tgenabled='O') as bao_ve,
  (select phien_ban from public.cc_quy_tac) as ban_cu,
  (select phien_ban from public.cc_quy_tac_moi) as ban_moi
from pg_class c left join pg_trigger t on t.tgrelid=c.oid and t.tgname='cc_kiem_tra_mo_rong'
where c.relnamespace='public'::regnamespace and c.relname in ('cc_quy_tac','cc_quy_tac_moi');
commit;
