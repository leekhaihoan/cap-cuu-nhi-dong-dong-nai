-- Thử phân quyền công cụ Tính % thời gian chuyên môn trên cơ sở dữ liệu thật mà không để lại gì (cuối cùng raise exception để hủy).
-- Kết quả hiện trong thông báo lỗi "KET QUA: ...". Chạy sau cham-cong/supabase/thiet-lap.sql.
do $$
declare
  a uuid := gen_random_uuid(); d uuid := gen_random_uuid(); s uuid := gen_random_uuid(); k uuid := gen_random_uuid();
  kq text := ''; c int; v int;
begin
  delete from public.cc_quy_tac;   -- bắt đầu như máy chủ chưa có quy tắc (được hoàn lại ở cuối)
  insert into auth.users (id, email, aud, role) values
    (a, 'thu-a@thu.invalid', 'authenticated', 'authenticated'), (d, 'thu-d@thu.invalid', 'authenticated', 'authenticated'),
    (s, 'thu-s@thu.invalid', 'authenticated', 'authenticated'), (k, 'thu-k@thu.invalid', 'authenticated', 'authenticated');
  insert into public.nhan_su (user_id, ho_ten, ma_dang_nhap, vai_tro, cc) values
    (a, 'Thu A', 'thu-a', 'admin', ''), (d, 'Thu D', 'thu-d', 'xem', 'dung'), (s, 'Thu S', 'thu-s', 'xem', 'sua'), (k, 'Thu K', 'thu-k', 'xep', '');
  begin update public.nhan_su set cc = 'xyz' where user_id = k; kq := kq || 'cc sai: DUOC (SAI)';
  exception when check_violation then kq := kq || 'cc sai: bi chan'; end;

  -- chỉ dùng: không được thêm quy tắc (máy chủ còn trống)
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.cc_quy_tac (du_lieu) values ('[]'); kq := kq || ' | dung them: DUOC (SAI)';
  exception when insufficient_privilege then kq := kq || ' | dung them: bi chan'; end;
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
  reset role;

  -- chỉ dùng
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.cc_quy_tac; kq := kq || ' | dung doc: ' || c;
  update public.cc_quy_tac set du_lieu = '[]'; get diagnostics c = row_count; kq := kq || ', dung sua: ' || c;
  begin update public.nhan_su set cc = 'sua' where user_id = d; kq := kq || ', tu cap quyen: DUOC (SAI)';
  exception when others then kq := kq || ', tu cap quyen: bi chan'; end;
  reset role;

  -- không có quyền công cụ này (dù xếp được lịch tuần)
  perform set_config('request.jwt.claims', json_build_object('sub', k, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.cc_quy_tac; kq := kq || ' | khong quyen doc: ' || c;
  update public.cc_quy_tac set du_lieu = '[]'; get diagnostics c = row_count; kq := kq || ', sua: ' || c;
  reset role;

  -- chưa đăng nhập
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin select count(*) into c from public.cc_quy_tac; kq := kq || ' | anon doc: ' || c || ' (SAI)';
  exception when others then kq := kq || ' | anon doc: bi chan'; end;
  reset role;

  -- quản trị viên (cc để trống vẫn được sửa), người bị khóa
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.cc_quy_tac set du_lieu = '[{"ky": "H", "gio": {"L": 8}}]' returning phien_ban into v; kq := kq || ' | admin sua: phien ban ' || v;
  reset role;
  update public.nhan_su set hoat_dong = false where user_id = s;
  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.cc_quy_tac; kq := kq || ' | bi khoa doc: ' || c;
  update public.cc_quy_tac set du_lieu = '[]'; get diagnostics c = row_count; kq := kq || ', bi khoa sua: ' || c;
  reset role;

  raise exception 'KET QUA: %', kq;
end
$$;
