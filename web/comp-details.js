/* Season 19 board information shared by the main and mini views. */
window.MattoCompDetails=(()=>{
 const grades=['OP','S','A','B','C','D'];
 const rarities=['실버','골드','프리즘'];
 function element(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
 }
 function originalIcon(urls,name){
  const image=element('img','comp-icon');
  image.alt=name;
  image.loading='lazy';
  image.referrerPolicy='no-referrer';
  const candidates=[...new Set(urls.filter(url=>typeof url==='string'&&url.startsWith('https://')))];
  let index=0;
  function load(){
   if(index<candidates.length)image.src=candidates[index++];
   else image.hidden=true;
  }
  image.onerror=load;
  load();
  return image;
 }
 function deckUnits(deck){
  return Object.entries(deck.layout||{}).map(([slot,name])=>({name,star:deck.stars?.[slot]??2,items:deck.equipment?.[name]||[]}));
 }
 function activeTraits(units){
  const data=window.TFT_BOARD_DATA;
  if(!data)return [];
  const champions=new Map(data.champions.map(c=>[c.name,c]));
  const seen=new Set(),counts=new Map();
  for(const unit of units){
   const champion=champions.get(unit.name);
   if(!champion||seen.has(champion.key)||!champion.traits.length)continue;
   seen.add(champion.key);
   const traits=new Set(champion.traits);
   for(const item of unit.items||[]){
    const key=data.emblems[item];
    if(key)traits.add(key);
   }
   for(const key of traits){
    const value=key==='KDA'?Math.max(1,Number(unit.star)||1):1;
    counts.set(key,(counts.get(key)||0)+value);
   }
  }
  return data.traits.filter(t=>t.thresholds.some(n=>n>0&&n<=(counts.get(t.key)||0)))
    .map(t=>({...t,count:counts.get(t.key)}))
    .sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ko'));
 }
 function traitPanel(traits){
  const host=element('div','comp-traits');
  const header=element('div','comp-section-head');header.append(element('strong','','활성 시너지'),element('span','comp-count',traits.length+'개'));
  host.append(header);
  const grid=element('div','comp-trait-grid');
  for(const t of traits){
   const card=element('div','comp-trait-card'),icon=element('span','comp-trait-icon');
   icon.append(originalIcon([t.url],t.name));card.append(icon);
   const text=element('div','comp-trait-label');text.append(element('strong','',t.name));
   const steps=element('div','comp-trait-steps');
   for(const step of new Set(t.thresholds.filter(n=>n>0)))steps.append(element('span',step<=t.count?'on':'',String(step)));
   text.append(steps);card.append(text,element('b','comp-trait-number',String(t.count)));
   card.title=t.description||t.name;grid.append(card);
  }
  if(!traits.length)grid.append(element('p','muted','활성 시너지 없음'));
  host.append(grid,element('p','comp-muted','배치·별 등급·상징 기준 · 콜라보 등 선택형 특성은 게임에서 확인'));
  return host;
 }
 function gradeFor(name,tier,ratings){
  const row=ratings?.records?.[tier+':'+name];
  return row?.tier===tier&&grades.includes(row.grade)?row.grade:'미평가';
 }
 function augmentCard(name,tier,catalogs,ratings,selected=false){
  const record=catalogs.find(x=>x.name===name&&x.tier===tier),row=ratings?.records?.[tier+':'+name];
  const card=element('div','comp-augment-card');
  card.append(originalIcon([...(row?.icons||[]),record?.url],name),element('span','comp-augment-name',name));
  if(selected)card.append(element('span','comp-selected','✓'));
  const grade=gradeFor(name,tier,ratings),badge=element('b','comp-grade',grade);
  badge.dataset.grade=grade;card.append(badge);return card;
 }
 function sortNames(names,tier,ratings){
  const score=n=>{const i=grades.indexOf(gradeFor(n,tier,ratings));return i<0?grades.length:i;};
  return [...new Set(names.filter(Boolean))].sort((a,b)=>score(a)-score(b));
 }
 function augmentPanel(rows,catalogs,ratings,selected=[]){
  const box=element('div','comp-augment-panel');
  rarities.forEach((label,tier)=>{
   const group=element('section','comp-augment-group');group.dataset.rarity=String(tier);
   const names=sortNames(rows[tier]||[],tier,ratings);
   const head=element('div','comp-section-head');head.append(element('strong','',label),element('span','comp-count',names.length+'개'));group.append(head);
   const grid=element('div','comp-augment-grid');
   for(const name of names)grid.append(augmentCard(name,tier,catalogs,ratings,selected[tier]?.includes(name)));
   if(!names.length)grid.append(element('p','muted','추천 정보 없음'));
   group.append(grid);box.append(group);
  });
  box.append(element('p','comp-muted',ratings?'전체 메타 '+ratings.patch+' 티어 · 덱별 추천은 상황에 맞게 선택':'증강 티어 자료 없음'));
  return box;
 }
 function tierList(host,catalogs,ratings){
  host.replaceChildren();
  let selected=0;
  const tabs=element('div','deck-view-tabs'),input=element('input','comp-search'),list=element('div','comp-tier-list');
  input.placeholder='증강 이름 검색';input.setAttribute('aria-label','증강 이름 검색');
  function draw(){
   list.replaceChildren();
   const names=catalogs.filter(a=>a.tier===selected&&a.name.replace(/\s/g,'').toLowerCase().includes(input.value.replace(/\s/g,'').toLowerCase())).map(a=>a.name);
   for(const grade of [...grades,'미평가']){
    const rows=[...new Set(names)].filter(n=>gradeFor(n,selected,ratings)===grade);
    if(!rows.length)continue;
    const section=element('section','comp-tier-section'),head=element('div','comp-section-head'),label=element('b','comp-grade',grade);
    label.dataset.grade=grade;head.append(label,element('span','comp-count',rows.length+'개'));
    const grid=element('div','comp-augment-grid');
    for(const name of rows)grid.append(augmentCard(name,selected,catalogs,ratings));
    section.append(head,grid);list.append(section);
   }
   if(!list.childElementCount)list.append(element('p','muted','검색 결과 없음'));
  }
  rarities.forEach((label,i)=>{
   const button=element('button','',label);button.type='button';button.setAttribute('aria-pressed',String(i===selected));
   button.onclick=()=>{selected=i;[...tabs.children].forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));draw();};
   tabs.append(button);
  });
  input.oninput=draw;
  host.append(tabs,input,list);draw();
 }
 return {activeTraits,deckUnits,traitPanel,augmentPanel,tierList,originalIcon};
})();
