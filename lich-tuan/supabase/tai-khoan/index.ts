// Edge Function "tai-khoan": tạo và quản lý tài khoản dùng chung các công cụ của khoa.
//
// Chỉ quản trị viên (nhan_su.vai_tro = 'admin') được tạo, sửa, khóa, xóa tài khoản và đặt lại mật khẩu.
// Ai đã đăng nhập cũng được tự đổi mật khẩu của mình (bắt buộc ở lần đăng nhập đầu).
// Khóa bí mật (service_role / secret) chỉ nằm ở máy chủ Supabase (biến môi trường), không bao giờ tới trình duyệt.
//
// Đăng nhập bằng mã (vd khoa): mã được đổi thành địa chỉ nội bộ khoa@lichcapcuu.invalid.
// Đuôi ".invalid" là tên miền dành riêng, không bao giờ nhận thư, nên không có thư nào bị gửi đi.
//
// Khi triển khai: TẮT "Verify JWT" (hàm tự xác thực người gọi bằng auth.getUser bên dưới).
import { createClient } from "npm:@supabase/supabase-js@2";

const DOMAIN = "lichcapcuu.invalid";
const VAI_TRO = ["xep", "xem"]; // quản trị viên không tạo thêm qua đây
const KSK = ["", "xem", "nhap"]; // quyền ở mục Khám sức khỏe: không / xem / nhập
const CC = ["", "dung", "sua"]; // quyền ở công cụ Tính % thời gian chuyên môn: không / dùng / dùng + sửa quy tắc (từ bản 1.9)

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function traLoi(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
  });
}

// dự án mới có thể chỉ có khóa kiểu mới (SUPABASE_SECRET_KEYS = {"default": "sb_secret_..."})
function khoaBiMat(): string {
  const cu = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (cu) return cu;
  try {
    const moi = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    return moi.default ?? Object.values(moi)[0] ?? "";
  } catch {
    return "";
  }
}

function matKhauYeu(pw: string): string | null {
  if (pw.length < 8) return "Mật khẩu phải có ít nhất 8 ký tự.";
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return "Mật khẩu phải có cả chữ và số.";
  return null;
}

function chu(v: unknown, max: number): string {
  return String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return traLoi(405, { error: "Chỉ nhận yêu cầu POST." });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, khoaBiMat(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return traLoi(400, { error: "Dữ liệu gửi lên không hợp lệ." });
  }
  const viec = String(body.action ?? "");

  // xác thực người gọi bằng chính máy chủ đăng nhập của Supabase
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return traLoi(401, { error: "Chưa đăng nhập." });
  const { data: ai, error: loiAi } = await admin.auth.getUser(token);
  if (loiAi || !ai?.user) return traLoi(401, { error: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." });
  const toi = ai.user;

  // Đọc dòng của người gọi để vẫn cho phép tự đổi mật khẩu khi nâng cấp từ CSDL cũ.
  const { data: cuaToi } = await admin.from("nhan_su").select("*").eq("user_id", toi.id).maybeSingle();
  if (!cuaToi || !cuaToi.hoat_dong) return traLoi(403, { error: "Tài khoản chưa được cấp quyền hoặc đã bị khóa." });

  // ---- ai cũng được: tự đổi mật khẩu ----
  if (viec === "doi-mat-khau") {
    const pw = String(body.password ?? "");
    const yeu = matKhauYeu(pw);
    if (yeu) return traLoi(400, { error: yeu });
    const { error } = await admin.auth.admin.updateUserById(toi.id, { password: pw });
    if (error) return traLoi(400, { error: "Không đổi được mật khẩu: " + error.message });
    const { error: loiCo } = await admin.from("nhan_su").update({ phai_doi_mk: false }).eq("user_id", toi.id);
    if (loiCo) return traLoi(500, { error: "Đã đổi mật khẩu nhưng chưa cập nhật được trạng thái. Hãy báo quản trị viên." });
    return traLoi(200, { ok: true });
  }

  if (cuaToi.phai_doi_mk) return traLoi(403, { error: "Hãy đổi mật khẩu ban đầu trước khi tiếp tục." });
  if (cuaToi.vai_tro !== "admin") return traLoi(403, { error: "Chỉ quản trị viên được quản lý tài khoản." });

  // ---- quản trị viên ----
  const coQuyenLich = typeof cuaToi.lich === "boolean";
  if (viec === "danh-sach") {
    const ds = admin.from("nhan_su");
    const { data: dong, error } = await (coQuyenLich
      ? ds.select("user_id, ho_ten, ma_dang_nhap, vai_tro, lich, ksk, cc, hoat_dong, phai_doi_mk, tao_luc")
      : ds.select("user_id, ho_ten, ma_dang_nhap, vai_tro, ksk, cc, hoat_dong, phai_doi_mk, tao_luc")
    ).order("tao_luc");
    if (error) return traLoi(500, { error: error.message });
    const nguoi = new Map<string, { last_sign_in_at?: string }>();
    for (let trang = 1; trang <= 10; trang++) {
      const { data, error: e } = await admin.auth.admin.listUsers({ page: trang, perPage: 200 });
      if (e || !data) break;
      for (const u of data.users) nguoi.set(u.id, u);
      if (data.users.length < 200) break;
    }
    return traLoi(200, {
      nhan_su: (dong ?? []).map((r) => ({ ...r, dang_nhap_cuoi: nguoi.get(r.user_id)?.last_sign_in_at ?? null })),
    });
  }

  // CSDL cũ cho mọi thành viên xem lịch. Không tạo hoặc đổi quyền lịch khi chưa thể giới hạn.
  if (viec === "tao" || (viec === "sua" && (body.lich !== undefined || body.vai_tro !== undefined))) {
    if (!coQuyenLich) return traLoi(503, { error: "Cần nâng cấp quyền Lịch tuần trên máy chủ trước khi thực hiện." });
    if (body.lich !== undefined && typeof body.lich !== "boolean") {
      return traLoi(400, { error: "Quyền Lịch tuần không hợp lệ." });
    }
  }

  if (viec === "tao") {
    const hoTen = chu(body.ho_ten, 120);
    const ma = chu(body.ma_dang_nhap, 40).toLowerCase();
    const vaiTro = String(body.vai_tro ?? "");
    const lich = body.lich === true;
    if (vaiTro === "xep" && !lich) return traLoi(400, { error: "Cần cấp quyền Lịch tuần để xếp lịch." });
    const ksk = String(body.ksk ?? "");
    if (!KSK.includes(ksk)) return traLoi(400, { error: "Quyền khám sức khỏe không hợp lệ." });
    const cc = String(body.cc ?? "");
    if (!CC.includes(cc)) return traLoi(400, { error: "Quyền tính % chuyên môn không hợp lệ." });
    const pw = String(body.password ?? "");
    if (!hoTen) return traLoi(400, { error: "Thiếu họ tên." });
    if (!/^[a-z0-9._-]{2,40}$/.test(ma)) return traLoi(400, { error: "Mã đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch (2–40 ký tự)." });
    if (!VAI_TRO.includes(vaiTro)) return traLoi(400, { error: "Vai trò không hợp lệ." });
    const yeu = matKhauYeu(pw);
    if (yeu) return traLoi(400, { error: yeu });

    const { data: trung } = await admin.from("nhan_su").select("user_id").ilike("ma_dang_nhap", ma).maybeSingle();
    if (trung) return traLoi(409, { error: "Mã đăng nhập " + ma + " đã có." });

    const { data: moi, error } = await admin.auth.admin.createUser({
      email: ma + "@" + DOMAIN,
      password: pw,
      email_confirm: true,
      user_metadata: { ma_dang_nhap: ma, ho_ten: hoTen },
    });
    if (error || !moi?.user) {
      const m = error?.message ?? "";
      return traLoi(400, { error: /already|registered|exists/i.test(m) ? "Mã đăng nhập " + ma + " đã có." : "Không tạo được tài khoản: " + m });
    }
    const { error: e2 } = await admin.from("nhan_su").insert({
      user_id: moi.user.id, ho_ten: hoTen, ma_dang_nhap: ma, vai_tro: vaiTro, lich, ksk, cc, phai_doi_mk: true,
    });
    if (e2) {
      await admin.auth.admin.deleteUser(moi.user.id); // không để lại tài khoản lửng
      return traLoi(400, { error: "Không lưu được vào danh sách: " + e2.message });
    }
    return traLoi(200, { ok: true, user_id: moi.user.id });
  }

  // các việc dưới đây làm trên tài khoản người khác, không phải quản trị viên
  const userId = String(body.user_id ?? "");
  if (!userId) return traLoi(400, { error: "Thiếu tài khoản." });
  if (userId === toi.id) return traLoi(400, { error: "Không làm việc này trên tài khoản của chính mình." });
  const { data: dich } = await admin.from("nhan_su").select("*").eq("user_id", userId).maybeSingle();
  if (!dich) return traLoi(404, { error: "Không tìm thấy tài khoản." });
  if (dich.vai_tro === "admin") return traLoi(403, { error: "Không sửa tài khoản quản trị qua đây." });

  if (viec === "sua") {
    const sua: Record<string, unknown> = {};
    if (body.ho_ten !== undefined) {
      const hoTen = chu(body.ho_ten, 120);
      if (!hoTen) return traLoi(400, { error: "Thiếu họ tên." });
      sua.ho_ten = hoTen;
    }
    if (body.vai_tro !== undefined) {
      if (!VAI_TRO.includes(String(body.vai_tro))) return traLoi(400, { error: "Vai trò không hợp lệ." });
      sua.vai_tro = String(body.vai_tro);
    }
    if (body.lich !== undefined || body.vai_tro !== undefined) {
      const vaiTro = sua.vai_tro ?? dich.vai_tro;
      const lich = body.lich ?? dich.lich;
      if (vaiTro === "xep" && !lich) return traLoi(400, { error: "Chọn Chỉ xem trước khi bỏ quyền Lịch tuần." });
      sua.vai_tro = vaiTro;
      sua.lich = lich;
    }
    if (body.ksk !== undefined) {
      if (!KSK.includes(String(body.ksk))) return traLoi(400, { error: "Quyền khám sức khỏe không hợp lệ." });
      sua.ksk = String(body.ksk);
    }
    if (body.cc !== undefined) {
      if (!CC.includes(String(body.cc))) return traLoi(400, { error: "Quyền tính % chuyên môn không hợp lệ." });
      sua.cc = String(body.cc);
    }
    if (body.hoat_dong !== undefined) {
      if (typeof body.hoat_dong !== "boolean") return traLoi(400, { error: "Trạng thái tài khoản không hợp lệ." });
      sua.hoat_dong = body.hoat_dong;
    }
    const { data: daSua, error } = await admin.from("nhan_su").update(sua)
      .eq("user_id", userId).neq("vai_tro", "admin").select("user_id").maybeSingle();
    if (error) return traLoi(400, { error: error.message });
    if (!daSua) return traLoi(409, { error: "Tài khoản đã thay đổi. Hãy tải lại danh sách." });
    return traLoi(200, { ok: true });
  }

  if (viec === "dat-lai-mat-khau") {
    const pw = String(body.password ?? "");
    const yeu = matKhauYeu(pw);
    if (yeu) return traLoi(400, { error: yeu });
    // Đánh dấu trước khi phát mật khẩu tạm để tránh cấp quyền nếu việc lưu cờ thất bại.
    const { error: loiCo } = await admin.from("nhan_su").update({ phai_doi_mk: true }).eq("user_id", userId);
    if (loiCo) return traLoi(500, { error: "Chưa thể đánh dấu đổi mật khẩu. Vui lòng thử lại." });
    const { error } = await admin.auth.admin.updateUserById(userId, { password: pw });
    if (error) return traLoi(400, { error: "Không đặt lại được mật khẩu: " + error.message });
    return traLoi(200, { ok: true });
  }

  if (viec === "xoa") {
    const { error } = await admin.auth.admin.deleteUser(userId); // dòng nhan_su tự xóa theo (on delete cascade)
    if (error) return traLoi(400, { error: "Không xóa được: " + error.message });
    return traLoi(200, { ok: true });
  }

  return traLoi(400, { error: "Không rõ thao tác." });
});
