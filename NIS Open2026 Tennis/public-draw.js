// Public draw. No contact fields, admin client or write operations.
(() => {
  const grid = $('#grid'), note = $('#note'), rounds = $('#rounds');
  const clock = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Almaty', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  });
  const names = {2:'Финал',4:'Полуфиналы',8:'Четвертьфиналы',16:'1/8 финала',32:'1/16 финала',64:'1/32 финала'};
  const labels = {live:'LIVE',finished:'Завершён',scheduled:'Предстоит',postponed:'Перенесён',bye:'Без игры',walkover:'Неявка'};
  let category = 'boys', snapshot, selected, sizes = [], busy = false;
  const wide = matchMedia('(min-width: 980px)'), medium = matchMedia('(min-width: 660px)');

  function examples() {
    const players = [], matches = [];
    for (const cat of ['boys','girls']) {
      const boys = cat === 'boys', offset = boys ? 0 : 10;
      const people = boys
        ? ['А. Садыков','М. Орлов','Д. Ким','Н. Алиев','Р. Омаров','И. Пак','Т. Асанов','С. Волков']
        : ['К. Ахметова','Е. Ли','А. Жумаева','Д. Ким','М. Касымова','С. Бекова','Н. Есенова','Л. Пак'];
      people.forEach((display_name,i)=>players.push({id:offset+i+1,display_name,category:cat}));
      const id = i => i ? offset+i : null;
      function match(size,no,a,b,status,x,y,winner,date) {
        matches.push({category:cat,round_size:size,match_number:no,player1_id:id(a),player2_id:id(b),
          status,player1_score:x,player2_score:y,winner_id:id(winner),court:'Корт №1',
          scheduled_at:date && season.year+'-04-'+date+'+05:00'});
      }
      match(8,1,1,2,'finished',6,3,1);
      match(8,2,3,4,'finished',4,6,4);
      match(8,3,5,6,'finished',6,2,5);
      match(8,4,7,8,boys?'live':'finished',boys?3:6,4,boys?null:7);
      match(4,1,1,4,boys?'scheduled':'finished',6,4,boys?null:1,'28T16:20');
      match(4,2,5,boys?null:7,boys?'scheduled':'live',2,3,null,boys?'28T17:20':'27T17:20');
      match(2,1,boys?null:1,null,'scheduled',null,null,null,boys?'30T17:20':'30T16:20');
    }
    return {players,matches};
  }

  async function read(table, query) {
    const response = await fetch(season.url+'/rest/v1/'+table+'?'+query,{
      headers:{apikey:season.key}, cache:'no-store',signal:AbortSignal.timeout(12000)
    });
    if (!response.ok) throw Error('Draw unavailable');
    return response.json();
  }

  async function published() {
    await window.registrationReady;
    const event = tournament || (await read('tournaments','select=id&season=eq.'+season.year))[0];
    if (!event) throw Error('No season');
    const filter = 'tournament_id=eq.'+event.id+'&is_published=eq.true&select=';
    // Player SELECT grants exclude is_published. RLS exposes only published players to anon.
    const [matches,players] = await Promise.all([
      read('matches',filter+'category,round_size,match_number,player1_id,player2_id,player1_score,player2_score,winner_id,status,scheduled_at,court&order=round_size.desc,match_number.asc'),
      read('players','tournament_id=eq.'+event.id+'&select=id,category,display_name&order=id.asc')
    ]);
    return {matches,players};
  }

  function card(slot,m,number,size,players) {
    const box = add(slot,'article');
    box.className = 'public-match '+(m?.status || 'pending');
    const meta = add(box,'div');
    meta.className='match-meta';
    const when = m?.scheduled_at && clock.format(new Date(m.scheduled_at));
    const info = m?.status==='live' ? m.court : m?.status==='scheduled' && when;
    add(meta,'span', m ? labels[m.status] : 'Ожидается');
    add(meta,'span',info || 'Матч '+number);
    for (const side of [1,2]) {
      const row = add(box,'div');
      const id = m?.['player'+side+'_id'];
      const bye = m?.status==='bye' && !id;
      const winner = id && id===m.winner_id;
      const fallback = id ? 'Участник' : bye ? 'BYE' : size===sizes[0] ? 'Ожидается' :
        'Победитель матча '+(number*2-2+side);
      row.className='match-row'+(winner?' won':'')+(!id?' unknown':'');
      const player = add(row,'span',players.get(id) || fallback);
      if(winner) player.setAttribute('aria-label',player.textContent+' — победитель');
      const showScore = m && ['live','finished'].includes(m.status);
      add(row,'strong',showScore ? m['player'+side+'_score'] ?? '–' : winner?'✓':'–');
    }
  }

  function render() {
    if (!snapshot) return;
    const matches = snapshot.matches.filter(m=>m.category===category);
    const players = new Map(snapshot.players.filter(p=>p.category===category).map(p=>[p.id,p.display_name]));
    const max = Math.max(0,...matches.map(m=>m.round_size));
    sizes = [64,32,16,8,4,2].filter(s=>s<=max);
    grid.replaceChildren();
    if (!sizes.includes(selected)) selected = sizes[0];
    if (rounds.dataset.sizes !== sizes.join()) {
      rounds.replaceChildren();
      rounds.dataset.sizes = sizes.join();
      for(const size of sizes) {
        const btn = add(rounds,'button',names[size]);
        btn.dataset.size = size;
        btn.onclick = () => {selected=size;render()};
      }
    }
    const count = wide.matches?3:medium.matches?2:1;
    const start = Math.max(0,Math.min(sizes.indexOf(selected),sizes.length-count));
    const visible = sizes.slice(start,start+count);
    rounds.hidden = sizes.length<=count;
    for(const btn of rounds.children) btn.setAttribute('aria-pressed',String(+btn.dataset.size===selected));
    if (!max) {
      add(grid,'p','Сетка появится после публикации жеребьёвки.');
      return;
    }
    for(const size of visible) {
      const column = add(grid,'div');
      column.className='draw-column';
      const heading=add(column,'h3',names[size]);
      if(!rounds.hidden && size===selected) heading.className='chosen';
      for(let number=1;number<=size/2;number++) {
        const slot=add(column,'div');
        slot.className='public-slot';
        const m=matches.find(x=>x.round_size===size && x.match_number===number);
        card(slot,m,number,size,players);
      }
    }
  }

  async function refresh() {
    if(busy) return;
    busy=true;
    if(!snapshot) note.textContent='Загружаем сетку…';
    try {
      const data=season.preview?examples():await published();
      if(JSON.stringify(data)!==JSON.stringify(snapshot)) {snapshot=data;render()}
      $('#retry').hidden=true;
      note.textContent=season.preview?'Демо · Вымышленные игроки и счёт':
        'Проверено в '+new Date().toLocaleTimeString('ru-RU',{timeZone:'Asia/Almaty',hour:'2-digit',minute:'2-digit'})+' · Караганда';
    } catch {
      note.textContent=snapshot?'Нет связи. Результаты могут устареть.':'Не удалось загрузить сетку.';
      $('#retry').hidden=false;
    } finally {busy=false}
  }

  all('[data-cat]').forEach(btn=>btn.onclick=()=>{
    category=btn.dataset.cat;
    all('[data-cat]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
    selected=null;render();
  });
  for(const query of [wide,medium]) query.addEventListener('change',render);
  $('#retry').onclick=refresh;
  refresh();
  if(!season.preview){
    setInterval(()=>{if(!document.hidden) refresh()},30000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden) refresh()});
  }
})();
