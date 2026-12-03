// Пастор — заметки как в Notion: блоки, «/», переключатели, выноски, базы данных, граф
export function makeNotion(X){
const {$,esc,id,list,D,saveQuiet,save,del,toast,draw,upload,fd,today}=X;
const S={page:localStorage.getItem('pr-page')||'',open:JSON.parse(localStorage.getItem('pr-open')||'{}'),q:'',graph:false,slash:null,dbView:{}};
const TYPES=[['p','Текст','¶'],['h1','Заголовок 1','H1'],['h2','Заголовок 2','H2'],['h3','Заголовок 3','H3'],['ul','Маркированный список','•'],['ol','Нумерованный список','1.'],['todo','Задача','☐'],['toggle','Переключатель','▸'],['quote','Цитата','❝'],['callout','Выноска','💡'],['hr','Разделитель','—'],['code','Код','</>'],['page','Страница','📄'],['db','База данных (таблица)','🗃'],['image','Изображение','🖼'],['file','Файл','📎'],['bookmark','Ссылка-закладка','🔗']];
const TXT=new Set(['p','h1','h2','h3','ul','ol','todo','toggle','quote','callout','code']);
const nid=()=>'b'+id();
const pages=()=>list('note');
const pg=i=>D.note.get(i);
const kidsOf=p=>pages().filter(x=>(x.parent||null)===p).sort((a,b)=>(a.order||0)-(b.order||0)||String(a.title).localeCompare(b.title));
// legacy markdown -> blocks
function mdBlocks(md){const out=[];const inl=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*(.+?)\*/g,'<i>$1</i>').replace(/\[\[([^\]]+)\]\]/g,'[[$1]]');
  for(const ln of String(md||'').split('\n')){let m;if(m=ln.match(/^(#{1,3})\s+(.*)/))out.push({t:'h'+m[1].length,html:inl(m[2])});else if(m=ln.match(/^\s*[-*]\s+\[( |x)\]\s*(.*)/i))out.push({t:'todo',checked:m[1]!==' ',html:inl(m[2])});else if(m=ln.match(/^\s*[-*]\s+(.*)/))out.push({t:'ul',html:inl(m[1])});else if(m=ln.match(/^\s*\d+[.)]\s+(.*)/))out.push({t:'ol',html:inl(m[1])});else if(m=ln.match(/^>\s?(.*)/))out.push({t:'quote',html:inl(m[1])});else if(/^---+$/.test(ln))out.push({t:'hr'});else if(ln.trim())out.push({t:'p',html:inl(ln)})}return out}
function norm(p){if(!p.blocks){p.blocks=p.body?mdBlocks(p.body):[];}const fix=a=>a.forEach(b=>{if(!b.id)b.id=nid();if(b.html&&b.html.includes('[['))b.html=b.html.replace(/\[\[([^\]]+)\]\]/g,(m,t)=>{const q=pages().find(z=>z.title.toLowerCase()===t.toLowerCase());return q?`<a data-page="${q.id}">${esc(t)}</a>`:m});if(b.kids)fix(b.kids)});fix(p.blocks);if(!p.blocks.length)p.blocks.push({id:nid(),t:'p',html:''});return p}
function find(arr,bid,par=null){for(let i=0;i<arr.length;i++){const b=arr[i];if(b.id===bid)return{arr,i,b,par};if(b.kids){const r=find(b.kids,bid,b);if(r)return r}}return null}
const cur=()=>{let p=pg(S.page);if(!p){p=kidsOf(null)[0];if(p)S.page=p.id}return p&&norm(p)};
let saveT;function touch(p,soft){p.updatedAt=Date.now();clearTimeout(saveT);saveT=setTimeout(()=>saveQuiet('note',p),soft?700:0)}

/* ---------- ссылки и граф ---------- */
function linksOf(p){const s=new Set();const walk=a=>(a||[]).forEach(b=>{if((b.t==='page'||b.t==='link'||b.t==='db')&&b.page)s.add(b.page);String(b.html||'').replace(/data-page="([^"]+)"/g,(m,x)=>{s.add(x)}).replace(/\[\[([^\]]+)\]\]/g,(m,t)=>{const q=pages().find(z=>z.title.toLowerCase()===t.toLowerCase());if(q)s.add(q.id)});if(b.kids)walk(b.kids)});walk(p.blocks||mdBlocks(p.body));return[...s].map(x=>pages().find(z=>z.id===x||z.nid===x)?.id).filter(Boolean)}
function graph(){const cv=$('#prG');if(!cv)return;const W=cv.parentElement.clientWidth,H=Math.max(480,innerHeight-200);const dpr=devicePixelRatio||1;cv.width=W*dpr;cv.height=H*dpr;cv.style.width=W+'px';cv.style.height=H+'px';const c=cv.getContext('2d');c.scale(dpr,dpr);
  const ns=pages().map(n=>({n,x:W/2+(Math.random()-.5)*W*.8,y:H/2+(Math.random()-.5)*H*.8,vx:0,vy:0}));const by=new Map(ns.map(o=>[o.n.id,o]));const es=[];ns.forEach(o=>{linksOf(o.n).forEach(l=>{const t=by.get(l);if(t&&t!==o)es.push([o,t])});const p=by.get(o.n.parent);if(p)es.push([o,p])});
  const deg=new Map();es.forEach(([a,b])=>{deg.set(a,(deg.get(a)||0)+1);deg.set(b,(deg.get(b)||0)+1)});
  const cs=getComputedStyle(document.documentElement);const fg=cs.getPropertyValue('--pfg'),ac=cs.getPropertyValue('--pac'),ln=cs.getPropertyValue('--pln');let k=0,hover=null,scale=1,ox=0,oy=0;const N=ns.length,rep=N>300?600:1800;
  function tick(){for(let it=0;it<2;it++){if(k<180){for(let i=0;i<N;i++){const a=ns[i];for(let j=i+1;j<N;j++){const b=ns[j];const dx=a.x-b.x,dy=a.y-b.y,d2=dx*dx+dy*dy+1;if(d2>90000)continue;const f=rep/d2,d=Math.sqrt(d2);a.vx+=dx/d*f;a.vy+=dy/d*f;b.vx-=dx/d*f;b.vy-=dy/d*f}}for(const[a,b]of es){const dx=b.x-a.x,dy=b.y-a.y;a.vx+=dx*.006;a.vy+=dy*.006;b.vx-=dx*.006;b.vy-=dy*.006}for(const o of ns){o.vx+=(W/2-o.x)*.003;o.vy+=(H/2-o.y)*.003;o.x+=Math.max(-20,Math.min(20,o.vx*.5));o.y+=Math.max(-20,Math.min(20,o.vy*.5));o.vx*=.55;o.vy*=.55}}}
    c.setTransform(dpr*scale,0,0,dpr*scale,dpr*ox,dpr*oy);c.clearRect(-ox/scale,-oy/scale,W/scale,H/scale);c.strokeStyle=ln;c.lineWidth=1/scale;es.forEach(([a,b])=>{c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()});
    ns.forEach(o=>{const d=deg.get(o)||0;c.fillStyle=o===hover?fg:ac;c.beginPath();c.arc(o.x,o.y,3+Math.min(12,d*.8),0,7);c.fill();if(d>3||o===hover||N<80){c.fillStyle=fg;c.font=`${12/scale}px system-ui`;c.fillText((o.n.icon||'')+' '+o.n.title.slice(0,30),o.x+8,o.y+4)}});k++;if($('#prG')===cv)requestAnimationFrame(tick)}
  tick();const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left-ox)/scale,(e.clientY-r.top-oy)/scale]};
  cv.onmousemove=e=>{const[x,y]=pt(e);hover=ns.find(o=>Math.hypot(o.x-x,o.y-y)<10)||null;cv.style.cursor=hover?'pointer':'grab'};
  cv.onclick=e=>{if(hover){S.page=hover.n.id;S.graph=false;draw()}};
  cv.onwheel=e=>{e.preventDefault();const f=e.deltaY<0?1.1:.9;const r=cv.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;ox=mx-(mx-ox)*f;oy=my-(my-oy)*f;scale*=f};
  let drag=null;cv.onpointerdown=e=>{drag=[e.clientX-ox,e.clientY-oy]};cv.onpointermove=e=>{if(drag&&e.buttons){ox=e.clientX-drag[0];oy=e.clientY-drag[1]}};cv.onpointerup=()=>drag=null}

/* ---------- отрисовка блоков ---------- */
function blockHTML(b,num){const ce=`contenteditable="true" spellcheck="true" data-ph="${b.t==='p'?'Введите «/» для команд':''}"`;let inner='';
  switch(b.t){
  case 'hr':inner='<hr>';break;
  case 'page':case 'link':{const p=pg(b.page)||pages().find(x=>x.nid===b.page);inner=`<a class="nPageLink" data-open="${p?p.id:''}">${esc(p?.icon||'📄')} <u>${esc(p?.title||b.text||'Страница')}</u></a>`;break}
  case 'db':{const p=pg(b.page)||pages().find(x=>x.nid===b.page);inner=p?dbHTML(norm(p),true):`<div class="mu">База</div>`;break}
  case 'image':inner=b.src&&/^https?:/.test(b.src)&&!/amazonaws|notion/.test(b.src)?`<img src="${esc(b.src)}" loading="lazy">${b.cap?`<div class="nCap">${b.cap}</div>`:''}`:`<div class="nFile">🖼 ${esc(b.name||'Изображение')} ${b.link?`<a href="${esc(b.link)}" target="_blank">открыть</a>`:'<span class="mu">(осталось в Notion)</span>'}</div>`;break;
  case 'file':inner=`<div class="nFile">📎 ${b.link?`<a href="${esc(b.link)}" target="_blank">${esc(b.name||'Файл')}</a>`:esc(b.name||'Файл')+' <span class="mu">(осталось в Notion)</span>'}</div>`;break;
  case 'bookmark':inner=`<a class="nBm" href="${esc(b.url)}" target="_blank">🔗 ${esc(b.text||b.url)}</a>`;break;
  case 'table':inner=`<table class="nTbl">${(b.rows||[]).map((r,i)=>`<tr>${(r.c||r).map((c,j)=>`<${b.head&&i===0?'th':'td'} contenteditable="true" data-cell="${i}|${j}">${c}</${b.head&&i===0?'th':'td'}>`).join('')}</tr>`).join('')}</table>`;break;
  case 'todo':inner=`<span class="nChk ${b.checked?'on':''}" data-chk>${b.checked?'✓':''}</span><div class="nTx ${b.checked?'done':''}" ${ce}>${b.html||''}</div>`;break;
  case 'toggle':inner=`<span class="nTg ${b.open?'on':''}" data-tg>▸</span><div class="nTx" ${ce}>${b.html||''}</div>`;break;
  case 'callout':inner=`<span class="nCi" data-ci>${esc(b.icon||'💡')}</span><div class="nTx" ${ce}>${b.html||''}</div>`;break;
  case 'ul':inner=`<span class="nMk">•</span><div class="nTx" ${ce}>${b.html||''}</div>`;break;
  case 'ol':inner=`<span class="nMk">${num}.</span><div class="nTx" ${ce}>${b.html||''}</div>`;break;
  case 'code':inner=`<pre class="nTx" ${ce}>${b.html||''}</pre>`;break;
  default:inner=`<div class="nTx" ${ce}>${b.html||''}</div>`}
  const showKids=b.kids&&b.kids.length&&(b.t!=='toggle'||b.open);
  return`<div class="nB t-${b.t}" data-b="${b.id}" draggable="false"><span class="nH" data-handle draggable="true" title="Перетащить / меню">⋮⋮</span><div class="nIn">${inner}${showKids||(b.t==='toggle'&&b.open)?`<div class="nKids">${blocksHTML(b.kids||[])}${b.t==='toggle'&&!(b.kids||[]).length?`<div class="mu nEmpty" data-addkid="${b.id}">Пусто. Нажми, чтобы добавить блок</div>`:''}</div>`:''}</div></div>`}
function blocksHTML(arr){let n=0;return arr.map(b=>{n=b.t==='ol'?n+1:0;return blockHTML(b,n)}).join('')}

/* ---------- базы данных ---------- */
function rowsOf(db){return pages().filter(x=>x.parent===db.id).sort((a,b)=>(a.order||0)-(b.order||0))}
function dbHTML(db,inline){const sch=(db.db?.schema||[]).filter(s=>s.type!=='title');const rows=rowsOf(db);const v=S.dbView[db.id]||'table';const grp=sch.find(s=>s.type==='select'||s.type==='status'||s.type==='multi_select');
  const head=`<div class="nDbHead">${inline?`<a data-open="${db.id}"><b>${esc(db.icon||'🗃')} ${esc(db.title)}</b></a>`:''}<div class="prTabs sm"><button class="${v==='table'?'on':''}" data-dbv="${db.id}|table">Таблица</button>${grp?`<button class="${v==='board'?'on':''}" data-dbv="${db.id}|board">Доска</button>`:''}<button class="${v==='list'?'on':''}" data-dbv="${db.id}|list">Список</button></div></div>`;
  if(v==='board'&&grp){const opts=[...new Set([...(grp.options||[]),...rows.map(r=>(r.props||{})[grp.name]).filter(Boolean)])];const col=o=>`<div class="nCol"><h4>${esc(o||'Без значения')}</h4>${rows.filter(r=>((r.props||{})[grp.name]||'')===o).map(r=>`<div class="nCard" data-open="${r.id}">${esc(r.icon||'')} ${esc(r.title||'Без названия')}</div>`).join('')}<button class="nAddRow" data-addrow="${db.id}" data-pv="${esc(grp.name)}|${esc(o)}">+ Новая</button></div>`;return head+`<div class="nBoard">${opts.map(col).join('')}${col('')}</div>`}
  if(v==='list')return head+rows.map(r=>`<div class="nListRow" data-open="${r.id}">${esc(r.icon||'📄')} ${esc(r.title||'Без названия')}<span class="mu">${esc(Object.values(r.props||{}).slice(0,2).join(' · '))}</span></div>`).join('')+`<button class="nAddRow" data-addrow="${db.id}">+ Новая</button>`;
  return head+`<div class="nDbWrap"><table class="nDb"><thead><tr><th>Название</th>${sch.map(s=>`<th>${esc(s.name)}</th>`).join('')}<th><button class="nPlus" data-addprop="${db.id}" title="Новое свойство">+</button></th></tr></thead><tbody>${rows.map(r=>`<tr><td><a data-open="${r.id}">${esc(r.icon||'')} ${esc(r.title||'Без названия')}</a></td>${sch.map(s=>`<td><input data-prop="${r.id}|${esc(s.name)}" value="${esc((r.props||{})[s.name]||'')}" ${s.options&&s.options.length?`list="dl_${db.id}_${esc(s.name).replace(/\W/g,'')}"`:''}></td>`).join('')}<td></td></tr>`).join('')}</tbody></table>${sch.filter(s=>s.options&&s.options.length).map(s=>`<datalist id="dl_${db.id}_${esc(s.name).replace(/\W/g,'')}">${s.options.map(o=>`<option value="${esc(o)}">`).join('')}</datalist>`).join('')}</div><button class="nAddRow" data-addrow="${db.id}">+ Новая запись</button>`}

/* ---------- экран ---------- */
function tree(p,d){return kidsOf(p).filter(x=>!x.isRow).map(x=>{const k=kidsOf(x.id).filter(z=>!isRow(z));const o=S.open[x.id];return`<div class="nTr ${x.id===S.page?'on':''}" style="padding-left:${4+d*14}px"><button class="nArr ${k.length?'':'void'} ${o?'on':''}" data-tw="${x.id}">▸</button><button class="nTl" data-open="${x.id}">${esc(x.icon||(x.db?'🗃':'📄'))} ${esc(x.title||'Без названия')}</button><button class="nAddK" data-newsub="${x.id}" title="Подстраница">+</button></div>${o&&k.length?tree(x.id,d+1):''}`}).join('')}
const isRow=p=>{const par=pg(p.parent);return !!(par&&par.db)};
function crumbs(p){const a=[];let x=p;while(x){a.unshift(x);x=pg(x.parent)}return a.map(x=>`<button data-open="${x.id}">${esc(x.icon||'')} ${esc(x.title||'Без названия')}</button>`).join('<span>/</span>')}
function view(){const p=cur();const q=S.q.toLowerCase();
  const found=q?pages().filter(x=>(x.title+' '+JSON.stringify(x.blocks||x.body||'')).toLowerCase().includes(q)).slice(0,80):null;
  const fav=pages().filter(x=>x.fav);
  const side=`<aside class="nSide"><input class="prIn" placeholder="🔎 Поиск по всем страницам" data-nq value="${esc(S.q)}"><div class="nSideBtns"><button class="prBtn sm" data-newsub="">+ Страница</button><button class="prBtn sm ghost" data-graph>${S.graph?'📄 Страницы':'🕸 Граф'}</button><select class="prIn sm" data-tpl2><option value="">Шаблон…</option>${Object.keys(X.TPL).map(k=>`<option>${k}</option>`).join('')}</select></div>
   ${found?found.map(x=>`<button class="nTl" data-open="${x.id}">${esc(x.icon||'📄')} ${esc(x.title)}</button>`).join('')||'<p class="mu">Ничего</p>':`${fav.length?`<div class="nSec">Избранное</div>${fav.map(x=>`<button class="nTl" data-open="${x.id}">${esc(x.icon||'📄')} ${esc(x.title)}</button>`).join('')}`:''}<div class="nSec">Страницы · ${pages().length}</div>${tree(null,0)}`}</aside>`;
  if(S.graph)return`<div class="nWrap">${side}<div class="nMain"><div class="prGraph"><canvas id="prG"></canvas></div><p class="mu small">Колесо — масштаб, тяни — двигать, клик по точке — открыть.</p></div></div>`;
  if(!p)return`<div class="nWrap">${side}<div class="nMain"><p>Создай первую страницу</p></div></div>`;
  const back=pages().filter(x=>x.id!==p.id&&x.id!==p.parent&&linksOf(x).includes(p.id));
  const props=p.props&&Object.keys(p.props).length||isRow(p);const sch=isRow(p)?(pg(p.parent).db.schema||[]).filter(s=>s.type!=='title'):[];
  return`<div class="nWrap ${S.side?'side':''}">${side}<div class="nMain"><div class="nCrumbs"><button class="nSideT" data-sidet>☰</button>${crumbs(p)}<span class="nTop"><button class="ic" data-fav title="В избранное">${p.fav?'★':'☆'}</button><button class="ic" data-pmenu title="Ещё">⋯</button></span></div>
   ${p.cover?`<div class="nCover" style="background:${/^https?:/.test(p.cover)&&!/notion|amazonaws/.test(p.cover)?`url('${esc(p.cover)}') center/cover`:'linear-gradient(120deg,var(--pac),color-mix(in srgb,var(--pac) 30%,#fff))'}"></div>`:''}
   <article class="nPage ${X.cfg().wide?'wide':''}" id="prEditor"><div class="nIcon" data-icon>${esc(p.icon||'📄')}</div><div class="nAddMeta"><button data-cover>Обложка</button><button data-iconpick>Иконка</button></div>
   <h1 class="nTitle" contenteditable="true" data-title data-ph="Без названия">${esc(p.title||'')}</h1>
   ${props?`<div class="nProps">${(sch.length?sch.map(s=>s.name):Object.keys(p.props)).map(k=>`<label><span>${esc(k)}</span><input data-prop="${p.id}|${esc(k)}" value="${esc((p.props||{})[k]||'')}"></label>`).join('')}</div>`:''}
   ${p.db?dbHTML(p,false):''}
   <div class="nBlocks" data-root>${p.db?'':blocksHTML(p.blocks)}</div>
   ${p.db?'':`<div class="nAfter" data-after></div>`}
   ${(p.files||[]).length?`<div class="prFiles">${p.files.map(f=>`<a href="${esc(f.link)}" target="_blank">📎 ${esc(f.name)}</a>`).join('')}</div>`:''}
   <div class="nBackl"><h3>Обратные ссылки · ${back.length}</h3>${back.map(x=>`<button class="nTl" data-open="${x.id}">↩ ${esc(x.icon||'')} ${esc(x.title)}</button>`).join('')}</div></article></div></div>`}

/* ---------- редактирование ---------- */
const blkEl=el=>el&&el.closest('[data-b]');
const bOf=el=>{const e=blkEl(el);const p=cur();return e&&p?find(p.blocks,e.dataset.b):null};
function caretAtStart(el){const s=getSelection();if(!s.rangeCount)return false;const r=s.getRangeAt(0).cloneRange();r.selectNodeContents(el);r.setEnd(s.getRangeAt(0).startContainer,s.getRangeAt(0).startOffset);return r.toString().length===0}
function focusB(bid,end=true){const e=document.querySelector(`[data-b="${bid}"] .nTx`);if(!e)return;e.focus();const r=document.createRange();r.selectNodeContents(e);r.collapse(!end?true:false);const s=getSelection();s.removeAllRanges();s.addRange(r)}
function rerender(focus,end){const p=cur();const root=$('[data-root]');if(!root)return draw();root.innerHTML=blocksHTML(p.blocks);if(focus)focusB(focus,end)}
function splitHTML(el){const s=getSelection();const r=s.getRangeAt(0);const a=document.createRange();a.selectNodeContents(el);a.setEnd(r.startContainer,r.startOffset);const b=document.createRange();b.selectNodeContents(el);b.setStart(r.endContainer,r.endOffset);const d1=document.createElement('div');d1.appendChild(a.cloneContents());const d2=document.createElement('div');d2.appendChild(b.cloneContents());return[d1.innerHTML,d2.innerHTML]}
function onKey(e){const tx=e.target.closest('.nTx');if(e.target.matches('[data-title]')){if(e.key==='Enter'){e.preventDefault();const p=cur();focusB(p.blocks[0]?.id,false)}return}
  if(!tx)return;const f=bOf(tx);if(!f)return;const p=cur();const{arr,i,b,par}=f;
  if(S.slash&&['ArrowDown','ArrowUp','Enter','Escape'].includes(e.key)){e.preventDefault();slashKey(e.key);return}
  if(e.key==='Enter'&&!e.shiftKey&&b.t!=='code'){e.preventDefault();
    if(!tx.textContent.trim()&&['ul','ol','todo','quote','callout','toggle'].includes(b.t)){if(par&&par.t!=='toggle'&&par.t!=='callout'){outdent(f);return}b.t='p';b.html='';touch(p);rerender(b.id);return}
    const[h1,h2]=splitHTML(tx);b.html=h1;const nb={id:nid(),t:['ul','ol','todo'].includes(b.t)?b.t:'p',html:h2};if(b.t==='toggle'&&b.open){(b.kids=b.kids||[]).unshift(nb)}else arr.splice(i+1,0,nb);touch(p);rerender(nb.id,false);return}
  if(e.key==='Backspace'&&caretAtStart(tx)&&!getSelection().toString()){
    if(b.t!=='p'){e.preventDefault();b.t='p';touch(p);rerender(b.id,false);return}
    if(par&&!['toggle','callout'].includes(par.t)){e.preventDefault();outdent(f);return}
    e.preventDefault();const prev=prevText(p.blocks,b.id);if(!prev){if(!tx.textContent&&p.blocks.length>1){arr.splice(i,1);touch(p);rerender()}return}
    const len=prev.html||'';prev.html=len+tx.innerHTML;if(b.kids)(prev.kids=prev.kids||[]).push(...b.kids);arr.splice(i,1);touch(p);rerender();placeAfter(prev.id,len);return}
  if(e.key==='Tab'){e.preventDefault();if(e.shiftKey)outdent(f);else if(i>0){const pv=arr[i-1];arr.splice(i,1);(pv.kids=pv.kids||[]).push(b);if(pv.t==='toggle')pv.open=true;touch(p);rerender(b.id)}return}
  if(e.key==='ArrowUp'&&caretAtStart(tx)){const pv=prevText(p.blocks,b.id);if(pv){e.preventDefault();focusB(pv.id)}}
  if(e.key==='ArrowDown'){const s=getSelection();const r=s.rangeCount&&s.getRangeAt(0);const all=[...document.querySelectorAll('[data-root] .nTx')];const k=all.indexOf(tx);if(r){const end=document.createRange();end.selectNodeContents(tx);end.setStart(r.endContainer,r.endOffset);if(!end.toString().length&&all[k+1]){e.preventDefault();all[k+1].focus()}}}
  if((e.metaKey||e.ctrlKey)&&['b','i','u'].includes(e.key)){e.preventDefault();document.execCommand({b:'bold',i:'italic',u:'underline'}[e.key])}
  if((e.metaKey||e.ctrlKey)&&e.key==='k'){e.preventDefault();const u=prompt('Ссылка');if(u)document.execCommand('createLink',false,u)}}
function outdent(f){const p=cur();const{arr,i,b,par}=f;if(!par){b.t='p';touch(p);rerender(b.id);return}const pf=find(p.blocks,par.id);arr.splice(i,1);const rest=arr.splice(i);if(rest.length)(b.kids=b.kids||[]).push(...rest);pf.arr.splice(pf.i+1,0,b);touch(p);rerender(b.id,false)}
function prevText(blocks,bid){const flat=[];const w=a=>a.forEach(x=>{flat.push(x);if(x.kids&&(x.t!=='toggle'||x.open))w(x.kids)});w(blocks);const k=flat.findIndex(x=>x.id===bid);for(let j=k-1;j>=0;j--)if(TXT.has(flat[j].t))return flat[j];return null}
function placeAfter(bid,html){(()=>{const e=document.querySelector(`[data-b="${bid}"] .nTx`);if(!e)return;e.focus();const d=document.createElement('div');d.innerHTML=html;const n=d.textContent.length;let c=0;const walk=nd=>{for(const ch of nd.childNodes){if(ch.nodeType===3){if(c+ch.length>=n){const r=document.createRange();r.setStart(ch,n-c);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);return true}c+=ch.length}else if(walk(ch))return true}return false};if(!walk(e)){const r=document.createRange();r.selectNodeContents(e);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}})()}
function onInput(e){const t=e.target;const p=cur();if(!p)return;
  if(t.matches('[data-title]')){p.title=t.textContent;touch(p,true);const n=document.querySelector(`.nTr.on .nTl`);if(n)n.textContent=(p.icon||'📄')+' '+p.title;return}
  if(t.matches('[data-cell]')){const f=bOf(t);const[i,j]=t.dataset.cell.split('|').map(Number);(f.b.rows[i].c||f.b.rows[i])[j]=t.innerHTML;touch(p,true);return}
  const tx=t.closest('.nTx');if(!tx)return;const f=bOf(tx);if(!f)return;const b=f.b;b.html=tx.innerHTML==='<br>'?'':tx.innerHTML;
  const txt=tx.textContent;const sh={'# ':'h1','## ':'h2','### ':'h3','- ':'ul','* ':'ul','1. ':'ol','[] ':'todo','[ ] ':'todo','> ':'quote','| ':'toggle','``` ':'code','! ':'callout'};
  if(TXT.has(b.t)&&b.t!=='code'){for(const[k,v]of Object.entries(sh))if(txt===k.replace(/ $/,' ')||txt===k){b.t=v;b.html='';if(v==='callout')b.icon='💡';touch(p);rerender(b.id);return}if(txt==='---'){b.t='hr';const nb={id:nid(),t:'p',html:''};f.arr.splice(f.i+1,0,nb);touch(p);rerender(nb.id);return}}
  if(txt.endsWith('/')&&(txt==='/'||/\s\/$/.test(txt)))openSlash(tx,b);else if(S.slash){const m=txt.slice(S.slash.start).match(/^\/([^\s/]*)$/);if(m){S.slash.q=m[1];drawSlash()}else closeSlash()}
  touch(p,true)}
/* меню «/» */
function openSlash(tx,b){const r=tx.getBoundingClientRect();S.slash={bid:b.id,start:tx.textContent.length-1,q:'',sel:0,x:r.left,y:r.bottom};drawSlash()}
function slashItems(){const q=(S.slash.q||'').toLowerCase();return TYPES.filter(([k,l])=>!q||l.toLowerCase().includes(q)||k.includes(q))}
function drawSlash(){let m=$('#nSlash');if(!m){m=document.createElement('div');m.id='nSlash';document.body.appendChild(m);m.addEventListener('mousedown',e=>{e.preventDefault();const it=e.target.closest('[data-st]');if(it)applySlash(it.dataset.st)})}const its=slashItems();if(!its.length){closeSlash();return}S.slash.sel=Math.min(S.slash.sel,its.length-1);
  m.style.left=Math.min(S.slash.x,innerWidth-270)+'px';m.style.top=Math.min(S.slash.y+4,innerHeight-330)+'px';m.innerHTML=`<div class="mu small">Блоки</div>`+its.map(([k,l,i],j)=>`<div class="nSi ${j===S.slash.sel?'on':''}" data-st="${k}"><span>${i}</span>${l}</div>`).join('');m.hidden=false}
function closeSlash(){S.slash=null;const m=$('#nSlash');if(m)m.hidden=true}
function slashKey(k){const its=slashItems();if(k==='ArrowDown')S.slash.sel=(S.slash.sel+1)%its.length;else if(k==='ArrowUp')S.slash.sel=(S.slash.sel-1+its.length)%its.length;else if(k==='Enter')return applySlash(its[S.slash.sel][0]);else return closeSlash();drawSlash()}
async function applySlash(t){const p=cur();const f=find(p.blocks,S.slash.bid);closeSlash();if(!f)return;const b=f.b;const el=document.querySelector(`[data-b="${b.id}"] .nTx`);const txt=el?el.innerHTML:'';b.html=txt.replace(/\/[^\/]*$/,'');
  if(t==='page'||t==='db'){const np=newPage(p.id,t==='db');b.t=t;b.page=np.id;b.html='';f.arr.splice(f.i+1,0,{id:nid(),t:'p',html:''});touch(p);if(t==='page'){S.page=np.id;draw()}else rerender();return}
  if(t==='image'||t==='file'){const i=document.createElement('input');i.type='file';if(t==='image')i.accept='image/*';i.onchange=async()=>{try{toast('Загружаю на Google Диск…');const r=await upload(i.files[0]);b.t=t;b.name=r.name;b.link=r.webViewLink;if(t==='image')b.src=`https://drive.google.com/thumbnail?id=${r.id}&sz=w1600`;touch(p);rerender()}catch(e){toast(e.message)}};i.click();return}
  if(t==='bookmark'){const u=prompt('Адрес ссылки');if(!u)return;b.t='bookmark';b.url=u;b.text=u;touch(p);rerender();return}
  b.t=t;if(t==='callout')b.icon='💡';if(t==='toggle')b.open=true;if(t==='hr'){f.arr.splice(f.i+1,0,{id:nid(),t:'p',html:''})}touch(p);rerender(b.id)}
function newPage(parent,isDb){const np={id:'n_'+id(),title:isDb?'Новая база':'',icon:isDb?'🗃':'📄',parent,order:Date.now(),blocks:[{id:nid(),t:'p',html:''}],files:[]};if(isDb){np.db={schema:[{name:'Статус',type:'select',options:['Не начато','В работе','Готово']},{name:'Дата',type:'date'}]};np.blocks=[]}save('note',np);S.open[parent]=true;return np}
/* перетаскивание блоков */
let dragId=null;
function onDragStart(e){const h=e.target.closest('[data-handle]');if(!h)return;dragId=blkEl(h).dataset.b;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',dragId)}
function onDragOver(e){if(!dragId)return;const t=blkEl(e.target);document.querySelectorAll('.nDrop').forEach(x=>x.classList.remove('nDrop','nDropT'));if(t&&t.dataset.b!==dragId){e.preventDefault();const r=t.getBoundingClientRect();t.classList.add('nDrop');if(e.clientY<r.top+r.height/2)t.classList.add('nDropT')}}
function onDrop(e){if(!dragId)return;e.preventDefault();const t=blkEl(e.target);document.querySelectorAll('.nDrop').forEach(x=>x.classList.remove('nDrop','nDropT'));const p=cur();if(!t||t.dataset.b===dragId){dragId=null;return}const src=find(p.blocks,dragId);if(!src||find(src.b.kids||[],t.dataset.b)){dragId=null;return}const r=t.getBoundingClientRect();const top=e.clientY<r.top+r.height/2;src.arr.splice(src.i,1);const dst=find(p.blocks,t.dataset.b);dst.arr.splice(dst.i+(top?0:1),0,src.b);dragId=null;touch(p);rerender()}
/* меню блока */
function blockMenu(h){const f=bOf(h);if(!f)return;const r=h.getBoundingClientRect();let m=$('#nMenu');if(!m){m=document.createElement('div');m.id='nMenu';document.body.appendChild(m)}m.style.left=r.right+'px';m.style.top=r.top+'px';m.hidden=false;
  m.innerHTML=`<div class="nSi" data-bm="del">🗑 Удалить</div><div class="nSi" data-bm="dup">⧉ Дублировать</div><div class="nSi" data-bm="add">＋ Блок ниже</div><div class="mu small">Превратить в</div>${TYPES.filter(t=>TXT.has(t[0])).map(([k,l,i])=>`<div class="nSi" data-bm="t:${k}"><span>${i}</span>${l}</div>`).join('')}`;
  m.onclick=e=>{const it=e.target.closest('[data-bm]');if(!it)return;const p=cur();const a=it.dataset.bm;if(a==='del')f.arr.splice(f.i,1);else if(a==='dup'){const c=JSON.parse(JSON.stringify(f.b));const re=x=>{x.id=nid();(x.kids||[]).forEach(re)};re(c);f.arr.splice(f.i+1,0,c)}else if(a==='add'){f.arr.splice(f.i+1,0,{id:nid(),t:'p',html:''})}else{f.b.t=a.slice(2);if(f.b.t==='callout')f.b.icon=f.b.icon||'💡'}if(!p.blocks.length)p.blocks.push({id:nid(),t:'p',html:''});m.hidden=true;touch(p);rerender(a==='add'?f.arr[f.i+1].id:null)};
  setTimeout(()=>document.addEventListener('click',function c(ev){if(!m.contains(ev.target)){m.hidden=true;document.removeEventListener('click',c)}}),0)}
/* выделение — панель форматирования */
document.addEventListener('selectionchange',()=>{const s=getSelection();let bar=$('#nFmt');const ok=s.rangeCount&&!s.isCollapsed&&s.anchorNode&&s.anchorNode.parentElement&&s.anchorNode.parentElement.closest('#prEditor .nTx');if(!ok){if(bar)bar.hidden=true;return}if(!bar){bar=document.createElement('div');bar.id='nFmt';bar.innerHTML=['bold|<b>Ж</b>','italic|<i>К</i>','underline|<u>Ч</u>','strikeThrough|<s>З</s>','code|&lt;/&gt;','link|🔗','mark|🖍'].map(x=>{const[c,l]=x.split('|');return`<button data-fc="${c}">${l}</button>`}).join('');document.body.appendChild(bar);bar.addEventListener('mousedown',e=>{e.preventDefault();const c=e.target.closest('[data-fc]')?.dataset.fc;if(!c)return;if(c==='link'){const u=prompt('Ссылка');if(u)document.execCommand('createLink',false,u)}else if(c==='code'||c==='mark'){const r=getSelection().getRangeAt(0);const w=document.createElement(c);w.appendChild(r.extractContents());r.insertNode(w)}else document.execCommand(c);const tx=getSelection().anchorNode?.parentElement?.closest('.nTx');if(tx)tx.dispatchEvent(new Event('input',{bubbles:true}))})}
  const r=s.getRangeAt(0).getBoundingClientRect();bar.style.left=Math.max(8,r.left)+'px';bar.style.top=(r.top-44)+'px';bar.hidden=false});

/* ---------- клики ---------- */
async function onClick(e){const t=e.target;const p=cur();if(t.closest('[data-sidet]')){S.side=!S.side;draw();return true}
  const d=t.closest('[data-open],[data-tw],[data-newsub],[data-graph],[data-chk],[data-tg],[data-ci],[data-fav],[data-pmenu],[data-icon],[data-iconpick],[data-cover],[data-after],[data-addrow],[data-addprop],[data-dbv],[data-addkid],a[data-page]');if(!d)return false;const ds=d.dataset;
  if(d.matches('a[data-page]')){const q=pages().find(x=>x.id===ds.page||x.nid===ds.page);if(q){S.page=q.id;draw()}return true}
  if(ds.open!==undefined){if(ds.open){S.page=ds.open;S.side=false;S.graph=false;localStorage.setItem('pr-page',S.page);let x=pg(ds.open);while(x&&x.parent){S.open[x.parent]=true;x=pg(x.parent)}localStorage.setItem('pr-open',JSON.stringify(S.open));draw();$('#prMain')?.scrollTo(0,0)}return true}
  if(ds.tw){S.open[ds.tw]=!S.open[ds.tw];localStorage.setItem('pr-open',JSON.stringify(S.open));draw();return true}
  if(ds.newsub!==undefined){const np=newPage(ds.newsub||null);S.page=np.id;draw();requestAnimationFrame(()=>$('[data-title]')?.focus());return true}
  if(d.matches('[data-graph]')){S.graph=!S.graph;draw();if(S.graph)graph();return true}
  if(d.matches('[data-chk]')){const f=bOf(d);f.b.checked=!f.b.checked;touch(p);rerender();return true}
  if(d.matches('[data-tg]')){const f=bOf(d);f.b.open=!f.b.open;touch(p);rerender();return true}
  if(d.matches('[data-ci]')){const f=bOf(d);const v=prompt('Эмодзи для выноски',f.b.icon);if(v){f.b.icon=v;touch(p);rerender()}return true}
  if(d.matches('[data-addkid]')){const f=find(p.blocks,ds.addkid);const nb={id:nid(),t:'p',html:''};(f.b.kids=f.b.kids||[]).push(nb);touch(p);rerender(nb.id);return true}
  if(d.matches('[data-fav]')){p.fav=!p.fav;save('note',p);return true}
  if(d.matches('[data-icon],[data-iconpick]')){const v=prompt('Эмодзи-иконка страницы',p.icon||'📄');if(v!=null){p.icon=v;save('note',p)}return true}
  if(d.matches('[data-cover]')){const v=prompt('Обложка: адрес картинки (или пусто — цветная)',p.cover&&/^https?:/.test(p.cover)?p.cover:'');if(v!==null){p.cover=v||'color';save('note',p)}return true}
  if(d.matches('[data-after]')){const last=p.blocks[p.blocks.length-1];if(last&&last.t==='p'&&!last.html){focusB(last.id);return true}const nb={id:nid(),t:'p',html:''};p.blocks.push(nb);touch(p);rerender(nb.id);return true}
  if(ds.addrow){const db=pg(ds.addrow);const r=newPage(db.id);r.props={};if(ds.pv){const[k,v]=ds.pv.split('|');if(v)r.props[k]=v}save('note',r);S.page=r.id;draw();return true}
  if(ds.addprop){const db=pg(ds.addprop);const n=prompt('Название свойства');if(n){db.db.schema.push({name:n,type:'text'});save('note',db)}return true}
  if(ds.dbv){const[i,v]=ds.dbv.split('|');S.dbView[i]=v;draw();return true}
  if(d.matches('[data-pmenu]')){const a=prompt('Действие: 1 — удалить страницу, 2 — экспорт .md, 3 — переместить (название новой родительской страницы), 4 — широкая страница');
    if(a==='1'){if(confirm('Удалить «'+p.title+'» и её подстраницы?')){const rm=x=>{kidsOf(x.id).forEach(rm);del('note',x)};rm(p);S.page=p.parent||'';draw()}}
    else if(a==='2'){const md=toMd(p.blocks);const el=document.createElement('a');el.href=URL.createObjectURL(new Blob([`# ${p.title}\n\n${md}`],{type:'text/markdown'}));el.download=(p.title||'page')+'.md';el.click()}
    else if(a==='3'){const n=prompt('Название страницы-родителя (пусто — в корень)');const q=n?pages().find(x=>x.title.toLowerCase()===n.toLowerCase()):null;if(n&&!q)toast('Не нашёл такую страницу');else{p.parent=q?q.id:null;save('note',p)}}
    else if(a==='4'){X.cfg().wide=!X.cfg().wide;X.saveCfg()}return true}
  return false}
function toMd(arr,ind=''){const h=x=>{const d=document.createElement('div');d.innerHTML=x||'';d.querySelectorAll('b').forEach(e=>e.replaceWith('**'+e.textContent+'**'));d.querySelectorAll('i').forEach(e=>e.replaceWith('*'+e.textContent+'*'));d.querySelectorAll('a[href]').forEach(e=>e.replaceWith(`[${e.textContent}](${e.getAttribute('href')})`));return d.textContent};let n=0;
  return arr.map(b=>{n=b.t==='ol'?n+1:0;const t=h(b.html);const line={h1:'# ',h2:'## ',h3:'### ',ul:'- ',ol:n+'. ',todo:b.checked?'- [x] ':'- [ ] ',quote:'> ',callout:'> '+(b.icon||'')+' ',toggle:'- '}[b.t]||'';let s=b.t==='hr'?'---':b.t==='code'?'```\n'+t+'\n```':(b.t==='page'||b.t==='link'||b.t==='db')?`[[${pg(b.page)?.title||''}]]`:b.t==='table'?(b.rows||[]).map(r=>'| '+(r.c||r).map(h).join(' | ')+' |').join('\n'):ind+line+t;if(b.kids)s+='\n'+toMd(b.kids,ind+'  ');return s}).join('\n')}
function onPropInput(t){if(!t.matches('[data-prop]'))return false;const[rid,k]=t.dataset.prop.split('|');const r=pg(rid);r.props=r.props||{};r.props[k]=t.value;saveQuiet('note',r);return true}
function onTpl(t){if(!t.matches('[data-tpl2]')||!t.value)return false;const np=newPage(S.page&&pg(S.page)&&!pg(S.page).db?S.page:null);np.title=t.value+' — '+fd(today());np.blocks=mdBlocks(X.TPL[t.value]).map(b=>({...b,id:nid()}));save('note',np);S.page=np.id;draw();return true}

/* ---------- импорт из Notion ---------- */
async function importNotion(arr){const map={};arr.forEach(x=>map[x.id]='nt_'+x.id.replace(/-/g,''));let n=0;
  const fixB=a=>(a||[]).map(b=>{const c={...b,id:nid()};if(c.t==='table'&&c.rows&&Array.isArray(c.rows[0]))c.rows=c.rows.map(r=>({c:r}));if(c.page&&map[c.page])c.page=map[c.page];if(c.html)c.html=c.html.replace(/data-page="([^"]+)"/g,(m,x)=>`data-page="${map[x]||x}"`);if(c.kids)c.kids=fixB(c.kids);return c});
  for(const x of arr){if(x.pending)continue;const o={id:map[x.id],nid:x.id,title:x.title||'Без названия',icon:x.icon&&!/^http/.test(x.icon)?x.icon:'',cover:x.cover?'color':'',parent:x.parent?map[x.parent]||null:null,order:n,blocks:fixB(x.blocks),files:[],src:'notion'};if(x.db)o.db=x.db;if(x.props)o.props=x.props;if(x.rows)o.order=n;
    if(x.parent&&arr.find(z=>z.id===x.parent)?.rows){o.order=(arr.find(z=>z.id===x.parent).rows||[]).indexOf(x.id)}
    saveQuiet('note',o,true);n++;if(n%40===0)await new Promise(r=>setTimeout(r,250))}
  toast('Импортировано страниц: '+n);draw();return n}

return{view,graph,onKey,onInput,onClick,onDragStart,onDragOver,onDrop,blockMenu,onPropInput,onTpl,importNotion,S,newPage,editing:()=>!!document.activeElement?.closest?.('#prEditor')}}
