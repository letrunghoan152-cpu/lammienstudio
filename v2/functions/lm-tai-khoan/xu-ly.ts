/* Phần xử lý, tách khỏi index.ts để chạy thử được với kho giả (xem xu-ly.test.mjs). */
const DOMAIN = "erp.lammienstudio.com";
const QUYEN: Record<string, { is_owner: boolean; can_write: boolean }> = {
  chu: { is_owner: true, can_write: true },
  ghi: { is_owner: false, can_write: true },
  xem: { is_owner: false, can_write: false },
};
const KHOA_LAU = "876000h"; // khoảng 100 năm, coi như khoá hẳn
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

class Loi extends Error {
  ma: number;
  constructor(thong: string, ma = 400) { super(thong); this.ma = ma; }
}
const tra = (o: unknown, ma = 200) =>
  new Response(JSON.stringify(o), { status: ma, headers: { ...CORS, "Content-Type": "application/json" } });

function docTen(v: unknown) {
  const ten = String(v ?? "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{1,29}$/.test(ten)) {
    throw new Loi("Tên đăng nhập dài 2 đến 30 ký tự, chỉ gồm chữ không dấu, số, dấu chấm hoặc gạch.");
  }
  return ten;
}
function docMatKhau(v: unknown) {
  const mk = String(v ?? "");
  if (mk.length < 8) throw new Loi("Mật khẩu cần ít nhất 8 ký tự.");
  if (new TextEncoder().encode(mk).length > 72) throw new Loi("Mật khẩu dài quá, tối đa 72 ký tự.");
  return mk;
}
function docQuyen(v: unknown) {
  const q = Object.hasOwn(QUYEN, String(v)) ? QUYEN[String(v)] : null;
  if (!q) throw new Loi("Chưa chọn quyền.");
  return q;
}
const docChu = (v: unknown) => String(v ?? "").trim().slice(0, 300) || null;
function kiem(error: { message?: string } | null) {
  if (!error) return;
  const m = String(error.message || error);
  if (/already been registered|already exists/i.test(m)) throw new Loi("Tên đăng nhập này đã có người dùng.", 409);
  if (/weak|pwned|password should/i.test(m)) throw new Loi("Mật khẩu này quá dễ đoán, chọn mật khẩu khác.");
  throw new Loi(m);
}

// deno-lint-ignore no-explicit-any
export function taoXuLy(admin: any) {
  async function moiNguoi() {
    const ra = [];
    for (let trang = 1; ; trang++) {
      const { data, error } = await admin.auth.admin.listUsers({ page: trang, perPage: 200 });
      kiem(error);
      ra.push(...data.users);
      if (data.users.length < 200) return ra;
    }
  }
  async function dong(uid: unknown) {
    const { data, error } = await admin.from("lm_members").select("*").eq("uid", String(uid ?? "")).maybeSingle();
    kiem(error);
    if (!data) throw new Loi("Không tìm thấy tài khoản này. Tải lại trang rồi thử lại.", 404);
    return data;
  }

  // deno-lint-ignore no-explicit-any
  const viec: Record<string, (b: any, toi: any) => Promise<unknown>> = {
    async ds() {
      const { data, error } = await admin.from("lm_members").select("*");
      kiem(error);
      // deno-lint-ignore no-explicit-any
      const theo = new Map(data.map((m: any) => [m.uid, m]));
      return {
        ds: (await moiNguoi())
          .filter((u) => theo.has(u.id) || String(u.email || "").endsWith("@" + DOMAIN))
          .map((u) => {
            // deno-lint-ignore no-explicit-any
            const m: any = theo.get(u.id);
            return {
              uid: u.id, email: u.email, co_quyen: !!m,
              is_owner: !!m?.is_owner, can_write: !!m?.can_write, khoa: !!m?.khoa,
              staff_id: m?.staff_id ?? null, ghi_chu: m?.ghi_chu ?? null,
              tao_luc: u.created_at, vao_luc: u.last_sign_in_at ?? null,
            };
          }),
      };
    },

    async tao(b) {
      const email = docTen(b.ten) + "@" + DOMAIN, password = docMatKhau(b.matKhau), q = docQuyen(b.quyen);
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      kiem(error);
      const uid = data.user.id;
      const them = await admin.from("lm_members").insert(
        { uid, email, ...q, staff_id: docChu(b.staff_id), ghi_chu: docChu(b.ghi_chu) });
      if (them.error) {                       // đừng để lại tài khoản không có quyền
        await admin.auth.admin.deleteUser(uid);
        kiem(them.error);
      }
      return { uid, email };
    },

    /* Cấp quyền cho tài khoản đăng nhập có sẵn nhưng chưa được vào app. Đặt luôn
       mật khẩu mới, vì mật khẩu cũ không rõ ai đang giữ. */
    async cap(b) {
      const password = docMatKhau(b.matKhau), q = docQuyen(b.quyen);
      const { data, error } = await admin.auth.admin.getUserById(String(b.uid ?? ""));
      kiem(error);
      const u = data.user;
      if (!String(u.email || "").endsWith("@" + DOMAIN)) throw new Loi("Tài khoản này không thuộc studio.", 403);
      const co = await admin.from("lm_members").select("uid").eq("uid", u.id).maybeSingle();
      kiem(co.error);
      if (co.data) throw new Loi("Tài khoản này đã có quyền rồi.", 409);
      kiem((await admin.auth.admin.updateUserById(u.id, { password, ban_duration: "none" })).error);
      kiem((await admin.from("lm_members").insert(
        { uid: u.id, email: u.email, ...q, staff_id: docChu(b.staff_id), ghi_chu: docChu(b.ghi_chu) })).error);
      return { uid: u.id, email: u.email };
    },

    async luu(b, toi) {
      const m = await dong(b.uid), q = docQuyen(b.quyen), email = docTen(b.ten) + "@" + DOMAIN;
      if (m.uid === toi.uid && !q.is_owner) throw new Loi("Không tự bỏ quyền chủ studio của chính mình được.");
      if (email !== m.email) {
        kiem((await admin.auth.admin.updateUserById(m.uid, { email, email_confirm: true })).error);
      }
      const { error } = await admin.from("lm_members").update(
        { email, ...q, staff_id: docChu(b.staff_id), ghi_chu: docChu(b.ghi_chu) }).eq("uid", m.uid);
      if (error) {
        if (email !== m.email) await admin.auth.admin.updateUserById(m.uid, { email: m.email, email_confirm: true });
        kiem(error);
      }
      return { uid: m.uid, email };
    },

    async matkhau(b) {
      const m = await dong(b.uid);
      kiem((await admin.auth.admin.updateUserById(m.uid, { password: docMatKhau(b.matKhau) })).error);
      return { uid: m.uid, email: m.email };
    },

    async khoa(b, toi) {
      const m = await dong(b.uid), khoa = b.khoa === true;
      if (m.uid === toi.uid) throw new Loi("Không tự khoá tài khoản của chính mình được.");
      // Khoá ở bảng trước: từ lúc đó máy đang mở sẵn cũng không đọc được dữ liệu nữa.
      kiem((await admin.from("lm_members").update({ khoa }).eq("uid", m.uid)).error);
      const { error } = await admin.auth.admin.updateUserById(m.uid, { ban_duration: khoa ? KHOA_LAU : "none" });
      if (error) {
        if (!khoa) await admin.from("lm_members").update({ khoa: true }).eq("uid", m.uid);
        kiem(error);
      }
      return { uid: m.uid };
    },

    /* Chỉ xoá được tài khoản đã khoá, để không ai xoá nhầm người đang làm việc. */
    async xoa(b, toi) {
      const m = await dong(b.uid);
      if (m.uid === toi.uid) throw new Loi("Không tự xoá tài khoản của chính mình được.");
      if (!m.khoa) throw new Loi("Khoá tài khoản trước rồi mới xoá được.");
      kiem((await admin.auth.admin.deleteUser(m.uid)).error);
      return { uid: m.uid };
    },
  };

  return async function (req: Request): Promise<Response> {
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
    try {
      if (req.method !== "POST") throw new Loi("Chỉ nhận POST.", 405);
      const the = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data } = the ? await admin.auth.getUser(the) : { data: null };
      if (!data?.user) throw new Loi("Phiên đăng nhập đã hết hạn. Tải lại trang rồi đăng nhập lại.", 401);
      const { data: toi, error } = await admin.from("lm_members").select("*").eq("uid", data.user.id).maybeSingle();
      kiem(error);
      if (!toi || !toi.is_owner || toi.khoa) throw new Loi("Chỉ chủ studio mới quản lý được tài khoản.", 403);

      const b = await req.json().catch(() => ({})) || {};
      if (!Object.hasOwn(viec, String(b.viec))) throw new Loi("Không rõ yêu cầu.");
      return tra(await viec[b.viec](b, toi));
    } catch (e) {
      if (e instanceof Loi) return tra({ loi: e.message }, e.ma);
      console.error(e);
      return tra({ loi: "Máy chủ gặp lỗi, thử lại sau ít giây." }, 500);
    }
  };
}
