-- Thử phân quyền công cụ Tính % thời gian chuyên môn trên cơ sở dữ liệu thật mà không để lại gì (cuối cùng raise exception để hủy).
-- Kết quả hiện trong thông báo lỗi "KET QUA: ...". Chạy sau cham-cong/supabase/thiet-lap.sql.
do $$
declare
  a uuid := gen_random_uuid(); d uuid := gen_random_uuid(); s uuid := gen_random_uuid(); k uuid := gen_random_uuid();
  kq text := ''; c int; v int;
begin
  delete from public.cc_quy_tac;   -- bắt đầu như máy chủ chưa có quy tắc (được hoàn lại ở cuối)
  delete from public.cc_quy_tac_moi;
  insert into auth.users (id, email, aud, role) values
    (a, 'thu-a@thu.invalid', 'authenticated', 'authenticated'), (d, 'thu-d@thu.invalid', 'authenticated', 'authenticated'),
    (s, 'thu-s@thu.invalid', 'authenticated', 'authenticated'), (k, 'thu-k@thu.invalid', 'authenticated', 'authenticated');
  insert into public.nhan_su (user_id, ho_ten, ma_dang_nhap, vai_tro, cc) values
    (a, 'Thu A', 'thu-a', 'admin', ''), (d, 'Thu D', 'thu-d', 'xem', 'dung'), (s, 'Thu S', 'thu-s', 'xem', 'sua'), (k, 'Thu K', 'thu-k', 'xep', '');
  update public.nhan_su set phai_doi_mk = false, lich = (user_id = k) where user_id in (a, d, s, k);
  begin update public.nhan_su set cc = 'xyz' where user_id = k; kq := kq || 'cc sai: DUOC (SAI)';
  exception when check_violation then kq := kq || 'cc sai: bi chan'; end;

  -- chỉ dùng: không được thêm quy tắc (máy chủ còn trống)
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.cc_quy_tac (du_lieu) values ('[]'); kq := kq || ' | dung them: DUOC (SAI)';
  exception when insufficient_privilege then kq := kq || ' | dung them: bi chan'; end;
  begin
    insert into public.cc_quy_tac_moi (du_lieu) values ('[]');
    raise exception 'SAI: dung them quy tac moi';
  exception when insufficient_privilege then null; end;
  reset role;

  -- được sửa quy tắc
  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.cc_quy_tac (du_lieu) values ('[{"ky": "TN", "gio": {"N": 8}}]') returning phien_ban into v;
  kq := kq || ' | sua them: duoc, phien ban ' || v;
  update public.cc_quy_tac set du_lieu = '[{"ky": "TN, +", "gio": {"N": 8}}]' where phien_ban = 1 returning phien_ban into v;
  kq := kq || ' | sua sua: phien ban ' || v;
  update public.cc_quy_tac set du_lieu = '[]' where phien_ban = 1; get diagnostics c = row_count; kq := kq || ', sua theo phien ban cu: ' || c;
  begin update public.cc_quy_tac set du_lieu = '{"ky": 1}'; kq := kq || ' | khong phai mang: DUOC (SAI)';
  exception when check_violation then kq := kq || ' | khong phai mang: bi chan'; end;
  insert into public.cc_quy_tac_moi (du_lieu) values ('[{"ky":"TN","gio":{"K":8}}]') returning phien_ban into v;
  if v is distinct from 1 then raise exception 'SAI: them quy tac moi'; end if;
  update public.cc_quy_tac_moi set du_lieu = '[{"ky":"Tr","gio":{"H":8}}]' where phien_ban = 1 returning phien_ban into v;
  if v is distinct from 2 then raise exception 'SAI: sua quy tac moi'; end if;
  update public.cc_quy_tac_moi set du_lieu = '[]' where phien_ban = 1;
  if found then raise exception 'SAI: ghi de phien ban cu'; end if;
  if not exists (select 1 from public.cc_quy_tac where du_lieu = '[{"ky":"TN, +","gio":{"N":8}}]'::jsonb and phien_ban = 2)
    then raise exception 'SAI: anh huong quy tac cu'; end if;
  begin
    update public.cc_quy_tac_moi set du_lieu = '{}';
    raise exception 'SAI: cho phep du lieu khong phai mang';
  exception when check_violation then null; end;
  reset role;

  -- chỉ dùng
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.cc_quy_tac; kq := kq || ' | dung doc: ' || c;
  update public.cc_quy_tac set du_lieu = '[]'; get diagnostics c = row_count; kq := kq || ', dung sua: ' || c;
  if c <> 0 or not exists (select 1 from public.cc_quy_tac_moi) then raise exception 'SAI: quyen dung'; end if;
  update public.cc_quy_tac_moi set du_lieu = '[]';
  if found then raise exception 'SAI: dung sua quy tac moi'; end if;
  begin update public.nhan_su set cc = 'sua' where user_id = d; kq := kq || ', tu cap quyen: DUOC (SAI)';
  exception when others then kq := kq || ', tu cap quyen: bi chan'; end;
  reset role;

  -- không có quyền công cụ này (dù xếp được lịch tuần)
  perform set_config('request.jwt.claims', json_build_object('sub', k, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.cc_quy_tac; kq := kq || ' | khong quyen doc: ' || c;
  update public.cc_quy_tac set du_lieu = '[]'; get diagnostics c = row_count; kq := kq || ', sua: ' || c;
  if exists (select 1 from public.cc_quy_tac_moi) then raise exception 'SAI: xep doc quy tac moi'; end if;
  update public.cc_quy_tac_moi set du_lieu = '[]';
  if found then raise exception 'SAI: xep sua quy tac moi'; end if;
  reset role;

  -- chưa đăng nhập
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin select count(*) into c from public.cc_quy_tac; kq := kq || ' | anon doc: ' || c || ' (SAI)';
  exception when others then kq := kq || ' | anon doc: bi chan'; end;
  begin
    select count(*) into c from public.cc_quy_tac_moi;
    raise exception 'SAI: anon doc quy tac moi';
  exception when insufficient_privilege then null; end;
  reset role;

  -- quản trị viên (cc để trống vẫn được sửa), người bị khóa
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.cc_quy_tac set du_lieu = '[{"ky": "H", "gio": {"L": 8}}]' returning phien_ban into v; kq := kq || ' | admin sua: phien ban ' || v;
  update public.cc_quy_tac_moi set du_lieu = '[{"ky":"TD","gio":{"H":8}}]' returning phien_ban into v;
  if v is distinct from 3 then raise exception 'SAI: admin sua quy tac moi'; end if;
  reset role;
  update public.nhan_su set phai_doi_mk = true where user_id = s;
  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if exists (select 1 from public.cc_quy_tac) or exists (select 1 from public.cc_quy_tac_moi)
    then raise exception 'SAI: chua doi mat khau van doc duoc'; end if;
  update public.cc_quy_tac_moi set du_lieu = '[]';
  if found then raise exception 'SAI: chua doi mat khau van sua duoc'; end if;
  reset role;
  update public.nhan_su set hoat_dong = false, phai_doi_mk = false where user_id = s;
  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.cc_quy_tac; kq := kq || ' | bi khoa doc: ' || c;
  update public.cc_quy_tac set du_lieu = '[]'; get diagnostics c = row_count; kq := kq || ', bi khoa sua: ' || c;
  if exists (select 1 from public.cc_quy_tac_moi) then raise exception 'SAI: bi khoa van doc duoc'; end if;
  update public.cc_quy_tac_moi set du_lieu = '[]';
  if found then raise exception 'SAI: bi khoa van sua duoc'; end if;
  kq := kq || ' | quy tac moi, chua doi mat khau: DAT';
  reset role;

  raise exception 'KET QUA: %', kq;
end
$$;
