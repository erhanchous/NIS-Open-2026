const $ = s=>document.querySelector(s);
const $$ = s=>[...document.querySelectorAll(s)];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={live:'На корте',finished:'Завершён',postponed:'Перенос',scheduled:'По плану',walkover:'Тех. победа'};
const all=$$;
const hints=[
 'Первые матчи планируем после уроков, с 16:20. Пары определит жеребьёвка.',
 '24 апреля планируем длинный игровой день. 26 апреля завершим четвертьфиналы.',
 '27 апреля планируем полуфиналы девушек, 28 апреля — юношей.',
 'День для перенесённых матчей, если из-за погоды корт будет закрыт.',
 'Два одиночных финала и церемония награждения на школьном корте.'
];
// ===== РЕГИСТРАЦИЯ NIS OPEN =====

const form = $('form');
const send = $('#send');
const msg = $('#msg');
const modal = $('#close').closest('dialog');

let tournament = null;

send.disabled = true;
send.textContent = 'Загрузка...';

// Получение информации о турнире
async function loadTournament() {
    try {
        const response = await fetch(
            `${season.url}/rest/v1/tournaments?season=eq.${season.year}&select=id,name,registration_open`,
            {
                headers: {
                    apikey: season.key
                }
            }
        );

        if (!response.ok) throw new Error('Ошибка подключения');

        const data = await response.json();

        if (!data.length) throw new Error('Турнир не найден');

        tournament = data[0];

        const isOpen = tournament.registration_open === true;

        all('.open').forEach(button => {
            button.disabled = !isOpen;
            button.textContent = isOpen
                ? 'Регистрация ↗'
                : 'Регистрация закрыта';
        });

        $('#mode').textContent = isOpen
            ? 'NIS OPEN 2027'
            : 'Регистрация пока закрыта';

        send.disabled = !isOpen;

        send.textContent = isOpen
            ? 'Отправить заявку'
            : 'Регистрация закрыта';

    } catch (error) {
        tournament = null;
        $('.open').textContent='Регистрация недоступна';
        send.disabled = true;
        send.textContent = 'Регистрация недоступна';
        msg.textContent = 'Не удалось загрузить турнир.';
        console.error(error);
    }
}

// Открытие формы
all('.open').forEach(button => {
    button.onclick = () => {
        msg.textContent = '';
        modal.showModal();
    };
});

// Закрытие формы
$('#close').onclick = () => modal.close();

// Отправка заявки
form.onsubmit = async event => {
    event.preventDefault();

    if (!tournament?.registration_open || send.disabled) return;

    const data = new FormData(form);

    const levels = {
        'Начинающий': 'beginner',
        'Любитель': 'intermediate',
        'Продвинутый': 'advanced'
    };

    const registration = {
        tournament_id: tournament.id,
        full_name: data.get('player').trim(),
        email: data.get('email').trim().toLowerCase(),
        grade: Number(data.get('grade')),
        category: data.get('category'),
        skill_level: levels[data.get('level')],
        needs_racket: data.has('racket')
    };

    if (registration.full_name.length < 2) {
        msg.textContent = 'Введите имя и фамилию.';
        return;
    }

    send.disabled = true;
    send.textContent = 'Отправка...';
    msg.textContent = '';

    try {
        const response = await fetch(
            `${season.url}/rest/v1/registrations`,
            {
                method: 'POST',
                headers: {
                    apikey: season.key,
                    'Content-Type': 'application/json',
                    Prefer: 'return=minimal'
                },
                body: JSON.stringify(registration),
                signal: AbortSignal.timeout(12000)
            }
        );

        if (response.status === 409) {
            msg.textContent =
                'Проверьте, не подавали ли вы заявку ранее.';
            return;
        }

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        form.reset();

        msg.style.color = '#167347';
        msg.textContent =
            'Заявка отправлена! Ожидайте подтверждения организатора.';

    } catch (error) {
        msg.style.color = '#b74023';
        msg.textContent =
            'Не удалось подтвердить отправку. Обновите страницу и попробуйте снова.';

        console.error(error);

    } finally {
        send.disabled = !tournament?.registration_open;
        send.textContent = 'Отправить заявку';
    }
};


const cats={boys:'Юноши',girls:'Девушки'}, stages=season.days;
let stage=0,filter='',cat='boys',round=0,busy=false,signature='';
let state={entries:[],draws:{boys:[],girls:[]},published:{}};
const winner=m=>m.winner;
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Almaty',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function mapMatch(r,visible){
  const parts=r.scheduled_at?Object.fromEntries(clock.formatToParts(new Date(r.scheduled_at)).map(x=>[x.type,x.value])):{};
  const day=Number(parts.day);
  const slot=parts.month==='04'&&day>=19&&day<=30?
    (day<=23?0:day<=26?1:day<=28?2:day===29?3:4):
    (r.round_size>=16?0:r.round_size===8?1:r.round_size===4?2:4);
  const safe=id=>visible.has(r.category+':'+id)?String(id):null;
  return {id:String(r.id),cat:r.category,size:r.round_size,i:r.match_number-1,status:r.status,stage:slot,
    players:[safe(r.player1_id),safe(r.player2_id)],winner:safe(r.winner_id),
    score:['live','finished'].includes(r.status)?[r.player1_score,r.player2_score]:null,
    day,at:r.scheduled_at,court:r.court,label:day?parts.day+'.'+parts.month:'',
    time:day?parts.hour+':'+parts.minute:''};
}
async function publishedRows(table,fields,extra=''){
  const res=await fetch(season.url+'/rest/v1/'+table+'?select='+fields+'&tournament_id=eq.'+tournament.id+extra,
    {headers:{apikey:season.key},cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('HTTP '+res.status);
  return res.json();
}
async function refreshMatches(){
  if(busy||document.hidden||!tournament)return;
  busy=true;
  try{
    const rows=await publishedRows('matches','id,category,round_size,match_number,player1_id,player2_id,winner_id,player1_score,player2_score,status,scheduled_at,court','&is_published=eq.true&order=round_size.desc,match_number.asc');
    // Public role sees only published players via RLS. Do not fetch contact data.
    const people=rows.length?await publishedRows('players','id,display_name,category','&order=id.asc'):[];
    const sig=JSON.stringify([rows,people]);
    $('#feed').textContent='';
    if(sig===signature)return;
    const visible=new Set(people.map(p=>p.category+':'+p.id));
    const draws={boys:[],girls:[]};
    for(const r of rows)if(Object.hasOwn(cats,r.category)&&(Object.hasOwn(names,r.status)||r.status==='bye'))draws[r.category].push(mapMatch(r,visible));
    state={entries:people.map(p=>({id:String(p.id),name:p.display_name})),draws,published:{boys:true,girls:true}};
    if(!signature&&!draws.boys.length&&draws.girls.length)cat='girls';
    signature=sig;
    const opened=$('#modal').dataset.match;
    const scroll=$('#stage').scrollTop;
    const offset=$('#bracket .tree')?.scrollLeft;
    render();
    $('#stage').scrollTop=scroll;
    if(offset && $('#bracket .tree'))$('#bracket .tree').scrollLeft=offset;
    if($('#modal').open){if(get(opened))detail(get(opened));else $('#modal').close();}
  }catch{
    $('#feed').textContent='Не удалось обновить матчи. Повторим через 30 секунд.';
  }finally{busy=false;}
}
const person=id=>state.entries.find(e=>e.id===id);
const player=id=>esc(person(id)?.name||'Уточняется');
const byDate=(a,b)=>(a.day||99)-(b.day||99)||a.time.localeCompare(b.time);
const games=()=>Object.values(state.draws).flat().filter(m=>m.status!=='bye').sort(byDate);
const publicGames=()=>games().filter(m=>state.published[m.cat]);
const get=id=>games().find(m=>m.id===id);
const date=m=>m.label||'Без даты';
const status=m=>'<span class="status '+m.status+'">'+names[m.status]+'</span>';
const act=(a,id,label,cls='',extra='')=>`<button class="${cls}" data-act="${a}" data-id="${id}" ${extra}>${label}</button>`;
const choice=(a,id,label,on)=>act(a,id,label,'','aria-pressed="'+on+'"');
const empty=t=>`<p class="empty">${t}</p>`;
function render(){
  const list=publicGames(), m=list.find(g=>g.status==='live'&&g.players.every(Boolean))||list.find(g=>!winner(g)&&g.players.every(Boolean))||list.filter(g=>g.players.every(Boolean)).at(-1);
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
  <span class="meta">${cats[m.cat]}<br> ${getRoundName(m.size)}</span>
  ${status(m)}<span class="go">↗</span>`,'fixture');
}
let comparePublic=false;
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
function matchTabs(){
  const on=comparePublic;
  return '<div class="switch matchTabs" role="group" aria-label="Вкладки матчей">'+
    choice('view','list','Расписание',!on)+
    choice('view','h2h','Head-to-Head',on)+'</div>';
}
function comparison(){
  const all=publicGames().filter(m=>m.cat===filter);
  const list=all.filter(m=>m.players.every(Boolean));
  if(!list.length)return empty('После публикации пар здесь можно будет сравнить личные встречи, победы и процент выигранных геймов.');
  const key='site'+list[0].cat;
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
    ${meeting?act('match',meeting.id,getRoundName(meeting.size)+' · '+names[meeting.status]+' ↗'):'<strong>В сетке пока нет такой пары</strong>'}</div>
  </div>`;
}
document.addEventListener('change',e=>{
  const {pair,side}=e.target.dataset;
  if(!pair)return;
  selectedPairs[pair][side]=e.target.value;
  calendar();
  $('[data-pair="'+pair+'"][data-side="'+side+'"]').focus({preventScroll:true});
});
function calendar(){
  $('#matchViews').innerHTML=matchTabs();
  $('#days').hidden=$('#stage').hidden=comparePublic;
  $('#comparison').hidden=!comparePublic;
  $('#scheduleCat option').disabled=comparePublic;
  if(comparePublic&&!filter)filter=publicGames().find(m=>m.status==='live')?.cat||publicGames()[0]?.cat||'boys';
  $('#scheduleCat').value=filter;
  $('#comparison').innerHTML=comparePublic?comparison():'';
  if(comparePublic)return;
  $('#days').innerHTML=stages.map(([d,t],i)=>choice('stage',i,'<b>'+d+'</b><span>'+t+'</span>',i===stage)).join('');
  $('#days').style.setProperty('--stage',stage);
  const matches=publicGames().filter(m=>m.stage===stage&&(!filter||filter===m.cat));
  $('#stage').innerHTML=matches.map(m=>row(m)).join('')||empty(hints[stage]);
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
function show(title,body,tag='NIS Open　 /　 NIS OPEN'){
  const dialog=$('#modal');
  dialog.innerHTML=act('close','','×','close','aria-label="Закрыть"')+'<small>'+tag+'</small><h2 id="modalTitle">'+title+'</h2>'+body+'<p id="error" role="alert"></p>';
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function detail(m){
  $("#modal").dataset.match=m.id;
  show(getRoundName(m.size),`
    ${status(m)}<div class="detailScore">${sides(m)}</div>
    <p>${date(m)}　 /　 ${m.time||'Время уточняется'}<br>${esc(m.court||'Корт НИШ ХБН, Караганда')}</p>
    ${winner(m)?'<p>Победа — '+player(winner(m))+'</p>':''}
    <div class="tools">${act('locate',m.id,'Показать в сетке →')}
    ${m.players.every(Boolean)?act('compare',m.id,'Head-to-Head','subtle'):''}
    ${m.at&&m.time&&!winner(m)&&m.status!=='postponed'?act('ics',m.id,'В календарь ↓','subtle'):''}</div>`,cats[m.cat]+'　 /　 NIS OPEN');
}
function download(text,name,mime){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:mime}));a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function ics(m){
  const stamp=d=>d.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  const start=new Date(m.at);
  download(['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NIS//NIS Open//RU','BEGIN:VEVENT','UID:'+m.id+'@nis-open-2027','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(start),'DTEND:'+stamp(new Date(+start+30*60000)),'SUMMARY:NIS Open '+cats[m.cat],'LOCATION:Корт НИШ Караганда','END:VEVENT','END:VCALENDAR',''].join('\r\n'),'nis-'+m.id+'.ics','text/calendar');
}
const poster=$('.poster');
poster.onpointermove=e=>{
  if(motion.matches || e.pointerType!=='mouse')return;
  const r=poster.getBoundingClientRect();
  poster.style.setProperty('--x',((e.clientX-r.left)/r.width-.5)*16+'px');
  poster.style.setProperty('--y',((e.clientY-r.top)/r.height-.5)*12+'px');
};
poster.onpointerleave=()=>{poster.style.setProperty('--x','0px');poster.style.setProperty('--y','0px')};
function jump(m){
  cat=m.cat;round=m.size;$('#modal').close();bracket();
  history.pushState(null,'','#draw');
  const target=$('#bracket [data-act="match"][data-id="'+m.id+'"]');
  target?.scrollIntoView({block:'center',inline:'center'});target?.focus({preventScroll:true});
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-act]');if(!b)return;
  const {act:a,id}=b.dataset;
  switch(a){
    case 'view':
      comparePublic=id==='h2h';calendar();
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
    case 'category':cat=id;round=0;bracket();break;
    case 'round':round=+id;bracket();break;
    case 'close':$('#modal').close();break;
    case 'match':detail(get(id));break;
    case 'locate':jump(get(id));break;
    case 'ics':ics(get(id));break;
    case 'expand':
      if(document.fullscreenElement)await document.exitFullscreen();
      else if($('#draw').classList.contains('full')){$('#draw').classList.remove('full');syncSize();}
      else try{await $('#draw').requestFullscreen();}catch{$('#draw').classList.toggle('full');syncSize();}
      break;
  }
});
function syncSize(){
  const full=document.fullscreenElement||$('#draw').classList.contains('full');
  $('[data-act=expand]').textContent=full?'Свернуть ×':'На весь экран ⛶';
}
document.addEventListener('fullscreenchange',syncSize);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal').open){$('#draw').classList.remove('full');syncSize();}});
$('#scheduleCat').onchange=e=>{filter=e.target.value;calendar();};
if(!motion.matches&&'IntersectionObserver' in window){
  const reveal=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
    if(!isIntersecting)return;
    target.animate([{opacity:.25,transform:'translateY(22px)'},{opacity:1,transform:'none'}],{duration:550,easing:'ease-out'});
    reveal.unobserve(target);
  }));
  $$('.heading,.print,.faq').forEach(el=>reveal.observe(el));
}

render();
loadTournament().then(refreshMatches);
setInterval(refreshMatches,30000);
document.addEventListener("visibilitychange",refreshMatches);
