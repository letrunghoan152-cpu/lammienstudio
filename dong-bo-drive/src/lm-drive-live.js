// Dán vào web v2: giữ danh sách tệp luôn mới, không cần tải lại trang.
//   const k = await moKhoDrive(sb, ds => ve(ds));   // sb: supabase client, ds: Map(id → dòng)
export async function moKhoDrive(sb, khiDoi) {
  const ds = new Map(); let hen, cho = null;
  const ve = () => { clearTimeout(hen); hen = setTimeout(() => khiDoi(ds), 150); };
  const nhan = d => { d.da_xoa ? ds.delete(d.id) : ds.set(d.id, d); };
  // Supabase cũng chỉ trả tối đa 1.000 dòng mỗi lần: đọc tới khi một lượt không còn dòng nào.
  const nap = async () => {
    cho = []; const m = new Map(); let sau = '';
    for (;;) {
      const { data, error } = await sb.from('lm_drive_files').select('*').eq('da_xoa', false).gt('id', sau).order('id').limit(1000);
      if (error) { cho = null; throw error; }
      if (!data.length) break;
      data.forEach(d => m.set(d.id, d)); sau = data.at(-1).id;
    }
    ds.clear(); m.forEach((v, k) => ds.set(k, v)); cho.forEach(nhan); cho = null; ve();
  };
  const kenh = sb.channel('lm-drive')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'lm_drive_files' }, x => { cho ? cho.push(x.new) : (nhan(x.new), ve()); })
    // Mất mạng rồi nối lại thì đọc lại từ đầu, vì lúc đứt không nhận được thay đổi
    .subscribe(s => { if (s === 'SUBSCRIBED') nap().catch(e => console.error('Kho Drive', e)); });
  return { ds, nap, dong: () => sb.removeChannel(kenh) };
}
