/* Lam Miên Studio — PHÂN QUYỀN (màn Cài đặt → Phân quyền)
   Bên trái là danh sách vai trò, bên phải là chi tiết vai trò đang chọn.
   Mọi chỉnh sửa nằm trong bản nháp, chỉ ghi vào kho khi bấm "Lưu thay đổi".

   Một vai trò ở đây là hợp của hai thứ trong cấu hình:
     cfg.vaiTro  bộ quyền (xem được gì, làm được gì)
     cfg.roles   phần việc trong buổi chụp, có mức khoán (Vai trò và đơn giá)
   Hai thứ khớp nhau theo id. Nhân sự mang id nào thì có bộ quyền của id đó.
   Đọc QUYEN, S, co… của trang chính lúc chạy, nên phải nạp trước mã chính. */
(function () {
  "use strict";

  /* ---------- Thông tin thêm cho từng quyền ---------- */
  // Quyền nên để chủ studio giữ: nhìn thấy tiền, chốt tiền công, đổi quyền người khác
  const NHAY = new Set(["duyet.chupxong", "duyet.giaoanh", "luong.xem.tatca", "thuchi.xem", "sodu.xem", "lich.huy", "caidat.vaitro"]);
  // Đã có trong danh sách nhưng app chưa dùng tới: bật hay tắt hiện chưa đổi được gì
  const CHUA = new Set(["lich.sua.dakhoa", "lich.huy", "tien.nhap", "luong.tratien", "khieunai.tao", "khieunai.xuly", "thietbi.ghi", "caidat.goi", "caidat.nhansu", "caidat.vaitro",
    "thuchi.xem", "baocao.xem", "sodu.xem", "thietbi.xem"].concat(LM_KHO.demo ? [] : ["anh.xem.tatca", "anh.xem.cuaminh", "anh.quanly", "anh.album", "anh.hauky"]));
  const IC_NHOM = { "Lịch chụp": "lich", "Khách hàng": "khach", "Ảnh": "anh", "Tiền khách": "sodu", "Duyệt": "trangthai", "Tạm ứng": "tamung", "Lương": "luong", "Khiếu nại": "thuyetminh", "Tài chính": "so", "Hệ thống": "caidat" };
  const IC_QUYEN = { "lich.tao": "them", "lich.sua": "sua", "lich.sua.dakhoa": "sua", "lich.huy": "xoa", "lich.phancong": "nhansu", "khach.sua": "sua",
    "tien.congno": "khach", "luong.dieuchinh": "thuong", "luong.tratien": "phieuluong", "thuchi.ghi": "tamung", "baocao.xem": "baocao", "sodu.xem": "sodu",
    "thietbi.xem": "thietbi", "thietbi.ghi": "thietbi", "caidat.goi": "goi", "caidat.nhansu": "nhansu", "caidat.vaitro": "phanquyen" };

  const tat = () => MOI_QUYEN.slice();
  const MAU = [
    ["trong", "Trống", []],
    ["tho", "Thợ chụp, makeup", ["lich.xem.cuaminh", "luong.xem.cuaminh", "khieunai.tao", "thuchi.ghi"]],
    ["sale", "Sale", ["lich.xem.tatca", "lich.xem.cuaminh", "lich.tao", "lich.sua", "tien.nhap", "tien.congno", "khach.xem", "khach.sua", "luong.xem.cuaminh", "khieunai.tao", "thuchi.ghi"]],
    ["ketoan", "Kế toán", ["lich.xem.tatca", "khach.xem", "tien.congno", "luong.xem.cuaminh", "luong.xem.tatca", "luong.dieuchinh", "luong.tratien", "thuchi.xem", "thuchi.ghi", "baocao.xem", "sodu.xem", "thietbi.xem"]],
    ["quanly", "Quản lý", null],                         // mọi quyền trừ sửa phân quyền
  ];
  const mauQuyen = (m) => (m[2] || tat().filter((q) => q !== "caidat.vaitro"));

  const MAU_AV = [1, 3, 2, 4, 5, 6];
  const KHOA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.2"></rect><path d="M8.3 10.5V7.8a3.7 3.7 0 0 1 7.4 0v2.7"></path></svg>';
  const SAO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"></path><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"></path></svg>';
  const ic = (t) => `<svg class="ic" aria-hidden="true"><use href="#ic-${t}"></use></svg>`;
  const bo = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
  const chuCai = (t) => { const w = String(t || "?").trim().split(/\s+/).filter(Boolean); return ((w.length > 1 ? w[0][0] + w[1][0] : (w[0] || "?")[0]) || "?").toUpperCase(); };

  /* ---------- Bản nháp ---------- */
  const PQ = { nhap: null, goc: "", chon: "__chu", tim: "", dong: new Set(), dau: "" };
  const el = document.getElementById("pqWrap");

  function dungNhap() {
    const c = S.cfgLive, ds = [], co = new Set();
    const tien = (id) => c.roles.find((r) => r.id === id);
    c.vaiTro.forEach((v) => { co.add(v.id); const r = tien(v.id);
      ds.push({ id: v.id, ten: v.ten, quyen: { ...v.quyen }, tien: !!r, tra: !!r && !r.noShoot, moi: false }); });
    // Phần việc có mức khoán nhưng chưa có bộ quyền: người mang nó hiện không có quyền nào
    c.roles.forEach((r) => { if (!co.has(r.id)) ds.push({ id: r.id, ten: r.name, quyen: {}, tien: true, tra: !r.noShoot, moi: false, thieu: true }); });
    PQ.nhap = ds; PQ.goc = JSON.stringify(ds); PQ.dau = cfgKy();
    if (PQ.chon !== "__chu" && !ds.some((v) => v.id === PQ.chon)) PQ.chon = "__chu";
  }
  const cfgKy = () => JSON.stringify([S.cfgLive.vaiTro, S.cfgLive.roles.map((r) => [r.id, r.name, r.noShoot]), S.cfgLive.staff.map((x) => x.roles)]);
  const goc = () => JSON.parse(PQ.goc);
  const doi = () => JSON.stringify(PQ.nhap) !== PQ.goc;
  function soDoi() {
    const g = goc(), n = PQ.nhap.filter((v) => { const o = g.find((x) => x.id === v.id); return !o || JSON.stringify(o) !== JSON.stringify(v); }).length;
    return n + g.filter((o) => !PQ.nhap.some((v) => v.id === o.id)).length;
  }
  const vaiDoi = (v) => { const o = goc().find((x) => x.id === v.id); return !o || JSON.stringify(o) !== JSON.stringify(v); };
  const nguoiCua = (id) => S.cfgLive.staff.filter((x) => x.active && (x.roles || []).includes(id)).map((x) => x.name);
  const soQuyen = (v) => MOI_QUYEN.filter((q) => v.quyen[q]).length;
  const dangChon = () => PQ.nhap.find((v) => v.id === PQ.chon);
  const suaDuoc = () => co("caidat.vaitro");
  const mauAv = (i) => `--av:var(--lm-pkg-${MAU_AV[i % 6]});--avn:var(--lm-pkg-${MAU_AV[i % 6]}-wash)`;

  /* ---------- Vẽ ----------
     Màn chia vùng, vùng nào đổi mới vẽ lại vùng đó: gõ tên hay tìm quyền không bị mất con trỏ. */
  const VUNG = {};
  function vung(id, html) {
    const o = document.getElementById("pqv_" + id);
    if (o && VUNG[id] !== html) { o.innerHTML = html; VUNG[id] = html; }
  }
  function khung(loai) {
    if (el.dataset.khung === loai) return;
    el.dataset.khung = loai; Object.keys(VUNG).forEach((k) => delete VUNG[k]);
    el.innerHTML = `<div class="pqTop"><p class="note">Tạo vai trò với bộ quyền phù hợp, rồi gán cho từng người ở Cài đặt → Nhân sự.</p><div id="pqv_them"></div></div>
      <div class="pqCols">
        <aside class="pqDs" aria-label="Danh sách vai trò"><div class="pqDsDau" id="pqv_dsdau"></div><div class="pqDsList" id="pqv_ds"></div></aside>
        <section class="pqCt" aria-live="polite">${loai === "chu" ? `<div id="pqv_chu"></div>` : `
          <div class="pqCtDau" id="pqv_dau"></div>
          <div class="pqThan">
            <div class="f"><label for="pq_ten">Tên vai trò</label><input id="pq_ten" data-pq="ten" maxlength="40" autocomplete="off"></div>
            <div id="pqv_tra"></div>
            <div class="pqQDau" id="pqv_qdau"></div>
            <div class="pqTim"><svg class="ic ic-s" aria-hidden="true"><use href="#ic-tim"></use></svg><input id="pq_tim" data-pq="tim" type="search" placeholder="Tìm quyền theo tên…" autocomplete="off" aria-label="Tìm quyền"></div>
            <div id="pqv_nhom"></div>
          </div>`}
          <div class="pqChan" id="pqv_chan"></div></section>
      </div>`;
  }

  function ve() {
    if (!el) return;
    if (!PQ.nhap || (!doi() && PQ.dau !== cfgKy())) dungNhap();   // có người khác vừa sửa mà mình chưa đổi gì: lấy bản mới
    const v = dangChon(), sua = suaDuoc(), giu = document.activeElement && el.contains(document.activeElement) ? document.activeElement.getAttribute("data-pq") : null;
    khung(v ? "vai" : "chu");

    vung("them", sua ? `<button type="button" class="btn" data-pq="them">${ic("them")}Thêm vai trò</button>` : "");
    vung("dsdau", `<b>Danh sách vai trò</b><span class="note">${PQ.nhap.length + 1} vai trò · ${MOI_QUYEN.length} quyền</span>`);
    vung("ds", `<button type="button" class="pqVai${!v ? " on" : ""}" data-pq="chon:__chu" ${!v ? 'aria-current="true"' : ""}>
        <span class="pqAv chu">${KHOA}</span><span class="pqVaiChu"><b>Chủ studio</b><small class="tot">Toàn quyền</small></span><span class="pqHt">Hệ thống</span></button>`
      + PQ.nhap.map((x, i) => { const n = soQuyen(x), nguoi = nguoiCua(x.id).length;
        return `<button type="button" class="pqVai${x.id === PQ.chon ? " on" : ""}" data-pq="chon:${esc(x.id)}" ${x.id === PQ.chon ? 'aria-current="true"' : ""}>
          <span class="pqAv" style="${mauAv(i)}">${esc(chuCai(x.ten))}</span>
          <span class="pqVaiChu"><b>${esc(x.ten || "(chưa đặt tên)")}</b><small>${n ? `${n} quyền` : '<span class="cam">Chưa có quyền nào</span>'} · ${nguoi ? `${nguoi} người` : "chưa ai"}</small></span>
          ${vaiDoi(x) ? '<span class="pqDot" title="Có thay đổi chưa lưu"></span>' : ""}</button>`; }).join(""));

    if (!v) {
      vung("chu", `<div class="pqCtDau"><span class="pqAv chu lon">${KHOA}</span><div class="pqTen"><b>Chủ studio <span class="pqHt">Hệ thống</span></b><small>Vai trò hệ thống · toàn quyền</small></div>
          <span class="pqChiDoc">${KHOA}Chỉ đọc</span></div>
        <div class="pqThan">
          <div class="pqHop khoa">${KHOA}<p>Đây là <b>vai trò hệ thống</b>: luôn có toàn bộ quyền, không đổi tên, xoá hay bớt quyền được.</p></div>
          <div class="pqToan"><span class="pqSao">${SAO}</span><div><b>Toàn quyền</b><p>Gồm mọi quyền đang có và các quyền thêm vào sau này.</p></div><span class="pqDem tot">${MOI_QUYEN.length} / ${MOI_QUYEN.length}</span></div>
          <div class="pqHop">${ic("taikhoan")}<p>Ai là chủ studio do mục <b>Tài khoản truy cập</b> quyết định, không gán ở đây.
            <button type="button" class="pqLink" data-pq="di:stk">Mở Tài khoản truy cập</button></p></div>
        </div>`);
    } else {
      const ten = document.getElementById("pq_ten"); if (document.activeElement !== ten) ten.value = v.ten;
      ten.disabled = !sua; ten.classList.toggle("bad", !String(v.ten || "").trim());
      const tim = document.getElementById("pq_tim"); if (document.activeElement !== tim) tim.value = PQ.tim;
      const nguoi = nguoiCua(v.id), i = PQ.nhap.indexOf(v);
      vung("dau", `<span class="pqAv lon" style="${mauAv(i)}">${esc(chuCai(v.ten))}</span>
        <div class="pqTen"><b>${esc(v.ten || "(chưa đặt tên)")}${v.moi ? ' <span class="pqHt moi">Mới</span>' : ""}</b>
          <small>${nguoi.length ? `${nguoi.length} người đang mang: ${esc(nguoi.join(", "))}` : v.moi ? "Lưu xong rồi gán cho người ở Cài đặt → Nhân sự" : "Chưa ai mang vai trò này"}</small></div>
        ${sua ? `<button type="button" class="btn danger mini" data-pq="xoa">${ic("xoa")}Xoá</button>` : ""}`);

      const khoaTra = v.tien || !sua;
      vung("tra", `<div class="pqHop tra"><span class="pqIc">${ic("lich")}</span><div>
          <b>Được chọn khi phân công nhân sự</b>
          <p>Khi bật, vai trò này hiện ở bước phân công của buổi chụp và có mức khoán trong Vai trò và đơn giá. Khi tắt, vai trò chỉ dùng để phân quyền.</p>
          ${v.tien ? `<p class="pqGhi">Vai trò này đang có trong <b>Vai trò và đơn giá</b>${v.tra ? "" : " nhưng chỉ hưởng lương cứng"}. Đổi cách tính tiền ở đó. <button type="button" class="pqLink" data-pq="di:sroles">Mở Vai trò và đơn giá</button></p>`
            : v.tra ? `<p class="pqGhi cam">Lưu xong, vai trò được thêm vào Vai trò và đơn giá với mức khoán 0đ. Nhớ vào đó đặt mức khoán.</p>` : ""}
        </div><label class="swt" title="${v.tien ? "Đổi ở Vai trò và đơn giá" : ""}"><input type="checkbox" data-pq="tra" ${v.tra ? "checked" : ""} ${khoaTra ? "disabled" : ""} aria-label="Được chọn khi phân công nhân sự"><span></span></label></div>`);

      const n = soQuyen(v), khop = MAU.find((m) => { const q = mauQuyen(m); return q.length === n && q.every((k) => v.quyen[k]); });
      vung("qdau", `<div class="row"><b>Quyền trong vai trò</b><span class="pqDem">${n}/${MOI_QUYEN.length} quyền</span><span class="spacer"></span><span class="note">Bật tắt để đổi quyền của vai trò</span></div>
        ${v.thieu && !n ? '<div class="pqHop cam">Vai trò này có mức khoán nhưng chưa có quyền nào: người chỉ mang vai trò này mở app ra sẽ không thấy gì. Chọn một mẫu bên dưới để bắt đầu.</div>' : ""}
        ${sua ? `<div class="pqMau"><span class="note">Bắt đầu nhanh từ mẫu</span><div class="chips">${MAU.map((m) => `<button type="button" class="chip" data-pq="mau:${m[0]}" aria-pressed="${khop === m}">${m[1]}</button>`).join("")}</div></div>` : ""}`);

      const t = bo(PQ.tim).trim(), ra = [];
      QUYEN.forEach(([nhom, ds]) => {
        const loc = ds.filter(([ma, tq]) => !t || bo(tq).includes(t) || ma.includes(t) || bo(nhom).includes(t)); if (!loc.length) return;
        const bat = ds.filter(([ma]) => v.quyen[ma]).length, mo = t || !PQ.dong.has(nhom), het = bat === ds.length;
        ra.push(`<div class="pqNhom${mo ? " mo" : ""}">
          <div class="pqNhomDau"><button type="button" class="pqNhomNut" data-pq="nhom:${esc(nhom)}" aria-expanded="${mo}">
              <svg class="ic ic-s pqMui" aria-hidden="true"><use href="#ic-chevron"></use></svg><span class="pqIc">${ic(IC_NHOM[nhom] || "phanquyen")}</span><span class="pqNhomTen">${esc(nhom)}</span></button>
            ${sua ? `<button type="button" class="pqLink" data-pq="ca:${esc(nhom)}">${het ? "Tắt hết" : "Bật hết"}</button>` : ""}
            <span class="pqDem${bat ? "" : " nhat"}">${bat}/${ds.length}</span></div>
          ${mo ? loc.map(([ma, tq]) => `<label class="pqQ${v.quyen[ma] ? " on" : ""}"><span class="pqIc">${ic(IC_QUYEN[ma] || IC_NHOM[nhom] || "phanquyen")}</span>
              <span class="pqQTen">${esc(tq)}${NHAY.has(ma) ? '<span class="pqTag nhay">Nhạy cảm</span>' : ""}${CHUA.has(ma) ? '<span class="pqTag chua" title="Quyền này đã có tên nhưng app chưa dùng tới, bật hay tắt hiện chưa đổi được gì">Chưa có tác dụng</span>' : ""}</span>
              <span class="swt"><input type="checkbox" data-pq="q:${ma}" ${v.quyen[ma] ? "checked" : ""} ${sua ? "" : "disabled"} aria-label="${esc(tq)}"><span></span></span></label>`).join("") : ""}</div>`);
      });
      vung("nhom", ra.join("") || `<p class="note pqRong">Không có quyền nào khớp “${esc(PQ.tim)}”.</p>`);
    }

    const m = doi() ? soDoi() : 0;
    vung("chan", sua ? `<span class="note" role="status">${PQ.loi ? `<span class="xau">${esc(PQ.loi)}</span>` : PQ.luu ? "Đang lưu…" : m ? `<b class="cam">${m} vai trò có thay đổi chưa lưu</b>` : "Chưa có thay đổi"}</span><span class="spacer"></span>
      <button type="button" class="btn neutral" data-pq="hoantac" ${m && !PQ.luu ? "" : "disabled"}>Hoàn tác</button>
      <button type="button" class="btn" data-pq="luu" ${m && !PQ.luu ? "" : "disabled"}>${ic("luu")}Lưu thay đổi</button>` : `<span class="note">Bạn chỉ xem được, không sửa được phân quyền.</span>`);

    if (giu && !el.contains(document.activeElement)) { const o = [...el.querySelectorAll("[data-pq]")].find((x) => x.getAttribute("data-pq") === giu); if (o) o.focus({ preventScroll: true }); }
  }

  /* ---------- Thao tác ---------- */
  async function themVai() {
    const ten = await hoiChu({ tieuDe: "Thêm vai trò", nhan: "Tên vai trò, VD: Trợ lý, Kế toán", oke: "Thêm" });
    const t = String(ten || "").trim(); if (!t) return;
    if (trungTen(t)) { toast(`Đã có vai trò “${t}”`); return; }
    const dung = new Set([...PQ.nhap.map((v) => v.id), ...S.cfgLive.roles.map((r) => r.id), ...goc().map((v) => v.id)]);
    let id = staffSlug(t); while (dung.has(id)) id += "-2";
    PQ.nhap.push({ id, ten: t, quyen: {}, tien: false, tra: false, moi: true });
    PQ.chon = id; PQ.tim = ""; PQ.loi = ""; ve();
    const o = document.getElementById("pq_ten"); if (o) o.focus();
  }
  const trungTen = (t, tru) => bo(t).trim() === bo("Chủ studio") || PQ.nhap.some((v) => v !== tru && bo(v.ten).trim() === bo(t).trim());

  async function xoaVai() {
    const v = dangChon(); if (!v) return;
    if (v.tien) {
      const di = await hoi({ tieuDe: `Chưa xoá được “${v.ten}”`, oke: "Mở Vai trò và đơn giá",
        noiDung: `<p>Vai trò này có mức khoán và có thể đã có trong phân công của các buổi chụp cũ.</p><p class="note">Để bảng lương cũ không bị đổi, hãy xoá nó ở Cài đặt → Vai trò và đơn giá. Ở đây chỉ xoá được vai trò dùng để phân quyền.</p>` });
      if (di) chonMuc("settings", "sroles");
      return;
    }
    const nguoi = nguoiCua(v.id);
    if (!v.moi) {
      const ok = await hoi({ tieuDe: `Xoá vai trò “${v.ten}”?`, oke: "Xoá", nguyHiem: true,
        noiDung: nguoi.length ? `<p>${esc(nguoi.join(", "))} đang mang vai trò này và sẽ mất các quyền của nó.</p><p class="note">Chưa xoá hẳn: bấm Lưu thay đổi mới xoá. Bấm Hoàn tác để lấy lại.</p>`
          : `<p class="note">Chưa xoá hẳn: bấm Lưu thay đổi mới xoá. Bấm Hoàn tác để lấy lại.</p>` });
      if (!ok) return;
    }
    PQ.nhap = PQ.nhap.filter((x) => x !== v); PQ.chon = "__chu"; PQ.loi = ""; ve();
  }

  async function luu() {
    if (!doi() || PQ.luu) return;
    const loi = (t, id) => { PQ.loi = t; if (id) PQ.chon = id; ve(); };
    for (const v of PQ.nhap) {
      if (!String(v.ten || "").trim()) return loi("Có vai trò chưa đặt tên.", v.id);
      if (trungTen(v.ten, v)) return loi(`Tên “${v.ten.trim()}” bị trùng.`, v.id);
    }
    const c = S.cfgLive, g = goc(), xoa = g.filter((o) => !PQ.nhap.some((v) => v.id === o.id)).map((o) => o.id);
    /* Chỉ vai trò được đổi tên ở màn này mới đổi theo trong bảng lương. Vai trò vốn có hai tên khác nhau
       (VD "Hậu kỳ" ở đây, "Retouch" trong bảng lương) thì để nguyên. */
    const ten = Object.fromEntries(PQ.nhap.filter((v) => { const o = g.find((x) => x.id === v.id); return o && o.ten !== v.ten; }).map((v) => [v.id, v.ten.trim()]));
    const roles = c.roles.map((r) => (ten[r.id] && ten[r.id] !== r.name ? { ...r, name: ten[r.id] } : r));
    PQ.nhap.filter((v) => !v.tien && v.tra).forEach((v) => roles.push(normRole({ id: v.id, name: v.ten.trim(), basis: "qty", rate: 0, unit: "buổi", defQty: 1, req: false })));
    const staff = xoa.length ? c.staff.map((x) => ({ ...x, roles: (x.roles || []).filter((r) => !xoa.includes(r)) })) : c.staff;
    const vaiTro = PQ.nhap.map((v) => ({ id: v.id, ten: v.ten.trim(), quyen: Object.fromEntries(MOI_QUYEN.filter((q) => v.quyen[q]).map((q) => [q, true])) }));
    const ghi = [];
    PQ.nhap.forEach((v) => { const o = g.find((x) => x.id === v.id), tq = (q) => (QUYEN.flatMap((n) => n[1]).find((x) => x[0] === q) || [q, q])[1];
      if (!o) return ghi.push(`Thêm vai trò ${v.ten.trim()}${v.tra ? " (có trong phân công)" : ""}: ${soQuyen(v)} quyền`);
      if (o.ten !== v.ten) ghi.push(`Đổi tên ${o.ten} → ${v.ten.trim()}`);
      const them = MOI_QUYEN.filter((q) => v.quyen[q] && !o.quyen[q]), bot = MOI_QUYEN.filter((q) => !v.quyen[q] && o.quyen[q]);
      if (them.length) ghi.push(`${v.ten.trim()} thêm: ${them.map(tq).join(", ")}`);
      if (bot.length) ghi.push(`${v.ten.trim()} bỏ: ${bot.map(tq).join(", ")}`);
      if (!o.tra && v.tra) ghi.push(`${v.ten.trim()} được chọn khi phân công nhân sự`); });
    xoa.forEach((id) => ghi.push(`Xoá vai trò ${g.find((o) => o.id === id).ten}`));
    PQ.luu = true; PQ.loi = ""; ve();
    try {
      const doc = { ...c, vaiTro, roles, staff, updatedAt: new Date().toISOString() };
      await S.db.doc("cfg/settings").set(doc);
      S.cfgLive = mergeCfg(doc); syncCfg();
      /* Biểu mẫu "Lưu cài đặt" đang có chỗ sửa dở thì nó không tự lấy bản mới. Đưa thay đổi
         của màn này vào đó luôn, kẻo lần bấm Lưu cài đặt sau ghi đè mất tên và vai trò vừa thêm. */
      if (S._settingsDirty && S.sForm) {
        S.sForm.roles.forEach((x) => { if (x.id && ten[x.id]) x.name = ten[x.id]; });
        PQ.nhap.filter((v) => !v.tien && v.tra && !S.sForm.roles.some((x) => x.id === v.id))
          .forEach((v) => S.sForm.roles.push({ id: v.id, name: v.ten.trim(), basis: "qty", rate: "", unit: "buổi", defQty: "1", firstOnly: false, req: false, noShoot: false }));
        if (xoa.length) S.sForm.staff.forEach((x) => { x.roles = (x.roles || []).filter((r) => !xoa.includes(r)); });
      }
      ghiNhatKy("cfg", "vaitro", "sua", "Sửa phân quyền", ghi);
      PQ.luu = false; dungNhap(); ve(); toast("Đã lưu phân quyền");
    } catch (e) { PQ.luu = false; ve(); handleWriteErr(e); }
  }

  el && el.addEventListener("click", (e) => {
    const n = e.target.closest("button[data-pq]"); if (!n || n.disabled) return;
    const [viec, ...gt] = n.getAttribute("data-pq").split(":"), g = gt.join(":"), v = dangChon();
    if (viec === "chon") { PQ.chon = g; PQ.tim = ""; PQ.loi = ""; ve(); if (window.matchMedia("(max-width:760px)").matches) el.querySelector(".pqCt").scrollIntoView({ block: "start", behavior: "smooth" }); return; }
    if (viec === "them") return themVai();
    if (viec === "xoa") return xoaVai();
    if (viec === "luu") return luu();
    if (viec === "hoantac") { PQ.nhap = goc(); if (!dangChon()) PQ.chon = "__chu"; PQ.loi = ""; ve(); toast("Đã trả lại như lần lưu trước"); return; }
    if (viec === "di") return chonMuc("settings", g);
    if (viec === "nhom") { PQ.dong.has(g) ? PQ.dong.delete(g) : PQ.dong.add(g); ve(); return; }
    if (!v || !suaDuoc()) return;
    if (viec === "ca") { const ds = (QUYEN.find((x) => x[0] === g) || [, []])[1], het = ds.every(([ma]) => v.quyen[ma]);
      ds.forEach(([ma]) => { if (het) delete v.quyen[ma]; else v.quyen[ma] = true; }); }
    else if (viec === "mau") { const m = MAU.find((x) => x[0] === g); v.quyen = Object.fromEntries(mauQuyen(m).map((q) => [q, true])); toast(`Đã áp mẫu ${m[1]}. Bấm Hoàn tác nếu nhầm.`); }
    PQ.loi = ""; ve();
  });
  el && el.addEventListener("change", (e) => {
    const k = e.target.getAttribute("data-pq") || "", v = dangChon(); if (!v || !suaDuoc()) return;
    if (k.startsWith("q:")) { if (e.target.checked) v.quyen[k.slice(2)] = true; else delete v.quyen[k.slice(2)]; }
    else if (k === "tra" && !v.tien) v.tra = e.target.checked;
    else return;
    PQ.loi = ""; ve();
  });
  el && el.addEventListener("input", (e) => {
    const k = e.target.getAttribute("data-pq");
    if (k === "tim") { PQ.tim = e.target.value; ve(); }
    else if (k === "ten") { const v = dangChon(); if (v && suaDuoc()) { v.ten = e.target.value; PQ.loi = ""; ve(); } }
  });
  el && el.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && e.target.getAttribute("data-pq") === "tim" && PQ.tim) { PQ.tim = ""; e.target.value = ""; ve(); }
  });

  window.lmPhanQuyen = { ve, coThayDoi: () => !!PQ.nhap && doi(), _thu: { PQ, dungNhap, MAU, CHUA, NHAY } };
})();
