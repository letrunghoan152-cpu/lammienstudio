/* Khung điện thoại (≤ 900px): thanh nút ở đáy, hộp Menu, hộp chọn tháng, hộp lọc, khoá cuộn.
   Nạp SAU mã chính trong index.html vì dùng NAV, S, changeMonth… Phần nhìn nằm ở assets/ios.css.
   Không có dữ liệu riêng: mọi nút ở đây đều bấm hộ nút gốc hoặc gọi hàm gốc của trang. */
window.lmIos = (function () {
  const gon = matchMedia("(max-width:900px)"), goc = document.documentElement;
  const ic = (t, c = "") => `<svg class="ic ${c}" aria-hidden="true"><use href="#ic-${t}"></use></svg>`;
  const tao = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  // Chỉ thay chữ khi khác, để nút đang được ấn không bị vẽ lại giữa chừng
  const ghi = (el, html) => { if (el._cu !== html) { el._cu = html; el.innerHTML = html; } };

  // Safari iOS chỉ nhận :active khi trang có nghe touchstart
  document.addEventListener("touchstart", () => {}, { passive: true });

  /* ---------- Dựng khung ---------- */
  const day = tao(`<nav id="iosDay" aria-label="Mục chính"></nav>`);
  const nen = tao(`<div id="iosNen" aria-hidden="true"></div>`);
  const thang = tao(`<button type="button" id="iosThang" aria-haspopup="dialog"></button>`);
  const them = tao(`<button type="button" id="iosThem" hidden>${ic("them")}</button>`);
  const dongMenu = tao(`<button type="button" class="close" id="iosDongMenu" aria-label="Đóng menu">${ic("dong", "ic-s")}</button>`);
  const dau = (ten) => `<div class="head"><h2>${ten}</h2><button type="button" class="close" data-iosdong aria-label="Đóng">${ic("dong", "ic-s")}</button></div>`;
  const hopThang = tao(`<div class="modal hidden" id="thangModal"><div class="modalBg" data-iosdong></div>
    <div class="sheet ios" role="dialog" aria-label="Chọn tháng">${dau("Chọn tháng")}
      <div class="tgNam"><button type="button" class="navm" data-nam="-1" aria-label="Năm trước">${ic("chevron", "ic-s")}</button><b id="tgNam"></b>
        <button type="button" class="navm" data-nam="1" aria-label="Năm sau">${ic("chevron", "ic-s")}</button></div>
      <div class="tgLuoi" id="tgLuoi"></div>
      <div class="chan"><button type="button" class="btn ghost" id="tgNay">Tháng này</button></div></div></div>`);
  const hopLoc = tao(`<div class="modal hidden" id="locModal"><div class="modalBg" data-iosdong></div>
    <div class="sheet ios" role="dialog" aria-label="Bộ lọc">${dau('<span id="locTen"></span>')}<div id="locThan"></div>
      <div class="chan"><button type="button" class="btn" data-iosdong>Xong</button></div></div></div>`);
  document.body.append(nen, day, hopThang, hopLoc);
  document.querySelector(".main > header").append(thang, them);
  document.querySelector(".side .brand").append(dongMenu);
  const side = document.querySelector(".side");

  /* ---------- Hộp Menu ---------- */
  function menu(mo) {
    goc.classList.toggle("moMenu", mo);
    if (gon.matches) side.inert = !mo;
    if (mo) { side.scrollTop = 0; dongMenu.focus({ preventScroll: true }); }
    khoa();
  }
  nen.addEventListener("click", () => menu(false));
  dongMenu.addEventListener("click", () => menu(false));
  $("tabs").addEventListener("click", (e) => { if (!e.target.closest("button[data-tab]")) return; menu(false); if (gon.matches) scrollTo(0, 0); });
  $("tkHop").addEventListener("click", (e) => { if (e.target.closest('[data-tk="quanly"],[data-tk="thoat"]')) menu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (goc.classList.contains("moMenu")) menu(false);
    dongHop();
  });
  addEventListener("popstate", () => menu(false));

  /* ---------- Thanh nút ở đáy ----------
     Bốn mục đầu tiên người này được phép mở, theo thứ tự hay dùng; còn lại ở Menu. */
  const UU_TIEN = [["dash", "", "Tổng quan"], ["booking", "", "Lịch chụp"], ["kho", "", "Album"], ["ledger", "lg", "Thu chi"],
    ["khach", "", "Khách hàng"], ["ung", "", "Tạm ứng"], ["payroll", "pt", "Lương"], ["payroll", "slips", "Phiếu lương"]];
  function veDay() {
    const ds = NAV.flatMap((g) => g.muc), chon = [];
    for (const [tab, id, ten] of UU_TIEN) {
      const m = ds.find((x) => x.tab === tab && x.id === id);
      if (m && mucDuoc(m) && chon.length < 4) chon.push({ ...m, ten: /^Lương của tôi/.test(tenMuc(m)) ? "Lương" : /của tôi/.test(tenMuc(m)) ? tenMuc(m) : ten });
    }
    const dang = (m) => S.tab === m.tab && (!m.id || S.muc === m.id);
    const co4 = chon.some(dang);
    ghi(day, chon.map((m) => `<button type="button" data-tab="${m.tab}" data-muc="${m.id}"${dang(m) ? ' class="on" aria-current="page"' : ""}>${ic(m.ic)}<span>${m.ten}</span></button>`).join("")
      + `<button type="button" data-menu${co4 ? "" : ' class="on"'} aria-haspopup="dialog"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span>Menu</span></button>`);
    day.style.setProperty("--n", chon.length + 1);
  }
  day.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if ("menu" in b.dataset) return menu(true);
    const { tab, muc } = b.dataset;
    // Bấm lại mục đang mở thì cuộn về đầu trang, như thói quen trên iPhone
    if (b.classList.contains("on") && tab !== "kho") return scrollTo({ top: 0, behavior: REDUCE() ? "auto" : "smooth" });
    if (tab === "kho" && window.lmKhoAnh) lmKhoAnh.moThuMuc("");
    chonMuc(tab, muc); scrollTo(0, 0);
  });

  /* ---------- Nút + ở đầu trang: bấm hộ nút thêm của trang đang mở ---------- */
  const THEM = { booking: "bkNew", khach: "khNew", "ledger:lg": "lNew", "ledger:tb": "tbNew", ung: "uNew" };
  const nutThem = () => $(THEM[S.tab] || THEM[S.tab + ":" + S.muc] || "");
  them.addEventListener("click", () => { const n = nutThem(); if (n) n.click(); });

  /* ---------- Hộp chọn tháng ---------- */
  let nam = 0;
  const veThang = () => {
    $("tgNam").textContent = "Năm " + nam;
    const nay = today().slice(0, 7);
    $("tgLuoi").innerHTML = Array.from({ length: 12 }, (_, i) => {
      const m = `${nam}-${pad(i + 1)}`;
      return `<button type="button" data-m="${m}" class="${m === S.month ? "on" : ""}${m === nay ? " nay" : ""}"${m === S.month ? ' aria-current="true"' : ""}>Tháng ${i + 1}</button>`;
    }).join("");
  };
  thang.addEventListener("click", () => { nam = Number(S.month.slice(0, 4)); veThang(); moHop(hopThang); });
  hopThang.addEventListener("click", (e) => {
    const n = e.target.closest("[data-nam]"), m = e.target.closest("[data-m]");
    if (n) { nam += Number(n.dataset.nam); veThang(); }
    const chon = m ? m.dataset.m : e.target.closest("#tgNay") ? today().slice(0, 7) : "";
    if (!chon) return;
    dongHop();
    if (chon !== S.month) { if (S.pcDay && S.pcDay.slice(0, 7) !== chon) S.pcDay = chon === today().slice(0, 7) ? today() : chon + "-01"; changeMonth(chon); }
  });

  /* ---------- Hộp lọc ----------
     Mượn đúng các nút lọc gốc của trang (chuyển chỗ, không nhân bản) nên mọi tính năng giữ nguyên. */
  const LOC = [
    { k: "bk", ten: "Lọc buổi chụp", canh: "#bkKH .srch", o: [["Khoảng ngày", ["bkRange", "bkCus"]], ["Sắp xếp", ["bkSort"]]],
      dang: () => S.range && S.range !== "all" ? (document.querySelector("#bkRange .on") || {}).textContent || "" : "" },
    { k: "pc", ten: "Màu trên lịch", canh: "#pcToday", nhan: "Màu theo", o: [["", ["pcMau", "pcLeg"]]],
      dang: () => (document.querySelector("#pcMau .on") || {}).textContent || "" },
    { k: "kh", ten: "Lọc khách", canh: "#tab-khach .srch", o: [["", ["khLoc"]]],
      dang: () => S.khLoc && S.khLoc !== "all" ? (document.querySelector("#khLoc .on") || {}).textContent || "" : "" },
  ];
  const loc = $("locThan");
  LOC.forEach((l) => {
    l.nut = tao(`<button type="button" class="btn neutral iosLoc" aria-haspopup="dialog"></button>`);
    document.querySelector(l.canh).after(l.nut);
    l.hop = tao(`<div class="locK" hidden></div>`); loc.append(l.hop);
    l.moc = [];
    l.o.forEach(([nhan, ids]) => {
      const s = tao(`<section>${nhan ? `<h3>${nhan}</h3>` : ""}</section>`); l.hop.append(s);
      ids.forEach((id) => { const el = $(id), m = document.createComment(id); el.before(m); l.moc.push([el, m, s]); });
    });
    l.nut.addEventListener("click", () => {
      $("locTen").textContent = l.ten; LOC.forEach((x) => { x.hop.hidden = x !== l; }); moHop(hopLoc);
    });
  });
  loc.addEventListener("click", () => setTimeout(capNhat));
  loc.addEventListener("change", () => setTimeout(capNhat));
  function datLoc() { LOC.forEach((l) => l.moc.forEach(([el, moc, cho]) => gon.matches ? cho.append(el) : moc.after(el))); }

  /* ---------- Mở, đóng các hộp của khung ---------- */
  function moHop(h) { h.classList.remove("hidden"); moCuaSo(h.querySelector(".sheet")); }
  function dongHop() { [hopThang, hopLoc].forEach((h) => h.classList.add("hidden")); }
  [hopThang, hopLoc].forEach((h) => h.addEventListener("click", (e) => { if (e.target.closest("[data-iosdong]")) dongHop(); }));

  /* ---------- Khoá cuộn trang khi có hộp đang mở ----------
     Một chỗ duy nhất. Đặt trên <html> (không phải body) để thanh dính ở đầu không bị nhảy;
     bề ngang không đổi nhờ scrollbar-gutter trong ios.css. */
  function khoa() {
    const mo = document.querySelector(".modal:not(.hidden), #dlg[open], #tab-kho:not(.hidden) #lb:not([hidden])")
      || (gon.matches && (goc.classList.contains("moMenu") || document.querySelector(".tkMenu, #tab-kho:not(.hidden) #side.o, #tab-kho:not(.hidden) #ka-menu:not([hidden])")));
    goc.classList.toggle("khoa", !!mo);
  }
  const nhin = new MutationObserver(khoa);
  document.querySelectorAll(".modal").forEach((m) => nhin.observe(m, { attributes: true, attributeFilter: ["class"] }));
  nhin.observe($("tkHop"), { childList: true });
  const nhinKho = () => ["dlg", "lb", "side", "ka-menu"].forEach((id) => {
    const el = document.querySelector("#tab-kho #" + id);
    if (el && !el._nhin) { el._nhin = 1; nhin.observe(el, { attributes: true, attributeFilter: ["class", "hidden", "open"] }); }
  });

  /* Hộp tạo, sửa buổi chụp trả biểu mẫu về trang ngay khi đóng. Để lại một bản sao tĩnh cho hộp
     trượt xuống trọn vẹn; bản sao nằm sau bản gốc nên mã chỗ khác vẫn tìm đúng bản gốc. */
  const truotDuoc = window.CSS && CSS.supports("transition-behavior", "allow-discrete");
  function giuHinh(slot) {
    if (!slot || !truotDuoc || REDUCE()) return;
    const c = slot.cloneNode(true), a = slot.querySelectorAll("select"), cao = slot.parentElement.scrollTop;
    c.querySelectorAll("select").forEach((s, i) => { s.selectedIndex = a[i].selectedIndex; });
    c.querySelectorAll("[name]").forEach((x) => x.removeAttribute("name"));
    c.removeAttribute("id"); c.className = "giuHinh"; c.inert = true;
    slot.after(c); setTimeout(() => { slot.parentElement && (slot.parentElement.scrollTop = cao); });
    setTimeout(() => c.remove(), 420);
  }

  /* ---------- Gọi mỗi khi trang vẽ lại ---------- */
  function capNhat() {
    nhinKho();
    goc.classList.toggle("tabKho", S.tab === "kho");
    if (!gon.matches) return;
    veDay();
    thang.hidden = document.querySelector(".month").classList.contains("hidden");
    ghi(thang, `<span>Th ${Number(S.month.slice(5))}, ${S.month.slice(0, 4)}</span>${ic("chevron", "ic-s")}`);
    thang.setAttribute("aria-label", `Tháng ${Number(S.month.slice(5))} năm ${S.month.slice(0, 4)}, bấm để đổi`);
    const n = nutThem();
    them.hidden = !n || n.classList.contains("hidden");
    if (n) them.setAttribute("aria-label", n.textContent.trim());
    LOC.forEach((l) => { const d = l.dang(); ghi(l.nut, l.nhan ? `${l.nhan}: ${esc(d)}` : d ? esc(d) : "Lọc"); l.nut.classList.toggle("co", !!d && !l.nhan); });
  }
  function doiCo() {
    datLoc(); menu(false); if (!gon.matches) side.inert = false;
    renderNav(); render();
  }
  gon.addEventListener("change", doiCo);
  datLoc(); if (gon.matches) side.inert = true;
  renderNav(); capNhat();

  return { capNhat, giuHinh, khoa, menu };
})();
