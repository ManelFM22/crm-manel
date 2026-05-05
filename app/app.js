// ══ CONFIG ══
const APP_CONFIG=window.CRM_CONFIG||{};
const RC={
  founder:{bg:'rgba(59,130,246,.15)',c:'#60A5FA',bd:'rgba(59,130,246,.3)'},
  dueño:{bg:'rgba(139,92,246,.15)',c:'#A78BFA',bd:'rgba(139,92,246,.3)'},
  CEO:{bg:'rgba(239,68,68,.15)',c:'#F87171',bd:'rgba(239,68,68,.3)'},
  CFO:{bg:'rgba(245,158,11,.15)',c:'#FCD34D',bd:'rgba(245,158,11,.3)'},
  CTO:{bg:'rgba(16,185,129,.15)',c:'#34D399',bd:'rgba(16,185,129,.3)'},
  COO:{bg:'rgba(20,184,166,.15)',c:'#2DD4BF',bd:'rgba(20,184,166,.3)'},
  'VP / Director':{bg:'rgba(249,115,22,.15)',c:'#FB923C',bd:'rgba(249,115,22,.3)'},
  trabajador:{bg:'rgba(6,182,212,.15)',c:'#7DD3FC',bd:'rgba(6,182,212,.3)'},
  otro:{bg:'rgba(107,114,128,.15)',c:'#9CA3AF',bd:'rgba(107,114,128,.3)'},
};
const AVC=['#3B82F6','#8B5CF6','#EC4899','#F59E0B','#10B981','#EF4444','#06B6D4','#F97316','#14B8A6'];
const SRC_OPTS=[
  {v:'linkedin',l:'LinkedIn'},{v:'referido',l:'Referido'},{v:'amigo',l:'Amigo / conocido'},
  {v:'evento',l:'Evento / meetup'},{v:'contenido',l:'Mi contenido'},
  {v:'web',l:'Web / inbound'},{v:'otro',l:'Otro'}
];
const DEFAULT_COLS=[
  {id:'perfil',name:'Perfil interesante',color:'#6366F1',pct:5},
  {id:'intento1',name:'Nota enviada / 1er intento',color:'#8B5CF6',pct:10},
  {id:'intento2',name:'2º intento',color:'#A855F7',pct:15},
  {id:'intento3',name:'3er intento',color:'#C026D3',pct:20},
  {id:'nohecha',name:'Conexión no hecha',color:'#EF4444',pct:0},
  {id:'aceptada',name:'Conexión aceptada',color:'#F59E0B',pct:30},
  {id:'conv',name:'Conversación',color:'#10B981',pct:50},
  {id:'entrevista',name:'Entrevista',color:'#06B6D4',pct:75},
  {id:'cliente',name:'Cliente',color:'#34D399',pct:100},
];
const DEFAULT_ROLES=['founder','dueño','CEO','CFO','CTO','COO','VP / Director','trabajador','otro'];
const DEFAULT_SECTORS=['SaaS / Tech','Consultoría','Marketing / Agencia','Finanzas','Legal','RRHH / Talento','Retail / eCommerce','Salud','Educación','Industria','Inmobiliario','Logística','Energía','Otro'];
const DEFAULT_SIZES=['Solo (1)','2–10','11–50','51–200','201–500','500+'];
const DEFAULT_LANGS=['Español','Inglés','Catalán','Portugués','Francés','Alemán','Italiano','Otro'];
const ME='Tú';
const DB_NAME='crm-manel-local';
const DB_VERSION=1;
const DB_STORE='kv';
const DB_STATE_KEY='state';

// Copy SVG icon (two overlapping rectangles)
const COPY_SVG=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;

// ══ STATE ══
let contacts=[],columns=JSON.parse(JSON.stringify(DEFAULT_COLS));
let curView='k';
let currentLeadId=null,currentLead=null,originalLead=null;
let draggedId=null;

// ══ PERSISTENCE ══
function openDb(){
  return new Promise((resolve,reject)=>{
    if(!('indexedDB'in window)){reject(new Error('IndexedDB no disponible'));return}
    const req=indexedDB.open(DB_NAME,DB_VERSION);
    req.onupgradeneeded=()=>req.result.createObjectStore(DB_STORE);
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function idbGet(key){
  const db=await openDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(DB_STORE,'readonly');
    const req=tx.objectStore(DB_STORE).get(key);
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
    tx.oncomplete=()=>db.close();
  });
}
async function idbSet(key,value){
  const db=await openDb();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(DB_STORE,'readwrite');
    tx.objectStore(DB_STORE).put(value,key);
    tx.oncomplete=()=>{db.close();resolve()};
    tx.onerror=()=>{db.close();reject(tx.error)};
  });
}
function loadLegacyLocalStorage(){
  const c=localStorage.getItem('crm-v5-contacts')||localStorage.getItem('crm-v4-contacts')||localStorage.getItem('crm-v3-contacts');
  const k=localStorage.getItem('crm-v5-columns')||localStorage.getItem('crm-v4-columns')||localStorage.getItem('crm-v3-columns');
  if(c)contacts=JSON.parse(c);
  if(k)columns=JSON.parse(k);
  return !!(c||k);
}
async function load(){
  try{
    const state=await idbGet(DB_STATE_KEY);
    if(state&&Array.isArray(state.contacts)){
      contacts=state.contacts;
      columns=Array.isArray(state.columns)&&state.columns.length?state.columns:columns;
    }else if(loadLegacyLocalStorage()){
      save();
    }
    contacts.forEach(migrateContact);
  }catch(e){
    try{
      loadLegacyLocalStorage();
      contacts.forEach(migrateContact);
    }catch(inner){console.error('Load',inner)}
  }
}
function save(){
  const state={contacts,columns,updatedAt:new Date().toISOString(),storage:'indexeddb'};
  idbSet(DB_STATE_KEY,state).catch(e=>console.error('IndexedDB save',e));
  try{
    localStorage.setItem('crm-v5-contacts',JSON.stringify(contacts));
    localStorage.setItem('crm-v5-columns',JSON.stringify(columns));
  }catch(e){
    if(e.name==='QuotaExceededError')alert('localStorage lleno. Usa el botón 💾 para exportar backup.');
    else console.error('Save',e);
  }
}
function migrateContact(c){
  // emails / phones
  if(c.email&&!c.emails)c.emails=[{id:uid(),value:c.email}];
  if(!c.emails||!c.emails.length)c.emails=[{id:uid(),value:''}];
  if(c.phone&&!c.phones)c.phones=[{id:uid(),value:c.phone}];
  if(!c.phones||!c.phones.length)c.phones=[{id:uid(),value:''}];
  delete c.email;delete c.phone;

  // notes (ensure title exists)
  if(!c.notes)c.notes=[];
  c.notes.forEach(n=>{
    if(!n.author)n.author=ME;
    if(n.title===undefined)n.title='';
  });

  // tasks: single → array
  if(c.task&&!c.tasks){
    c.tasks=c.task.text?[{
      id:uid(),
      text:c.task.text,
      dueDate:c.task.dueDate||todayStr(),
      done:!!c.task.done,
      createdAt:c.createdAt||new Date().toISOString()
    }]:[];
    delete c.task;
  }
  if(!c.tasks)c.tasks=[];

  // ensure fields
  if(!c.createdAt)c.createdAt=new Date().toISOString();
  if(!c.why)c.why='';
  if(!c.firstMsg)c.firstMsg='';
  if(!c.interest)c.interest=1;
  return c;
}
function exportData(){
  const blob=new Blob([JSON.stringify({contacts,columns,exportedAt:new Date().toISOString(),storage:'indexeddb'},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=`${APP_CONFIG.backupPrefix||'crm-backup'}-${todayStr()}.json`;
  a.click();URL.revokeObjectURL(url);
}
async function importData(e){
  const file=e.target.files&&e.target.files[0];
  if(!file)return;
  try{
    const raw=await file.text();
    const data=JSON.parse(raw);
    const importedContacts=Array.isArray(data)?data:Array.isArray(data.contacts)?data.contacts:null;
    if(!importedContacts)throw new Error('Formato no reconocido');

    const importedColumns=Array.isArray(data.columns)&&data.columns.length?data.columns:null;
    const nextColumns=(importedColumns||columns||DEFAULT_COLS)
      .filter(c=>c&&c.id&&c.name)
      .map(c=>({id:String(c.id),name:String(c.name),color:c.color||'#6366F1',pct:Number.isFinite(+c.pct)?+c.pct:0}));
    if(!nextColumns.length)throw new Error('El backup no tiene columnas válidas');

    const validStages=new Set(nextColumns.map(c=>c.id));
    const nextContacts=importedContacts.map(rawContact=>{
      const c=migrateContact({...rawContact});
      if(!c.id)c.id=uid();
      c.name=(c.name||'Sin nombre').trim();
      if(!validStages.has(c.stage))c.stage=nextColumns[0].id;
      return c;
    });

    const msg=`Esto reemplazará los datos actuales por ${nextContacts.length} leads y ${nextColumns.length} columnas del backup "${file.name}".\n\nAntes de seguir, exporta un backup si quieres conservar lo que hay ahora.`;
    if(!confirm(msg))return;
    contacts=nextContacts;
    columns=nextColumns;
    save();ra();
    alert('Backup importado correctamente.');
  }catch(err){
    alert('No se pudo importar el backup. Revisa que sea un JSON exportado desde este CRM.');
    console.error('Import',err);
  }finally{
    e.target.value='';
  }
}

// ══ UTILS ══
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function avc(n){let h=0;for(let i=0;i<(n||'').length;i++)h=n.charCodeAt(i)+((h<<5)-h);return AVC[Math.abs(h)%AVC.length]}
function ini(n){return(n||'?').split(' ').slice(0,2).map(w=>w[0]||'').join('').toUpperCase()}
function fd(iso){return iso?new Date(iso).toLocaleDateString('es-ES',{day:'2-digit',month:'short',year:'2-digit'}):''}
function fdt(iso){if(!iso)return'';const d=new Date(iso);return d.toLocaleDateString('es-ES',{day:'2-digit',month:'short'})+' · '+d.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})}
function eh(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function avH(n,sz){const c=avc(n),fs=Math.round(sz*.36);return`<div class="av" style="width:${sz}px;height:${sz}px;background:${c}33;border:2px solid ${c}66;font-size:${fs}px;color:${c}">${ini(n)}</div>`}
function rbH(r){const x=RC[r]||RC.otro;return`<span class="rbadge" style="background:${x.bg};color:${x.c};border:1px solid ${x.bd}">${r||'—'}</span>`}
function sbH(s){return s?`<span class="sbadge">${s}</span>`:''}
function todayStr(){return new Date().toISOString().slice(0,10)}

// ══ Task / card class logic ══
function activeTasks(c){return(c.tasks||[]).filter(t=>!t.done&&t.text&&t.dueDate)}
function cardTaskClass(c){
  const act=activeTasks(c);
  if(!act.length)return't-notask';
  const t=todayStr();
  if(act.some(x=>x.dueDate<t))return't-overdue';
  if(act.some(x=>x.dueDate===t))return't-today';
  return't-future';
}
function taskClass(t){
  if(!t.dueDate||!t.text||t.done)return'';
  const tod=todayStr();
  if(t.dueDate<tod)return't-overdue';
  if(t.dueDate===tod)return't-today';
  return't-future';
}
// priority for sorting within column (lower = higher priority = top)
function prioScore(c){
  const act=activeTasks(c);
  if(!act.length)return -1e12; // sin tarea = arriba del todo (visibility priority)
  const dates=act.map(t=>t.dueDate).sort();
  const oldest=new Date(dates[0]);
  const today=new Date(todayStr());
  return (oldest-today)/86400000;
}

// ══ FILTERS ══
function getF(){
  const sr=document.getElementById('si').value.toLowerCase();
  const ro=document.getElementById('rf').value;
  const so=document.getElementById('sf').value;
  const co=document.getElementById('cf').value;
  return contacts.filter(c=>{
    if(sr){
      const hay=`${c.name} ${c.company||''} ${(c.emails||[]).map(e=>e.value).join(' ')} ${c.linkedin||''}`.toLowerCase();
      if(!hay.includes(sr))return false;
    }
    if(ro&&c.role!==ro)return false;
    if(so&&c.source!==so)return false;
    if(co&&c.company!==co)return false;
    return true;
  });
}
function clrF(){['si','rf','sf','cf'].forEach(id=>document.getElementById(id).value='');ra()}
function updCF(){
  const sel=document.getElementById('cf'),cur=sel.value;
  const cos=[...new Set(contacts.map(c=>c.company).filter(Boolean))].sort();
  sel.innerHTML='<option value="">Todas las empresas</option>'+cos.map(c=>`<option${c===cur?' selected':''}>${eh(c)}</option>`).join('');
}
function updRF(){
  const sel=document.getElementById('rf'),cur=sel.value;
  const roles=[...new Set([...DEFAULT_ROLES,...contacts.map(c=>c.role).filter(Boolean)])].sort();
  sel.innerHTML='<option value="">Todos los roles</option>'+roles.map(r=>`<option${r===cur?' selected':''}>${eh(r)}</option>`).join('');
}
function updDatalists(){
  const roles=[...new Set([...DEFAULT_ROLES,...contacts.map(c=>c.role).filter(Boolean)])].sort();
  const secs=[...new Set([...DEFAULT_SECTORS,...contacts.map(c=>c.sector).filter(Boolean)])].sort();
  const szs=[...new Set([...DEFAULT_SIZES,...contacts.map(c=>c.companySize).filter(Boolean)])].sort();
  const langs=[...new Set([...DEFAULT_LANGS,...contacts.map(c=>c.language).filter(Boolean)])].sort();
  document.getElementById('dl-role').innerHTML=roles.map(r=>`<option value="${eh(r)}">`).join('');
  document.getElementById('dl-sector').innerHTML=secs.map(r=>`<option value="${eh(r)}">`).join('');
  document.getElementById('dl-size').innerHTML=szs.map(r=>`<option value="${eh(r)}">`).join('');
  document.getElementById('dl-lang').innerHTML=langs.map(r=>`<option value="${eh(r)}">`).join('');
}

// ══ RENDER ══
function ra(){
  const has=['si','rf','sf','cf'].some(id=>document.getElementById(id).value);
  document.getElementById('clrBtn').classList.toggle('hid',!has);
  updCF();updRF();updDatalists();rStats();rMain();
}
function rStats(){
  let h=`<div class="stat"><span class="s-lbl">Total</span><span class="s-val">${contacts.length}</span></div>`;
  const overdue=contacts.filter(c=>cardTaskClass(c)==='t-overdue').length;
  const today=contacts.filter(c=>cardTaskClass(c)==='t-today').length;
  if(overdue)h+=`<div class="stat"><div class="s-dot" style="background:var(--err)"></div><span class="s-lbl">Vencidas</span><span class="s-val" style="color:var(--err)">${overdue}</span></div>`;
  if(today)h+=`<div class="stat"><div class="s-dot" style="background:var(--warn)"></div><span class="s-lbl">Hoy</span><span class="s-val" style="color:var(--warn)">${today}</span></div>`;
  columns.forEach(col=>{
    const n=contacts.filter(c=>c.stage===col.id).length;
    if(n>0)h+=`<div class="stat"><div class="s-dot" style="background:${col.color}"></div><span class="s-lbl">${col.name}</span><span class="s-val" style="color:${col.color}">${n}</span></div>`;
  });
  const f=getF();
  if(f.length!==contacts.length)h+=`<div class="stat"><span class="s-lbl" style="color:var(--warn)">Filtrados</span><span class="s-val" style="color:var(--warn)">${f.length}</span></div>`;
  document.getElementById('sb').innerHTML=h;
}
function rMain(){curView==='k'?rKanban():rList()}
function sv(v){
  curView=v;
  document.getElementById('kv').classList.toggle('hid',v!=='k');
  document.getElementById('lv').classList.toggle('hid',v!=='l');
  document.getElementById('bk').classList.toggle('on',v==='k');
  document.getElementById('bl').classList.toggle('on',v==='l');
  rMain();
}

// ══ KANBAN ══
function rKanban(){
  const f=getF();
  document.getElementById('kv').innerHTML=columns.map(col=>{
    const cards=f.filter(c=>c.stage===col.id).sort((a,b)=>prioScore(a)-prioScore(b));
    return`<div class="kcol" data-col="${col.id}" ondragover="onDragOver(event,'${col.id}')" ondragleave="onDragLeave(event)" ondrop="onDrop(event,'${col.id}')">
      <div class="c-hdr">
        <div class="c-dot" style="background:${col.color}"></div>
        <span class="c-name" style="color:${col.color}cc">${eh(col.name)}</span>
        <span class="c-cnt">${cards.length}</span>
      </div>
      <div class="kcol-body">${cards.length?cards.map(cardH).join(''):'<div class="empty-c">—</div>'}</div>
    </div>`;
  }).join('');
}
function cardH(c){
  const notes=c.notes||[];
  const stars=c.interest?'★'.repeat(c.interest):'';
  const tc=cardTaskClass(c);
  const act=activeTasks(c);
  const firstTask=act.length?act.slice().sort((a,b)=>a.dueDate.localeCompare(b.dueDate))[0]:null;
  return`<div class="card ${tc}" draggable="true" ondragstart="onDragStart(event,'${c.id}')" ondragend="onDragEnd(event)" onclick="openLead('${c.id}')">
    <div class="card-top">
      ${avH(c.name,30)}
      <div class="card-inf">
        <div class="card-nm">${eh(c.name)}</div>
        ${c.company?`<div class="card-co">${eh(c.company)}</div>`:''}
      </div>
    </div>
    <div class="card-bot">
      ${c.role?rbH(c.role):''}
      ${c.source?sbH(c.source):''}
      ${stars?`<span style="font-size:10px;color:#F59E0B;letter-spacing:-1px">${stars}</span>`:''}
      ${notes.length?`<span class="ncnt">${notes.length}n</span>`:''}
      ${act.length>1?`<span class="ncnt">${act.length} tareas</span>`:''}
      ${act.length===0?`<span class="ncnt no-task-tag" title="Contacto sin tarea asignada">⚠ sin tarea</span>`:''}
    </div>
    ${firstTask?`<div class="card-task" title="${eh(firstTask.text)} · ${fd(firstTask.dueDate)}">📌 ${eh(firstTask.text.slice(0,42))}${firstTask.text.length>42?'…':''}</div>`:''}
  </div>`;
}

// ══ DnD ══
function onDragStart(e,id){
  draggedId=id;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed='move';
  e.dataTransfer.setData('text/plain',id);
}
function onDragEnd(e){
  e.currentTarget.classList.remove('dragging');
  document.querySelectorAll('.kcol').forEach(el=>el.classList.remove('drag-over'));
  draggedId=null;
}
function onDragOver(e,colId){
  e.preventDefault();
  e.dataTransfer.dropEffect='move';
  e.currentTarget.classList.add('drag-over');
}
function onDragLeave(e){
  if(e.currentTarget.contains(e.relatedTarget))return;
  e.currentTarget.classList.remove('drag-over');
}
function onDrop(e,colId){
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  const id=draggedId||e.dataTransfer.getData('text/plain');
  if(!id)return;
  const c=contacts.find(x=>x.id===id);
  if(c&&c.stage!==colId){
    c.stage=colId;
    save();
    ra();
  }
}

// ══ LIST ══
function rList(){
  const f=getF().sort((a,b)=>prioScore(a)-prioScore(b));
  const rows=f.map(c=>{
    const col=columns.find(k=>k.id===c.stage);
    const stars=c.interest?'★'.repeat(c.interest):'';
    const email=(c.emails||[]).find(e=>e.value)?.value||'—';
    const tc=cardTaskClass(c);
    const tInd=tc==='t-overdue'?'<span style="color:var(--err);font-size:11px">● vencida</span>':tc==='t-today'?'<span style="color:var(--warn);font-size:11px">● hoy</span>':tc==='t-future'?'<span style="color:var(--ok);font-size:11px">● futura</span>':'—';
    return`<tr onclick="openLead('${c.id}')">
      <td class="nm"><div class="td-f">${avH(c.name,24)}<span>${eh(c.name)}</span></div></td>
      <td>${eh(c.company||'—')}</td>
      <td>${c.role?rbH(c.role):'—'}</td>
      <td>${c.source?sbH(c.source):'—'}</td>
      <td>${eh(email)}</td>
      <td>${col?`<span class="etag" style="background:${col.color}22;color:${col.color}">${eh(col.name)}</span>`:'—'}</td>
      <td style="color:#F59E0B;letter-spacing:-1px;font-size:11px">${stars||'—'}</td>
      <td>${tInd}</td>
      <td>${fd(c.createdAt)}</td>
    </tr>`;
  }).join('');
  document.getElementById('lv').innerHTML=`<table>
    <thead><tr><th>Contacto</th><th>Empresa</th><th>Rol</th><th>Fuente</th><th>Email</th><th>Etapa</th><th>★</th><th>Tarea</th><th>Creado</th></tr></thead>
    <tbody>${rows||'<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:40px">Sin leads — ⚡ Nuevo Lead para empezar</td></tr>'}</tbody>
  </table>`;
}

// ══ MODAL helpers ══
function om(id){document.getElementById(id).classList.remove('hid')}
function cm(id){document.getElementById(id).classList.add('hid')}
function hoc(e,id){if(e.target===e.currentTarget)cm(id)}

// ══════════════════════════════════════
// LEAD PAGE (create + edit unified)
// ══════════════════════════════════════
function blankLead(){
  return{
    id:uid(),name:'',company:'',role:'',sector:'',companySize:'',
    location:'',language:'',linkedin:'',
    emails:[{id:uid(),value:''}],
    phones:[{id:uid(),value:''}],
    source:'linkedin',referredBy:'',
    interest:1,stage:columns[0]?.id||'perfil',
    why:'',firstMsg:'',
    notes:[],tasks:[],
    createdAt:null,
  };
}

function openLead(id){
  if(id){
    const orig=contacts.find(c=>c.id===id);
    if(!orig)return;
    currentLeadId=id;
    currentLead=JSON.parse(JSON.stringify(orig));
    originalLead=JSON.parse(JSON.stringify(orig));
  }else{
    currentLeadId=null;
    currentLead=blankLead();
    originalLead=JSON.parse(JSON.stringify(currentLead));
  }
  renderLead();
  document.getElementById('leadPage').classList.remove('hid');
  setTimeout(()=>document.getElementById('lN').focus(),80);
}

function isDirty(){
  if(!currentLead||!originalLead)return false;
  return JSON.stringify(currentLead)!==JSON.stringify(originalLead);
}

function cancelLead(){
  if(isDirty()){om('confirmDialog');return;}
  closeLeadForce();
}
function confirmDiscard(){cm('confirmDialog');closeLeadForce()}
function closeLeadForce(){
  mfHidePortal();
  currentLeadId=null;currentLead=null;originalLead=null;
  document.getElementById('leadPage').classList.add('hid');
  document.getElementById('stageMenu')?.classList.add('hid');
  ra();
}

function saveAndClose(){
  if(!currentLead.name.trim()){
    const el=document.getElementById('lN');
    el.focus();el.style.borderColor='#F87171';
    setTimeout(()=>el.style.borderColor='',1500);
    return;
  }
  if(currentLeadId){
    const i=contacts.findIndex(c=>c.id===currentLeadId);
    if(i>=0)contacts[i]=JSON.parse(JSON.stringify(currentLead));
  }else{
    currentLead.createdAt=new Date().toISOString();
    contacts.push(JSON.parse(JSON.stringify(currentLead)));
  }
  save();
  closeLeadForce();
}

function deleteLead(){
  if(!currentLeadId)return;
  if(!confirm('¿Eliminar este contacto? No se puede deshacer.'))return;
  contacts=contacts.filter(c=>c.id!==currentLeadId);
  save();
  closeLeadForce();
}

function renderLead(){
  const c=currentLead,isNew=!currentLeadId;
  document.getElementById('ltopMode').textContent=isNew?'Nuevo lead':(c.name||'Sin nombre');
  const col=columns.find(k=>k.id===c.stage);
  document.getElementById('ltopSub').innerHTML=isNew?'Entrará en la primera columna al guardar':'Editando contacto';
  document.getElementById('saveLabel').textContent=isNew?'Crear lead y ver kanban':'Guardar e ir a kanban';
  document.getElementById('cancelLabel').textContent=isNew?'Cancelar':'Volver sin cambios';
  document.getElementById('delLeadBtn').classList.toggle('hid',isNew);

  // Created info
  document.getElementById('createdInfo').textContent=isNew?'Creado hoy ('+new Date().toLocaleDateString('es-ES',{day:'2-digit',month:'short'})+')':'Creado '+fd(c.createdAt);

  // Fields
  document.getElementById('lN').value=c.name||'';
  document.getElementById('lCo').value=c.company||'';
  document.getElementById('lR').value=c.role||'';
  document.getElementById('lSec').value=c.sector||'';
  document.getElementById('lSz').value=c.companySize||'';
  document.getElementById('lLang').value=c.language||'';
  document.getElementById('lLoc').value=c.location||'';
  document.getElementById('lLI').value=c.linkedin||'';
  document.getElementById('lRef').value=c.referredBy||'';
  document.getElementById('lWhy').value=c.why||'';
  document.getElementById('lMsg').value=c.firstMsg||'';

  // New task date default = today
  document.getElementById('newTaskDate').value=todayStr();
  document.getElementById('newTaskText').value='';
  document.getElementById('newNoteTitle').value='';
  document.getElementById('newNote').value='';

  // Source chips
  document.getElementById('srcChips').innerHTML=SRC_OPTS.map(s=>
    `<span class="src-chip ${c.source===s.v?'on':''}" onclick="setSrc('${s.v}')">${s.l}</span>`
  ).join('');
  // Stars
  document.getElementById('starsEl').innerHTML=[1,2,3,4,5].map(v=>
    `<span class="star ${v<=c.interest?'on':''}" onclick="setStar(${v})">★</span>`
  ).join('');

  // Stage pill (top)
  renderStagePill();

  // Multi-fields
  renderMultiField('emails');
  renderMultiField('phones');

  // Tasks
  renderTasks();

  // Notes
  renderNotes();
}

function upd(field,value){
  if(!currentLead)return;
  currentLead[field]=value;
}
function setSrc(v){
  currentLead.source=v;
  document.querySelectorAll('#srcChips .src-chip').forEach(el=>{
    el.classList.toggle('on',el.textContent.trim()===SRC_OPTS.find(s=>s.v===v).l);
  });
}
function setStar(v){
  currentLead.interest=v;
  document.querySelectorAll('#starsEl .star').forEach((el,i)=>el.classList.toggle('on',i<v));
}
function setStage(id){
  currentLead.stage=id;
  renderStagePill();
  document.getElementById('stageMenu')?.classList.add('hid');
}

// Stage pill at top
function renderStagePill(){
  const c=currentLead;
  const col=columns.find(k=>k.id===c.stage)||columns[0];
  document.getElementById('stageSelWrap').innerHTML=`
    <button class="stage-pill" style="border-color:${col.color}66;color:${col.color}" onclick="toggleStageMenu(event)">
      <div class="c-dot" style="background:${col.color}"></div>
      <span>${eh(col.name)}</span>
      <span style="opacity:.6;font-size:10px">▾</span>
    </button>
    <div class="stage-menu hid" id="stageMenu">
      ${columns.map(k=>`
        <button class="${k.id===c.stage?'on':''}" onclick="setStage('${k.id}')">
          <div class="c-dot" style="background:${k.color}"></div>
          <span style="color:${k.color}">${eh(k.name)}</span>
          <span style="opacity:.5;font-size:11px;margin-left:auto">${k.pct}%</span>
        </button>
      `).join('')}
    </div>`;
}
function toggleStageMenu(e){
  e.stopPropagation();
  document.getElementById('stageMenu')?.classList.toggle('hid');
}

// ══ MULTI-FIELD (emails/phones) ══
function renderMultiField(type){
  const arr=currentLead[type];
  const ph=type==='emails'?'email@empresa.com':'+34 612 345 678';
  const inType=type==='emails'?'email':'tel';
  document.getElementById(type+'Group').innerHTML=arr.map((item,i)=>{
    const isFirst=i===0;
    return`<div class="mf-row">
      <input type="${inType}" value="${eh(item.value)}" placeholder="${ph}" oninput="updMF('${type}','${item.id}',this.value)">
      <div class="mf-wrap" onmouseenter="mfEnter(this,'${type}','${item.id}',${isFirst})" onmouseleave="mfLeave()">
        <button class="mf-anchor" type="button" onclick="copyMF('${type}','${item.id}',this)" title="Copiar">${COPY_SVG}</button>
      </div>
    </div>`;
  }).join('');
}
function updMF(type,id,value){
  const item=currentLead[type].find(x=>x.id===id);
  if(item)item.value=value;
}
function addMF(type){
  currentLead[type].push({id:uid(),value:''});
  renderMultiField(type);
  setTimeout(()=>{
    const inputs=document.getElementById(type+'Group').querySelectorAll('input');
    if(inputs.length)inputs[inputs.length-1].focus();
  },10);
}
function delMF(type,id){
  currentLead[type]=currentLead[type].filter(x=>x.id!==id);
  if(!currentLead[type].length)currentLead[type]=[{id:uid(),value:''}];
  renderMultiField(type);
}
function copyMF(type,id,btn){
  const item=currentLead[type].find(x=>x.id===id);
  if(!item||!item.value)return;
  navigator.clipboard.writeText(item.value).then(()=>{
    showCopyToast(btn||document.querySelector('.mf-anchor.active')||document.activeElement);
  }).catch(()=>{});
}
function showCopyToast(anchorEl){
  if(!anchorEl)return;
  const toast=document.getElementById('mfToast');
  const rect=anchorEl.getBoundingClientRect();
  toast.style.left=(rect.left+rect.width/2)+'px';
  toast.style.top=(rect.top-4)+'px';
  toast.style.transform='translate(-50%, 0)';
  toast.classList.remove('show');
  void toast.offsetWidth; // force reflow to restart animation
  toast.style.transform='translate(-50%, -22px)';
  toast.classList.add('show');
  clearTimeout(showCopyToast._t);
  showCopyToast._t=setTimeout(()=>{
    toast.classList.remove('show');
  },1100);
}

// ══ MF PORTAL (hover popover buttons — escapes parent overflow) ══
let mfCtx=null,mfHideTimer=null;
function mfEnter(wrap,type,id,isFirst){
  clearTimeout(mfHideTimer);
  // if switching between wraps, reset
  if(mfCtx&&mfCtx.wrap!==wrap){
    document.querySelectorAll('.mf-anchor.active').forEach(el=>el.classList.remove('active'));
  }
  mfCtx={type,id,isFirst,wrap};
  const anchor=wrap.querySelector('.mf-anchor');
  anchor.classList.add('active');
  const rect=anchor.getBoundingClientRect();
  const portal=document.getElementById('mfPortal');
  portal.innerHTML=`
    <button class="mf-btn mf-btn-top" type="button" onclick="mfPortalAdd()" title="Añadir">+</button>
    ${!isFirst?`<button class="mf-btn mf-btn-bot mf-del" type="button" onclick="mfPortalDel()" title="Eliminar">×</button>`:''}
  `;
  portal.style.left=(rect.right+10)+'px';
  portal.style.top=(rect.top+rect.height/2)+'px';
  portal.classList.add('show');
}
function mfLeave(){
  mfHideTimer=setTimeout(mfHidePortal,220);
}
function mfPortalEnter(){clearTimeout(mfHideTimer)}
function mfPortalLeave(){mfHideTimer=setTimeout(mfHidePortal,180)}
function mfHidePortal(){
  const portal=document.getElementById('mfPortal');
  portal.classList.remove('show');
  document.querySelectorAll('.mf-anchor.active').forEach(el=>el.classList.remove('active'));
  mfCtx=null;
  // clear after transition completes
  setTimeout(()=>{if(!portal.classList.contains('show'))portal.innerHTML=''},200);
}
function mfPortalAdd(){if(!mfCtx)return;const t=mfCtx.type;mfHidePortal();addMF(t)}
function mfPortalDel(){if(!mfCtx)return;const{type,id}=mfCtx;mfHidePortal();delMF(type,id)}

// Hide portal on scroll (position becomes stale)
document.addEventListener('scroll',()=>mfCtx&&mfHidePortal(),true);

// ══ COMPANY AUTOCOMPLETE ══
function updCo(val){
  currentLead.company=val;
  const trimmed=val.trim().toLowerCase();
  const cos=[...new Set(contacts.map(c=>c.company).filter(Boolean))];
  const matches=trimmed?cos.filter(c=>c.toLowerCase().includes(trimmed)&&c.toLowerCase()!==trimmed).slice(0,8):cos.slice(0,8);
  const sug=document.getElementById('coSug');
  if(matches.length){
    const counts={};
    contacts.forEach(c=>{if(c.company)counts[c.company]=(counts[c.company]||0)+1});
    sug.innerHTML=matches.map(m=>
      `<div class="co-sug-item" onmousedown="pickCo('${m.replace(/'/g,"\\'")}')">${eh(m)} <em>${counts[m]||0}</em></div>`
    ).join('')+(trimmed&&!cos.some(c=>c.toLowerCase()===trimmed)?
      `<div class="co-sug-new">+ Crear nueva empresa: "${eh(val.trim())}"</div>`:'');
    sug.classList.add('show');
  }else{
    sug.classList.remove('show');
  }
}
function pickCo(name){
  currentLead.company=name;
  document.getElementById('lCo').value=name;
  hideSug();
}
function hideSug(){document.getElementById('coSug').classList.remove('show')}

// ══ NOTES ══
function renderNotes(){
  const notes=(currentLead.notes||[]).slice().reverse();
  if(!notes.length){
    document.getElementById('notesList').innerHTML='<div class="no-notes">Sin notas todavía</div>';
    return;
  }
  document.getElementById('notesList').innerHTML=notes.map(n=>noteH(n)).join('');
}
function noteH(n){
  const edited=n.editedAt?`<div class="edited">editada: ${fdt(n.editedAt)}</div>`:'';
  return`<div class="nc" id="nc-${n.id}">
    <div class="nc-meta">
      <div class="nc-meta-info">
        <div>${eh(n.author||ME)} · ${fdt(n.date)}</div>
        ${edited}
      </div>
      <div class="nc-actions">
        <button class="nc-act" onclick="editNote('${n.id}')" title="Editar">✎</button>
        <button class="nc-act del" onclick="delNote('${n.id}')" title="Eliminar">×</button>
      </div>
    </div>
    ${n.title?`<div class="nc-title">${eh(n.title)}</div>`:''}
    <div class="nc-txt">${eh(n.text)}</div>
  </div>`;
}
function addNote(){
  const titleEl=document.getElementById('newNoteTitle');
  const txtEl=document.getElementById('newNote');
  const title=titleEl.value.trim();
  const txt=txtEl.value.trim();
  if(!txt&&!title)return;
  currentLead.notes=currentLead.notes||[];
  currentLead.notes.push({
    id:uid(),title,text:txt,
    date:new Date().toISOString(),author:ME
  });
  titleEl.value='';txtEl.value='';
  renderNotes();
}
function delNote(id){
  if(!confirm('¿Eliminar esta nota?'))return;
  currentLead.notes=currentLead.notes.filter(n=>n.id!==id);
  renderNotes();
}
function editNote(id){
  const n=currentLead.notes.find(x=>x.id===id);
  if(!n)return;
  const card=document.getElementById('nc-'+id);
  const body=card.querySelector('.nc-txt');
  const titleDiv=card.querySelector('.nc-title');
  const origHTML=card.innerHTML;

  // Build edit form
  const editHTML=`
    <div class="nc-meta">
      <div class="nc-meta-info"><div>${eh(n.author||ME)} · ${fdt(n.date)}</div></div>
    </div>
    <input id="edit-title-${id}" type="text" value="${eh(n.title||'')}" placeholder="Título (opcional, negrita)" style="font-weight:600;margin-bottom:6px">
    <textarea id="edit-txt-${id}">${eh(n.text)}</textarea>
    <div class="nc-edit-actions">
      <button class="btn btn-g btn-sm" onclick="cancelEdit()">Cancelar</button>
      <button class="btn btn-p btn-sm" onclick="saveEdit('${id}')">Guardar</button>
    </div>`;
  card.classList.add('nc-edit');
  card.innerHTML=editHTML;
  const ta=document.getElementById('edit-txt-'+id);
  ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);
}
function saveEdit(id){
  const n=currentLead.notes.find(x=>x.id===id);
  if(!n)return;
  const titleEl=document.getElementById('edit-title-'+id);
  const txtEl=document.getElementById('edit-txt-'+id);
  const newTitle=titleEl.value.trim();
  const newTxt=txtEl.value.trim();
  if(!newTxt&&!newTitle){cancelEdit();return}
  const changed=newTitle!==(n.title||'')||newTxt!==n.text;
  if(changed){
    n.title=newTitle;
    n.text=newTxt;
    n.editedAt=new Date().toISOString();
  }
  renderNotes();
}
function cancelEdit(){renderNotes()}

// ══ TASKS ══
function renderTasks(){
  const tasks=(currentLead.tasks||[]).slice().sort((a,b)=>{
    // Done at bottom
    if(a.done!==b.done)return a.done?1:-1;
    // Else by due date (no-date last)
    if(!a.dueDate)return 1;
    if(!b.dueDate)return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });
  if(!tasks.length){
    document.getElementById('tasksList').innerHTML='<div class="no-tasks">Sin tareas pendientes</div>';
    return;
  }
  document.getElementById('tasksList').innerHTML=tasks.map(taskH).join('');
}
function taskH(t){
  const cls=t.done?'done':taskClass(t);
  return`<div class="ti ${cls}">
    <input type="checkbox" ${t.done?'checked':''} onchange="updTask('${t.id}','done',this.checked)" title="Marcar hecha">
    <input class="ti-text" type="text" value="${eh(t.text)}" oninput="updTask('${t.id}','text',this.value)" placeholder="Descripción">
    <input class="ti-date" type="date" value="${t.dueDate||''}" onchange="updTask('${t.id}','dueDate',this.value)" onclick="this.showPicker&&this.showPicker()">
    <button class="ti-del" onclick="delTask('${t.id}')" title="Eliminar">×</button>
  </div>`;
}
function addTask(){
  const txt=document.getElementById('newTaskText').value.trim();
  const date=document.getElementById('newTaskDate').value||todayStr();
  if(!txt){document.getElementById('newTaskText').focus();return;}
  currentLead.tasks=currentLead.tasks||[];
  currentLead.tasks.push({
    id:uid(),text:txt,dueDate:date,done:false,
    createdAt:new Date().toISOString()
  });
  document.getElementById('newTaskText').value='';
  document.getElementById('newTaskDate').value=todayStr();
  renderTasks();
}
function updTask(id,field,value){
  const t=(currentLead.tasks||[]).find(x=>x.id===id);
  if(t){
    t[field]=value;
    renderTasks();
  }
}
function delTask(id){
  currentLead.tasks=(currentLead.tasks||[]).filter(x=>x.id!==id);
  renderTasks();
}

// ══ COLUMNS CONFIG ══
function openCM(){rCL();om('colsMod')}
function rCL(){
  document.getElementById('clst').innerHTML=columns.map((col,i)=>`
    <div class="ci">
      <input type="color" value="${col.color}" onchange="columns[${i}].color=this.value" title="Color">
      <input type="text" style="flex:1;padding:5px 8px;font-size:12px" value="${eh(col.name)}" oninput="columns[${i}].name=this.value">
      <input type="number" style="width:46px;padding:5px 6px;font-size:12px" value="${col.pct}" min="0" max="100" oninput="columns[${i}].pct=+this.value" title="% prob.">
      <button onclick="rmCol(${i})" style="background:none;border:none;color:var(--muted);font-size:18px;line-height:1;padding:0 3px">×</button>
    </div>`).join('');
}
function addCol(){columns.push({id:uid(),name:'Nueva columna',color:'#6366F1',pct:50});rCL()}
function rmCol(i){
  if(columns.length<=1){alert('Mínimo una columna.');return;}
  const oid=columns[i].id;
  columns.splice(i,1);
  contacts.forEach(c=>{if(c.stage===oid)c.stage=columns[0].id});
  rCL();
}
function saveCols(){save();cm('colsMod');ra();if(currentLead)renderStagePill()}

// ══ WHITE LABEL ══
function applyWhiteLabel(){
  document.title=APP_CONFIG.appTitle||APP_CONFIG.appName||document.title;
  const logo=document.getElementById('appLogo');
  if(logo){
    logo.innerHTML=`${eh(APP_CONFIG.logoText||'CRM')}<em>${eh(APP_CONFIG.logoAccent||'·')}</em>`;
    logo.title=APP_CONFIG.ownerLabel||APP_CONFIG.appName||'';
  }
}

// ══ KEYBOARD / CLICK-OUTSIDE ══
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    // close stage menu first
    const sm=document.getElementById('stageMenu');
    if(sm&&!sm.classList.contains('hid')){sm.classList.add('hid');return;}
    // close confirm if open
    const cd=document.getElementById('confirmDialog');
    if(!cd.classList.contains('hid')){cm('confirmDialog');return;}
    // close lead page (with dirty check)
    if(!document.getElementById('leadPage').classList.contains('hid')){cancelLead();return;}
    ['colsMod'].forEach(id=>cm(id));
  }
});
document.addEventListener('click',e=>{
  if(!e.target.closest('.stage-pill-wrap')){
    document.getElementById('stageMenu')?.classList.add('hid');
  }
});

// Global: click anywhere on date input → open picker
document.addEventListener('click',e=>{
  if(e.target&&e.target.matches&&e.target.matches('input[type=date]')){
    try{e.target.showPicker&&e.target.showPicker()}catch{}
  }
});

// ══ INIT ══
async function init(){
  applyWhiteLabel();
  await load();
  ra();
}
init();
