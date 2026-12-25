-- Thử phân quyền trên cơ sở dữ liệu thật mà không để lại gì: tạo người dùng giả, thử từng vai trò,
-- cuối cùng raise exception để hủy cả giao dịch. Kết quả hiện trong thông báo lỗi "KET QUA: ...".
-- Dán vào SQL Editor rồi Run (sau khi đã chạy thiet-lap.sql).
do $$
declare
  a uuid := gen_random_uuid(); x uuid := gen_random_uuid(); v uuid := gen_random_uuid(); n uuid := gen_random_uuid();
  k uuid := gen_random_uuid();
  ngay date := date_trunc('week', date '2096-01-01')::date;
  kq text := ''; c int; pb int;
begin
  -- Dùng ngày trống, không sửa các tuần và cài đặt thật.
  while exists (select 1 from public.lich_tuan where tuan in (ngay, ngay + 7)) loop
    ngay := ngay + 14;
  end loop;
  insert into auth.users (id, email, aud, role) values
    (k, 'thu-k@thu.invalid', 'authenticated', 'authenticated'),
    (a, 'thu-a@thu.invalid', 'authenticated', 'authenticated'), (x, 'thu-x@thu.invalid', 'authenticated', 'authenticated'),
    (v, 'thu-v@thu.invalid', 'authenticated', 'authenticated'), (n, 'thu-n@thu.invalid', 'authenticated', 'authenticated');
  insert into public.nhan_su (user_id, ho_ten, ma_dang_nhap, vai_tro, lich, phai_doi_mk) values
    (a, 'Thu A', 'thu-a', 'admin', false, false),
    (x, 'Thu X', 'thu-x', 'xep', true, false),
    (v, 'Thu V', 'thu-v', 'xem', true, false);
  insert into public.nhan_su (user_id, ho_ten, ma_dang_nhap, vai_tro, phai_doi_mk) values
    (k, 'Thu K', 'thu-k', 'xem', false);

  -- người xếp lịch: thêm tuần, sửa có điều kiện phiên bản
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.lich_tuan (tuan, du_lieu) values (ngay, '{"thu": 1}');
  insert into public.cai_dat (du_lieu) values ('{"thu": 1}') on conflict (id) do nothing;
  select phien_ban into pb from public.lich_tuan where tuan = ngay;
  kq := kq || 'xep them tuan: phien_ban=' || pb;
  update public.lich_tuan set du_lieu = '{"thu": 2}' where tuan = ngay and phien_ban = 1;
  get diagnostics c = row_count;
  select phien_ban into pb from public.lich_tuan where tuan = ngay;
  if c <> 1 or pb is distinct from 2 then raise exception 'SAI: xep khong sua duoc lich'; end if;
  kq := kq || ' | xep sua (pb=1): ' || c || ' dong, phien_ban=' || pb;
  update public.lich_tuan set du_lieu = '{"thu": 3}' where tuan = ngay and phien_ban = 1;
  get diagnostics c = row_count;
  kq := kq || ' | xep sua pb cu: ' || c || ' dong';
  delete from public.lich_tuan where tuan = ngay;
  get diagnostics c = row_count;
  kq := kq || ' | xep xoa: ' || c;
  begin update public.nhan_su set vai_tro = 'admin' where user_id = x; kq := kq || ' | xep sua nhan_su: DUOC (SAI)';
  exception when others then kq := kq || ' | xep sua nhan_su: bi chan'; end;
  begin insert into public.lich_tuan (tuan, du_lieu) values (ngay + 1, '{}'); kq := kq || ' | ngay khong phai thu 2: DUOC (SAI)';
  exception when others then kq := kq || ' | ngay khong phai thu 2: bi chan'; end;
  reset role;

  -- người chỉ xem
  perform set_config('request.jwt.claims', json_build_object('sub', v, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.lich_tuan; kq := kq || ' | xem doc lich: ' || c;
  select count(*) into c from public.cai_dat; kq := kq || ', cai dat: ' || c;
  select count(*) into c from public.nhan_su; kq := kq || ', nhan_su thay: ' || c;
  if not exists (select 1 from public.lich_tuan where tuan = ngay) or not exists (select 1 from public.cai_dat)
    then raise exception 'SAI: xem khong doc duoc'; end if;
  update public.lich_tuan set du_lieu = '{}' where tuan = ngay;
  get diagnostics c = row_count; kq := kq || ' | xem sua: ' || c || ' dong';
  begin insert into public.lich_tuan (tuan, du_lieu) values (ngay + 7, '{}'); kq := kq || ' | xem them: DUOC (SAI)';
  exception when others then kq := kq || ' | xem them: bi chan'; end;
  begin update public.cai_dat set du_lieu = '{}'; get diagnostics c = row_count; kq := kq || ' | xem sua cai dat: ' || c || ' dong';
  exception when others then kq := kq || ' | xem sua cai dat: bi chan'; end;
  reset role;

  -- Người mới không được tự động xem lịch, nhưng vẫn đọc được thông tin của chính mình.
  perform set_config('request.jwt.claims', json_build_object('sub', k, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not exists (select 1 from public.nhan_su where user_id = k and not lich)
     or exists (select 1 from public.lich_tuan) or exists (select 1 from public.cai_dat)
    then raise exception 'SAI: quyen mac dinh'; end if;
  begin
    update public.nhan_su set lich = true where user_id = k;
    raise exception 'SAI: tu cap quyen';
  exception when insufficient_privilege then null; end;
  reset role;

  -- Kiểm tra cả tài khoản có vai trò xếp lịch cũ nhưng đã bị thu hồi quyền.
  update public.nhan_su set vai_tro = 'xep' where user_id = k;
  set local role authenticated;
  if exists (select 1 from public.lich_tuan) or exists (select 1 from public.cai_dat)
    then raise exception 'SAI: xep khong co quyen van doc duoc'; end if;
  begin
    insert into public.lich_tuan (tuan, du_lieu) values (ngay + 7, '{}');
    raise exception 'SAI: xep khong co quyen van ghi duoc';
  exception when insufficient_privilege then null; end;
  reset role;
  update public.nhan_su set lich = true, phai_doi_mk = true where user_id = k;
  set local role authenticated;
  if exists (select 1 from public.lich_tuan) or exists (select 1 from public.cai_dat)
    then raise exception 'SAI: chua doi mat khau van doc duoc'; end if;
  reset role;
  update public.nhan_su set phai_doi_mk = false where user_id = k;
  set local role authenticated;
  if not exists (select 1 from public.lich_tuan where tuan = ngay) or not exists (select 1 from public.cai_dat)
    then raise exception 'SAI: khong doc duoc sau khi doi mat khau'; end if;
  reset role;
  kq := kq || ' | mac dinh, thu hoi, doi mat khau: DAT';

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
  delete from public.lich_tuan where tuan = ngay;
  get diagnostics c = row_count; kq := kq || ', admin xoa tuan: ' || c;
  reset role;

  -- tài khoản bị khóa
  update public.nhan_su set hoat_dong = false where user_id = x;
  insert into public.lich_tuan (tuan, du_lieu) values (ngay, '{}');
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into c from public.lich_tuan; kq := kq || ' | bi khoa doc lich: ' || c;
  if c <> 0 or exists (select 1 from public.cai_dat) then raise exception 'SAI: bi khoa'; end if;
  reset role;

  raise exception 'KET QUA: %', kq;
end
$$;
