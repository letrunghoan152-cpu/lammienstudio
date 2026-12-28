/* Lam Miên Studio — GOOGLE DRIVE (màn Cài đặt → Google Drive)
   Một chỗ duy nhất để coi và đổi mọi thứ về việc nối ảnh với Google Drive:
   đang nối bằng tài khoản nào, đang đồng bộ thư mục nào, nhân sự được sửa
   trong thư mục nào, và lượt đồng bộ gần nhất ra sao.

   Dữ liệu lấy từ ba nơi:
     lm_drive_tt    tình trạng đồng bộ (chủ studio đọc được sẵn)
     lm_kho_cay     cây thư mục kèm số ảnh, để biết tên thư mục
     lm_kho_drive   email tài khoản đang nối (sql/lm-drive-man.sql). Hàm này là
                    cửa sổ DUY NHẤT nhìn vào lm_drive_the — nó chỉ trả email,
                    không bao giờ trả refresh token.

   Ba nút đổi đi qua:
     lm_kho_drive_goc(id)  ghi thư mục tổng chủ studio chọn vào lm_drive_tt.goc_dat
     lm_kho_drive_ngat()   xoá quyền vào Drive
     POST cdn/dong-bo      {viec:"ngay"|"quet-lai"} — worker hỏi lại Supabase bằng
                           chính phiên của người bấm rồi mới chạy
   Chạy với ?demo thì mọi thứ là dữ liệu mẫu, bấm thử thoải mái. */
(function () {
  "use strict";

  const CDN = "https://cdn.lammienstudio.com";
  const DEMO = !!(window.LM_KHO && LM_KHO.demo);
  const $d = (s) => document.querySelector(s);
  const el = () => document.getElementById("drWrap");
  const so = (x) => Number(x || 0).toLocaleString("vi-VN");
  const driveTm = (id) => "https://drive.google.com/drive/folders/" + id;

  /* ---------- Dữ liệu mẫu cho ?demo ---------- */
  const MAU = () => ({
    email: "lammienstudio22@gmail.com",
    noiLuc: "2026-12-24T18:07:00+07:00",
    quyenConHan: true,
    goc: "1gcoKbBwwiN78Gg3xrfy9FBztiqxZ16iy", gocTen: "2026", gocTk: "",
    dangQuet: false,
    lanCuoi: new Date(Date.now() - 42 * 1000).toISOString(),
    quetXong: "2026-12-27T09:12:00+07:00",
    luot: 37, buThem: 0, boDi: 11, canhBao: "", loi: "",
    kenhHet: new Date(Date.now() + 5 * 86400e3).toISOString(),
    conViec: 0,
    soTm: 412, soAnh: 118430, soVideo: 96, soKhac: 23, dungLuong: 1.42e12,
    cay: [
      { id: "1gcoKbBwwiN78Gg3xrfy9FBztiqxZ16iy", cha: null, ten: "2026", anh: 118430 },
      { id: "1thang10", cha: "1gcoKbBwwiN78Gg3xrfy9FBztiqxZ16iy", ten: "Tháng 10", anh: 38120 },
      { id: "1thang11", cha: "1gcoKbBwwiN78Gg3xrfy9FBztiqxZ16iy", ten: "Tháng 11", anh: 41025 },
      { id: "1thang12", cha: "1gcoKbBwwiN78Gg3xrfy9FBztiqxZ16iy", ten: "Tháng 12", anh: 39285 },
      { id: "1hauky0000000000000000", cha: "1gcoKbBwwiN78Gg3xrfy9FBztiqxZ16iy", ten: "Hậu kỳ", anh: 0 },
      { id: "1goc12", cha: "1thang12", ten: "Ảnh gốc", anh: 31020 },
      { id: "1chon12", cha: "1thang12", ten: "Ảnh đã chọn", anh: 8265 },
    ],
  });

  const D = { tt: null, loi: "", dangNap: false, hop: null, nhap: "", demoDoi: [], doiCho: false, linkNoi: "" };

  /* ---------- Đọc kho thật ---------- */
  async function kho() {
    const c = window.claude;
    return c && c.kho ? await c.kho() : null;
  }
  async function nap(batBuoc) {
    if (D.dangNap || (D.tt && !batBuoc)) return;
    D.dangNap = true;
    try {
      if (DEMO) { D.tt = MAU(); D.loi = ""; return; }
      const SB = await kho();
      if (!SB) throw new Error("Chưa đăng nhập");
      const { data: tt, error } = await SB.from("lm_drive_tt").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      const cay = await SB.rpc("lm_kho_cay").then((r) => (r.error ? null : r.data)).catch(() => null);
      // Hàm này có thể chưa được tạo trên kho: thiếu thì để trống, không coi là lỗi màn hình
      const tk = await SB.rpc("lm_kho_drive").then((r) => (r.error ? null : r.data)).catch(() => null);
      D.tt = gop(tt, cay, tk);
      D.loi = "";
    } catch (e) {
      console.error("Google Drive", e);
      D.loi = /fetch|network/i.test(e && e.message) ? "Mất mạng, kiểm tra lại đường truyền." : (e.message || "Không đọc được tình trạng đồng bộ.");
    } finally {
      D.dangNap = false;
      if (dangODay()) ve();
    }
  }
  function gop(tt, cay, tk) {
    const ds = (cay && cay.tm) || [];
    const ten = (id) => { const r = ds.find((x) => x[0] === id); return r ? r[1 + 1] : ""; };
    const tong = ds.reduce((t, r) => ({ tm: t.tm + 1, a: t.a + (r[3] || 0), v: t.v + (r[4] || 0), k: t.k + (r[5] || 0), b: t.b + Number(r[6] || 0) }),
      { tm: 0, a: 0, v: 0, k: 0, b: 0 });
    return {
      email: (tk && tk.email) || "", noiLuc: (tk && tk.noi_luc) || "", gocDat: (tk && tk.goc_dat) || "",
      gocTk: (tk && tk.goc_tk) || "", quyenConHan: !(tt && tt.loi && /invalid_grant|không còn cho/i.test(tt.loi)),
      goc: (tt && tt.goc) || (cay && cay.goc) || "", gocTen: ten((tt && tt.goc) || (cay && cay.goc)) || "",
      dangQuet: !!(tt && tt.dang_quet), lanCuoi: tt && tt.lan_cuoi, quetXong: tt && tt.quet_xong,
      // bu_them: lượt quét vừa rồi thêm mới bao nhiêu mục. bo_di: bỏ bao nhiêu mục
      // không còn trong thư mục đồng bộ (lm_drive_ket_thuc → lm_drive_mat), KHÔNG
      // phải "thư mục đọc không được" — 28/12/2026 từng ghi nhầm nhãn này.
      luot: (tt && tt.luot) || 0, buThem: (tt && tt.bu_them) || 0, boDi: (tt && tt.bo_di) || 0,
      canhBao: (tt && tt.canh_bao) || "", loi: (tt && tt.loi) || "",
      kenhHet: tt && tt.kenh && tt.kenh.het, conViec: 0,
      soTm: Math.max(0, tong.tm - 1), soAnh: tong.a, soVideo: tong.v, soKhac: tong.k, dungLuong: tong.b,
      cay: ds.map((r) => ({ id: r[0], cha: r[1], ten: r[2], anh: r[3] || 0 })),
    };
  }

  /* ---------- Chữ nghĩa ---------- */
  function cachDay(iso) {
    if (!iso) return "chưa bao giờ";
    const g = (Date.now() - new Date(iso).getTime()) / 1000;
    if (g < 0) return "sắp tới";
    if (g < 90) return "vừa xong";
    if (g < 5400) return Math.round(g / 60) + " phút trước";
    if (g < 172800) return Math.round(g / 3600) + " giờ trước";
    return Math.round(g / 86400) + " ngày trước";
  }
  function conLai(iso) {
    if (!iso) return "";
    const g = (new Date(iso).getTime() - Date.now()) / 1000;
    if (g <= 0) return "đã hết hạn";
    if (g < 5400) return "còn " + Math.round(g / 60) + " phút";
    if (g < 172800) return "còn " + Math.round(g / 3600) + " giờ";
    return "còn " + Math.round(g / 86400) + " ngày";
  }
  const dungLuong = (b) => {
    b = Number(b || 0);
    if (!b) return "—";
    const k = ["B", "KB", "MB", "GB", "TB"];
    let i = 0; while (b >= 1024 && i < k.length - 1) { b /= 1024; i++; }
    return (i >= 3 ? b.toFixed(2) : Math.round(b)) + " " + k[i];
  };
  const ngayGio = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, "0");
    return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} lúc ${p(d.getHours())}:${p(d.getMinutes())}`;
  };

  /* ---------- Vẽ ---------- */
  const ic = (n) => `<svg class="ic" aria-hidden="true"><use href="#ic-${n}"></use></svg>`;
  const kv = (k, v, note) => `<div class="kv"><span>${k}</span><span>${v}${note ? `<div class="note">${note}</div>` : ""}</span></div>`;
  const oSo = (nhan, tri, phu) => `<div class="stat"><small>${esc(nhan)}</small><b>${tri}</b>${phu ? `<small>${esc(phu)}</small>` : ""}</div>`;

  function theTaiKhoan(t) {
    const co = !!t.email;
    return `<div class="card">
      <div class="row" style="margin-bottom:6px"><h2 style="margin:0">Tài khoản Google</h2><span class="spacer"></span>
        ${co ? `<span class="tt ${t.quyenConHan ? "giaoanh" : "huy"}">${t.quyenConHan ? "Đang nối" : "Mất quyền"}</span>` : `<span class="tag w">Chưa nối</span>`}</div>
      <p class="note" style="margin:0 0 10px">Toàn bộ ảnh nằm trên Google Drive của tài khoản này. App chỉ đọc danh sách tệp, không giữ bản sao ảnh.</p>
      ${co ? kv("Tài khoản", `<b>${esc(t.email)}</b>`, t.noiLuc ? "nối ngày " + ngayGio(t.noiLuc) : "")
           : `<div class="banner warn">Chưa nối tài khoản nào. Ảnh sẽ không tự về app cho tới khi nối.</div>`}
      ${!t.quyenConHan && co ? `<div class="banner warn" style="margin-top:8px">Google đã thu lại quyền. Nối lại bằng đúng tài khoản studio thì ảnh chạy tiếp.</div>` : ""}
      <div class="row" style="margin-top:14px">
        <button class="btn" data-dr="noi">${ic("taikhoan")}${co ? "Đổi sang tài khoản khác" : "Nối tài khoản Google"}</button>
        ${co ? `<span class="spacer"></span><button class="btn danger" data-dr="ngat">${ic("xoa")}Ngắt kết nối</button>` : ""}
      </div>
      ${D.linkNoi ? `<div class="banner warn" style="margin-top:10px">Trình duyệt chặn mở thẻ mới. <a href="${esc(D.linkNoi)}" target="_blank" rel="noopener">Bấm vào đây để mở trang nối</a> (chỉ dùng được một lần, trong 10 phút).</div>` : ""}
      <p class="note" style="margin:10px 0 0">Thẻ mới sẽ mở ra trang của Google: chọn tài khoản Gmail chứa ảnh của studio rồi đánh dấu ô cho phép xem và sửa tệp Drive.${co ? " Nối xong là thay hẳn tài khoản cũ — ảnh trên Drive cũ không mất, nhưng app thôi nhìn thấy chúng cho tới khi bạn chia sẻ thư mục cho tài khoản mới." : ""}</p>
    </div>`;
  }

  // Đổi tài khoản Google không làm ảnh chuyển sang Drive của tài khoản mới.
  // Người dùng dễ tưởng là chuyển theo, nên hỏi lại cho rõ.
  const canHoiGoc = (t) => !!t.email && !!t.goc && t.gocTk !== t.email;
  function theThuMuc(t) {
    return `<div class="card">
      <h2>Thư mục đồng bộ</h2>
      <p class="note" style="margin-top:-6px">App chỉ nhìn vào một thư mục tổng trên Drive. Mọi thứ nằm ngoài nó thì app không biết tới.</p>
      ${canHoiGoc(t) ? `<div class="banner warn">
        <b>Đang nối bằng ${esc(t.email)} — thư mục đồng bộ có đúng ý chưa?</b>
        App vẫn đồng bộ thư mục <b>${esc(t.gocTen || t.goc)}</b>. Đổi tài khoản Google không làm ảnh chuyển sang Drive của tài khoản mới: ảnh nằm nguyên chỗ cũ, và app vẫn đọc được chừng nào tài khoản này còn xem được thư mục đó.
        <div class="row" style="margin-top:10px"><button class="btn" data-dr="doi-goc">Chọn thư mục cho tài khoản này</button>
          <button class="btn ghost" data-dr="giu-goc">Giữ thư mục này</button></div></div>` : ""}
      ${kv("Thư mục tổng", t.goc ? `<b>${esc(t.gocTen || "(chưa đọc được tên)")}</b> <a href="${driveTm(t.goc)}" target="_blank" rel="noopener">mở trên Drive</a>` : '<span class="tag w">chưa chọn</span>',
        t.goc ? "mã " + esc(t.goc) : "")}
      ${t.gocDat && t.gocDat !== t.goc ? `<div class="banner warn" style="margin-top:10px">Vừa đổi sang thư mục khác. Máy đồng bộ sẽ quét lại trong ít phút, trong lúc đó màn Quản lí album còn thiếu.</div>` : ""}
      <div class="row" style="margin-top:12px"><button class="btn ghost" data-dr="doi-goc">${ic("anh")}Đổi thư mục tổng…</button></div>
    </div>`;
  }

  function theTinhTrang(t) {
    const chay = t.dangQuet
      ? `<span class="tt chupxong">Đang quét lại toàn bộ</span> <span class="note">lượt ${so(t.luot)}${t.conViec ? ` · còn ${so(t.conViec)} thư mục` : ""}</span>`
      : `<span class="tt giaoanh">Đang theo dõi thay đổi</span> <span class="note">hỏi lại Google mỗi phút</span>`;
    return `<div class="card">
      <div class="row" style="margin-bottom:6px"><h2 style="margin:0">Tình trạng đồng bộ</h2><span class="spacer"></span>${chay}</div>
      <div class="preview" style="margin:10px 0 4px">
        ${oSo("Thư mục", so(t.soTm))}
        ${oSo("Ảnh", so(t.soAnh))}
        ${oSo("Video", so(t.soVideo))}
        ${oSo("Dung lượng", dungLuong(t.dungLuong), t.soKhac ? so(t.soKhac) + " tệp khác" : "")}
      </div>
      ${kv("Lần đồng bộ gần nhất", esc(cachDay(t.lanCuoi)), t.lanCuoi ? ngayGio(t.lanCuoi) : "")}
      ${kv("Quét lại toàn bộ lần cuối", esc(cachDay(t.quetXong)), t.quetXong ? ngayGio(t.quetXong) : "")}
      ${t.kenhHet ? kv("Google báo thay đổi", esc(conLai(t.kenhHet)), "tự gia hạn trước khi hết") : ""}
      ${t.canhBao ? `<div class="banner warn" style="margin-top:10px">${esc(t.canhBao)}</div>` : ""}
      ${t.loi ? `<div class="banner warn" style="margin-top:10px"><b>Lượt gần nhất lỗi:</b> ${esc(t.loi)}</div>` : ""}
      ${t.boDi ? `<p class="note" style="margin:10px 0 0">Lượt quét gần nhất bỏ ${so(t.boDi)} mục không còn nằm trong thư mục đồng bộ. Ảnh trên Drive không bị xoá, app chỉ thôi bày ra.</p>` : ""}
      <div class="row" style="margin-top:14px">
        <button class="btn ghost" data-dr="ngay">Đồng bộ ngay</button>
        <span class="spacer"></span>
        <button class="btn ghost" data-dr="quet-lai">Quét lại từ đầu</button>
      </div>
      <p class="note" style="margin:10px 0 0">Bình thường không phải bấm gì: Google báo mỗi khi có thay đổi, và app tự hỏi lại mỗi phút. "Quét lại từ đầu" chỉ dùng khi thấy app và Drive lệch nhau.</p>
    </div>`;
  }

  /* ---------- Hộp chọn thư mục ---------- */
  function hopChon(t) {
    const h = D.hop;
    const ds = (t.cay || []).slice().sort((a, b) => (a.ten || "").localeCompare(b.ten || "", "vi"));
    const sau = (id, cap) => {
      const con = ds.filter((x) => x.cha === id);
      return con.map((x) => `<button type="button" class="drTm ${h.chon === x.id ? "on" : ""}" data-drtm="${esc(x.id)}" style="padding-left:${12 + cap * 18}px">
          ${ic("anh")}<span>${esc(x.ten)}</span><small>${x.anh ? so(x.anh) + " ảnh" : ""}</small></button>` + sau(x.id, cap + 1)).join("");
    };
    const goc = ds.find((x) => !x.cha);
    return `<div class="modal" id="drModal"><div class="modalBg" data-drdong></div><div class="sheet" id="drSheet">
      <div class="head"><div><h2>Đổi thư mục tổng</h2>
        <span class="note">Chọn thư mục trên Drive mà app sẽ theo dõi</span></div>
        <button class="close" data-drdong title="Đóng">${ic("dong")}</button></div>
      <div class="banner warn">Đổi thư mục tổng là app quét lại từ đầu. Album đã chia sẻ cho khách trỏ tới thư mục cũ sẽ không còn mở được.</div>
      <div class="f"><label for="drLink">Dán link thư mục trên Drive</label>
        <input id="drLink" value="${esc(D.nhap)}" placeholder="https://drive.google.com/drive/folders/..." autocapitalize="off" spellcheck="false">
        <div class="note">Mở thư mục trên Drive rồi chép thanh địa chỉ. Dán mã thư mục cũng được.</div></div>
      ${canHoiGoc(t) ? `<p class="note" style="margin:-4px 0 0">Đang nối bằng <b>${esc(t.email)}</b>. Mở Drive của tài khoản này, vào thư mục muốn đồng bộ rồi chép thanh địa chỉ dán vào ô trên.</p>` : ""}
      <h3 style="margin-top:18px">Hoặc chọn trong thư mục đang đồng bộ${canHoiGoc(t) ? " (của tài khoản cũ)" : ""}</h3>
      <div class="drCay">${goc ? `<button type="button" class="drTm ${h.chon === goc.id ? "on" : ""}" data-drtm="${esc(goc.id)}">${ic("anh")}<span>${esc(goc.ten)}</span><small>${so(goc.anh)} ảnh</small></button>` + sau(goc.id, 1) : '<p class="note">Chưa đọc được cây thư mục.</p>'}</div>
      <div class="tkloi hidden" id="drLoi" role="alert"></div>
      <div class="row" style="margin-top:16px"><button class="btn ghost" data-drdong>Huỷ</button><span class="spacer"></span>
        <button class="btn" data-dr="luu-tm">Đổi thư mục tổng</button></div>
    </div></div>`;
  }

  function ve() {
    const w = el();
    if (!w) return;
    if (D.loi) { w.innerHTML = `<div class="card"><h2>Google Drive</h2><div class="banner warn">${esc(D.loi)}</div>
      <div class="row" style="margin-top:12px"><button class="btn ghost" data-dr="lai">Thử lại</button></div></div>`; return; }
    if (!D.tt) { w.innerHTML = `<div class="card"><h2>Google Drive</h2><p class="note">Đang đọc tình trạng đồng bộ…</p></div>`; nap(); return; }
    const t = D.tt;
    w.innerHTML = (DEMO ? `<div class="banner">Đây là bản xem thử: số liệu và thư mục bên dưới là dữ liệu mẫu, bấm thử thoải mái, không đụng gì tới Drive thật.</div>` : "")
      + theTaiKhoan(t) + theThuMuc(t) + theTinhTrang(t)
      + (D.hop ? hopChon(t) : "");
    if (D.hop) { const i = document.getElementById("drLink"); if (i) setTimeout(() => i.focus(), 30); }
  }

  const dangODay = () => typeof S === "object" && S.tab === "settings" && S.muc === "sdrive";

  /* ---------- Việc ---------- */
  const maTuLink = (s) => {
    s = String(s || "").trim();
    const m = /\/folders\/([A-Za-z0-9_-]{10,})/.exec(s) || /^([A-Za-z0-9_-]{10,})$/.exec(s);
    return m ? m[1] : "";
  };
  function dongHop() { D.hop = null; D.nhap = ""; ve(); }

  /* Bảo máy đồng bộ chạy ngay. Nó chạy nền nên trả lời liền, màn hình đọc lại sau. */
  async function goiMay(viec) {
    const SB = await kho();
    if (!SB) throw new Error("Bạn cần đăng nhập lại");
    const { data: { session } } = await SB.auth.getSession();
    if (!session) throw new Error("Bạn cần đăng nhập lại");
    let r;
    try {
      r = await fetch(CDN + "/dong-bo", { method: "POST",
        headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ viec }) });
    } catch (e) { throw new Error("Mất mạng, chưa gọi được máy đồng bộ"); }
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).loi || "Máy đồng bộ chưa trả lời (" + r.status + ")");
  }
  /* Chạy một việc thật: khoá nút, báo lỗi bằng lời người thường, xong thì đọc lại tình trạng */
  async function that(nut, chu, lam) {
    const cu = nut && nut.textContent;
    if (nut) { nut.disabled = true; nut.textContent = "Đang làm…"; }
    try { await lam(); toast(chu); await nap(true); }
    catch (e) { console.error("Google Drive", e); toast(e.message || "Chưa làm được, thử lại sau ít giây."); }
    finally { if (nut && nut.isConnected) { nut.disabled = false; nut.textContent = cu; } }
  }

  async function lam(viec, nut) {
    const t = D.tt || {};
    if (viec === "lai") { D.loi = ""; D.tt = null; ve(); nap(true); return; }

    if (viec === "noi") {
      if (DEMO) { toast("Bản xem thử nên không mở trang nối thật."); return; }
      // Mở thẻ mới NGAY lúc bấm, kẻo xin vé xong trình duyệt coi là cửa sổ tự mở và chặn.
      // Viết luôn một dòng vào đó: thẻ mới nhảy lên trước mặt, để trống thì người dùng
      // tưởng hỏng. Cũng vì vậy mà ở đây không hỏi lại — hộp hỏi sẽ nằm khuất ở thẻ cũ.
      const the = window.open("about:blank", "_blank");
      const viet = (chu) => { if (!the || the.closed) return;
        try { the.document.write('<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Nối Google Drive</title><body style="font:17px/1.6 -apple-system,system-ui,sans-serif;max-width:460px;margin:14vh auto;padding:0 20px;color:#1C2230">' + chu); the.document.close(); } catch (e) {} };
      viet("Đang mở trang nối Google Drive…");
      D.linkNoi = "";
      try {
        const SB = await kho(); if (!SB) throw new Error("Bạn cần đăng nhập lại");
        const { data, error } = await SB.rpc("lm_kho_drive_ve"); if (error) throw error;
        const dc = CDN + "/noi?ve=" + encodeURIComponent(data);
        D.doiCho = true;                       // quay lại màn này thì đọc lại xem đã nối chưa
        if (the && !the.closed) the.location.replace(dc);
        else { D.linkNoi = dc; ve(); toast("Trình duyệt chặn mở thẻ mới, bấm đường dẫn vừa hiện"); }
      } catch (e) {
        console.error("Google Drive", e);
        const chu = e.message || "Chưa mở được trang nối, thử lại sau ít giây.";
        viet("<b>Chưa mở được trang nối</b><p>" + esc(chu) + "</p><p>Quay lại app và bấm lần nữa giúp mình.</p>");
        toast(chu);
      }
      return;
    }

    if (viec === "ngat") {
      const ok = await hoi({ tieuDe: "Ngắt kết nối Google Drive?", nguyHiem: true, oke: "Ngắt kết nối",
        noiDung: "Ảnh sẽ ngừng cập nhật về app ngay. Ảnh trên Drive không mất gì, và nối lại lúc nào cũng được. Album đang chia sẻ cho khách sẽ không xem được ảnh trong lúc ngắt." });
      if (!ok) return;
      if (DEMO) { D.tt = { ...t, email: "", noiLuc: "", dangQuet: false }; ghiDemo("Ngắt kết nối Google Drive"); ve(); toast("Đã ngắt kết nối (bản xem thử)"); return; }
      return that(nut, "Đã ngắt kết nối Google Drive", async () => {
        const SB = await kho(); if (!SB) throw new Error("Bạn cần đăng nhập lại");
        const { error } = await SB.rpc("lm_kho_drive_ngat"); if (error) throw error;
      });
    }

    if (viec === "doi-goc") { D.hop = { chon: t.goc }; D.nhap = ""; ve(); return; }

    if (viec === "giu-goc") {
      if (DEMO) { D.tt = { ...t, gocTk: t.email }; ghiDemo("Giữ nguyên thư mục cũ"); ve(); toast("Đã chốt giữ thư mục này (bản xem thử)"); return; }
      return that(nut, "Đã chốt giữ thư mục này", async () => {
        const SB = await kho(); if (!SB) throw new Error("Bạn cần đăng nhập lại");
        const { error } = await SB.rpc("lm_kho_drive_giu_goc"); if (error) throw error;
      });
    }

    if (viec === "luu-tm") {
      const h = D.hop; if (!h) return;
      const loi = (m) => { const e = document.getElementById("drLoi"); if (e) { e.textContent = m; e.classList.remove("hidden"); } };
      const dan = document.getElementById("drLink");
      const id = maTuLink(dan && dan.value) || h.chon;
      if (!id) return loi("Chưa chọn thư mục nào, cũng chưa dán link.");
      if (dan && dan.value.trim() && !maTuLink(dan.value)) return loi("Link này không phải link thư mục Drive. Link đúng có dạng .../drive/folders/<mã>");
      const ten = (t.cay || []).find((x) => x.id === id);
      const ok = await hoi({ tieuDe: "Đổi thư mục tổng?", nguyHiem: true, oke: "Đổi và quét lại",
        noiDung: `App sẽ bỏ danh sách cũ và quét lại từ đầu trong thư mục <b>${esc(ten ? ten.ten : id)}</b>. Kho hơn trăm nghìn ảnh thì quét mất vài giờ, trong lúc đó màn Quản lí album còn thiếu.` });
      if (!ok) return;
      if (DEMO) { D.tt = { ...t, goc: id, gocTen: ten ? ten.ten : "(thư mục vừa dán)", dangQuet: true, luot: t.luot + 1, quetXong: null };
        ghiDemo("Đổi thư mục tổng sang " + (ten ? ten.ten : id)); dongHop(); toast("Đã đổi, đang quét lại (bản xem thử)"); return; }
      return that(nut, "Đã đổi thư mục, máy đồng bộ đang quét lại", async () => {
        const SB = await kho(); if (!SB) throw new Error("Bạn cần đăng nhập lại");
        const { error } = await SB.rpc("lm_kho_drive_goc", { p_id: id }); if (error) throw error;
        dongHop();
        await goiMay("ngay");          // chạy luôn, khỏi chờ lượt mỗi phút
      });
    }

    if (viec === "ngay" || viec === "quet-lai") {
      if (viec === "quet-lai") {
        const ok = await hoi({ tieuDe: "Quét lại từ đầu?", oke: "Quét lại",
          noiDung: "App đọc lại toàn bộ thư mục tổng. Không mất gì, chỉ tốn thời gian: kho lớn thì vài giờ. Dùng khi thấy app và Drive lệch nhau." });
        if (!ok) return;
      }
      if (DEMO) {
        if (nut) { nut.disabled = true; nut.textContent = "Đang chạy…"; }
        await new Promise((r) => setTimeout(r, 900));
        D.tt = viec === "ngay" ? { ...t, lanCuoi: new Date().toISOString() }
                               : { ...t, dangQuet: true, luot: t.luot + 1, lanCuoi: new Date().toISOString() };
        ghiDemo(viec === "ngay" ? "Đồng bộ ngay" : "Quét lại từ đầu");
        ve(); toast(viec === "ngay" ? "Đã đồng bộ (bản xem thử)" : "Đang quét lại (bản xem thử)");
        return;
      }
      return that(nut, viec === "ngay" ? "Máy đồng bộ đang chạy" : "Đang quét lại từ đầu", async () => {
        await goiMay(viec);
        await new Promise((r) => setTimeout(r, 1500));   // chờ một nhịp cho lm_drive_tt kịp đổi
      });
    }
  }
  function ghiDemo(chu) { D.demoDoi.push({ luc: new Date().toISOString(), chu }); }

  /* ---------- Nối tay cầm ---------- */
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-drdong]")) { dongHop(); return; }
    const tm = e.target.closest("[data-drtm]");
    if (tm && D.hop) { D.hop.chon = tm.dataset.drtm; const i = document.getElementById("drLink"); if (i) { D.nhap = ""; i.value = ""; } ve(); return; }
    const b = e.target.closest("[data-dr]");
    if (!b) return;
    e.preventDefault();
    lam(b.dataset.dr, b);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && D.hop) dongHop(); });
  // Nối xong ở thẻ Google rồi quay lại đây: đọc lại cho thấy tài khoản mới ngay
  addEventListener("focus", () => { if (D.doiCho && dangODay()) { D.doiCho = false; nap(true); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && D.doiCho && dangODay()) { D.doiCho = false; nap(true); } });

  window.lmDrive = {
    ve: () => { if (!D.tt && !D.dangNap) nap(); ve(); },
    napLai: () => nap(true),
    _thu: { D, maTuLink, dungLuong, cachDay, conLai, gop },
  };
})();
