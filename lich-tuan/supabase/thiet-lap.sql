-- Lịch làm việc tuần – Khoa Cấp cứu, Bệnh viện Nhi Đồng Đồng Nai
-- Bảng, phân quyền, trigger trên Supabase. Dán cả file vào SQL Editor của dự án rồi bấm Run. Chạy lại nhiều lần vẫn được.
--
-- Ba vai trò (bảng nhan_su):
--   admin = quản trị: xếp lịch, cài đặt, quản lý tài khoản (qua Edge Function "tai-khoan")
--   xep   = xếp lịch khi lich = true
--   xem   = chỉ xem khi lich = true
-- Tài khoản không có quyền lịch vẫn có thể được cấp quyền công cụ khác.
begin;

create schema if not exists private;

create table if not exists public.nhan_su (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ho_ten text not null check (length(ho_ten) between 1 and 120),
  ma_dang_nhap text not null check (ma_dang_nhap ~ '^[A-Za-z0-9._@-]{2,80}$'),
  vai_tro text not null check (vai_tro in ('admin', 'xep', 'xem')),
  lich boolean not null default false,
  hoat_dong boolean not null default true,
  phai_doi_mk boolean not null default true,
  tao_luc timestamptz not null default now()
);
create unique index if not exists nhan_su_ma_dang_nhap on public.nhan_su (lower(ma_dang_nhap));

-- Chỉ cột vừa thêm mới có mặc định true cho các dòng cũ (kể cả người tạm khóa).
-- Sau lệnh tiếp theo, tài khoản tạo mới không có quyền lịch nếu chưa được cấp.
-- Chạy lại không ghi đè lựa chọn của quản trị viên.
alter table public.nhan_su add column if not exists lich boolean not null default true;
alter table public.nhan_su alter column lich set default false;

-- cài đặt chung: danh sách bác sĩ, nút ký hiệu, khoa, số bác sĩ mỗi buổi (một dòng)
create table if not exists public.cai_dat (
  id text primary key default 'chung' check (id = 'chung'),
  du_lieu jsonb not null,
  phien_ban integer not null default 1,
  sua_luc timestamptz not null default now(),
  sua_boi uuid
);

-- mỗi tuần một dòng, khóa = ngày thứ 2 của tuần
create table if not exists public.lich_tuan (
  tuan date primary key check (extract(isodow from tuan) = 1),
  du_lieu jsonb not null,
  phien_ban integer not null default 1,
  sua_luc timestamptz not null default now(),
  sua_boi uuid
);

-- vai trò của người đang gọi; null = không thuộc khoa hoặc đã bị khóa
create or replace function private.vai_tro() returns text
language sql stable security definer set search_path = '' as $$
  select vai_tro from public.nhan_su where user_id = (select auth.uid()) and hoat_dong
$$;
revoke all on function private.vai_tro() from public;
grant usage on schema private to authenticated;
grant execute on function private.vai_tro() to authenticated;

-- Quyền lịch độc lập với quyền Khám sức khỏe và Chấm công.
-- Giữ private.vai_tro() cho các chính sách riêng của công cụ khác.
create or replace function private.quyen_lich() returns text
language sql stable security definer set search_path = '' as $$
  select vai_tro from public.nhan_su
  where user_id = (select auth.uid()) and hoat_dong and not phai_doi_mk
    and (vai_tro = 'admin' or lich)
$$;
revoke all on function private.quyen_lich() from public;
grant execute on function private.quyen_lich() to authenticated;

-- mỗi lần lưu: tăng phiên bản, ghi giờ và người sửa.
-- Trang lịch lưu kèm điều kiện phien_ban=eq.N: máy nào lưu sau một máy khác sẽ không ghi đè mà được báo tải lại.
create or replace function private.danh_dau_sua() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.phien_ban := old.phien_ban + 1; else new.phien_ban := 1; end if;
  new.sua_luc := now();
  new.sua_boi := auth.uid();
  return new;
end
$$;
drop trigger if exists danh_dau_sua on public.lich_tuan;
create trigger danh_dau_sua before insert or update on public.lich_tuan
  for each row execute function private.danh_dau_sua();
drop trigger if exists danh_dau_sua on public.cai_dat;
create trigger danh_dau_sua before insert or update on public.cai_dat
  for each row execute function private.danh_dau_sua();

alter table public.nhan_su enable row level security;
alter table public.cai_dat enable row level security;
alter table public.lich_tuan enable row level security;

-- quyền qua Data API: chỉ người đã đăng nhập (sau đó RLS lọc tiếp theo vai trò); anon không có quyền gì.
-- nhan_su chỉ được đọc; thêm/sửa/xóa tài khoản đi qua Edge Function "tai-khoan" (khóa service_role ở máy chủ).
revoke all on public.nhan_su, public.cai_dat, public.lich_tuan from anon, authenticated;
grant select on public.nhan_su to authenticated;
grant select, insert, update on public.cai_dat to authenticated;
grant select, insert, update, delete on public.lich_tuan to authenticated;
grant all on public.nhan_su, public.cai_dat, public.lich_tuan to service_role;

drop policy if exists "doc nhan su" on public.nhan_su;
create policy "doc nhan su" on public.nhan_su for select to authenticated
  using (user_id = (select auth.uid()) or (select private.quyen_lich()) = 'admin');

drop policy if exists "doc cai dat" on public.cai_dat;
create policy "doc cai dat" on public.cai_dat for select to authenticated
  using ((select private.quyen_lich()) is not null);
drop policy if exists "them cai dat" on public.cai_dat;
create policy "them cai dat" on public.cai_dat for insert to authenticated
  with check ((select private.quyen_lich()) in ('admin', 'xep'));
drop policy if exists "sua cai dat" on public.cai_dat;
create policy "sua cai dat" on public.cai_dat for update to authenticated
  using ((select private.quyen_lich()) in ('admin', 'xep')) with check ((select private.quyen_lich()) in ('admin', 'xep'));

drop policy if exists "doc lich" on public.lich_tuan;
create policy "doc lich" on public.lich_tuan for select to authenticated
  using ((select private.quyen_lich()) is not null);
drop policy if exists "them lich" on public.lich_tuan;
create policy "them lich" on public.lich_tuan for insert to authenticated
  with check ((select private.quyen_lich()) in ('admin', 'xep'));
drop policy if exists "sua lich" on public.lich_tuan;
create policy "sua lich" on public.lich_tuan for update to authenticated
  using ((select private.quyen_lich()) in ('admin', 'xep')) with check ((select private.quyen_lich()) in ('admin', 'xep'));
drop policy if exists "xoa lich" on public.lich_tuan;
create policy "xoa lich" on public.lich_tuan for delete to authenticated
  using ((select private.quyen_lich()) = 'admin');

commit;

-- ---------------------------------------------------------------------------------------------
-- Quản trị viên đầu tiên (làm một lần): tạo tài khoản ở Authentication → Users → Add user → Create new user
-- (email hoan@lichcapcuu.invalid, mật khẩu tự đặt, đánh dấu Auto Confirm User), rồi chạy:
--
-- insert into public.nhan_su (user_id, ho_ten, ma_dang_nhap, vai_tro, phai_doi_mk)
-- select id, 'BS Hoàn', 'hoan', 'admin', false from auth.users where email = 'hoan@lichcapcuu.invalid'
-- on conflict (user_id) do update set vai_tro = 'admin', hoat_dong = true;
--
-- Các tài khoản khác: quản trị viên tạo trong trang Quản lý tài khoản.
