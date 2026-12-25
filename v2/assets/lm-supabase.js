/* Lam Miên bản 2 — kho dữ liệu trên Supabase.
   Dựng đúng bộ API mà app đang gọi (claude.use("db"|"user"|"assets"|"downloads")),
   nên mã ứng dụng không phải sửa một dòng nào.

   Chỉ chạy khi lm-config.js có đủ url và anonKey. Không có thì tệp này rút lui,
   nhường cho lm-backend.js (máy chủ riêng) rồi tới claude-shim.js (bản thử).
   Vì vậy tệp này phải nạp SAU hai tệp kia.

   Hình dạng dữ liệu: bảng lm_docs(col, id, data jsonb). Mỗi tài liệu một dòng,
   giống hệt kho kiểu Firestore mà app vốn làm việc cùng. Xem v2/sql/lm-v2-schema.sql.

   Đọc nhanh: toàn bộ tài liệu được nạp về một bản sao trong bộ nhớ lúc mở app,
   rồi Realtime của Supabase giữ bản sao đó luôn mới. Mọi truy vấn where/orderBy
   chạy trên bản sao nên tức thì và giữ nguyên ngữ nghĩa của bản thử. Ghi thì đẩy
   thẳng lên Postgres, đồng thời sửa luôn bản sao để giao diện không phải chờ.

   Chủ studio đọc ghi thẳng bảng. Nhân sự đi qua lm_xem, lm_ghi, lm_xoa: máy chủ
   chỉ trả phần họ được thấy và chỉ nhận mục họ được sửa. Xem v2/sql/lm-quyen.sql. */
(function () {
  const KHO = window.LM_KHO || {};
  const CFG = KHO.supabase || {};
  if (!CFG.url || !CFG.anonKey) return;           // chưa có khoá: nhường cho đường khác
  const duoi = window.claude;                     // lm-backend.js, claude-shim.js, hoặc runtime Claude
  if (duoi && duoi.__artifact) return;            // trong claude.ai: không chen vào

  const LIB = CFG.lib || "https://esm.sh/@supabase/supabase-js@2";
  const BUCKET = CFG.bucket || "lm-assets";
  const DOMAIN = KHO.loginDomain || CFG.loginDomain || "erp.lammienstudio.com";
  const TRANG = 1000;                              // số dòng mỗi lượt nạp

  let sb = null;        // client Supabase
  let me = null;        // dòng lm_members của người đang đăng nhập
  let phien = null;     // phiên đăng nhập, để biết đăng nhập lúc nào
  const store = {};     // "col/id" -> data
  const listeners = new Set();
  let notifyT = null;

  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const autoId = () => {
    const c = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let s = ""; for (let i = 0; i < 20; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
  };
  const tach = (path) => { const i = path.indexOf("/"); return [path.slice(0, i), path.slice(i + 1)]; };

  function notify() {
    clearTimeout(notifyT);
    notifyT = setTimeout(() => listeners.forEach((l) => { try { l(); } catch (e) { console.error(e); } }), 0);
  }
  function datLocal(path, data) {
    if (data === undefined) delete store[path]; else store[path] = clone(data);
    notify();
  }

  /* ---------------- màn đăng nhập ---------------- */
  function manDangNhap() {
    return new Promise((xong) => {
      const n = document.createElement("div");
      n.id = "lmAuth";
      n.innerHTML =
        '<div class="lmAuthBox">' +
          '<div class="lmAuthBrand">LAM MIÊN STUDIO</div>' +
          '<h1>Vận hành studio</h1>' +
          '<p class="lmAuthSub"></p>' +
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
      /* Vừa bấm "Đổi tài khoản" thì nói rõ, để người dùng biết không phải bị văng ra */
      let cu = ""; try { cu = sessionStorage.getItem("lm_doi_tk") || ""; sessionStorage.removeItem("lm_doi_tk"); } catch (e) {}
      n.querySelector(".lmAuthSub").textContent = cu ? "Đã đăng xuất " + cu + ". Đăng nhập tài khoản khác." : "Đăng nhập bằng tài khoản studio cấp.";
      const f = n.querySelector("form"), u = n.querySelector("#lmAuthU"),
            p = n.querySelector("#lmAuthP"), loi = n.querySelector(".lmAuthErr"),
            nut = n.querySelector("button");
      u.focus();
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const ten = u.value.trim(); if (!ten || !p.value) return;
        const email = ten.includes("@") ? ten : ten + "@" + DOMAIN;
        nut.disabled = true; nut.textContent = "Đang vào…"; loi.hidden = true;
        const { error } = await sb.auth.signInWithPassword({ email, password: p.value });
        if (error) {
          loi.textContent = /banned/i.test(error.message) ? "Tài khoản này đang bị khoá. Liên hệ chủ studio."
            : /invalid/i.test(error.message) ? "Sai tài khoản hoặc mật khẩu." : loiGon(error);
          loi.hidden = false; nut.disabled = false; nut.textContent = "Đăng nhập";
          p.select(); return;
        }
        n.remove(); xong();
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

  /* ---------------- nạp và theo dõi ---------------- */
  const chu = () => !!(me && me.is_owner);
  async function napHet() {
    const moi = {};
    for (let tu = 0; ; tu += TRANG) {
      const { data, error } = await (chu() ? sb.from("lm_docs").select("col,id,data") : sb.rpc("lm_xem").select("col,id,data"))
        .order("col").order("id").range(tu, tu + TRANG - 1);
      if (error) throw error;
      data.forEach((r) => { moi[r.col + "/" + r.id] = r.data; });
      if (data.length < TRANG) break;
    }
    Object.keys(store).forEach((k) => { if (!(k in moi)) delete store[k]; });
    Object.assign(store, moi);
  }
  /* Nhân sự: máy chủ chỉ báo loại nào, mã nào vừa đổi, rồi máy này hỏi lại đúng mục đó.
     Đổi cài đặt có thể là đổi quyền nên nạp lại tất cả. */
  async function hoiLai(col, id) {
    if (col === "cfg") await napHet();
    else {
      const { data, error } = await sb.rpc("lm_xem", { p_col: col, p_id: id });
      if (error) throw error;
      const path = col + "/" + id;
      if (data.length) store[path] = data[0].data; else delete store[path];
    }
    notify();
  }
  function theoDoi() {
    if (!chu()) {
      sb.channel("lm_nhip_all")
        .on("postgres_changes", { event: "*", schema: "public", table: "lm_nhip" }, (m) => {
          if (m.new && m.new.col) hoiLai(m.new.col, m.new.id).catch((e) => console.error("[lm-supabase]", e));
        })
        .subscribe();
      return;
    }
    sb.channel("lm_docs_all")
      .on("postgres_changes", { event: "*", schema: "public", table: "lm_docs" }, (m) => {
        const r = m.eventType === "DELETE" ? m.old : m.new;
        if (!r || !r.col) return;
        const path = r.col + "/" + r.id;
        if (m.eventType === "DELETE") delete store[path]; else store[path] = r.data;
        notify();
      })
      .subscribe();
  }

  /* ---------------- ghi ---------------- */
  async function day(path, data) {
    const [col, id] = tach(path);
    const truoc = clone(store[path]);
    datLocal(path, data);                                  // hiện ngay, không bắt người dùng chờ
    const { data: kq, error } = !chu() ? await dayNhanSu(col, id, truoc, data) : data === undefined
      ? await sb.from("lm_docs").delete().eq("col", col).eq("id", id)
      : await sb.from("lm_docs").upsert({ col, id, data }, { onConflict: "col,id" });
    if (error) {
      datLocal(path, truoc);
      const e = new Error(loiGon(error)); if (error.code === "42501") e.code = "khong_quyen"; throw e;
    }
    if (!chu() && data !== undefined) datLocal(path, kq || undefined);   // bản máy chủ đã lưu mới là bản đúng
  }
  /* Chỉ gửi mục vừa đổi. Bản trên máy nhân sự đã bị bỏ bớt, gửi cả tài liệu là xoá mất phần họ không thấy. */
  function dayNhanSu(col, id, truoc, data) {
    if (data === undefined) return sb.rpc("lm_xoa", { p_col: col, p_id: id });
    const cu = truoc || {}, moi = clone(data), sua = {};
    Object.keys(moi).forEach((k) => { if (JSON.stringify(moi[k]) !== JSON.stringify(cu[k])) sua[k] = moi[k]; });
    return sb.rpc("lm_ghi", { p_col: col, p_id: id, p_sua: sua, p_bo: Object.keys(cu).filter((k) => !(k in moi)) });
  }
  function loiGon(e) {
    const m = String((e && e.message) || e);
    if (/row-level security|permission denied/i.test(m)) return "Tài khoản này không có quyền ghi.";
    if (/Failed to fetch|NetworkError/i.test(m)) return "Không nối được máy chủ. Kiểm tra mạng rồi thử lại.";
    return m;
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

  /* ---------------- ảnh: kho Supabase Storage ---------------- */
  const urls = {};
  async function blobUrl(id) {
    if (urls[id]) return urls[id];
    const { data } = await sb.storage.from(BUCKET).createSignedUrl(id, 60 * 60 * 8);
    return (urls[id] = (data && data.signedUrl) || "");
  }
  const assets = {
    async upload(blob) {
      const id = autoId();
      const { error } = await sb.storage.from(BUCKET).upload(id, blob, {
        contentType: (blob && blob.type) || "application/octet-stream", upsert: false,
      });
      if (error) throw new Error(loiGon(error));
      return { id };
    },
    async delete(id) {
      await sb.storage.from(BUCKET).remove([id]);
      delete urls[id];
    },
  };
  /* <img src="/_blob/ID"> trong mã app được đổi sang đường dẫn ký tạm */
  function fixEl(el) {
    if (!el.getAttribute) return;
    for (const attr of ["src", "href"]) {
      const v = el.getAttribute(attr);
      if (v && v.startsWith("/_blob/")) {
        const id = decodeURIComponent(v.slice(7));
        el.setAttribute("data-blob", id);
        el.removeAttribute(attr);
        blobUrl(id).then((u) => { if (u) el.setAttribute(attr, u); });
        return;
      }
    }
    /* Thẻ bị bộ theo dõi của claude-shim gỡ mất src trước khi ta kịp tắt nó đi */
    const cu = el.getAttribute("data-blob");
    if (cu && !el.getAttribute("src") && !el.getAttribute("href")) {
      const attr = el.tagName === "A" ? "href" : "src";
      blobUrl(cu).then((u) => { if (u) el.setAttribute(attr, u); });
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
    isOwner: async () => !!(me && me.is_owner),
    can: async (q) => (q === "data.write" ? !!(me && me.can_write) : true),
    /* Mã nhân sự trong cài đặt của app, để hệ vai trò biết người này là ai */
    nhanSu: async () => (me && me.staff_id) || null,
    /* Cho ô tài khoản ở góc menu */
    taiKhoan: async () => me && { uid: me.uid, email: me.email || (phien && phien.user.email) || "",
      ten: String(me.email || (phien && phien.user.email) || "").split("@")[0], chu: !!me.is_owner, ghi: !!me.can_write,
      nhanSu: me.staff_id || null, vaoLuc: (phien && phien.user.last_sign_in_at) || null, doiMatKhau: true },

    /* Quản lý tài khoản. Mọi việc đều đi qua hàm máy chủ lm-tai-khoan, vì tạo tài
       khoản và đặt mật khẩu cần khoá quản trị, mà khoá đó không được nằm trong mã
       trang. Hàm tự kiểm người gọi có phải chủ studio không, xem
       v2/functions/lm-tai-khoan/xu-ly.ts. */
    thanhVien: {
      toi: () => (me && me.uid) || null,
      danhSach: async () => (await goiTaiKhoan("ds")).ds,
      async goi(viec, b) {
        /* Tự đổi mật khẩu của mình thì đi đường thường: đường quản trị sẽ đăng xuất
           luôn cả máy đang dùng. */
        if (viec === "matkhau" && me && b.uid === me.uid) {
          const { error } = await sb.auth.updateUser({ password: b.matKhau });
          if (error) throw new Error(loiGon(error));
          return { uid: me.uid };
        }
        return goiTaiKhoan(viec, b);
      },
    },
  };
  async function goiTaiKhoan(viec, b) {
    const { data, error } = await sb.functions.invoke("lm-tai-khoan", { body: Object.assign({}, b, { viec }) });
    if (!error) return data;
    const r = error.context;
    if (r && typeof r.json === "function") {
      if (r.status === 404 && !(r.headers.get("content-type") || "").includes("json")) throw new Error("Phần quản lý tài khoản trên máy chủ chưa được bật.");
      const kq = await r.json().catch(() => ({}));
      if (kq.code === "NOT_FOUND") throw new Error("Phần quản lý tài khoản trên máy chủ chưa được bật.");
      throw new Error(kq.loi || "Máy chủ trả lỗi " + r.status + ". Thử lại sau ít giây.");
    }
    throw new Error("Không nối được máy chủ. Kiểm tra mạng rồi thử lại.");
  }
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
    const { createClient } = await import(/* @vite-ignore */ LIB);
    sb = createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });

    let { data: { session } } = await sb.auth.getSession();
    if (!session) { await manDangNhap(); ({ data: { session } } = await sb.auth.getSession()); }
    if (!session) return false;

    const { data: mem, error } = await sb.from("lm_members").select("*").eq("uid", session.user.id).maybeSingle();
    if (error) { baoLoi("Không đọc được danh sách người dùng: " + loiGon(error)); return false; }
    if (!mem || mem.khoa) {
      await sb.auth.signOut();
      baoLoi("Tài khoản " + session.user.email + (mem ? " đang bị khoá. Liên hệ chủ studio để mở lại."
        : " chưa được thêm vào studio. Nhờ chủ studio cấp quyền rồi mở lại trang."));
      return false;
    }
    me = mem; phien = session;
    /* Shim có bộ theo dõi ảnh riêng trỏ vào IndexedDB rỗng. Tắt trước khi app vẽ
       dữ liệu, không thì nó gỡ src của ảnh /_blob/ và không trả lại được. */
    if (duoi && duoi.__theoDoiAnh) { try { duoi.__theoDoiAnh.disconnect(); } catch {} }
    scan(document.documentElement);

    await napHet();
    theoDoi();
    return true;
  })().catch((e) => { console.error("[lm-backend]", e); baoLoi("Không kết nối được kho dữ liệu: " + loiGon(e)); return false; });

  const caps = { db, user, assets, downloads };
  window.claude = {
    use: async (name) => ((await san) ? caps[name] || null : (duoi ? duoi.use(name) : null)),
    __supabase: true,
    kho: async () => ((await san) ? sb : null),   // lm-khoanh.js đọc bảng Drive bằng phiên đang đăng nhập
    dangXuat: async () => { if (sb) await sb.auth.signOut(); location.reload(); },
  };
})();
