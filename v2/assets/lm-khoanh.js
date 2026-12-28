/* ===== KHO ẢNH =====
   Chuyển từ bản mẫu ở ban-giao-kho-anh/1-mau-giao-dien/index.html (bản chốt 24/12/2026).
   ?demo: dữ liệu giả lập trong bộ nhớ.  Còn lại (THAT): ảnh thật từ Drive.
   Sửa kho thật đi qua cdn.lammienstudio.com/sua rồi tới Drive; máy chủ chỉ cho sửa trong thư mục SUA (lm_drive_tt.goc_sua).
   Kho thật hơn 100.000 ảnh nên không nạp hết: cây thư mục kèm số ảnh nạp một lần (lm_kho_cay),
   tệp chỉ nạp khi mở thư mục, ảnh lấy bằng link có chữ ký từ cdn.lammienstudio.com.
   Cách dùng: window.lmKhoAnh.ve() — v2 gọi trong render() khi S.tab==='kho'. */
(function(){
"use strict";
const KHUNG = `<div id="studio">
  <aside id="side">
    <button class="b" id="newb" style="align-self:stretch"><svg class="i"><use href="#plus"/></svg>Mới</button>
    <div id="tree"></div>
    
  </aside>
  <main id="main">
    <div id="top"><button class="ib" id="burger" aria-label="Mở cây thư mục"><svg class="i"><use href="#menu"/></svg></button><nav id="crumb" aria-label="Đường dẫn"></nav><input id="q" type="search" placeholder="Tìm khách, thư mục, số ảnh" aria-label="Tìm kiếm"><button class="ib" id="bell" aria-label="Thông báo"></button></div>
    <div id="hd"></div>
    <div id="bar"></div>
    <div id="body"></div>
  </main>
</div>


<div id="client" hidden></div>



<div id="lb" hidden></div>
<dialog id="dlg"></dialog>
<div id="ka-menu" hidden></div>
<section id="upb" aria-label="Tiến độ tải lên" hidden></section>
<div id="ka-toast" role="status" popover="manual" hidden></div>
<input type="file" id="fi" multiple hidden><input type="file" id="di" webkitdirectory hidden>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="folder" viewBox="0 0 24 24"><path d="M3 6.5A1.5 1.5 0 0 1 4.500 5H9l2 2.500h8.500A1.500 1.500 0 0 1 21 9v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18z"/></symbol>
<symbol id="plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol><symbol id="menu" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></symbol>
<symbol id="chev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></symbol><symbol id="back" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></symbol>
<symbol id="cal" viewBox="0 0 24 24"><path d="M4 6.500h16v13H4zM4 10.500h16M8 3.500v4M16 3.500v4"/></symbol><symbol id="down" viewBox="0 0 24 24"><path d="M7 10l5 5 5-5"/></symbol><symbol id="down2" viewBox="0 0 24 24"><path d="M12 4v12M7 11.500l5 5 5-5M5 20h14"/></symbol><symbol id="fplus" viewBox="0 0 24 24"><path d="M3 6.500A1.500 1.500 0 0 1 4.500 5H9l2 2.500h8.500A1.500 1.500 0 0 1 21 9v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18zM12 11v5M9.500 13.500h5"/></symbol>
<symbol id="dots" viewBox="0 0 24 24"><path d="M12 5.500v.01M12 12v.01M12 18.500v.01" stroke-width="3"/></symbol>
<symbol id="up" viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></symbol>
<symbol id="link" viewBox="0 0 24 24"><path d="M10 14a4.500 4.500 0 0 0 6.400 0l3-3A4.500 4.500 0 0 0 13 4.600l-1 1M14 10a4.500 4.500 0 0 0-6.400 0l-3 3a4.500 4.500 0 0 0 6.400 6.400l1-1"/></symbol>
<symbol id="pen" viewBox="0 0 24 24"><path d="M4 20l1-4L16 5l3 3L8 19z"/></symbol><symbol id="move" viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></symbol>
<symbol id="bin" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></symbol>
<symbol id="heart" viewBox="0 0 24 24"><path d="M12 20S4 15 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15 12 20 12 20z"/></symbol>
<symbol id="tick" viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></symbol><symbol id="x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
<symbol id="eye" viewBox="0 0 24 24"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/></symbol>
<symbol id="grid" viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></symbol><symbol id="rows" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></symbol>
<symbol id="copy" viewBox="0 0 24 24"><path d="M9 9h11v11H9zM5 15H4V4h11v1"/></symbol><symbol id="bellq" viewBox="0 0 24 24"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500h4"/></symbol><symbol id="chat" viewBox="0 0 24 24"><path d="M4 5h16v11H11l-4 4v-4H4z"/></symbol><symbol id="play" viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></symbol><symbol id="star" viewBox="0 0 24 24"><path d="M12 4l2.500 5.200 5.500.800-4 4 1 5.700-5-2.700-5 2.700 1-5.700-4-4 5.500-.800z"/></symbol><symbol id="undo" viewBox="0 0 24 24"><path d="M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2"/></symbol>
</defs></svg>`;
let daDung=false;
const dangODay=()=>typeof S==='object' && S && S.tab==='kho' && GOC() && !GOC().classList.contains('hidden');

const GOC=()=>document.getElementById('tab-kho');
const $=s=>GOC()&&GOC().querySelector(s==='#toast'?'#ka-toast':s==='#menu-'?'#ka-menu':s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'), ic=n=>`<svg class="i"><use href="#${n}"/></svg>`;
const KEY='lmKhoAnh_xem';

/* ---------- Dữ liệu: thư mục và ảnh là các nút, mỗi nút trỏ về thư mục cha ---------- */
function seed(){
  const N={root:{id:'root',t:'f',name:'Kho ảnh',p:null}};let k=0,no=1000;
  const d=o=>{const x=new Date();x.setDate(x.getDate()+o);return x};
  const dm=o=>{const x=d(o);return x.getDate()+'.'+(x.getMonth()+1)};
  const F=(p,name,x)=>{const id='f'+(++k);N[id]={id,t:'f',name,p,...x};return id};
  const P=(p,n,tone,picks={})=>{for(let i=0;i<n;i++){const id='p'+(++k);N[id]={id,t:'p',name:`LM_${++no}.jpg`,p,tone};if(i in picks){N[id].pick=1;if(picks[i])N[id].note=picks[i];}}};
  const y=F('root',String(d(0).getFullYear())),m=F(y,'Tháng '+(d(0).getMonth()+1));
  const a=F(m,dm(-2)+' Khách mẫu A - Áo dài',{sh:{max:15,dl:1}});
  P(F(a,'Áo dài trắng'),12,0,{1:'Làm sáng da nhẹ giúp em',4:''});P(F(a,'Áo dài đỏ'),10,1,{0:'',3:'Xoá người phía sau'});P(F(a,'Ngoại cảnh'),8,2);
  const b=F(m,dm(-5)+' Khách mẫu B - Mẹ và con gái',{sh:{max:8,dl:1,done:1}});
  P(F(b,'Trong studio'),9,3,{0:'Giữ da tự nhiên',1:'',2:'',5:'',7:''});P(F(b,'Khoảnh khắc'),6,2,{0:'',2:'',4:'Cắt lại khung ngang'});
  const c=F(m,dm(-1)+' Khách mẫu C - Couple');P(F(c,'Set 1'),7,4);P(F(c,'Set 2'),7,5);
  const e=F('root','Ảnh mẫu concept Tết');P(e,8,1);F('root','Tài liệu nội bộ');
  return {N,start:m,first:a};
}
const THAT=!(window.LM_KHO&&LM_KHO.demo);
let KS=THAT?{N:{root:{id:'root',t:'f',name:'Kho ảnh',p:null}},start:'root',bk:[],nt:[],v4:1,v8:1}:seed();
const N=KS.N;
/* Album = thư mục có gắn thông tin khách (al) và cài đặt link (sh) */
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,off0=o=>{const x=new Date();x.setDate(x.getDate()+o);return iso(x)};
const vn=t=>t?t.split('-').reverse().map(Number).join('/'):'',plus=(t,k)=>{const x=new Date(t+'T00:00');x.setDate(x.getDate()+k);return iso(x)},gap=t=>Math.round((new Date(t+'T00:00')-new Date(iso(new Date())+'T00:00'))/864e5);
const slug=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40);
const SMP={A:{kh:'Khách mẫu A',tel:'0900 555 001',ngay:off0(-2),han:off0(8)},B:{kh:'Khách mẫu B',tel:'0900 555 002',ngay:off0(-5),han:off0(2)}};
/* Trạng thái album, theo đúng thứ tự công việc */
const TT=[['xem','Chờ khách xem','#55575F','#F2EFE8'],['chon','Khách đang chọn','#7E5000','#FAF0DC'],['xong','Khách chọn xong','#2E4A7D','#E1E9F6'],['hk','Đang hậu kỳ','#7A33A8','#F3EAFB'],['sg','Sẵn sàng bàn giao','#24573F','#DDEFE5'],['giao','Đã bàn giao','#FFFFFF','#1C2230']],tt3=k=>TT.find(x=>x[0]===k),ti=k=>TT.findIndex(x=>x[0]===k);
const dot=k=>`<i class="dot" style="background:${k==='giao'?'#1C2230':tt3(k)[2]}"></i>`,chip=k=>`style="background:${tt3(k)[3]};color:${tt3(k)[2]}"`,pill=k=>`<span class="ka-chip" ${chip(k)}>${tt3(k)[1]}</span>`;
const ROLE={chu:'Chủ studio',sale:'Sale',rt1:'Hậu kỳ',xem:'Nhân sự'};
/* Vai suy từ quyền của v2. 'xem' chỉ được xem, không sửa gì. */
const duoc=q=>typeof co==='function'&&co(q);
function vaiKho(){
  if(typeof laChu==='function'&&laChu())return 'chu';
  return duoc('anh.album')?'sale':duoc('anh.hauky')?'rt1':'xem';
}
const toi=()=>{const n=typeof nguoiHienTai==='function'&&nguoiHienTai();return n?n.name:''};
const ai=()=>toi()||ROLE[role];
let tatCa=true;   /* false = chỉ thấy album của buổi mình được phân công */
const bkCua=n=>n.al&&dsBk().find(b=>b.id===n.al.bk);
const hk=n=>{const b=bkCua(n);return b&&b.rt.length?b.rt.join(', '):'Chưa giao'};
const hkTag=l=>l&&l.length?typeof nsTag==='function'?`<span class="nsO">${l.map(x=>nsTag(x)).join('')}</span>`:esc(l.join(', ')):'Chưa giao',hkN=n=>hkTag((bkCua(n)||{}).rt);
const cuaToi=n=>{const b=n.sh&&bkCua(n),t=toi();return !!(b&&t&&b.nguoi.includes(t))};
const thay=n=>tatCa||path(n.id).some(cuaToi)||Object.values(N).some(x=>x.sh&&cuaToi(x)&&under(x.id,n.id));
/* Tải lên, đổi tên, chuyển, xoá. Hậu kỳ luôn làm được trong thư mục “Hậu kỳ” của album mình */
const trongAlbum=id=>!!N[id]&&(tatCa||path(id).some(cuaToi));   /* nằm TRONG album của mình, không tính thư mục cha */
const trongHK=id=>!!N[id]&&path(id).some(x=>x.ed)&&(tatCa||path(id).some(cuaToi));
const suaDuoc=id=>THAT
  ? !!SUA&&!!N[id]&&(SUA===GOCD||path(id).some(n=>n.id===SUA))&&(role==='chu'||duoc('anh.quanly')&&trongAlbum(id)||duoc('anh.hauky')&&trongHK(id))
  : (role==='chu'||duoc('anh.quanly')||duoc('anh.hauky')&&!!N[id]&&path(id).some(x=>x.ed)&&path(id).some(cuaToi));
/* Buổi chụp của v2. Bản xem thử có thêm vài booking giả để khớp ảnh giả */
let bkNho=null;
function dsBk(){
  if(bkNho)return bkNho;
  const v2=typeof khNguon==='function'?khNguon().filter(b=>!/^(huy|hoantien)$/.test(ttOf(b))).map(b=>{const k=khCuaBuoi(b),g=pkgOf(S.cfg,b.pkg),A=b.assign||{},ten=l=>(l||[]).map(x=>x.name).filter(Boolean);
    return{id:b.id,kh:b.customer||'',tel:(k&&k.phone)||'',ngay:b.date||'',han:'',goi:(g&&g.name)||'',max:pkgAnh(b.pkg)||0,rt:ten(A.retouch),nguoi:Object.values(A).flatMap(ten)}}):[];
  const st=typeof S==='object'&&S?((S.cfgLive||S.cfg).staff||[]):[],r=st.find(x=>(x.roles||[]).includes('retouch')),t=r?[r.name]:[];
  return bkNho=[...KS.bk.map(b=>({max:15,rt:t,nguoi:t,...b})),...v2.sort((a,b)=>b.ngay.localeCompare(a.ngay))];
}
const mo=n=>/xem|chon/.test(n.al.tt);            /* khách còn được chọn ảnh? */
/* ---------- Trạng thái buổi chụp, hiện song song với trạng thái album ----------
   Tra thẳng trong danh sách buổi của v2, kể cả buổi đã huỷ hay hoàn tiền —
   chính chỗ lệch ấy mới là chỗ cần nhìn thấy. */
const ttBuoi=n=>{const id=n&&n.al&&n.al.bk; if(!id||typeof khNguon!=='function')return '';
  const b=khNguon().find(x=>x.id===id); return b&&typeof ttOf==='function'?ttOf(b):''};
const chipBuoi=(n,them='')=>{const t=ttBuoi(n); return t?`<span class="tt ${t}${them?' '+them:''}" title="Trạng thái buổi chụp">${esc(ttTen({trangThai:t}))}</span>`:''};
/* Booking: mỗi buổi chụp chỉ gắn với một album */
if(!KS.bk)KS.bk=[['A','0900 555 001',-2,10,'Áo dài'],['B','0900 555 002',-5,7,'Mẹ và con gái'],['C','0900 555 003',-1,10,'Couple'],['D','0900 555 004',0,10,'Mẹ và con gái'],['E','0900 555 005',1,14,'Áo dài Tết']].map(([k,tel,a,b,goi])=>({id:'bk'+k,kh:'Khách mẫu '+k,tel,ngay:off0(a),han:off0(a+b),goi}));
KS.nt=KS.nt||[];
for(const n of Object.values(N))if(n.sh){
  if(!n.al){const m=/Khách mẫu ([AB])/.exec(n.name);n.al=m?{...SMP[m[1]]}:{kh:'',tel:'',ngay:'',han:''}}
  const a=n.al,h=n.sh;if(h.on==null)h.on=1;if(!h.key)h.key=slug(n.name)+'-'+Math.random().toString(36).slice(2,6);
  if(!a.tt){a.tt=a.xong?'giao':h.done?'xong':Object.values(N).some(x=>x.pick&&path0(x.id,n.id))?'chon':'xem';a.log=[];delete a.xong;delete h.done;if(a.tt==='xong')KS.nt.push({id:'n'+n.id,to:'rt1',al:n.id,tx:'Khách đã chọn xong, chờ bạn nhận hậu kỳ',t:Date.now()});}
  if(!a.bk){let b=KS.bk.find(b=>b.kh===a.kh);if(!b){b={id:'bk'+n.id,kh:a.kh||n.name,tel:a.tel,ngay:a.ngay||off0(0),han:a.han,goi:'Buổi chụp'};KS.bk.push(b)}a.bk=b.id}
}
if(!KS.v8){KS.v8=1;for(const n of Object.values(N))if(n.ed&&n.name==='Ảnh đã chỉnh')n.name='Hậu kỳ'}
let TH={};
function path0(id,top){for(let n=N[id];n;n=N[n.p])if(n.id===top)return true;return false}
/* Các loại tệp ngoài ảnh */
const KD={v:['Video','#A33A3A','MP4'],xl:['Bảng tính','#2F6B4F','XLS'],doc:['Tài liệu','#2E4A7D','DOC'],pdf:['PDF','#A33A3A','PDF'],raw:['RAW','#5E6069','RAW'],x:['Tệp khác','#5E6069','TỆP']};
const kind=f=>{const e=f.split('.').pop().toLowerCase();return /^(mp4|mov|webm|m4v|avi|mkv)$/.test(e)?'v':/^(xlsx?|csv|ods|xlsm)$/.test(e)?'xl':/^(docx?|odt|txt|rtf)$/.test(e)?'doc':e==='pdf'?'pdf':/^(cr[23]|arw|nef|raf|dng|orf|rw2)$/.test(e)?'raw':'x'};
const GG={xl:'https://docs.google.com/spreadsheets/u/0/',doc:'https://docs.google.com/document/u/0/'};
if(!KS.v4){KS.v4=1;const at=(re,l)=>{const f=Object.values(N).find(n=>n.t==='f'&&re.test(n.name)&&!n.del);if(f)l.forEach(([name,x],i)=>{const id='o'+f.id+i;N[id]={id,t:'o',name,k:kind(name),p:f.id,...x}})};
  at(/Tài liệu nội bộ/,[['Bảng giá gói chụp 2027.xlsx'],['Lịch chụp tháng 12.xlsx'],['Quy trình đón khách.docx'],['Hợp đồng mẫu.pdf']]);
  at(/Khách mẫu A/,[['Phiếu trang phục.xlsx'],['Hậu trường.mp4',{tone:0,smp:1}]]);at(/Ngoại cảnh/,[['LM_1023.CR3']]);}
const allN=id=>kids(id).flatMap(n=>n.t==='f'?allN(n.id):[n]);
const cover=n=>{if(THAT){const i=n.al&&n.al.bia||tong(n.id).m[0];return i?N[i]||{id:i,name:''}:null}const c=n.al&&N[n.al.bia];return c&&!dead(c)&&under(c.id,n.id)?c:deep(n.id).find(x=>x.src)||deep(n.id)[0]};
const due=n=>{const a=n.al||{};if(a.tt==='giao')return['Đã trả ảnh','ok'];if(!a.han)return['Chưa có hạn trả',''];const g=gap(a.han);return[g<0?`Trễ ${-g} ngày`:g===0?'Trả hôm nay':`Còn ${g} ngày`,g<0?'late':g<=3?'soon':'']};
const stt=n=>{const p=soChon(n),m=n.sh.max;return mo(n)?(n.sh.on?`Đã chọn ${p}${m?'/'+m:''} ảnh`:'Link đang tắt'):`${p} ảnh khách chọn`};
const url=n=>'erp.lammienstudio.com/a/'+n.sh.key;
const save=()=>{IDX=null;TK.clear()};   /* N vừa đổi: bỏ các bảng tính sẵn. Bản thật tự gửi lên Drive ở doi() */
const byName=(a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}),kids=(id,t)=>(THAT?con(id):Object.values(N).filter(n=>n.p===id)).filter(n=>!n.del&&(!t||n.t===t)&&(tatCa||thay(n))).sort((a,b)=>a.t===b.t?byName(a,b):a.t<b.t?-1:1);
const deep=id=>kids(id).flatMap(n=>n.t==='p'?[n]:n.t==='f'?deep(n.id):[]);
const path=id=>{const r=[];for(let n=N[id];n;n=N[n.p])r.unshift(n);return r};
const under=(id,top)=>path(id).some(n=>n.id===top);
const shareOf=id=>path(id).reverse().find(n=>n.sh);
const dead=n=>path(n.id).some(x=>x.del);
const inEd=n=>path(n.id).some(x=>x.ed),edF=n=>kids(n.id,'f').find(x=>x.ed),raw=id=>deep(id).filter(n=>!inEd(n));
/* Số lượng: bản thật chỉ nạp tệp khi mở thư mục, nên đếm bằng số của máy chủ */
const soAnh=id=>{if(!THAT)return raw(id).length;const e=N[id]&&N[id].sh&&edF(N[id]);return tong(id).a-(e?tong(e.id).a:0)},soVid=id=>THAT?tong(id).v:allN(id).filter(x=>x.k==='v').length,soHK=id=>THAT?tong(id).a+tong(id).v:allN(id).length,soTrong=id=>THAT?(DEM[id]||{a:0}).a:kids(id,'p').length,soChon=n=>THAT?(N[n.id].al.so||0):picks(n.id).length;
const dropHK=n=>{const e=edF(n);if(e&&!soHK(e.id))Object.keys(N).filter(k=>under(k,e.id)).forEach(k=>delete N[k])};
const newId=t=>t+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const uniq=(p,name)=>{const has=new Set(kids(p,'f').map(n=>n.name));let s=name,i=2;while(has.has(s))s=`${name} (${i++})`;return s};

/* Ảnh minh hoạ vẽ tại chỗ */
const T=[['#dfe5df','#9fb0a4','#fbf8f3'],['#ecd9c6','#c79f86','#a83238'],['#cfdde8','#7f9cb5','#f3e7d3'],['#ecdcd8','#bf938d','#f6efe6'],['#e6dfcf','#a99a78','#2e4a7d'],['#d9d6e4','#8d88a8','#1c2230']];
const NIL='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 4 5%22%3E%3Crect width=%224%22 height=%225%22 fill=%22%23ddd8cc%22/%3E%3C/svg%3E',pic=n=>{if(n.src)return n.src;if(THAT)return anhUrl(n);if(n.th)return TH[n.th]||NIL;const h=+n.id.slice(1)*37%100,[a,b,c]=T[n.tone||0],x=170+h*1.5,s=.78+(h%7)/22,l=h%2?1:-1;
  return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600" width="480" height="600"><linearGradient id="g" x2=".3" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><rect width="480" height="600" fill="url(#g)"/><rect x="${l>0?300:40}" y="60" width="130" height="250" rx="65" fill="#fff" opacity=".3"/><ellipse cx="${x}" cy="592" rx="170" ry="22" fill="#000" opacity=".12"/><g transform="translate(${x} 600) scale(${s*l} ${s})"><path d="M-40-420Q0-452 40-420l20 140q-8 60 10 130l48 160h-236l48-160q18-70 10-130z" fill="${c}"/><path d="M40-420l20 140q-8 60 10 130l48 160h-70q-30-230-8-430z" fill="#000" opacity=".1"/><path d="M-12-466h24v44q-12 12-24 0z" fill="#d9b196"/><path d="M-47-510q-4-68 47-70 51 2 47 70l8 140q-22-30-22-90h-66q0 60-22 90z" fill="#33251f"/><ellipse cy="-506" rx="31" ry="40" fill="#e8c7ae"/><path d="M-33-514q6-42 34-40 28 0 32 40-16-22-36-22-20 2-30 22z" fill="#33251f"/></g></svg>`)};

/* ---------- Kho thật ---------- */
const MAY=/^(localhost|127\.0\.0\.1)$/.test(location.hostname),MOTHU=MAY&&/[?&]thu\b/.test(location.search);   /* đọc ngay lúc nạp: trang chính sẽ dọn địa chỉ */
const CDN='https://cdn.lammienstudio.com',TRANG=200,so=x=>x.toLocaleString('vi-VN');
let SB=null,GOCD='',SUA='',DANGSUA=0,sanSang=false,LOI_NAP='',choMo='',hien=TRANG,IDX=null,TK=new Map();
const CHON=new Map(),AL=new Map();let BAO=[];                    /* CHON: ảnh khách chọn → ghi chú. AL: album theo mã. BAO: thông báo */
const DAY=new Set(),DANG=new Set(),DEM={},LK={};      /* DAY: thư mục đã nạp đủ tệp. DEM: số tệp từng thư mục. LK: link ảnh */
const con=id=>{if(!IDX){IDX=new Map();for(const n of Object.values(N)){const l=IDX.get(n.p);l?l.push(n):IDX.set(n.p,[n])}}return IDX.get(id)||[]};
const driveUrl=n=>n.t==='f'?'https://drive.google.com/drive/folders/'+(n.id==='root'?GOCD:n.id):'https://drive.google.com/file/d/'+n.id+'/view';
/* Tổng của một thư mục, tính cả bên trong. m: tối đa 3 ảnh đại diện */
function tong(id){let t=TK.get(id);if(t)return t;const d=DEM[id]||{a:0,v:0,k:0,b:0,m:[]};t={a:d.a,v:d.v,k:d.k,b:d.b,m:[]};TK.set(id,t);const l=[d.m];
  for(const f of con(id).filter(n=>n.t==='f'&&!n.del).sort(byName)){const c=tong(f.id);t.a+=c.a;t.v+=c.v;t.k+=c.k;t.b+=c.b;l.push(c.m)}
  for(let i=0;i<3&&t.m.length<3;i++)for(const m of l)if(m[i]&&t.m.length<3)t.m.push(m[i]);return t}
function tcard(n){const t=tong(n.id),sub=con(n.id).filter(x=>x.t==='f'&&!x.del).length,info=[sub&&so(sub)+' thư mục',t.a&&so(t.a)+' ảnh',t.v&&so(t.v)+' video',t.k&&so(t.k)+' tệp khác'].filter(Boolean).join(', ')||'Trống';
  return `<div class="fd ${sel.has(n.id)?'s':''}" data-id="${n.id}" data-to="${n.id}" draggable="${suaDuoc(n.id)}" tabindex="0" role="button" aria-label="${esc(n.name)}"><div class="ms">${t.m.length?t.m.map(i=>`<img src="${anhUrl({id:i})}" alt="" loading="lazy" draggable="false">`).join(''):ic('folder')}</div><div class="rw"><div class="tx"><b>${esc(n.name)}</b><small>${info}${t.b&&view==='list'?', '+sz(t.b):''}</small></div><button class="ib" data-m="${n.id}" aria-label="Tuỳ chọn ${esc(n.name)}">${ic('dots')}</button></div></div>`}
const dangMo=()=>LOI_NAP?`<div class="emp"><b>Chưa lấy được danh sách ảnh</b>${esc(LOI_NAP)}<br><button class="b" data-lai>Thử lại</button></div>`:!sanSang||DANG.has(cur)?'<div class="emp"><b>Đang mở thư mục</b></div>':'';
/* Tệp trên Drive → nút của màn này */
function tuDong(d){const p=d.cha===GOCD?'root':d.cha;if(d.loai==='thu_muc')return{id:d.id,t:'f',name:d.ten,p};
  const x={id:d.id,name:d.ten,p,m:Date.parse(d.sua_luc)||0,sz:Number(d.kich_thuoc)||0,md5:d.md5};if(CHON.has(d.id)){x.pick=1;const g=CHON.get(d.id);if(g)x.note=g}
  return d.loai==='anh'?{...x,t:'p'}:d.loai==='video'?{...x,t:'o',k:'v',tone:0}:{...x,t:'o',k:d.loai==='bang_tinh'?'xl':kind(d.ten),url:driveUrl(x)}}
const COT_TEP='id,cha,ten,loai,kich_thuoc,md5,sua_luc';
const loiGon=e=>/fetch|network/i.test(e&&e.message)?'Mất mạng, kiểm tra lại đường truyền.':'Máy chủ chưa trả lời.';
async function batDau(){try{const c=window.claude;SB=c&&c.kho?await c.kho():null;if(!SB)throw new Error('Chưa đăng nhập');
    SB.channel('lm-kho-anh').on('postgres_changes',{event:'*',schema:'public',table:'lm_drive_files'},x=>nhanDoi(x.new)).on('postgres_changes',{event:'*',schema:'public',table:'lm_album'},henAlbum).on('postgres_changes',{event:'*',schema:'public',table:'lm_album_chon'},henAlbum).on('postgres_changes',{event:'*',schema:'public',table:'lm_album_nhat_ky'},henAlbum).subscribe(s=>{if(s==='SUBSCRIBED')napAlbum().then(napCay).then(()=>{if(DAY.has(cur)){DAY.delete(cur);napTep(cur)}})});
    if(!sanSang)await napAlbum().then(napCay);
  }catch(e){console.error('Kho ảnh',e);LOI_NAP=loiGon(e);if(dangODay())draw()}}
const napLai=()=>{LOI_NAP='';draw();SB?napCay().then(()=>napTep(cur)):batDau()};
let dangCay=null;
const napCay=()=>dangCay||(dangCay=(async()=>{try{
    if(DANGSUA)return;const {data,error}=await SB.rpc('lm_kho_cay');if(error)throw error;if(DANGSUA)return;   /* đang gửi thay đổi: đợi xong mới nạp, kẻo hiện lại dữ liệu cũ */
    SUA=data.sua||'';GOCD=MOTHU?'10DDGE75KT9kWsdoCAonggBfNUL8B7Qbo':MAY&&SUA&&SUA!==data.goc?SUA:data.goc;LOI_NAP='';   /* chạy thử trên máy: mở thư mục thử, không mở kho thật */
    for(const k in N)if(N[k].t==='f'&&k!=='root'&&!N[k].del)delete N[k];for(const k in DEM)delete DEM[k];
    for(const [id,cha,ten,a,v,k,b,m] of data.tm){const i=id===GOCD?'root':id;DEM[i]={a,v,k,b:Number(b),m};if(i==='root')N.root.name=ten;else N[i]={id,t:'f',name:ten,p:cha===GOCD?'root':cha}}
    /* bỏ thư mục không còn nằm trong thư mục tổng */
    for(const k in N){if(N[k].del)continue;let n=N[k],c=0;while(n&&n.id!=='root'&&c++<50)n=N[n.p];if(!n||c>=50)delete N[k]}
    IDX=null;TK.clear();ganAlbum();const lan1=!sanSang;sanSang=true;
    if(choMo){const c=choMo;choMo='';if(N[c]){cur=c;mode='all'}}else if(lan1&&mode==='all'&&cur==='root'&&AL.size)mode='alb';if(!N[cur])cur='root';
    if(lan1)path(cur).forEach(n=>open.add(n.id));if(dangODay()){veLai();napTep(cur)}
  }catch(e){console.error('Kho ảnh',e);if(!sanSang)LOI_NAP=loiGon(e);if(dangODay())draw()}finally{dangCay=null}})());
/* ---------- Album thật: bảng lm_album, gắn lên đúng thư mục trong cây ---------- */
let hAlb;const henAlbum=()=>{clearTimeout(hAlb);hAlb=setTimeout(()=>napAlbum().then(()=>{if(dangODay())veLai()}),500)};
async function napAlbum(id){try{const {data,error}=await SB.rpc('lm_album_ds',id?{p_id:id}:{});if(error)throw error;
    if(!id){const cu=new Map([...AL].filter(([,a])=>a.mo));AL.clear();BAO=data.bao||[];for(const a of data.album){const c=cu.get(a.id);if(!a.chon&&c&&c.so_chon===a.so_chon){a.chon=c.chon;a.mo=1}AL.set(a.id,a)}}
    else for(const a of data.album){a.mo=1;AL.set(a.id,a)}
    ganAlbum();if(!daDung)return;if(cur!=='root'&&N[cur]&&/^(all|pick)$/.test(mode)){const s=shareOf(cur);if(s)napChiTiet(s)}
  }catch(e){console.error('Kho ảnh',e);if(sanSang)toast(loiGon(e))}}
/* Album đã bàn giao: mở ra mới lấy danh sách ảnh khách chọn */
const napChiTiet=n=>{const a=AL.get(n.al.id);if(a&&!a.chon&&!a.mo){a.mo=1;napAlbum(a.id).then(()=>{if(dangODay())veLai()})}};
function ganAlbum(){for(const k in N){const n=N[k];if(n.sh){delete n.sh;delete n.al}if(n.ed)delete n.ed;if(n.pick){delete n.pick;delete n.note}}CHON.clear();
  for(const a of AL.values()){for(const f of a.chon||[])CHON.set(f.id,f.ghi_chu||'');const n=N[a.thu_muc];if(!n)continue;
    n.sh={max:a.toi_da||0,dl:+a.cho_tai,on:+a.bat_link,key:a.ma,pass:a.ma_mo||'',het:a.het_han||'',an:a.an||[],thu:a.ve_thu};
    n.al={id:a.id,bk:a.booking_id,tt:a.trang_thai,han:a.han_tra||'',bia:a.bia||'',vx:a.bia_x,loi:a.loi_nhan||'',so:a.so_chon,log:(a.nk||[]).map(x=>({t:Date.parse(x.luc),who:x.ai,tx:x.noi_dung,me:x.la_tin?1:0}))};
    for(const k of ['kh','tel','ngay'])Object.defineProperty(n.al,k,{enumerable:true,configurable:true,get:()=>(dsBk().find(b=>b.id===a.booking_id)||{})[k]||''});
    const h=a.thu_muc_hk&&N[a.thu_muc_hk];if(h)h.ed=1;
    for(const f of a.chon||[])if(N[f.id]){N[f.id].pick=1;if(f.ghi_chu)N[f.id].note=f.ghi_chu}else if(N[f.cha])N[f.id]=tuDong(f)}
  KS.nt=BAO.map(b=>({id:b.id,to:b.den==='sale'?'sale':'rt1',al:(AL.get(b.album_id)||{}).thu_muc,tx:b.noi_dung,t:Date.parse(b.luc),rd:b.doc?1:0}));IDX=null;daTT=true;dungTT()}
/* Ghi lên bảng album. Xong thì lấy lại đúng dữ liệu của máy chủ */
const loiAlbum=e=>/CHUA_CO_ANH_HK/.test(e.message)?'Tải ảnh đã chỉnh lên album hậu kỳ trước nhé':e.code==='23505'?(/booking/.test(e.message)?'Booking này đã có album. Nếu không thấy thì thư mục của nó đang ở trong thùng rác':'Thư mục này đã có album'):e.code==='42501'?'Bạn chưa có quyền làm việc này':e.dung||/^(Mất mạng|Google|Máy chủ|Bạn)/.test(e.message)?e.message:loiGon(e);
async function ghiA(f){try{const {error}=await f();if(error)throw error;await napAlbum();if(dangODay())draw();return true}catch(e){console.error('Kho ảnh',e);toast(loiAlbum(e));return false}}
const ttThat=(n,k,lui)=>SB.rpc('lm_album_doi_tt',{p_album:n.al.id,p_moi:k,p_ai:ai(),p_lui:!!lui});
let banTT=false;
/* Đổi trạng thái album. Màn Kho ảnh dùng, và màn lịch chụp cũng gọi vào đây
   để đi đúng một đường: cùng kiểm tra, cùng ghi nhật ký, cùng nút hoàn tác. */
function doiTTAlbum(n,k){
  if(k==='sg'&&!(edF(n)&&soHK(edF(n).id)))return toast('Tải ảnh đã chỉnh lên album hậu kỳ trước nhé');
  if(THAT)return void chgThat(n,k);
  const o=n.al.tt,nn=KS.nt.length;setTT(n,k,ai());draw();
  toast(k==='chon'&&ti(o)>1?'Đã mở lại, khách chọn ảnh tiếp được':`Đã chuyển sang “${tt3(k)[1]}”`,
    ()=>{if(k==='hk')dropHK(n);n.al.tt=o;log(n,ai(),`hoàn tác về “${tt3(o)[1]}”`);KS.nt.splice(0,KS.nt.length-nn)});
}
async function chgThat(n,k){if(banTT)return;banTT=true;const o=n.al.tt,id=n.id;try{
    if(k==='hk'&&!await taoHK(n))return;
    if(!await ghiA(()=>ttThat(N[id],k)))return;ghiNK('sua',`Album ${N[id].al.kh||N[id].name}: ${tt3(k)[1]}`);
    toast(k==='chon'&&ti(o)>1?'Đã mở lại, khách chọn ảnh tiếp được':`Đã chuyển sang “${tt3(k)[1]}”`,async()=>{const m=N[id];if(!m||!m.al)return;if(k==='hk')await boHK(m);ghiA(()=>ttThat(N[id],o,true))})}finally{banTT=false}}
/* Album hậu kỳ: thư mục "Hậu kỳ" trên Drive, kèm thư mục con trùng tên các set có ảnh khách chọn. Làm dở thì bấm lại sẽ làm tiếp */
async function taoHK(n){if(!suaDuoc(n.id)){toast('Kho ảnh đang khoá sửa nên chưa tạo được thư mục hậu kỳ');return false}
  const id=n.id,set=kids(id,'f').filter(x=>!x.ed&&picks(x.id).length).map(x=>x.name);toast('Đang tạo album hậu kỳ trên Drive');
  try{let e=edF(n);if(!e){const h=await taoTM(id,uniq(id,'Hậu kỳ'));const {error}=await SB.from('lm_album').update({thu_muc_hk:h}).eq('id',n.al.id);if(error)throw error;AL.get(n.al.id).thu_muc_hk=h;N[h].ed=1;e=N[h]}
    for(const t of set)if(!kids(e.id,'f').some(x=>nfc(x.name)===nfc(t)))await taoTM(e.id,t);return true
  }catch(e){console.error('Kho ảnh',e);toast(loiAlbum(e));return false}}
async function boHK(n){const e=edF(n);if(e&&soHK(e.id))return false;try{const {error}=await SB.from('lm_album').update({thu_muc_hk:null}).eq('id',n.al.id);if(error)throw error;
    if(e){Object.keys(N).filter(k=>under(k,e.id)).forEach(k=>delete N[k]);save();const d=await goiSua('rac',{ids:[e.id]});if(d.hong.length)console.error('Kho ảnh',d.hong)}return true}catch(x){console.error('Kho ảnh',x);toast(loiAlbum(x));return false}}
/* Ảnh để chọn làm bìa: 80 tấm đầu trong album */
let ABIA={};
async function layAnhBia(id){const l=[],w=i=>{l.push(i==='root'?GOCD:i);kids(i,'f').filter(x=>!x.ed).forEach(x=>w(x.id))};w(id);const {data,error}=await SB.from('lm_drive_files').select('id,ten').in('cha',l.slice(0,150)).eq('da_xoa',false).eq('loai','anh').order('ten').limit(80);if(error)throw error;return data.map(d=>({id:d.id,name:d.ten}))}
const maLink=t=>slug(t).slice(0,30).replace(/-$/,'')+'-'+[...crypto.getRandomValues(new Uint8Array(10))].map(x=>'abcdefghijkmnpqrstuvwxyz23456789'[x%32]).join('');
async function luuAlbum(id,c,neu){const n=N[id],h=c.sh,a=c.al,dl={booking_id:a.bk,han_tra:a.han||null,bia:a.bia||null,bia_x:Math.round(a.vx),bat_link:!!h.on,cho_tai:!!h.dl,toi_da:h.max||null,ma_mo:h.pass||null,het_han:h.het||null,an:h.an};
  const ok=await ghiA(()=>neu?SB.from('lm_album').insert({...dl,thu_muc:id,ma:h.key}):SB.from('lm_album').update(dl).eq('id',n.al.id));
  if(ok){ghiNK(neu?'tao':'sua',`${neu?'Tạo':'Sửa'} album ${N[id]?.al?.kh||n.name}`);toast(neu?'Đã tạo album. Mở album rồi bấm “Gửi link cho khách”':'Đã lưu')}return ok}
const linkThu=n=>'/a/'+n.sh.key+'#thu='+n.sh.thu;
/* Vẽ lại nhưng không giật màn hình, không phá ảnh lớn đang mở hay mục đang chọn */
function veLai(){if(lb||sel.size||!daDung||D.open)return;const y=scrollY;draw();if(scrollY!==y)scrollTo(0,y)}
async function napTep(id){if(!THAT||!sanSang||!SB||DAY.has(id)||DANG.has(id)||!N[id])return;DANG.add(id);if(id===cur&&!lb)draw();
  try{const m=new Map();let sau='';for(;;){const {data,error}=await SB.from('lm_drive_files').select(COT_TEP).eq('cha',id==='root'?GOCD:id).eq('da_xoa',false).neq('loai','thu_muc').gt('id',sau).order('id').limit(1000);if(error)throw error;data.forEach(d=>m.set(d.id,d));if(data.length<1000)break;sau=data.at(-1).id}
    for(const n of con(id))if(n.t!=='f'&&!n.del&&!m.has(n.id)&&!(n.moi>Date.now()-6e4))delete N[n.id];m.forEach(d=>N[d.id]=giuAnh(d));IDX=null;DAY.add(id);LOI_NAP='';
  }catch(e){console.error('Kho ảnh',e);if(id===cur)LOI_NAP=loiGon(e)}
  DANG.delete(id);if(id===cur&&dangODay())veLai()}
/* Drive đổi thì màn hình đổi theo. Số ảnh từng thư mục lấy lại sau, gộp nhiều thay đổi một lần */
/* Ảnh vừa tải lên từ máy này: giữ bản xem trước, vì Google cần ít phút mới thu nhỏ xong */
const giuAnh=d=>{const c=N[d.id],n=tuDong(d);if(c&&c.src&&c.md5===n.md5)n.src=c.src;if(LK['n'+d.id]&&!LK['n'+d.id].u)delete LK['n'+d.id];return n};
let hCay,hVe;
function nhanDoi(d){if(!d||!d.id||!sanSang)return;const c=d.cha===GOCD?'root':d.cha,cu=N[d.id];
  if(d.loai==='thu_muc'||DAY.has(c)||cu){if(d.da_xoa||!N[c]){if(d.id!==GOCD&&!(cu&&cu.del))delete N[d.id]}else if(d.id!==GOCD){if(cu&&cu.md5!==d.md5)for(const k of 'nlgx')delete LK[k+d.id];if(d.loai==='thu_muc'||DAY.has(c))N[d.id]=giuAnh(d);else delete N[d.id]}
    save();if(mode==='bin')henRac();clearTimeout(hVe);hVe=setTimeout(()=>{if(!N[cur])cur='root';if(dangODay())veLai()},400)}
  if(!hCay)hCay=setTimeout(()=>{hCay=0;if(dangODay()&&!document.hidden)napCay()},15000)}
document.addEventListener('visibilitychange',()=>{if(THAT&&!document.hidden&&sanSang&&dangODay())napCay()});
/* Link ảnh: gom lại xin một lần, tối đa 100 mã */
async function layLink(k,ids){const now=Date.now()+6e4,ra={},can=[];for(const i of new Set(ids)){const c=LK[k+i];c&&c.h>now?ra[i]=c.u:can.push(i)}
  const {data:{session}}=can.length?await SB.auth.getSession():{data:{}},goi=[];for(let i=0;i<can.length;i+=100)goi.push(can.slice(i,i+100));
  await Promise.all(goi.map(async g=>{const r=await fetch(CDN+'/link',{method:'POST',headers:{Authorization:'Bearer '+(session&&session.access_token),'Content-Type':'application/json'},body:JSON.stringify({ids:g,kieu:k})});if(!r.ok)throw new Error('link '+r.status);
    const {links}=await r.json();for(const i of g){const u=links[i];if(u){LK[k+i]={u,h:parseInt(u.split('/')[5],36)*1e3};ra[i]=u}else LK[k+i]={u:'',h:Date.now()+12e4}}}));return ra}
const CHO=new Set();let hLink,loiLink=0;
function anhUrl(n){const c=LK['n'+n.id];if(c&&c.h>Date.now()+6e4)return c.u||NIL;CHO.add(n.id);if(!hLink)hLink=setTimeout(xinAnh,30);return NIL+'#'+n.id}
async function xinAnh(){hLink=0;const l=[...CHO];CHO.clear();if(!SB){l.forEach(i=>CHO.add(i));return}try{const u=await layLink('n',l);loiLink=0;GOC().querySelectorAll('img').forEach(e=>{const s=e.getAttribute('src')||'';if(s.startsWith(NIL+'#')){const i=s.slice(NIL.length+1);if(u[i])e.src=u[i]}})}
  catch(e){console.error('Kho ảnh',e);if(++loiLink<4)setTimeout(()=>{l.forEach(i=>CHO.add(i));xinAnh()},2000*loiLink);else toast('Chưa lấy được ảnh, thử tải lại trang')}}
/* Ảnh lớn: hiện ảnh nhỏ trước, có bản lớn thì thay. Nạp sẵn ảnh kế bên */
async function napLon(i){const l=lb.l,id=l[i],ke=[l[(i+1)%l.length],l[(i-1+l.length)%l.length]].filter(x=>N[x].t==='p');
  try{const u=await layLink('l',[id,...ke]),im=new Image();im.onload=()=>{const e=$(`#lb img[data-lon="${id}"]`);if(e)e.src=im.src;ke.forEach(k=>{if(u[k])new Image().src=u[k]})};if(u[id])im.src=u[id]}catch(e){console.error('Kho ảnh',e)}}
async function taiVe(ids){ids=ids.filter(i=>N[i]&&N[i].t!=='f');if(!ids.length)return toast('Chọn ảnh để tải');
  try{const u=await layLink('g',ids),l=ids.filter(i=>u[i]);if(!l.length)return toast('Không lấy được tệp này');toast(l.length>1?`Đang tải ${so(l.length)} tệp. Nếu trình duyệt hỏi, bấm Cho phép`:'Đang tải '+N[l[0]].name);sel.clear();if(!lb)draw();
    for(const i of l){const f=document.createElement('iframe');f.hidden=true;f.src=u[i];document.body.append(f);setTimeout(()=>f.remove(),6e5);await new Promise(k=>setTimeout(k,700))}
  }catch(e){console.error('Kho ảnh',e);toast('Chưa tải được, thử lại giúp mình')}}
/* Tìm: thư mục tìm ngay trong máy (không cần gõ dấu), tệp hỏi máy chủ */
const boDau=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
let TIM={q:'',l:null},hTim;
function timMay(){clearTimeout(hTim);const q=$('#q').value.trim();TIM={q:q.toLowerCase(),l:null};if(q.length<3)return;hTim=setTimeout(async()=>{const {data,error}=await SB.from('lm_drive_files').select(COT_TEP).eq('da_xoa',false).neq('loai','thu_muc').ilike('ten','%'+q.replace(/[\\%_]/g,'\\$&')+'%').order('ten').limit(200);
    if($('#q').value.trim()!==q)return;TIM.l=(error?[]:data).filter(d=>d.cha===GOCD||N[d.cha]).map(d=>{const n=tuDong(d);if(!N[n.id]){N[n.id]=n;IDX=null}return N[n.id]});draw()},350)}
function timVe(q){const k=boDau(q),f=Object.values(N).filter(n=>n.t==='f'&&!n.del&&n.id!=='root'&&(tatCa||thay(n))&&boDau(n.name).includes(k)).sort(byName),l=(TIM.q===q&&TIM.l||[]).map(n=>N[n.id]).filter(n=>n&&!n.del&&(tatCa||thay(n)));
  return f.length||l.length?sec('',f.slice(0,200),l)+(l.length===200?'<p class="hn">Chỉ hiện 200 tệp đầu, gõ thêm để thu hẹp.</p>':''):q.length>2&&!TIM.l?'<div class="emp"><b>Đang tìm</b></div>':'<div class="emp"><b>Không tìm thấy</b>Thử tên khách, ngày chụp hoặc số ảnh.</div>'}
/* Cuộn tới cuối thì tự hiện thêm */
let OB;function canhThem(){if(OB)OB.disconnect();const e=$('#body [data-them]');if(!e||!window.IntersectionObserver)return;OB=new IntersectionObserver(x=>{if(x[0].isIntersecting){OB.disconnect();hien+=TRANG;const y=scrollY;draw();scrollTo(0,y)}},{rootMargin:'600px'});OB.observe(e)}
function moThat(id){flt='';gc=false;sel.clear();hien=TRANG;mode='all';if(daDung)$('#q').value='';choMo='';if(!sanSang&&id){choMo=id;return}cur=N[id]&&N[id].t==='f'?id:'root';if(!id&&AL.size)mode='alb';path(cur).forEach(n=>open.add(n.id));if(sanSang)napTep(cur)}

/* ---------- Sửa kho thật ----------
   Màn hình đổi ngay, lệnh xếp hàng gửi lần lượt. Mục nào Drive không nhận thì trả về như cũ và báo. */
const maD=id=>id==='root'?GOCD:id,nfc=t=>t.normalize('NFC');
async function goiSua(viec,x){const {data:{session}}=await SB.auth.getSession();let r;
  try{r=await fetch(CDN+'/sua',{method:'POST',headers:{Authorization:'Bearer '+(session&&session.access_token),'Content-Type':'application/json'},body:JSON.stringify({viec,...x})})}catch(e){throw new Error('Mất mạng, chưa làm được')}
  const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.loi||'Máy chủ chưa trả lời'),{dung:[400,401,403,404,507].includes(r.status)});return d}
let HANG=Promise.resolve();
function xep(f){DANGSUA++;HANG=HANG.then(f).catch(e=>console.error('Kho ảnh',e)).then(()=>{if(!--DANGSUA)setTimeout(napCay,1500)});return HANG}
const ghiNK=(hd,tx,ct)=>{if(typeof ghiNhatKy==='function')ghiNhatKy('khoanh',cur==='root'?GOCD:cur,hd,tx,ct)};
/* cu: bản sao các mục trước khi đổi, kèm mã mục gốc của nó (khi bỏ cả thư mục) */
function doi(viec,ids,x,cu,nk){return xep(async()=>{const hong=[];
  for(let i=0;i<ids.length;i+=20){try{hong.push(...(await goiSua(viec,{ids:ids.slice(i,i+20),...x})).hong)}catch(e){hong.push(...ids.slice(i).map(id=>({id,loi:e.message})));break}}
  if(hong.length){const b=new Set(hong.map(h=>h.id));cu.forEach(([g,n])=>{if(b.has(g))N[n.id]=n});save();DAY.delete(cur);if(dangODay()){if(!lb)draw();napTep(cur)}toast(ids.length===1?hong[0].loi:`${hong.length} trong ${ids.length} mục chưa làm được. ${hong[0].loi}`)}
  if(hong.length<ids.length)ghiNK(nk[0],nk[1],nk[2])})}
const chup=ids=>ids.map(i=>[i,{...N[i]}]),tenGon=ids=>ids.slice(0,30).map(i=>N[i]?N[i].name:'');
async function taoTM(p,ten){const d=(await goiSua('tao',{cha:maD(p),ten:nfc(ten)})).tep[0];N[d.id]=tuDong(d);DEM[d.id]={a:0,v:0,k:0,b:0,m:[]};DAY.add(d.id);save();return d.id}
function renThat(id,v){if(!N[id])return toast('Mục này không còn ở đây');const o=N[id].name,e=/\.\w{2,5}$/.exec(o);v=nfc(v);if(N[id].t!=='f'&&e&&!/\.\w{2,5}$/.test(v))v+=e[0];if(v===o)return;const cu=chup([id]);N[id]={...N[id],name:v};sel.clear();save();draw();doi('doi_ten',[id],{ten:v},cu,['sua',`Đổi tên trong kho ảnh`,[`${o} → ${v}`]]);toast('Đã đổi tên',()=>renThat(id,o))}
function moveThat(ids,to){const cu=chup(ids),ten=tenGon(ids),ve={};cu.forEach(([i,n])=>(ve[n.p]=ve[n.p]||[]).push(i));ids.forEach(i=>N[i]={...N[i],p:to});sel.clear();save();draw();doi('chuyen',ids,{den:maD(to)},cu,['sua',`Chuyển ${ids.length} mục vào “${N[to].name}”`,ten]);
  toast(`Đã chuyển ${ids.length} mục vào “${N[to].name}”`,()=>{cu.forEach(([i,n])=>{if(!N[i])N[i]={...n,p:to}});save();for(const p in ve)if(N[p])moveThat(ve[p],p)})}
function delThat(ids){const lam=()=>{const ten=tenGon(ids),cu=ids.flatMap(g=>Object.keys(N).filter(k=>under(k,g)).map(k=>[g,{...N[k]}]));
    const cha=N[ids[0]].p;cu.forEach(([,n])=>{delete N[n.id];DAY.delete(n.id)});sel.clear();if(!N[cur])cur=N[cha]?cha:'root';save();draw();doi('rac',ids,{},cu,['xoa',`Bỏ ${ids.length} mục vào thùng rác`,ten]);
    toast(`Đã chuyển ${ids.length} mục vào thùng rác`,()=>{cu.forEach(([,n])=>N[n.id]=n);save();if(dangODay())napTep(cur);doi('khoi_phuc',ids,{},[],['sua',`Khôi phục ${ids.length} mục từ thùng rác`,ten])})};
  const f=ids.filter(i=>N[i].t==='f'),t=f.map(tong).reduce((a,x)=>a+x.a+x.v+x.k,0);
  if(!f.length&&ids.length<20)return lam();
  ask(`<h3>Bỏ ${ids.length===1?`“${esc(N[ids[0]].name)}”`:ids.length+' mục'} vào thùng rác?</h3><p class="hn">${t?`Bên trong có ${so(t)} tệp. `:''}Trên Google Drive cũng vào thùng rác, khôi phục được trong 30 ngày.</p>`,'Bỏ vào thùng rác',()=>{setTimeout(lam,0)})}
/* Thùng rác: những mục bị bỏ trực tiếp, thư mục chứa nó vẫn còn */
let hRac,racSan=false;const henRac=()=>{clearTimeout(hRac);hRac=setTimeout(napRac,600)};
async function napRac(){try{const {data,error}=await SB.from('lm_drive_files').select(COT_TEP).eq('da_xoa',true).eq('rac',true).order('cap_nhat',{ascending:false}).limit(200);if(error)throw error;
    for(const k in N)if(N[k].del)delete N[k];for(const d of data)if(!N[d.id]&&(d.cha===GOCD||N[d.cha]&&!N[d.cha].del))N[d.id]={...tuDong(d),del:1};racSan=true;save();if(mode==='bin'&&!sel.size)draw()}catch(e){console.error('Kho ảnh',e);toast(loiGon(e))}}
function restoreThat(ids){const cu=chup(ids),ten=tenGon(ids);ids.forEach(i=>delete N[i]);sel.clear();save();draw();doi('khoi_phuc',ids,{},cu,['sua',`Khôi phục ${ids.length} mục từ thùng rác`,ten]).then(()=>{cu.forEach(([,n])=>DAY.delete(n.p));henRac()});toast(`Đã khôi phục ${ids.length} mục`)}

/* ---------- Tải lên Drive: trình duyệt gửi thẳng cho Google, đứt mạng thì gửi tiếp từ chỗ dở ---------- */
async function upThat(list,to){if(!suaDuoc(to))return chan();const tm={},viec=[],moi=new Set();let bo=0;
  if(list.some(x=>x[0]))toast('Đang tạo thư mục trên Drive');
  try{for(const [dir,f] of list){let p=to,k='';
      for(const d0 of dir.split('/').filter(Boolean)){const d=nfc(d0);k+='/'+d;if(!tm[k]){const c=kids(p,'f').find(n=>nfc(n.name)===d);tm[k]=c?c.id:await taoTM(p,d);if(!c)moi.add(tm[k])}p=tm[k]}
      if(f)viec.push({f,p,ten:nfc(f.name)})}
    /* Đã có tệp cùng tên, cùng dung lượng thì bỏ qua: kéo lại cả thư mục bị dở cũng không sinh tệp trùng */
    for(const p of new Set(viec.map(j=>j.p))){while(DANG.has(p))await nap(150);if(!DAY.has(p))await napTep(p);if(!DAY.has(p))throw new Error('Mất mạng, chưa kiểm được thư mục')}
  }catch(e){draw();return toast(e.message)}
  const khoa=(p,t,s)=>p+'|'+t+'|'+s,co=new Set();for(const p of new Set(viec.map(j=>j.p)))con(p).forEach(n=>n.t!=='f'&&!n.del&&co.add(khoa(p,nfc(n.name),n.sz)));
  if(U&&!U.end)U.tat.forEach(j=>co.add(khoa(j.p,j.ten,j.f.size)));
  const jobs=viec.filter(j=>{const k=khoa(j.p,j.ten,j.f.size);if(co.has(k)){bo++;return false}co.add(k);return true});
  if(moi.size)ghiNK('tao',`Tạo ${moi.size} thư mục trong kho ảnh`,tenGon([...moi]));draw();
  if(!jobs.length)return toast(bo?`${so(bo)} tệp này đã có sẵn, không tải lại`:'Đã thêm thư mục');if(bo)toast(`Bỏ qua ${so(bo)} tệp đã có sẵn`);
  if(!U||U.end){clearTimeout(U?.tm);U={q:[],on:0,n:0,done:0,b:0,sent:0,g:new Map(),sm:[],img:true,hong:[],tat:[],x:new Set()};$('#upb').className='';document.body.classList.add('upl');uui(1)}
  for(const j of jobs){U.q.push(j);U.tat.push(j);U.n++;U.b+=j.f.size;if(!/^image\//.test(j.f.type))U.img=false;const g=U.g.get(j.p)||{n:0,d:0};g.n++;U.g.set(j.p,g)}
  pump()}
/* Xin địa chỉ gửi cho tối đa 10 tệp một lần */
async function xinPhien(j,u){if(!j.ph){const l=[j,...u.q.filter(x=>x.p===j.p&&!x.url&&!x.ph).slice(0,9)],p=goiSua('tai_len',{cha:maD(j.p),tep:l.map(x=>({ten:x.ten,co:x.f.size,loai:x.f.type,luc:x.f.lastModified}))}).then(d=>l.forEach((x,i)=>{x.url=d.phien[i];x.off=0;x.hoi=0})).finally(()=>l.forEach(x=>{x.ph=null}));l.forEach(x=>x.ph=p)}await j.ph}
const gui=(u,url,than,dau,tien)=>new Promise((ok,no)=>{const x=new XMLHttpRequest();let luc=Date.now();const h=setInterval(()=>{if(Date.now()-luc>9e4)x.abort()},5e3);u.x.add(x);x.open('PUT',url);for(const k in dau)x.setRequestHeader(k,dau[k]);
  x.upload.onprogress=e=>{luc=Date.now();tien&&tien(e.loaded)};x.onload=()=>ok(x);x.onerror=x.onabort=()=>no(new Error('Mất mạng'));x.onloadend=()=>{clearInterval(h);u.x.delete(x)};x.send(than)});
const daCo=x=>x.status===200||x.status===201,choMang=t=>new Promise(k=>{const h=setTimeout(x,t);function x(){clearTimeout(h);removeEventListener('online',x);k()}addEventListener('online',x)});
let hNhe=0;const uuiNhe=()=>{if(!hNhe)hNhe=setTimeout(()=>{hNhe=0;if(U&&!U.end)uui()},150)};
async function guiLen(j,u){let lan=0;j.s=j.s||0;const co=j.f.size,dat=v=>{u.sent+=v-j.s;j.s=v;uuiNhe()};
  for(;;){if(u.end)return;try{
      if(!j.url)await xinPhien(j,u);if(u.end)return;let x=null;
      if(j.hoi){x=await gui(u,j.url,null,{'Content-Range':'bytes */'+co});if(x.status===308){const m=/(\d+)$/.exec(x.getResponseHeader('Range')||''),o=m?+m[1]+1:0;if(o>(j.off||0))lan=0;j.off=o;j.hoi=0;x=null}}
      if(!x){dat(j.off);x=await gui(u,j.url,j.off?j.f.slice(j.off):j.f,j.off?{'Content-Range':`bytes ${j.off}-${co-1}/${co}`}:{},v=>dat(Math.min(co,j.off+v)))}
      if(daCo(x)){dat(co);return xongTep(j,u,JSON.parse(x.responseText))}
      if(x.status===404||x.status===410){j.url='';throw new Error('Phiên gửi đã hết hạn')}
      throw new Error(x.status===308?'Chưa gửi hết':'Google Drive đang bận')
    }catch(e){if(u.end)return;if(e.dung||++lan>7){j.loi=e.message;dat(0);j.url='';u.hong.push(j);uui();return}j.hoi=!!j.url;await choMang(Math.min(30000,800*2**lan))}}}
function xongTep(j,u,f){u.done++;u.g.get(j.p).d++;uui();if(!N[j.p])return;const m=f.mimeType||'';
  N[f.id]={...tuDong({id:f.id,cha:maD(j.p),ten:f.name,loai:/^image\//.test(m)?'anh':/^video\//.test(m)?'video':/spreadsheet|excel|csv/.test(m)?'bang_tinh':'khac',kich_thuoc:f.size,md5:f.md5Checksum,sua_luc:f.modifiedTime}),moi:Date.now()};save();
  if(j.p===cur)live();if(/^image\//.test(m)&&j.f.size<4e7&&u.done<=600)shrink(j.f).then(a=>{if(N[f.id]){N[f.id].src=a;if(j.p===cur)live()}}).catch(()=>{})}
function thuLai(){const u=U;if(!u||!u.hong.length)return;u.end=0;u.sm=[];u.q=u.hong.splice(0);u.q.forEach(j=>{j.hoi=0;j.off=0;j.s=0});$('#upb').className='';document.body.classList.add('upl');pump()}

/* ---------- Đổi trạng thái, báo việc ---------- */
const note=(to,n,tx)=>KS.nt.unshift({id:newId('n'),to,al:n.id,tx,t:Date.now()});
const log=(n,who,tx,me)=>(n.al.log=n.al.log||[]).push({t:Date.now(),who,tx,me});
function setTT(n,k,who){const a=n.al,o=a.tt;if(o===k)return;a.tt=k;log(n,who,`chuyển sang “${tt3(k)[1]}”`);dungTT();
  if(k==='xong')note('rt1',n,`Khách chọn xong ${picks(n.id).length} ảnh, chờ bạn nhận hậu kỳ`);
  if(k==='chon'&&ti(o)>1)note('rt1',n,'Album mở lại cho khách chọn, tạm dừng sửa');
  if(k==='hk'&&!kids(n.id,'f').some(x=>x.ed)){const id=newId('f'),src=kids(n.id,'f').filter(x=>picks(x.id).length);N[id]={id,t:'f',name:'Hậu kỳ',p:n.id,ed:1};src.forEach(x=>{const k=newId('f');N[k]={id:k,t:'f',name:x.name,p:id}})}
  if(k==='sg')note('sale',n,'Ảnh sẵn sàng bàn giao, gửi khách giúp nhé');
  if(k==='giao')note('sale',n,'Album đã bàn giao xong');
  save();}
const canTT=k=>role==='chu'||role==='sale'||role==='rt1'&&ti(k)>2;
/* Video vừa tải lên: giữ trong bộ nhớ trang */
const VU={};
const vblob=b=>b.type==='video/mp4'||!/quicktime|^$/.test(b.type)?b:new Blob([b],{type:'video/mp4'});
const vsrc=async n=>THAT?(await layLink('x',[n.id]))[n.id]||'':VU[n.id]||'';

/* ---------- Trạng thái màn hình ---------- */
let role=vaiKho(),srt='ten',flt='',af='',gc=false;
let cur=N[KS.start]&&!dead(N[KS.start])?KS.start:'root',mode=THAT?'all':'alb',view=(()=>{try{return localStorage.getItem(KEY)==='list'?'list':'grid'}catch(e){return'grid'}})(),sel=new Set(),last=null,open=new Set(path(cur).map(n=>n.id)),cl=null,cdir=null,ctab='dir',lb=null;
const picks=id=>THAT?[...CHON.keys()].map(i=>N[i]).filter(n=>n&&n.pick&&!n.del&&under(n.id,id)).sort(byName):deep(id).filter(n=>n.pick);
const seq=()=>[...document.querySelectorAll('#body [data-id]')].map(e=>e.dataset.id);
function go(id,m='all'){flt='';gc=false;if(m==='all'&&N[id].sh&&ti(N[id].al.tt)>1&&soChon(N[id]))m='pick';cur=id;mode=m;sel.clear();$('#q').value='';path(id).forEach(n=>open.add(n.id));$('#side').classList.remove('o');hien=TRANG;ghiUrl(true);draw();napTep(id);if(THAT&&shareOf(id))napChiTiet(shareOf(id));scrollTo(0,0);}

/* ---------- Trang studio ---------- */
function tree(id,lv=0){const n=N[id],k=kids(id,'f'),o=open.has(id);
  return `<div class="t ${cur===id&&!/bin|alb|star/.test(mode)?'on':''}" data-to="${id}" style="padding-left:${lv*13}px"><button class="c ${o?'o':''}" data-tg="${id}" aria-label="${o?'Thu gọn':'Mở rộng'} ${esc(n.name)}" ${k.length?'':'style="visibility:hidden"'}>${ic('chev')}</button><button class="l" data-go="${id}" title="${esc(n.name)}">${ic('folder')}<span>${esc(n.name)}</span></button></div>`+(o?k.map(x=>tree(x.id,lv+1)).join(''):'');}
const mosaic=n=>{const l=allN(n.id).filter(x=>x.t==='p'||x.src||TH[x.th]),c=n.sh&&cover(n);if(l.length<3)return l;const r=[0,1,2].map(i=>l[Math.floor(i*l.length/3)]);if(c&&!r.includes(c))r[0]=c;return r};
function fcard(n){if(THAT&&!n.del)return tcard(n);const al=allN(n.id),c=al.filter(x=>x.t==='p').length,v=al.filter(x=>x.k==='v').length,sub=kids(n.id,'f').length,ms=n.del?[]:mosaic(n),dd=n.sh&&due(n);
  const info=n.del?'Đã xoá':[sub&&sub+' thư mục',c&&c+' ảnh',v&&v+' video',al.length-c-v&&al.length-c-v+' tệp khác'].filter(Boolean).join(', ')||'Trống';
  return `<div class="fd ${sel.has(n.id)?'s':''}" data-id="${n.id}" data-to="${n.id}" draggable="true" tabindex="0" role="button" aria-label="${esc(n.name)}"><div class="ms">${ms.length?ms.map(x=>`<img src="${pic(x)}" alt="" loading="lazy" draggable="false">`).join(''):ic('folder')}</div><div class="rw"><div class="tx"><b>${n.st?'★ ':''}${esc(n.name)}</b><small>${info}</small>${n.sh&&!n.del?`<div class="cs">${pill(n.al.tt)}${n.al.tt==='giao'||!dd[1]?'':`<span class="du ${dd[1]}">${dd[0]}</span>`}</div>`:''}</div><button class="ib" data-m="${n.id}" aria-label="Tuỳ chọn ${esc(n.name)}">${ic('dots')}</button></div></div>`}
/* Tên dài thì chỉ hiện số ảnh, rê chuột thấy tên đầy đủ */
const short=n=>{const t=n.name.replace(/\.(jpe?g|png)$/i,'');if(t.length<15)return t;const p=t.split(/[ _]+/),c=/^copy$/i.test(p.at(-1))?' '+p.pop():'';return p.at(-1)+c};
const face=n=>{const v=n.k==='v';if(n.t==='p'||v&&(n.src||TH[n.th]||n.tone!=null))return `<img src="${pic(n)}" alt="" loading="lazy" draggable="false">${v?`<span class="pl">${ic('play')}</span>`:''}`;const k=KD[n.k]||KD.x,e=n.name.split('.').pop().toUpperCase().slice(0,4)||k[2];return GG[n.k]?`<a class="ft" data-ext href="${esc(n.url||'#')}" target="_blank" rel="noopener" draggable="false" style="--c:${k[1]}" aria-label="Mở ${esc(n.name)} bằng Google"><span>${esc(e)}</span></a>`:`<div class="ft" style="--c:${k[1]}"><span>${esc(e)}</span></div>`};
function pcard(n){return `<div class="ph ${sel.has(n.id)?'s':''}" data-id="${n.id}" draggable="true" tabindex="0" role="button" aria-label="${esc(n.name)}">${face(n)}<button class="ka-ck" data-ck="${n.id}" aria-label="Chọn ${esc(n.name)}">${ic('tick')}</button><div class="nm"><span title="${esc(n.name)}">${n.st?'★ ':''}${esc(view==='list'?n.name:short(n))}</span>${n.pick?`<span class="hv" title="Khách đã chọn">${ic('heart')}</span>`:''}<button class="ib" data-m="${n.id}" aria-label="Tuỳ chọn ${esc(n.name)}">${ic('dots')}</button></div>${n.note&&n.pick?`<p class="nt">“${esc(n.note)}”</p>`:''}</div>`}
const sec=(h,f,p)=>(f.length?`<h2>${h||'Thư mục'}</h2><div class="fg">${f.map(fcard).join('')}</div>`:'')+(p.length?`<h2>${p.some(x=>x.t==='o')?'Tệp':'Ảnh'}</h2><div class="pg">${p.map(pcard).join('')}</div>`:'');
const nxt=n=>{if(role==='xem')return'';const t=n.al.tt,rt=/^rt/.test(role),sa=role==='sale',B=(x,l,c='')=>`<button class="b ${c}" ${x}>${l}</button>`,L=B('data-a="share"',ic('link')+'Link của khách','g');
  return t==='xem'||t==='chon'?(rt?'':B('data-a="share"',ic('link')+(t==='xem'?'Gửi link cho khách':'Nhắc khách chọn'))):t==='xong'?(rt?'':L)+(sa?'':B('data-nx="hk"','Tạo album hậu kỳ')):t==='hk'?(rt?'':L)+(sa?'':B('data-nx="sg"'+(edF(n)&&soHK(edF(n).id)?'':' disabled title="Tải ảnh đã chỉnh lên trước"'),'Sẵn sàng bàn giao')):t==='sg'?(rt?'':B('data-a="share"',ic('link')+'Gửi ảnh cho khách'))+(sa?'':B('data-nx="giao"','Đã bàn giao',rt?'':'g')):rt?'':L};
const when=(n,k)=>{const l=(n.al.log||[]).filter(x=>x.tx.includes(`“${tt3(k)[1]}”`)).pop();return l?new Date(l.t).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'numeric'}):''};
const head=n=>{const A=n.al,cv=cover(n),dd=due(n),i=ti(A.tt),f=(l,v,c='')=>v?`<div><dt>${l}</dt><dd class="${c}">${esc(v)}</dd></div>`:'',m=(A.log||[]).filter(x=>x.me).length;
  return `<section class="hd" aria-label="Thông tin album"><div class="hi">${cv?`<img src="${pic(cv)}" alt="Ảnh bìa">`:''}<div class="hx"><h1>${esc(A.kh||n.name)}</h1><dl><div><dt>Buổi chụp</dt><dd>${chipBuoi(n)||'<span class="note">chưa gắn buổi</span>'}</dd></div>${f('Ngày chụp',vn(A.ngay))}${f('Hạn trả',A.han?vn(A.han)+(A.tt==='giao'?'':', '+dd[0].toLowerCase()):'Chưa có','du '+dd[1])}${f('Ảnh chọn',soChon(n)+(n.sh.max?' / '+n.sh.max:'')+' ảnh')}<div><dt>Hậu kỳ</dt><dd>${hkN(n)}</dd></div></dl></div><div class="ha">${nxt(n)}<button class="b n" data-a="talk" aria-label="Trao đổi">${ic('chat')}${m||''}</button><button class="b n ic1" data-m="${n.id}" aria-label="Thao tác khác">${ic('dots')}</button></div></div><ol class="sp6">${TT.map(([k,l],j)=>`<li class="${j<i?'d':j===i?'d c':''}"><button data-tk="${k}" ${canTT(k)||j===i?'':'disabled'} ${j===i?'aria-current="step"':`title="Chuyển sang ${l}"`}><i></i><span>${l}</span>${j<=i&&when(n,k)?`<small>${when(n,k)}</small>`:''}</button></li>`).join('')}</ol></section>`};
/* Album hậu kỳ: kéo ảnh đã chỉnh vào từng set */
const hkBox=n=>{const e=edF(n);if(!e||ti(n.al.tt)<2)return'';const sub=kids(e.id,'f'),tg=sub.length?sub:[e];
  return `<section class="hk"><div class="gh2"><h2>Hậu kỳ</h2><span>${/sg|giao/.test(n.al.tt)?'Khách đang xem được':'Khách chưa thấy cho tới khi bàn giao'}</span>${soHK(e.id)||n.al.tt!=='hk'?`<button class="lnk" data-go="${e.id}">Mở thư mục</button>`:'<button class="lnk" data-bohk>Bỏ album này</button>'}</div><div class="hkg">${tg.map(t=>{const k=soHK(t.id),o=sub.length?kids(n.id,'f').find(x=>x.name===t.name&&!x.ed):n,m=o?picks(o.id).length:0;return `<button class="hkt ${m&&k>=m?'ok':''}" data-upto="${t.id}" data-to="${t.id}">${ic(m&&k>=m?'tick':'up')}<span><b>${esc(t===e?'Ảnh đã chỉnh':t.name)}</b><small>Kéo ảnh đã chỉnh vào đây</small></span><em>${m?k+' / '+m:k} ảnh</em></button>`}).join('')}</div></section>`};
const grp=id=>{const o=[],w=i=>{const p=kids(i,'p').filter(n=>n.pick&&(!gc||n.note));if(p.length)o.push([N[i],p]);kids(i,'f').filter(x=>!x.ed).forEach(x=>w(x.id))};w(id);return o};
const albs=()=>Object.values(N).filter(n=>n.sh&&!dead(n)&&(tatCa||cuaToi(n))&&(!/^rt/.test(role)||ti(n.al.tt)>1)).sort((a,b)=>(a.al.tt==='giao')-(b.al.tt==='giao')||(a.al.han||'9').localeCompare(b.al.han||'9'));
/* Bên trong đã có album thì thư mục này không làm album được nữa */
const coAlb=id=>kids(id,'f').some(x=>x.sh||coAlb(x.id));
const flist=id=>kids(id).filter(n=>n.t!=='f'&&(!flt||(n.t==='p'?'p':/^(v|xl)$/.test(n.k)?n.k:'etc')===flt)).sort(srt==='moi'?(a,b)=>(b.m||0)-(a.m||0)||byName(a,b):byName);
/* Bản thật mới có chủ studio dùng, nên chủ studio thấy thông báo của cả sale lẫn hậu kỳ */
const cuaVai=x=>x.to===role||THAT&&role==='chu';
/* Máy tính: cột thư mục và phần đầu trang đứng yên, chỉ danh sách ảnh chạy (phần ghim nằm ở lm-khoanh.css).
   Đường dẫn dài thì xuống dòng, nên chiều cao phần đầu phải đo chứ không ghi cứng. */
const doDau=()=>{const c=$('#top').offsetHeight;if(c)$('#studio').style.setProperty('--ka-dau',c+'px')};
function ghimDau(){if(window.ResizeObserver)new ResizeObserver(doDau).observe($('#top'),{box:'border-box'})}
/* Đổi bộ lọc, đổi trang khi đang cuộn sâu: đưa danh sách mới về đầu, ngay dưới phần ghim */
let xemCu='';function veDauDS(){const k=[mode,cur,flt,srt,gc,af,view,$('#q').value.trim()].join('|');if(k===xemCu)return;xemCu=k;const l=$('#body').getBoundingClientRect().top-$('#bar').getBoundingClientRect().bottom;if(l<-1)scrollBy(0,l)}
function draw(){if(mode==='pick'&&!shareOf(cur))mode='all';dungTT();
  /* thanh "Đã chọn" thấp hơn thanh thường: giữ nguyên chiều cao để ảnh không nhảy lúc bấm chọn */
  const thanh=$('#bar');if(!sel.size)thanh.style.minHeight='';else if(!thanh.style.minHeight&&innerWidth>900)thanh.style.minHeight=thanh.getBoundingClientRect().height+'px';
  const mine=KS.nt.filter(x=>cuaVai(x)&&!x.rd&&N[x.al]&&thay(N[x.al])).length,rt=/^rt/.test(role);$('#bell').innerHTML=ic('bellq')+(mine?`<i>${mine}</i>`:'');/* bỏ ô chọn vai của bản mẫu: v2 đã có phân quyền */
  const gapN=albs().filter(n=>n.al.tt!=='giao'&&n.al.han&&gap(n.al.han)<=3).length;$('#tree').innerHTML=`<div class="t ${mode==='alb'?'on':''}"><button class="l" data-alb>${ic('cal')}<span>${rt?'Album của tôi':'Trạng thái'}</span>${gapN?`<em class="bd" title="${gapN} album gấp">${gapN}</em>`:''}</button></div>${THAT?'':`<div class="t ${mode==='star'?'on':''}"><button class="l" data-star>${ic('star')}<span>Gắn dấu sao</span></button></div>`}${THAT&&!(SUA&&role==='chu')?'':`<div class="t ${mode==='bin'?'on':''}" data-to="bin"><button class="l" data-bin>${ic('bin')}<span>Thùng rác</span></button></div>`}<h2 class="th2">Thư mục Drive</h2>`+tree('root');
  const q=$('#q').value.trim().toLowerCase(),B=$('#body'),sh=/bin|alb|star/.test(mode)?null:shareOf(cur);
  const pt=path(cur),tl=mode==='alb'?(rt?'Album của tôi':'Trạng thái'):mode==='star'?'Gắn dấu sao':mode==='bin'?'Thùng rác':q?'Kết quả tìm kiếm':N[cur].name,atop=sh&&cur===sh.id&&!q;
  $('#crumb').innerHTML=/bin|alb|star/.test(mode)||THAT&&pt.length<2&&mode!=='alb'?'':pt.map((n,i)=>(i?'<span class="sl0">/</span>':'')+(i<pt.length-1?`<button class="cr${n.name.length>14?' dai':''}" title="${esc(n.name)}" data-go="${n.id}" data-to="${n.id}">${esc(n.name)}</button>`:`<span class="cr${n.name.length>14?' dai':''}" aria-current="page">${esc(n.name)}</span>`)).join('');
  if(innerWidth>900)$('#crumb').scrollLeft=9999;      /* đường dẫn quá sâu: ưu tiên thấy thư mục gần nhất */
  const vw=`<div class="ka-seg"><button class="${view==='grid'?'on':''}" data-v="grid" aria-label="Dạng lưới">${ic('grid')}</button><button class="${view==='list'?'on':''}" data-v="list" aria-label="Dạng danh sách">${ic('rows')}</button></div>`;
  if(sel.size)$('#bar').innerHTML=`<button class="ib" data-a="clr" aria-label="Bỏ chọn">${ic('x')}</button><b>Đã chọn ${sel.size}</b>`+(mode==='bin'?`<button class="b g" data-a="restore">${ic('undo')}Khôi phục</button>`:(THAT?`<button class="b g" data-a="tai">${ic('down2')}Tải ảnh gốc</button>`:'')+(THAT&&![...sel].every(suaDuoc)?'':`<button class="b n" data-a="move">${ic('move')}Di chuyển</button>${sel.size===1?`<button class="b n" data-a="ren">${ic('pen')}Đổi tên</button>`:''}<button class="b r" data-a="del">${ic('bin')}Xoá</button>`));
  else{const H=x=>`<div class="hh"><h1>${esc(tl)}</h1>${x?`<p>${x}</p>`:''}</div>`,P=(m,l,on)=>`<button class="pl0 ${on?'on':''}" aria-pressed="${on}" data-mode="${m}">${l}</button>`,nn=sh?picks(cur).filter(n=>n.note).length:0;
    $('#bar').innerHTML=mode==='alb'?H('')+(!/chu|sale/.test(role)?'':`<button class="b" data-na>${ic('plus')}Tạo album</button>`):mode==='star'?H('Thư mục và tệp bạn hay dùng'):mode==='bin'?H(THAT?'Khôi phục được trong 30 ngày, sau đó Google Drive xoá hẳn':'Khôi phục được bất cứ lúc nào'):q?H(''):(atop?'':H(sh?`Album ${esc(sh.al.kh||sh.name)}`:''))+(sh&&!inEd(N[cur])?`<div class="pls">${P('all','Tất cả '+so(soAnh(cur)),mode==='all')}${P('pick','Ảnh chọn '+picks(cur).length,mode==='pick'&&!gc)}${nn?P('note','Ghi chú '+nn,mode==='pick'&&gc):''}</div>`:'')+(mode==='pick'?(picks(cur).length?`<button class="b n" data-a="copy">${ic('copy')}Chép tên file</button>`:''):`<select class="sl" data-s="flt" aria-label="Lọc loại tệp">${[['','Mọi loại tệp'],['p','Ảnh'],['v','Video'],['xl','Bảng tính'],['etc','Khác']].map(([k,v])=>`<option value="${k}" ${flt===k?'selected':''}>${v}</option>`).join('')}</select><select class="sl" data-s="srt" aria-label="Sắp xếp"><option value="ten">Theo tên</option><option value="moi" ${srt==='moi'?'selected':''}>Mới nhất</option></select>${vw}`)+(cur!=='root'&&!sh&&(!THAT||sanSang&&!coAlb(cur))&&/chu|sale/.test(role)?`<button class="b g" data-a="share">Tạo link album</button>`:'')+(suaDuoc(cur)?`<button class="b n" data-a="nf">${ic('fplus')}Thư mục mới</button><button class="b n" data-a="up">${ic('up')}Tải lên</button>`:'')}
  $('#newb').hidden=!suaDuoc(cur);
  $('#hd').innerHTML=atop&&!/bin|alb|star/.test(mode)?head(sh):'';
  B.className=(view==='list'?'list ':'')+(sel.size?'any':'');
  let h='';
  if(mode==='bin'){const d=Object.values(N).filter(n=>n.del&&(tatCa||thay(n)));h=d.length?sec('',d.filter(n=>n.t==='f'),d.filter(n=>n.t!=='f')):THAT&&!racSan?'<div class="emp"><b>Đang mở thùng rác</b></div>':'<div class="emp"><b>Thùng rác trống</b></div>';}
  else if(mode==='star'&&!q){const r=Object.values(N).filter(n=>n.st&&!dead(n)&&(tatCa||thay(n))).sort(byName);h=r.length?sec('',r.filter(n=>n.t==='f'),r.filter(n=>n.t!=='f')):'<div class="emp"><b>Chưa gắn sao mục nào</b>Bấm dấu ba chấm trên thư mục hoặc tệp, chọn “Gắn sao”.</div>';}
  else if(mode==='alb'&&!q){const L=albs(),l=L.filter(n=>!af||n.al.tt===af),ac={xem:['Gửi link',1],chon:['Nhắc khách',1],xong:['Tạo album hậu kỳ',0,1],hk:['Xem tiến độ',0],sg:['Gửi ảnh cho khách',1,1],giao:['Mở album',0]};
    h=`<div class="pipe" role="group" aria-label="Lọc theo trạng thái">${TT.map(t=>{const c=L.filter(n=>n.al.tt===t[0]).length;return `<button class="${af===t[0]?'on':c?'':'z'}" aria-pressed="${af===t[0]}" data-af="${af===t[0]?'':t[0]}"><b>${c}</b><span>${dot(t[0])}${t[1]}</span></button>`}).join('')}</div>`+(l.length?`<div class="at"><div class="al ah"><span>Album</span><span>Hạn trả</span><span>Album · buổi chụp</span><span>Ảnh chọn</span><span>Hậu kỳ</span><span>Việc tiếp theo</span></div>${l.map(n=>{const c=cover(n),d=due(n),t=n.al.tt,a=role==='xem'?['Mở album',0]:rt?[t==='xong'?'Tạo album hậu kỳ':'Mở album',0,t==='xong']:ac[t];return `<div class="al" data-go="${n.id}"><div class="a1">${c?`<img src="${pic(c)}" alt="">`:ic('folder')}<span><button class="nb0" data-go="${n.id}">${esc(n.al.kh||n.name)}</button><small>${esc(n.name)}</small></span></div><span class="a2"><b>${n.al.han?vn(n.al.han).replace(/\/\d{4}$/,''):'Chưa có'}</b><small class="du ${d[1]}">${n.al.han?d[0]:'Bấm để đặt hạn'}</small></span><span class="a3"><button class="ka-chip" ${chip(t)} data-tt="${n.id}" aria-label="Đổi trạng thái album, đang là ${tt3(t)[1]}">${tt3(t)[1]}${ic('down')}</button>${chipBuoi(n,'alBuoi')}</span><span class="ka-a4">${soChon(n)} / ${n.sh.max||so(soAnh(n.id))}</span><span class="a5">${hkN(n)}</span><span class="a6"><button class="b ${a[2]?'':'n'}" ${a[1]?`data-shr="${n.id}"`:`data-go="${n.id}"`}>${a[0]}</button></span></div>`}).join('')}</div>`:THAT&&!sanSang?dangMo():THAT&&!L.length?'<div class="emp"><b>Chưa có album nào</b>Bấm “Tạo album”, chọn thư mục ảnh của khách rồi chọn booking.</div>':'<div class="emp"><b>Không có album nào ở đây</b></div>');}
  else if(q&&THAT)h=timVe(q);
  else if(q){const r=Object.values(N).filter(n=>n.id!=='root'&&!dead(n)&&(tatCa||thay(n))&&(n.name+' '+(n.note||'')).toLowerCase().includes(q));h=r.length?sec('',r.filter(n=>n.t==='f'),r.filter(n=>n.t!=='f').slice(0,200)):'<div class="emp"><b>Không tìm thấy</b>Thử tên khách, ngày chụp hoặc số ảnh.</div>';}
  else{
    if(atop)h+=hkBox(sh);
    if(mode==='pick'&&sh){const G=grp(cur);h+=G.length?G.map(([f,p])=>`<section class="gr"><div class="gh2"><h2>${esc(f.id===sh.id?'Ngoài thư mục':f.name)}</h2><span>Khách chọn ${kids(f.id,'p').filter(x=>x.pick).length} trong ${so(soTrong(f.id))} ảnh</span>${f.id===cur?'':`<button class="lnk" data-go="${f.id}">Mở thư mục</button>`}</div><div class="pg">${p.map(pcard).join('')}</div></section>`).join(''):`<div class="emp"><b>Khách chưa chọn ảnh nào ${cur===sh.id?'':'trong thư mục này'}</b></div>`;}
    else{const f=kids(cur,'f').filter(x=>!(x.ed&&atop&&ti(sh.al.tt)>1)),p0=flist(cur),p=THAT?p0.slice(0,hien):p0;h+=f.length||p.length?sec('',f,p)+(p0.length>p.length?`<div class="ka-them"><button class="b n" data-them>Xem thêm, còn ${so(p0.length-p.length)} tệp</button></div>`:'')+(THAT?dangMo():''):THAT&&(!sanSang||DANG.has(cur)||LOI_NAP)?dangMo():flt?'<div class="emp"><b>Không có tệp loại này</b></div>':!suaDuoc(cur)?'<div class="emp"><b>Thư mục trống</b></div>':`<div class="emp"><b>Thư mục trống</b>Kéo ảnh, video, tệp hoặc cả thư mục từ máy vào đây.<br><button class="b" data-a="up">${ic('up')}Tải tệp lên</button></div>`;}
  }
  B.innerHTML=h;
  doDau();veDauDS();
  if(THAT&&mode!=='bin')canhThem();
}

/* ---------- Hộp thoại, menu, thông báo ---------- */
let tt;function toast(m,undo){const nut=undo&&{ten:'Hoàn tác',lam:()=>{undo();save();draw()}};if(!(D&&D.open)&&typeof window.toast==='function')return window.toast(m,nut);const t=$('#toast');t.innerHTML=`<span>${esc(m)}</span>`+(undo?'<button>Hoàn tác</button>':'');if(undo)t.lastChild.onclick=()=>{undo();save();draw();t.hidden=true};t.hidden=false;if(t.showPopover){try{t.hidePopover()}catch(e){}try{t.showPopover()}catch(e){}}clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,undo?7000:3000);}
let D;   /* <dialog> của module, gán khi dựng khung */
function ask(h,ok,fn){D.classList.remove('w');D.innerHTML=`<form>${h}<div class="r"><button type="button" class="b n" data-x>Đóng</button>${ok?`<button class="b">${ok}</button>`:''}</div></form>`;D.querySelector('[data-x]').onclick=()=>D.close();D.firstChild.onsubmit=e=>{e.preventDefault();if(fn&&fn(D)===false)return;D.close()};D.showModal();const i=D.querySelector('input:not([type=checkbox])');if(i){i.focus();i.select()}}
function nf(){ask('<h3>Thư mục mới</h3><input id="d-n" aria-label="Tên thư mục" value="Thư mục mới">','Tạo',()=>{const v=$('#d-n').value.trim();if(!v)return false;const p=mode==='bin'?'root':cur;if(THAT){const t=uniq(p,nfc(v));xep(()=>taoTM(p,t).then(()=>{mode='all';draw();toast('Đã tạo thư mục');ghiNK('tao','Tạo thư mục trong kho ảnh',[t])},e=>toast(e.message)));return}const id=newId('f');N[id]={id,t:'f',name:uniq(p,v),p};save();mode='all';draw();toast('Đã tạo thư mục')})}
function ren(id){const n=N[id];ask('<h3>Đổi tên</h3><input id="d-n" aria-label="Tên mới">','Lưu',()=>{const v=$('#d-n').value.trim();if(!v)return false;if(THAT)return void renThat(id,v);const o=n.name;n.name=v;save();draw();toast('Đã đổi tên',()=>n.name=o)});$('#d-n').value=n.name;}
const chan=()=>toast(THAT&&SUA?'Mục này chỉ xem được, không sửa được từ web':THAT?'Bản này mới xem và tải về được. Muốn sửa thì làm trên Drive, web tự cập nhật theo':'Bạn chưa có quyền sửa kho ảnh');
function move(ids,to){if(![...ids,to].every(suaDuoc))return chan();ids=ids.filter(i=>N[i]&&i!==to&&!(N[i].t==='f'&&under(to,i))&&N[i].p!==to);if(!ids.length)return toast('Không chuyển được vào đây');if(THAT)return moveThat(ids,to);const o=ids.map(i=>[i,N[i].p]);ids.forEach(i=>N[i].p=to);sel.clear();save();draw();toast(`Đã chuyển ${ids.length} mục vào “${N[to].name}”`,()=>o.forEach(([i,p])=>N[i].p=p));}
function del(ids){ids=ids.filter(i=>N[i]&&i!=='root');if(!ids.length||!ids.every(suaDuoc))return ids.length&&chan();if(THAT)return delThat(ids);ids.forEach(i=>N[i].del=1);sel.clear();if(dead(N[cur]))cur=N[cur].del?N[cur].p:'root';save();draw();toast(`Đã chuyển ${ids.length} mục vào thùng rác`,()=>ids.forEach(i=>delete N[i].del));}
function restore(ids){if(THAT)return restoreThat(ids);ids.forEach(i=>{delete N[i].del;if(!N[N[i].p]||dead(N[N[i].p]))N[i].p='root'});sel.clear();save();draw();toast('Đã khôi phục');}
function mvdlg(ids){let to=null;const row=(id,l)=>`<button type="button" data-p="${id}" style="padding-left:${10+l*18}px" ${ids.some(i=>under(id,i))?'disabled':''}>${ic('folder')}${esc(N[id].name)}</button>`+kids(id,'f').map(k=>row(k.id,l+1)).join('');
  ask(`<h3>Chuyển ${ids.length} mục đến</h3><div class="mv">${row('root',0)}</div>`,'Chuyển vào đây',()=>{if(!to)return false;move(ids,to)});D.querySelector('.mv').onclick=e=>{const b=e.target.closest('[data-p]');if(!b)return;to=b.dataset.p;D.querySelectorAll('.mv .on').forEach(x=>x.classList.remove('on'));b.classList.add('on')}}
function album(id,tab='info'){if(THAT&&!(ABIA.id===id&&Date.now()-ABIA.luc<6e4)){layAnhBia(id).then(l=>{ABIA={id,l,luc:Date.now()};album(id,tab)},e=>toast(loiGon(e)));return}bkNho=null;const nut=i=>N[i]||(THAT&&i?{id:i}:null);const n=N[id],neu=!n.sh,al={kh:'',tel:'',ngay:'',han:'',tt:'xem',log:[],...n.al};if(neu&&bkMoi&&!al.bk)al.bk=bkMoi;bkMoi='';const used=new Set(Object.values(N).filter(x=>x.sh&&x.id!==id&&!dead(x)).map(x=>x.al.bk)),s={max:15,dl:1,on:1,key:THAT?maLink(n.name):slug(n.name)+'-'+Math.random().toString(36).slice(2,6),...n.sh},ph=THAT?ABIA.l:deep(id);let bia=al.bia||(cover({...n,al})||{}).id,vx=al.vx??50;const fs=kids(id,'f').filter(x=>!x.ed);
  const f=(i,l,x)=>`<div><label for="${i}">${l}</label><input id="${i}" ${x}></div>`;
  ask(`<h3>${neu?'Tạo link album':'Album cho khách'}: ${esc(n.name)}</h3><div class="alg"><div>
<section data-pn="info"><h4>Thông tin album</h4><label for="d-l">Booking</label><select id="d-l"><option value="">Chọn booking</option>${dsBk().map(x=>`<option value="${x.id}" ${used.has(x.id)?'disabled':''} ${al.bk===x.id?'selected':''}>${vn(x.ngay)}, ${esc(x.kh)}, ${esc(x.goi)}${used.has(x.id)?' (đã có album)':''}</option>`).join('')}</select><p id="d-bk" class="hn"></p><div class="g2">${f('d-han','Hạn trả ảnh','type="date"')}<div><label>Người hậu kỳ</label><div id="d-rt" class="hkn"></div></div></div><div class="qk"><span>Trả sau ngày chụp</span>${[7,10,14,21].map(k=>`<button type="button" data-k="${k}">${k} ngày</button>`).join('')}</div></section>
<section data-pn="bia"><h4>Ảnh bìa</h4>${ph.length?`<div class="bl">${ph.slice(0,80).map(x=>`<button type="button" data-b="${x.id}" aria-label="Chọn ${esc(x.name)} làm bìa"><img src="${pic(x)}" alt="" loading="lazy"></button>`).join('')}</div><label for="d-vt">Kéo để căn ảnh trong khung điện thoại</label><input id="d-vt" type="range" min="0" max="100" value="${vx}">`:'<p>Thư mục chưa có ảnh. Tải ảnh lên rồi quay lại chọn bìa.</p>'}</section>
${fs.length?`<section><h4>Album hiển thị</h4>${fs.map(x=>`<label class="k ln"><input type="checkbox" data-an="${x.id}" ${(s.an||[]).includes(x.id)?'':'checked'}><span>${esc(x.name)}</span><small>${[soAnh(x.id)&&so(soAnh(x.id))+' ảnh',soVid(x.id)&&soVid(x.id)+' video'].filter(Boolean).join(', ')||'Trống'}</small></label>`).join('')}</section>`:''}
<section data-pn="link"><h4>Link và cách chọn ảnh</h4><label class="k"><input type="checkbox" id="d-on" ${s.on?'checked':''}>Bật link cho khách xem</label><label class="k"><input type="checkbox" id="d-dl" ${s.dl?'checked':''}>Cho tải ảnh gốc</label><div class="g2">${f('d-max','Số ảnh chọn','type="number" min="1" inputmode="numeric" placeholder="Không giới hạn"')}${f('d-pass','Pass album','inputmode="numeric" maxlength="8" placeholder="Không cần mã" autocomplete="off"')}${f('d-het','Link hết hạn','type="date"')}</div><div class="qk"><button type="button" data-c="url">Chép link</button><button type="button" data-c="tel">Mã = 4 số cuối điện thoại</button></div></section></div>
<aside class="pv" aria-label="Hiển thị điện thoại"><h4>Hiển thị điện thoại</h4><div class="ph0"><img id="d-bv" alt=""><i></i><b>Lam Miên Studio</b><div><strong id="d-kh"></strong><p id="d-tx"></p><span>Xem ảnh</span></div></div></aside></div>`,
  neu?'Tạo album':'Lưu',()=>{const c=get();if(!c.al.bk){show2('info');$('#d-l').focus();toast('Chọn booking cho album trước nhé');return false}if(THAT){const F=D.firstChild,b=F.querySelector('.r .b:last-child');if(!b.disabled){b.disabled=true;luuAlbum(id,c,neu).then(ok=>{if(ok)D.close();else b.disabled=false})}return false}Object.assign(n,c);save();draw();toast(neu?'Đã tạo album. Mở album rồi bấm “Gửi link cho khách”':'Đã lưu')});
  D.classList.add('w');const V={han:al.han,max:s.max||'',pass:s.pass||'',het:s.het||''};for(const k in V)$('#d-'+k).value=V[k]||'';
  const BK=()=>dsBk().find(x=>x.id===$('#d-l').value),get=()=>({al:{...al,...(({id:bk,kh,tel,ngay})=>({bk,kh,tel,ngay}))(BK()||{}),han:$('#d-han').value,bia,vx},sh:{...s,an:[...D.querySelectorAll('[data-an]')].filter(x=>!x.checked).map(x=>x.dataset.an),on:$('#d-on').checked?1:0,max:Math.max(0,parseInt($('#d-max').value)||0),pass:$('#d-pass').value.trim(),het:$('#d-het').value,dl:$('#d-dl').checked?1:0}});
  const show2=t=>{const p=D.querySelector(`[data-pn=${t}]`);if(p&&t!=='info')p.scrollIntoView({block:'start'});else D.scrollTop=0};
  const up=()=>{const B=BK();$('#d-rt').innerHTML=hkTag(B&&B.rt);$('#d-bk').textContent=B?[B.kh,B.tel,'chụp ngày '+vn(B.ngay),'gói '+B.goi].filter(Boolean).join(', ')+'. Muốn sửa thì sửa ở lịch chụp.':'Tên, số điện thoại và ngày chụp tự lấy theo booking.';const v=$('#d-bv');v.hidden=!nut(bia);if(nut(bia)){v.src=pic(nut(bia));v.style.objectPosition=`${vx}% 50%`}const G=get(),c=THAT?soAnh(id)-G.sh.an.filter(x=>N[x]).reduce((t,x)=>t+tong(x).a,0):ph.filter(x=>!inEd(x)&&!path(x.id).some(y=>G.sh.an.includes(y.id))).length;$('#d-kh').textContent=B?.kh||'Tên khách';$('#d-tx').textContent=[B?.ngay&&'Ngày chụp '+vn(B.ngay),'Tổng '+so(c)+' ảnh'].filter(Boolean).join('. ')+'.'+(G.sh.max?` Số lượng ảnh chọn: ${G.sh.max} ảnh.`:'');D.querySelectorAll('[data-b]').forEach(x=>x.classList.toggle('on',x.dataset.b===bia))};
  const F=D.firstChild;F.oninput=e=>{if(e.target.id==='d-vt')vx=+e.target.value;if(e.target.id==='d-l'&&BK()){$('#d-han').value=BK().han||'';if(neu)$('#d-max').value=BK().max||''}up()};
  F.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.k){$('#d-han').value=plus(BK()?.ngay||iso(new Date()),+d.k)}if(d.b)bia=d.b;
    if(d.c==='tel'){const t=(BK()?.tel||'').replace(/\D/g,'').slice(-4);if(t.length<4)toast('Chưa có số điện thoại khách');else $('#d-pass').value=t}up();
    if(d.c==='url'){const t='https://'+url({sh:s}),old='Chép link',xong=()=>{b.textContent='Đã chép';setTimeout(()=>b.textContent=old,1500)};
      (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(xong,()=>{D.querySelector('.lkd')?.remove();const o=document.createElement('input');o.className='lkd';o.style.marginTop='12px';o.value=t;o.readOnly=true;o.setAttribute('aria-label','Link album');b.parentNode.before(o);o.select();try{if(document.execCommand('copy')){o.remove();xong()}}catch(e){}})}};
  show2(tab);up();if(CHEP){const c=CHEP;CHEP=null;if(tab==='link')c.then(toast)}}
function talk(id){const n=N[id],L=(n.al.log||[]).slice().reverse();ask(`<h3>Trao đổi: ${esc(n.al.kh||n.name)}</h3><label for="d-tk">Nội dung chỉnh sửa, gửi cho ${/^rt/.test(role)?'Sale':'Hậu kỳ'}</label><textarea id="d-tk" rows="3" placeholder="Ví dụ: ảnh LM_1031 khách muốn làm sáng thêm"></textarea><ul class="lg">${L.map(x=>`<li class="${x.me?'me':''}">${esc(x.who)}${x.me?': ':' '}${esc(x.tx)}<small>${new Date(x.t).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'numeric'})}</small></li>`).join('')||'<li>Chưa có trao đổi nào</li>'}</ul>`,'Gửi',()=>{const v=$('#d-tk').value.trim();if(!v)return false;if(THAT){const den=/^rt/.test(role)?'sale':'hauky',a=n.al.id;ghiA(async()=>{const x=await SB.from('lm_album_nhat_ky').insert({album_id:a,ai:ai(),noi_dung:v,la_tin:true});return x.error?x:SB.from('lm_album_bao').insert({album_id:a,den,noi_dung:`${ai()}: ${v}`})}).then(ok=>ok&&toast('Đã gửi'));return}log(n,ai(),v,1);note(/^rt/.test(role)?'sale':'rt1',n,`${ai()}: ${v}`);save();draw();toast('Đã gửi')});$('#d-tk').focus()}
let bkMoi='';   /* buổi chụp màn lịch chụp gửi sang, để chọn sẵn trong hộp tạo album */
function newAlb(){let to=null;const row=(id,l)=>`<button type="button" data-p="${id}" style="padding-left:${10+l*18}px" ${id==='root'||shareOf(id)||kids(id,'f').some(function w(x){return x.sh||kids(x.id,'f').some(w)})?'disabled':''}>${ic('folder')}${esc(N[id].name)}</button>`+kids(id,'f').map(k=>row(k.id,l+1)).join('');
  ask(`<h3>Chọn thư mục</h3><div class="mv">${row('root',0)}</div>`,'Tiếp tục',()=>{if(!to)return false;setTimeout(()=>album(to),0)});D.querySelector('.mv').onclick=e=>{const b=e.target.closest('[data-p]');if(!b)return;to=b.dataset.p;D.querySelectorAll('.mv .on').forEach(x=>x.classList.remove('on'));b.classList.add('on')}}
/* Bấm gửi link là link vào bộ nhớ tạm ngay (phải gọi thẳng trong lúc bấm, iPhone mới cho). Báo sau khi hộp mở, kẻo bị hộp che */
let CHEP=null;
const chepLink=n=>(navigator.clipboard?navigator.clipboard.writeText('https://'+url(n)):Promise.reject()).then(()=>'Đã chép link'+(!n.sh.on?', nhưng link đang tắt nên khách chưa mở được':n.sh.het&&n.sh.het<iso(new Date())?', nhưng link đã hết hạn nên khách chưa mở được':n.sh.pass?`. Nhớ gửi kèm pass album: ${n.sh.pass}`:', dán vào Zalo hoặc Messenger để gửi khách'),()=>'Trình duyệt chưa cho chép tự động, bấm “Chép link” giúp mình nhé');
const share=id=>{const n=N[id];if(!n.sh)return album(id,'info');CHEP=chepLink(n);album(id,'link')};
function menu(id,x,y){const n=N[id],M=$('#menu-'),it=(a,i,t,c='')=>`<button class="${c}" data-ma="${a}">${ic(i)}${t}</button>`;
  M.innerHTML=mode==='bin'?it('restore','undo','Khôi phục'):(n.t==='f'?(cur===id&&mode!=='alb'?'':it('open','folder','Mở'))+(/chu|sale/.test(role)&&id!=='root'&&!shareOf(n.p)&&!(THAT&&!n.sh&&coAlb(id))?(n.sh?it('info','pen','Thông tin album')+it('share','link','Chia sẻ link'):it('share','plus','Tạo link album')):'')+(n.sh?it('client','eye','Xem trang khách')+it('talk','chat','Trao đổi'):''):n.t==='o'?it('view','eye',GG[n.k]?'Mở bằng Google':'Mở'):it('view','eye','Xem ảnh')+(shareOf(id)&&!inEd(n)&&/chu|sale/.test(role)?it('bia','heart','Đặt làm ảnh bìa'):''))+(THAT?(n.t==='f'?'':it('tai','down2','Tải '+(n.t==='p'?'ảnh gốc':'về')))+it('drive','link','Mở trên Drive'):it('star','star',n.st?'Bỏ sao':'Gắn sao'))+(suaDuoc(id)?it('ren','pen','Đổi tên')+it('move','move','Di chuyển')+it('del','bin','Xoá','bad'):'');
  M.hidden=false;M.style.left=Math.max(8,Math.min(x,innerWidth-M.offsetWidth-8))+'px';M.style.top=Math.max(8,Math.min(y,innerHeight-M.offsetHeight-8))+'px';
  M.onclick=e=>{const a=e.target.closest('[data-ma]')?.dataset.ma;if(!a)return;M.hidden=true;({open:()=>go(id),share:()=>share(id),info:()=>album(id),bia:()=>{const a=shareOf(id).al,o=a.bia;if(THAT){const dat=b=>ghiA(()=>SB.from('lm_album').update({bia:b||null}).eq('id',a.id));return void dat(id).then(ok=>ok&&toast('Đã đặt làm ảnh bìa',()=>dat(o)))}a.bia=id;save();draw();toast('Đã đặt làm ảnh bìa',()=>a.bia=o)},client:()=>client(id),talk:()=>talk(id),view:()=>openF(id),tai:()=>taiVe([id]),drive:()=>window.open(driveUrl(n),'_blank','noopener'),star:()=>{n.st?delete n.st:n.st=1;save();draw()},ren:()=>ren(id),move:()=>mvdlg([id]),del:()=>del([id]),restore:()=>restore([id])})[a]();};}

/* ---------- Tải ảnh lên (giữ nguyên cây thư mục của máy) ---------- */
const shrink=f=>new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{const k=Math.min(1,800/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.72))};i.onerror=()=>{URL.revokeObjectURL(u);no()};i.src=u});
const frame=f=>new Promise(ok=>{const v=document.createElement('video'),u=URL.createObjectURL(vblob(f)),end=x=>{URL.revokeObjectURL(u);ok(x)};setTimeout(()=>end(null),4000);v.muted=true;v.preload='auto';v.playsInline=true;v.onloadeddata=()=>{if(!v.videoWidth)return end(null);v.currentTime=Math.min(1,v.duration/2||0)};v.onseeked=()=>{try{const k=Math.min(1,600/Math.max(v.videoWidth,v.videoHeight)),c=document.createElement('canvas');c.width=v.videoWidth*k;c.height=v.videoHeight*k;c.getContext('2d').drawImage(v,0,0,c.width,c.height);end(c.toDataURL('image/jpeg',.7))}catch(e){end(null)}};v.onerror=()=>end(null);v.src=u});
/* Hàng đợi tải lên: 3 tệp chạy song song, bảng tiến độ ở góc phải dưới.
   Bước 1 chưa gửi đi đâu: tiến độ là số tệp đã đọc xong trong máy. Bước 4 thay one() bằng lệnh gửi lên Drive. */
const sz=b=>b<1e6?Math.max(1,Math.round(b/1e3))+' KB':b<1e9?(b/1e6).toLocaleString('vi-VN',{maximumFractionDigits:b<1e8?1:0})+' MB':(b/1e9).toLocaleString('vi-VN',{maximumFractionDigits:2})+' GB';
let U=null;const nap=t=>new Promise(k=>setTimeout(k,t));
function upload(list,to){if(THAT)return upThat(list,to);if(!suaDuoc(to))return chan();const map={},jobs=[];
  for(const [dir,f] of list){let p=to,k='';for(const d of dir.split('/').filter(Boolean)){k+='/'+d;if(!map[k]){const id=newId('f');N[id]={id,t:'f',name:uniq(p,d),p};map[k]=id}p=map[k]}if(f)jobs.push({f,p})}
  save();draw();if(!jobs.length)return toast('Đã thêm thư mục');
  if(!U||U.end){clearTimeout(U?.tm);U={q:[],on:0,n:0,done:0,b:0,sent:0,g:new Map(),sm:[],img:true};$('#upb').className='';document.body.classList.add('upl');uui(1)}
  for(const j of jobs){U.q.push(j);U.n++;U.b+=j.f.size;if(!/image/.test(j.f.type)||kind(j.f.name)!=='x')U.img=false;const g=U.g.get(j.p)||{n:0,d:0};g.n++;U.g.set(j.p,g)}
  pump();}
function pump(){const u=U;while(u&&!u.end&&u.on<3&&u.q.length){const j=u.q.shift();u.on++;one(j,u).finally(()=>{u.on--;if(u.end)return;u.q.length||u.on?pump():fin(u)})}uui()}
async function one({f,p},u){
  if(THAT)return guiLen(arguments[0],u);
  const kd=kind(f.name),id=newId('p'),m=Date.now();let n;
  try{if(kd!=='x')throw 0;n={id,t:'p',name:f.name,p,src:await shrink(f),m}}catch(e){n={id,t:'o',k:kd,name:f.name,p,m,sz:f.size};if(kd==='v'){const src=await frame(f);if(src)n.src=src;VU[id]=URL.createObjectURL(vblob(f));}}
  if(u.end||!N[p])return;N[id]=n;u.done++;u.sent+=f.size;u.g.get(p).d++;uui();live()}
let drag=null,lv;const live=()=>{if(!lv)lv=setTimeout(()=>{lv=0;if(!drag&&!lb&&!cl&&!sel.size)draw()},400)};
function fin(u){u.end=1;save();live();if(THAT){if(u.done)ghiNK('tao',`Tải lên ${u.done} tệp`,[...u.g].map(([p,g])=>`${N[p]?.name||''}: ${g.d}/${g.n}`));setTimeout(napCay,3000);if(u.hong.length)return uui()}$('#upb').classList.add('ok');uui();u.tm=setTimeout(()=>{$('#upb').classList.add('bye');u.tm=setTimeout(()=>{$('#upb').hidden=true;document.body.classList.remove('upl')},450)},3500)}
function stopUp(){const u=U;if(!u||u.end)return;u.end=2;if(u.x)u.x.forEach(x=>x.abort());save();draw();$('#upb').hidden=true;document.body.classList.remove('upl');toast(`Đã dừng. ${u.done}/${u.n} tệp đã tải lên`)}
function uui(first){const u=U,E=$('#upb'),w=u.img?'ảnh':'tệp';if(u.end===2)return;
  if(first){E.hidden=false;E.innerHTML=`<div class="h"><b role="status"></b><button class="ib mn" aria-label="Thu gọn">${ic('chev')}</button><button class="ib st0" aria-label="Dừng tải lên">${ic('x')}</button></div><div class="tr" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Tiến độ tải lên"><i></i></div><div class="m"><strong></strong><span></span></div><div class="m"><span></span><span></span></div><p class="lo" hidden></p><ul></ul>`;E.querySelector('.mn').onclick=()=>E.classList.toggle('mini');E.querySelector('.st0').onclick=()=>u.end?E.hidden=true:stopUp();return}
  const now=performance.now();u.sm.push([now,u.sent]);while(u.sm.length>2&&now-u.sm[0][0]>3000)u.sm.shift();const [t0,b0]=u.sm[0],sp=now-t0>250?(u.sent-b0)/(now-t0)*1e3:0,pc=u.end&&!(u.hong&&u.hong.length)?100:Math.min(99,Math.floor(u.sent/Math.max(1,u.b)*100)),s=sp?(u.b-u.sent)/sp:0,[a,b]=E.querySelectorAll('.m');
  const hg=u.end&&u.hong&&u.hong.length||0,lo=E.querySelector('.lo');lo.hidden=!hg;if(hg){lo.innerHTML=`${esc(u.hong[0].loi)}. <button class="b n">Thử lại ${so(hg)} ${w}</button>`;lo.lastChild.onclick=thuLai}
  E.querySelector('.h b').textContent=hg?`Còn ${so(hg)} ${w} chưa tải lên được`:u.end?`Đã tải lên xong ${u.done} ${w}`:`Đang tải lên ${u.n} ${w}`;E.querySelector('.tr i').style.width=pc+'%';E.querySelector('.tr').setAttribute('aria-valuenow',pc);
  a.children[0].textContent=`${u.done}/${u.n} ${w}`;a.children[1].textContent=pc+'%';b.children[0].textContent=u.end?sz(u.b):sp?sz(sp)+'/giây':'Đang đo tốc độ';b.children[1].textContent=u.end?'':`${sz(u.sent)} / ${sz(u.b)}${s?', còn '+(s<60?Math.ceil(s)+' giây':Math.ceil(s/60)+' phút'):''}`;
  E.querySelector('ul').innerHTML=[...u.g].map(([p,g])=>`<li class="${g.d===g.n?'d':''}"><span>${esc(N[p]?.name||'')}</span><span>${g.d===g.n?'Xong':g.d+'/'+g.n}</span></li>`).join('')}
addEventListener('beforeunload',e=>{if(U&&!U.end){e.preventDefault();e.returnValue=''}});
const pickF=(i,to)=>{const t=to||(mode==='bin'?'root':cur);i.onchange=()=>{const l=[...i.files].map(f=>[(f.webkitRelativePath||'').split('/').slice(0,-1).join('/'),f]).filter(x=>!x[1].name.startsWith('.'));i.value='';if(l.length)upload(l,t)};i.click()};
async function readDrop(dt){const out=[],es=[...dt.items].map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean);
  const walk=async(e,d)=>{if(e.isFile){const f=await new Promise((a,b)=>e.file(a,b));if(!f.name.startsWith('.'))out.push([d,f])}else{const p=d+'/'+e.name,r=e.createReader();out.push([p,null]);for(;;){const b=await new Promise((a,c)=>r.readEntries(a,c));if(!b.length)break;for(const x of b)await walk(x,p)}}};
  if(!es.length)return[...dt.files].map(f=>['',f]);for(const e of es)await walk(e,'');return out;}

/* ---------- Trang khách ---------- */
let ok1=false;function client(id){if(THAT)return void window.open(linkThu(N[id]),'_blank');gc=false;$('#toast').hidden=true;cl=id;cdir=id;ctab='bia';ok1=false;$('#studio').hidden=true;$('#client').hidden=false;document.body.classList.add('incl');cdraw();$('#client').scrollTop=0;}
function leave(){cl=null;$('#studio').hidden=false;$('#client').hidden=true;document.body.classList.remove('incl');draw();}
/* Khách chỉ thấy ảnh và video; “Ảnh đã chỉnh” hiện khi sẵn sàng bàn giao */
const cx=n=>(!n.ed||/sg|giao/.test(N[cl].al.tt))&&!(N[cl].sh.an||[]).includes(n.id),cdeep=id=>kids(id).flatMap(n=>n.t==='f'?(cx(n)?cdeep(n.id):[]):n.t==='p'||n.k==='v'?[n]:[]);
const vfig=n=>`<figure><img src="${pic(n)}" alt="${esc(n.name)}" data-z="${n.id}"><span class="pl" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:56px;height:56px;border-radius:50%;background:#1c2230c0;color:#fff;display:grid;place-items:center;pointer-events:none">${ic('play')}</span><figcaption>${esc(n.name)}</figcaption></figure>`;
const fig=n=>n.k==='v'?vfig(n):inEd(n)?`<figure><img src="${pic(n)}" alt="${esc(n.name)}" loading="lazy" data-z="${n.id}"><figcaption>${esc(n.name.replace(/\.\w+$/,''))}</figcaption></figure>`:`<figure class="${n.pick?'p':''}" data-ph="${n.id}"><img src="${pic(n)}" alt="${esc(n.name)}" loading="lazy" data-z="${n.id}">${n.note?'<figcaption>Có ghi chú</figcaption>':''}<button class="ht" data-h="${n.id}" aria-pressed="${!!n.pick}" aria-label="${n.pick?'Bỏ chọn':'Chọn'} ${esc(n.name)}">${ic('heart')}</button></figure>`;
const crow=n=>{const l=cdeep(n.id),f=l.find(x=>x.t==='p');return `<div class="dr"><button data-cd="${n.id}">${f?`<img src="${pic(f)}" alt="">`:''}<span><b>${esc(n.ed?'Ảnh đã chỉnh':n.name)}</b><small>${l.length} ảnh</small></span></button>${N[cl].sh.dl?`<button class="b n" data-dl="${l.length}" aria-label="Tải ${esc(n.name)}">${ic('down2')}</button>`:''}</div>`};
function cdraw(){const r=N[cl],s=r.sh,A=r.al,all=picks(cl),lock=!mo(r);if(ctab==='bia'||!ok1&&s.pass)return bia(r);
  const rev=ctab==='pick',sub=!rev&&cdir!==cl,ed=edF(r),el=ed&&/sg|giao/.test(A.tt)?cdeep(ed.id):[],kh=esc(A.kh||r.name),max=s.max;
  const cf=l=>l.length?`<div class="cf">${l.map(n=>{const d=cdeep(n.id),ps=d.filter(x=>x.t==='p'),c=d.filter(x=>x.pick).length,v=d.length-ps.length,cv=[0,1,2].map(i=>ps[Math.floor(i*ps.length/3)]).filter((x,i,a)=>x&&a.indexOf(x)===i),im=cv.length?cv:d.slice(0,3);return `<button data-cd="${n.id}"><div class="cv">${im.map(x=>`<img src="${pic(x)}" alt="">`).join('')}</div><div class="tx"><span><b>${esc(n.name)}</b><small>${[ps.length&&ps.length+' ảnh',v&&v+' video'].filter(Boolean).join(', ')||'Trống'}</small></span>${c?`<span class="lvn">${ic('heart')}Đã chọn ${c}</span>`:''}</div></button>`}).join('')}</div>`:'';
  const f=kids(cdir,'f').filter(n=>cx(n)&&!(n.ed&&!sub)),p=kids(cdir).filter(n=>n.t==='p'||n.k==='v');let h='',t=kh,m=max?`Bạn chọn ${max} ảnh, tính chung mọi thư mục`:'Bạn chọn bao nhiêu ảnh cũng được',bk='data-ct="bia"';
  if(rev){t='Ảnh đã chọn';m=all.length+(max?` trong ${max}`:'')+' ảnh';bk='data-ct="dir"';const no=all.filter(n=>n.note);
    h=all.length?grp(cl).map(([g,l])=>`<section class="rv"><div class="gh2"><h2>${esc(g.id===cl?kh:g.name)}</h2><span>${l.length} ảnh</span></div><div>${l.map(n=>`<img src="${pic(n)}" alt="${esc(n.name)}" data-z="${n.id}">`).join('')}</div></section>`).join('')+(no.length?`<section class="rv"><h2>Ghi chú từng ảnh</h2>${no.map(n=>`<div class="nr"><img src="${pic(n)}" alt=""><span><small>${esc(short(n))}</small>${esc(n.note)}</span>${lock?'':`<button class="lnk" data-z="${n.id}">Sửa</button>`}</div>`).join('')}</section>`:'<p class="hn">Muốn dặn riêng ảnh nào, bạn bấm vào ảnh đó để ghi chú.</p>')+`<section class="rv"><label for="cloi"><h2>Ghi chú chỉnh sửa</h2></label><textarea id="cloi" rows="3" placeholder="Ví dụ: giữ da tự nhiên" disabled>${esc(A.loi||'')}</textarea></section>`:'<div class="emp"><b>Chưa chọn ảnh nào</b>Mở một thư mục rồi bấm trái tim trên ảnh bạn thích.</div>';}
  else if(sub){const g=N[cdir],c=cdeep(cdir),k=c.filter(x=>x.pick).length;t=esc(g.ed?'Ảnh đã chỉnh':g.name);m=inEd(g)?c.length+' ảnh đã chỉnh':`Đã chọn ${k} trong ${c.filter(x=>x.t==='p').length} ảnh`;bk=N[g.p].ed&&kids(N[g.p].id,'f').length?'data-ct="dir"':`data-cd="${g.p}"`;h=cf(f)+(p.length?`<div class="cp">${p.map(fig).join('')}</div>`:'')||'<div class="emp"><b>Thư mục chưa có ảnh</b></div>';}
  else if(el.length){const su=kids(ed.id,'f').filter(x=>cdeep(x.id).length),b=el.find(x=>x.t==='p');m='';h=`<div class="fin">${b?`<img src="${pic(b)}" alt="Ảnh đã chỉnh">`:''}<div><h2>Hoàn thiện chỉnh sửa</h2><p>Số lượng: ${el.length} ảnh</p>${s.dl?`<button class="b" data-dl="${el.length}">${ic('down2')}Tải cả ${el.length} ảnh</button>`:''}${(su.length?su:[ed]).map(crow).join('')}<p class="hn">Cần sửa thêm? Vui lòng liên hệ studio.</p></div></div><h2 class="gh">Toàn bộ album</h2>${cf(f)}`;}
  else h=cf(f)+(p.length?`<div class="cp" style="margin-top:${f.length?16:0}px">${p.map(fig).join('')}</div>`:'')||'<div class="emp"><b>Album chưa có ảnh</b></div>';
  const dn=lock&&!el.length&&!sub?`<div class="dn">${{xong:'Bạn đã gửi ảnh chọn. Studio sẽ bắt đầu hậu kì tính từ thời điểm này.',hk:'Studio đang chỉnh sửa ảnh của bạn.',sg:'Ảnh chỉnh sửa sắp gửi tới bạn.',giao:'Album đã bàn giao. Cảm ơn bạn đã chọn Lam Miên.'}[A.tt]}</div>`:'';
  $('#client').innerHTML=`<header><button class="ib" ${bk} aria-label="Quay lại">${ic('back')}</button><div><h1>${t}</h1>${m?`<p>${m}</p>`:''}</div><button class="lnk" data-ce>Về trang studio</button></header><div class="wrap">${dn}${h}</div>`+(lock?(rev||!all.length||el.length?'':`<div id="cbar"><div class="pr"><b>Đã gửi ${all.length} ảnh</b></div><button class="b n" data-ct="pick">Xem ảnh đã chọn</button></div>`):`<div id="cbar" class="${rev?'big':''}">${rev?`<button class="b" data-cs ${all.length?'':'disabled'}>Gửi ${all.length} ảnh đã chọn.</button><small>Gửi xong thì danh sách được khoá. Muốn đổi, bạn nhắn studio mở lại nhé.</small>`:`<div class="pr"><b>Đã chọn ${all.length}${max?` trong ${max}`:''} ảnh</b>${max?`<div class="tr"><i style="width:${Math.min(100,all.length/max*100)}%"></i></div>`:''}</div><button class="b" data-ct="pick" ${all.length?'':'disabled'}>Xem lại</button>`}</div>`);}
function bia(r){const s=r.sh,A=r.al,c=cover(r),het=s.het&&gap(s.het)<0,off=!s.on||het;
  $('#client').innerHTML=`<section class="ov">${c?`<img src="${pic(c)}" alt="Ảnh bìa album" style="object-position:${A.vx??50}% 40%">`:''}<i></i><div><p class="br">Lam Miên Studio</p><h1>${esc(A.kh||r.name)}</h1><p>${[A.ngay&&'Ngày chụp '+vn(A.ngay),'Tổng '+cdeep(r.id).filter(x=>x.t==='p'&&!inEd(x)).length+' ảnh'].filter(Boolean).join('. ')}.${mo(r)&&s.max?`<br>Số lượng ảnh chọn: ${s.max} ảnh.`:''}</p>${off?`<p class="nb">${het?'Link đã hết hạn.':'Album đang tạm đóng.'} Vui lòng liên hệ studio.</p>`:`<form>${s.pass?'<input id="pw" aria-label="Mã mở album" inputmode="numeric" autocomplete="off">':''}<button class="b">Xem ảnh</button></form>${A.han&&A.tt!=='giao'?`<p class="nb">Studio dự kiến trả ảnh chỉnh sửa ngày ${vn(A.han)}</p>`:''}`}<button class="bk" data-ce>Về trang studio</button></div></section>`;
  const f=$('#client form');if(f)f.onsubmit=e=>{e.preventDefault();if(s.pass&&$('#pw').value.trim()!==s.pass)return toast('Mã chưa đúng, bạn thử lại nhé');ok1=true;ctab='dir';cdraw();$('#client').scrollTop=0}}
function heart(id){return toast('Đang xem thử như khách, không thả tim được'),false;}

/* ---------- Xem ảnh lớn ---------- */
function show(id){const l=cl&&ctab==='pick'?grp(cl).flatMap(x=>x[1]):cl?kids(cdir).filter(n=>(n.t==='p'||n.k==='v')&&(ctab!=='pick'||n.pick)):THAT&&mode==='all'&&!$('#q').value.trim()?flist(cur).filter(n=>n.t==='p'||n.k==='v'):seq().map(i=>N[i]).filter(n=>n.t==='p'||n.k==='v');lb={l:l.map(n=>n.id),i:Math.max(0,l.findIndex(n=>n.id===id))};ldraw();}
function openF(id){const n=N[id];if(n.t==='p'||n.k==='v')return show(id);if(n.url)return void window.open(n.url,'_blank','noopener');toast(`${KD[n.k][0]} mẫu, chưa có trên Drive`)}
function ldraw(){const L=$('#lb');if(!lb){L.hidden=true;return}const n=N[lb.l[lb.i]],lock=!cl||!mo(N[cl]),vid=n.k==='v',np=vid||inEd(n);L.hidden=false;
  L.innerHTML=`<div class="h"><span>${esc(N[n.p]?.name||'')} / ${esc(n.name)} (${lb.i+1}/${lb.l.length})</span><button class="ib" data-l="x" aria-label="Đóng">${ic('x')}</button></div><div class="m"><button class="ib" data-l="p" aria-label="Ảnh trước">${ic('back')}</button>${vid&&n.url?`<div style="display:grid;gap:14px;justify-items:center;align-content:center;height:100%;max-width:calc(100% - 104px)"><img src="${pic(n)}" alt="" style="max-width:100%;max-height:calc(100vh - 210px)"><a class="b" href="${esc(n.url)}" target="_blank" rel="noopener" style="text-decoration:none">${ic('play')}${n.fo?'Mở thư mục video trên Drive':'Xem video trên Drive'}</a></div>`:vid?'<video id="lv" controls playsinline style="max-width:calc(100% - 104px);max-height:100%;border-radius:6px"></video>':`<img src="${pic(n)}" alt="${esc(n.name)}" data-lon="${n.id}" style="height:100%">`}<button class="ib" data-l="n" aria-label="Ảnh sau">${ic('chev')}</button></div><div class="f">${cl&&np?'':cl?`<input id="lnote" aria-label="Ghi chú cho ảnh" placeholder="Ghi chú cho studio, ví dụ: làm sáng da" disabled><button class="b ${n.pick?'on':''}" data-l="h" ${lock?'disabled':''}>${ic('heart')}${n.pick?'Đã chọn':'Chọn'}</button>`:`<span>${n.pick?'Khách đã chọn ảnh này. ':''}${esc(n.note||'')}</span>${THAT?`<button class="b" data-l="tai" style="margin-left:auto">${ic('down2')}Tải ${vid?'video':'ảnh gốc'}${n.sz?' ('+sz(n.sz)+')':''}</button>`:n.url&&!vid?`<a class="b" href="${esc(n.url)}" target="_blank" rel="noopener" style="text-decoration:none;margin-left:auto">${n.fo?'Mở thư mục trên Drive':'Mở ảnh gốc trên Drive'}</a>`:''}`}</div>`;
  if(vid&&!n.url)vsrc(n).then(u=>{const v=$('#lv');if(!v)return;const bad=(h,t)=>{if($('#lv')===v)v.outerHTML=`<div id="vbad" style="max-width:420px;padding:24px;text-align:center;color:#fff;line-height:1.5"><b style="display:block;font-size:17px;margin-bottom:6px">${h}</b>${t}</div>`};
    if(!u)return bad('Không còn video này','Hãy tải lại tệp.');
    const no=()=>bad('Trình duyệt này không phát được video','iPhone thường quay chuẩn HEVC. Hãy thử mở bằng Safari, hoặc bản Chrome mới nhất.');
    v.onerror=no;v.onloadedmetadata=()=>{if(!v.videoWidth)no()};v.src=u});
  if(THAT&&!vid)napLon(lb.i);
  const t=$('#lnote');if(t){t.value=n.note||'';t.oninput=()=>{t.value.trim()?n.note=t.value:delete n.note;save()};}}
const step=d=>{lb.i=(lb.i+d+lb.l.length)%lb.l.length;ldraw()};
function buoc1(){
  D=$('#dlg');
  $('#lb').onclick=e=>{const a=e.target.closest('[data-l]')?.dataset.l;if(a==='x'){lb=null;ldraw();if(cl){const c=$('#client'),y=c.scrollTop;cdraw();c.scrollTop=y}}else if(a==='p')step(-1);else if(a==='n')step(1);else if(a==='tai')taiVe([lb.l[lb.i]]);else if(a==='h'){heart(lb.l[lb.i]);ldraw()}};
  let tx;$('#lb').ontouchstart=e=>tx=e.touches[0].clientX;$('#lb').ontouchend=e=>{const d=e.changedTouches[0].clientX-tx;if(lb&&Math.abs(d)>50)step(d<0?1:-1)};
  
  /* ---------- Sự kiện ---------- */
  $('#client').onclick=e=>{const g=k=>e.target.closest(`[data-${k}]`)?.dataset[k];let v;
    if((v=g('h')))return heart(v);if((v=g('z')))return show(v);if((v=g('cd'))){cdir=v;cdraw();return void($('#client').scrollTop=0)}if((v=g('ct'))){ctab=v;cdir=cl;cdraw();return void($('#client').scrollTop=0)}
    if((v=g('dl')))return toast('Tải ảnh gốc chạy được sau khi nối Drive');if(e.target.closest('[data-ce]'))return leave();
    if(e.target.closest('[data-cs]'))return toast('Đang xem thử như khách, không gửi được');};
  $('#client').oninput=e=>{if(e.target.id==='cloi'){N[cl].al.loi=e.target.value;save()}};
  function act(a){const ids=[...sel],s=shareOf(cur);({nf,tai:()=>taiVe(ids),up:()=>pickF($('#fi')),share:()=>share(s?s.id:cur),info:()=>album(s.id),clr:()=>{sel.clear();draw()},move:()=>mvdlg(ids),ren:()=>ren(ids[0]),del:()=>del(ids),restore:()=>restore(ids),asclient:()=>client(s.id),talk:()=>talk(s.id),
    copy:()=>{const t=picks(cur).map(n=>n.name.replace(/\.\w+$/,'')).join('\n');(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('Đã chép. Dán vào Capture One: Select By, Filename List')).catch(()=>{ask('<h3>Tên file khách chọn</h3><textarea id="d-t" rows="9" readonly aria-label="Danh sách tên file"></textarea>');$('#d-t').value=t;$('#d-t').select()})}})[a]();}
  const chg=doiTTAlbum;
  const popup=(r,html,fn)=>{const M=$('#menu-');M.innerHTML=html;M.hidden=false;M.style.left=Math.max(8,Math.min(r.left,innerWidth-M.offsetWidth-8))+'px';M.style.top=Math.max(8,Math.min(r.bottom+6,innerHeight-M.offsetHeight-8))+'px';M.onclick=e=>{const b=e.target.closest('button');if(b){M.hidden=true;fn(b.dataset)}}};
  $('#bell').onclick=e=>{e.stopPropagation();const l=KS.nt.filter(x=>cuaVai(x)&&N[x.al]&&!dead(N[x.al])&&thay(N[x.al])).slice(0,20);popup(e.currentTarget.getBoundingClientRect(),l.length?l.map(x=>`<button class="${x.rd?'':'un'}" data-nt="${x.id}"><span>${esc(N[x.al].al?.kh||N[x.al].name)}<small>${esc(x.tx)}</small></span></button>`).join(''):`<p>Chưa có thông báo cho ${ROLE[role]}.</p>`,d=>{const x=KS.nt.find(y=>String(y.id)===d.nt);x.rd=1;if(THAT){const b=BAO.find(y=>y.id===x.id);if(b)b.doc=true;SB.rpc('lm_album_da_doc',{p_id:x.id}).then(()=>{})}save();go(x.al,ti(N[x.al].al.tt)>1?'pick':'all')})};
  $('#bar').onchange=e=>{const k=e.target.dataset.s;if(k==='flt')flt=e.target.value;if(k==='srt')srt=e.target.value;if(k)draw()};
  $('#studio').onclick=e=>{const g=k=>e.target.closest(`[data-${k}]`)?.dataset[k];let v;
    if((v=g('tt'))){e.stopPropagation();const n=N[v];return popup(e.target.closest('[data-tt]').getBoundingClientRect(),TT.filter(t=>canTT(t[0])||t[0]===n.al.tt).map(t=>`<button data-k="${t[0]}" ${t[0]===n.al.tt?'class="un"':''}>${dot(t[0])}${t[1]}</button>`).join(''),d=>d.k!==n.al.tt&&chg(n,d.k))}
    if((v=g('shr')))return share(v);if((v=g('nx')||g('tk')))return v!==shareOf(cur).al.tt&&chg(shareOf(cur),v);if((v=g('upto')))return pickF($('#fi'),v);if(e.target.closest('[data-na]'))return newAlb();
    if(e.target.closest('[data-bohk]')){const n=shareOf(cur);if(THAT){boHK(n).then(ok=>ok&&ghiA(async()=>{const x=await SB.from('lm_album').update({trang_thai:'xong'}).eq('id',n.al.id);return x.error?x:SB.from('lm_album_nhat_ky').insert({album_id:n.al.id,ai:ai(),noi_dung:'bỏ album hậu kỳ'})}).then(k=>k&&toast('Đã bỏ album hậu kỳ')));return}dropHK(n);n.al.tt='xong';log(n,ai(),'bỏ album hậu kỳ');save();draw();return toast('Đã bỏ album hậu kỳ')}
    if(e.target.closest('[data-them]')){hien+=TRANG;return draw()}if(e.target.closest('[data-lai]'))return napLai();
    if((v=g('af'))!=null){af=v;return draw()}
    if(e.target.closest('[data-star]')){mode='star';sel.clear();$('#q').value='';$('#side').classList.remove('o');return draw()}
    const ex=e.target.closest('[data-ext]');if(ex){if(ex.getAttribute('href')!=='#'&&!(e.shiftKey||e.metaKey||e.ctrlKey||sel.size||mode==='bin'))return;e.preventDefault()}
    if((v=g('tg'))){open.has(v)?open.delete(v):open.add(v);return draw()}if((v=g('go')))return go(v,mode==='pick'&&e.target.closest('#crumb')&&shareOf(v)?'pick':'all');if(e.target.closest('[data-alb]')){mode='alb';sel.clear();$('#q').value='';$('#side').classList.remove('o');ghiUrl(true);return draw()}if(e.target.closest('[data-bin]')){mode='bin';if(THAT){racSan=false;napRac()}sel.clear();$('#q').value='';$('#side').classList.remove('o');return draw()}
    if((v=g('a')))return act(v);if((v=g('v'))){view=v;try{localStorage.setItem(KEY,v)}catch(e){}return draw()}if((v=g('mode'))){gc=v==='note';mode=gc?'pick':v;sel.clear();return draw()}
    if((v=g('m'))){e.stopPropagation();const r=e.target.closest('[data-m]').getBoundingClientRect();return menu(v,r.right-220,r.bottom+4)}
    if((v=g('ck'))){sel.has(v)?sel.delete(v):sel.add(v);last=v;return draw()}
    if((v=g('id'))){
      if(e.shiftKey&&last){const o=seq(),[x,y]=[o.indexOf(last),o.indexOf(v)].sort((a,b)=>a-b);o.slice(Math.max(0,x),y+1).forEach(i=>sel.add(i));return draw()}
      if(e.metaKey||e.ctrlKey||sel.size||mode==='bin'){sel.has(v)?sel.delete(v):sel.add(v);last=v;return draw()}
      return N[v].t==='f'?go(v,mode==='pick'?'pick':'all'):openF(v)}};
  $('#body').oncontextmenu=e=>{const c=e.target.closest('[data-id]');if(c){e.preventDefault();menu(c.dataset.id,e.clientX,e.clientY)}};
  $('#newb').onclick=e=>{e.stopPropagation();const r=e.currentTarget.getBoundingClientRect(),M=$('#menu-');M.innerHTML=`<button data-n="nf">${ic('folder')}Thư mục mới</button><button data-n="fi">${ic('up')}Tải tệp lên</button><button data-n="di">${ic('up')}Tải cả thư mục lên</button>`;M.hidden=false;M.style.left=r.left+'px';M.style.top=r.bottom+6+'px';M.onclick=x=>{const a=x.target.closest('[data-n]')?.dataset.n;if(!a)return;M.hidden=true;$('#side').classList.remove('o');a==='nf'?nf():pickF($('#'+a))}};
  /* Google chưa thu nhỏ xong thì để ô xám, không để biểu tượng ảnh vỡ */
  if(THAT)$('#body').addEventListener('error',e=>{const i=e.target;if(i.tagName==='IMG'&&!i.src.startsWith('data:'))i.src=NIL},true);
  document.addEventListener('click',e=>{if(!dangODay())return;if(!e.target.closest('#ka-menu')&&!e.target.closest('[data-m],[data-tt],#bell,#newb'))$('#menu-').hidden=true;if($('#side').classList.contains('o')&&!e.target.closest('#side,#burger,dialog,#menu-'))$('#side').classList.remove('o')});
  $('#burger').onclick=()=>$('#side').classList.toggle('o');
  $('#q').oninput=()=>{if(/bin|alb|star/.test(mode))mode='all';sel.clear();draw();if(THAT)timMay()};
  document.addEventListener('keydown',e=>{if(!dangODay())return;if(D.open||/INPUT|TEXTAREA/.test(e.target.tagName)&&e.key!=='Escape')return;
    if(lb){if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1);if(e.key==='Escape')$('#lb [data-l=x]').click();return}
    if(cl)return;if(e.key==='Escape'){$('#menu-').hidden=true;if(sel.size){sel.clear();draw()}}
    if((e.key==='Delete'||e.key==='Backspace')&&sel.size&&mode!=='bin')del([...sel]);
    if((e.metaKey||e.ctrlKey)&&e.key==='a'){e.preventDefault();seq().forEach(i=>sel.add(i));draw()}
    if(e.key==='Enter'&&e.target.dataset?.id)e.target.click()});
  /* Kéo thả: giữa các thư mục, và từ máy vào */
  const M=$('#studio'),off=()=>{document.querySelectorAll('.drop').forEach(x=>x.classList.remove('drop'));$('#main').classList.remove('over')};
  M.ondragstart=e=>{const c=e.target.closest?.('[data-id]');if(!c||mode==='bin'||THAT&&!suaDuoc(c.dataset.id))return e.preventDefault();drag=sel.has(c.dataset.id)?[...sel]:[c.dataset.id];e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',drag.length+' mục')};
  M.ondragover=e=>{e.preventDefault();off();if(THAT&&!SUA)return;const t=e.target.closest('[data-to]');if(t&&(drag||t.dataset.to!=='bin')&&!(drag||[]).includes(t.dataset.to))t.classList.add('drop');else if(!drag&&mode!=='bin')$('#main').classList.add('over')};
  M.ondragleave=e=>{if(!M.contains(e.relatedTarget))off()};M.ondragend=()=>{drag=null;off()};
  M.ondrop=async e=>{e.preventDefault();if(THAT&&!SUA)return chan();const t=e.target.closest('[data-to]')?.dataset.to;off();if(drag){const d=drag;drag=null;if(t==='bin')del(d);else if(t)move(d,t);return}const to=t&&t!=='bin'?t:mode==='bin'?'root':cur;const l=await readDrop(e.dataTransfer);if(l.length)upload(l,to)};
  
  
}
/* v2 gọi hàm này mỗi lần vẽ mục Kho ảnh */
function ve(){
  const g=GOC(); if(!g) return;
  if(!daDung){ g.innerHTML=KHUNG; daDung=true; ghimDau(); buoc1(); if(THAT)batDau(); }
  bkNho=null; role=vaiKho(); tatCa=role==='chu'||duoc('anh.xem.tatca');
  if(typeof napToanBoBuoi==='function') napToanBoBuoi();
  if(!N[cur]||dead(N[cur])||!tatCa&&!thay(N[cur])) cur='root';
  if(THAT&&sanSang&&$('#body').childElementCount&&(lb||sel.size)) return;   /* v2 vẽ lại định kỳ: đừng làm mất ảnh đang xem, mục đang chọn */
  cl?cdraw():draw();
}
/* Thư mục đang mở, để ghi lên thanh địa chỉ. Đang ở danh sách album thì để trống. */
const thuMuc=()=>choMo||(mode==='alb'||cur==='root'?'':cur);
function moThuMuc(id){ if(THAT)return moThat(id); const co=N[id]&&!dead(N[id]); cur=co?id:KS.start; mode=co?'all':'alb'; flt='';gc=false; sel.clear(); if(daDung)$('#q').value=''; path(cur).forEach(n=>open.add(n.id)); }
/* Bấm Back: đóng ảnh lớn, hộp thoại và bản xem như khách */
function dong(){
  if(!daDung) return;
  lb=null; $('#lb').hidden=true; $('#ka-menu').hidden=true; if(D.open) D.close();
  if(cl){ cl=null; $('#studio').hidden=false; $('#client').hidden=true; document.body.classList.remove('incl'); }
}
/* ---------- Trạng thái album, cho các màn khác của v2 dùng ----------
   Lịch chụp, hồ sơ khách và màn phân công cần biết album của một buổi đang ở bước nào,
   mà không phải mở cả Kho ảnh. Nên giữ riêng một bảng gọn: buổi chụp → trạng thái album. */
const TTBK=new Map(),ngheTT=[];let dauTT='';
/* Chỉ báo khi bảng thật sự đổi, kẻo v2 vẽ lại → màn này vẽ lại → lại báo, thành vòng quẩn */
function baoTT(){
  const dau=[...TTBK].map(([k,v])=>k+':'+v.tt).sort().join('|');
  if(dau===dauTT) return; dauTT=dau;
  ngheTT.forEach(f=>{try{f()}catch(e){console.error('Trạng thái album',e)}});
}
function dungTT(){                       /* dựng lại bảng từ dữ liệu đang có sẵn trong màn này */
  TTBK.clear();
  if(THAT){ for(const a of AL.values()) if(a.booking_id) TTBK.set(a.booking_id,{id:a.id,tt:a.trang_thai,ma:a.ma,thu_muc:a.thu_muc,han:a.han_tra||'',bat:+a.bat_link}); }
  else for(const n of Object.values(N)) if(n.sh&&n.al&&n.al.bk&&!dead(n)) TTBK.set(n.al.bk,{id:n.al.id,tt:n.al.tt,ma:n.sh.key,thu_muc:n.id,han:n.al.han||'',bat:+n.sh.on});
  baoTT(); return TTBK;
}
let dangTT=null,daTT=false;
/* Hỏi máy chủ đúng một bảng gọn, không kéo theo ảnh khách chọn hay nhật ký.
   RLS đã lọc sẵn: ai xem được album nào thì chỉ thấy album ấy. */
async function napTT(lai){
  if(!THAT) return dungTT();
  if(daTT&&!lai) return TTBK;
  if(dangTT) return dangTT;
  return dangTT=(async()=>{
    try{
      const c=window.claude, sb=SB||(c&&c.kho?await c.kho():null);
      if(!sb) return TTBK;
      const {data,error}=await sb.from('lm_album').select('id,booking_id,trang_thai,ma,thu_muc,han_tra,bat_link');
      if(error) throw error;
      TTBK.clear();
      for(const a of data||[]) if(a.booking_id) TTBK.set(a.booking_id,{id:a.id,tt:a.trang_thai,ma:a.ma,thu_muc:a.thu_muc,han:a.han_tra||'',bat:+a.bat_link});
      daTT=true; baoTT();
    }catch(e){ console.error('Trạng thái album',e) }
    finally{ dangTT=null }
    return TTBK;
  })();
}
/* Đổi trạng thái khi màn Kho ảnh chưa được mở lần nào, nên chưa có cây thư mục:
   gọi thẳng máy chủ. Máy chủ vẫn kiểm quyền và vẫn ghi nhật ký như thường. */
async function doiTTxa(a,k){
  try{
    const c=window.claude, sb=SB||(c&&c.kho?await c.kho():null);
    if(!sb) return 'Chưa nối được máy chủ';
    const {error}=await sb.rpc('lm_album_doi_tt',{p_album:a.id,p_moi:k,p_ai:ai(),p_lui:false});
    if(error) throw error;
    await napTT(true);
    return '';
  }catch(e){ console.error('Đổi trạng thái album',e); return loiAlbum(e); }
}
window.lmAnhTT={
  buoc:TT,
  /* Tạo album cho một buổi chụp, gọi từ màn lịch chụp. Mở Kho ảnh rồi hỏi thư mục như thường,
     chỉ khác là buổi chụp đã được chọn sẵn nên không phải dò lại trong danh sách. */
  taoCho:async bk=>{
    bkMoi=bk||'';
    if(THAT&&!sanSang){ toast('Đang mở kho ảnh…'); for(let i=0;i<80&&!sanSang;i++) await new Promise(r=>setTimeout(r,250)); }
    if(THAT&&!sanSang){ bkMoi=''; return toast('Chưa mở được kho ảnh, anh thử lại giúp em'); }
    newAlb();
  },
  /* Vai này có được chuyển album sang bước ấy không */
  doiDuoc:k=>{ role=vaiKho(); return canTT(k) },
  /* Đổi trạng thái album của một buổi chụp. Trả về '' là xong, còn lại là câu báo lỗi. */
  doi:async(bk,k)=>{
    const a=TTBK.get(bk); if(!a) return 'Buổi này chưa có album';
    if(a.tt===k) return '';
    role=vaiKho(); if(!canTT(k)) return 'Bạn chưa có quyền chuyển sang bước này';
    const n=N[a.thu_muc];
    if(n&&n.al){ doiTTAlbum(n,k); return ''; }          /* đã mở Kho ảnh: đi đường đầy đủ, có hoàn tác */
    if(k==='hk') return 'Bước này còn phải dựng thư mục hậu kỳ trên Drive, anh làm trong Quản lí album nhé';
    return doiTTxa(a,k);
  },
  diaChi:ma=>ma?('https://'+url({sh:{key:ma}})):'',   /* link khách mở album */                               /* 6 bước của album, theo đúng thứ tự công việc */
  moTa:k=>tt3(k)||null,                  /* [mã, tên, màu chữ, màu nền] */
  cua:bk=>TTBK.get(bk)||null,            /* album của một buổi chụp, null là chưa có */
  nap:napTT,
  khiDoi:f=>{ if(typeof f==='function') ngheTT.push(f) }
};
window.lmKhoAnh={ve,thuMuc,moThuMuc,dong};
})();
