-- Thử phân quyền mục Khám sức khỏe trên cơ sở dữ liệu thật mà không để lại gì (cuối cùng raise exception để hủy).
-- Kết quả hiện trong thông báo lỗi "KET QUA: ...". Chạy sau kham-suc-khoe/supabase/thiet-lap.sql.
do $$
declare
  a uuid := gen_random_uuid(); n uuid := gen_random_uuid(); x uuid := gen_random_uuid(); k uuid := gen_random_uuid();
  kq text := ''; c int; id1 uuid; id2 uuid;
begin
  insert into auth.users (id, email, aud, role) values
    (a, 'thu-a@thu.invalid', 'authenticated', 'authenticated'), (n, 'thu-n@thu.invalid', 'authenticated', 'authenticated'),
    (x, 'thu-x@thu.invalid', 'authenticated', 'authenticated'), (k, 'thu-k@thu.invalid', 'authenticated', 'authenticated');
  insert into public.nhan_su (user_id, ho_ten, ma_dang_nhap, vai_tro, ksk) values
    (a, 'Thu A', 'thu-a', 'admin', ''), (n, 'Thu N', 'thu-n', 'xem', 'nhap'), (x, 'Thu X', 'thu-x', 'xep', 'xem'), (k, 'Thu K', 'thu-k', 'xep', '');
  update public.nhan_su set phai_doi_mk = false, lich = (vai_tro = 'xep') where user_id in (a, n, k);
  update public.nhan_su set lich = true where user_id = x;

  -- được nhập
  perform set_config('request.jwt.claims', json_build_object('sub', n, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.kham_suc_khoe (ho_ten, ma_bn, ngay_sinh, ngay_kham, so_phieu) values ('Thu Mot', '99000001', '01/01/2019', '2026-11-02', '990001') returning id into id1;
  kq := kq || 'nhap them: duoc, ma ' || (select ma_bn from public.kham_suc_khoe where id = id1);
  begin insert into public.kham_suc_khoe (ho_ten, ma_bn, ngay_kham) values ('Thu Ma', '99a', '2026-11-03'); kq := kq || ' | ma co chu: DUOC (SAI)';
  exception when check_violation then kq := kq || ' | ma co chu: bi chan'; end;
  begin insert into public.kham_suc_khoe (ho_ten, ngay_kham, so_phieu) values ('Thu Hai', '2026-11-03', '990001'); kq := kq || ' | trung so phieu: DUOC (SAI)';
  exception when unique_violation then kq := kq || ' | trung so phieu: bi chan'; end;
  update public.kham_suc_khoe set ghi_chu = 'sua' where id = id1; get diagnostics c = row_count; kq := kq || ' | nhap sua: ' || c;
  select count(*) into c from public.ksk_thong_ke(2026); kq := kq || ' | thong ke: ' || c || ' thang';
  insert into public.kham_suc_khoe (ho_ten, ngay_kham, so_phieu) values ('Thu Bon', '2026-11-03', '990002') returning id into id2;
  -- từ bản 1.5: người nhập không xếp lịch thì không được xóa
  delete from public.kham_suc_khoe where id = id1; get diagnostics c = row_count; kq := kq || ' | nhap (khong xep) xoa: ' || c;
  reset role;

  -- Xếp lịch và có quyền xem nhưng chưa đổi mật khẩu tạm: không truy cập được hồ sơ.
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if exists (select 1 from public.kham_suc_khoe) or exists (select 1 from public.ksk_thong_ke(2026))
    then raise exception 'SAI: chua doi mat khau van doc duoc KSK'; end if;
  delete from public.kham_suc_khoe where id = id1;
  if found then raise exception 'SAI: chua doi mat khau van xoa duoc KSK'; end if;
  reset role;
  update public.nhan_su set phai_doi_mk = false where user_id = x;
  kq := kq || ' | chua doi mat khau: bi chan';

  -- chỉ xem nhưng là người xếp lịch: được xóa
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.kham_suc_khoe; kq := kq || ' | xem doc: ' || c;
  update public.kham_suc_khoe set ghi_chu = 'x'; get diagnostics c = row_count; kq := kq || ', xem sua: ' || c;
  delete from public.kham_suc_khoe where id = id1; get diagnostics c = row_count; kq := kq || ', xep+xem xoa: ' || c;
  if c <> 1 then raise exception 'SAI: mat quyen xoa sau khi doi mat khau'; end if;
  begin insert into public.kham_suc_khoe (ho_ten, ngay_kham) values ('X', '2026-11-04'); kq := kq || ', xem them: DUOC (SAI)';
  exception when others then kq := kq || ', xem them: bi chan'; end;
  reset role;

  -- không có quyền mục này (dù xếp được lịch tuần)
  perform set_config('request.jwt.claims', json_build_object('sub', k, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.kham_suc_khoe; kq := kq || ' | khong quyen doc: ' || c;
  select count(*) into c from public.ksk_thong_ke(2026); kq := kq || ', thong ke: ' || c;
  delete from public.kham_suc_khoe where id = id2; get diagnostics c = row_count; kq := kq || ', xoa: ' || c;
  reset role;

  -- chưa đăng nhập
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin select count(*) into c from public.kham_suc_khoe; kq := kq || ' | anon doc: ' || c || ' (SAI)';
  exception when others then kq := kq || ' | anon doc: bi chan'; end;
  begin select count(*) into c from public.ksk_thong_ke(2026); kq := kq || ', anon thong ke: ' || c || ' (SAI)';
  exception when others then kq := kq || ', anon thong ke: bi chan'; end;
  reset role;

  -- quản trị viên (ksk để trống vẫn được nhập), người bị khóa
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.kham_suc_khoe where id = id2; get diagnostics c = row_count; kq := kq || ' | admin xoa: ' || c;
  reset role;
  insert into public.kham_suc_khoe (ho_ten, ngay_kham) values ('Thu Ba', '2026-11-05');
  update public.nhan_su set hoat_dong = false where user_id = n;
  perform set_config('request.jwt.claims', json_build_object('sub', n, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.kham_suc_khoe; kq := kq || ' | bi khoa doc: ' || c;
  begin update public.nhan_su set ksk = 'nhap' where user_id = k; kq := kq || ' | tu cap quyen: DUOC (SAI)';
  exception when others then kq := kq || ' | tu cap quyen: bi chan'; end;
  reset role;

  raise exception 'KET QUA: %', kq;
end
$$;
