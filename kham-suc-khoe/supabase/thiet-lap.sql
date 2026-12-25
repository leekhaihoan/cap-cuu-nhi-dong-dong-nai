-- Danh sách khám sức khỏe dịch vụ – Khoa Khám bệnh Cấp cứu, Bệnh viện Nhi Đồng Đồng Nai
-- Chạy trong SQL Editor của dự án lich-tuan-cap-cuu SAU lich-tuan/supabase/thiet-lap.sql (dùng chung bảng nhan_su). Chạy lại được.
--
-- Quyền riêng cho mục này: nhan_su.ksk = '' (không), 'xem', 'nhap' (thêm, sửa). Quản trị viên (vai_tro admin) luôn được nhập.
-- Xóa (từ bản 1.5): chỉ quản trị viên và người xếp lịch (vai_tro 'xep') có quyền vào mục này (xem hoặc nhập).
-- Chỉ lưu họ tên, mã người bệnh, ngày sinh, ngày khám + ghi chú + số phiếu (chống nhập trùng); ảnh phiếu không bao giờ gửi lên máy chủ.
-- Từ bản 1.7 trang không dùng địa chỉ nữa (thay bằng mã); cột dia_chi giữ lại cho dữ liệu đã nhập trước đó.

alter table public.nhan_su add column if not exists ksk text not null default '' check (ksk in ('', 'xem', 'nhap'));

create or replace function private.quyen_ksk() returns text
language sql stable security definer set search_path = '' as $$
  select case when vai_tro = 'admin' then 'nhap' else ksk end
  from public.nhan_su where user_id = (select auth.uid()) and hoat_dong and not phai_doi_mk
$$;
revoke all on function private.quyen_ksk() from public;
grant execute on function private.quyen_ksk() to authenticated;

create table if not exists public.kham_suc_khoe (
  id uuid primary key default gen_random_uuid(),
  ho_ten text not null check (length(ho_ten) between 1 and 120),
  ngay_sinh text not null default '' check (length(ngay_sinh) <= 20),
  dia_chi text not null default '' check (length(dia_chi) <= 300),   -- không dùng từ bản 1.7
  ngay_kham date not null,
  ghi_chu text not null default '' check (length(ghi_chu) <= 300),
  so_phieu text check (so_phieu ~ '^[0-9]{1,20}$'),
  tao_luc timestamptz not null default now(),
  tao_boi uuid,
  sua_luc timestamptz,
  sua_boi uuid
);
-- mã người bệnh trên phiếu thu (từ bản 1.7)
alter table public.kham_suc_khoe add column if not exists ma_bn text not null default '' check (ma_bn ~ '^[0-9]{0,20}$');
create unique index if not exists kham_suc_khoe_so_phieu on public.kham_suc_khoe (so_phieu) where so_phieu is not null;
create index if not exists kham_suc_khoe_ngay_kham on public.kham_suc_khoe (ngay_kham);

-- ghi người tạo / người sửa, giờ sửa
create or replace function private.ksk_danh_dau() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.tao_boi := auth.uid(); new.tao_luc := now(); new.sua_luc := null; new.sua_boi := null;
  else new.tao_boi := old.tao_boi; new.tao_luc := old.tao_luc; new.sua_luc := now(); new.sua_boi := auth.uid(); end if;
  return new;
end
$$;
drop trigger if exists ksk_danh_dau on public.kham_suc_khoe;
create trigger ksk_danh_dau before insert or update on public.kham_suc_khoe
  for each row execute function private.ksk_danh_dau();

alter table public.kham_suc_khoe enable row level security;
revoke all on public.kham_suc_khoe from anon, authenticated;
grant select, insert, update, delete on public.kham_suc_khoe to authenticated;
grant all on public.kham_suc_khoe to service_role;

drop policy if exists "xem ksk" on public.kham_suc_khoe;
create policy "xem ksk" on public.kham_suc_khoe for select to authenticated
  using ((select private.quyen_ksk()) in ('xem', 'nhap'));
drop policy if exists "them ksk" on public.kham_suc_khoe;
create policy "them ksk" on public.kham_suc_khoe for insert to authenticated
  with check ((select private.quyen_ksk()) = 'nhap');
drop policy if exists "sua ksk" on public.kham_suc_khoe;
create policy "sua ksk" on public.kham_suc_khoe for update to authenticated
  using ((select private.quyen_ksk()) = 'nhap') with check ((select private.quyen_ksk()) = 'nhap');
drop policy if exists "xoa ksk" on public.kham_suc_khoe;
create policy "xoa ksk" on public.kham_suc_khoe for delete to authenticated
  using ((select private.vai_tro()) in ('admin', 'xep') and (select private.quyen_ksk()) in ('xem', 'nhap'));

-- số ca từng tháng của một năm (bảng thống kê); chạy với quyền người gọi nên RLS vẫn áp dụng
create or replace function public.ksk_thong_ke(p_nam integer) returns table (thang integer, so_ca bigint)
language sql stable security invoker set search_path = '' as $$
  select extract(month from ngay_kham)::integer, count(*)
  from public.kham_suc_khoe
  where ngay_kham >= make_date(p_nam, 1, 1) and ngay_kham < make_date(p_nam + 1, 1, 1)
  group by 1 order by 1
$$;
revoke all on function public.ksk_thong_ke(integer) from public, anon;
grant execute on function public.ksk_thong_ke(integer) to authenticated;
