const $ = s=>document.querySelector(s);
const $$ = s=>[...document.querySelectorAll(s)];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const key='nis.exhibition.27.3';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={live:'На корте',finished:'Завершён',postponed:'Перенос',scheduled:'По плану',walkover:'Тех. победа'};
let state=fresh(), stage=1, filter='', cat='boys', round=8, tab='Матчи', adminCat='boys', query='', timer;
try{state=JSON.parse(localStorage.getItem(key))||state;}catch{}
const person=id=>state.entries.find(e=>e.id===id);
const player=id=>esc(person(id)?.name||'Уточняется');
const byDate=(a,b)=>(a.day||99)-(b.day||99)||a.time.localeCompare(b.time);
const games=()=>Object.values(state.draws).flat().filter(m=>m.status!=='bye').sort(byDate);
const publicGames=()=>games().filter(m=>state.published[m.cat]);
const get=id=>games().find(m=>m.id===id);
const date=m=>m.day?m.day+' апр.':'Без даты';
const status=m=>'<span class="status '+m.status+'">'+names[m.status]+'</span>';
const act=(a,id,label,cls='',extra='')=>`<button class="${cls}" data-act="${a}" data-id="${id}" ${extra}>${label}</button>`;
const choice=(a,id,label,on)=>act(a,id,label,'','aria-pressed="'+on+'"');
const empty=t=>`<p class="empty">${t}</p>`;
function toast(t){
  $('#toast').textContent=t;
  $('#toast').classList.add('show');
  clearTimeout(timer);
  timer=setTimeout(()=>$('#toast').classList.remove('show'),3200);
}
function save(t){
  try{localStorage.setItem(key,JSON.stringify(state));}
  catch{t+=' · Данные останутся только до перезагрузки';}
  $('#modal').close();render();toast(t);
}
window.addEventListener('storage',e=>{
  if(e.key===key){state=e.newValue?JSON.parse(e.newValue):fresh();$('#modal').close();render();toast('Данные обновлены');}
});
function render(){
  const admin=location.hash==='#admin';
  $('#public').hidden=admin;$('#admin').hidden=!admin;
  document.body.classList.toggle('managing',admin);
  $('.open').textContent=state.open?'Подать заявку ↗':'Заявки закрыты';
  $('.open').disabled=!state.open;
  if(admin){dashboard();return;}
  const list=publicGames(), m=list.find(g=>g.status==='live')||list.find(g=>!winner(g)&&g.players.every(Boolean))||list.at(-1);
  $('#ticker').innerHTML=m?act('match',m.id,`<span class="tickerTitle">${status(m)} <span>${cats[m.cat]}　 /　 ${getRoundName(m.size)}</span></span>
    <span class="duel">${player(m.players[0])} <em>${m.score?m.score.join(' : '):m.time||'VS'}</em> ${player(m.players[1])}</span>
    <span class="more">К матчу <span>↗</span></span>`,'tickerBtn'):'';
  calendar();bracket();
}
function sides(m){
  return m.players.map((id,i)=>`<span class="side ${id&&winner(m)===id?'won':''}">
  <span>${m.status==='bye'&&i===1?'BYE':player(id)}</span><strong>${m.score?.[i]??''}</strong></span>`).join('');
}
function row(m,edit=false){
  return act(edit?'edit':'match',m.id,`
  <span class="when">${date(m)}<b>${m.time||'—'}</b></span>
  <span class="versus">${sides(m)}</span>
  <span class="meta">${cats[m.cat]}<br>${getRoundName(m.size)}</span>
  ${status(m)}<span class="go">↗</span>`,'fixture');
}
let comparePublic=false, compareDesk=false;
const selectedPairs={};
function performanceFor(matches,id){
  let played=0,wins=0,won=0,lost=0;
  for(const m of matches){
    const i=m.players.indexOf(id);
    if(i<0||m.status!=='finished'||!m.score)continue;
    played++;
    if(winner(m)===id)wins++;
    won+=m.score[i];lost+=m.score[1-i];
  }
  return [played,wins,played-wins,won,lost,won+lost?Math.round(100*won/(won+lost)):null];
}
function matchTabs(desk){
  const on=desk?compareDesk:comparePublic;
  return '<div class="switch matchTabs" role="group" aria-label="Вкладки матчей">'+
    choice('view',desk?'desk-list':'list',desk?'Список матчей':'Расписание',!on)+
    choice('view',desk?'desk-h2h':'h2h','Head-to-Head',on)+'</div>';
}
function comparison(desk){
  const all=(desk?games():publicGames()).filter(m=>m.cat===(desk?adminCat:filter));
  const list=all.filter(m=>m.players.every(Boolean));
  if(!list.length)return empty('Сравнение появится, когда в сетке определится первая пара.');
  const key=(desk?'desk':'site')+list[0].cat;
  const ids=[...new Set(all.flatMap(m=>m.players).filter(Boolean))].sort((a,b)=>person(a).name.localeCompare(person(b).name,'ru'));
  const first=list.find(m=>m.status==='live')||list.find(m=>m.status==='scheduled')||list.at(-1);
  let pair=selectedPairs[key];
  if(!pair?.every(id=>ids.includes(id)))pair=selectedPairs[key]=[...first.players];
  const meeting=list.find(m=>pair.every(id=>m.players.includes(id)));
  const stats=pair.map(id=>performanceFor(list,id));
  const encounters=list.filter(m=>m.status==='finished'&&pair.every(id=>m.players.includes(id)));
  const vs=pair.map(id=>encounters.filter(m=>winner(m)===id).length);
  const picker=i=>'<select aria-label="Игрок '+(i+1)+'" data-pair="'+key+'" data-side="'+i+'">'+ids.map(id=>
    '<option value="'+esc(id)+'" '+(id===pair[i]?'selected':id===pair[1-i]?'disabled':'')+'>'+player(id)+'</option>').join('')+'</select>';
  const metrics=['Матчи','Победы','Поражения','Выиграно геймов','Проиграно геймов','Доля выигранных геймов'];
  return `<div class="h2h">
    <div class="rivals">${picker(0)}<b>VS</b>${picker(1)}</div>
    <div class="duels"><b>${vs[0]}</b><span>Личные встречи<br><small>NIS OPEN 2027</small></span><b>${vs[1]}</b></div>
    <div class="figures">${metrics.map((label,i)=>{
      const [a,b]=stats.map(s=>s[i]);
      const print=n=>n==null?'—':n+(i===5?'%':'');
      const bar=n=>n==null?0:100*n/(i===5?100:Math.max(a,b,1));
      return `<div><b>${print(a)}</b><i style="--v:${bar(a)}%"></i><span>${label}</span><i style="--v:${bar(b)}%"></i><b>${print(b)}</b></div>`;
    }).join('')}</div>
    <div class="summary"><span>Статистика за турнир по завершённым матчам. Свободные проходы и технические победы исключены.</span>
    ${meeting?act(desk?'edit':'match',meeting.id,getRoundName(meeting.size)+' · '+names[meeting.status]+' ↗'):'<strong>В сетке пока нет такой пары</strong>'}</div>
  </div>`;
}
document.addEventListener('change',e=>{
  const {pair,side}=e.target.dataset;
  if(!pair)return;
  selectedPairs[pair][side]=e.target.value;
  const desk=pair.startsWith('desk');
  if(desk)dashboard();else calendar();
  $('[data-pair="'+pair+'"][data-side="'+side+'"]').focus({preventScroll:true});
});
function calendar(){
  $('#matchViews').innerHTML=matchTabs(false);
  $('#days').hidden=$('#stage').hidden=comparePublic;
  $('#comparison').hidden=!comparePublic;
  $('#scheduleCat option').disabled=comparePublic;
  if(comparePublic&&!filter)filter=publicGames().find(m=>m.status==='live')?.cat||publicGames()[0]?.cat||'boys';
  $('#scheduleCat').value=filter;
  $('#comparison').innerHTML=comparePublic?comparison(false):'';
  if(comparePublic)return;
  $('#days').innerHTML=stages.map(([d,t],i)=>choice('stage',i,'<b>'+d+'</b><span>'+t+'</span>',i===stage)).join('');
  $('#days').style.setProperty('--stage',stage);
  const matches=publicGames().filter(m=>m.day&&stageFor(m.day)===stage&&(!filter||filter===m.cat));
  $('#stage').innerHTML=matches.map(m=>row(m)).join('')||empty(stage===3?'Резерв на случай дождя. Перенесённых матчей пока нет.':'На эти даты пока нет опубликованных матчей.');
}
function bracket(){
  $('#categories').innerHTML=Object.keys(cats).map(c=>choice('category',c,cats[c],c===cat)).join('');
  const el=$('#bracket'), list=state.draws[cat];
  if(!state.published[cat]||!list?.length){el.innerHTML=empty('Сетка появится после публикации жеребьёвки.');return;}
  const sizes=[...new Set(list.map(m=>m.size))];
  if(!sizes.includes(round))round=sizes[0];
  const index=sizes.indexOf(round);
  let html='<div class="rounds">'+sizes.map(s=>choice('round',s,getRoundName(s),s===round)).join('')+'</div>';
  const shown=sizes.slice(index,index+3);
  const champ=winner(list.at(-1));
  html+='<div class="tree" tabindex="0" aria-label="Раунды сетки">';
  shown.forEach((s,col)=>{
    html+='<div class="column"><small>'+getRoundName(s)+'</small>';
    for(const m of list.filter(m=>m.size===s)){
      const bye=m.status==='bye';
      const note=bye?'Проход без игры':m.status==='scheduled'?date(m)+' · '+(m.time||'—'):names[m.status];
      html+=`<div class="slot">${act('match',m.id,`<span class="matchHead">${String(m.i+1).padStart(2,'0')}　 /　 ${note}</span>${sides(m)}`,'match '+m.status,bye?'disabled':'')}</div>`;
    }
    html+='</div>';
  });
  if(shown.includes(2))html+='<div class="column trophy"><small>Победитель</small><div class="slot"><div><img src="mark.svg" width="42" alt="">'+(champ?player(champ):'После финала')+'</div></div></div>';
  el.innerHTML=html+'</div>';
  const active=el.querySelector('[aria-pressed=true]');
  active.parentElement.scrollLeft=active.offsetLeft-12;
}
function show(title,body,tag='NIS Open　 /　 Демо'){
  const dialog=$('#modal');
  dialog.innerHTML=act('close','','×','close','aria-label="Закрыть"')+'<small>'+tag+'</small><h2 id="modalTitle">'+title+'</h2>'+body+'<p id="error" role="alert"></p>';
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function detail(m){
  show(getRoundName(m.size),`
    ${status(m)}<div class="detailScore">${sides(m)}</div>
    <p>${date(m)}　 /　 ${m.time||'Время уточняется'}<br>Корт НИШ ХБН, Караганда</p>
    ${winner(m)?'<p>Победа — '+player(winner(m))+'</p>':''}
    <div class="tools">${act('locate',m.id,'Показать в сетке →')}
    ${m.players.every(Boolean)?act('compare',m.id,'Head-to-Head','subtle'):''}
    ${m.day&&m.time&&!winner(m)&&m.status!=='postponed'?act('ics',m.id,'В календарь ↓','subtle'):''}</div>`,cats[m.cat]+'　 /　 Демо');
}
function download(text,name,mime){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:mime}));a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function ics(m){
  const stamp=d=>d.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  const start=new Date('2027-04-'+m.day+'T'+m.time+':00+05:00');
  download(['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NIS//Demo//RU','BEGIN:VEVENT','UID:'+m.id+'@nis-demo-2027','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(start),'DTEND:'+stamp(new Date(+start+30*60000)),'SUMMARY:NIS Open (демо) '+cats[m.cat],'LOCATION:Корт НИШ Караганда','END:VEVENT','END:VCALENDAR',''].join('\r\n'),'nis-'+m.id+'.ics','text/calendar');
}
const opts=(values,v)=>values.map(x=>'<option '+(x==v?'selected':'')+'>'+x+'</option>').join('');
function register(){
  const alias='Игрок №'+(state.entries.length+1);
  show('Заявка на турнир',`<p>Тестовая заявка останется в этом браузере. Вместо личных данных используем псевдоним <strong>${alias}</strong>.</p>
  <form id="signup"><label>Класс<select name="grade">${opts([7,8,9,10,11,12],10)}</select></label>
  <label>Разряд<select name="cat"><option value="boys">Юноши</option><option value="girls">Девушки</option></select></label>
  <label>Уровень<select name="level">${opts(['Начинающий','Любитель','Продвинутый'],'Любитель')}</select></label>
  <label><input type="checkbox" name="racket"> Нужна ракетка</label>
  <button>Создать демо-заявку ↗</button></form>`);
  $('#signup').onsubmit=e=>{
    e.preventDefault();
    const f=new FormData(e.target);
    state.entries.push({id:'local'+state.entries.length,name:alias,grade:f.get('grade'),cat:f.get('cat'),level:f.get('level'),racket:f.has('racket'),status:'pending'});
    adminCat=f.get('cat');tab='Заявки';query='';save('Демо-заявка создана');
    show('Заявка на рассмотрении',`<p>${alias} · ${cats[adminCat]}. Проверь, как заявка выглядит для организатора.</p>${act('admin','','Открыть кабинет ↗')}`);
  };
}
const poster=$('.poster');
poster.onpointermove=e=>{
  if(motion.matches || e.pointerType!=='mouse')return;
  const r=poster.getBoundingClientRect();
  poster.style.setProperty('--x',((e.clientX-r.left)/r.width-.5)*16+'px');
  poster.style.setProperty('--y',((e.clientY-r.top)/r.height-.5)*12+'px');
};
poster.onpointerleave=()=>{poster.style.setProperty('--x','0px');poster.style.setProperty('--y','0px')};


const roster=c=>state.entries.filter(p=>p.cat===c&&p.status==='approved');
const labels={pending:'Ожидает',approved:'Принят',rejected:'Отклонён',withdrawn:'Снятие'};
function dashboard(){
  $('#adminTabs').innerHTML=['Матчи','Заявки','Сетка'].map(t=>choice('tab',t,t,t===tab)).join('')+
   act('csv','','Список ↓','subtle')+act('registration','',state.open?'Закрыть регистрацию':'Открыть регистрацию','subtle');
  const list=roster(adminCat), played=games().filter(m=>m.cat===adminCat&&winner(m)).length;
  const stats=[['В составе',list.length],['Заявок в ожидании',state.entries.filter(e=>e.cat===adminCat&&e.status==='pending').length],['Нужна ракетка',list.filter(e=>e.racket).length],['Сыграно',played]];
  const draw=state.draws[adminCat]||[], visible=state.published[adminCat];
  $('#board').innerHTML='<div class="switch">'+Object.keys(cats).map(c=>choice('adminCat',c,cats[c],adminCat===c)).join('')+'</div>'+
    '<div class="stats">'+stats.map(([s,n])=>'<div>'+s+'<b>'+n+'</b></div>').join('')+'</div>'+
    (tab==='Матчи'?matchTabs(true):'')+
    (tab==='Матчи'&&compareDesk?comparison(true):tab==='Сетка'?`<h3>${visible?'Сетка опубликована':'Сетка скрыта'}</h3>
    <p>Сетка в демо видна только в этом браузере. Новый состав попадёт в неё после жеребьёвки.</p>
    <div class="tools">${act('publish','',visible?'Скрыть с сайта':'Опубликовать в демо','',draw.length?'':'disabled')}
    ${act('redraw','','Новая жеребьёвка','subtle',list.length<2||list.length>64?'disabled':'')}</div>
    <p>${draw.length?'Первый круг · '+getRoundName(draw[0].size):'Недостаточно игроков'}</p>
    ${draw.filter(m=>m.size===draw[0].size).map(m=>'<div class="pair">'+player(m.players[0])+'　 /　 '+(m.players[1]?player(m.players[1]):'BYE')+'</div>').join('')}`:
    '<input id="query" type="search" placeholder="Поиск по имени" aria-label="Поиск по имени" value="'+esc(query)+'"><div id="results"></div>');
  if($('#query')){$('#query').oninput=e=>{query=e.target.value;results();};results();}
}
function results(){
  const found=p=>p?.name.toLowerCase().includes(query.toLowerCase().trim());
  $('#results').innerHTML=(tab==='Матчи'?games().filter(m=>m.cat===adminCat&&(!query||m.players.some(id=>found(person(id)))))
    .sort((a,b)=>Number(!!winner(a))-Number(!!winner(b))).map(m=>row(m,true)):
    state.entries.filter(p=>p.cat===adminCat&&found(p)).reverse().map(p=>
      `<div class="entry"><div><strong>${esc(p.name)}</strong> · ${p.grade} кл. · ${labels[p.status]}<br>${p.racket?'Нужна ракетка':'Своя ракетка'}${p.level?' · '+p.level:''}</div>
      <div class="tools">${p.status==='pending'?act('approve',p.id,'Принять')+act('reject',p.id,'Отклонить','subtle'):p.status==='approved'?act('withdraw',p.id,'Снять','subtle'):act('restore',p.id,'Пересмотреть','subtle')}</div></div>`)).join('')||empty('Ничего не найдено');
}
function redraw(){
  const list=roster(adminCat);
  if(list.length<2||list.length>64||!confirm('Создать сетку заново? Демо-результаты и расписание этого разряда сбросятся.'))return;
  const d=generateDraw(list.map(p=>({...p,category:p.cat})),adminCat);
  state.draws[adminCat]=makeRounds(adminCat,d.matches.map(m=>[m.player1.id,m.player2?.id??null]));
  state.published[adminCat]=false;
  save('Новая сетка скрыта до публикации');
}
function withdraw(p){
  const list=state.draws[p.cat];
  const current=list.find(m=>m.players.includes(p.id)&&!winner(m));
  if(current&&!current.players.every(Boolean))return toast('Дождись определения соперника для технической победы');
  if(!confirm('Снять игрока? '+(current?'Сопернику будет засчитана техническая победа.':'Состоявшиеся матчи сохранятся.')))return;
  if(current){
    current.status='walkover';current.walk=current.players.find(id=>id!==p.id);current.score=null;advance(list);
  }
  p.status='withdrawn';save('Игрок снят');
}
function edit(m){
  const ready=m.players.every(Boolean);
  show(getRoundName(m.size),`<div class="detailScore">${sides(m)}</div>
    <form id="matchForm"><div class="fields">
    <label>День апреля<select name="day">${opts(['Без даты',...Array.from({length:12},(_,i)=>19+i)],m.day||'Без даты')}</select></label>
    <label>Начало<input type="time" name="time" value="${m.time}"></label></div>
    <label>Статус<select id="state" name="status">${Object.keys(names).filter(x=>ready||['scheduled','postponed'].includes(x)).map(x=>'<option value="'+x+'" '+(x===m.status?'selected':'')+'>'+names[x]+'</option>').join('')}</select></label>
    <div class="fields" id="scores">${m.players.map((id,i)=>`<label>${player(id)}<input type="number" min="0" max="4" name="s${i}" value="${m.score?.[i]??0}"></label>`).join('')}</div>
    <label id="walk">Техническая победа<select name="walk">${m.players.map(id=>'<option value="'+id+'" '+(m.walk===id?'selected':'')+'>'+player(id)+'</option>').join('')}</select></label>
    <p>${ready?'Демо-матч до 4 геймов. При смене победителя сбросятся зависимые результаты.':'Счёт доступен, когда определены оба игрока.'}</p>
    <button>Сохранить изменения</button></form>`,cats[m.cat]+'　 /　 Демо');
  const mode=$('#state');
  mode.onchange=()=>{
    $('#scores').hidden=!['live','finished'].includes(mode.value);
    $('#walk').hidden=mode.value!=='walkover';
    $$('#scores input').forEach(x=>x.required=!$('#scores').hidden);
  };mode.onchange();
  $('#matchForm').onsubmit=e=>{
    e.preventDefault();
    const f=new FormData(e.target),day=Number(f.get('day'))||null,time=f.get('time'),status=f.get('status');
    const score=$('#scores').hidden?null:[+f.get('s0'),+f.get('s1')];
    const fail=t=>$('#error').textContent=t;
    if(!!day!==!!time)return fail('Укажи и день, и время или очисти оба поля.');
    const rest=games().filter(x=>x.id!==m.id);
    if(status==='live'&&rest.some(x=>x.status==='live'))return fail('На корте уже идёт матч.');
    if(status==='live'&&Math.max(...score)>=4)return fail('При четырёх геймах заверши матч.');
    if(status==='finished'&&(Math.max(...score)!==4||score[0]===score[1]))return fail('Победителю нужно 4 гейма, сопернику — от 0 до 3.');
    const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
    if(day&&status!=='postponed'&&rest.some(x=>x.day===day&&x.status!=='postponed'&&Math.abs(mins(x.time)-mins(time))<30))return fail('Корт занят. Оставь между стартами хотя бы 30 минут.');
    const updated={...m,status,score,day,time,walk:status==='walkover'?f.get('walk'):null};
    if(winner(m)&&winner(m)!==winner(updated)&&!confirm('Изменить победителя и сбросить зависимые результаты?'))return;
    Object.assign(m,updated);advance(state.draws[m.cat]);save('Матч обновлён');
  };
}
function jump(m){
  cat=m.cat;round=m.size;$('#modal').close();bracket();
  history.pushState(null,'','#draw');
  const target=$('#bracket [data-id="'+m.id+'"]');
  target?.scrollIntoView({block:'center',inline:'center'});target?.focus({preventScroll:true});
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-act]');if(!b)return;
  const {act:a,id}=b.dataset;
  switch(a){
    case 'view':
      if(id.startsWith('desk')){compareDesk=id==='desk-h2h';dashboard();}
      else{comparePublic=id==='h2h';calendar();}
      document.querySelector('[data-act="view"][data-id="'+id+'"]').focus({preventScroll:true});
      break;
    case 'compare':{
      const m=get(id);
      $('#modal').close();
      if(document.fullscreenElement)await document.exitFullscreen();
      $('#draw').classList.remove('full');syncSize();
      filter=m.cat;selectedPairs['site'+filter]=[...m.players];comparePublic=true;
      calendar();$('#plan').scrollIntoView();break;
    }
    case 'stage':stage=+id;calendar();$('#stage').scrollTop=0;$('#days button[aria-pressed=true]').focus({preventScroll:true});$('#days button[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});break;
    case 'category':cat=id;bracket();break;
    case 'round':round=+id;bracket();break;
    case 'register':register();break;
    case 'close':$('#modal').close();break;
    case 'admin':$('#modal').close();location.hash='admin';break;
    case 'match':detail(get(id));break;
    case 'locate':jump(get(id));break;
    case 'ics':ics(get(id));break;
    case 'expand':
      if(document.fullscreenElement)await document.exitFullscreen();
      else try{await $('#draw').requestFullscreen();}catch{$('#draw').classList.toggle('full');syncSize();}
      break;
    case 'edit':edit(get(id));break;
    case 'adminCat':adminCat=id;query='';dashboard();break;
    case 'tab':tab=id;query='';dashboard();break;
    case 'registration':state.open=!state.open;save(state.open?'Приём открыт':'Приём закрыт');break;
    case 'reset':if(confirm('Вернуть начальные данные демо?')){state=fresh();query='';save('Демо восстановлено');}break;
    case 'redraw':redraw();break;
    case 'publish':state.published[adminCat]=!state.published[adminCat];save('Видимость изменена');break;
    case 'approve':case 'reject':case 'restore':
      person(id).status={approve:'approved',reject:'rejected',restore:'pending'}[a];save('Заявка обновлена');break;
    case 'withdraw':withdraw(person(id));break;
    case 'csv':
      download('\uFEFFУчастник;Разряд;Класс;Ракетка\n'+state.entries.filter(p=>p.status==='approved').map(p=>[p.name,cats[p.cat],p.grade,p.racket?'Нужна':'Своя'].join(';')).join('\n'),'nis-open-demo.csv','text/csv');break;
  }
});
function syncSize(){
  const full=document.fullscreenElement||$('#draw').classList.contains('full');
  $('[data-act=expand]').textContent=full?'Свернуть ×':'На весь экран ⛶';
}
document.addEventListener('fullscreenchange',syncSize);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal').open){$('#draw').classList.remove('full');syncSize();}});
$('#scheduleCat').onchange=e=>{filter=e.target.value;calendar();};
function route(){
  render();
  if(['#top','#admin',''].includes(location.hash))scrollTo({top:0,behavior:'instant'});
  else document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
window.addEventListener('hashchange',route);
route();
if(!motion.matches&&'IntersectionObserver' in window){
  const reveal=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
    if(!isIntersecting)return;
    target.animate([{opacity:.25,transform:'translateY(22px)'},{opacity:1,transform:'none'}],{duration:550,easing:'ease-out'});
    reveal.unobserve(target);
  }));
  $$('.heading,.print,.faq').forEach(el=>reveal.observe(el));
}
