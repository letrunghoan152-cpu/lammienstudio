#!/usr/bin/env node
/* Máy chủ của Lam Miên bản 2.
   Một tệp, không cài gói nào — Node 22 trở lên đã có sẵn node:sqlite.

   Chạy:   node server/lam-mien.mjs serve --port 8787
   Tài khoản:
           node server/lam-mien.mjs them-nguoi hoan --chu
           node server/lam-mien.mjs doi-mat-khau phuong
           node server/lam-mien.mjs nguoi
   Sao lưu: node server/lam-mien.mjs sao-luu

   Dữ liệu nằm trong server/data: lam-mien.db và thư mục tep.
   Chép nguyên thư mục đó đi là xong một bản sao lưu đầy đủ. */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const GOC = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const THUMUC_DATA = path.join(GOC, "server", "data");
const THUMUC_TEP = path.join(THUMUC_DATA, "tep");
const THUMUC_WEB = path.join(GOC, "v2");
const TEP_TOIDA = 20 * 1024 * 1024;        // 20 MB mỗi tệp
const PHIEN_SONG = 30 * 24 * 3600 * 1000;  // phiên đăng nhập sống 30 ngày

fs.mkdirSync(THUMUC_TEP, { recursive: true });

/* ---------------- cơ sở dữ liệu ---------------- */
const db = new DatabaseSync(path.join(THUMUC_DATA, "lam-mien.db"));
db.exec("pragma journal_mode = WAL");
db.exec("pragma foreign_keys = on");
db.exec(`
  create table if not exists docs (
    col text not null, id text not null,
    data text not null,
    updated_at text not null, updated_by text,
    primary key (col, id)
  );
  create index if not exists docs_col on docs(col);

  create table if not exists users (
    uid text primary key, username text unique not null,
    salt text not null, hash text not null,
    is_owner integer not null default 0,
    can_write integer not null default 1,
    staff_id text, created_at text not null
  );

  create table if not exists sessions (
    token text primary key, uid text not null references users(uid) on delete cascade,
    created_at text not null, seen_at text not null
  );

  create table if not exists files (
    id text primary key, mime text, size integer,
    created_at text not null, created_by text
  );
`);

const nowISO = () => new Date().toISOString();
const maMoi = (n = 15) => crypto.randomBytes(n).toString("base64url").slice(0, 20);

/* ---------------- mật khẩu và phiên ---------------- */
const bam = (mk, muoi) => crypto.scryptSync(mk, muoi, 64).toString("hex");
function taoNguoi(username, { chu = false, chiDoc = false, staffId = null } = {}) {
  const co = db.prepare("select uid from users where username = ?").get(username);
  if (co) throw new Error(`Đã có người tên "${username}".`);
  const matkhau = crypto.randomBytes(9).toString("base64url");   // 12 ký tự
  const muoi = crypto.randomBytes(16).toString("hex");
  db.prepare(`insert into users (uid, username, salt, hash, is_owner, can_write, staff_id, created_at)
              values (?,?,?,?,?,?,?,?)`)
    .run(maMoi(), username, muoi, bam(matkhau, muoi), chu ? 1 : 0, chiDoc ? 0 : 1, staffId, nowISO());
  return matkhau;
}
function doiMatKhau(username) {
  const u = db.prepare("select uid from users where username = ?").get(username);
  if (!u) throw new Error(`Không có ai tên "${username}".`);
  const matkhau = crypto.randomBytes(9).toString("base64url");
  const muoi = crypto.randomBytes(16).toString("hex");
  db.prepare("update users set salt = ?, hash = ? where uid = ?").run(muoi, bam(matkhau, muoi), u.uid);
  db.prepare("delete from sessions where uid = ?").run(u.uid);   // đá mọi phiên cũ ra
  return matkhau;
}
function kiemMatKhau(username, matkhau) {
  const u = db.prepare("select * from users where username = ?").get(username);
  if (!u) { bam("khong-co", "muoi-gia"); return null; }          // tốn thời gian như thật, đỡ lộ tên nào có thật
  const thu = Buffer.from(bam(matkhau, u.salt), "hex");
  const that = Buffer.from(u.hash, "hex");
  if (thu.length !== that.length || !crypto.timingSafeEqual(thu, that)) return null;
  return u;
}
function moPhien(uid) {
  const token = crypto.randomBytes(32).toString("base64url");
  db.prepare("insert into sessions (token, uid, created_at, seen_at) values (?,?,?,?)")
    .run(token, uid, nowISO(), nowISO());
  return token;
}
function nguoiCuaPhien(token) {
  if (!token) return null;
  const s = db.prepare("select * from sessions where token = ?").get(token);
  if (!s) return null;
  if (Date.now() - Date.parse(s.created_at) > PHIEN_SONG) {
    db.prepare("delete from sessions where token = ?").run(token); return null;
  }
  db.prepare("update sessions set seen_at = ? where token = ?").run(nowISO(), token);
  return db.prepare("select * from users where uid = ?").get(s.uid) || null;
}

/* ---------------- luồng thay đổi (SSE) ---------------- */
const khach = new Set();
function bao(viec) {
  const goi = `data: ${JSON.stringify(viec)}\n\n`;
  for (const res of khach) { try { res.write(goi); } catch {} }
}
setInterval(() => { for (const res of khach) { try { res.write(": pin\n\n"); } catch {} } }, 25000).unref();

/* ---------------- tiện ích HTTP ---------------- */
const KIEU = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8", ".svg":"image/svg+xml", ".json":"application/json; charset=utf-8",
  ".png":"image/png", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".webp":"image/webp", ".ico":"image/x-icon" };

function json(res, ma, obj, themHeader) {
  res.writeHead(ma, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...themHeader });
  res.end(JSON.stringify(obj));
}
function banh(req) {
  const out = {};
  (req.headers.cookie || "").split(";").forEach((p) => {
    const i = p.indexOf("="); if (i < 0) return;
    out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function docThan(req, toiDa = TEP_TOIDA) {
  return new Promise((xong, hong) => {
    const m = []; let n = 0;
    req.on("data", (c) => {
      n += c.length;
      if (n > toiDa) { hong(new Error("Tệp quá lớn")); req.destroy(); return; }
      m.push(c);
    });
    req.on("end", () => xong(Buffer.concat(m)));
    req.on("error", hong);
  });
}
const antoan = (s) => /^[A-Za-z0-9_-]{1,64}$/.test(String(s || ""));

/* ---------------- máy chủ ---------------- */
function phucVu(port) {
  const sv = http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://x");
    const duong = decodeURIComponent(u.pathname);
    try {
      if (duong.startsWith("/api/")) return await api(req, res, duong, u);
      return tinh(req, res, duong);
    } catch (e) {
      if (!res.headersSent) json(res, 500, { loi: String(e && e.message || e) });
      else try { res.end(); } catch {}
    }
  });
  sv.listen(port, () => {
    const n = db.prepare("select count(*) c from users").get().c;
    console.log(`Lam Miên bản 2 đang chạy ở http://localhost:${port}`);
    console.log(`Dữ liệu: ${THUMUC_DATA}`);
    if (!n) console.log(`\nChưa có tài khoản nào. Mở cửa sổ khác rồi chạy:\n  node server/lam-mien.mjs them-nguoi <tên> --chu\n`);
  });
}

async function api(req, res, duong, u) {
  const toi = nguoiCuaPhien(banh(req).lmsid);
  const guiNguoi = (x) => ({ ten: x.username, laChu: !!x.is_owner, duocGhi: !!x.can_write, nhanSu: x.staff_id || null });

  /* --- đăng nhập, không cần phiên --- */
  if (duong === "/api/login" && req.method === "POST") {
    const b = JSON.parse((await docThan(req, 4096)).toString("utf8") || "{}");
    const x = kiemMatKhau(String(b.ten || "").trim(), String(b.matkhau || ""));
    if (!x) return json(res, 401, { loi: "Sai tài khoản hoặc mật khẩu." });
    const token = moPhien(x.uid);
    const antoanCookie = (req.headers["x-forwarded-proto"] === "https") ? " Secure;" : "";
    return json(res, 200, guiNguoi(x), {
      "set-cookie": `lmsid=${token}; HttpOnly;${antoanCookie} SameSite=Lax; Path=/; Max-Age=${PHIEN_SONG / 1000}`,
    });
  }
  if (duong === "/api/logout" && req.method === "POST") {
    const t = banh(req).lmsid;
    if (t) db.prepare("delete from sessions where token = ?").run(t);
    return json(res, 200, { ok: true }, { "set-cookie": "lmsid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0" });
  }

  /* --- từ đây trở xuống phải đăng nhập --- */
  if (!toi) return json(res, 401, { loi: "Chưa đăng nhập." });
  const phaiGhiDuoc = () => { if (!toi.can_write) { json(res, 403, { loi: "Tài khoản này chỉ được xem." }); return false; } return true; };

  if (duong === "/api/me") return json(res, 200, guiNguoi(toi));

  /* Nạp cả kho một lượt lúc mở app */
  if (duong === "/api/docs" && req.method === "GET") {
    const ds = db.prepare("select col, id, data from docs").all();
    return json(res, 200, { docs: ds.map((d) => ({ col: d.col, id: d.id, data: JSON.parse(d.data) })) });
  }

  /* Ghi và xoá một tài liệu */
  const m = duong.match(/^\/api\/docs\/([^/]+)\/([^/]+)$/);
  if (m) {
    const [, col, id] = m;
    if (!antoan(col) || !antoan(id)) return json(res, 400, { loi: "Tên tài liệu không hợp lệ." });
    if (req.method === "PUT") {
      if (!phaiGhiDuoc()) return;
      const data = JSON.parse((await docThan(req, 2 * 1024 * 1024)).toString("utf8") || "{}");
      db.prepare(`insert into docs (col, id, data, updated_at, updated_by) values (?,?,?,?,?)
                  on conflict(col, id) do update set data = excluded.data,
                    updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
        .run(col, id, JSON.stringify(data), nowISO(), toi.uid);
      bao({ kieu: "dat", col, id, data });
      return json(res, 200, { ok: true });
    }
    if (req.method === "DELETE") {
      if (!phaiGhiDuoc()) return;
      db.prepare("delete from docs where col = ? and id = ?").run(col, id);
      bao({ kieu: "xoa", col, id });
      return json(res, 200, { ok: true });
    }
  }

  /* Luồng thay đổi, để nhiều máy thấy nhau nhập liệu */
  if (duong === "/api/stream") {
    res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform", connection: "keep-alive", "x-accel-buffering": "no" });
    res.write(": chao\n\n");
    khach.add(res);
    req.on("close", () => khach.delete(res));
    return;
  }

  /* Ảnh hoá đơn, logo, mã QR */
  if (duong === "/api/files" && req.method === "POST") {
    if (!phaiGhiDuoc()) return;
    const than = await docThan(req);
    if (!than.length) return json(res, 400, { loi: "Tệp rỗng." });
    const id = maMoi();
    fs.writeFileSync(path.join(THUMUC_TEP, id), than);
    db.prepare("insert into files (id, mime, size, created_at, created_by) values (?,?,?,?,?)")
      .run(id, String(req.headers["content-type"] || "application/octet-stream").slice(0, 100), than.length, nowISO(), toi.uid);
    return json(res, 200, { id });
  }
  const mf = duong.match(/^\/api\/files\/([^/]+)$/);
  if (mf) {
    const id = mf[1];
    if (!antoan(id)) return json(res, 400, { loi: "Mã tệp không hợp lệ." });
    const row = db.prepare("select * from files where id = ?").get(id);
    const noi = path.join(THUMUC_TEP, id);
    if (req.method === "GET") {
      if (!row || !fs.existsSync(noi)) return json(res, 404, { loi: "Không có tệp này." });
      res.writeHead(200, { "content-type": row.mime || "application/octet-stream",
        "content-length": row.size, "cache-control": "private, max-age=31536000, immutable" });
      return fs.createReadStream(noi).pipe(res);
    }
    if (req.method === "DELETE") {
      if (!phaiGhiDuoc()) return;
      try { fs.unlinkSync(noi); } catch {}
      db.prepare("delete from files where id = ?").run(id);
      return json(res, 200, { ok: true });
    }
  }
  return json(res, 404, { loi: "Không có đường dẫn này." });
}

/* Phục vụ luôn giao diện trong v2, để app và dữ liệu cùng một địa chỉ, khỏi vướng CORS */
function tinh(req, res, duong) {
  let p = duong === "/" ? "/index.html" : duong;
  const noi = path.join(THUMUC_WEB, p);
  if (!noi.startsWith(THUMUC_WEB + path.sep)) { res.writeHead(403); return res.end("Không được phép"); }
  if (!fs.existsSync(noi) || fs.statSync(noi).isDirectory()) {
    const chiMuc = path.join(noi, "index.html");
    if (fs.existsSync(chiMuc)) return guiTep(res, chiMuc);
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }); return res.end("Không tìm thấy");
  }
  return guiTep(res, noi);
}
function guiTep(res, noi) {
  const kieu = KIEU[path.extname(noi).toLowerCase()] || "application/octet-stream";
  // HTML và mã nguồn phải luôn mới, ảnh thì cho nhớ lâu
  const nho = /\.(html|js|css)$/i.test(noi) ? "no-cache, must-revalidate" : "public, max-age=3600";
  res.writeHead(200, { "content-type": kieu, "cache-control": nho });
  fs.createReadStream(noi).pipe(res);
}

/* ---------------- dòng lệnh ---------------- */
const [, , lenh, ...dsArg] = process.argv;
const co = (c) => dsArg.includes(c);
const soSau = (c, mac) => { const i = dsArg.indexOf(c); return i >= 0 && dsArg[i + 1] ? Number(dsArg[i + 1]) : mac; };

try {
  if (lenh === "serve" || !lenh) {
    phucVu(soSau("--port", Number(process.env.PORT) || 8787));
  } else if (lenh === "them-nguoi") {
    const ten = dsArg.find((a) => !a.startsWith("--"));
    if (!ten) throw new Error("Thiếu tên. VD: them-nguoi hoan --chu");
    const i = dsArg.indexOf("--nhan-su");
    const mk = taoNguoi(ten, { chu: co("--chu"), chiDoc: co("--chi-doc"),
                               staffId: i >= 0 ? dsArg[i + 1] : null });
    console.log(`\nĐã tạo "${ten}"${co("--chu") ? " (chủ studio)" : ""}${co("--chi-doc") ? " (chỉ xem)" : ""}.`);
    console.log(`Mật khẩu: ${mk}`);
    console.log(`Chép đưa cho người ta ngay — mật khẩu này không hiện lại lần nào nữa.\n`);
  } else if (lenh === "gan-nhan-su") {
    const [ten, ns] = dsArg.filter((a) => !a.startsWith("--"));
    if (!ten || !ns) throw new Error("Cần tên tài khoản và mã nhân sự. VD: gan-nhan-su phuong phuong");
    const kq = db.prepare("update users set staff_id = ? where username = ?").run(ns, ten);
    if (!kq.changes) throw new Error(`Không có ai tên "${ten}".`);
    console.log(`"${ten}" giờ là nhân sự "${ns}" trong cài đặt của app.`);
  } else if (lenh === "doi-mat-khau") {
    const ten = dsArg.find((a) => !a.startsWith("--"));
    console.log(`\nMật khẩu mới của "${ten}": ${doiMatKhau(ten)}`);
    console.log(`Mọi lần đăng nhập cũ của người này đã bị đăng xuất.\n`);
  } else if (lenh === "nguoi") {
    const ds = db.prepare("select username, is_owner, can_write, staff_id, created_at from users order by created_at").all();
    if (!ds.length) console.log("Chưa có tài khoản nào.");
    ds.forEach((x) => console.log(
      `${x.username.padEnd(16)} ${x.is_owner ? "chủ studio" : "nhân sự   "}  ${x.can_write ? "nhập liệu" : "chỉ xem  "}  ` +
      `${(x.staff_id ? "→ " + x.staff_id : "chưa gắn nhân sự").padEnd(20)} từ ${x.created_at.slice(0, 10)}`));
  } else if (lenh === "sao-luu") {
    const dich = path.join(GOC, "server", "sao-luu", nowISO().replace(/[:.]/g, "-"));
    fs.mkdirSync(dich, { recursive: true });
    db.exec(`vacuum into '${path.join(dich, "lam-mien.db").replace(/'/g, "''")}'`);
    fs.cpSync(THUMUC_TEP, path.join(dich, "tep"), { recursive: true });
    console.log(`Đã sao lưu vào ${dich}`);
  } else {
    console.log(`Lệnh không rõ: ${lenh}\n\nCó các lệnh: serve, them-nguoi, gan-nhan-su, doi-mat-khau, nguoi, sao-luu`);
    process.exit(1);
  }
} catch (e) {
  console.error("Lỗi:", e.message);
  process.exit(1);
}
