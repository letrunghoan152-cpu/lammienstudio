/* Shim giả lập runtime `claude.use(...)` của Claude Artifact để chạy bản 2 ngoài claude.ai.
   - db:        kho kiểu Firestore, lưu localStorage (key lmdemo_db), realtime qua onSnapshot, đồng bộ giữa các tab.
   - user:      luôn là chủ studio, có quyền ghi.
   - assets:    ảnh lưu IndexedDB; mọi <img src="/_blob/ID"> / <a href="/_blob/ID"> tự đổi sang object URL.
   - downloads: tải file bằng thẻ <a download>.
   Chỉ bật khi trang không có sẵn window.claude (tức là chạy local / web riêng). */
(function () {
  if (window.claude && window.claude.use) return;

  /* ---------- DB ---------- */
  const KEY = "lmdemo_db";
  let store = {};
  try { store = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { store = {}; }
  const listeners = new Set();
  let saveT = null, notifyT = null;

  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const autoId = () => {
    const c = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let s = ""; for (let i = 0; i < 20; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
  };
  function persist() {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(store)); }
      catch (e) { console.error("[shim] Không lưu được localStorage", e); }
    }, 50);
  }
  function notify() {
    clearTimeout(notifyT);
    notifyT = setTimeout(() => listeners.forEach((l) => { try { l(); } catch (e) { console.error(e); } }), 0);
  }
  function write(path, data) {
    if (data === undefined) delete store[path]; else store[path] = clone(data);
    persist(); notify();
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    try { store = JSON.parse(e.newValue || "{}") || {}; } catch (err) {}
    notify();
  });

  function docSnap(path) {
    const id = path.split("/").pop();
    const d = store[path];
    return { id, ref: docRef(path), exists: d !== undefined, data: () => clone(d) };
  }
  function docRef(path) {
    const id = path.split("/").pop();
    return {
      id, path,
      async get() { return docSnap(path); },
      async set(data, opt) {
        write(path, opt && opt.merge ? Object.assign({}, store[path] || {}, data) : data);
      },
      async update(patch) {
        if (store[path] === undefined) throw new Error("No document to update: " + path);
        write(path, Object.assign({}, store[path], patch));
      },
      async delete() { write(path, undefined); },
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

  /* ---------- assets (IndexedDB) ---------- */
  const idb = new Promise((res, rej) => {
    const r = indexedDB.open("lmdemo_assets", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("b");
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const tx = (mode, fn) => idb.then((d) => new Promise((res, rej) => {
    const t = d.transaction("b", mode); const req = fn(t.objectStore("b"));
    t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error);
  }));
  const urls = {};
  async function blobUrl(id) {
    if (urls[id]) return urls[id];
    const b = await tx("readonly", (s) => s.get(id));
    if (!b) return "";
    return (urls[id] = URL.createObjectURL(b));
  }
  const assets = {
    async upload(blob) { const id = autoId(); await tx("readwrite", (s) => s.put(blob, id)); return { id }; },
    async delete(id) { await tx("readwrite", (s) => s.delete(id)); if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; } },
  };
  function fixEl(el) {
    for (const attr of ["src", "href"]) {
      const v = el.getAttribute && el.getAttribute(attr);
      if (v && v.startsWith("/_blob/")) {
        const id = decodeURIComponent(v.slice(7));
        el.setAttribute("data-blob", id);
        el.removeAttribute(attr);
        blobUrl(id).then((u) => { if (u) el.setAttribute(attr, u); });
      }
    }
  }
  const scan = (root) => {
    if (root.nodeType !== 1) return;
    fixEl(root);
    root.querySelectorAll('[src^="/_blob/"],[href^="/_blob/"]').forEach(fixEl);
  };
  const theoDoiAnh = new MutationObserver((ms) => ms.forEach((m) => {
    if (m.type === "attributes") fixEl(m.target); else m.addedNodes.forEach(scan);
  }));
  theoDoiAnh.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["src", "href"] });

  /* ---------- user, downloads ---------- */
  /* Tài khoản mẫu để xem thử màn Tài khoản truy cập. Theo đúng luật của hàm máy chủ
     (functions/lm-tai-khoan/xu-ly.ts); không có mật khẩu thật nào ở đây. */
  const KEY_TK = "lmdemo_tk", DUOI = "@erp.lammienstudio.com";
  const gio = (n) => new Date(Date.now() - n * 36e5).toISOString();
  const mau = (ten, is_owner, can_write, vao, them) => ({ uid: "demo-" + ten, email: ten + DUOI, co_quyen: true,
    is_owner, can_write, khoa: false, staff_id: ten, ghi_chu: null, tao_luc: gio(200), vao_luc: vao, ...them });
  let tk;
  try { tk = JSON.parse(localStorage.getItem(KEY_TK)); } catch (e) {}
  tk = tk || [
    mau("hoan", true, true, gio(0.2), { ghi_chu: "Chủ studio" }), mau("anh", false, true, gio(3)),
    mau("phuong", false, true, gio(27)), mau("mkt", false, false, null),
    mau("tho-cu", false, true, gio(900), { staff_id: null, khoa: true, ghi_chu: "Thợ cũ, nghỉ tháng 10" }),
    mau("tailoancu", false, false, gio(4000), { co_quyen: false, staff_id: null }),
  ];
  const Q = { chu: [true, true], ghi: [false, true], xem: [false, false] };
  const thanhVien = {
    toi: () => "demo-hoan",
    danhSach: async () => clone(tk),
    async goi(viec, b) {
      await new Promise((r) => setTimeout(r, 350));                   // cho giống có mạng
      const m = tk.find((x) => x.uid === b.uid), ten = String(b.ten || "").trim().toLowerCase();
      const loi = (t) => { throw new Error(t); };
      if (["tao", "luu"].includes(viec)) {
        if (!/^[a-z0-9][a-z0-9._-]{1,29}$/.test(ten)) loi("Tên đăng nhập dài 2 đến 30 ký tự, chỉ gồm chữ không dấu, số, dấu chấm hoặc gạch.");
        if (tk.some((x) => x !== m && x.email === ten + DUOI)) loi("Tên đăng nhập này đã có người dùng.");
      }
      if (["tao", "cap", "matkhau"].includes(viec) && String(b.matKhau || "").length < 8) loi("Mật khẩu cần ít nhất 8 ký tự.");
      const q = Q[b.quyen] && { is_owner: Q[b.quyen][0], can_write: Q[b.quyen][1], staff_id: b.staff_id || null, ghi_chu: b.ghi_chu || null };
      if (viec === "tao") tk.push({ ...mau(ten, false, false, null), ...q, tao_luc: gio(0) });
      if (viec === "cap") Object.assign(m, q, { co_quyen: true });
      if (viec === "luu") Object.assign(m, q, { email: ten + DUOI });
      if (viec === "khoa") m.khoa = b.khoa;
      if (viec === "xoa") { if (!m.khoa) loi("Khoá tài khoản trước rồi mới xoá được."); tk = tk.filter((x) => x !== m); }
      localStorage.setItem(KEY_TK, JSON.stringify(tk));
      return { email: ten ? ten + DUOI : m.email };
    },
  };
  /* Đăng nhập thử: mặc định là chủ studio. Bấm Đăng xuất hay Đổi tài khoản thì hiện màn
     chọn tài khoản mẫu (không có mật khẩu), để xem app dưới mắt từng người. */
  const KEY_DANG = "lmdemo_dang";
  let dang = null; try { dang = sessionStorage.getItem(KEY_DANG); } catch (e) {}
  const toiDemo = () => tk.find((x) => x.uid === dang && !x.khoa && x.co_quyen) || tk[0];
  const san = dang !== "__ra" ? Promise.resolve() : new Promise((xong) => {
    const ds = tk.filter((x) => !x.khoa && x.co_quyen), cu = (() => { try { return sessionStorage.getItem("lm_doi_tk") || ""; } catch (e) { return ""; } })();
    const n = document.createElement("div"); n.id = "lmAuth";
    n.innerHTML = '<div class="lmAuthBox"><div class="lmAuthBrand">LAM MIÊN STUDIO · BẢN DEMO</div><h1>Đăng nhập</h1>' +
      '<p class="lmAuthSub">' + (cu ? "Đã đăng xuất " + cu + ". " : "") + 'Bản demo: bấm vào một tài khoản để vào, không cần mật khẩu. Trên erp thật sẽ phải gõ tên đăng nhập và mật khẩu.</p>' +
      '<div class="lmDemoDs">' + ds.map((x) => '<button type="button" data-uid="' + x.uid + '"><b>' + x.email.split("@")[0] + '</b><span>' +
        (x.is_owner ? "Chủ studio" : x.can_write ? "Nhập liệu" : "Chỉ xem") + '</span></button>').join("") + '</div></div>';
    document.body.appendChild(n);
    n.addEventListener("click", (e) => { const b = e.target.closest("button[data-uid]"); if (!b) return;
      dang = b.dataset.uid; try { sessionStorage.setItem(KEY_DANG, dang); sessionStorage.removeItem("lm_doi_tk"); } catch (e2) {}
      n.remove(); xong(); });
  });
  thanhVien.toi = () => toiDemo().uid;
  const user = {
    isOwner: async () => !!toiDemo().is_owner,
    can: async (q) => (q === "data.write" ? !!toiDemo().can_write : true),
    nhanSu: async () => (toiDemo().is_owner ? null : toiDemo().staff_id),
    taiKhoan: async () => { const m = toiDemo(); return { uid: m.uid, email: m.email, ten: m.email.split("@")[0], chu: !!m.is_owner,
      ghi: !!m.can_write, nhanSu: m.staff_id, vaoLuc: m.vao_luc, doiMatKhau: true }; },
    thanhVien,
  };
  const downloads = {
    async save({ filename, data }) {
      const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
      const a = document.createElement("a"); a.href = u; a.download = filename || "file";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 5000);
    },
  };

  const caps = { db, user, assets, downloads };
  /* Lớp nối máy chủ thật, nếu có, sẽ tắt bộ theo dõi này đi — nếu không, hai bộ
     cùng sửa một thẻ <img> sẽ giẫm chân nhau và ảnh mất hẳn src. */
  window.claude = { use: async (name) => { await san; return caps[name] || null; }, __shim: true, __theoDoiAnh: theoDoiAnh,
    dangXuat: async () => { try { sessionStorage.setItem(KEY_DANG, "__ra"); } catch (e) {} location.reload(); } };

  /* Tiện ích cho demo: xoá sạch dữ liệu local. Gõ lmdemoReset() trong console. */
  window.lmdemoReset = () => { localStorage.removeItem(KEY); localStorage.removeItem(KEY_TK); indexedDB.deleteDatabase("lmdemo_assets"); location.reload(); };
})();
