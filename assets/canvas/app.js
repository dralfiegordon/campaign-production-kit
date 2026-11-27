/* Offline view only. Campaign text is inserted as text, never interpreted as HTML. */
'use strict';
const data = window.CAMPAIGN_DATA;
const $ = selector => document.querySelector(selector);
const node = (tag, className, value) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (value !== undefined) n.textContent = String(value);
  return n;
};
const label = value => value.replaceAll('-', ' ');
const audiences = new Map(data.audiences.map(a => [a.id, a]));
const phases = new Map(data.phases.map(p => [p.id, p]));
const assets = new Map(data.assets.map(a => [a.id, a]));
const formatDate = value => new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(value + 'T12:00:00Z'));
const status = value => node('span', 'status ' + value, label(value));
const board = $('#board'), vp = $('#viewport'), reader = $('#reader');
let zoom = 1, listMode = false, drag = null;
const mobile = () => window.matchMedia('(max-width:700px)').matches;
const sections = [
  ['overview','Campaign overview',null], ['audiences','Audience & message',data.audiences.length],
  ['calendar','Campaign calendar',data.assets.length], ['journeys','Message journeys',data.journeys.length],
  ['creative','Creative library',data.assets.filter(a=>a.kind!=='email').length], ['launch','Launch checks',data.checks.length]
];

document.title = data.campaign.name + ' · Campaign canvas';
document.documentElement.style.setProperty('--accent', data.campaign.accent);
$('#brand').textContent = data.campaign.brand;
$('#breadcrumb').textContent = data.campaign.brand + ' / Campaigns / ' + data.campaign.start.slice(0,4);
$('#campaign-title').textContent = data.campaign.name;
$('#summary').textContent = data.campaign.summary;
sections.forEach(([id,title,count],i) => {
  const b = node('button', i===0?'active':'');
  b.append(node('span','',String(i+1).padStart(2,'0')),node('span','',title));
  if(count!==null) b.append(node('strong','',count));
  b.dataset.jump = id;
  b.addEventListener('click',()=>jump(id));
  $('#navigation').append(b);
});

function section(id, title, subtitle) {
  const s = node('section','section'); s.id=id;
  const h = node('div','section-heading');
  h.append(node('span','number',String(sections.findIndex(x=>x[0]===id)+1).padStart(2,'0')),node('h2','',title));
  if(subtitle) h.append(node('p','',subtitle));
  s.append(h); board.append(s); return s;
}
function panel(kicker, title, body, extra='') {
  const p=node('div','panel '+extra);
  p.append(node('span','tiny',kicker),node('h3','',title),node('p','',body)); return p;
}
function empty(parent, message) { parent.append(node('div','empty',message)); }
function concept(a, large=false) {
  if(a.image) {
    const img=node('img','asset-image'); img.src=a.image; img.alt=a.title+' — supplied preview'; img.loading='lazy'; return img;
  }
  const p=node('div','concept tone-'+([...assets.keys()].indexOf(a.id)%5));
  p.append(node('span','concept-kicker',data.campaign.brand),node('h4','',a.headline),node('span','concept-cta',a.cta),node('span','concept-label','CONCEPT PREVIEW'));
  return p;
}
function assetCard(a, compact=false) {
  const b=node('button','asset-card'+(compact?' compact':''));
  b.dataset.asset=a.id;
  b.setAttribute('aria-label',a.title+' · '+a.channel+' · '+label(a.status)+'. Open details.');
  const head=node('div','card-head'); head.append(node('span','',a.channel),status(a.status));
  const body=node('div','card-body');
  body.append(node('h3','',a.title),node('p','',audiences.get(a.audience).name),node('p','',a.format));
  const foot=node('div','card-foot');foot.append(node('span','',a.owner),node('span','',a.version));body.append(foot);
  b.append(head,concept(a),body);b.addEventListener('click',()=>openAsset(a));return b;
}
function openModal(kicker,title,body) {
  $('#reader-label').textContent=kicker;$('#reader-title').textContent=title;
  $('#reader-body').replaceChildren(body);reader.showModal();$('#close-dialog').focus();
}
function detailList(parent, title, values) {
  parent.append(node('h3','detail-label',title));
  if(!values.length){parent.append(node('p','', 'None recorded.'));return;}
  const ul=node('ul','detail-list');values.forEach(v=>ul.append(node('li','',v)));parent.append(ul);
}
function openAsset(a) {
  const grid=node('div','reader-grid'), meta=node('div','reader-meta'), main=node('div','reader-main');
  meta.append(status(a.status));
  const dl=node('dl');
  const fields=[['Audience',audiences.get(a.audience).name],['Phase',phases.get(a.phase).name],['Proposed date',formatDate(a.date)+' · '+data.campaign.timezone],['Owner',a.owner],['Version',a.version],['Format',a.format],['Trigger',a.trigger||'Not recorded'],['Exit / suppression',a.exit||'Not recorded']];
  if(a.status==='approved')fields.push(['Recorded approval',a.reviewer+' · '+a.reviewed_on]);
  fields.forEach(([k,v])=>dl.append(node('dt','',k),node('dd','',v)));meta.append(dl);
  if(a.url){const link=node('a','open-link','Open destination ↗');link.href=a.url;link.target='_blank';link.rel='noopener noreferrer';meta.append(link);}
  meta.append(node('p','notice','Proposed timing only. This canvas does not schedule or publish this asset.'));
  main.append(concept(a,true),node('h3','detail-label','Draft copy'));
  const copy=[a.headline,a.body,'CTA: '+a.cta].join('\n\n');
  const copyButton=node('button','copy-button','Copy draft');
  copyButton.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(copy);copyButton.textContent='Copied';}catch{copyButton.textContent='Select the copy below to copy it';}});
  main.append(copyButton,node('div','copy-block',copy));
  detailList(main,'Evidence / source notes',a.evidence||[]);
  detailList(main,'Dependencies',a.dependencies||[]);
  if(a.notes){main.append(node('h3','detail-label','Production notes'),node('p','copy-block',a.notes));}
  grid.append(meta,main);openModal(a.channel+' / '+a.version,a.title,grid);
}
function openAudience(a) {
  const content=node('div','dialog-content');
  [['Situation',a.need],['Entry rule',a.include],['Exclusions',a.exclude],['Message',a.message],['Desired action',a.action]].forEach(([k,v])=>content.append(node('h3','',k),node('p','',v)));
  openModal('Audience brief',a.name,content);
}

const overview=section('overview','One campaign. A clear plan.','The brief, the desired action and the decisions that keep every channel aligned.');
const og=node('div','overview-grid');
const intro=panel('The objective',data.campaign.name,data.campaign.objective,'overview-intro');
intro.append(node('div','note',formatDate(data.campaign.start)+' — '+formatDate(data.campaign.end)+' · '+data.campaign.timezone));
og.append(intro,panel('Desired action','What should happen?',data.campaign.action),panel('Measurement','What success means',data.campaign.measure),panel(data.campaign.offer?'Offer / terms':'Campaign approach',data.campaign.offer?'The offer, clearly stated':'Value before promotion',data.campaign.offer||'No discount or time-limited offer is defined. The campaign is organised around its audience and intended action.'));
overview.append(og);
const strip=node('div','facts-strip');
[[data.assets.length,'planned deliverables'],[data.audiences.length,'audiences'],[new Set(data.assets.map(a=>a.channel)).size,'channels'],[data.assets.filter(a=>a.status==='blocked').length,'blocked assets']].forEach(([n,s])=>{const p=node('span');p.append(node('strong','',n),' '+s);strip.append(p);});overview.append(strip);
if(data.campaign.note)overview.append(node('div','closing-note',data.campaign.note));

const audienceSection=section('audiences','Audience & message','Different situations deserve different messages. Click a card to inspect entry and exclusion rules.');
const ag=node('div','audience-grid');
data.audiences.forEach(a=>{const b=node('button','audience-card');b.append(node('span','tiny','Audience brief'),node('h3','',a.name),node('p','',a.need),node('p','action-line',a.message));b.addEventListener('click',()=>openAudience(a));ag.append(b);});
audienceSection.append(ag);if(!data.audiences.length)empty(audienceSection,'No audiences defined yet.');

const calendar=section('calendar','Campaign calendar','Proposed publishing dates · '+data.campaign.timezone+' · review the full asset before scheduling.');
const cg=node('div','calendar-grid');
const days=[...new Set([...data.phases.map(p=>p.date),...data.assets.map(a=>a.date)])].sort();
days.forEach(day=>{const col=node('div','day-column');const h=node('div','day-heading');h.append(node('strong','',formatDate(day)),node('span','',data.phases.filter(p=>p.date===day).map(p=>p.name).join(' / ')||'Campaign activity'));col.append(h);const items=data.assets.filter(a=>a.date===day);items.forEach(a=>col.append(assetCard(a,true)));if(!items.length)empty(col,'No deliverables assigned.');cg.append(col);});calendar.append(cg);if(!days.length)empty(calendar,'No campaign dates defined yet.');

const journeys=section('journeys','Message journeys','Each lane has a reason to start, a sequence to follow and a reason to stop.');
data.journeys.forEach(j=>{const a=audiences.get(j.audience);const row=node('div','journey-row'),intro=node('div','journey-intro'),steps=node('div','journey-steps');intro.append(node('span','tiny','Audience journey'),node('h3','',a.name),node('p','',a.message),node('p','',j.steps.length+' planned steps'));j.steps.forEach((id,i)=>{if(i)steps.append(node('span','journey-arrow','→'));steps.append(assetCard(assets.get(id),true));});row.append(intro,steps);journeys.append(row);});if(!data.journeys.length)empty(journeys,'No automated or sequential message journey is required for this campaign.');

const creative=section('creative','Creative library','Preview the message, then inspect the copy, source notes and production dependencies.');
const creativeGrid=node('div','creative-grid');data.assets.filter(a=>a.kind!=='email').forEach(a=>creativeGrid.append(assetCard(a)));creative.append(creativeGrid);if(!creativeGrid.children.length)empty(creative,'No creative assets have been added.');

const launch=section('launch','Ready means reviewed.','Keep ownership and unresolved dependencies visible before anything goes live.');
const checkGrid=node('div','checks-grid');data.checks.forEach(c=>{const p=node('div','panel check-panel'),head=node('div','check-head');head.append(node('span','tiny',c.owner),status(c.status));p.append(head,node('h3','',c.title),node('p','',c.detail));checkGrid.append(p);});launch.append(checkGrid);if(!data.checks.length)empty(launch,'No launch checks recorded.');launch.append(node('p','closing-note','Planning and review only. Approvals recorded here do not activate live channels. Update campaign.json and rebuild to make changes.'));

function resize() {
  if(listMode||mobile())return;
  board.style.transform='scale('+zoom+')';
  $('#sizer').style.width=Math.ceil(board.offsetWidth*zoom+30)+'px';
  $('#sizer').style.height=Math.ceil(board.offsetHeight*zoom+30)+'px';
  $('#zoom-reset').textContent=Math.round(zoom*100)+'%';
}
function setZoom(value, center=true) {
  if(listMode||mobile())return;
  const old=zoom;zoom=Math.min(1.5,Math.max(.04,value));resize();
  if(center){vp.scrollLeft=(vp.scrollLeft+vp.clientWidth/2)*zoom/old-vp.clientWidth/2;vp.scrollTop=(vp.scrollTop+vp.clientHeight/2)*zoom/old-vp.clientHeight/2;}
}
function fitWidth(){setZoom((vp.clientWidth-35)/board.offsetWidth,false);vp.scrollLeft=0;}
function jump(id) {
  if(!listMode&&!mobile())fitWidth();
  const factor=listMode||mobile()?1:zoom;
  vp.scrollTo({left:0,top:Math.max(0,document.getElementById(id).offsetTop*factor-25),behavior:window.matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  document.querySelectorAll('[data-jump]').forEach(b=>b.classList.toggle('active',b.dataset.jump===id));
}
function filter() {
  const q=$('#search').value.toLowerCase().trim(), chosen=$('#status-filter').value;
  const ids=new Set(data.assets.filter(a=>(chosen==='all'||a.status===chosen)&&[a.title,a.channel,a.owner,a.headline,a.body,a.cta,audiences.get(a.audience).name].join(' ').toLowerCase().includes(q)).map(a=>a.id));
  document.querySelectorAll('[data-asset]').forEach(b=>{const match=ids.has(b.dataset.asset);b.classList.toggle('dim',!match);b.tabIndex=match?0:-1;});
  document.body.classList.toggle('filter-active',Boolean(q||chosen!=='all'));
  document.querySelectorAll('.day-column,.journey-row').forEach(group=>group.classList.toggle('no-match',!group.querySelector('[data-asset]:not(.dim)')));
  $('#result-count').textContent=ids.size+' of '+data.assets.length+' deliverables match'+((q||chosen!=='all')?' · Other cards are dimmed in canvas view.':' · Click a card to inspect.');resize();
}
function view(list) {
  listMode=list;document.body.classList.toggle('list-mode',list);
  $('#list-view').classList.toggle('active',list);$('#canvas-view').classList.toggle('active',!list);
  $('#list-view').setAttribute('aria-pressed',String(list));$('#canvas-view').setAttribute('aria-pressed',String(!list));
  $('#fit-width').disabled=list;$('#fit-all').disabled=list;resize();if(!list)fitWidth();vp.scrollTo(0,0);
}
$('#search').addEventListener('input',filter);$('#status-filter').addEventListener('change',filter);
$('#list-view').addEventListener('click',()=>view(true));$('#canvas-view').addEventListener('click',()=>view(false));
$('#toggle-nav').addEventListener('click',()=>{const hidden=document.body.classList.toggle('nav-hidden');$('#toggle-nav').textContent=hidden?'Show sidebar':'Hide sidebar';$('#toggle-nav').setAttribute('aria-expanded',String(!hidden));fitWidth();});
$('#fit-width').addEventListener('click',fitWidth);$('#fit-all').addEventListener('click',()=>{setZoom(Math.min((vp.clientWidth-35)/board.offsetWidth,(vp.clientHeight-35)/board.offsetHeight),false);vp.scrollTo(0,0);});
$('#zoom-in').addEventListener('click',()=>setZoom(zoom+.1));$('#zoom-out').addEventListener('click',()=>setZoom(zoom-.1));$('#zoom-reset').addEventListener('click',()=>setZoom(1));
$('#close-dialog').addEventListener('click',()=>reader.close());reader.addEventListener('click',e=>{if(e.target===reader){const r=reader.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)reader.close();}});
vp.addEventListener('pointerdown',e=>{if(listMode||mobile()||e.button!==0||e.target.closest('button,a,input,select'))return;drag={x:e.clientX,y:e.clientY,left:vp.scrollLeft,top:vp.scrollTop};vp.setPointerCapture(e.pointerId);vp.classList.add('dragging');});
vp.addEventListener('pointermove',e=>{if(drag){vp.scrollLeft=drag.left-(e.clientX-drag.x);vp.scrollTop=drag.top-(e.clientY-drag.y);}});
function stopDrag(){drag=null;vp.classList.remove('dragging');}vp.addEventListener('pointerup',stopDrag);vp.addEventListener('pointercancel',stopDrag);
vp.addEventListener('wheel',e=>{if((e.ctrlKey||e.metaKey)&&!listMode&&!mobile()){e.preventDefault();setZoom(zoom+(e.deltaY>0?-.05:.05));}},{passive:false});
function download(name, type, value){const url=URL.createObjectURL(new Blob([value],{type}));const a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
$('#export-json').addEventListener('click',()=>download('campaign.json','application/json',JSON.stringify(data,null,2)+'\n'));
function csvCell(value){let s=String(value??'');if(/^\s*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
$('#export-csv').addEventListener('click',()=>{const rows=[['Date','Timezone','Title','Channel','Audience','Phase','Owner','Status','Version','CTA','Destination'],...data.assets.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)).map(a=>[a.date,data.campaign.timezone,a.title,a.channel,audiences.get(a.audience).name,phases.get(a.phase).name,a.owner,a.status,a.version,a.cta,a.url||''])];download('calendar.csv','text/csv;charset=utf-8','\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n');});
new ResizeObserver(resize).observe(board);window.addEventListener('resize',()=>{resize();});
filter();fitWidth();
