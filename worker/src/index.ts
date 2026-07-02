// Cloudflare Worker — CDN proxy trung chuyển ảnh gốc từ Google Drive về khách.
// Mục tiêu: NÉ giới hạn 4.5MB response của Vercel Serverless → khách tải ảnh đơn /
// album / tất cả ở kích thước gốc (≈15MB/ảnh) trực tiếp qua domain cdn.lammienstudio.com.
//
// Đặc điểm:
//  • Stream thẳng response.body của Drive → KHÔNG buffer trong RAM Worker, CPU time ~vài ms.
//  • Gỡ CORS (Access-Control-Allow-Origin) để JSZip phía client fetch được byte thô.
//  • Cache biên theo fileId (bất biến) → lần tải lại là Cache HIT, không đụng Drive → né rate-limit.
//  • Hỗ trợ Range (206) cho retry/resume file lớn.
//  • Dùng CHUNG nguồn token với Vercel: đọc refresh_token studio từ Supabase app_config.studio_drive.
//
// PROXY MỞ: ai có driveFileId là tải được (id ~không đoán được). Khoá SĐT của app chỉ chặn
// XEM album, không liên quan tải — theo đúng yêu cầu chủ dự án.

export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_KEY: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  ALLOW_ORIGIN?: string; // vd "https://album.lammienstudio.com"; mặc định "*"
}

const DRIVE = "https://www.googleapis.com/drive/v3";
const ID_RE = /^[A-Za-z0-9_-]{10,}$/;

// Cache access_token trong isolate — mỗi isolate refresh 1 lần/~55' (giống _supa.js bên Vercel).
let tokCache: { token: string; exp: number } = { token: "", exp: 0 };

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const origin = env.ALLOW_ORIGIN || "*";
    const cors: Record<string, string> = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET,HEAD,OPTIONS",
      "Access-Control-Allow-Headers": "Range,Content-Type",
      "Access-Control-Expose-Headers":
        "Content-Length,Content-Range,Accept-Ranges,Content-Disposition",
      "Access-Control-Max-Age": "86400",
      "Timing-Allow-Origin": origin,
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "GET" && req.method !== "HEAD")
      return json(405, { error: "method_not_allowed" }, cors);

    const url = new URL(req.url);
    if (url.pathname === "/" || url.pathname === "/health")
      return json(200, { ok: true, service: "lammien-cdn" }, cors);

    const m = url.pathname.match(/^\/file\/([^/]+)$/);
    if (!m) return json(404, { error: "not_found" }, cors);
    const fileId = decodeURIComponent(m[1]);
    if (!ID_RE.test(fileId)) return json(400, { error: "bad_id" }, cors);

    // ── Cache theo fileId. Cache key KHÔNG kèm query → tương lai có thêm ?name=... cũng vẫn HIT.
    const range = req.headers.get("Range");
    const cache = caches.default;
    const cacheKey = new Request(`${url.origin}/file/${fileId}`, { method: "GET" });
    if (!range) {
      const hit = await cache.match(cacheKey);
      if (hit) return withCors(hit, cors, req, url); // Cache HIT → khỏi gọi Drive
    }

    // ── Access token studio (refresh từ Supabase).
    let token: string;
    try {
      token = await getToken(env);
    } catch (err: any) {
      return json(502, { error: "drive_auth", message: String(err?.message || err) }, cors);
    }

    // ── Stream thẳng từ Drive; truyền tiếp Range để retry/resume.
    const driveHeaders: Record<string, string> = { Authorization: `Bearer ${token}` };
    if (range) driveHeaders["Range"] = range;
    const dr = await fetch(
      `${DRIVE}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
      { headers: driveHeaders }
    );
    if (!dr.ok && dr.status !== 206) {
      return json(dr.status === 404 ? 404 : 502, { error: "drive_error", status: dr.status }, cors);
    }

    const h = new Headers(cors);
    copy(dr.headers, h, [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
      "content-disposition",
    ]);
    if (!h.has("content-type")) h.set("content-type", "application/octet-stream");
    h.set("Accept-Ranges", "bytes");
    // Bất biến theo fileId → cache biên 30 ngày, trình duyệt không revalidate.
    h.set("Cache-Control", "public, max-age=2592000, s-maxage=2592000, immutable");
    // Cho phép ép tải xuống kèm tên: /file/:id?name=abc.jpg (tuỳ chọn từ client).
    const name = url.searchParams.get("name");
    if (name && !h.has("content-disposition")) {
      h.set("Content-Disposition", `attachment; filename="${sanitize(name)}"`);
    }

    const resp = new Response(dr.body, { status: dr.status, headers: h });
    // Lưu cache biên bằng waitUntil (song song stream, không làm chậm khách). Chỉ cache 200 đầy đủ.
    if (!range && dr.status === 200) ctx.waitUntil(cache.put(cacheKey, resp.clone()));
    return resp;
  },
};

// ── refresh_token studio ↔ access_token (đọc app_config.studio_drive trên Supabase) ──
async function getToken(env: Env): Promise<string> {
  if (tokCache.token && Date.now() < tokCache.exp - 60000) return tokCache.token;

  const base = env.SUPABASE_URL.replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const r = await fetch(`${base}/rest/v1/app_config?key=eq.studio_drive&select=value`, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });
  if (!r.ok) throw new Error(`supabase ${r.status}`);
  const rows = (await r.json()) as Array<{ value?: { refresh_token?: string } }>;
  const refresh = rows?.[0]?.value?.refresh_token;
  if (!refresh) throw new Error("studio chưa kết nối Drive");

  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    client_secret: env.GOOGLE_CLIENT_SECRET,
    refresh_token: refresh,
    grant_type: "refresh_token",
  });
  const tr = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const tok = (await tr.json()) as { access_token?: string; expires_in?: number; error?: string; error_description?: string };
  if (!tr.ok || !tok.access_token)
    throw new Error(tok.error_description || tok.error || "refresh_failed");
  tokCache = { token: tok.access_token, exp: Date.now() + (tok.expires_in || 3600) * 1000 };
  return tok.access_token;
}

function copy(from: Headers, to: Headers, keys: string[]) {
  for (const k of keys) {
    const v = from.get(k);
    if (v) to.set(k, v);
  }
}
function withCors(r: Response, cors: Record<string, string>, req: Request, url: URL): Response {
  const h = new Headers(r.headers);
  for (const [k, v] of Object.entries(cors)) h.set(k, v);
  const name = url.searchParams.get("name");
  if (name) h.set("Content-Disposition", `attachment; filename="${sanitize(name)}"`);
  return new Response(req.method === "HEAD" ? null : r.body, { status: r.status, headers: h });
}
function sanitize(name: string): string {
  return name.replace(/[\r\n"\\]/g, "").slice(0, 200);
}
function json(status: number, obj: unknown, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
