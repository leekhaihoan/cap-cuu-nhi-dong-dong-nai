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
