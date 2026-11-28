-- Thử phân quyền trên cơ sở dữ liệu thật mà không để lại gì: tạo người dùng giả, thử từng vai trò,
-- cuối cùng raise exception để hủy cả giao dịch. Kết quả hiện trong thông báo lỗi "KET QUA: ...".
-- Dán vào SQL Editor rồi Run (sau khi đã chạy thiet-lap.sql).
do $$
declare
  a uuid := gen_random_uuid(); x uuid := gen_random_uuid(); v uuid := gen_random_uuid(); n uuid := gen_random_uuid();
  kq text := ''; c int; pb int;
begin
  insert into auth.users (id, email, aud, role) values
    (a, 'thu-a@thu.invalid', 'authenticated', 'authenticated'), (x, 'thu-x@thu.invalid', 'authenticated', 'authenticated'),
    (v, 'thu-v@thu.invalid', 'authenticated', 'authenticated'), (n, 'thu-n@thu.invalid', 'authenticated', 'authenticated');
  insert into public.nhan_su (user_id, ho_ten, ma_dang_nhap, vai_tro) values
    (a, 'Thu A', 'thu-a', 'admin'), (x, 'Thu X', 'thu-x', 'xep'), (v, 'Thu V', 'thu-v', 'xem');

  -- người xếp lịch: thêm tuần, sửa có điều kiện phiên bản
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.lich_tuan (tuan, du_lieu) values ('2026-11-30', '{"thu": 1}');
  insert into public.cai_dat (du_lieu) values ('{"thu": 1}');
  select phien_ban into pb from public.lich_tuan where tuan = '2026-11-30';
  kq := kq || 'xep them tuan: phien_ban=' || pb;
  update public.lich_tuan set du_lieu = '{"thu": 2}' where tuan = '2026-11-30' and phien_ban = 1;
  get diagnostics c = row_count;
  select phien_ban into pb from public.lich_tuan where tuan = '2026-11-30';
  kq := kq || ' | xep sua (pb=1): ' || c || ' dong, phien_ban=' || pb;
  update public.lich_tuan set du_lieu = '{"thu": 3}' where tuan = '2026-11-30' and phien_ban = 1;
  get diagnostics c = row_count;
  kq := kq || ' | xep sua pb cu: ' || c || ' dong';
  delete from public.lich_tuan where tuan = '2026-11-30';
  get diagnostics c = row_count;
  kq := kq || ' | xep xoa: ' || c;
  begin update public.nhan_su set vai_tro = 'admin' where user_id = x; kq := kq || ' | xep sua nhan_su: DUOC (SAI)';
  exception when others then kq := kq || ' | xep sua nhan_su: bi chan'; end;
  begin insert into public.lich_tuan (tuan, du_lieu) values ('2026-12-01', '{}'); kq := kq || ' | ngay khong phai thu 2: DUOC (SAI)';
  exception when others then kq := kq || ' | ngay khong phai thu 2: bi chan'; end;
  reset role;

  -- người chỉ xem
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.lich_tuan; kq := kq || ' | xem doc lich: ' || c;
  select count(*) into c from public.cai_dat; kq := kq || ', cai dat: ' || c;
  select count(*) into c from public.nhan_su; kq := kq || ', nhan_su thay: ' || c;
  update public.lich_tuan set du_lieu = '{}' where tuan = '2026-11-30';
  get diagnostics c = row_count; kq := kq || ' | xem sua: ' || c || ' dong';
  begin insert into public.lich_tuan (tuan, du_lieu) values ('2026-12-07', '{}'); kq := kq || ' | xem them: DUOC (SAI)';
  exception when others then kq := kq || ' | xem them: bi chan'; end;
  begin update public.cai_dat set du_lieu = '{}'; get diagnostics c = row_count; kq := kq || ' | xem sua cai dat: ' || c || ' dong';
  exception when others then kq := kq || ' | xem sua cai dat: bi chan'; end;
  reset role;

  -- đăng nhập nhưng không thuộc khoa
  perform set_config('request.jwt.claims', json_build_object('sub', n, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.lich_tuan; kq := kq || ' | ngoai khoa doc lich: ' || c;
  select count(*) into c from public.nhan_su; kq := kq || ', nhan_su: ' || c;
  reset role;

  -- chưa đăng nhập
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin select count(*) into c from public.lich_tuan; kq := kq || ' | anon doc lich: ' || c || ' (SAI)';
  exception when others then kq := kq || ' | anon doc lich: bi chan'; end;
  reset role;

  -- quản trị viên
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.nhan_su where ma_dang_nhap like 'thu-%'; kq := kq || ' | admin thay nhan_su: ' || c;
  delete from public.lich_tuan where tuan = '2026-11-30';
  get diagnostics c = row_count; kq := kq || ', admin xoa tuan: ' || c;
  reset role;

  -- tài khoản bị khóa
  update public.nhan_su set hoat_dong = false where user_id = x;
  insert into public.lich_tuan (tuan, du_lieu) values ('2026-11-30', '{}');
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.lich_tuan; kq := kq || ' | bi khoa doc lich: ' || c;
  reset role;

  raise exception 'KET QUA: %', kq;
end
$$;
