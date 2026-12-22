/* Lam Miên bản 2 — nối app vào máy chủ riêng (server/lam-mien.mjs).

   Dựng đúng bộ API mà app đang gọi — claude.use("db"|"user"|"assets"|"downloads") —
   nên mã ứng dụng không phải sửa một dòng nào.

   Tự biết mình đang ở đâu, không cần cấu hình:
   - Trang do máy chủ của studio phục vụ  → hỏi /api/me thấy có, dùng kho thật, có đăng nhập.
   - Mở bằng máy chủ tĩnh hoặc mở tệp     → /api/me không có, nhường lại cho claude-shim.js,
                                            app chạy bản thử trong máy như cũ.
   - Mở trong claude.ai                   → nhường cho runtime thật của Claude.
   Vì vậy tệp này phải nạp SAU claude-shim.js.

   Đọc nhanh: nạp cả kho về một bản sao trong bộ nhớ lúc mở app, rồi luồng /api/stream giữ
   bản sao luôn mới. Mọi where/orderBy/onSnapshot chạy trên bản sao nên giữ nguyên ngữ nghĩa
   của bản thử. Ghi thì gửi thẳng lên máy chủ và sửa bản sao trước cho giao diện khỏi chờ;
   máy chủ từ chối thì trả bản sao về như cũ. */
(function () {
  const duoi = window.claude;                       // claude-shim.js, hoặc runtime thật của claude.ai
  if (duoi && duoi.__artifact) return;              // đang trong claude.ai: không chen vào
  if ((window.LM_KHO || {}).demo) return;           // đang xem demo: ở lại bản thử trong máy
  const sb = (window.LM_KHO || {}).supabase || {};
  if (sb.url && sb.anonKey) return;                 // đã chọn Supabase: nhường cho lm-supabase.js

  const store = {};                                 // "col/id" -> data
  const listeners = new Set();
  let toi = null;                                   // {ten, laChu, duocGhi}
  let notifyT = null;

  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const autoId = () => {
    const c = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let s = ""; for (let i = 0; i < 20; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
  };
  const tach = (p) => { const i = p.indexOf("/"); return [p.slice(0, i), p.slice(i + 1)]; };

  function notify() {
    clearTimeout(notifyT);
    notifyT = setTimeout(() => listeners.forEach((l) => { try { l(); } catch (e) { console.error(e); } }), 0);
  }
  function datLocal(path, data) {
    if (data === undefined) delete store[path]; else store[path] = clone(data);
    notify();
  }
  async function goi(duong, tuychon) {
    const r = await fetch(duong, { credentials: "same-origin", ...tuychon });
    if (r.status === 401) { thongBaoHetPhien(); throw new Error("Phiên đăng nhập đã hết hạn."); }
    if (!r.ok) {
      let t = ""; try { t = (await r.json()).loi; } catch {}
      throw new Error(t || `Máy chủ trả lỗi ${r.status}`);
    }
    return r.status === 204 ? null : r.json();
  }
  const loiGon = (e) => {
    const m = String((e && e.message) || e);
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Mất kết nối tới máy chủ studio.";
    return m;
  };

  /* ---------------- màn đăng nhập ---------------- */
  function manDangNhap() {
    return new Promise((xong) => {
      const n = document.createElement("div");
      n.id = "lmAuth";
      n.innerHTML =
        '<div class="lmAuthBox">' +
          '<div class="lmAuthBrand">LAM MIÊN STUDIO</div>' +
          '<h1>Vận hành studio</h1>' +
          '<p class="lmAuthSub">Đăng nhập bằng tài khoản studio cấp.</p>' +
          '<form>' +
            '<label for="lmAuthU">Tài khoản</label>' +
            '<input id="lmAuthU" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="tên đăng nhập">' +
            '<label for="lmAuthP">Mật khẩu</label>' +
            '<input id="lmAuthP" type="password" autocomplete="current-password" placeholder="••••••••">' +
            '<div class="lmAuthErr" hidden></div>' +
            '<button type="submit">Đăng nhập</button>' +
          '</form>' +
        '</div>';
      document.body.appendChild(n);
      const f = n.querySelector("form"), u = n.querySelector("#lmAuthU"),
            p = n.querySelector("#lmAuthP"), loi = n.querySelector(".lmAuthErr"),
            nut = n.querySelector("button");
      u.focus();
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const ten = u.value.trim(); if (!ten || !p.value) return;
        nut.disabled = true; nut.textContent = "Đang vào…"; loi.hidden = true;
        try {
          const r = await fetch("/api/login", {
            method: "POST", credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ten, matkhau: p.value }),
          });
          const kq = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(kq.loi || `Máy chủ trả lỗi ${r.status}`);
          toi = kq; n.remove(); xong(true);
        } catch (err) {
          loi.textContent = loiGon(err); loi.hidden = false;
          nut.disabled = false; nut.textContent = "Đăng nhập"; p.select();
        }
      });
    });
  }
  function baoLoi(thong) {
    const n = document.createElement("div");
    n.id = "lmAuth";
    n.innerHTML = '<div class="lmAuthBox"><div class="lmAuthBrand">LAM MIÊN STUDIO</div>' +
      '<h1>Chưa vào được</h1><p class="lmAuthSub"></p></div>';
    n.querySelector(".lmAuthSub").textContent = thong;
    document.body.appendChild(n);
  }
  let daBaoHetPhien = false;
  function thongBaoHetPhien() {
    if (daBaoHetPhien) return; daBaoHetPhien = true;
    baoLoi("Phiên đăng nhập đã hết hạn. Tải lại trang để đăng nhập lại.");
  }

  /* ---------------- nạp và theo dõi ---------------- */
  async function napHet() {
    const kq = await goi("/api/docs");
    (kq.docs || []).forEach((d) => { store[d.col + "/" + d.id] = d.data; });
  }
  function theoDoi() {
    const es = new EventSource("/api/stream", { withCredentials: true });
    es.onmessage = (e) => {
      let v; try { v = JSON.parse(e.data); } catch { return; }
      const path = v.col + "/" + v.id;
      if (v.kieu === "xoa") delete store[path]; else store[path] = v.data;
      notify();
    };
    // EventSource tự nối lại khi đứt, chỉ cần ghi log cho biết
    es.onerror = () => console.warn("[lm] luồng thay đổi đang đứt, sẽ tự nối lại");
  }

  /* ---------------- ghi ---------------- */
  async function day(path, data) {
    const [col, id] = tach(path);
    const truoc = clone(store[path]);
    datLocal(path, data);                            // hiện ngay, không bắt người dùng chờ
    try {
      if (data === undefined) await goi(`/api/docs/${col}/${id}`, { method: "DELETE" });
      else await goi(`/api/docs/${col}/${id}`, {
        method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(data),
      });
    } catch (e) { datLocal(path, truoc); throw new Error(loiGon(e)); }
  }

  /* ---------------- bộ truy vấn (giữ đúng ngữ nghĩa bản thử) ---------------- */
  function docSnap(path) {
    const id = path.split("/").pop(), d = store[path];
    return { id, ref: docRef(path), exists: d !== undefined, data: () => clone(d) };
  }
  function docRef(path) {
    const id = path.split("/").pop();
    return {
      id, path,
      async get() { return docSnap(path); },
      async set(data, opt) {
        await day(path, opt && opt.merge ? Object.assign({}, store[path] || {}, data) : data);
      },
      async update(patch) {
        if (store[path] === undefined) throw new Error("No document to update: " + path);
        await day(path, Object.assign({}, store[path], patch));
      },
      async delete() { await day(path, undefined); },
      onSnapshot(cb, err) {
        let last;
        const run = () => {
          const s = JSON.stringify(store[path]);
          if (s === last) return; last = s;
          try { cb(docSnap(path)); } catch (e) { (err || console.error)(e); }
        };
        listeners.add(run); setTimeout(run, 0);
        return () => listeners.delete(run);
      },
    };
  }
  const OPS = {
    "==": (a, b) => a === b, "!=": (a, b) => a !== b,
    "<": (a, b) => a < b, "<=": (a, b) => a <= b, ">": (a, b) => a > b, ">=": (a, b) => a >= b,
    "in": (a, b) => Array.isArray(b) && b.includes(a),
    "not-in": (a, b) => Array.isArray(b) && !b.includes(a),
    "array-contains": (a, b) => Array.isArray(a) && a.includes(b),
  };
  function query(name, filters, order, lim) {
    const prefix = name + "/";
    const run = () => {
      let docs = Object.keys(store)
        .filter((p) => p.startsWith(prefix) && p.indexOf("/", prefix.length) === -1)
        .map(docSnap)
        .filter((d) => filters.every(([f, op, v]) => (OPS[op] || (() => true))((store[prefix + d.id] || {})[f], v)));
      if (order) {
        const [f, dir] = order;
        docs.sort((a, b) => { const x = a.data()[f], y = b.data()[f]; return (x > y ? 1 : x < y ? -1 : 0) * (dir === "desc" ? -1 : 1); });
      }
      if (lim) docs = docs.slice(0, lim);
      return { docs, empty: !docs.length, size: docs.length, forEach: (fn) => docs.forEach(fn) };
    };
    return {
      where: (f, op, v) => query(name, filters.concat([[f, op, v]]), order, lim),
      orderBy: (f, dir) => query(name, filters, [f, dir], lim),
      limit: (n) => query(name, filters, order, n),
      async get() { return run(); },
      onSnapshot(cb, err) {
        let last;
        const fire = () => {
          const snap = run();
          const sig = JSON.stringify(snap.docs.map((d) => [d.id, store[prefix + d.id]]));
          if (sig === last) return; last = sig;
          try { cb(snap); } catch (e) { (err || console.error)(e); }
        };
        listeners.add(fire); setTimeout(fire, 0);
        return () => listeners.delete(fire);
      },
    };
  }
  const db = {
    collection(name) {
      const q = query(name, [], null, 0);
      q.doc = (id) => docRef(name + "/" + (id || autoId()));
      q.add = async (data) => { const r = q.doc(); await r.set(data); return r; };
      return q;
    },
    doc: (path) => docRef(path),
  };

  /* ---------------- ảnh: để thẳng trên máy chủ ---------------- */
  const assets = {
    async upload(blob) {
      const r = await fetch("/api/files", {
        method: "POST", credentials: "same-origin",
        headers: { "content-type": (blob && blob.type) || "application/octet-stream" },
        body: blob,
      });
      const kq = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(loiGon(new Error(kq.loi || `Máy chủ trả lỗi ${r.status}`)));
      return { id: kq.id };
    },
    async delete(id) { try { await goi(`/api/files/${id}`, { method: "DELETE" }); } catch (e) { console.warn(e); } },
  };
  /* <img src="/_blob/ID"> trong mã app trỏ thẳng về /api/files/ID */
  function fixEl(el) {
    if (!el.getAttribute) return;
    for (const attr of ["src", "href"]) {
      const v = el.getAttribute(attr);
      if (v && v.startsWith("/_blob/")) {
        const id = decodeURIComponent(v.slice(7));
        el.setAttribute("data-blob", id);
        el.setAttribute(attr, "/api/files/" + encodeURIComponent(id));
        return;
      }
    }
    /* Thẻ bị bộ theo dõi của claude-shim gỡ mất src trước khi ta kịp tắt nó đi:
       data-blob còn đó nên vá lại được. */
    const cu = el.getAttribute("data-blob");
    if (cu && !el.getAttribute("src") && !el.getAttribute("href")) {
      el.setAttribute(el.tagName === "A" ? "href" : "src", "/api/files/" + encodeURIComponent(cu));
    }
  }
  const scan = (root) => {
    if (root.nodeType !== 1) return;
    fixEl(root);
    root.querySelectorAll('[src^="/_blob/"],[href^="/_blob/"],[data-blob]').forEach(fixEl);
  };
  new MutationObserver((ms) => ms.forEach((m) => {
    if (m.type === "attributes") fixEl(m.target); else m.addedNodes.forEach(scan);
  })).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["src", "href"] });

  /* ---------------- người dùng, tải tệp ---------------- */
  const user = {
    isOwner: async () => !!(toi && toi.laChu),
    can: async (q) => (q === "data.write" ? !!(toi && toi.duocGhi) : true),
    /* Mã nhân sự trong cài đặt của app, để biết người đăng nhập có vai gì */
    nhanSu: async () => (toi && toi.nhanSu) || null,
    taiKhoan: async () => toi && { ten: toi.ten, email: "", chu: !!toi.laChu, ghi: !!toi.duocGhi, nhanSu: toi.nhanSu || null, doiMatKhau: false },
  };
  const downloads = {
    async save({ filename, data }) {
      const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
      const a = document.createElement("a"); a.href = u; a.download = filename || "file";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 5000);
    },
  };

  /* ---------------- khởi động ---------------- */
  const san = (async () => {
    let r;
    try { r = await fetch("/api/me", { credentials: "same-origin" }); }
    catch { return false; }                          // không có máy chủ: nhường cho bản thử
    if (r.status === 404) return false;
    /* Máy chủ tĩnh kiểu SPA trả về index.html cho mọi đường dẫn, kể cả /api/me.
       Đọc không ra JSON thì coi như không có máy chủ, lùi về bản thử. */
    if (r.status === 200) {
      try { toi = await r.json(); } catch { return false; }
      if (!toi || typeof toi.ten !== "string") return false;
    }
    else if (r.status === 401) { if (!(await manDangNhap())) return false; }
    else { baoLoi("Máy chủ studio trả lỗi " + r.status + "."); return false; }

    /* Shim có bộ theo dõi ảnh riêng, trỏ vào IndexedDB rỗng. Tắt đi trước khi
       app vẽ dữ liệu, không thì nó gỡ src của ảnh và không trả lại được. */
    if (duoi && duoi.__theoDoiAnh) { try { duoi.__theoDoiAnh.disconnect(); } catch {} }
    scan(document.documentElement);

    try { await napHet(); } catch (e) { baoLoi("Không nạp được dữ liệu: " + loiGon(e)); return false; }
    theoDoi();
    return true;
  })();

  const caps = { db, user, assets, downloads };
  window.claude = {
    use: async (name) => ((await san) ? caps[name] || null : (duoi ? duoi.use(name) : null)),
    __server: true,
    dangXuat: async () => {
      try { await fetch("/api/logout", { method: "POST", credentials: "same-origin" }); } catch {}
      location.reload();
    },
  };
})();
