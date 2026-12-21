/* Chạy: node --test v2/functions/lm-tai-khoan/xu-ly.test.mjs
   Dùng kho giả trong bộ nhớ, không gọi mạng, không đụng tài khoản thật. */
import test from "node:test";
import assert from "node:assert/strict";
import { taoXuLy } from "./xu-ly.ts";

const D = "@erp.lammienstudio.com";
function dung({ hongInsert = false } = {}) {
  const users = [["hoan", 1], ["anh", 1], ["xem", 1], ["cu", 0]].map(([t]) => ({ id: t, email: t + D, password: "cu-" + t, created_at: "x" }));
  users.push({ id: "la", email: "ai@noikhac.com", created_at: "x" });
  let mem = [
    { uid: "hoan", email: "hoan" + D, is_owner: true, can_write: true, khoa: false, staff_id: "hoan" },
    { uid: "anh", email: "anh" + D, is_owner: false, can_write: true, khoa: false, staff_id: "anh" },
    { uid: "xem", email: "xem" + D, is_owner: true, can_write: true, khoa: true },
  ];
  const ok = (data) => ({ data, error: null }), hong = (m) => ({ data: null, error: { message: m } });
  const admin = {
    auth: {
      getUser: async (the) => { const u = users.find((x) => "the-" + x.id === the); return u ? ok({ user: u }) : hong("bad jwt"); },
      admin: {
        listUsers: async () => ok({ users: [...users] }),
        getUserById: async (id) => { const u = users.find((x) => x.id === id); return u ? ok({ user: u }) : hong("User not found"); },
        createUser: async (u) => { if (users.some((x) => x.email === u.email)) return hong("A user with this email address has already been registered");
          const n = { id: "moi" + users.length, ...u }; users.push(n); return ok({ user: n }); },
        updateUserById: async (id, p) => { if (p.email && users.some((x) => x.id !== id && x.email === p.email)) return hong("already been registered");
          Object.assign(users.find((x) => x.id === id), p); return ok({}); },
        deleteUser: async (id) => { users.splice(users.findIndex((x) => x.id === id), 1); mem = mem.filter((m) => m.uid !== id); return ok({}); },
      },
    },
    from: () => ({
      select: () => Object.assign(Promise.resolve(ok(mem.map((m) => ({ ...m })))), {
        eq: (_, v) => ({ maybeSingle: async () => ok(mem.find((m) => m.uid === v) ? { ...mem.find((m) => m.uid === v) } : null) }) }),
      insert: async (d) => { if (hongInsert) return hong("hỏng"); mem.push({ khoa: false, ...d }); return ok(null); },
      update: (d) => ({ eq: async (_, v) => { Object.assign(mem.find((m) => m.uid === v), d); return ok(null); } }),
    }),
  };
  const xl = taoXuLy(admin);
  const goi = async (ai, b) => {
    const r = await xl(new Request("http://x", { method: "POST", body: JSON.stringify(b), headers: ai ? { Authorization: "Bearer the-" + ai } : {} }));
    return { ma: r.status, ...(await r.json()) };
  };
  return { goi, xl, users, m: (id) => mem.find((x) => x.uid === id), u: (id) => users.find((x) => x.id === id) };
}

test("chỉ chủ studio đang hoạt động mới dùng được", async () => {
  const k = dung();
  assert.equal((await k.goi(null, { viec: "ds" })).ma, 401);
  assert.equal((await k.goi("ma", { viec: "ds" })).ma, 401);
  assert.equal((await k.goi("anh", { viec: "matkhau", uid: "hoan", matKhau: "12345678x" })).ma, 403);
  assert.equal((await k.goi("cu", { viec: "ds" })).ma, 403);
  assert.equal((await k.goi("xem", { viec: "ds" })).ma, 403, "chủ đã bị khoá");
  assert.equal((await k.goi("hoan", { viec: "ds" })).ma, 200);
  assert.equal((await k.goi("hoan", { viec: "constructor" })).ma, 400);
});
test("danh sách không lộ người ngoài và không có mật khẩu", async () => {
  const r = await dung().goi("hoan", { viec: "ds" });
  assert.deepEqual(r.ds.map((x) => x.uid), ["hoan", "anh", "xem", "cu"]);
  assert.equal(r.ds.find((x) => x.uid === "cu").co_quyen, false);
  assert.ok(!JSON.stringify(r).includes("cu-anh"));
});
test("tạo tài khoản", async () => {
  const k = dung();
  const r = await k.goi("hoan", { viec: "tao", ten: " Tuan ", matKhau: "matkhau9", quyen: "xem", staff_id: "tuan" });
  assert.equal(r.email, "tuan" + D);
  assert.deepEqual([k.m(r.uid).is_owner, k.m(r.uid).can_write, k.m(r.uid).staff_id], [false, false, "tuan"]);
  assert.equal((await k.goi("hoan", { viec: "tao", ten: "tuan", matKhau: "matkhau9", quyen: "xem" })).ma, 409);
  for (const sai of [{ ten: "tuấn" }, { ten: "a@b" }, { matKhau: "ngan" }, { quyen: "sep" }, { quyen: "toString" }])
    assert.equal((await k.goi("hoan", { viec: "tao", ten: "moi", matKhau: "matkhau9", quyen: "xem", ...sai })).ma, 400, JSON.stringify(sai));
});
test("tạo dở dang thì dọn sạch", async () => {
  const k = dung({ hongInsert: true }), n = k.users.length;
  assert.equal((await k.goi("hoan", { viec: "tao", ten: "tuan", matKhau: "matkhau9", quyen: "xem" })).ma, 400);
  assert.equal(k.users.length, n);
});
test("sửa quyền, đổi tên đăng nhập", async () => {
  const k = dung();
  await k.goi("hoan", { viec: "luu", uid: "anh", ten: "danganh", quyen: "xem", staff_id: "", ghi_chu: "x" });
  assert.equal(k.u("anh").email, "danganh" + D);
  assert.deepEqual([k.m("anh").email, k.m("anh").can_write, k.m("anh").staff_id], ["danganh" + D, false, null]);
  assert.equal((await k.goi("hoan", { viec: "luu", uid: "anh", ten: "hoan", quyen: "xem" })).ma, 409);
  assert.equal((await k.goi("hoan", { viec: "luu", uid: "hoan", ten: "hoan", quyen: "ghi" })).ma, 400, "tự bỏ quyền chủ");
});
test("đặt mật khẩu, khoá, mở, xoá", async () => {
  const k = dung(), g = (b) => k.goi("hoan", b);
  await g({ viec: "matkhau", uid: "anh", matKhau: "moimoimoi" });
  assert.equal(k.u("anh").password, "moimoimoi");
  assert.equal((await g({ viec: "matkhau", uid: "la", matKhau: "moimoimoi" })).ma, 404, "không đụng người ngoài studio");
  assert.equal((await g({ viec: "xoa", uid: "anh" })).ma, 400, "chưa khoá");
  assert.equal((await g({ viec: "khoa", uid: "hoan", khoa: true })).ma, 400, "tự khoá");
  await g({ viec: "khoa", uid: "anh", khoa: true });
  assert.equal(k.m("anh").khoa, true); assert.notEqual(k.u("anh").ban_duration, "none");
  await g({ viec: "khoa", uid: "anh", khoa: false });
  assert.equal(k.m("anh").khoa, false); assert.equal(k.u("anh").ban_duration, "none");
  await g({ viec: "khoa", uid: "anh", khoa: true });
  assert.equal((await g({ viec: "xoa", uid: "anh" })).ma, 200);
  assert.equal(k.u("anh"), undefined);
});
test("cho tài khoản cũ vào app", async () => {
  const k = dung();
  assert.equal((await k.goi("hoan", { viec: "cap", uid: "la", matKhau: "matkhau9", quyen: "ghi" })).ma, 403);
  assert.equal((await k.goi("hoan", { viec: "cap", uid: "anh", matKhau: "matkhau9", quyen: "ghi" })).ma, 409);
  assert.equal((await k.goi("hoan", { viec: "cap", uid: "cu", matKhau: "matkhau9", quyen: "ghi" })).ma, 200);
  assert.equal(k.m("cu").can_write, true); assert.equal(k.u("cu").password, "matkhau9");
});
test("trình duyệt hỏi trước thì được trả lời", async () => {
  const r = await dung().xl(new Request("http://x", { method: "OPTIONS" }));
  assert.equal(r.status, 200); assert.ok(r.headers.get("Access-Control-Allow-Headers").includes("authorization"));
});
