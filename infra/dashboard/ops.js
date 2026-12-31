'use strict';
const el = id => document.getElementById(id);
const missing = 'Chưa có dữ liệu';
const fmt = (v,year=false) => v ? new Date(v*1000).toLocaleString('vi-VN',{
  timeZone:'Asia/Ho_Chi_Minh', day:'2-digit', month:'2-digit', year:year?'numeric':undefined,
  hour:'2-digit',minute:'2-digit',second:year?'2-digit':undefined
}) : '—';
const size = n => n>=2**30 ? (n/2**30).toFixed(2)+' GiB' : (n/2**20).toFixed(1)+' MiB';
const pair = (label,value,warn=false) => `<div class="pair"><span class="label">${label}</span><b class="${warn?'warn':''}">${value}</b></div>`;
const jobs = {backup:'Sao lưu',report:'Báo cáo',watch:'Giám sát'};
const results = {success:'Thành công',running:'Đang chạy',unknown:'Chưa chạy',stopped:'Lịch tắt'};
function gauge(label,percent,value){
  const level=Math.max(0,Math.min(100,percent));
  return pair(label,value,level>80)+`<meter aria-label="${label}" min="0" max="100" value="${level}"></meter>`;
}
function render(data){
  const {resources:r,services:s,database:db,backup:b,certificate:cert}=data;
  const stale=Math.abs(Date.now()/1000-data.at)>90;
  const list=[['Nginx',s.nginx],['Spring Boot',s.orderops],['PostgreSQL',s.postgresql],['HTTPS · Actuator',data.health?'active':'failed']];
  el('time').textContent=fmt(data.at,true)+' ICT';
  const issues=[];
  if(stale)issues.push('Mẫu quá 90 giây hoặc lệch giờ. Kiểm tra timer và đồng hồ máy.');
  if(list.some(([,state])=>state!=='active')||!db)issues.push('Kiểm tra dịch vụ hoặc kết nối.');
  if(!b||data.at-b.verified>=86400)issues.push('Thiếu bản sao hợp lệ trong 24 giờ.');
  if(!cert||cert-data.at<14*86400)issues.push('Kiểm tra chứng chỉ TLS.');
  if(!r||!data.jobs||!data.alerts)issues.push('Thiếu dữ liệu giám sát.');
  if(r&&(r.free/r.disk<.2||r.freeInodes/r.inodes<.2))issues.push('Ổ đĩa hoặc inode vượt 80%.');
  if(data.jobs?.some(j=>!['success','unknown','running'].includes(j.result)))issues.push('Có tác vụ cần kiểm tra.');
  el('note').textContent=issues.join(' ');
  el('services').innerHTML=list.map(([name,state])=>{
    const ok=state==='active'&&!stale;
    return `<div><span class="label">${name}</span><span class="state ${ok?'good':'warn'}">${stale?'Mẫu cũ':ok?'Hoạt động':state||'Không rõ'}</span></div>`;
  }).join('');
  el('resources').innerHTML=r?
    gauge('CPU · 1 giây',r.cpu,r.cpu+'%')+
    pair('Load 1 phút',r.load.toFixed(2)+' / '+r.cores+' vCPU')+
    gauge('RAM đã dùng',100*(1-r.available/r.memory),size((r.memory-r.available)*1024)+' / '+size(r.memory*1024))+
    pair('RAM khả dụng',size(r.available*1024))+pair('Swap đã dùng',size((r.swap-r.freeSwap)*1024))+
    gauge('Ổ dữ liệu',100*(1-r.free/r.disk),size(r.disk-r.free)+' / '+size(r.disk))+
    pair('Inode đã dùng',((1-r.freeInodes/r.inodes)*100).toFixed(1)+'%',r.freeInodes/r.inodes<.2):missing;
  el('database').innerHTML=db?
    `<div class="big">${size(db.size)}</div><span class="label">Dung lượng database orderops</span>`+
    pair('Truy vấn kiểm tra','Thành công')+pair('Kết nối',db.connections)+pair('Đang thực thi',db.active)+
    '<p>Không tính phiên kiểm tra của dashboard.</p>':'Không truy vấn được PostgreSQL';
  el('backup').innerHTML=(b?`<div class="big">${b.ms} ms</div><span class="label">Tạo DB và khôi phục bản gần nhất</span>`+
    pair('Xác minh lúc',fmt(b.verified,true),data.at-b.verified>=86400)+pair('Bản sao UTC',b.id):missing)+
    pair('TLS hết hạn',fmt(cert,true))+pair('Số ngày còn lại',cert?Math.floor((cert-data.at)/86400):'—',!cert||cert-data.at<1209600);
  el('jobs').innerHTML=data.jobs?`<table><thead><tr><th>Tác vụ</th><th>Kết thúc</th><th>Lần tới</th><th>Kết quả</th></tr></thead><tbody>`+
    data.jobs.map(j=>`<tr><td>${jobs[j.name]}</td><td data-title="Kết thúc">${fmt(j.last)}</td><td data-title="Lần tới">${fmt(j.next)}</td><td class="${j.result==='success'?'good':'warn'}">${results[j.result]||'Thất bại'}</td></tr>`).join('')+'</tbody></table>':missing;
  el('alerts').innerHTML=data.alerts?data.alerts.map(a=>pair(a.source,fmt(a.at,true),true)).join('')||'Chưa ghi nhận lỗi.':missing;
}
async function update(){
  if(el('reload').disabled)return;
  el('reload').disabled=true;
  try{
    const res=await fetch('snapshot.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!res.ok)throw Error();
    render(await res.json());
  }catch{
    el('note').textContent='Không tải được mẫu. Kiểm tra mạng và dịch vụ orderops-snapshot.';
    for(const key of ['services','resources','database','backup','jobs','alerts','time'])el(key).textContent='';
  }finally{el('reload').disabled=false}
}
el('reload').onclick=update;
update();
setInterval(update,30000);
