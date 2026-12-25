-- ============================================================
--  Lam Miên — bản 2: chặn quyền ở máy chủ, phần 1 (chỉ thêm, chưa khoá gì)
--  Chạy sau lm-v2-schema.sql. Chạy lại được nhiều lần, không đụng dữ liệu.
--
--  Chủ studio đọc ghi thẳng bảng lm_docs như cũ. Nhân sự không chạm vào bảng
--  nữa mà đi qua ba hàm, mỗi hàm tự đối chiếu với Cài đặt → Phân quyền:
--    lm_xem()  trả tài liệu người gọi được thấy, đã bỏ phần không được thấy
--    lm_ghi()  nhận đúng những mục vừa sửa, mục không có quyền thì từ chối
--    lm_xoa()  xoá phiếu ứng của mình, khoản thưởng phạt
--  Thứ tự đưa lên: tệp này → app mới → lm-quyen-khoa.sql. Đảo lại thì app cũ
--  của nhân sự trắng trang.
-- ============================================================

-- ---------- 1. Người đang gọi là ai, được làm gì ----------
-- Bộ quyền mặc định, phải khớp VAITRO_MAC_DINH trong v2/index.html (sql/thu-quyen.mjs so hai bên).
create or replace function lm_quyen_mac() returns jsonb
  language sql immutable set search_path = public as
$$ select jsonb_agg(jsonb_build_object('id', v.id, 'quyen', (select jsonb_object_agg(k, true) from unnest(string_to_array(v.q, ' ')) k)))
   from (values
     ('sale',     'lich.xem.tatca lich.xem.cuaminh lich.tao lich.sua tien.nhap tien.congno khach.xem khach.sua luong.xem.cuaminh khieunai.tao thuchi.ghi anh.xem.tatca anh.quanly anh.album'),
     ('photo',    'lich.xem.cuaminh luong.xem.cuaminh khieunai.tao thuchi.ghi anh.xem.cuaminh anh.quanly'),
     ('makeup',   'lich.xem.cuaminh luong.xem.cuaminh khieunai.tao thuchi.ghi anh.xem.cuaminh'),
     ('retouch',  'lich.xem.cuaminh luong.xem.cuaminh khieunai.tao thuchi.ghi anh.xem.cuaminh anh.hauky'),
     ('takecare', 'lich.xem.cuaminh luong.xem.cuaminh khieunai.tao thuchi.ghi anh.xem.cuaminh')) v(id, q) $$;

-- Mảng JSON, hoặc mảng rỗng nếu giá trị không phải mảng
create or replace function lm_mang(j jsonb) returns jsonb
  language sql immutable set search_path = public as
$$ select case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end $$;

-- {chu, ghi, id, ten, vai:[…], q:{quyền:true}}; null nếu không phải người của studio hoặc đang bị khoá
create or replace function lm_toi() returns jsonb
  language plpgsql stable security definer set search_path = public as
$$ declare m lm_members; c jsonb; ns jsonb; vt jsonb; vai jsonb;
   begin
     select * into m from lm_members where uid = auth.uid() and not khoa;
     if not found then return null; end if;
     select data into c from lm_docs where col = 'cfg' and id = 'settings';
     select s into ns from jsonb_array_elements(lm_mang(c->'staff')) s where s->>'id' = m.staff_id limit 1;
     vai := lm_mang(ns->'roles');
     vt := lm_mang(c->'vaiTro');
     if jsonb_array_length(vt) = 0 then vt := lm_quyen_mac(); end if;
     return jsonb_build_object('chu', m.is_owner, 'ghi', m.can_write, 'id', m.staff_id, 'ten', nullif(trim(ns->>'name'), ''), 'vai', vai,
       'q', coalesce((select jsonb_object_agg(k.key, true) from jsonb_array_elements(vt) v, jsonb_each(coalesce(v->'quyen', '{}')) k
                      where vai ? (v->>'id') and k.value = 'true'), '{}'));
   end $$;

-- ---------- 2. Che phần không được thấy ----------
-- Có tên người này trong nhóm phân công không
create or replace function lm_co_ten(nhom jsonb, ten text) returns boolean
  language sql immutable set search_path = public as
$$ select coalesce(ten is not null and lm_mang(nhom) @> jsonb_build_array(jsonb_build_object('name', ten)), false) $$;

create or replace function lm_che_buoi(t jsonb, d jsonb) returns jsonb
  language plpgsql stable set search_path = public as
$$ declare q jsonb := t->'q'; ten text := t->>'ten'; het boolean := q ? 'luong.xem.tatca';
     minh boolean := q ? 'luong.xem.cuaminh'; cu jsonb := d; an text[];
   begin
     if not het then
       if jsonb_typeof(cu->'assign') = 'object' then
         -- người khác: chỉ còn tên. Tiền công, tiền cộng thêm, tiền thuê ngoài của họ không gửi về
         d := jsonb_set(d, '{assign}', coalesce((select jsonb_object_agg(e.key, coalesce((
             select jsonb_agg(case when q ? 'lich.phancong' or (minh and r->>'name' = ten) then r
                              else jsonb_strip_nulls(jsonb_build_object('name', r->'name', 'ngoai', r->'ngoai')) end order by n)
             from jsonb_array_elements(lm_mang(e.value)) with ordinality x(r, n)), '[]')) from jsonb_each(cu->'assign') e), '{}'));
       end if;
       if jsonb_typeof(cu#>'{banGia,rates}') = 'object' then
         d := jsonb_set(d, '{banGia,rates}', coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(cu#>'{banGia,rates}') e
           where minh and lm_co_ten(cu->'assign'->e.key, ten)), '{}'));
       end if;
     end if;
     if not q ? 'tien.congno' then
       an := array['price', 'fee', 'pay', 'pays', 'giaNiemYet'];
       -- tiền công tính theo % hợp đồng thì phải biết giá mới ra được lương của mình (hoặc của mọi người, nếu được xem)
       if exists (select 1 from jsonb_each(coalesce(cu#>'{banGia,rates}', '{}')) e where e.value->>'basis' = 'percent'
                  and (het and jsonb_array_length(lm_mang(cu->'assign'->e.key)) > 0 or minh and lm_co_ten(cu->'assign'->e.key, ten))) then an := array_remove(an, 'price'); end if;
       d := d - an;
     end if;
     return d;
   end $$;

-- Cài đặt: chỉ gửi những mục app của nhân sự cần. Mục lạ thêm sau này mặc định không gửi.
create or replace function lm_che_cfg(t jsonb, c jsonb) returns jsonb
  language plpgsql stable set search_path = public as
$$ declare q jsonb := t->'q'; het boolean := q ? 'luong.xem.tatca'; minh boolean := q ? 'luong.xem.cuaminh'; r jsonb;
   begin
     select coalesce(jsonb_object_agg(key, value), '{}') into r from jsonb_each(c)
       where key in ('coef', 'packages', 'vaiTro', 'loaiJob', 'studio', 'updatedAt');
     if c ? 'chiCats' then r := r || jsonb_build_object('chiCats', (select coalesce(jsonb_agg(x - 'budget' order by n), '[]')
       from jsonb_array_elements(lm_mang(c->'chiCats')) with ordinality y(x, n))); end if;
     if c ? 'roles' then r := r || jsonb_build_object('roles', (select coalesce(jsonb_agg(
         case when het or (minh and (t->'vai' ? (x->>'id') or exists (select 1 from lm_docs b where b.col = 'bookings' and lm_co_ten(b.data->'assign'->(x->>'id'), t->>'ten'))))
              then x else x || '{"rate":0}' end order by n), '[]') from jsonb_array_elements(lm_mang(c->'roles')) with ordinality y(x, n))); end if;
     if c ? 'staff' then r := r || jsonb_build_object('staff', (select coalesce(jsonb_agg(
         case when x->>'id' = t->>'id' then case when het or minh then x - 'note' else x - array['note', 'base', 'unpaid'] end
              when het then x - array['note', 'phone']
              else jsonb_build_object('id', x->'id', 'name', x->'name', 'roles', lm_mang(x->'roles'), 'active', x->'active' is distinct from 'false') end order by n), '[]')
       from jsonb_array_elements(lm_mang(c->'staff')) with ordinality y(x, n))); end if;
     return r;
   end $$;

-- Một tài liệu dưới mắt người gọi; null là không được thấy. Loại nào không ghi ở đây là chỉ chủ studio.
create or replace function lm_che(t jsonb, p_col text, p_id text, d jsonb) returns jsonb
  language plpgsql stable set search_path = public as
$$ declare q jsonb := t->'q'; ten text := t->>'ten';
   begin
     case p_col
     when 'bookings' then
       if q ? 'lich.xem.tatca' or (q ? 'lich.xem.cuaminh' and jsonb_typeof(d->'assign') = 'object'
            and exists (select 1 from jsonb_each(d->'assign') e where lm_co_ten(e.value, ten))) then return lm_che_buoi(t, d); end if;
     when 'khach' then
       if q ? 'khach.xem' then return d; end if;
       if q ? 'lich.tao' or q ? 'lich.sua' then return jsonb_build_object('ten', d->'ten'); end if;   -- để gõ đơn khỏi tạo trùng khách
     when 'cfg' then
       if p_id = 'settings' then return lm_che_cfg(t, d); end if;
     when 'locks' then
       return case when jsonb_typeof(d->'cfg') = 'object' then jsonb_set(d, '{cfg}', lm_che_cfg(t, d->'cfg')) else d - 'cfg' end;
     when 'adjust' then
       if q ? 'luong.xem.tatca' or (q ? 'luong.xem.cuaminh' and d->>'person' = ten) then return d; end if;
     when 'ungchi' then
       if q ? 'thuchi.ghi' and d->>'nguoi' = ten then return d; end if;
     else null;
     end case;
     return null;
   end $$;

create or replace function lm_xem(p_col text default null, p_id text default null) returns table (col text, id text, data jsonb)
  language plpgsql stable security definer set search_path = public as
$$ declare t jsonb := lm_toi();
   begin
     if t is null then return; end if;
     return query
       with x as materialized (
         select d.col c, d.id i, case when (t->>'chu')::boolean then d.data else lm_che(t, d.col, d.id, d.data) end v from lm_docs d
          where (p_col is null or d.col = p_col) and (p_id is null or d.id = p_id))
       select c, i, v from x where v is not null order by c, i;
   end $$;

-- ---------- 3. Ghi ----------
create or replace function lm_gio() returns text language sql stable set search_path = public as
$$ select to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') $$;
create or replace function lm_tu_choi(p text) returns void language plpgsql set search_path = public as
$$ begin raise exception using errcode = '42501', message = p; end $$;
create or replace function lm_thang_khoa(p text) returns boolean language sql stable set search_path = public as
$$ select exists (select 1 from lm_docs where col = 'locks' and id = p and data->'locked' = 'true') $$;
create or replace function lm_so(j jsonb) returns numeric language sql immutable set search_path = public as
$$ select case jsonb_typeof(j) when 'number' then (j#>>'{}')::numeric when 'string' then case when j#>>'{}' ~ '^-?\d+(\.\d+)?$' then (j#>>'{}')::numeric else 0 end else 0 end $$;
create or replace function lm_lay(d jsonb, k text[]) returns jsonb language sql immutable set search_path = public as
$$ select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(d) where key = any(k) $$;
-- Trạng thái buổi, như ttOf() trong app
create or replace function lm_tt_buoi(d jsonb) returns text language sql immutable set search_path = public as
$$ select case when d->>'trangThai' in ('datcoc','chupxong','giaoanh','huy','hoantien') then d->>'trangThai' when d->>'status' = 'cancel' then 'huy' else 'giaoanh' end $$;

-- Bản giá chốt lúc tạo buổi, như snapBanGia() trong app. Nhân sự không thấy đơn giá người khác nên máy chủ tự chép.
create or replace function lm_ban_gia(p_pkg text) returns jsonb
  language plpgsql stable set search_path = public as
$$ declare c jsonb; g jsonb; so jsonb;
   begin
     select data into c from lm_docs where col = 'cfg' and id = 'settings';
     select x->'soAnh' into so from jsonb_array_elements(lm_mang(c->'packages')) x where x->>'id' = p_pkg limit 1;
     if jsonb_typeof(so) is distinct from 'number' or lm_so(so) < 0 then
       select to_jsonb(lm_so(x->'defQty')) into so from jsonb_array_elements(lm_mang(c->'roles')) x where x->>'id' = 'retouch' limit 1; end if;
     select jsonb_build_object(
       'hs', coalesce(jsonb_object_agg(x->>'id', lm_so(x->'hs')), '{}'), 'giaGoi', coalesce(jsonb_object_agg(x->>'id', lm_so(x->'price')), '{}')) into g
       from jsonb_array_elements(lm_mang(c->'packages')) x;
     return g || jsonb_build_object('luc', lm_gio(), 'soAnh', coalesce(so, '0'),
       'coef', '{"outfit":0.25,"concept":0.5,"combo":0.5}'::jsonb || coalesce(c->'coef', '{}'),
       'rates', (select coalesce(jsonb_object_agg(x->>'id', jsonb_build_object('rate', lm_so(x->'rate'),
           'basis', case when x->>'basis' in ('cong','qty','percent') then x->>'basis' else 'qty' end,
           'defQty', case when coalesce(x->>'defQty', '') = '' then '""'::jsonb else to_jsonb(lm_so(x->'defQty')) end,
           'firstOnly', coalesce(x->'firstOnly' = 'true', false))), '{}') from jsonb_array_elements(lm_mang(c->'roles')) x));
   end $$;

-- Mã đơn LM-YYMMDD-NN: giữ mã app đề nghị nếu đúng ngày và chưa ai dùng, không thì lấy số kế tiếp
create or replace function lm_ma_moi(p_ma text) returns text
  language plpgsql set search_path = public as
$$ declare goc text := 'LM-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMMDD') || '-'; n int;
   begin
     perform pg_advisory_xact_lock(hashtext('lm_ma_moi'));
     if p_ma ~ ('^' || goc || '\d{2,4}$') and not exists (select 1 from lm_docs where col = 'bookings' and data->>'ma' = p_ma) then return p_ma; end if;
     select coalesce(max(substr(data->>'ma', length(goc) + 1)::int), 0) + 1 into n from lm_docs where col = 'bookings' and data->>'ma' ~ ('^' || goc || '\d{1,6}$');
     return goc || lpad(n::text, greatest(2, length(n::text)), '0');
   end $$;

create or replace function lm_ghi_buoi(t jsonb, p_id text, cu jsonb, sua jsonb, bo text[]) returns jsonb
  language plpgsql set search_path = public as
$$ declare q jsonb := t->'q'; ten text := t->>'ten'; d jsonb; k text; v jsonb; tt text; tc text;
     tien constant text[] := array['price', 'fee', 'pay', 'pays', 'giaNiemYet'];
     nd constant text[] := array['customer', 'khachId', 'date', 'month', 'time', 'phut', 'pkg', 'pkg2', 'outfits', 'concepts', 'loai', 'tenJob', 'note'] || tien;
   begin
     if cu is null then
       if not q ? 'lich.tao' then perform lm_tu_choi('Vai trò của bạn chưa được bật quyền tạo buổi chụp.'); end if;
       d := lm_lay(sua, nd) || jsonb_build_object('status', 'done', 'trangThai', 'datcoc', 'createdAt', lm_gio(),
         'banGia', lm_ban_gia(sua->>'pkg'), 'ma', lm_ma_moi(sua->>'ma'));
       if ten is not null then d := d || jsonb_build_object('nguoiTao', ten); end if;
       -- không có quyền phân công thì chỉ nhập đơn; người sale được ghi là người chốt đơn đó
       d := d || jsonb_build_object('assign', case when q ? 'lich.phancong' and jsonb_typeof(sua->'assign') = 'object' then sua->'assign'
         when ten is not null and t->'vai' ? 'sale' then jsonb_build_object('sale', jsonb_build_array(jsonb_build_object('name', ten, 'extra', 0, 'xnote', ''))) else '{}'::jsonb end);
     else
       d := cu;
       for k, v in select key, value from jsonb_each(sua) loop
         if k = 'trangThai' then
           tc := lm_tt_buoi(cu); tt := v#>>'{}';
           if tt is distinct from tc then
             if not coalesce((tc = 'datcoc' and tt = 'chupxong' and q ? 'duyet.chupxong') or (tt = 'giaoanh' and q ? 'duyet.giaoanh'
                 and (tc = 'chupxong' or (tc = 'datcoc' and q ? 'duyet.chupxong'))), false) then
               perform lm_tu_choi('Vai trò của bạn không được đổi trạng thái buổi chụp này.'); end if;
             d := d || jsonb_build_object('trangThai', tt);
             if tt = 'giaoanh' then d := d || jsonb_build_object('giaoAnhLuc', lm_gio()); end if;
             if tt = 'chupxong' or not d ? 'chupXongLuc' then d := d || jsonb_build_object('chupXongLuc', lm_gio()); end if;
           end if;
         elsif k = 'assign' then
           if not (q ? 'lich.phancong' and q ? 'lich.sua') or jsonb_typeof(v) <> 'object' then perform lm_tu_choi('Vai trò của bạn không được phân công nhân sự.'); end if;
           d := d || jsonb_build_object(k, v);
         elsif k = any(tien) and not q ? 'tien.congno' then
           -- app gửi kèm ô tiền đang trống vì người này không thấy tiền: giữ số cũ. Gõ số thật vào thì báo, không lờ đi.
           if (k in ('price', 'fee') and lm_so(v) <> 0 and v is distinct from cu->k) or (k = 'pays' and jsonb_array_length(lm_mang(v)) > 0) then
             perform lm_tu_choi('Vai trò của bạn không xem được tiền của khách nên không sửa được phần này.'); end if;
         elsif k = any(nd) then
           if not q ? 'lich.sua' then perform lm_tu_choi('Vai trò của bạn chưa được bật quyền sửa buổi chụp.'); end if;
           d := d || jsonb_build_object(k, v);
         elsif k = 'ma' and coalesce(cu->>'ma', '') = '' and q ? 'lich.sua' then
           d := d || jsonb_build_object(k, lm_ma_moi(v#>>'{}'));
         end if;     -- mục khác (bản giá, người tạo, ngày tạo, nguồn…) máy chủ giữ nguyên
       end loop;
       if q ? 'lich.sua' then d := d - array(select x from unnest(bo) x where x = any(nd) and (q ? 'tien.congno' or x <> all(tien))); end if;
     end if;
     if coalesce(d->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$' then perform lm_tu_choi('Ngày chụp không hợp lệ.'); end if;
     d := d || jsonb_build_object('month', left(d->>'date', 7), 'updatedAt', lm_gio());
     if lm_thang_khoa(d->>'month') or lm_thang_khoa(cu->>'month') then perform lm_tu_choi('Tháng này đã chốt lương, chỉ chủ studio sửa được.'); end if;
     return d;
   end $$;

-- p_sua: những mục vừa đổi (tạo mới thì là cả tài liệu); p_bo: tên mục bị bỏ. Trả về bản đã lưu, dưới mắt người gọi.
create or replace function lm_ghi(p_col text, p_id text, p_sua jsonb, p_bo text[] default '{}') returns jsonb
  language plpgsql security definer set search_path = public as
$$ declare t jsonb := lm_toi(); q jsonb := t->'q'; ten text := t->>'ten'; cu jsonb; d jsonb;
   begin
     if t is null or not (t->>'ghi')::boolean then perform lm_tu_choi('Tài khoản này không có quyền ghi.'); end if;
     if coalesce(p_id, '') !~ '^[A-Za-z0-9_-]{1,64}$' or jsonb_typeof(p_sua) is distinct from 'object' then perform lm_tu_choi('Dữ liệu gửi lên không hợp lệ.'); end if;
     select data into cu from lm_docs where col = p_col and id = p_id for update;
     if (t->>'chu')::boolean then d := (coalesce(cu, '{}') || p_sua) - p_bo;
     elsif cu is not null and p_col <> 'nhatky' and lm_che(t, p_col, p_id, cu) is null then perform lm_tu_choi('Vai trò của bạn không xem được mục này nên không sửa được.');
     else case p_col
       when 'bookings' then d := lm_ghi_buoi(t, p_id, cu, p_sua, coalesce(p_bo, '{}'));
       when 'khach' then
         if q ? 'khach.sua' then d := coalesce(cu, '{}') || lm_lay(p_sua, array['ten', 'phone', 'ghiChu', 'taoLuc']);
         elsif not (q ? 'lich.tao' or q ? 'lich.sua') then perform lm_tu_choi('Vai trò của bạn chưa được bật quyền sửa thông tin khách.');
         elsif cu is null then d := lm_lay(p_sua, array['ten', 'phone', 'taoLuc']);
         elsif coalesce(cu->>'phone', '') = '' or q ? 'khach.xem' then d := cu || lm_lay(p_sua, array['phone']);
         else perform lm_tu_choi('Khách này đã có số điện thoại trong danh mục.'); end if;
         if coalesce(trim(d->>'ten'), '') = '' then perform lm_tu_choi('Khách phải có tên.'); end if;
       when 'cfg' then     -- chỉ danh sách mẫu tên buổi chụp ở màn tạo đơn
         if not q ? 'lich.tao' or jsonb_typeof(p_sua->'loaiJob') is distinct from 'array' or p_sua - 'loaiJob' <> '{}' or cu is null then perform lm_tu_choi('Chỉ chủ studio sửa được cài đặt.'); end if;
         d := cu || p_sua;
       when 'nhatky' then
         if cu is not null then perform lm_tu_choi('Nhật ký không sửa được.'); end if;
         d := lm_lay(p_sua, array['loai', 'refId', 'hanhDong', 'tomTat', 'chiTiet', 'thang']) || jsonb_build_object('ai', coalesce(ten, 'Nhân sự'), 'luc', lm_gio());
       when 'ungchi' then
         if not q ? 'thuchi.ghi' or ten is null then perform lm_tu_choi('Vai trò của bạn chưa được bật quyền gửi phiếu ứng tiền.'); end if;
         if cu is not null then perform lm_tu_choi('Phiếu đã gửi thì không sửa được. Bỏ phiếu rồi gửi lại.'); end if;
         if coalesce(p_sua->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$' or lm_so(p_sua->'amount') <= 0 then perform lm_tu_choi('Phiếu thiếu ngày hoặc số tiền.'); end if;
         d := lm_lay(p_sua, array['date', 'cat', 'amount', 'nguon', 'note', 'anh'])
              || jsonb_build_object('nguoi', ten, 'month', left(p_sua->>'date', 7), 'trangThai', 'cho', 'daHoan', false, 'createdAt', lm_gio());
         if lm_thang_khoa(d->>'month') then perform lm_tu_choi('Tháng này đã chốt sổ, không ghi thêm được.'); end if;
       when 'adjust' then
         if not q ? 'luong.dieuchinh' or cu is not null then perform lm_tu_choi('Vai trò của bạn không được ghi thưởng, phạt, tạm ứng.'); end if;
         d := lm_lay(p_sua, array['month', 'person', 'type', 'amount', 'note']) || jsonb_build_object('createdAt', lm_gio());
         if lm_thang_khoa(d->>'month') then perform lm_tu_choi('Tháng này đã chốt lương, chỉ chủ studio sửa được.'); end if;
       else perform lm_tu_choi('Chỉ chủ studio sửa được mục này.');
     end case; end if;
     insert into lm_docs (col, id, data) values (p_col, p_id, d) on conflict (col, id) do update set data = excluded.data;
     return case when (t->>'chu')::boolean then d else lm_che(t, p_col, p_id, d) end;
   end $$;

create or replace function lm_xoa(p_col text, p_id text) returns void
  language plpgsql security definer set search_path = public as
$$ declare t jsonb := lm_toi(); q jsonb := t->'q'; cu jsonb; chu boolean := (t->>'chu')::boolean;
   begin
     if t is null or not (t->>'ghi')::boolean then perform lm_tu_choi('Tài khoản này không có quyền ghi.'); end if;
     select data into cu from lm_docs where col = p_col and id = p_id for update;
     if cu is null then return; end if;
     if not chu then
       if p_col = 'ungchi' then
         if lm_che(t, p_col, p_id, cu) is null or coalesce(cu->>'trangThai', 'cho') <> 'cho' then perform lm_tu_choi('Chỉ bỏ được phiếu của mình khi còn chờ duyệt.'); end if;
       elsif p_col = 'adjust' and q ? 'luong.dieuchinh' then
         if lm_thang_khoa(cu->>'month') then perform lm_tu_choi('Tháng này đã chốt lương, chỉ chủ studio sửa được.'); end if;
       else perform lm_tu_choi('Chỉ chủ studio xoá được mục này.'); end if;
     end if;
     delete from lm_docs where col = p_col and id = p_id;
   end $$;

-- ---------- 4. Báo có thay đổi ----------
-- Realtime gửi nguyên cả dòng, nên nhân sự không nghe lm_docs mà nghe bảng này: chỉ nói loại nào, mã nào vừa đổi.
create table if not exists lm_nhip (col text primary key, id text not null, luc timestamptz not null default clock_timestamp());
alter table lm_nhip enable row level security;
revoke all on lm_nhip from anon, authenticated;
grant select on lm_nhip to authenticated;
drop policy if exists lm_nhip_read on lm_nhip;
create policy lm_nhip_read on lm_nhip for select using ((select lm_is_member()));

create or replace function lm_docs_bao() returns trigger
  language plpgsql security definer set search_path = public as
$$ declare r lm_docs := case when tg_op = 'DELETE' then old else new end;
   begin
     if r.col in ('bookings', 'khach', 'cfg', 'locks', 'adjust', 'ungchi') then
       insert into lm_nhip (col, id, luc) values (r.col, r.id, clock_timestamp())
         on conflict (col) do update set id = excluded.id, luc = excluded.luc;
     end if;
     return null;
   end $$;
drop trigger if exists lm_docs_bao on lm_docs;
create trigger lm_docs_bao after insert or update or delete on lm_docs for each row execute function lm_docs_bao();

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'lm_nhip') then
    alter publication supabase_realtime add table lm_nhip; end if;
end $$;

-- ---------- 5. Ảnh ----------
-- Nhân sự mở được ảnh nằm trong tài liệu họ được thấy (hoá đơn, biên lai, logo, mã QR của mình)
create or replace function lm_tep_thay(p_ten text) returns boolean
  language sql stable security definer set search_path = public as
$$ select lm_is_owner() or exists (select 1 from lm_xem() x where position('"' || p_ten || '"' in x.data::text) > 0) $$;

-- ---------- 6. Trình duyệt chỉ gọi được bốn hàm ----------
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
    ('lm_quyen_mac','lm_mang','lm_toi','lm_co_ten','lm_che_buoi','lm_che_cfg','lm_che','lm_xem','lm_gio','lm_tu_choi','lm_thang_khoa','lm_so','lm_lay','lm_tt_buoi',
     'lm_ban_gia','lm_ma_moi','lm_ghi_buoi','lm_ghi','lm_xoa','lm_docs_bao','lm_tep_thay') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function lm_xem(text, text), lm_ghi(text, text, jsonb, text[]), lm_xoa(text, text), lm_tep_thay(text) to authenticated;
