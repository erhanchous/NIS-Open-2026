const $ = s => document.querySelector(s);
const all = s => document.querySelectorAll(s);
function add(parent,tag,text=''){
  const el=document.createElement(tag);
  el.textContent=text;
  parent.append(el);
  return el;
}
all('.year').forEach(el=>el.textContent=season.year);
const hints=[
 'Первые матчи планируем после уроков, с 16:20. Пары определит жеребьёвка.',
 '24 апреля планируем длинный игровой день. 26 апреля завершим четвертьфиналы.',
 '27 апреля планируем полуфиналы девушек, 28 апреля — юношей.',
 'День для перенесённых матчей, если из-за погоды корт будет закрыт.',
 'Два одиночных финала и церемония награждения на школьном корте.'
];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function enter(el){
  if(!motion.matches && el.animate) el.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:320,easing:'ease-out'});
}
function choose(i){
  all('#days button').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
  const stage=$('#stage');
  stage.replaceChildren();
  add(stage,'b',season.days[i][1]);
  add(stage,'span',hints[i] || 'Время уточняется.');
  enter(stage);
}
season.days.forEach(([date,title],i)=>{
  const b=add($('#days'),'button');
  add(b,'b',date);
  add(b,'span',title);
  b.onclick=()=>choose(i);
});
if(season.days.length) choose(0);
function showDraw(cat){
  all('[data-cat]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cat===cat)));
  const grid=$('#grid');
  grid.replaceChildren();
  $('#note').textContent=season[cat].length?'':(cat==='boys'?'Юноши':'Девушки')+' · Пары появятся после жеребьёвки.';
  for(const round of season[cat]){
    const col=add(grid,'div');
    add(col,'b',round.title);
    for(const [a,b,info] of round.matches){
      const card=add(col,'article');
      add(card,'div',a);
      add(card,'div',b);
      add(card,'small',info);
    }
  }
  grid.scrollLeft=0; enter(grid); enter($("#note"));
}
all('[data-cat]').forEach(b=>b.onclick=()=>showDraw(b.dataset.cat));
showDraw('boys');
const live=Boolean(season.open && season.url && season.key);
const form=$('form'), send=$('#send'), msg=$('#msg'), modal=$('dialog');
if(!live){
  send.textContent='Проверить заполнение';
  all('.open').forEach(b=>b.textContent='Заявка · демо ↗');
}
$('#mode').textContent=live?'Регистрация':'Предпросмотр • отправка отключена';
all('.open').forEach(b=>b.onclick=()=>modal.showModal());
$('#close').onclick=()=>modal.close();
form.oninput=()=>msg.textContent='';
form.onsubmit=async e=>{
  e.preventDefault();
  if(!live){msg.textContent='Форма заполнена. Данные никуда не отправлены.';return}
  if(send.disabled)return;
  const data=Object.fromEntries(new FormData(form));
  data.email=data.email.trim().toLowerCase();
  data.player=data.player.trim();
  data.grade=Number(data.grade);
  data.racket=Boolean(data.racket);
  data.season=season.year;
  send.disabled=true;
  msg.textContent='Отправляем…';
  try{
    const result=await fetch(season.url.replace(/\/$/,'')+'/rest/v1/nis_entries',{
      method:'POST',headers:{apikey:season.key,'Content-Type':'application/json',Prefer:'return=minimal'},
      body:JSON.stringify(data),signal:AbortSignal.timeout(12000)
    });
    if(result.status===409){msg.textContent='Проверь, не подавалась ли заявка ранее.';return}
    if(!result.ok)throw Error();
    form.reset();
    msg.textContent='Заявка отправлена. Дождись подтверждения организатора.';
  }catch{msg.textContent='Не удалось подтвердить отправку. Проверь соединение и повтори попытку.'}
  finally{send.disabled=false}
};

if('IntersectionObserver' in window){
  const reveal=new IntersectionObserver(entries=>{
    entries.forEach(({target,isIntersecting})=>{
      if(!isIntersecting)return;
      enter(target);
      reveal.unobserve(target);
    });
  });
  all('section').forEach(el=>reveal.observe(el));
}
const poster=$('.poster');
poster.onpointermove=e=>{
  if(motion.matches || e.pointerType!=='mouse')return;
  const r=poster.getBoundingClientRect();
  poster.style.setProperty('--x',((e.clientX-r.left)/r.width-.5)*16+'px');
  poster.style.setProperty('--y',((e.clientY-r.top)/r.height-.5)*12+'px');
};
poster.onpointerleave=()=>{poster.style.setProperty('--x','0px');poster.style.setProperty('--y','0px')};
// Проверка подключения к Supabase
async function testConnection() {
    try {
        const response = await fetch(
            `${season.url}/rest/v1/tournaments?season=eq.${season.year}&select=id,name,registration_open`,
            {
                headers: {
                    apikey: season.key
                }
            }
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (!data.length) {
            console.warn("Турнир не найден");
            return;
        }

        console.log("✅ Supabase подключен!");
        console.log("Турнир:", data[0].name);
        console.log("ID:", data[0].id);
        console.log("Регистрация открыта:", data[0].registration_open);

    } catch (error) {
        console.error("❌ Ошибка подключения:", error.message);
    }
}

testConnection();
