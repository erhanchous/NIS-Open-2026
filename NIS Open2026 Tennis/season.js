// Local exhibition data only. This build never connects to production.
const cats = {boys:'Юноши', girls:'Девушки'};
const stages = [
 ['19–23 апреля','Первые круги'],['24–26 апреля','Четвертьфиналы'],
 ['27–28 апреля','Полуфиналы'],['29 апреля','Резервный день'],['30 апреля','Финалы']
];
const demoNames = {
 boys:'Арман С.|Данияр А.|Ильяс Б.|Марк К.|Мирас Т.|Санжар М.|Алан Н.|Денис А.|Ермек К.|Артём Л.|Арсен Д.|Тимур В.|Алексей М.|Алихан С.|Эмиль Г.|Самир Б.|Иван Ж.|Аскар А.|Дамир Ш.|Руслан Р.|Роман Т.|Олжас Е.',
 girls:'Алина Д.|Дана С.|Амина Б.|Кира М.|Айлин Т.|Аяна К.|София П.|Мадина Ш.|Диана А.|Сабина Р.|Дарья Н.|Алия Ж.|Зарина Г.'
};
const stageFor = day => day<=23?0:day<=26?1:day<=28?2:day===29?3:4;
const idOf = (cat,size,num) => cat+'-'+size+'-'+num;
const timeFor = (hour,minute) => String(hour+Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
function fresh() {
  const entries = [];
  for (const [cat,list] of Object.entries(demoNames)) {
    list.split('|').forEach((name,i)=>entries.push({cat,id:cat+i,name,grade:7+i%6,racket:i%5===2,status:'approved'}));
  }
  const state={entries,draws:{},published:{boys:true,girls:true},open:true};
  for(const cat of Object.keys(cats)) {
    const pool=entries.filter(p=>p.cat===cat);
    const n=cat==='boys'?32:16;
    const pairs=Array.from({length:n/2},(_,i)=>[pool[i].id,pool[i+n/2]?.id??null]);
    state.draws[cat]=makeRounds(cat,pairs,true);
  }
  return state;
}
function makeRounds(cat,pairs,sample=false) {
  const games=[];
  const boys=cat==='boys';
  for(let size=pairs.length*2;size>=2;size/=2) {
    for(let i=0;i<size/2;i++) {
      const top=size===pairs.length*2;
      const m={id:idOf(cat,size,i),cat,size,i,players:top?pairs[i]:[null,null],day:null,time:'',score:null,status:'scheduled'};
      if(top && !m.players[1]) m.status='bye';
      else if(sample) {
        const idx=size===32?i:size===16?(boys?6+i:14+i):size===8?(boys?4+i:i):i;
        m.day=size>8?19+Math.floor(idx/4):size===8?24+Math.floor(idx/3):size===4?(boys?28:27):30;
        m.time=timeFor(16,20+35*(size>8?idx%4:size===8?idx%3:size===4?idx:boys?2:0));
        if(m.day<26) {
          m.score=i%3===1?[2,4]:[4,(i+size)%4];
          m.status='finished';
        } else if(m.day===26 && i===2) {
          m.status='live';m.score=[3,2];
        }
      }
      games.push(m);
    }
  }
  advance(games);
  return games;
}
function winner(m){
  if(m.status==='bye')return m.players[0];
  if(m.status==='walkover')return m.walk;
  if(m.status==='finished')return m.players[Number(m.score[1]>m.score[0])];
  return null;
}
// Each match feeds one slot. Invalidate only the downstream results affected by a correction.
function advance(games) {
  for(const m of games) {
    if(m.size===2)continue;
    const next=games.find(g=>g.size===m.size/2&&g.i===Math.floor(m.i/2));
    const slot=m.i%2, w=winner(m);
    if(next.players[slot]!==w) {
      if(next.players[slot]){next.status='scheduled';next.score=null;next.walk=null;}
      next.players[slot]=w;
    }
  }
}
