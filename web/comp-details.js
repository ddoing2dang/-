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
 function showEffect({name,icon,subtitle,description,sections=[],note}){
  const previous=document.querySelector('.comp-effect-dialog');
  if(previous){if(previous.open)previous.close();previous.remove();}
  const dialog=element('dialog','comp-effect-dialog');
  dialog.setAttribute('aria-label',name+' 효과');
  const head=element('div','comp-effect-head');
  head.append(icon);
  const heading=element('div','comp-effect-heading');
  heading.append(element('strong','',name),element('span','comp-effect-subtitle',subtitle));
  const close=element('button','comp-effect-close','닫기');close.type='button';close.onclick=()=>dialog.close();
  head.append(heading,close);dialog.append(head);
  const body=element('div','comp-effect-body');
  for(const section of sections){
   const part=element('section','comp-effect-section'+(section.current?' current':''));
   part.append(element('strong','',section.title),element('p','',section.text));body.append(part);
  }
  if(description){
   const part=element('section','comp-effect-section');
   if(sections.length)part.append(element('strong','','기본 효과'));
   part.append(element('p','',description));body.append(part);
  }
  if(!description&&!sections.length)body.append(element('p','comp-effect-note','확인된 효과 설명이 없습니다.'));
  if(note)body.append(element('p','comp-effect-note',note));
  dialog.append(body);document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.showModal();close.focus();
 }
 function currentBreakpoint(t){
  return Math.max(0,...t.thresholds.filter(n=>n>0&&n<=t.count));
 }
 function traitEffect(t){
  const stage=currentBreakpoint(t),counts=t.key==='KDA'?'별 합계 ':'';
  const effects=t.effects||{},sections=[];
  if(effects[stage])sections.push({title:'현재 '+stage+'단계 효과',text:effects[stage],current:true});
  else if(new Set(t.thresholds.filter(n=>n>0)).size>1)sections.push({title:'현재 '+stage+'단계',text:'단계별 수치는 원문에서 별도로 확인되지 않았습니다.',current:true});
  // These traits explicitly add effects instead of replacing all earlier bonuses.
  const additive=t.key==='KDA'||t.key==='Manager'||t.key==='GuFeng'||(t.key==='BeachPop'&&stage===7);
  if(additive){
   const prior=[...new Set(t.thresholds)].filter(n=>n>0&&n<stage&&effects[n]&&(t.key!=='BeachPop'||n===5));
   if(prior.length)sections.push({title:'함께 적용되는 이전 단계',text:prior.map(n=>n+'단계 · '+effects[n]).join('\n\n')});
  }
  showEffect({name:t.name,icon:originalIcon([t.url],t.name),subtitle:counts+t.count+' · 활성 '+stage+'단계',description:t.description,sections,
   note:t.key==='Collab'?'콜라보는 실제 게임에서 선택된 챔피언 기준으로 확인하세요.':t.key==='TrueDamage'?'A/B면 및 프리즘 발동 여부는 실제 게임에서 확인하세요.':'배치에서 달성한 단계 기준 · 전투 중 변동 수치는 게임에서 확인'});
 }
 function augmentEffect(name,tier,catalogs,ratings){
  const record=catalogs.find(x=>x.name===name&&x.tier===tier),row=ratings?.records?.[tier+':'+name];
  showEffect({name,icon:originalIcon([...(row?.icons||[]),record?.url],name),subtitle:rarities[tier]+' · '+gradeFor(name,tier,ratings)+' 티어',description:record?.description});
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
   const card=element('button','comp-trait-card'),icon=element('span','comp-trait-icon');
   icon.append(originalIcon([t.url],t.name));card.append(icon);
   const text=element('div','comp-trait-label');text.append(element('strong','',t.name));
   const steps=element('div','comp-trait-steps');
   for(const step of new Set(t.thresholds.filter(n=>n>0)))steps.append(element('span',step===currentBreakpoint(t)?'on':step<t.count?'reached':'',String(step)));
   text.append(steps);card.append(text,element('b','comp-trait-number',String(t.count)));
   card.type='button';card.title=t.name+' 효과 보기';card.setAttribute('aria-label',t.name+' '+currentBreakpoint(t)+'단계 효과 보기');card.onclick=()=>traitEffect(t);grid.append(card);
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
  const card=element('button','comp-augment-card');card.type='button';card.title=name+' 효과 보기';card.setAttribute('aria-label',name+' 효과 보기');card.onclick=()=>augmentEffect(name,tier,catalogs,ratings);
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
 return {activeTraits,deckUnits,traitPanel,augmentPanel,tierList,originalIcon,augmentEffect};
})();
