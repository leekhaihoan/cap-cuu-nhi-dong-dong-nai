-- Nâng cấp từ bản 1.9. Chạy trước khi triển khai hàm tai-khoan và giao diện mới.
-- Không đổi dữ liệu hay các quyền đã cấp. Áp dụng cả bước đổi mật khẩu bắt buộc
-- cho Khám sức khỏe nếu công cụ này đã cài. Chạy tiếp cham-cong/supabase/thiet-lap.sql.
begin;

-- Chỉ cột vừa thêm mới có mặc định true cho các dòng cũ (kể cả người tạm khóa).
-- Sau lệnh tiếp theo, tài khoản tạo mới không có quyền lịch nếu chưa được cấp.
-- Chạy lại không ghi đè lựa chọn của quản trị viên.
alter table public.nhan_su add column if not exists lich boolean not null default true;
alter table public.nhan_su alter column lich set default false;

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

-- Cả chính sách xóa hồ sơ (xếp lịch + quyền khám) đều cần quyen_ksk().
do $cap_nhat$
begin
  if to_regprocedure('private.quyen_ksk()') is not null then
    create or replace function private.quyen_ksk() returns text
    language sql stable security definer set search_path = '' as $$
      select case when vai_tro = 'admin' then 'nhap' else ksk end
      from public.nhan_su where user_id = (select auth.uid()) and hoat_dong and not phai_doi_mk
    $$;
  end if;
end
$cap_nhat$;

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
