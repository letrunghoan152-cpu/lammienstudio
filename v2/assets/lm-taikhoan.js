/* Lam Miên Studio — Ô TÀI KHOẢN ở góc dưới menu trái
   Ai đang đăng nhập, đổi mật khẩu, đổi tài khoản, đăng xuất.
   Chủ studio có thêm mục "Xem bằng mắt nhân sự": bật công tắc của một người là thấy
   app đúng như người đó thấy, không phải đăng xuất. Đây chỉ là đổi góc nhìn trên máy
   này (S.nhinNhu), tài khoản đăng nhập vẫn là chủ studio.
   Thông tin tài khoản lấy từ user.taiKhoan() của lớp kho dữ liệu đang chạy. */
(function () {
  "use strict";
  const TK = { tt: null, mo: false, moDs: false };   // moDs: danh sách nhân sự đang xổ ra
  const hop = document.getElementById("tkHop");
  const ic = (t) => `<svg class="ic" aria-hidden="true"><use href="#ic-${t}"></use></svg>`;
  const RA = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14"></path><path d="M10 8l-4 4 4 4M6 12h9"></path></svg>';
  const DOI = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7.5h11l-3-3M17 16.5H6l3 3"></path></svg>';
  const KHOA = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.2"></rect><path d="M8.3 10.5V7.8a3.7 3.7 0 0 1 7.4 0v2.7"></path></svg>';
  const MAT = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"></path><circle cx="12" cy="12" r="2.8"></circle></svg>';
  const chuCai = (t) => { const w = String(t || "?").trim().split(/\s+/).filter(Boolean); return (w.length > 1 ? w[w.length - 2][0] + w[w.length - 1][0] : (w[0] || "?")[0]).toUpperCase(); };
  const MAU = [1, 3, 2, 4, 5, 6], mau = (id) => { let h = 0; for (const c of String(id || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return MAU[h % 6]; };
  const av = (ten, id, lon) => `<span class="tkAv${lon ? " lon" : ""}" style="--av:var(--lm-pkg-${mau(id)});--avn:var(--lm-pkg-${mau(id)}-wash)">${esc(chuCai(ten))}</span>`;

  /* Tôi là ai: ghép thông tin đăng nhập với hồ sơ nhân sự trong Cài đặt */
  function toi() {
    const t = TK.tt || {}, live = S.cfgLive || S.cfg, nv = t.nhanSu ? (live.staff || []).find((x) => x.id === t.nhanSu) : null;
    const quyen = S.isOwner ? "chu" : (t.ghi === false || !S.canWrite) ? "xem" : "ghi";
    return { ...t, nv, ten: t.ten || (S.isOwner ? "chu" : ""), hoTen: (nv && nv.name) || t.ten || (S.isOwner ? "Chủ studio" : "Tài khoản"), quyen };
  }
  const tenVai = (nv) => (nv.roles || []).map((r) => (((S.cfgLive || S.cfg).vaiTro || []).find((v) => v.id === r) || {}).ten || r).join(" + ");

  function ve() {
    if (!hop) return;
    const m = toi(), nhin = S.isOwner ? nguoiHienTai() : null;
    hop.classList.toggle("dangNhin", !!nhin);
    const moi = TK.mo && !hop.querySelector(".tkMenu");      // chỉ trượt lên lúc vừa mở, bấm bên trong thì không trượt lại
    hop.innerHTML = `<button type="button" class="tkThe" data-tk="mo" aria-haspopup="true" aria-expanded="${TK.mo}">
        ${nhin ? av(nhin.name, nhin.id) : av(m.hoTen, m.ten)}
        <span class="tkTheChu">${nhin ? `<small>Đang xem bằng mắt</small><b>${esc(nhin.name)}</b>` : `<b>${esc(m.hoTen)}</b><small>${esc([m.ten, TK_QUYEN[m.quyen].ten].filter(Boolean).join(" · "))}</small>`}</span>
        <svg class="ic ic-s tkMui" aria-hidden="true"><use href="#ic-chevron"></use></svg></button>
      ${nhin ? `<button type="button" class="tkThoat" data-tk="thoat">${RA}Về lại chủ studio</button>` : ""}
      ${TK.mo ? `<div class="tkNen${moi ? " vao" : ""}" data-tk="dong"></div><div class="tkMenu${moi ? " vao" : ""}" role="dialog" aria-label="Tài khoản">${menu(m)}</div>` : ""}`;
    if (TK.mo) datViTri();
  }

  function menu(m) {
    const coMk = m.doiMatKhau && S.user && S.user.thanhVien;
    let h = `<div class="tkDau">${av(m.hoTen, m.ten, true)}<div><b>${esc(m.hoTen)}</b>
        <small>${esc(m.email || m.ten || "")}</small>
        <span class="tkNhan ${m.quyen}">${TK_QUYEN[m.quyen].ten}</span>${m.nv && tenVai(m.nv) ? `<span class="tkVai">${esc(tenVai(m.nv))}</span>` : ""}</div></div>
      <dl class="tkTt"><div><dt>Tên đăng nhập</dt><dd>${esc(m.ten || "—")}</dd></div>
        <div><dt>Quyền</dt><dd>${esc(TK_QUYEN[m.quyen].mo)}</dd></div>
        ${m.vaoLuc !== undefined ? `<div><dt>Đăng nhập</dt><dd>${esc(tkVaoLuc(m.vaoLuc))}</dd></div>` : ""}</dl>`;

    if (S.isOwner) {
      const ds = (S.cfgLive.staff || []).filter((x) => x.active && x.id !== m.nhanSu);
      const dang = nguoiHienTai();
      h += `<div class="tkMuc"><button type="button" class="tkMucDau" data-tk="ds" aria-expanded="${TK.moDs}">
          <span><b>Xem bằng mắt nhân sự</b><small>${dang ? `Đang xem: <span class="cam">${esc(dang.name)}</span>` : `${ds.length} người · bấm để chọn`}</small></span>
          <svg class="ic ic-s tkMucMui" aria-hidden="true"><use href="#ic-chevron"></use></svg></button>
        ${TK.moDs ? `<p class="tkMucGhi">Bật công tắc để thấy app đúng như người đó thấy. Không cần đăng xuất, tắt là về lại.</p>
        <div class="tkDs">${ds.map((x) => { const on = S.nhinNhu === x.id, vai = tenVai(x), n = Object.keys(quyenCua(x)).length;
          return `<label class="tkNv${on ? " on" : ""}">${av(x.name, x.id)}<span class="tkNvChu"><b>${esc(x.name)}</b><small>${vai ? `${esc(vai)} · ${n} quyền` : '<span class="cam">Chưa có vai trò, sẽ không thấy gì</span>'}</small></span>
            <span class="swt"><input type="checkbox" data-tk="nhin:${esc(x.id)}" ${on ? "checked" : ""} aria-label="Xem bằng mắt ${esc(x.name)}"><span></span></span></label>`; }).join("") || '<p class="note">Chưa có nhân sự nào đang làm.</p>'}</div>` : ""}</div>`;
    }
    h += `<div class="tkViec">
        ${S.isOwner ? `<button type="button" data-tk="quanly">${ic("taikhoan")}Quản lý tài khoản mọi người</button>` : ""}
        ${coMk ? `<button type="button" data-tk="matkhau">${KHOA}Đổi mật khẩu</button>` : ""}
        <button type="button" data-tk="doi">${DOI}Đổi tài khoản</button>
        <button type="button" data-tk="ra" class="xau">${RA}Đăng xuất</button></div>`;
    return h;
  }

  /* Menu nổi đặt theo vị trí ô tài khoản. Menu trái có thanh cuộn riêng nên không đặt bên trong được, sẽ bị cắt. */
  function datViTri() {
    const mn = hop.querySelector(".tkMenu"); if (!mn) return;
    if (window.matchMedia("(max-width:900px)").matches) { mn.style.left = mn.style.bottom = mn.style.top = ""; return; }
    const r = hop.querySelector(".tkThe").getBoundingClientRect();
    mn.style.left = Math.max(8, r.left) + "px";
    mn.style.bottom = Math.max(8, innerHeight - r.top + 8) + "px";
  }
  function dong() { if (!TK.mo) return; TK.mo = false; ve(); const b = hop.querySelector(".tkThe"); if (b) b.focus({ preventScroll: true }); }

  async function dangXuat(doi) {
    const m = toi();
    const ok = await hoi(doi
      ? { tieuDe: "Đổi sang tài khoản khác?", oke: "Đăng xuất và đổi", noiDung: `<p>App sẽ đăng xuất <b>${esc(m.ten || m.hoTen)}</b> rồi mở màn đăng nhập.</p><p class="note">Cần tên đăng nhập và mật khẩu của tài khoản kia. Chủ studio muốn xem như nhân sự thì dùng mục Xem bằng mắt nhân sự, khỏi đăng xuất.</p>` }
      : { tieuDe: "Đăng xuất?", oke: "Đăng xuất", noiDung: `<p>Lần sau mở app trên máy này sẽ phải đăng nhập lại.</p>` });
    if (!ok) return;
    if (!window.claude || typeof claude.dangXuat !== "function") { toast("Bản này chưa có đăng xuất."); return; }
    try { if (doi) sessionStorage.setItem("lm_doi_tk", m.ten || ""); } catch (e) {}
    await claude.dangXuat();
  }

  function moMatKhau() {
    const sh = $("khSheet"), m = toi();
    sh.classList.add("tk");
    sh.innerHTML = `<div class="head"><div><h2>Đổi mật khẩu</h2><span class="note">Tài khoản ${esc(m.ten)}. Máy đang dùng vẫn giữ đăng nhập.</span></div>
        <button class="close" data-kclose title="Đóng" aria-label="Đóng"><svg class="ic ic-s" aria-hidden="true"><use href="#ic-dong"></use></svg></button></div>
      <div class="f"><label for="tkMk1">Mật khẩu mới</label><div class="tkMkO"><input id="tkMk1" type="password" autocomplete="new-password" placeholder="Ít nhất 8 ký tự"><button type="button" class="tkHien" data-tkmk="hien" aria-label="Hiện mật khẩu">${MAT}</button></div></div>
      <div class="f"><label for="tkMk2">Nhập lại mật khẩu mới</label><input id="tkMk2" type="password" autocomplete="new-password"></div>
      <p class="note tkMkLoi" id="tkMkLoi" role="status"></p>
      <div class="row"><button class="btn ghost" data-kclose>Huỷ</button><span class="spacer"></span><button class="btn" id="tkMkLuu">Đổi mật khẩu</button></div>`;
    $("khModal").classList.remove("hidden"); animIn(sh); setTimeout(() => $("tkMk1").focus(), 60);
    sh.querySelector("[data-tkmk=hien]").onclick = () => { const a = $("tkMk1").type === "password" ? "text" : "password"; $("tkMk1").type = a; $("tkMk2").type = a; };
    const luu = async () => {
      const a = $("tkMk1").value, b = $("tkMk2").value, loi = (t) => { $("tkMkLoi").textContent = t; };
      if (a.length < 8) return loi("Mật khẩu cần ít nhất 8 ký tự.");
      if (new TextEncoder().encode(a).length > 72) return loi("Mật khẩu dài quá, bớt đi một chút.");
      if (a !== b) return loi("Hai lần nhập chưa giống nhau.");
      const n = $("tkMkLuu"); n.disabled = true; n.textContent = "Đang đổi…"; loi("");
      try { await S.user.thanhVien.goi("matkhau", { uid: m.uid || S.user.thanhVien.toi(), matKhau: a }); dongKhach(); toast("Đã đổi mật khẩu"); }
      catch (e) { loi(e.message || "Chưa đổi được, thử lại."); n.disabled = false; n.textContent = "Đổi mật khẩu"; }
    };
    $("tkMkLuu").onclick = luu;
    [$("tkMk1"), $("tkMk2")].forEach((o) => o.addEventListener("keydown", (e) => { if (e.key === "Enter") luu(); }));
  }

  function nhin(id) {
    S.nhinNhu = id || null; applyRole();
    const nv = nguoiHienTai(); toast(nv ? `Đang xem bằng mắt ${nv.name}` : "Đã về lại chủ studio");
  }

  if (hop) {
    hop.addEventListener("click", (e) => {
      const n = e.target.closest("[data-tk]"); if (!n || n.tagName === "INPUT") return;
      const k = n.getAttribute("data-tk");
      if (k === "mo") { TK.mo = !TK.mo; ve(); if (TK.mo) { const f = hop.querySelector(".tkMenu input, .tkMenu button"); if (f) f.focus({ preventScroll: true }); } return; }
      if (k === "dong") return dong();
      if (k === "ds") { TK.moDs = !TK.moDs; ve(); const o = hop.querySelector("[data-tk=ds]"); if (o) o.focus({ preventScroll: true }); return; }
      if (k === "thoat") return nhin(null);
      TK.mo = false; ve();
      if (k === "quanly") chonMuc("settings", "stk");
      else if (k === "matkhau") moMatKhau();
      else if (k === "doi") dangXuat(true);
      else if (k === "ra") dangXuat(false);
    });
    hop.addEventListener("change", (e) => {
      const k = e.target.getAttribute("data-tk") || ""; if (!k.startsWith("nhin:")) return;
      nhin(e.target.checked ? k.slice(5) : null);      // menu để mở để đổi qua lại cho nhanh
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && TK.mo) dong(); });
    window.addEventListener("resize", () => { if (TK.mo) datViTri(); });
  }

  window.lmTaiKhoan = {
    ve, dong,
    async nap(user) { try { TK.tt = user && user.taiKhoan ? await user.taiKhoan() : null; } catch (e) { console.error(e); TK.tt = null; } ve(); },
  };
})();
