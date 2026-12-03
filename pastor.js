// Пастор — модуль служения поверх Gradinarian (Singularity внутри)
import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getFirestore,doc,collection,setDoc,deleteDoc,onSnapshot} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import {makeNotion} from './notion.js?v=p6';
const app=getApp(),auth=getAuth(app),fs=getFirestore(app);
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const id=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36);
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>iso(new Date());
const addDays=(s,n)=>{const d=new Date(s+'T00:00');d.setDate(d.getDate()+n);return iso(d)};
const MON=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const MONN=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const WD=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
const fd=s=>{if(!s)return'';const d=new Date(s+'T00:00');return d.getDate()+' '+MON[d.getMonth()]+(d.getFullYear()!==new Date().getFullYear()?' '+d.getFullYear():'')};

/* ---------- данные ---------- */
const KINDS=['note','event','person','community','report','msg'];
const D={note:new Map(),event:new Map(),person:new Map(),community:new Map(),report:new Map(),cfg:null};
let drawT,N=null;let user=null,col=null,cfgRef=null,unsub=[],seeded=false;
const local=!1;
const list=k=>[...D[k].values()].filter(x=>!x.deletedAt);
const timers=new Map();
function save(k,o){o.updatedAt=Date.now();o.kind=k;D[k].set(o.id,o);clearTimeout(timers.get(o.id));timers.set(o.id,setTimeout(()=>{if(col)setDoc(doc(col,o.id),JSON.parse(JSON.stringify(o))).catch(err)},400));draw()}
function saveQuiet(k,o,keepTs){if(!keepTs)o.updatedAt=Date.now();o.updatedAt=o.updatedAt||Date.now();o.kind=k;D[k].set(o.id,o);clearTimeout(timers.get(o.id));const w=()=>col&&setDoc(doc(col,o.id),JSON.parse(JSON.stringify(o))).catch(err);if(keepTs)w();else timers.set(o.id,setTimeout(w,300))}
function del(k,o){o.deletedAt=Date.now();save(k,o)}
let cfgT;function saveCfg(){clearTimeout(cfgT);cfgT=setTimeout(()=>cfgRef&&setDoc(cfgRef,D.cfg).catch(err),400);applyDesign();draw()}
function err(e){console.error(e);toast('Не сохранилось: '+(e.code||e.message))}
function toast(t){let el=$('#prToast');if(!el){el=document.createElement('div');el.id='prToast';document.body.appendChild(el)}el.textContent=t;el.className='on';clearTimeout(el._t);el._t=setTimeout(()=>el.className='',2600)}

const DEPTS=['Совет церкви','Старейшины','Дьяконы и дьякониссы','Секретарь','Казначей','Субботняя школа','Личное служение (миссионерский отдел)','Молодёжное служение','Следопыты','Искатели приключений','Детское служение','Семейное служение','Женское служение','Мужское служение','Служение здоровья','Христианское управление','Издательское служение','Музыкальное служение','Коммуникации и медиа','Образование','Социальное служение (Доркас/ADRA)','Служение людям с инвалидностью','Молитвенное служение'];
const EV_TYPES={service:['Богослужение','#3b82f6'],preach:['🎤 Проповедь','#f59e0b'],visit:['Посещение','#22c55e'],council:['Совет / админ.','#8b5cf6'],youth:['Молодёжь / дети','#ec4899'],evang:['Евангелизация','#ef4444'],other:['Другое','#64748b']};
const REPORT_F=['Цель','Проповеди','Посещения','Библейские беседы','Библейские курсы','Занятия с кандидатами','Занятия с лидерами МГ, СШ и отделами','Занятия с молодёжью и детьми','Советы и админ. деятельность','Членское собрание','Подготовка к служению','Социальная деятельность','Работа на миссионерском поле','Другие служения','Количество часов за день','Km на поле','Дополнительные отметки'];

function defaultCfg(){return{theme:'light',accent:'#2f6b4a',font:'Manrope',size:16,radius:14,density:'normal',noteFont:'Lora',aiProvider:'claude',aiKey:'',aiModel:'',tgWorker:'https://gradinarity.gradinarnick.workers.dev',tgChat:'',gcal:false,seeded:false}}

function seed(){
  const c=[['v1','Вулканешты 1 «Маранафа»'],['v2','Вулканешты 2 «Вефиль»'],['bu','Бурлачены'],['ai','Александр Иоан Куза']];
  c.forEach(([k,n],i)=>save('community',{id:'com_'+k,title:n,order:i,depts:DEPTS.slice(),note:''}));
  const P=[['Иванов Пётр Сергеевич','com_v1',['Старейшины','Совет церкви'],'Старейшина','1998'],['Петрова Анна Ивановна','com_v1',['Субботняя школа','Детское служение'],'Учитель СШ','2005'],['Кара Дмитрий','com_v2',['Молодёжное служение','Следопыты'],'Руководитель молодёжи','2015'],['Георгиева Мария','com_v2',['Казначей'],'Казначей','2001'],['Чебан Илья','com_bu',['Дьяконы и дьякониссы'],'Дьякон','2010'],['Попеску Елена','com_ai',['Женское служение','Социальное служение (Доркас/ADRA)'],'Руководитель','2012']];
  P.forEach(([n,cm,d,r,b],i)=>save('person',{id:'per_'+i,name:n,community:cm,depts:d,role:r,baptized:b,phone:'+373 600 0000'+i,address:'',birthday:'',lastVisit:'',note:'Пример — замени своими данными'}));
  const y=new Date().getFullYear()+(new Date().getMonth()>=10?1:0);
  const E=[[`${y}-01-03`,'Молодёжная евангельская программа (до 09.01)','evang','com_v1','10:00'],[`${y}-01-09`,'За чашкой чая','evang','com_bu','17:00'],[`${y}-01-17`,'Женская встреча за чашкой чая','evang','com_ai','16:00'],[`${y}-01-31`,'Встреча с подростками не из церкви','youth','com_v1','15:00'],[today(),'Проповедь: «Служение, движимое любовью»','preach','com_v1','11:00'],[addDays(today(),2),'Посещение новообращённых','visit','com_v2','18:00'],[addDays(today(),5),'Совет церкви','council','com_v1','19:00']];
  E.forEach(([d,t,ty,cm,tm],i)=>save('event',{id:'ev_'+i,title:t,date:d,time:tm,end:'',type:ty,community:cm,note:'',gid:null}));
  const N=[
   ['n_home','🏠 Главная','Добро пожаловать в «Пастор».\n\n- [[Проповедь — образец]]\n- [[Посещение — образец]]\n- [[План РОСТ 2027]]\n\nПиши [[название]] — появится ссылка и связь на графе. #служение'],
   ['n_ser','Проповедь — образец','# Служение, движимое любовью\n**Текст:** 2Кор. 5:11–15\n**Главная мысль:** подлинное служение рождается из любви Христа.\n\n## План\n1. Любовь Христа объемлет нас\n2. Мы живём уже не для себя\n3. Призыв\n\n> «Ибо любовь Христова объемлет нас»\n\nСвязано: [[План РОСТ 2027]] #проповедь'],
   ['n_vis','Посещение — образец','# Посещение семьи\n- **Кого:** \n- **Дата:** \n- **Нужды:** \n- **Молитва о:** \n- [ ] Отправить текст для чтения\n- [ ] Повторный визит через 2 недели\n\n#посещение'],
   ['n_plan','План РОСТ 2027','# Евангельский план 2027 — Вулканешты 1, 2\n**Цели:** 70% членов в приобретении учеников; 50 учеников Школы Библии; 27 крещений.\n\n## Весь год\n- Духовная подготовка: молитвенное служение 6 раз в неделю\n- Сеяние: газеты, книги, медиаслужение\n- Взращивание: малые группы, Школа Библии\n- Жатва: призыв на каждом богослужении\n\nПроповеди к плану: [[Проповедь — образец]] #план']];
  N.forEach(([i,t,b],k)=>save('note',{id:i,title:t,body:b,parent:null,icon:'',tags:[],order:k,files:[]}));
  const m=today().slice(0,7);
  save('report',{id:'rep_'+m,month:m,place:'Вулканешты',rows:{[today()]:{'Цель':'Укрепить молодёжь','Проповеди':'1','Посещения':'2','Количество часов за день':'9','Km на поле':'24'}}});
  D.cfg.seeded=true;saveCfg();
}

function start(u){
  stop();user=u;col=collection(fs,'users',u.uid,'pastor');cfgRef=doc(fs,'users',u.uid,'pastorcfg','main');
  unsub.push(onSnapshot(cfgRef,s=>{D.cfg=Object.assign(defaultCfg(),s.exists()?s.data():{});applyDesign();if(!s.metadata.fromCache&&!D.cfg.seeded&&!seeded){seeded=true;seed()}draw()},err));
  unsub.push(onSnapshot(col,s=>{s.docChanges().forEach(ch=>{const o={...ch.doc.data(),id:ch.doc.id};if(timers.has(o.id)&&D[o.kind]?.get(o.id)?.updatedAt>o.updatedAt)return;if(!D[o.kind])return;if(o.icon&&/^(\/|http)/.test(o.icon))o.icon=/currency|money|cash/.test(o.icon)?'💰':/database|table/.test(o.icon)?'🗃':/calendar/.test(o.icon)?'📅':/book/.test(o.icon)?'📚':'📄';if(ch.type==='removed')D[o.kind].delete(o.id);else D[o.kind].set(o.id,o)});if(s.metadata.hasPendingWrites)return;if(N&&N.editing())return;clearTimeout(drawT);drawT=setTimeout(draw,150)},err));
}
function stop(){unsub.forEach(f=>f());unsub=[];for(const k of KINDS)if(D[k])D[k]=new Map();D.cfg=null}

/* ---------- дизайн ---------- */
const THEMES={light:{bg:'#f6f5f1',sf:'#ffffff',sk:'#ecebe5',fg:'#1d211e',mu:'#6a6f69',ln:'#dedcd4'},dark:{bg:'#14161a',sf:'#1c1f25',sk:'#252931',fg:'#e8eaee',mu:'#9aa1ad',ln:'#2e333c'},cosmos:{bg:'#0f1226',sf:'#171b38',sk:'#1f2447',fg:'#e9ecff',mu:'#a0a6d0',ln:'#2a3060'},sepia:{bg:'#f3ead8',sf:'#fbf5e8',sk:'#eadfc8',fg:'#3b2f22',mu:'#7d6a52',ln:'#dccdb0'},gray:{bg:'#e9eaec',sf:'#f7f7f8',sk:'#dfe0e3',fg:'#1f2125',mu:'#666b73',ln:'#cfd1d6'}};
function applyDesign(){const c=D.cfg||defaultCfg(),t=THEMES[c.theme]||THEMES.light,r=document.documentElement.style;
  for(const[k,v]of Object.entries(t))r.setProperty('--p'+k,v);r.setProperty('--pac',c.accent);r.setProperty('--pfont',`'${c.font}',system-ui,sans-serif`);r.setProperty('--pnfont',`'${c.noteFont}',Georgia,serif`);r.setProperty('--psize',c.size+'px');r.setProperty('--prad',c.radius+'px');r.setProperty('--pgap',c.density==='compact'?'8px':c.density==='airy'?'18px':'12px')}

/* ---------- маршруты ---------- */
const MODES=[['home','Сегодня','☀️'],['tasks','Задачи','✔️'],['cal','Ежедневник','📅'],['notes','Заметки','📝'],['church','Общины','⛪'],['report','Отчёт','📊'],['files','Файлы','📁'],['ai','ИИ','✨'],['tg','Telegram','✈️'],['set','Дизайн','🎨']];
let mode=localStorage.getItem('pr-mode')||'home',sel={note:'n_home',com:'',dept:'',person:null,month:today().slice(0,7),day:today(),q:'',graph:false,edit:false};
function go(m){mode=m;localStorage.setItem('pr-mode',m);document.body.classList.toggle('pr-tasks',m==='tasks');draw()}

function shell(){if($('#pr'))return;const r=document.createElement('div');r.id='pr';r.innerHTML=`<nav id="prNav"></nav><main id="prMain"></main><div id="prModal" hidden></div>`;document.body.appendChild(r);
  const b=document.createElement('button');b.id='prBack';b.textContent='⛪';b.title='Разделы пастора';b.onclick=()=>go('home');document.body.appendChild(b);
  r.addEventListener('click',onClick);r.addEventListener('keydown',e=>{if(mode==='notes')N.onKey(e)});r.addEventListener('dragstart',e=>mode==='notes'&&N.onDragStart(e));r.addEventListener('dragover',e=>mode==='notes'&&N.onDragOver(e));r.addEventListener('drop',e=>mode==='notes'&&N.onDrop(e));r.addEventListener('input',onInput);r.addEventListener('change',onInput)}
function nav(){const mob=innerWidth<760;const main=mob?['home','tasks','cal','notes']:MODES.map(m=>m[0]);const items=MODES.filter(m=>main.includes(m[0]));
  $('#prNav').innerHTML=(mob?'':`<div class="prLogo">П</div>`)+items.map(([k,l,i])=>`<button class="${mode===k?'on':''}" data-go="${k}"><span>${i}</span><small>${l}</small></button>`).join('')+(mob?`<button data-go="more" class="${MODES.slice(4).some(m=>m[0]===mode)?'on':''}"><span>☰</span><small>Ещё</small></button>`:'')}

function draw(){if(!user||!D.cfg){$('#pr')&&($('#pr').hidden=true);return}shell();$('#pr').hidden=false;document.body.classList.toggle('pr-tasks',mode==='tasks');nav();if(mode==='tasks')return;const m=$('#prMain');
  m.innerHTML=({home:vHome,cal:vCal,notes:()=>N.view(),church:vChurch,report:vReport,files:vFiles,ai:vAI,tg:vTg,set:vSet,more:vMore}[mode]||vHome)();
  if(mode==='notes'&&N.S.graph)N.graph();}

const head=(t,s,act='')=>`<header class="prH"><div><h1>${t}</h1>${s?`<p>${s}</p>`:''}</div><div class="prAct">${act}</div></header>`;
const comName=id=>D.community.get(id)?.title||'';
const evChip=e=>{const[t,c]=EV_TYPES[e.type]||EV_TYPES.other;return`<button class="prEv" style="--c:${c}" data-ev="${e.id}"><b>${e.time||''}</b> ${esc(e.title)}<small>${esc(comName(e.community))}</small></button>`};
let gEvents=[];
const evOn=d=>[...list('event').filter(e=>e.date===d),...gEvents.filter(e=>e.date===d)].sort((a,b)=>(a.time||'').localeCompare(b.time||''));
const tasksOn=d=>{const S=window.GR?.S;if(!S)return[];return[...S.tasks.values()].filter(t=>!t.deletedAt&&t.state==='open'&&(t.start===d||t.deadline===d))};

function vMore(){return head('Разделы')+`<div class="prGrid">${MODES.map(([k,l,i])=>`<button class="prTile" data-go="${k}"><span>${i}</span>${l}</button>`).join('')}</div>`}

function vHome(){const t=today(),ev=evOn(t),tk=tasksOn(t);const next=list('event').filter(e=>e.date>t).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
  const h=new Date().getHours();const hi=h<12?'Доброе утро':h<18?'Добрый день':'Добрый вечер';
  return head(`${hi}, пастор`,`${WD[new Date().getDay()]}, ${fd(t)}`,`<button class="prBtn" data-new="event">+ Событие</button><button class="prBtn ghost" data-new="note">+ Заметка</button>`)+
  `<div class="prCols"><section class="prCard"><h2>Сегодня в ежедневнике</h2>${ev.length?ev.map(evChip).join(''):'<p class="mu">Событий нет</p>'}<h2>Задачи на сегодня</h2>${tk.length?tk.map(x=>`<div class="prRow">☐ ${esc(x.title)}</div>`).join(''):'<p class="mu">Нет задач — открой «Задачи»</p>'}</section>
  <section class="prCard"><h2>Ближайшее</h2>${next.map(e=>`<div class="prRow"><span class="mu">${fd(e.date)}</span> ${evChip(e)}</div>`).join('')||'<p class="mu">Пусто</p>'}</section>
  <section class="prCard"><h2>Последние заметки</h2>${list('note').sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,5).map(n=>`<button class="prLink" data-note="${n.id}">${esc(n.icon||'📄')} ${esc(n.title)}</button>`).join('')}</section>
  <section class="prCard"><h2>Общины</h2>${list('community').sort((a,b)=>a.order-b.order).map(c=>`<button class="prLink" data-com="${c.id}">⛪ ${esc(c.title)} <span class="mu">· ${list('person').filter(p=>p.community===c.id).length} чел.</span></button>`).join('')}</section></div>`}

/* ---------- ежедневник ---------- */
function vCal(){const[y,mo]=sel.month.split('-').map(Number);const first=new Date(y,mo-1,1);const off=(first.getDay()+6)%7;const days=new Date(y,mo,0).getDate();let cells='';
  for(let i=0;i<off;i++)cells+='<div class="prDay void"></div>';
  for(let d=1;d<=days;d++){const s=`${y}-${pad(mo)}-${pad(d)}`;const ev=evOn(s),tk=tasksOn(s);cells+=`<div class="prDay ${s===today()?'today':''} ${s===sel.day?'sel':''}" data-day="${s}"><b>${d}</b>${ev.slice(0,3).map(e=>`<i style="--c:${(EV_TYPES[e.type]||EV_TYPES.other)[1]}">${esc(e.title)}</i>`).join('')}${ev.length>3?`<i class="mu">+${ev.length-3}</i>`:''}${tk.length?`<em>✔ ${tk.length}</em>`:''}</div>`}
  const dv=evOn(sel.day),dt=tasksOn(sel.day);
  return head('Ежедневник служителя',`${MONN[mo-1]} ${y}`,`<button class="prBtn ghost" data-mon="-1">‹</button><button class="prBtn ghost" data-mon="0">Сегодня</button><button class="prBtn ghost" data-mon="1">›</button><button class="prBtn ghost" data-x="gcal">${D.cfg.gcal?'🔄 Google':'Подключить Google Календарь'}</button><button class="prBtn" data-new="event">+ Событие</button>`)+
  `<div class="prCalWrap"><div class="prMonth">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(w=>`<div class="prWd">${w}</div>`).join('')}${cells}</div>
  <aside class="prCard prDayPane"><h2>${fd(sel.day)}</h2>${dv.map(evChip).join('')||'<p class="mu">Событий нет</p>'}${dt.length?'<h2>Задачи</h2>'+dt.map(x=>`<div class="prRow">☐ ${esc(x.title)}</div>`).join(''):''}<button class="prBtn ghost" data-new="event" data-d="${sel.day}">+ Добавить на этот день</button>
  <p class="mu small">Книгу-ежедневник в PDF пришли в чат — я внесу все мероприятия сюда.</p></aside></div>`}

/* ---------- заметки (Notion + Obsidian) ---------- */
const linksOf=b=>[...String(b||'').matchAll(/\[\[([^\]]+)\]\]/g)].map(m=>m[1].trim());
const noteBy=t=>list('note').find(n=>n.title.toLowerCase()===t.toLowerCase());
function md(s){const inl=x=>esc(x).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*(.+?)\*/g,'<i>$1</i>').replace(/`(.+?)`/g,'<code>$1</code>').replace(/\[\[([^\]]+)\]\]/g,(m,t)=>`<a class="wl ${noteBy(t)?'':'new'}" data-wl="${esc(t)}">${esc(t)}</a>`).replace(/(^|\s)#([\wа-яё-]+)/gi,'$1<span class="prTag" data-tag="$2">#$2</span>').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g,'<a href="$2" target="_blank">$1</a>');
  let h='',L=null;const cl=()=>{if(L){h+=`</${L}>`;L=null}};
  String(s||'').split('\n').forEach((ln,i)=>{let m;if(m=ln.match(/^(#{1,3})\s+(.*)/)){cl();h+=`<h${m[1].length+1}>${inl(m[2])}</h${m[1].length+1}>`}else if(m=ln.match(/^\s*[-*]\s+\[( |x)\]\s*(.*)/i)){if(L!=='ul'){cl();h+='<ul class="cl">';L='ul'}h+=`<li><input type="checkbox" data-cb="${i}" ${m[1]!==' '?'checked':''}> ${inl(m[2])}</li>`}else if(m=ln.match(/^\s*[-*]\s+(.*)/)){if(L!=='ul'){cl();h+='<ul>';L='ul'}h+=`<li>${inl(m[1])}</li>`}else if(m=ln.match(/^\s*\d+[.)]\s+(.*)/)){if(L!=='ol'){cl();h+='<ol>';L='ol'}h+=`<li>${inl(m[1])}</li>`}else if(m=ln.match(/^>\s?(.*)/)){cl();h+=`<blockquote>${inl(m[1])}</blockquote>`}else if(/^---+$/.test(ln)){cl();h+='<hr>'}else if(ln.trim()){cl();h+=`<p>${inl(ln)}</p>`}else cl()});cl();return h}
const TPL={'Проповедь':'# Тема\n**Текст:** \n**Главная мысль:** \n\n## Вступление\n\n## Основная часть\n1. \n2. \n3. \n\n## Призыв\n\n#проповедь','Посещение':'# Посещение\n- **Кого:** \n- **Нужды:** \n- **Молитва о:** \n- [ ] Повторный визит\n\n#посещение','Урок СШ':'# Урок СШ №\n**Памятный стих:** \n\n## Вопросы для обсуждения\n1. \n2. \n\n#субботняя_школа','Совет церкви':'# Совет церкви — протокол\n**Присутствовали:** \n\n## Повестка\n1. \n\n## Решения\n- \n\n#совет','Похоронное служение':'# Похоронное служение\n**Покойный(ая):** \n**Текст утешения:** Ин. 11:25\n\n## Порядок\n1. Молитва\n2. Гимн\n3. Слово\n\n#похороны','Вечеря':'# Служение Вечери Господней\n- [ ] Хлеб и вино\n- [ ] Омовение ног: полотенца, тазы\n- [ ] Дьяконы\n\n#вечеря'};
function vNotes(){const all=list('note');const q=sel.q.toLowerCase();const n=D.note.get(sel.note)||all[0];
  const tree=(p,d)=>all.filter(x=>(x.parent||null)===p).sort((a,b)=>(a.order||0)-(b.order||0)).map(x=>`<button class="prLink ${n&&x.id===n.id?'on':''}" style="padding-left:${10+d*14}px" data-note="${x.id}">${esc(x.icon||'📄')} ${esc(x.title||'Без названия')}</button>`+tree(x.id,d+1)).join('');
  const found=q?all.filter(x=>(x.title+' '+x.body).toLowerCase().includes(q)):null;
  const back=n?all.filter(x=>x.id!==n.id&&linksOf(x.body).some(l=>l.toLowerCase()===n.title.toLowerCase())):[];
  const side=`<aside class="prSide"><input class="prIn" placeholder="Поиск по заметкам" data-q value="${esc(sel.q)}"><div class="prSideBtns"><button class="prBtn sm" data-new="note">+ Страница</button><button class="prBtn sm ghost" data-x="graph">${sel.graph?'📄 Текст':'🕸 Граф'}</button><select class="prIn sm" data-tpl><option value="">Шаблон…</option>${Object.keys(TPL).map(k=>`<option>${k}</option>`).join('')}</select></div>${found?found.map(x=>`<button class="prLink" data-note="${x.id}">🔎 ${esc(x.title)}</button>`).join('')||'<p class="mu">Не нашёл</p>':tree(null,0)}</aside>`;
  if(sel.graph)return head('Заметки','Граф связей: нажми на точку')+`<div class="prNotes">${side}<div class="prGraph"><canvas id="prG"></canvas></div></div>`;
  if(!n)return head('Заметки')+`<div class="prNotes">${side}<div class="prCard">Создай первую страницу</div></div>`;
  return head('Заметки','')+`<div class="prNotes">${side}<article class="prPage"><div class="prPgTop"><input class="prIcon" data-f="icon" value="${esc(n.icon||'')}" placeholder="📄" maxlength="2"><input class="prTitle" data-f="title" value="${esc(n.title)}" placeholder="Без названия"><div class="prAct"><button class="prBtn sm ghost" data-x="edit">${sel.edit?'👁 Просмотр':'✏️ Править'}</button><button class="prBtn sm ghost" data-x="sub">+ Подстраница</button><button class="prBtn sm ghost" data-x="attach">📎 Файл</button><button class="prBtn sm ghost" data-x="aiNote">✨ ИИ</button><button class="prBtn sm ghost" data-x="mdExport">⬇ .md</button><button class="prBtn sm ghost" data-x="delNote">🗑</button></div></div>
  ${sel.edit?`<textarea class="prEd" data-f="body" placeholder="Пиши в Markdown. [[Ссылка]] на другую заметку, #тег, - [ ] задача">${esc(n.body)}</textarea>`:`<div class="prMd" data-x="edit2">${md(n.body)||'<p class="mu">Нажми «Править», чтобы писать</p>'}</div>`}
  ${(n.files||[]).length?`<div class="prFiles">${n.files.map(f=>`<a href="${esc(f.link)}" target="_blank">📎 ${esc(f.name)}</a>`).join('')}</div>`:''}
  <div class="prBack"><h3>Обратные ссылки</h3>${back.map(x=>`<button class="prLink" data-note="${x.id}">↩ ${esc(x.title)}</button>`).join('')||'<p class="mu">Нет</p>'}</div></article></div>`}
function graph(){const cv=$('#prG');if(!cv)return;const W=cv.parentElement.clientWidth,H=Math.max(420,cv.parentElement.clientHeight);const dpr=devicePixelRatio||1;cv.width=W*dpr;cv.height=H*dpr;cv.style.width=W+'px';cv.style.height=H+'px';const c=cv.getContext('2d');c.scale(dpr,dpr);
  const ns=list('note').map((n,i)=>({n,x:W/2+Math.cos(i)*150*Math.random(),y:H/2+Math.sin(i)*150*Math.random(),vx:0,vy:0}));const by=new Map(ns.map(o=>[o.n.title.toLowerCase(),o]));const es=[];ns.forEach(o=>{linksOf(o.n.body).forEach(l=>{const t=by.get(l.toLowerCase());if(t)es.push([o,t])});if(o.n.parent){const p=ns.find(z=>z.n.id===o.n.parent);if(p)es.push([o,p])}});
  const cs=getComputedStyle(document.documentElement);const fg=cs.getPropertyValue('--pfg'),ac=cs.getPropertyValue('--pac'),ln=cs.getPropertyValue('--pmu');let k=0;
  (function tick(){for(let it=0;it<3;it++){for(const a of ns)for(const b of ns){if(a===b)continue;const dx=a.x-b.x,dy=a.y-b.y,d2=dx*dx+dy*dy+.01;const f=1800/d2;a.vx+=dx*f/Math.sqrt(d2);a.vy+=dy*f/Math.sqrt(d2)}for(const[a,b]of es){const dx=b.x-a.x,dy=b.y-a.y;a.vx+=dx*.01;a.vy+=dy*.01;b.vx-=dx*.01;b.vy-=dy*.01}for(const o of ns){o.vx+=(W/2-o.x)*.002;o.vy+=(H/2-o.y)*.002;o.x+=o.vx*.5;o.y+=o.vy*.5;o.vx*=.6;o.vy*=.6}}
    c.clearRect(0,0,W,H);c.strokeStyle=ln;c.globalAlpha=.5;es.forEach(([a,b])=>{c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()});c.globalAlpha=1;
    ns.forEach(o=>{const deg=es.filter(e=>e[0]===o||e[1]===o).length;c.fillStyle=ac;c.beginPath();c.arc(o.x,o.y,5+deg*1.5,0,7);c.fill();c.fillStyle=fg;c.font='12px system-ui';c.fillText(o.n.title.slice(0,28),o.x+9,o.y+4)});if(++k<200&&$('#prG')===cv)requestAnimationFrame(tick)})();
  cv.onclick=e=>{const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const h=ns.find(o=>Math.hypot(o.x-x,o.y-y)<14);if(h){sel.note=h.n.id;sel.graph=false;draw()}}}

/* ---------- общины, отделы, члены ---------- */
function vChurch(){const coms=list('community').sort((a,b)=>a.order-b.order);if(!sel.com&&coms[0])sel.com=coms[0].id;const c=D.community.get(sel.com);const q=sel.q.toLowerCase();
  let ppl=list('person').filter(p=>p.community===sel.com&&(!sel.dept||(p.depts||[]).includes(sel.dept))&&(!q||(p.name+' '+p.role+' '+p.phone).toLowerCase().includes(q))).sort((a,b)=>a.name.localeCompare(b.name));
  const deptCount=d=>list('person').filter(p=>p.community===sel.com&&(p.depts||[]).includes(d)).length;
  return head('Общины и отделы','Отделы по «Рабочему курсу» ЕАД',`<button class="prBtn ghost" data-x="addCom">+ Община</button><button class="prBtn" data-new="person">+ Член церкви</button>`)+
  `<div class="prTabs">${coms.map(x=>`<button class="${x.id===sel.com?'on':''}" data-com="${x.id}">${esc(x.title)}</button>`).join('')}</div>
  <div class="prNotes"><aside class="prSide"><button class="prLink ${!sel.dept?'on':''}" data-dept="">👥 Все члены <span class="mu">${list('person').filter(p=>p.community===sel.com).length}</span></button>${(c?.depts||DEPTS).map(d=>`<button class="prLink ${sel.dept===d?'on':''}" data-dept="${esc(d)}">${esc(d)} <span class="mu">${deptCount(d)||''}</span></button>`).join('')}<button class="prBtn sm ghost" data-x="addDept">+ Отдел</button></aside>
  <div><input class="prIn" placeholder="Поиск: имя, роль, телефон" data-q value="${esc(sel.q)}"><div class="prTable"><div class="prTr th"><span>Ф.И.О.</span><span>Роль</span><span>Отделы</span><span>Телефон</span><span>Посещение</span></div>${ppl.map(p=>`<div class="prTr" data-person="${p.id}"><span><b>${esc(p.name)}</b></span><span>${esc(p.role||'')}</span><span class="mu">${esc((p.depts||[]).join(', '))}</span><span>${p.phone?`<a href="tel:${esc(p.phone)}">${esc(p.phone)}</a>`:''}</span><span class="${p.lastVisit&&p.lastVisit<addDays(today(),-90)?'warn':''}">${p.lastVisit?fd(p.lastVisit):'—'}</span></div>`).join('')||'<p class="mu">Никого. Нажми «+ Член церкви»</p>'}</div></div></div>`}

/* ---------- отчёт пастора ---------- */
function vReport(){const m=sel.month;const rid='rep_'+m;const r=D.report.get(rid)||{id:rid,month:m,place:'',rows:{}};const[y,mo]=m.split('-').map(Number);const days=new Date(y,mo,0).getDate();
  const num=f=>Object.values(r.rows||{}).reduce((s,x)=>s+(parseFloat(String(x[f]||'').replace(',','.'))||0),0);
  const F=['Цель','Проповеди','Посещения','Библейские беседы','Библейские курсы','Занятия с кандидатами','Количество часов за день','Km на поле'];
  let rows='';for(let d=1;d<=days;d++){const s=`${y}-${pad(mo)}-${pad(d)}`;const x=(r.rows||{})[s]||{};const wd=new Date(s+'T00:00').getDay();rows+=`<tr class="${wd===6?'sab':''}"><td>${d} ${WD[wd]}</td>${F.map(f=>`<td><input data-rep="${s}|${esc(f)}" value="${esc(x[f]||'')}"></td>`).join('')}<td><button class="prBtn sm ghost" data-repday="${s}">⋯</button></td></tr>`}
  return head('Отчёт пастора',`${MONN[mo-1]} ${y} · по шаблону из Notion`,`<button class="prBtn ghost" data-rmon="-1">‹</button><button class="prBtn ghost" data-rmon="1">›</button><button class="prBtn ghost" data-x="repFill">Заполнить из ежедневника</button><button class="prBtn ghost" data-x="repCsv">⬇ Excel (CSV)</button><button class="prBtn ghost" data-x="print">🖨 Печать</button>`)+
  `<div class="prStats">${['Проповеди','Посещения','Библейские беседы','Количество часов за день','Km на поле'].map(f=>`<div class="prStat"><b>${num(f)}</b><small>${f.replace('Количество часов за день','Часы').replace('Km на поле','Км')}</small></div>`).join('')}</div>
  <label class="prLbl">Местность <input class="prIn" data-repplace value="${esc(r.place||'')}"></label>
  <div class="prRep"><table><thead><tr><th>День</th>${F.map(f=>`<th>${f}</th>`).join('')}<th></th></tr></thead><tbody>${rows}</tbody></table></div>`}

/* ---------- файлы ---------- */
let driveFiles=null;
function vFiles(){return head('Файлы','Хранятся в твоём Google Диске, папка «Пастор — файлы»',`<button class="prBtn ghost" data-x="driveList">🔄 Обновить</button><label class="prBtn">⬆ Загрузить<input type="file" data-upload multiple hidden></label>`)+
  `<div class="prCard">${driveFiles===null?'<p class="mu">Нажми «Обновить», чтобы открыть файлы с Диска (Google попросит доступ один раз).</p>':driveFiles.length?driveFiles.map(f=>`<a class="prRow" href="${esc(f.webViewLink)}" target="_blank">${f.mimeType?.includes('pdf')?'📕':f.mimeType?.includes('image')?'🖼':'📄'} ${esc(f.name)} <span class="mu">${fd((f.modifiedTime||'').slice(0,10))}</span></a>`).join(''):'<p class="mu">Папка пуста</p>'}</div>`}
async function driveTok(){if(!window.GR?.getDriveToken)throw new Error('Войди в аккаунт');return window.GR.getDriveToken()}
async function gf(u,o={},t){const r=await fetch(u,{...o,headers:{Authorization:'Bearer '+t,...(o.headers||{})}});if(!r.ok)throw new Error('Google: '+r.status);return r.status===204?null:r.json()}
async function folder(t){if(D.cfg.folderId)return D.cfg.folderId;const q=encodeURIComponent("name='Пастор — файлы' and mimeType='application/vnd.google-apps.folder' and trashed=false");let r=await gf(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)`,{},t);let i=r.files?.[0]?.id;if(!i){r=await gf('https://www.googleapis.com/drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Пастор — файлы',mimeType:'application/vnd.google-apps.folder'})},t);i=r.id}D.cfg.folderId=i;saveCfg();return i}
async function upload(file){const t=await driveTok();const f=await folder(t);const meta={name:file.name,parents:[f]};const b=new FormData();b.append('metadata',new Blob([JSON.stringify(meta)],{type:'application/json'}));b.append('file',file);return gf('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,mimeType',{method:'POST',body:b},t)}
async function driveList(){const t=await driveTok();const f=await folder(t);const r=await gf(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(`'${f}' in parents and trashed=false`)}&fields=files(id,name,webViewLink,mimeType,modifiedTime)&orderBy=modifiedTime desc`,{},t);driveFiles=r.files||[];draw()}

/* ---------- Google Календарь ---------- */
async function gcalSync(){const t=await window.GR.getCalToken();const[y,mo]=sel.month.split('-').map(Number);const a=new Date(y,mo-2,1).toISOString(),b=new Date(y,mo+1,1).toISOString();
  const r=await gf(`https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=500&timeMin=${a}&timeMax=${b}`,{},t);
  gEvents=(r.items||[]).filter(e=>!list('event').some(x=>x.gid===e.id)).map(e=>{const s=e.start.dateTime||e.start.date;return{id:'g_'+e.id,title:'🗓 '+(e.summary||''),date:s.slice(0,10),time:e.start.dateTime?s.slice(11,16):'',type:'other',g:true,link:e.htmlLink}});
  for(const ev of list('event').filter(x=>!x.gid&&x.date>=today())){const body={summary:ev.title,description:ev.note||'',start:ev.time?{dateTime:`${ev.date}T${ev.time}:00`,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}:{date:ev.date},end:ev.time?{dateTime:`${ev.date}T${ev.end||addH(ev.time)}:00`,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}:{date:addDays(ev.date,1)}};const res=await gf('https://www.googleapis.com/calendar/v3/calendars/primary/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)},t);ev.gid=res.id;save('event',ev)}
  D.cfg.gcal=true;saveCfg();toast('Google Календарь синхронизирован')}
const addH=t=>{const[h,m]=t.split(':').map(Number);return pad(Math.min(23,h+1))+':'+pad(m)};

/* ---------- ИИ ---------- */
let chat=[];
function vAI(){return head('ИИ-помощник',D.cfg.aiKey?`Модель: ${D.cfg.aiProvider==='gemini'?'Gemini':'Claude'}`:'Вставь ключ API в «Дизайн → ИИ»',`<button class="prBtn ghost" data-x="aiClear">Очистить</button>`)+
  `<div class="prChat">${chat.map(m=>`<div class="prMsg ${m.role}">${m.role==='assistant'?md(m.content):esc(m.content)}</div>`).join('')||`<div class="prHints">${['Составь план проповеди на 2Кор. 5:11–15','Напиши объявление о молодёжной встрече','Предложи программу семейной встречи за чашкой чая','Сделай из заметки «План РОСТ 2027» список задач'].map(h=>`<button class="prBtn ghost" data-hint="${esc(h)}">${esc(h)}</button>`).join('')}</div>`}</div>
  <form class="prAsk" data-ask><textarea class="prIn" name="q" rows="2" placeholder="Спроси… (в ответ можно вставить заметки: напиши [[название]])"></textarea><button class="prBtn">Отправить</button></form>`}
async function ask(q){const c=D.cfg;if(!c.aiKey){toast('Сначала вставь ключ API в «Дизайн»');go('set');return}
  const ctx=linksOf(q).map(t=>noteBy(t)).filter(Boolean).map(n=>`### ${n.title}\n${n.body||JSON.stringify(n.blocks||[]).replace(/<[^>]+>/g,'').replace(/"(id|t)":"[^"]*",?/g,'')}`).join('\n\n');chat.push({role:'user',content:q});chat.push({role:'assistant',content:'…'});draw();
  const sys='Ты помощник адвентистского пастора. Отвечай по-русски, кратко и по делу.'+(ctx?'\n\nЗаметки пастора:\n'+ctx:'');
  try{let txt;if(c.aiProvider==='gemini'){const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${c.aiModel||'gemini-2.5-flash'}:generateContent?key=${encodeURIComponent(c.aiKey)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({systemInstruction:{parts:[{text:sys}]},contents:chat.slice(0,-1).map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]}))})});const j=await r.json();txt=j.candidates?.[0]?.content?.parts?.map(p=>p.text).join('')||JSON.stringify(j.error||j)}
    else{const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':c.aiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:c.aiModel||'claude-sonnet-5-5',max_tokens:2000,system:sys,messages:chat.slice(0,-1).map(m=>({role:m.role,content:m.content}))})});const j=await r.json();txt=j.content?.map(p=>p.text).join('')||j.error?.message||'Ошибка'}
    chat[chat.length-1].content=txt}catch(e){chat[chat.length-1].content='Ошибка: '+e.message}draw()}

/* ---------- Telegram ---------- */
function vTg(){return head('Telegram','Чат «Анонсы и пасторы»')+`<div class="prCard"><p>Сообщения из чата будут приходить сюда через твоего бота @gradinarity_bot.</p><label class="prLbl">ID или ссылка на чат<input class="prIn" data-cfg="tgChat" value="${esc(D.cfg.tgChat)}" placeholder="например, -100123456789"></label><div id="prTgList" class="mu">Подключение чата доделываю следующим шагом: бот добавляется в группу и пересылает сообщения в приложение.</div></div>`}

/* ---------- настройки дизайна ---------- */
function vSet(){const c=D.cfg;const opt=(k,arr)=>arr.map(([v,l])=>`<button class="prChip ${c[k]==v?'on':''}" data-set="${k}" data-v="${v}">${l}</button>`).join('');
  return head('Дизайн и настройки')+`<div class="prCols"><section class="prCard"><h2>Тема</h2>${opt('theme',[['light','Светлая'],['dark','Тёмная'],['cosmos','Космос'],['sepia','Пергамент'],['gray','Серая']])}
  <h2>Акцент</h2>${['#2f6b4a','#3b82f6','#8b5cf6','#e5484d','#f59e0b','#0ea5e9','#b8432f','#1B1F3B'].map(a=>`<button class="prSw ${c.accent===a?'on':''}" style="background:${a}" data-set="accent" data-v="${a}"></button>`).join('')}<input type="color" data-cfg="accent" value="${c.accent}">
  <h2>Шрифт интерфейса</h2>${opt('font',[['Manrope','Manrope'],['Golos Text','Golos'],['Inter','Inter'],['PT Sans','PT Sans']])}
  <h2>Шрифт заметок</h2>${opt('noteFont',[['Lora','Lora'],['PT Serif','PT Serif'],['Manrope','Manrope'],['JetBrains Mono','Моно']])}
  <h2>Размер текста: ${c.size}px</h2><input type="range" min="13" max="21" data-cfg="size" value="${c.size}">
  <h2>Скругление: ${c.radius}px</h2><input type="range" min="0" max="24" data-cfg="radius" value="${c.radius}">
  <h2>Плотность</h2>${opt('density',[['compact','Плотно'],['normal','Обычно'],['airy','Воздушно']])}</section>
  <section class="prCard"><h2>ИИ внутри приложения</h2>${opt('aiProvider',[['claude','Claude'],['gemini','Gemini (бесплатный ключ)']])}<label class="prLbl">Ключ API<input class="prIn" type="password" data-cfg="aiKey" value="${esc(c.aiKey)}" placeholder="${c.aiProvider==='gemini'?'AIza…':'sk-ant-…'}"></label><label class="prLbl">Модель (необязательно)<input class="prIn" data-cfg="aiModel" value="${esc(c.aiModel)}" placeholder="${c.aiProvider==='gemini'?'gemini-2.5-flash':'claude-sonnet-5-5'}"></label>
  <h2>Аккаунт</h2><p>${esc(user?.email||'')}</p><p class="mu">Всё синхронизируется через этот Google-аккаунт на всех устройствах.</p>
  <h2>Установка</h2><p class="mu">Android: Obtainium (APK скоро). iPhone/iPad: Safari → Поделиться → «На экран Домой». Mac/Windows: Chrome или Edge → значок «Установить» в адресной строке. Обновления подтягиваются сами.</p>
  <button class="prBtn ghost" data-x="reseed">Добавить примеры заново</button></section></div>`}

/* ---------- модальные окна ---------- */
function modal(h){const m=$('#prModal');m.hidden=false;m.innerHTML=`<div class="prSheet">${h}</div>`;m.onclick=e=>{if(e.target===m)m.hidden=true}}
function evForm(e){const cs=list('community');modal(`<h2>${e.title?'Событие':'Новое событие'}</h2><form data-evform="${e.id}"><input class="prIn" name="title" value="${esc(e.title)}" placeholder="Название (🎤 — если проповедуешь сам)" required>
  <div class="prRow2"><input class="prIn" type="date" name="date" value="${e.date}"><input class="prIn" type="time" name="time" value="${e.time||''}"><input class="prIn" type="time" name="end" value="${e.end||''}"></div>
  <div class="prRow2"><select class="prIn" name="type">${Object.entries(EV_TYPES).map(([k,[l]])=>`<option value="${k}" ${e.type===k?'selected':''}>${l}</option>`).join('')}</select><select class="prIn" name="community"><option value="">—</option>${cs.map(c=>`<option value="${c.id}" ${e.community===c.id?'selected':''}>${esc(c.title)}</option>`).join('')}</select></div>
  <textarea class="prIn" name="note" rows="3" placeholder="Заметки">${esc(e.note||'')}</textarea><div class="prAct"><button class="prBtn">Сохранить</button>${D.event.has(e.id)?`<button type="button" class="prBtn ghost" data-delev="${e.id}">Удалить</button>`:''}</div></form>`)}
function personForm(p){const cs=list('community');const c=D.community.get(p.community);modal(`<h2>${p.name||'Новый член церкви'}</h2><form data-pform="${p.id}"><input class="prIn" name="name" value="${esc(p.name)}" placeholder="Ф.И.О." required>
  <div class="prRow2"><select class="prIn" name="community">${cs.map(x=>`<option value="${x.id}" ${p.community===x.id?'selected':''}>${esc(x.title)}</option>`).join('')}</select><input class="prIn" name="role" value="${esc(p.role||'')}" placeholder="Роль / должность"></div>
  <div class="prRow2"><input class="prIn" name="phone" value="${esc(p.phone||'')}" placeholder="Телефон"><input class="prIn" name="birthday" value="${esc(p.birthday||'')}" placeholder="Дата рождения"><input class="prIn" name="baptized" value="${esc(p.baptized||'')}" placeholder="Год крещения"></div>
  <input class="prIn" name="address" value="${esc(p.address||'')}" placeholder="Адрес"><label class="prLbl">Последнее посещение<input class="prIn" type="date" name="lastVisit" value="${p.lastVisit||''}"></label>
  <h3>Отделы</h3><div class="prChecks">${(c?.depts||DEPTS).map(d=>`<label><input type="checkbox" name="d" value="${esc(d)}" ${(p.depts||[]).includes(d)?'checked':''}> ${esc(d)}</label>`).join('')}</div>
  <textarea class="prIn" name="note" rows="3" placeholder="Заметки пастора">${esc(p.note||'')}</textarea><div class="prAct"><button class="prBtn">Сохранить</button><button type="button" class="prBtn ghost" data-visit="${p.id}">✔ Посетил сегодня</button>${D.person.has(p.id)?`<button type="button" class="prBtn ghost" data-delp="${p.id}">Удалить</button>`:''}</div></form>`)}

/* ---------- события ---------- */
async function onClick(e){if(mode==='notes'){if(e.target.closest('[data-handle]')){N.blockMenu(e.target.closest('[data-handle]'));return}if(await N.onClick(e))return}const t=e.target.closest('[data-go],[data-new],[data-ev],[data-note],[data-wl],[data-com],[data-dept],[data-person],[data-day],[data-mon],[data-rmon],[data-x],[data-set],[data-hint],[data-delev],[data-delp],[data-visit],[data-repday],[data-tag]');if(!t)return;const d=t.dataset;
  try{
  if(d.go){go(d.go);return}
  if(d.new==='event'){evForm({id:id(),title:'',date:d.d||sel.day||today(),time:'',type:'service',community:sel.com||''});return}
  if(d.new==='note'){const n=N.newPage(null);N.S.page=n.id;go('notes');return}
  if(d.new==='person'){personForm({id:id(),name:'',community:sel.com||list('community')[0]?.id,depts:sel.dept?[sel.dept]:[]});return}
  if(d.ev){const ev=D.event.get(d.ev);if(ev)evForm(ev);else{const g=gEvents.find(x=>x.id===d.ev);if(g?.link)open(g.link)}return}
  if(d.note){N.S.page=d.note;N.S.graph=false;go('notes');return}
  if(d.tag){sel.q='#'+d.tag;draw();return}
  if(d.wl!==undefined){let n=noteBy(d.wl);if(!n){n={id:id(),title:d.wl,body:'',parent:null,icon:'📄',order:Date.now(),files:[]};save('note',n);sel.edit=true}sel.note=n.id;draw();return}
  if(d.com!==undefined&&!t.closest('[data-x]')){sel.com=d.com;sel.dept='';go('church');return}
  if(d.dept!==undefined){sel.dept=d.dept;draw();return}
  if(d.person){personForm(D.person.get(d.person));return}
  if(d.day){sel.day=d.day;draw();return}
  if(d.mon!==undefined){if(d.mon==='0'){sel.month=today().slice(0,7);sel.day=today()}else{const[y,m]=sel.month.split('-').map(Number);const x=new Date(y,m-1+(+d.mon),1);sel.month=iso(x).slice(0,7)}draw();return}
  if(d.rmon){const[y,m]=sel.month.split('-').map(Number);sel.month=iso(new Date(y,m-1+(+d.rmon),1)).slice(0,7);draw();return}
  if(d.set){D.cfg[d.set]=d.v;saveCfg();return}
  if(d.hint){ask(d.hint);return}
  if(d.delev){del('event',D.event.get(d.delev));$('#prModal').hidden=true;return}
  if(d.delp){del('person',D.person.get(d.delp));$('#prModal').hidden=true;return}
  if(d.visit){const p=D.person.get(d.visit);if(p){p.lastVisit=today();save('person',p);toast('Отмечено посещение')}$('#prModal').hidden=true;return}
  if(d.repday){const r=getRep();const x=r.rows[d.repday]||{};modal(`<h2>${fd(d.repday)}</h2><form data-repform="${d.repday}">${REPORT_F.map(f=>`<label class="prLbl">${f}<input class="prIn" name="${esc(f)}" value="${esc(x[f]||'')}"></label>`).join('')}<button class="prBtn">Сохранить</button></form>`);return}
  const x=d.x;const n=D.note.get(sel.note);
  if(x==='graph'){sel.graph=!sel.graph;draw()}
  else if(x==='edit'||x==='edit2'&&!e.target.closest('a,input')){sel.edit=!sel.edit;draw()}
  else if(x==='sub'){const s={id:id(),title:'Подстраница',body:'',parent:n.id,icon:'📄',order:Date.now(),files:[]};save('note',s);sel.note=s.id;sel.edit=true;draw()}
  else if(x==='delNote'){if(confirm('Удалить заметку «'+n.title+'»?')){del('note',n);sel.note='n_home';draw()}}
  else if(x==='mdExport'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([`# ${n.title}\n\n${n.body}`],{type:'text/markdown'}));a.download=(n.title||'note')+'.md';a.click()}
  else if(x==='attach'){const i=document.createElement('input');i.type='file';i.onchange=async()=>{toast('Загружаю на Диск…');const f=await upload(i.files[0]);n.files=[...(n.files||[]),{name:f.name,link:f.webViewLink,id:f.id}];save('note',n);toast('Файл прикреплён')};i.click()}
  else if(x==='aiNote'){go('ai');ask(`Помоги улучшить и дополнить заметку [[${n.title}]]`)}
  else if(x==='addCom'){const t2=prompt('Название общины');if(t2)save('community',{id:id(),title:t2,order:Date.now(),depts:DEPTS.slice()})}
  else if(x==='addDept'){const t2=prompt('Название отдела');const c=D.community.get(sel.com);if(t2&&c){c.depts=[...(c.depts||DEPTS),t2];save('community',c)}}
  else if(x==='gcal'){toast('Открываю доступ к Google Календарю…');await gcalSync()}
  else if(x==='driveList'){await driveList()}
  else if(x==='aiClear'){chat=[];draw()}
  else if(x==='print'){print()}
  else if(x==='repCsv'){const r=getRep();const[y,mo]=sel.month.split('-').map(Number);const days=new Date(y,mo,0).getDate();let csv='﻿День;'+REPORT_F.join(';')+'\n';for(let i=1;i<=days;i++){const s=`${y}-${pad(mo)}-${pad(i)}`;csv+=i+';'+REPORT_F.map(f=>'"'+String((r.rows[s]||{})[f]||'').replace(/"/g,'""')+'"').join(';')+'\n'}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=`Отчёт пастора ${sel.month}.csv`;a.click()}
  else if(x==='repFill'){const r=getRep();for(const ev of list('event').filter(e=>e.date.startsWith(sel.month))){const row=r.rows[ev.date]=r.rows[ev.date]||{};const f=ev.type==='preach'?'Проповеди':ev.type==='visit'?'Посещения':ev.type==='council'?'Советы и админ. деятельность':ev.type==='youth'?'Занятия с молодёжью и детьми':ev.type==='evang'?'Работа на миссионерском поле':'Другие служения';row[f]=row[f]?(isNaN(row[f])?row[f]+'; '+ev.title:String(+row[f]+1)):(['Проповеди','Посещения'].includes(f)?'1':ev.title)}save('report',r);toast('Перенёс события ежедневника')}
  else if(x==='reseed'){D.cfg.seeded=false;seed()}
  }catch(er){toast(er.message)}}
const getRep=()=>{const rid='rep_'+sel.month;let r=D.report.get(rid);if(!r){r={id:rid,month:sel.month,place:'',rows:{}}}r.rows=r.rows||{};return r};
let inT;function onInput(e){const t=e.target,d=t.dataset;if(mode==='notes'){if(t.matches('[data-nq]')){N.S.q=t.value;clearTimeout(inT);inT=setTimeout(()=>{draw();const i=$('[data-nq]');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},250);return}if(e.type==='change'&&N.onTpl(t))return;if(N.onPropInput(t))return;if(e.type==='input'&&t.closest('#prEditor')){N.onInput(e);return}}
  if(d.q!==undefined){sel.q=t.value;clearTimeout(inT);inT=setTimeout(()=>{draw();const i=$('[data-q]');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},250);return}
  if(d.f){const n=D.note.get(sel.note);if(!n)return;n[d.f]=t.value;n.updatedAt=Date.now();D.note.set(n.id,n);clearTimeout(timers.get(n.id));timers.set(n.id,setTimeout(()=>{n.kind='note';col&&setDoc(doc(col,n.id),JSON.parse(JSON.stringify(n))).catch(err);if(d.f!=='body')nav()},600));return}
  if(d.tpl!==undefined&&e.type==='change'&&t.value){const n={id:id(),title:t.value+' — '+fd(today()),body:TPL[t.value],parent:null,icon:'📄',order:Date.now(),files:[]};save('note',n);sel.note=n.id;sel.edit=true;draw();return}
  if(d.cfg&&e.type==='change'||d.cfg&&t.type==='range'){D.cfg[d.cfg]=t.type==='range'?+t.value:t.value;saveCfg();return}
  if(d.rep&&e.type==='change'){const[s,f]=d.rep.split('|');const r=getRep();r.rows[s]=r.rows[s]||{};r.rows[s][f]=t.value;save('report',r);return}
  if(d.repplace!==undefined&&e.type==='change'){const r=getRep();r.place=t.value;save('report',r);return}
  if(t.matches('[data-upload]')&&e.type==='change'){(async()=>{try{for(const f of t.files){toast('Загружаю '+f.name);await upload(f)}await driveList();toast('Загружено')}catch(er){toast(er.message)}})();return}
  if(t.matches('[data-cb]')){const n=D.note.get(sel.note);const L=n.body.split('\n');const i=+t.dataset.cb;L[i]=L[i].replace(/\[( |x)\]/i,t.checked?'[x]':'[ ]');n.body=L.join('\n');save('note',n)}}
document.addEventListener('submit',e=>{const f=e.target;if(!f.closest('#pr'))return;e.preventDefault();const fdt=new FormData(f);
  if(f.dataset.evform){const ev=D.event.get(f.dataset.evform)||{id:f.dataset.evform,gid:null};for(const k of['title','date','time','end','type','community','note'])ev[k]=fdt.get(k)||'';save('event',ev);sel.day=ev.date;$('#prModal').hidden=true}
  else if(f.dataset.pform){const p=D.person.get(f.dataset.pform)||{id:f.dataset.pform};for(const k of['name','community','role','phone','birthday','baptized','address','lastVisit','note'])p[k]=fdt.get(k)||'';p.depts=fdt.getAll('d');save('person',p);$('#prModal').hidden=true}
  else if(f.dataset.repform){const r=getRep();r.rows[f.dataset.repform]=Object.fromEntries(REPORT_F.map(k=>[k,fdt.get(k)||'']));save('report',r);$('#prModal').hidden=true}
  else if(f.dataset.ask!==undefined){const q=fdt.get('q');if(q)ask(q)}});
addEventListener('resize',()=>{clearTimeout(inT);inT=setTimeout(()=>user&&D.cfg&&nav(),150)});

N=makeNotion({$,esc,id,list,D,save,saveQuiet,del,toast,draw:()=>draw(),upload:f=>upload(f),fd,today,TPL,cfg:()=>D.cfg||{},saveCfg:()=>saveCfg()});window.PR={importNotion:a=>N.importNotion(a),D};
onAuthStateChanged(auth,u=>{if(u)start(u);else{stop();user=null;draw()}});
