'use strict';
const $ = s => document.querySelector(s);
const names = {orders:'Đơn hàng', customers:'Khách hàng', materials:'Vật tư'};
const states = {DRAFT:'Bản nháp',CONFIRMED:'Đã xác nhận',DELIVERED:'Đã giao',COMPLETED:'Hoàn tất',CANCELLED:'Đã hủy'};
const actions = {CONFIRMED:'Xác nhận đơn',DELIVERED:'Đánh dấu đã giao',COMPLETED:'Hoàn tất đơn',CANCELLED:'Hủy đơn'};
const transitions = {DRAFT:['CONFIRMED','CANCELLED'],CONFIRMED:['DELIVERED','CANCELLED'],DELIVERED:['COMPLETED']};
const fmt = n => n.toLocaleString('vi-VN');
const money = n => fmt(n)+' ₫';
const date = value => new Date(value).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'});
const esc = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const badge = s => `<span class="status ${s}">${states[s]}</span>`;
const dialog = $('dialog'), detail = $('#detail'), query = $('#query'), filter = $('#filter');
let mode, page, rows, selected, generation=0, selection=0, timer;
let submitAction;
async function api(path,method='GET',body){
  const r=await fetch('/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok) throw Error(({400:'Dữ liệu hoặc trạng thái không hợp lệ. Hãy kiểm tra lại.',404:'Không còn bản ghi này.',409:'Bản ghi đang được sử dụng hoặc dữ liệu xung đột.'})[r.status] || 'Lỗi máy chủ HTTP '+r.status);
  const text=await r.text();
  return text?JSON.parse(text):null;
}
function note(msg){$('#notice').textContent=msg}
function route(){
  clearTimeout(timer);
  mode=Object.hasOwn(names,location.hash.slice(1))?location.hash.slice(1):'orders';
  dialog.close();
  document.title='OrderOps · '+names[mode];
  $('h1').textContent=names[mode];
  $('#create').textContent=(mode==='orders'?'Tạo ':'Thêm ')+names[mode].toLowerCase();
  for(const a of document.querySelectorAll('nav a')){
    if(a.hash==='#'+mode) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  query.placeholder=mode==='orders'?'Mã đơn hoặc tên khách hàng':'Tìm theo mã hoặc tên';
  query.value=filter.value='';
  filter.hidden=mode!=='orders';
  page=0;
  load();
}
async function load(prefer){
  const version=++generation, q=query.value.trim();
  selection++;
  selected=null;
  note('');
  $('#list').textContent='Đang tải…';
  $('#count').textContent=detail.textContent='';
  $('#prev').disabled=$('#next').disabled=true;
  try{
    const data=await api(mode==='orders'?'orders?'+new URLSearchParams({page,q,...(filter.value?{status:filter.value}:{})}):mode);
    if(version!==generation)return;
    const orders=mode==='orders';
    const matches=orders?[]:data.filter(r=>String(r.id)===q||r.name.toLowerCase().includes(q.toLowerCase())).reverse();
    const count=orders?data.count:matches.length;
    rows=orders?data.rows:matches.slice(page*12,page*12+12);
    if(!rows.length&&page){page--;return load()}
    $('#prev').disabled=!page;
    $('#next').disabled=(page+1)*12>=count;
    $('#count').textContent=count?`${fmt(page*12+1)}–${fmt(page*12+rows.length)} trong ${fmt(count)}`:'0 kết quả';
    if(!count){$('#list').textContent='Không tìm thấy dữ liệu. Thử đổi từ khóa hoặc bộ lọc.';return}
    const headers=orders?['Mã đơn','Khách hàng','Ngày tạo','Trạng thái','Tổng tiền']:['Mã',names[mode],mode==='materials'?'Đơn giá':''];
    $('#list').innerHTML=`<table class="${orders?'':'catalog'}"><thead><tr>${headers.map((h,i)=>`<th scope="col" class="${orders&&i===2?'date':''}">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r=>`<tr data-id="${r.id}"><td><button>#${r.id}</button></td><td>${esc(orders?r.customer:r.name)}</td>
    ${orders?`<td class="date">${date(r.created_at).split(' ').pop()}</td><td>${badge(r.status)}</td>`:''}
    <td>${orders?money(r.total):mode==='materials'?money(r.price):'→'}</td></tr>`).join('')}</tbody></table>`;
    await show(rows.find(r=>r.id===prefer)||rows[0]);
  }catch(e){if(version===generation){$('#list').textContent='';note(e.message+' Chọn Tải lại để thử lại.')}}
}
async function show(row,focus=false){
  const token=++selection;
  selected=row;
  document.querySelectorAll('tbody tr').forEach(tr=>tr.classList.toggle('selected',Number(tr.dataset.id)===row.id));
  detail.textContent='Đang tải…';
  const back='<button id="back">↑ Danh sách</button>';
  try{
    if(mode==='orders'){
      const r=await api('orders/'+row.id);
      if(token!==selection)return;
      const steps=transitions[r.status]||[];
      detail.innerHTML=back+`<div class="summary"><div class="pair"><h2>Đơn #${r.id}</h2>${badge(r.status)}</div>
      <strong>${esc(row.customer)}</strong><br><time>${date(r.created_at)}</time></div>
      <h3>Vật tư (${r.items.length})</h3>
      ${r.items.map(i=>`<div class="pair"><div>Mã #${i.material_id}<br><small>${i.quantity} × ${money(i.price)}</small></div><b>${money(i.quantity*i.price)}</b></div>`).join('')||'Đơn trống'}
      <div class="pair total">Tổng tiền <span>${money(r.total)}</span></div>
      <div class="actions">${steps.filter(s=>s!=='CONFIRMED'||r.items.length).map(s=>`<button data-step="${s}" class="${s==='CANCELLED'?'danger':'primary'}">${actions[s]}</button>`).join('')}</div>
      <div class="history"><h3>Lịch sử</h3>${r.history.map(h=>`<div class="pair">${badge(h.status)}<time>${date(h.changed_at)}</time></div>`).join('')}</div>`;
      detail.querySelectorAll('[data-step]').forEach(btn=>btn.onclick=()=>change(row,btn.dataset.step));
    }else{
      detail.innerHTML=back+`<small>${names[mode]} #${row.id}</small><h2>${esc(row.name)}</h2>${mode==='materials'?money(row.price):''}
      <div class="actions"><button id="edit">Chỉnh sửa</button><button id="delete" class="danger">Xóa</button></div>`;
      $('#edit').onclick=()=>edit(row);
      $('#delete').onclick=()=>openForm('Xóa '+names[mode].toLowerCase(),`<p>Xóa ${esc(row.name)} (#${row.id})?</p>`,'Xóa',async()=>{await api(mode+'/'+row.id,'DELETE');await load()});
    }
    $('#back').onclick=()=>$('#list button').focus();
    if(focus&&matchMedia('(max-width:900px)').matches)detail.focus();
  }catch(e){if(token===selection)detail.textContent=e.message}
}
function openForm(title,html,label,action){
  $('#formTitle').textContent=title;
  $('#fields').innerHTML=html;
  $('#error').textContent='';
  $('#save').textContent=label;
  submitAction=action;
  dialog.showModal();
  (dialog.querySelector('input,select')||$('#cancel')).focus();
}
function change(r,step){
  openForm(actions[step],`<p>Đơn #${r.id} · ${esc(r.customer)} · ${money(r.total)}</p><p>${states[r.status]} → ${states[step]}</p>`,actions[step],async()=>{
    await api('orders/'+r.id+'/status?status='+step,'PATCH');
    await load(r.id);
    note('Đơn #'+r.id+' · '+states[step]);
  });
}
function edit(r){
  openForm(r?'Chỉnh sửa':$('#create').textContent,`<label>Tên<input name="name" required maxlength="120" pattern=".*\\S.*" value="${esc(r?.name||'')}"></label>`+
    (mode==='materials'?`<label>Đơn giá (₫)<input required type="number" name="price" min="0" max="99999999999999" step=".01" value="${r?.price??''}"></label>`:''),'Lưu',async form=>{
    const body={name:form.get('name').trim()};
    if(mode==='materials')body.price=Number(form.get('price'));
    const id=await api(mode+(r?'/'+r.id:''),r?'PUT':'POST',body);
    if(!r){page=0;query.value=''}
    await load(r?.id||id);
  });
}
async function draft(){
  const version=generation;
  $('#create').disabled=true;
  try{
    const [customers,materials]=await Promise.all([api('customers'),api('materials')]);
    if(version!==generation)return;
    if(!customers.length||!materials.length){note('Cần có khách hàng và vật tư trước khi tạo đơn.');return}
    const options=items=>'<option value="">Chọn…</option>'+items.map(i=>`<option value="${i.id}">#${i.id} · ${esc(i.name)}${i.price!=null?' · '+money(i.price):''}</option>`).join('');
    openForm('Tạo đơn hàng',`<label>Khách hàng<select required name="customer">${options(customers)}</select></label>
      <div id="lines"></div><button type="button" id="add">+ Thêm vật tư</button><strong id="sum" aria-live="polite"></strong>`,'Lưu bản nháp',async form=>{
      const quantities=form.getAll('qty');
      const items=form.getAll('material').map((id,i)=>({materialId:Number(id),quantity:Number(quantities[i])}));
      const id=await api('orders','POST',{customerId:Number(form.get('customer')),items});
      page=0;filter.value='';query.value='';
      await load(id);
      note('Đã tạo đơn #'+id);
    });
    const lines=$('#lines');
    function calc(){
      let total=0;
      for(const line of lines.children){
        line.querySelector('button').disabled=lines.children.length===1;
        total+=Number(line.querySelector('input').value)*(materials.find(m=>m.id===Number(line.querySelector('select').value))?.price||0);
      }
      $('#sum').textContent='Tạm tính · '+money(total);
    }
    function add(){
      lines.insertAdjacentHTML('beforeend',`<div class="line"><label>Vật tư<select required name="material">${options(materials)}</select></label><label>Số lượng<input name="qty" type="number" required min="1" max="2147483647" value="1"></label><button type="button" aria-label="Bỏ dòng">×</button></div>`);
      calc();
    }
    lines.oninput=calc;
    lines.onclick=e=>{if(e.target.tagName==='BUTTON'){e.target.parentElement.remove();calc()}};
    $('#add').onclick=add;add();
  }catch(e){note(e.message)}finally{$('#create').disabled=false}
}
$('#editor').onsubmit=async e=>{
  e.preventDefault();
  if($('#save').disabled)return;
  $('#save').disabled=true;
  try{await submitAction(new FormData(e.target));dialog.close()}
  catch(err){$('#error').textContent=err.message}
  finally{$('#save').disabled=false}
};
$('#cancel').onclick=$('#close').onclick=()=>dialog.close();
$('#create').onclick=()=>mode==='orders'?draft():edit();
$('#list').onclick=e=>{const tr=e.target.closest('tr[data-id]');if(tr)show(rows.find(r=>r.id===Number(tr.dataset.id)),true)};
filter.innerHTML='<option value="">Mọi trạng thái</option>'+Object.entries(states).map(([s,label])=>`<option value="${s}">${label}</option>`).join('');
query.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{page=0;load()},250)};
filter.onchange=()=>{page=0;load()};
$('#prev').onclick=()=>{page--;load()};
$('#next').onclick=()=>{page++;load()};
$('#refresh').onclick=()=>load(selected?.id);
window.onhashchange=route;
route();
