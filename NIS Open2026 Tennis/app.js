const $ = s => document.querySelector(s);
const all = s => document.querySelectorAll(s);
function add(parent,tag,text=''){
  const el=document.createElement(tag);
  el.textContent=text;
  parent.append(el);
  return el;
}
all('.year').forEach(el=>el.textContent=season.year);
for(const [date,title] of season.days){
  const a=add($('#days'),'article');
  add(a,'b',date);
  add(a,'span',title);
}
function showDraw(cat){
  all('[data-cat]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cat===cat)));
  const grid=$('#grid');
  grid.replaceChildren();
  $('#note').textContent=season[cat].length?'':'Пары появятся после жеребьёвки.';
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
  grid.scrollLeft=0;
}
all('[data-cat]').forEach(b=>b.onclick=()=>showDraw(b.dataset.cat));
showDraw('boys');
const live=Boolean(season.open && season.url && season.key);
const form=$('form'), send=$('#send'), msg=$('#msg'), modal=$('dialog');
if(!live){
  send.textContent='Проверить заполнение';
  all('.open').forEach(b=>b.textContent='Посмотреть форму ↗');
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
