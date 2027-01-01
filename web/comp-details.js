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
 let effectId=0;
 function effectBody({description,sections=[],note}){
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
  return body;
 }
 function expandable(card,render){
  const item=element('div','comp-expand-item'),content=element('div','comp-expand-content');
  content.id='comp-effect-'+(++effectId);content.hidden=true;
  const toggle=element('span','comp-expand-sign','+');toggle.setAttribute('aria-hidden','true');
  card.append(toggle);card.setAttribute('aria-expanded','false');card.setAttribute('aria-controls',content.id);
  function collapse(){
   content.hidden=true;item.classList.remove('expanded');
   card.setAttribute('aria-expanded','false');toggle.textContent='+';
  }
  item.addEventListener('matto-collapse',collapse);
  card.onclick=()=>{
   const open=content.hidden;
   if(open){
    const scope=item.closest('.comp-tier-list,.comp-augment-panel,.comp-traits')||item.parentElement;
    scope.querySelectorAll('.comp-expand-item.expanded').forEach(other=>other.dispatchEvent(new Event('matto-collapse')));
   }
   if(open&&!content.childElementCount)content.append(render());
   content.hidden=!open;item.classList.toggle('expanded',open);
   card.setAttribute('aria-expanded',String(open));toggle.textContent=open?'−':'+';
  };
  item.append(card,content);return item;
 }
 function currentBreakpoint(t){
  return Math.max(0,...t.thresholds.filter(n=>n>0&&n<=t.count));
 }
 function traitEffect(t){
  const stage=currentBreakpoint(t);
  const effects=t.effects||{},sections=[];
  if(effects[stage])sections.push({title:'현재 '+stage+'단계 효과',text:effects[stage],current:true});
  else if(new Set(t.thresholds.filter(n=>n>0)).size>1)sections.push({title:'현재 '+stage+'단계',text:'단계별 수치는 원문에서 별도로 확인되지 않았습니다.',current:true});
  // These traits explicitly add effects instead of replacing all earlier bonuses.
  const additive=t.key==='KDA'||t.key==='Manager'||t.key==='GuFeng'||(t.key==='BeachPop'&&stage===7);
  if(additive){
   const prior=[...new Set(t.thresholds)].filter(n=>n>0&&n<stage&&effects[n]&&(t.key!=='BeachPop'||n===5));
   if(prior.length)sections.push({title:'함께 적용되는 이전 단계',text:prior.map(n=>n+'단계 · '+effects[n]).join('\n\n')});
  }
  return effectBody({description:t.description,sections,
   note:t.key==='Collab'?'콜라보는 실제 게임에서 선택된 챔피언 기준으로 확인하세요.':t.key==='TrueDamage'?'A/B면 및 프리즘 발동 여부는 실제 게임에서 확인하세요.':'배치에서 달성한 단계 기준 · 전투 중 변동 수치는 게임에서 확인'});
 }
 function augmentEffect(name,tier,catalogs,ratings){
  const record=catalogs.find(x=>x.name===name&&x.tier===tier);
  return effectBody({description:record?.description});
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
   card.type='button';card.title=t.name+' 효과 보기';card.setAttribute('aria-label',t.name+' '+currentBreakpoint(t)+'단계 효과 보기');grid.append(expandable(card,()=>traitEffect(t)));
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
  const card=element('button','comp-augment-card');card.type='button';card.title=name+' 효과 보기';card.setAttribute('aria-label',name+' 효과 보기');
  card.append(originalIcon([...(row?.icons||[]),record?.url],name),element('span','comp-augment-name',name));
  if(selected)card.append(element('span','comp-selected','✓'));
  const grade=gradeFor(name,tier,ratings),badge=element('b','comp-grade',grade);
  badge.dataset.grade=grade;card.append(badge);return expandable(card,()=>augmentEffect(name,tier,catalogs,ratings));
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
 function artifactPanel(rows,catalogs,patch,evidence=false){
  const list=(rows||[]).filter(r=>r.patch===patch);
  const host=element('div','comp-artifacts');
  if(!list.length){host.hidden=true;return host;}
  host.append(element('h3','','핵심 유물 추천'));
  host.append(element('p','comp-muted',evidence?'장착 기물 단위 통계 · 덱 전용 아님':'유물 획득 시 선택 · 기본 3신기는 유지'));
  for(const r of list){
   const item=catalogs.items.find(x=>x.name===r.item&&x.category==='artifact');
   if(!item)continue;
   const unit=catalogs.champions.find(x=>x.name===r.unit);
   const row=element('div','comp-artifact-row'),head=element('div','comp-artifact-head');
   head.append(originalIcon([unit?.url],r.unit),element('strong','',r.unit),element('span','','→'),originalIcon([item.url],r.item),element('strong','',r.item));
   row.append(head,element('p','comp-artifact-replace',r.augment+' · '+(r.replace?r.replace+' 대신 장착':'아이템 빈칸 또는 역할에 맞게 교체')));
   if(evidence){
   row.append(element('p','comp-artifact-stats','참고용 1~4위 비율 '+r.top4.toFixed(1)+'% · 1위 '+r.win.toFixed(1)+'% · 평균 '+r.average.toFixed(2)+'등 · '+r.games.toLocaleString('ko-KR')+'게임'));
   const a=element('a','comp-artifact-source','OP.GG '+patch+' · 글로벌 랭크 전체 티어');a.href=r.source;a.target='_blank';a.rel='noopener noreferrer';row.append(a);
   }
   host.append(row);
  }
  return host;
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
  host.append(tabs,input);
  host.append(list);draw();
 }
 // Rows 2 and 4 start half a hex to the right. A true reflection needs
 // a shared axis. Leave only an empty outer column fixed, never a unit.
 function boardMirror(names){
  const beach=names.includes('봉고'),tango=names.includes('트위스티드 페이트');
  const odd=beach&&!tango&&!names[13]&&!names[27];
  const even=(names.includes('그웬')||(names.includes('아무무')&&names.includes('브라움'))||(beach&&tango))&&!names[0]&&!names[14];
  return i=>{
   const row=Math.floor(i/7),col=i%7;
   if(odd&&row%2)return col===6?i:row*7+5-col;
   if(!odd&&even&&row%2===0)return col===0?i:row*7+7-col;
   return row*7+6-col;
  };
 }
 function adjacent(i,j){
  if(i<0||j<0)return false;
  const x=k=>2*(k%7)+Math.floor(k/7)%2;
  const dy=Math.abs(Math.floor(i/7)-Math.floor(j/7));
  return dy<=1&&Math.abs(x(i)-x(j))+dy===2;
 }
 function positionNotes(names){
  const notes=[];
  const add=text=>notes.push(element('div','instrument-status',text));
  const nearby=unit=>names.filter((name,i)=>name&&adjacent(i,names.indexOf(unit)));
  if(names.includes('그웬')){
   const near=nearby('그웬');
   const outside=['쉬바나','레오나','문도 박사','애니','누누와 윌럼프','티버'].filter(n=>names.includes(n)&&!near.includes(n));
   add('그웬 시작 인접 '+near.length+'/6'+(outside.length?' · 떨어진 전열 '+outside.join('·'):'')+' · 첫 12초 동안 안개 안에 있는 아군만 내구력 +10%');
  }
  if(names.includes('아무무')){
   const near=nearby('아무무');
   add(near.length?'이모코어 미발동 · 아무무 옆 '+near.join('·')+' 이동 필요':'이모코어 · 아무무 주변 비움');
  }
  if(names.includes('트위스티드 페이트')){
   const near=nearby('트위스티드 페이트');
   add(near.length===1?'탱고 · 트페 바로 옆 '+near[0]:near.length?'탱고 · 같은 거리 '+near.join('·')+' 중 원하는 기물만 붙이세요.':'탱고 · 원하는 파트너 한 명을 트페 옆에 붙이세요.');
  }
  return notes;
 }
 function beachMembers(units){
  const data=window.TFT_BOARD_DATA;
  const native=new Set(data.champions.filter(c=>c.traits.includes('BeachPop')).map(c=>c.name));
  return units.filter(u=>native.has(u.name)||u.items?.some(it=>data.emblems[it]==='BeachPop')).map(u=>u.name);
 }
 function instrumentStatus(names,members){
  const instruments=[names.indexOf('봉고'),names.indexOf('우쿨렐레')];
  const missed=members.filter(name=>!instruments.some(j=>adjacent(names.indexOf(name),j)));
  const label='비치 팝 악기 인접 '+(members.length-missed.length)+'/'+members.length;
  return element('div','instrument-status',label+(missed.length?' · 범위 밖 '+missed.join('·'):' · 전원 인접'));
 }
 function coachView(tips,champions,{apply,finalBoard,selected,onSelect}={}){
  const {plans,matchups}=tips;
  const groups=[
   ['덱 운영',['핵심 판단','실전 운영','골드 사용','기물 가격','기물 해금','스미치 해금','최종덱']],
   ['상황 대응',['연승 중','체력 위험','덱 겹침','기물 안 나옴']],
   ['상성 배치',['상성 배치','정찰 타이밍','배치와 장비']]
  ];
  const root=element('div','coach-view'),tabs=element('div','coach-groups');
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','운영 코치 분류');
  const panels=element('div','coach-pages');
  const available=groups.map(([label,keys])=>[label,keys.filter(key=>plans[key]?.length)]).filter(([,keys])=>keys.length);
  function choose(index){
   [...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
   [...panels.children].forEach((p,i)=>{p.hidden=i!==index;});
  }
  let initial=0;
  available.forEach(([label,keys],i)=>{
   const button=element('button','',label),page=element('div','coach-page');
   button.type='button';tabs.append(button);panels.append(page);
   const menu=element('select','coach-topic');
   menu.setAttribute('aria-label',label+' 세부 주제');
   for(const name of keys){
    const option=element('option','',name==='상성 배치'?'상대별 배치도':name);
    option.value=name;menu.append(option);
   }
   if(keys.includes(selected)){menu.value=selected;initial=i;}
   if(keys.length>1)page.append(menu);
   const body=element('div','coach-body');
   page.append(body);
   let board;
   function show(){
    const name=menu.value||keys[0];
    body.replaceChildren();
    if(name==='상성 배치'&&matchups){
     board??=matchupPanel(matchups,champions,apply);
     body.append(board);
    }else if(name==='최종덱'&&finalBoard)body.append(finalBoard());
    else{
     const list=element('ol','coach-advice level-tip-lines');
     for(const line of plans[name])list.append(element('li','',line));
     body.append(list);
    }
    onSelect?.(name);
   }
   menu.onchange=show;
   button.onclick=()=>{choose(i);show();};
  });
  tabs.children[initial]?.click();
  root.append(tabs,panels);
  return root;
 }
 function matchupPanel(matchups,champions,onApply){
  const {units,base,plans}=matchups;
  const host=element('section','matchup'),tabs=element('div','matchup-options');
  const body=element('div','matchup-content');
  body.setAttribute('aria-live','polite');
  const enemies={
   '키아나':['키아나 리롤','상대 키아나 진입'],
   '잭스':['잭스 리롤','상대 잭스 진입'],
   '드레이븐':['드레이븐·카이사','상대 드레이븐 위치'],
   '아리':['매니저 아리','상대 아리 위치'],
   '쓰레쉬':['클래식 진','상대 쓰레쉬 위치'],
   '요릭':['요릭 원탱','상대 요릭 중앙 · 상대 주 딜러'],
   '자크':['자크 원탱','상대 자크 중앙 · 상대 주 딜러'],
   '애니':['애니 원탱','상대 애니 중앙 · 상대 주 딜러']
  };
  const warnings={
   '키아나':'상대 키아나의 돌진 경로에 아군 딜러가 겹치지 않게 하세요. 상대 이블린도 있으면 후열을 혼자 두지 마세요.',
   '잭스':'상대 잭스가 오래 때릴수록 위험해요. 상대 나서스도 있으면 회복 구역을 확인하세요.',
   '드레이븐':'상대 드레이븐의 소용돌이가 아군 전열 한쪽에 오래 남는지 확인하세요.',
   '아리':'상대 아리가 누구를 노리는지 보세요. 상대 말자하도 있으면 파쇄와 여우불이 겹칠 수 있어요.',
   '쓰레쉬':'상대 쓰레쉬가 매료할 수 있는 가장 먼 칸에 아군 주 딜러를 두지 마세요.',
   '요릭':'상대 요릭 주변에 아군이 뭉치면 여러 명이 함께 둔화돼요.',
   '자크':'상대 자크가 뛰어든 대상 옆까지 떠요. 아군 딜러가 함께 뜨는지 보세요.',
   '애니':'상대 애니의 원뿔 공격에 아군 전열이 함께 맞으면 회복량이 줄어요.'
  };
  const observed=matchups.sample[2];
  let choice=Math.max(0,plans.findIndex(([enemy])=>enemy===observed)),flipped=false;
  function control(label,action){
   const button=element('button','',label);
   button.type='button';button.onclick=action;
   return button;
  }
  plans.forEach(([enemy],i)=>tabs.append(control(enemies[enemy][0],()=>{choice=i;draw();})));
  const flip=control('좌우 반전',()=>{flipped=!flipped;draw();});
  tabs.append(flip);
  function draw(){
   [...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(b===flip?flipped:i===choice)));
   const [enemy,slots,opening,adjust]=plans[choice];
   const right=['요릭','자크','애니'].includes(enemy)!==flipped;
   const side=right?'오른쪽':'왼쪽';
   const direction=element('div','matchup-direction',enemies[enemy][1]+(right?' 오른쪽 →':' ← 왼쪽'));
   const orient=text=>text.replaceAll('상대 주 딜러 쪽','상대 주 딜러가 있는 '+side)
    .replace('상대 주 딜러와 반대쪽','상대 주 딜러 반대편인 '+(right?'왼쪽':'오른쪽'));
   const board=element('div','matchup-grid'),layout={};
   const original=[];
   slots.forEach((slot,i)=>{original[slot]=units[i];});
   const position=flipped?boardMirror(original):i=>i;
   slots.forEach((slot,i)=>{layout[position(slot)]=units[i];});
   for(let i=0;i<28;i++){
    const cell=element('div','matchup-cell'),name=layout[i];
    if(name){
     const moved=i!==base[units.indexOf(name)];
     cell.classList.toggle('moved',moved);
     cell.title=name+' · '+(Math.floor(i/7)+1)+'열 '+(i%7+1)+'칸'+(moved?' · 이동':'');
     const img=element('img');
     window.TFTPortraits.image(img,champions.find(c=>c.name===name)||{name});
     cell.append(img,element('span','',name.split(' (')[0].replace('트위스티드 페이트','트페').replace('미스 포츈','미포').replace('그레이브즈','그브').replace('누누와 윌럼프','누누').replace('문도 박사','문도')));
    }
    board.append(cell);
   }
   body.replaceChildren(direction,board,element('small','','아군 배치 · 위쪽이 전방 · 금색 테두리는 이동한 기물'));
   const names=Array.from({length:28},(_,i)=>layout[i]);
   board.after(...positionNotes(names));
   if(matchups.beach?.length)board.after(instrumentStatus(names,matchups.beach));
   for(const [label,tip] of [['주의',warnings[enemy]],['첫 배치',orient(opening)],['안 풀리면',orient(adjust)]]){
    const line=element('div','matchup-line');
    line.append(element('b','',label),element('span','',tip));body.append(line);
   }
   if(onApply){
    const apply=control('이 배치로 적용하기',()=>onApply(layout));
    apply.className='matchup-apply';body.append(apply);
   }
  }
  host.append(tabs,body);draw();return host;
 }
 function matchupSources(matchups){
  const {units,notes,sample}=matchups;
  const [exact,stars,observed]=sample;
  const evidence=element('small','',observed?
   '목표 성급을 갖추고 2위로 끝난 로비에서 상대 '+observed+' 계열이 앞섰어요. 직접 대결 여부와 배치 효과는 확인되지 않았어요.':
   '상성 통계가 부족해 기물과 스킬을 기준으로 정찰 상대를 골랐어요.');
  const [slug,note,video,id]=notes;
  const refs=element('details','matchup-refs');
  refs.append(element('summary','','참고 공략 · 배치 근거'+(observed?' · 2위 로비 기록 포함':'')),element('div','',note));
  function source(label,url){
   const item=element('a','',label);
   item.href=url;item.target='_blank';item.rel='noopener noreferrer';
   refs.append(item);
  }
  if(exact==null){
   if(matchups.guideUrl)source('롤체지지 · 기본 배치',matchups.guideUrl);
   refs.append(element('small','','상성별 좌표는 정찰용 제안이에요. 직접 대결 통계는 없어요.'));
   return refs;
  }
  if(units.includes('그웬'))source('선율의 심장 · 안개 효과','https://tft.tools/info/traits/da_gwen19_uniquetrait');
  if(video)source(video,'https://youtu.be/'+id);
  if(slug)source('TFT Academy 12/30 · 유사 조합 배치','https://tftacademy.com/tierlist/comps/set-19-'+slug);
  if(!id?.startsWith('LBJ5iu3WGC4'))source('50k Points 12/25 · 배치 기본기','https://youtu.be/LBJ5iu3WGC4?t=25');
  source('LoLCHESS · 글로벌 TOP 10 참여 랭크','https://lolchess.gg/leaderboards?region=global&mode=ranked');
  refs.append(element('small','','12/25 0시~12/31 7시 2분 기준 · 381경기 중 이 덱의 레벨·기물·상징 일치 '+exact+'건, 목표 성급 이상 '+stars+'건. 장비까지 맞은 기록은 없어요.'),evidence);
  refs.append(element('small','','19.2b · 공략의 기본 진형과 스킬을 참고해 마또가 조정한 배치예요. 최종 순위 기록에는 전투별 좌표가 없어 배치에 따른 승률은 확인할 수 없어요.'));
  return refs;
 }
 return {coachView,matchupSources,boardMirror,positionNotes,beachMembers,instrumentStatus,matchupPanel,activeTraits,deckUnits,traitPanel,augmentPanel,tierList,originalIcon,augmentEffect,artifactPanel};
})();
