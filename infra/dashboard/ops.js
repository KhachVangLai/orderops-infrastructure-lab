'use strict';
const el = id => document.getElementById(id);
const missing = 'No data available';
const fmt = (v,year=false) => v ? new Date(v*1000).toLocaleString('en-GB',{
  timeZone:'Asia/Ho_Chi_Minh', day:'2-digit', month:'short', year:year?'numeric':undefined,
  hour12:false,hour:'2-digit',minute:'2-digit',second:year?'2-digit':undefined
}) : '—';
const size = n => n>=2**30 ? (n/2**30).toFixed(2)+' GiB' : (n/2**20).toFixed(1)+' MiB';
const pair = (label,value,warn=false) => `<div class="pair"><span class="label">${label}</span><b class="${warn?'warn':''}">${value}</b></div>`;
const jobs = {backup:'Backup',report:'Sales report',watch:'Health check'};
const results = {success:'Success',running:'Running',unknown:'Not run',stopped:'Timer off'};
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
  if(stale)issues.push('Snapshot over 90 seconds old or clock mismatch. Check the timer and system clock.');
  if(list.some(([,state])=>state!=='active')||!db)issues.push('Check service status and connectivity.');
  if(!b||data.at-b.verified>=86400)issues.push('No verified backup in the last 24 hours.');
  if(!cert||cert-data.at<14*86400)issues.push('Check the TLS certificate.');
  if(!r||!data.jobs||!data.alerts)issues.push('Some metrics are unavailable.');
  if(r&&(r.free/r.disk<.2||r.freeInodes/r.inodes<.2))issues.push('Disk or inode usage exceeds 80%.');
  if(data.jobs?.some(j=>!['success','unknown','running'].includes(j.result)))issues.push('A scheduled job needs attention.');
  el('note').textContent=issues.join(' ');
  el('services').innerHTML=list.map(([name,state])=>{
    const ok=state==='active'&&!stale;
    return `<div><span class="label">${name}</span><span class="state ${ok?'good':'warn'}">${stale?'Stale':ok?'Healthy':state?state[0].toUpperCase()+state.slice(1):'Unknown'}</span></div>`;
  }).join('');
  el('resources').innerHTML=r?
    gauge('CPU · 1 second',r.cpu,r.cpu+'%')+
    pair('Load · 1 minute',r.load.toFixed(2)+' / '+r.cores+' vCPU')+
    gauge('Memory used',100*(1-r.available/r.memory),size((r.memory-r.available)*1024)+' / '+size(r.memory*1024))+
    pair('Available RAM',size(r.available*1024))+pair('Swap used',size((r.swap-r.freeSwap)*1024))+
    gauge('Data volume',100*(1-r.free/r.disk),size(r.disk-r.free)+' / '+size(r.disk))+
    pair('Inodes used',((1-r.freeInodes/r.inodes)*100).toFixed(1)+'%',r.freeInodes/r.inodes<.2):missing;
  el('database').innerHTML=db?
    `<div class="big">${size(db.size)}</div><span class="label">OrderOps database size</span>`+
    pair('Query check','Success')+pair('Connections',db.connections)+pair('Active queries',db.active)+
    '<p>Excludes the monitoring session.</p>':'PostgreSQL query failed';
  el('backup').innerHTML=(b?`<div class="big">${b.ms} ms</div><span class="label">Database creation and restore time</span>`+
    pair('Verified at',fmt(b.verified,true),data.at-b.verified>=86400)+pair('Backup ID (UTC)',b.id):missing)+
    pair('TLS expiry',fmt(cert,true))+pair('Days remaining',cert?Math.floor((cert-data.at)/86400):'—',!cert||cert-data.at<1209600);
  el('jobs').innerHTML=data.jobs?`<table><thead><tr><th>Job</th><th>Last finish</th><th>Next run</th><th>Result</th></tr></thead><tbody>`+
    data.jobs.map(j=>`<tr><td>${jobs[j.name]}</td><td data-title="Last finish">${fmt(j.last)}</td><td data-title="Next run">${fmt(j.next)}</td><td class="${j.result==='success'?'good':'warn'}">${results[j.result]||'Failed'}</td></tr>`).join('')+'</tbody></table>':missing;
  el('alerts').innerHTML=data.alerts?data.alerts.map(a=>pair(a.source,fmt(a.at,true),true)).join('')||'No errors recorded.':missing;
}
async function update(){
  if(el('reload').disabled)return;
  el('reload').disabled=true;
  try{
    const res=await fetch('snapshot.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!res.ok)throw Error();
    render(await res.json());
  }catch{
    el('note').textContent='Snapshot unavailable. Check the network and orderops-snapshot service.';
    for(const key of ['services','resources','database','backup','jobs','alerts','time'])el(key).textContent='';
  }finally{el('reload').disabled=false}
}
el('reload').onclick=update;
update();
setInterval(update,30000);
