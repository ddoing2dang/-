(()=>{'use strict';
const $=id=>document.getElementById(id),E=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e},cfg=window.APP_CONFIG||{theme:'original'},matto=cfg.theme==='matto',key='tft-set19-'+cfg.theme,tiers=['실버','골드','프리즘'],sourceNames={matto:'마또 실전 조합 · 배치와 장비는 제안',academy:'TFT Academy',opgg:'OP.GG',lolchess:'LoLCHESS',qq:'LoL QQ',metatft:'MetaTFT'};
let data=TFT.validate(window.TFT_SEED),state=TFT.blank(),selected=0,selectionVisible=false,itemSlot=0,augmentSlot=0,history=[],future=[],lastSnapshot,toastTimer,loading=false;
const catalogs=structuredClone(window.TFT_CATALOG);catalogs.items=structuredClone(window.TFT_ITEM_POLICY.items);function mergeCatalogs(d){for(const type of ['champions','augments'])for(const c of d.catalogs[type]){const old=catalogs[type].find(x=>x.name===c.name&&(c.tier===undefined||x.tier===c.tier));if(old)Object.assign(old,c);else catalogs[type].push({...c})}window.TFTPortraits?.apply(catalogs.champions)}mergeCatalogs(data);
try{const cached=JSON.parse(localStorage.getItem(key+'-feed'));if(cached&&Date.parse(cached.publishedAt)>Date.parse(data.publishedAt)){data=TFT.validate(cached);mergeCatalogs(data)}}catch{}
try{const old=JSON.parse(localStorage.getItem(key));if(old)state=TFT.normalize(old)}catch{}lastSnapshot=JSON.stringify(state);
const picture=(type,name,cls='portrait')=>{const c=catalogs[type].find(x=>x.name===name),im=E('img',cls);im.alt=name;im.loading='lazy';if(type==='champions'&&window.TFTPortraits)return TFTPortraits.image(im,c||{name});if(type==='augments'&&window.MattoCompDetails){const t=Math.floor(augmentSlot/3),record=catalogs.augments.find(a=>a.name===name&&a.tier===t),rating=data.augmentRatings?.patch===data.patch?data.augmentRatings.records?.[t+':'+name]:null;const icon=MattoCompDetails.originalIcon([...(rating?.icons||[]),record?.url],name);icon.className=cls;return icon;}if(c?.url)im.src=c.url;else im.hidden=true;im.onerror=()=>{im.hidden=true};return im};
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3000)}
function save(){const next=JSON.stringify(state);if(next!==lastSnapshot){history.push(lastSnapshot);history=history.slice(-30);future=[];lastSnapshot=next}try{localStorage.setItem(key,next);$('saveStatus').textContent='이 기기에 자동 저장됨'}catch{$('saveStatus').textContent='저장 공간이 부족합니다. 작업 저장으로 파일을 내려받으세요.'}$('undo').disabled=!history.length;$('redo').disabled=!future.length;renderBoard()}
function restore(value){state=TFT.normalize(JSON.parse(value));lastSnapshot=JSON.stringify(state);try{localStorage.setItem(key,lastSnapshot)}catch{}renderEditor();renderBoard();$('undo').disabled=!history.length;$('redo').disabled=!future.length}
const desktopBoard=cfg.platform==='desktop';
document.body.classList.toggle('desktop-board',desktopBoard);
let showBoardTips=true;
function tab(id){
 const workspace=document.querySelector('.workspace'),preview=$('preview'),edit=$('simBoardEditor');
 workspace.dataset.view=id;
 if(desktopBoard){
  const visible=id==='editor'&&!!state.deckRef&&showBoardTips;
  $('deckTips').hidden=!visible;
  $('toggleTips').setAttribute('aria-expanded',String(visible));
 }
 if(id==='simulator'){
  edit.open=false;
  $('simBoardMount').append(preview);
 }else{
  workspace.append(preview);
 }
 document.body.classList.toggle('editor-view',id==='editor'||id==='simulator');
 preview.hidden=id!=='editor'&&id!=='simulator';
 document.querySelectorAll('[data-editor-action]').forEach(b=>b.hidden=id!=='editor');
 document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active',p.id===id));
 document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===id);b.setAttribute('aria-selected',String(b.dataset.tab===id));});
}
$('openSimEditor').onclick=()=>{tab('simulator');$('simBoardEditor').open=true;$('simBoardEditor').scrollIntoView({behavior:'smooth',block:'start'});};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab(b.dataset.tab);if(b.dataset.tab==='augmentTiers')renderAugmentTiers();});
function renderAugmentTiers(){MattoCompDetails.tierList($('augmentTierList'),catalogs.augments,data.augmentRatings?.patch===data.patch?data.augmentRatings:data.referenceAugmentRatings||null);}
let boardBuildDeck=null;
function renderTips(){
 const roster=state.units.filter(u=>u.name).map(u=>u.name).sort().join('|');
 const sameRoster=d=>Object.values(d.layout).sort().join('|')===roster;
 const d=state.deckRef?data.recommendations.find(d=>d.url===state.deckRef):data.recommendations.find(d=>d.title===state.title&&sameRoster(d));
 const guide=d||null;
 if(guide!==boardBuildDeck){
  const host=$('boardBuild');
  host.replaceChildren();
  host.hidden=!guide;
  if(guide?.finalBoards?.length)host.append(finalBoardPanel(guide));
  if(guide)host.append(coachPanel(guide));
  boardBuildDeck=guide;
 }
 const record=d?.tipLines,root=$('tipLines');root.replaceChildren();
 $('tipTitle').textContent=d?d.title+' · TIP':'덱 TIP';
 if(!d){root.append(E('p','','추천덱을 적용하면 운영·핵심·승리 플랜을 3줄로 보여드려요.'));$('tipNote').textContent='직접 만든 덱에는 임의의 운영 조언을 표시하지 않습니다.';return;}
 if(record?.length!==3){root.append(E('p','','이 덱의 최신 공략 요약은 아직 준비되지 않았어요.'));$('tipNote').textContent='공략이 변경된 경우 이전 요약은 표시하지 않습니다.';return;}
 ['운영','핵심','승리 플랜'].forEach((label,i)=>{const row=E('p','tip-row');row.append(E('strong','',label),E('span','',record[i]));root.append(row)});
 $('tipNote').textContent=(d.adjustment?'마또 조정 배치 · 기존 핵심 장비 유지':d.referenceSource==='lolchess'?'LoLCHESS 배치·아이템 기반 요약':'TFT Academy 저장 공략 요약')+(sameRoster(d)?'':' · 배치를 수정했으므로 적용했던 추천덱을 기준으로 안내합니다.');
}
function renderBoard(){
 renderTips();
 $('boardTitle').textContent=state.title||'나의 덱을 만들어보세요';$('boardSubtitle').textContent=state.subtitle;$('boardLevel').textContent=state.tier;$('boardSummary').textContent=state.summary;
 $('hexBoard').replaceChildren();state.units.forEach((u,i)=>{const b=E('button','hex'+(selectionVisible&&i===selected?' active':''));b.type='button';b.setAttribute('aria-label',u.name?`${u.name} ${u.star}성 배치 선택`:'빈 배치 칸 선택');b.dataset.slot=i;if(u.name){b.classList.add('occupied');b.dataset.stars=String(u.star);const cost=catalogs.champions.find(c=>c.name===u.name)?.cost||0;b.style.setProperty('--unit-edge',({1:'#b4bccc',2:'#66c998',3:'#64b7f4',4:'#c59aff',5:'#f4cf7b'})[cost]||'#c7bca6');b.append(picture('champions',u.name,'unit-portrait'),E('span','portrait-shade'),E('span','unit-name',u.name),E('span','stars','★'.repeat(u.star)));const items=E('span','item-dots');for(const n of u.items.filter(Boolean))items.append(picture('items',n,''));b.append(items)}else b.append(E('span','plus','+'));b.onclick=()=>{selected=i;selectionVisible=true;renderBoard();renderItemSlots()};b.draggable=!!u.name;b.ondragstart=e=>e.dataTransfer.setData('text/plain',String(i));b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();const n=Number(e.dataTransfer.getData('text/plain'));if(Number.isInteger(n)&&n>=0&&n<28){[state.units[i],state.units[n]]=[state.units[n],state.units[i]];selected=i;selectionVisible=true;save();renderItemSlots()}};$('hexBoard').append(b)});
 $('carryCards').replaceChildren();const names=[...new Set([...state.carryNames,...state.units.filter(u=>u.name&&u.items.some(Boolean)).map(u=>u.name)])].filter(n=>state.units.some(u=>u.name===n)).slice(0,3);for(const n of names){const u=state.units.find(u=>u.name===n),row=E('div','carry'),body=E('div'),items=E('div','items');row.append(picture('champions',n));body.append(E('strong','',n));for(const item of u.items.filter(Boolean)){const im=picture('items',item);im.title=item;items.append(im)}if(!u.items.some(Boolean))items.textContent='아이템 미선택';body.append(items);const guide=state.deckRef?data.recommendations.find(d=>d.url===state.deckRef):null;if(guide)body.append(alternativesPanel(guide,n));row.append(body);$('carryCards').append(row)}if(!names.length)$('carryCards').append(E('p','muted','유닛에 아이템을 넣으면 여기에 표시됩니다.'));
 const ratings=data.augmentRatings?.patch===data.patch?data.augmentRatings:data.referenceAugmentRatings||null;
 const selected=tiers.map((_,i)=>state.augments.slice(i*3,i*3+3).filter(Boolean));
 const guide=data.recommendations.find(d=>d.url===state.deckRef);
 const roster=state.units.filter(u=>u.name).map(u=>u.name).sort().join('|');
 const same=guide&&guide.units.filter(n=>window.TFTPortraits?.visible(n)!==false).sort().join('|')===roster;
  $('carryCards').append(MattoCompDetails.artifactPanel((guide?.artifactRecommendations||[]).filter(r=>state.units.some(u=>u.name===r.unit)),catalogs,data.patch));
 const rows=selected.map((r,i)=>same? [...r,...(guide.augmentSuggestions?.[i]||[])]:r);
 $('boardActiveTraits').replaceChildren(MattoCompDetails.traitPanel(MattoCompDetails.activeTraits(state.units)));
 const boardNames=state.units.map(u=>u.name);
 $('boardActiveTraits').prepend(...MattoCompDetails.positionNotes(boardNames));
 if(boardNames.includes('봉고')){
  const members=MattoCompDetails.beachMembers(state.units);
  if(members.length)$('boardActiveTraits').prepend(MattoCompDetails.instrumentStatus(boardNames,members));
 }
 $('boardAugments').replaceChildren(MattoCompDetails.augmentPanel(rows,catalogs.augments,ratings,selected));
}
function status(offline=false,message=''){const date=new Date(data.publishedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});$('patchLabel').textContent='공략 기준 '+data.patch+' · 추천 '+data.recommendations.length;$('dataStatus').textContent=`${date} 갱신 · ${offline?'저장된 데이터':'최신 데이터'}\n${data.refreshReport.sourceReports.map(s=>sourceNames[s.id]+' '+(s.status==='unavailable'?'수집 보류':s.collected+'개')).join(' · ')}${message?'\n'+message:''}`}
function addDetails(parent,title,lines){const section=E('div');section.append(E('h4','',title));lines.forEach(s=>section.append(E('p','',s)));parent.append(section)}
function trendEvidence(d){const t=d.trend;return (t?.badges||[]).filter(b=>['win','pick'].includes(b.kind)&&Number.isFinite(b.deltaPp)&&Number.isFinite(b.relativePercent)).map(b=>`${b.kind==='win'?'승률(1위 비율)':'픽 비중'} ${(b.previousRate*100).toFixed(2)}% → ${(b.currentRate*100).toFixed(2)}% · +${b.deltaPp.toFixed(2)}%p${b.kind==='pick'?' (상대 +'+b.relativePercent.toFixed(1)+'%)':''}\nMetaTFT v${t.patch||data.sources?.metatft?.patch||'미확인'} · ${t.match} 통계 · ${b.from.slice(0,10)} → ${b.to.slice(0,10)} (UTC) · 표본 ${b.previousCount.toLocaleString('ko-KR')} → ${b.currentCount.toLocaleString('ko-KR')}게임`)}
function appendTrendBadges(card,d){const evidence=trendEvidence(d);if(!evidence.length)return;const row=E('div','trend-badges');(d.trend.badges||[]).filter(b=>['win','pick'].includes(b.kind)&&Number.isFinite(b.deltaPp)&&Number.isFinite(b.relativePercent)).forEach((b,i)=>{const label=(b.kind==='win'?'▲ 승률 급상승 +'+b.deltaPp.toFixed(1)+'%p':'↗ 픽 급상승 +'+b.relativePercent.toFixed(1)+'%');const badge=E('span','trend-badge trend-'+b.kind,label);badge.title=evidence[i];row.append(badge)});card.append(row)}
function appendTournamentBadge(card,d){
 const t=d.tournamentEvidence;if(!t||t.kind!=='archetype-game-win'||!Number.isInteger(t.wins)||t.wins<1)return;
 const events=[...new Set((t.records||[t]).filter(r=>r.wins>0).map(r=>r.event).filter(Boolean))];
 if(events.length)card.append(E('span','chip tournament-evidence','🏆 '+events.join(' · ')+' 경기 1위 계열'));
}
function renderTrendGuide(){const guide=$('trendGuide');if(guide)guide.remove();}
// Recommendation preferences stay local and independent of board saves.
const favoriteKey=key+'-favorite-decks';
let favoriteDecks=new Set(),favoritesOnly=false;
let deckStrategy='';
try{const saved=JSON.parse(localStorage.getItem(favoriteKey)||'[]');if(Array.isArray(saved))favoriteDecks=new Set(saved.filter(x=>typeof x==='string').slice(0,500));}catch{}
const recentDeckKey=key+'-recent-decks';
let recentDecks=[];
try{const saved=JSON.parse(localStorage.getItem(recentDeckKey)||'[]');if(Array.isArray(saved))recentDecks=[...new Set(saved.filter(x=>typeof x==='string'))].slice(0,3);}catch{}
function rememberDeck(d){recentDecks=[d.url,...recentDecks.filter(ref=>ref!==d.url)].slice(0,3);try{localStorage.setItem(recentDeckKey,JSON.stringify(recentDecks));}catch{}renderRecentDecks();}
function renderRecentDecks(){
 let row=$('recentDecks');if(!row){row=E('section','recent-decks');row.id='recentDecks';row.setAttribute('aria-label','최근 사용한 덱');$('recommend').querySelector('.filters').before(row);}
 const available=new Map(data.recommendations.map(d=>[d.url,d]));
 recentDecks=recentDecks.filter(ref=>available.has(ref)).slice(0,3);try{localStorage.setItem(recentDeckKey,JSON.stringify(recentDecks));}catch{}
 row.replaceChildren();row.hidden=!recentDecks.length;if(row.hidden)return;
 row.append(E('span','recent-label','최근 덱'));
 for(const ref of recentDecks){const raw=available.get(ref),d=window.TFTPortraits?.deck(raw)||raw;const button=E('button','recent-deck');button.type='button';button.title=d.title+' 다시 배치';button.setAttribute('aria-label',d.title+' 다시 배치');
 const names=[...new Set((d.carries||[]).map(c=>c[0]).concat(d.units||[]))].slice(0,3);for(const name of names)button.append(picture('champions',name));button.onclick=()=>applyDeck(d);row.append(button);}
}
function verifiedTipLines(d){return d.tipLines||[];}
function finalBoardPanel(d){
 const box=E('details','pivot-panel final-roster');
 box.append(E('summary','','최종덱 · '+d.finalBoards.map(b=>b.level+'레벨'+(b.emblems.length?' (상징)':'')).join(' / ')));
 for(const b of d.finalBoards){
  const row=E('section','');
  row.append(E('strong','',b.level+'레벨 · 목표 성급 합계 '+b.base+' → '+b.value+'골드'));
  if(b.stats)row.append(E('p','',b.sample+'건 · 순방 '+b.stats.top4+'% · 1위 '+b.stats.win+'% · 소표본 참고'));
  row.append(E('p','',b.emblems.length?'상징 착용  |  '+b.emblems.join(' / '):'상징 없는 구성'));
  row.append(E('p','', (b.remove.length?b.remove.join(' · ')+' 제외':'기존 기물 유지')+' → '+b.add.join(' · ')+' 투입'));
  const units=E('div','final-units');
  for(const n of b.units){
   const cell=E('span',b.add.includes(n)?'new-unit':'');
   cell.append(picture('champions',n),E('span','',n+(b.targetStars?.[n]===3?' ★3':'')));units.append(cell);
  }
  row.append(units);box.append(row);
 }
 box.append(E('p','muted','★3은 9장, 나머지는 2성 3장 기준입니다. 소환물·리롤·레벨업 비용은 제외합니다. 배치와 팀코드는 기본 덱 기준입니다.'));
 return box;
}
function coachPanel(d){
 const box=E('details','pivot-panel matto-coach'),s=d.scout,carry=d.mainCarry,roll=d.strategy==='reroll';
 box.append(E('summary','','마또 운영 코치 · '+(roll?'리롤':'레벨업')+' 판단'));
 if(d.eliteStats){
  const m=d.eliteStats;
  box.append(E('strong','','덱 계열 · 순방 '+m.top4+'% · 1위 '+m.win+'% · 평균 '+m.avg+'등'));
 }else if(!d.holdReason&&s?.n>=3){
  box.append(E('strong','','서버별 참고 · 순방 '+Math.round(100*s.top/s.n)+'% · 최종 레벨 중앙값 '+s.level));
  if(roll)box.append(E('p','',carry+' 3성으로 마친 비율 '+Math.round(100*s.carryStar/s.n)+'%'));
  if(s.gear.length)box.append(E('p','',carry+' 반복 착용 장비 · '+s.gear.join(' / ')));
 }
 if(d.holdReason)box.append(E('p','muted','집계 보류 · '+d.holdReason));
 if(d.exactSample!=null)box.append(E('p','muted','같은 레벨·'+(d.conditions.length?'지정 상징만':'상징 없음')+' · 기물 전원 일치 '+d.exactSample+'건 · 성급과 장비는 다를 수 있어요.'));
 const {plans,matchups}=window.MattoPCLevelTips.forDeck(d,catalogs.champions);
 const tabs=E('div','coach-tabs'),out=E('ol','coach-advice'),scout=E('div');
 out.setAttribute('aria-live','polite');
 function choose(button,lines){
  for(const el of tabs.children)el.setAttribute('aria-pressed',String(el===button));
  const show=button.textContent==='상성 배치'&&matchups&&window.MattoCompDetails?.matchupPanel;
  scout.hidden=!show;out.hidden=!!show;
  if(show){
   if(!scout.firstChild)scout.append(show(matchups,catalogs.champions,layout=>applyDeck(d,layout)));
   return;
  }
  out.replaceChildren(...lines.map(line=>E('li','',line)));
 }
 for(const [name,lines] of Object.entries(plans)){
  const b=E('button','',name);b.type='button';
  b.onclick=()=>choose(b,lines);tabs.append(b);
 }
 box.append(E('strong','','마또 제안 · 지금 내 상황'),tabs,out,scout);
 choose(tabs.firstChild,plans['핵심 판단']);
 return box;
}
function easyPicks(host){
 const picks=[
  ['무법자 키아나 리롤','정의의 손길','6레벨에 키아나와 그라가스를 모으고 키아나 3성부터 완성하세요.'],
  ['잭스 세라핀 리롤','피바라기','6레벨에 잭스 3성을 노리고 남는 주문력 장비는 세라핀에게 주세요.'],
  ['트루 데미지 세나','쇼진의 창','7레벨에 세나와 에코를 먼저 2성으로 맞추고 세나 3성을 노리세요.']
 ];
 const section=E('section','easy-picks'),grid=E('div','easy-grid');
 section.append(E('h3','','오늘의 픽 · 운영은 쉽게, 고점은 높게'),grid);
 for(const [title,item,tip] of picks){
  const d=data.recommendations.find(x=>x.title===title);
  if(!d)continue;
  const btn=E('button','easy-pick'),body=E('span','easy-copy');
  btn.type='button';
  body.append(E('small','',item+' 시작'),E('strong','',title),E('span','',tip));
  btn.append(picture('champions',d.mainCarry,'easy-icon'),body,E('span','easy-arrow','›'));
  btn.setAttribute('aria-label',title+' 운영 코치 열기 · '+tip);
  btn.onclick=()=>{
   const find=()=>Array.from($('deckList').children).find(card=>card.dataset.deckRef===d.url);
   if(!find()){deckStrategy='';favoritesOnly=false;$('deckSearch').value='';renderDecks();}
   const card=find();if(!card)return;
   for(const panel of card.querySelectorAll('.pc-deck-more,.matto-coach'))panel.open=true;
   const target=card.querySelector('.matto-coach');
   target.querySelector('summary').focus({preventScroll:true});
   target.scrollIntoView({block:'center'});
  };
  grid.append(btn);
 }
 if(grid.childElementCount)host.append(section);
}
function deckDiscoveryHeader(){
 let box=$('deckDiscovery');if(!box){box=E('section','deck-discovery');box.id='deckDiscovery';box.setAttribute('aria-label','추천 데이터와 즐겨찾기');$('recommend').querySelector('.filters').before(box);}
 box.replaceChildren();
 const info=E('div','feed-info'),tag=E('span','feed-patch','공략 기준 '+data.patch);
 const stamp=new Date(data.tierRanking?.updatedAt||data.checkedAt||data.publishedAt);const date=Number.isFinite(stamp.getTime())?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(stamp):'확인 시점 정보 없음';
 info.append(tag,E('span','feed-date','데이터 확인 '+date+' · 한국시간'));
 box.append(info);
 if(data.recommendationRanking?.scope?.endpoint?.includes('server=KR')){
  const panel=E('details','quick-deck-tips');
  panel.append(E('summary','',data.patch+' · 한국 랭크 최근 1일'),E('p','','MetaTFT 조합 계열별 최근 1일 성적 · 상징·증강별 개별 집계 미적용.'),E('p','','추천 순서는 가중 종합 티어 점수 기준이며 동점은 순방률·1위율 점수와 평균 등수를 반영합니다. 연결되지 않은 공략은 가중 평균에서 제외합니다.'));
  const link=E('a','','순위별 원본 집계');link.href=data.recommendationRanking.scope.endpoint;link.rel='noopener';link.target='_blank';panel.append(link);box.append(panel);
 }
 if(data.rankReview?.status==='pending'){
  const report=data.rankReview,panel=E('details','quick-deck-tips');
  panel.append(E('summary','',report.patch+' 실측 순위 · 집계 보류'),E('p','','한국 본서버 일반 랭크 · 전 티어 · 덱별 최소 1,000건. 아리 너프 이후로 검증된 표본은 0건입니다. 번호는 덱을 찾기 위한 목록 번호예요.'));
  addDetails(panel,'기존 TOP 5',report.entries.slice(0,5).map(r=>r.listNumber+'. '+r.title));
  panel.append(E('p','','너프 후 TOP 5 · 집계 보류'),E('p','muted','12월 3일 15:59 한국시간 검증 · KR 적용 완료 시각과 경기 빌드의 대응 관계 미확인'));
  for(const [name,url] of Object.entries(report.sources)){
   const link=E('a','',name);link.href=url;link.target='_blank';link.rel='noopener';panel.append(link,document.createTextNode(' '));
  }
  box.append(panel);
 }
 if(data.academyTiers?.length){
  const panel=E('details','academy-tier-list');
  panel.append(E('summary','','TFT Academy · 시즌 19 티어표'));
  for(const tier of ['S','A','B','C']){
   const guides=data.academyTiers.filter(g=>g.tier===tier);
   if(guides.length)addDetails(panel,tier+' 티어',guides.map(g=>g.title));
  }
  box.append(panel);
 }
 const trend=E('p','feed-trend');const marked=data.recommendations.filter(d=>trendEvidence(d).length).length;
 const hasWin=data.recommendations.some(d=>d.trend?.winStatus==='compared'),hasPick=data.recommendations.some(d=>d.trend?.pickStatus==='compared');
 trend.textContent=(marked?'급상승 표시 '+marked+'개 덱':'현재 급상승 표시 없음')+' · '+(!hasWin&&!hasPick?'비교 가능한 통계가 아직 부족해요.':!hasWin?'픽 통계 비교 중 · 승률 비교 기록은 아직 부족해요.':!hasPick?'승률 통계 비교 중 · 픽 비교 기록은 아직 부족해요.':marked?'기준을 충족한 통계에만 표시해요.':'비교된 덱 중 표시 기준을 충족한 덱이 없어요.');
 if(data.tierRanking?.method==='rankedLobbies'){
  const r=data.tierRanking,panel=E('details','quick-deck-tips');
  trend.textContent='롤체지지 글로벌 TOP 10이 참여한 '+r.games.toLocaleString('ko-KR')+'경기 · 8명 전원 집계 · 순방 75% + 1위 25%';
  panel.append(E('summary','','집계 기준 · 보류 덱 확인'),
   E('p','',data.patch+' 본서버 랭크 · 최근 14일 이내 · '+r.regions+'개 서버 · '+r.players.toLocaleString('ko-KR')+'명'),
   E('p','','참가 기록 '+r.participants+'건 중 '+r.assigned+'건을 분류했어요. 추천 25개에 해당하는 기록은 '+r.listed+'건이고, 계열을 확인하기 어려운 '+(r.participants-r.assigned)+'건은 제외했어요.'),
   E('p','','경기 종료 시 핵심 기물과 활성 특성으로 분류해요. 목표 레벨에 못 갔거나 스미치가 없어도 포함해요. 핵심 기물을 얻기 전에 탈락한 판은 놓칠 수 있어요.'),
   E('p','','동점은 평균 등수가 낮은 순이에요. 표본 '+r.minSample+'건 또는 '+r.minPlayers+'명 미만은 집계 보류예요. 보류 덱의 번호는 목록 위치예요.'),
   E('p','muted','아래 목록은 표본이 부족한 계열이에요. 전용 증강을 확인할 수 없는 조합은 별도로 제외했어요.'));
  for(const row of r.held)panel.append(E('div','',row.title+' · '+row.sample+'건'));
  const link=E('a','','롤체지지 글로벌 랭킹 ↗');link.href='https://lolchess.gg/leaderboards?region=global&mode=ranked';link.target='_blank';link.rel='noopener noreferrer';panel.append(link);box.append(panel);
 }
 if(data.tierRanking?.method==='eliteCore')trend.textContent='글로벌 TOP 10 · 동일 패치 최근 14일 · 핵심 기물과 시너지 일치 · 순방 75% + 1위 25% · 10건 미만 또는 2명 미만은 집계 보류';
 if(data.tierRanking?.method==='lolchessGlobal10')trend.textContent='추천순 · 글로벌 TOP 10 우승 조합 기준 | 집계 보류는 목록 번호만 표시 | 🔥 핫덱 · 서버별 선택 비율 평균 상위 5개';box.append(trend);
 easyPicks(box);
 const bar=E('div','deck-view-bar'),tabs=E('div','deck-view-tabs');
 for(const [only,label] of [[false,'전체 덱'],[true,'★ 즐겨찾기']]){const button=E('button','',label);button.type='button';button.setAttribute('aria-pressed',String(favoritesOnly===only));button.onclick=()=>{favoritesOnly=only;renderDecks();};tabs.append(button);}
 const strategies=E('div','deck-view-tabs');
 strategies.setAttribute('role','group');
 strategies.setAttribute('aria-label','덱 운영 방식');
 for(const [value,label] of [['leveling','운영덱'],['reroll','리롤덱']]){
  const button=E('button','',label);
  button.type='button';
  button.setAttribute('aria-pressed',String(deckStrategy===value));
  button.onclick=()=>{deckStrategy=deckStrategy===value?'':value;renderDecks();
   $('deckStrategy').querySelectorAll('button')[value==='leveling'?0:1].focus({preventScroll:true});};
  strategies.append(button);
 }
 strategies.id='deckStrategy';
 const count=data.recommendations.filter(d=>favoriteDecks.has(d.url)).length;
 bar.append(tabs,E('span','favorite-count',count+'개 저장 · 이 기기에 보관'));box.append(bar,strategies);
}
function favoriteButton(d){
 const active=favoriteDecks.has(d.url),button=E('button','deck-favorite',active?'★':'☆');button.type='button';button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',d.title+(active?' 즐겨찾기 해제':' 즐겨찾기 추가'));button.title=active?'즐겨찾기 해제':'즐겨찾기 추가';
 button.onclick=()=>{const next=new Set(favoriteDecks);if(next.has(d.url))next.delete(d.url);else next.add(d.url);try{localStorage.setItem(favoriteKey,JSON.stringify([...next]));favoriteDecks=next;renderDecks();const updated=[...document.querySelectorAll('.deck-favorite')].find(b=>b.dataset.ref===d.url);if(updated)updated.focus({preventScroll:true});else $('deckDiscovery').querySelector('[aria-pressed="true"]').focus({preventScroll:true});}catch{toast('저장 공간에 접근할 수 없어 즐겨찾기를 저장하지 못했어요.');}};
 button.dataset.ref=d.url;return button;
}
function itemAlternatives(d,unit){
 if(!d||d.pcGuide?.source!=='academy'||d.pcGuide.url!==d.url)return [];
 const allowed=new Set(window.TFT_ITEM_POLICY.items.map(i=>i.name));
 return (d.pcGuide.itemAlternatives||[]).filter(r=>(!unit||r.unit===unit)&&d.units.includes(r.unit)&&Array.isArray(r.items)&&r.items.length&&r.items.every(i=>allowed.has(i.name)));
}
function alternativesPanel(d,unit){
 const box=E('div','core-item-list'),assist=window.MattoAssist?.alternatives(d,data)||[];
 const normal=new Set(window.TFT_ITEM_POLICY.items.filter(i=>i.category==='normal').map(i=>i.name));
 const names=unit?[unit]:[...new Set([...(d.carries||[]).map(r=>r[0]),...Object.keys(d.equipment||{})])];
 for(const name of names){const main=d.equipment[name]||[],row=E('div','core-item-entry');
  if(!unit){const head=E('div','core-item-head'),champ=E('div','core-unit');champ.append(picture('champions',name),E('strong','',name));const icons=E('div','core-item-icons');for(const item of main){const im=picture('items',item);im.title=item;icons.append(im);}head.append(champ,icons);row.append(head);}
  const alternatives=new Map();
  for(const item of d.review?.academy?.items?.[name]||[])if(!main.includes(item)&&normal.has(item))alternatives.set(item,'TFT Academy 유사·동일 구성 추천');
  for(const build of itemAlternatives(d,name))for(const item of build.items)if(normal.has(item.name)&&!main.includes(item.name))alternatives.set(item.name,'원문 대체 빌드');
  for(const item of assist.find(r=>r.unit===name)?.items||[])if(!main.includes(item.name)&&!alternatives.has(item.name))alternatives.set(item.name,item.note);
  const line=E('div','core-alt-line');line.append(E('span','','추천 대체템'));for(const [item,note]of [...alternatives].slice(0,4)){const im=picture('items',item);im.title=item+' · '+note;line.append(im);}if(!alternatives.size)line.append(E('span','core-alt-empty','—'));row.append(line);box.append(row);
 }
 if(!unit)box.append(MattoCompDetails.artifactPanel(d.artifactRecommendations,catalogs,data.patch));
 return box;
}
function appendDeckChanges(card,d){
 const report=data.deckChanges;if(!report||report.to!==data.publishedAt)return;
 const change=report.byUrl?.[d.url];if(!change)return;
 const labels=[];if(change.new)labels.push('신규 진입');if(change.tier)labels.push(change.tier.before+' → '+change.tier.after);if(change.items?.length)labels.push('아이템 변경');if(change.board)labels.push('배치 변경');if(change.augments)labels.push('증강 변경');if(change.tips)labels.push('공략 변경');if(!labels.length)return;
 const detail=E('details','deck-changes');detail.append(E('summary','',labels.join(' · ')));
 const date=value=>{const n=new Date(value);return Number.isFinite(n.getTime())?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(n):'시점 미상';};
 detail.append(E('p','change-period',date(report.from)+' → '+date(report.to)+' · 한국시간 · 패치 '+report.previousPatch+' → '+report.patch));
 if(change.new)detail.append(E('p','','직전 추천 목록에는 없었던 새 추천덱이에요.'));
 if(change.tier)detail.append(E('p','','Academy 원문 티어: '+change.tier.before+' → '+change.tier.after));
 for(const item of change.items||[])detail.append(E('p','',item.unit+': '+(item.before.join(' / ')||'추천 없음')+' → '+(item.after.join(' / ')||'추천 없음')));
 if(change.board)detail.append(E('p','','원문 배치가 변경됐어요. 현재 배치 상세를 확인해주세요.'));
 if(change.augments)detail.append(E('p','','원문 추천 증강이 변경됐어요. 현재 증강 상세를 확인해주세요.'));
 if(change.tips)detail.append(E('p','','원문 운영 공략이 변경됐어요. 최신 근거와 일치하는 3줄 TIP을 확인해주세요.'));
 card.append(detail);
}
function reviewPanel(d){
 const box=E('details','quick-deck-tips'),r=d.review||{},old=r.comparisonStats;
 box.append(E('summary','','순방률 · 1위율 · 아이템 비교'));
 const percent=(n,total)=>(100*n/total).toFixed(1)+'%';
 function stats(title,places){
  const total=places.reduce((a,b)=>a+b,0),four=places.slice(0,4).reduce((a,b)=>a+b,0);
  box.append(E('strong','',title),E('p','',total.toLocaleString('ko-KR')+'판 · 순방 '+percent(four,total)+' · 1위 '+percent(places[0],total)+' · 평균 '+(places.reduce((s,n,i)=>s+n*(i+1),0)/total).toFixed(2)+'등'));
 }
 if(d.eliteStats){
  const m=d.eliteStats;
  box.append(E('p','',d.patch+' 덱 계열 '+m.sample+'건 · 순방 '+m.top4+'% · 1위 '+m.win+'% · 평균 '+m.avg+'등 · '+m.score+'점'));
  if(d.fieldStats){
   const f=d.fieldStats;
   box.append(E('p','muted','참여자 '+f.players+'명 · 전체 참가 기록 중 '+f.share+'%'));
   const detail=(label,x)=>x?.sample&&box.append(E('p','',label+' · '+x.sample+'건'+(x.avg==null?' · 비교 보류':' · 순방 '+x.top4+'% · 1위 '+x.win+'% · 평균 '+x.avg+'등')));
   detail('목표 '+d.level+'레벨 미만 종료',f.belowTarget);
   detail('스미치 포함',f.withSmeech);
   detail('스미치 미포함',f.withoutSmeech);
   detail('글로벌 TOP 10 본인',f.leaders);
   box.append(E('p','muted','위 비교는 전체 표본에 이미 포함돼요. 10건·2명 미만은 수치를 숨겨요. 종료 시점의 차이로 기물 자체의 효과를 판단하기는 어려워요.'));
   if(d.derived)box.append(E('p','muted','반복 관측된 기물 조합이에요. 배치·장비·증강은 마또 제안이며 전용 증강 여부는 확인할 수 없어요.'));
  }
  if(d.adjustment){
   const a=d.adjustment;
   box.append(E('p','',a.out+' → '+a.into+' · 동일 레벨 상징 없는 완성 보드 비교 · 소표본 참고'));
   for(const [label,n,v] of [['기존',a.baseSample,a.before],['변경',a.newSample,a.after]])box.append(E('p','',label+' '+n+'건 · 순방 '+v.top4+'% · 1위 '+v.win+'% · 평균 '+v.avg+'등'));
  }
 }else if(d.holdReason)box.append(E('p','','집계 보류 · '+d.holdReason));else if(d.topTenMatched!==undefined)box.append(E('p','',d.patch+' · '+d.level+'레벨'));else if(d.displayRank===null)box.append(E('p','',d.patch+' 집계 보류 · 검증 표본 '+d.verifiedGames+'건 · 순방률 — · 1위율 — · 평균 등수 —'));
 else if(d.trend?.patch===d.patch&&d.trend.recommendationScore!=null&&d.trend.placements)stats(d.patch+' 랭크 · '+d.trend.match,d.trend.placements);
 else box.append(E('p','',d.patch+' 해당 구성의 실측 통계 표본 부족'));
 if(old&&d.displayRank!==null){
  stats(old.patch+' 집계 (핫픽스 분리 미확인) · '+old.match+' · 현재 순위 산정 제외',old.placements);
  box.append(E('p','muted','MetaTFT 랭크 · '+old.updatedAt.slice(0,10)+' UTC · 집계 대표 기물 '+old.clusterUnits.join(' · ')));
 }
 if(r.academy){
  box.append(E('strong','','롤체지지 메인템과 TFT Academy 추천템 · '+r.academy.match));
  for(const [name,main] of Object.entries(d.equipment)){
   const other=r.academy.items[name]||[];
   if(!other.length)continue;
   const common=[...new Set(main.filter(i=>other.includes(i)))],extra=other.filter(i=>!main.includes(i));
   box.append(E('p','',name+' · 공통 '+(common.join(' / ')||'없음')+(extra.length?' · Academy 선택지 '+extra.join(' / '):'')));
  }
 }
 if(old?.builds?.length){
  box.append(E('strong','',old.patch+' 비교 조합에서 관측된 3아이템 세트'));
  for(const x of old.builds)box.append(E('p','',x.unit+' · '+x.items.join(' / ')+' · '+x.count.toLocaleString('ko-KR')+'건 · 평균 '+x.average.toFixed(2)+'등'));
 }
 const ex=r.rankExample;
 if(ex){
  box.append(E('strong','','KR 랭킹 '+ex.rank+'위 경기 사례 · '+ex.patch),E('p','',ex.player+' · '+ex.playedAt.slice(0,10)+' UTC · '+ex.placement+'등 · 최종 '+ex.level+'레벨'));
  if(ex.added.length||ex.removed.length)box.append(E('p','','공략과 다른 자리 · 사용 '+(ex.added.join(' / ')||'없음')+' · 제외 '+(ex.removed.join(' / ')||'없음')));
  for(const [unit,items] of Object.entries(ex.items))box.append(E('p','',unit+' 착용 · '+items.join(' / ')+(items.some(i=>!d.equipment[unit]?.includes(i))?' (공략과 다른 장비: '+items.filter(i=>!d.equipment[unit]?.includes(i)).join(' / ')+')':'')));
  const link=E('a','',ex.matchId+' · 경기 프로필');link.href=ex.profile;link.target='_blank';link.rel='noopener';box.append(link,E('p','muted','랭킹 확인 시각 '+new Date(r.rankSnapshot).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' KST · 최종 보드 기록'));
 }
 return box;
}
function arrangePCDeckRow(card,d){
 if(window.APP_CONFIG?.platform!=='desktop')return;
 const row=E('div','pc-deck-row'),identity=E('div','pc-deck-identity'),roster=E('div','pc-deck-roster'),actions=E('div','pc-deck-actions');
 const head=card.querySelector('.deck-title'),meta=card.querySelector('.deck-meta'),portraits=card.querySelector('.portraits');
 identity.append(head,meta);const badges=card.querySelector('.trend-badges');if(badges)identity.append(badges);const trophy=card.querySelector('.tournament-evidence');if(trophy)identity.append(trophy);
 roster.append(portraits);
 const core=(d.carries||[]).find(c=>c.length>1);if(core){const strip=E('div','pc-row-items');strip.append(E('span','',core[0]));for(const item of core.slice(1,4))strip.append(picture('items',item));roster.append(strip);}
 const apply=card.querySelector('button.primary');apply.textContent='배치하기';actions.append(apply);const mini=card.querySelector('.mini-deck-button');if(mini){mini.textContent='▣ 미니 창';actions.append(mini);}
 const more=E('details','pc-deck-more'),summary=E('summary','','덱 상세 · TIP');more.append(summary);const body=E('div','pc-deck-content');while(card.firstChild)body.append(card.firstChild);more.append(body);
 row.append(identity,roster,actions);card.append(row,more);
}
function renderDecks(){$('deckList').classList.toggle('pc-deck-list',window.APP_CONFIG?.platform==='desktop');deckDiscoveryHeader();renderRecentDecks();renderTrendGuide();const q=TFT.canon($('deckSearch').value);const list=TFT.recommendationOrder(data).map(d=>window.TFTPortraits?.deck(d)||d).filter(d=>(!deckStrategy||deckStrategy===d.strategy)&&(!favoritesOnly||favoriteDecks.has(d.url))&&(!q||TFT.canon(d.title+d.units.join('')).includes(q)));$('deckList').replaceChildren();
 const filters=$('deckSearch').parentElement;
 let results=$('deckResults');
 if(!results){
  results=E('div','deck-results');results.id='deckResults';
  const count=E('span');count.setAttribute('role','status');
  const reset=E('button','','필터 초기화');reset.type='button';
  reset.onclick=()=>{deckStrategy='';favoritesOnly=false;$('deckSearch').value='';renderDecks();$('deckSearch').focus({preventScroll:true});};
  results.append(count,reset);filters.after(results);
 }
 results.firstChild.textContent=list.length+'개 덱 표시';
 results.lastChild.hidden=!(q||favoritesOnly||deckStrategy);
 for(const rawDeck of list){const d=MattoPCLevelTips.positionDeck(rawDeck),card=E('article','deck-card'),head=E('div','deck-title');card.dataset.deckRef=d.url;head.append(E('span','tier rank-number',String(d.displayRank??d.listNumber)),E('h3','',d.title),favoriteButton(d));if(d.hot)head.querySelector('h3').prepend(E('span','hot-deck','🔥 핫덱'));card.append(head,E('div','deck-meta',`${d.displayRank===null?'집계 보류 · ':''}공략 v${d.patch||'미확인'} · 완성 ${d.level}레벨${d.operationLevel?' · 주 운영 '+d.operationLevel+'레벨':''} · ${d.sourceCount}개 출처${d.comparisons?.find(c=>c.source==='academy')?' · Academy '+d.comparisons.find(c=>c.source==='academy').tier:''}`));if(d.consensus&&d.trend?.recommendationScore!=null){
 const t=d.trend,pc=v=>(100*v).toFixed(1);
 const meta=card.querySelector('.deck-meta'),metrics=E('div','rank-metrics');
 meta.append(E('div','rank-summary','종합 '+d.consensus.tier+' · '+d.consensus.score.toFixed(2)+'/4 · '+d.level+'레벨 · '+t.match+' 계열'));
 for(const [label,value] of [['순방률',pc(t.top4Rate)+'%'],['1위율',pc(t.winRate)+'%'],['평균 등수',t.averagePlacement.toFixed(2)+'등']]){
  const cell=E('div');cell.append(E('span','',label),E('strong','',value));metrics.append(cell);
 }
 meta.append(metrics,E('div','rank-sample','실측 '+t.count.toLocaleString('ko-KR')+'건 · 추천 점수 '+pc(t.recommendationScore)+'점'));
 }else if(d.topTenMatched!==undefined){
  card.querySelector('.deck-meta').textContent=(d.eliteStats?d.eliteStats.score+'점 · ':d.topTenMatched?'':'집계 보류 · ')+(d.adjustment?d.adjustment.out+' → '+d.adjustment.into+' (소표본) · ':'')+d.level+'레벨 · '+d.patch+(d.targetCost!=null?' · 목표 '+d.targetCost+'골드':'')+(d.finalBoards?.length?' · 최종덱 있음':'');
 }appendTrendBadges(card,d);appendTournamentBadge(card,d);appendDeckChanges(card,d);for(const condition of d.conditions)card.append(E('span','chip',condition));if(d.summons.length)card.append(E('span','chip','소환물 '+d.summons.length+'칸 별도'));const portraits=E('div','portraits');d.units.forEach(n=>{const im=picture('champions',n);if(!im.title)im.title=n;portraits.append(im)});card.append(portraits);const tips=verifiedTipLines(d);if(tips.length){const point=E('div','deck-choice');point.append(E('span','','선택 포인트'),E('p','',d.conditions.length?d.conditions.join(' · '):tips[0]));card.append(point);const quick=E('details','quick-deck-tips');quick.append(E('summary','','덱 TIP · 3줄 요약'));const lines=E('ol');for(const line of tips)lines.append(E('li','',line));quick.append(lines);card.append(quick);}if(d.finalBoards?.length)card.append(finalBoardPanel(d));card.append(coachPanel(d),reviewPanel(d),alternativesPanel(d));const apply=E('button','primary','이 덱으로 배치하기 →');apply.onclick=()=>applyDeck(d);card.append(apply);if(window.MattoPCTools)card.append(window.MattoPCTools.deckButton(d));const details=E('details');details.append(E('summary','','아이템 · 배치 · 증강 · 비교'));addDetails(details,'데이터 버전',[`${sourceNames[d.referenceSource]||'Academy'} · v${d.patch||'미확인'} · 배치·아이템·증강·팁 기준`,...(d.comparisons||[]).map(s=>`${sourceNames[s.source]} · ${s.patch||'미확인'} · ${s.freshness}`)]);addDetails(details,'아이템',Object.entries(d.equipment).map(([n,items])=>n+' · '+items.join(' / ')));addDetails(details,d.positionAdjusted?'마또 조정 배치 · 위쪽이 전방':'배치 · 위쪽이 전방',[0,1,2,3].map(r=>(r+1)+'열: '+Object.entries(d.layout).filter(([s])=>Math.floor(+s/7)===r).map(([s,n])=>(+s%7+1)+'칸 '+n).join(' · ')));details.append(MattoCompDetails.traitPanel(MattoCompDetails.activeTraits(MattoCompDetails.deckUnits(d))),E('h4','','추천 증강'),MattoCompDetails.augmentPanel(d.augmentSuggestions||d.augments,catalogs.augments,data.augmentRatings?.patch===data.patch?data.augmentRatings:data.referenceAugmentRatings||null));if(d.conditions.length)addDetails(details,'필수 구성',d.conditions);addDetails(details,'출처 비교',[`${sourceNames[d.referenceSource]} ${d.tier} · ${d.patch} · 상세 배치 기준`,...d.comparisons.map(s=>`${sourceNames[s.source]} · ${s.tier||'티어 미제공'} · ${s.patch} · ${s.match} · ${s.freshness}`)]);if(trendEvidence(d).length)addDetails(details,'급상승 근거',trendEvidence(d));card.append(details);arrangePCDeckRow(card,d);$('deckList').append(card)}if(!list.length)$('deckList').append(E('p','empty',favoritesOnly?'표시할 즐겨찾기가 없어요. 전체 덱에서 ☆를 누르거나 검색어를 조정해주세요.':'조건에 맞는 덱이 없습니다. 검색어를 바꿔주세요.'))}
function applyDeck(d,layout){try{
 d=MattoPCLevelTips.positionDeck(d);
 TFT.validate(data);
 let next=TFT.fromDeck(d);
 if(layout){
  const source=state.deckRef===d.url?state:next;
  const occupied=source.units.filter(u=>u.name),byName=new Map(occupied.map(u=>[u.name,u]));
  const names=Object.values(layout);
  if(names.length!==occupied.length||new Set(names).size!==names.length||!names.every(n=>byName.has(n)))
   throw Error('편집한 기물이 달라 배치를 유지했어요. 추천 기물로 맞춘 뒤 다시 적용하세요.');
  const units=TFT.blank().units;
  for(const [slot,name] of Object.entries(layout))units[Number(slot)]=byName.get(name);
  next={...source,units};
 }
 state=next;selected=0;selectionVisible=false;save();renderEditor();tab('editor');$('preview').focus({preventScroll:true});$('preview').scrollIntoView({behavior:'smooth',block:'start'});window.dispatchEvent(new Event('matto:deck-change'));rememberDeck(d);toast(d.title+' 적용 완료')}catch(e){toast(e.message)}}
async function updateData(){if(loading)return;loading=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);try{const r=await fetch('https://raw.githubusercontent.com/ddoing2dang/-/main/data/latest.json?t='+Date.now(),{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);const next=TFT.validate(await r.json());if(Date.parse(next.publishedAt)>=Date.parse(data.publishedAt)){data=next;mergeCatalogs(data);try{localStorage.setItem(key+'-feed',JSON.stringify(data))}catch{}}status();renderDecks();renderBoard();if($('augmentTiers').classList.contains('active'))renderAugmentTiers();renderCatalog('champions');window.dispatchEvent(new Event('matto:data-ready'));}catch{status(true,'연결되지 않아 검증된 저장 데이터를 표시합니다.')}finally{clearTimeout(timer);loading=false}}
$('backRecommend').onclick=()=>{tab('recommend');$('recommend').scrollIntoView({behavior:'smooth',block:'start'})};$('itemCategory').onchange=()=>renderCatalog('items');$('deckSearch').addEventListener('input',renderDecks);
function renderCatalog(type){const config={champions:['unitSearch','championList'],items:['itemSearch','itemList'],augments:['augmentSearch','augmentList']}[type],q=TFT.canon($(config[0]).value),root=$(config[1]);root.replaceChildren();const seen=new Set();for(const c of catalogs[type]){if(type==='items'&&$('itemCategory').value!=='all'&&c.category!==$('itemCategory').value)continue;if(seen.has(c.name)||!TFT.canon(c.name).includes(q)||(type==='augments'&&c.tier!==Math.floor(augmentSlot/3)))continue;seen.add(c.name);const b=E('button','cost-'+c.cost);b.append(picture(type,c.name,''),E('span','',c.name));b.onclick=()=>{if(type==='champions'){state.units[selected]={name:c.name,star:2,items:[]};selectionVisible=true;}if(type==='items'){if(!state.units[selected].name){toast('먼저 유닛을 배치해주세요.');return}state.units[selected].items[itemSlot]=c.name}if(type==='augments')state.augments[augmentSlot]=c.name;save();renderItemSlots();renderAugmentSlots()};root.append(b)}if(!root.childElementCount)root.append(E('p','muted','검색 결과 없음'))}
function renderItemSlots(){$('unitItemSlots').replaceChildren();const u=state.units[selected];$('unitStars').value=String(u.star);for(let i=0;i<3;i++){const b=E('button',i===itemSlot?'selected':'',u.items[i]||'아이템 '+(i+1));b.onclick=()=>{itemSlot=i;renderItemSlots()};$('unitItemSlots').append(b)}}
function renderAugmentSlots(){$('augmentSlots').replaceChildren();state.augments.forEach((n,i)=>{const b=E('button',i===augmentSlot?'selected':'',n||tiers[Math.floor(i/3)]+' '+(i%3+1));b.onclick=()=>{augmentSlot=i;renderAugmentSlots();renderCatalog('augments')};$('augmentSlots').append(b)})}
function renderEditor(){for(const [id,k] of [['editTitle','title'],['editSubtitle','subtitle'],['editSummary','summary'],['editTier','tier']])$(id).value=state[k];renderItemSlots();renderAugmentSlots()}
for(const [id,type] of [['unitSearch','champions'],['itemSearch','items'],['augmentSearch','augments']])$(id).oninput=()=>renderCatalog(type);
for(const [id,k] of [['editTitle','title'],['editSubtitle','subtitle'],['editSummary','summary'],['editTier','tier']])$(id).oninput=()=>{state[k]=$(id).value;save()};
$('removeUnit').onclick=()=>{state.units[selected]={name:'',star:2,items:[]};save();renderItemSlots()};$('unitStars').onchange=()=>{state.units[selected].star=Math.max(2,Math.min(3,Number($('unitStars').value)||2));save()};$('removeItem').onclick=()=>{state.units[selected].items[itemSlot]='';save();renderItemSlots()};$('removeAugment').onclick=()=>{state.augments[augmentSlot]='';save();renderAugmentSlots()};$('reset').onclick=()=>{state=TFT.blank();selected=itemSlot=augmentSlot=0;selectionVisible=false;save();renderEditor();toast('배치를 모두 초기화했습니다.')};$('undo').onclick=()=>{if(history.length){future.push(lastSnapshot);restore(history.pop())}};$('redo').onclick=()=>{if(future.length){history.push(lastSnapshot);restore(future.pop())}};
$('mirrorBoard').onclick=()=>{const mirror=MattoCompDetails.boardMirror(state.units.map(u=>u.name));state.units=state.units.map((_,i,units)=>units[mirror(i)]);selected=mirror(selected);save();renderItemSlots();toast('배치를 좌우 반전했습니다.');};
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.target.closest('input,textarea')){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}});
function setTheme(light){document.body.classList.toggle('light',light);$('theme').textContent=light?'블랙 모드':'화이트 모드';$('globalTheme').textContent=$('theme').textContent;$('globalTheme').setAttribute('aria-pressed',String(light));$('theme').setAttribute('aria-pressed',String(light));try{localStorage.setItem(key+'-light',String(light))}catch{}}$('theme').onclick=()=>setTheme(!document.body.classList.contains('light'));
$('globalTheme').onclick=()=>$('theme').click();
$('toggleTips').onclick=()=>{const panel=$('deckTips');panel.hidden=!panel.hidden;if(desktopBoard&&document.querySelector('.workspace').dataset.view==='editor')showBoardTips=!panel.hidden;$('toggleTips').setAttribute('aria-expanded',String(!panel.hidden));renderTips();};

const appName=matto?(window.APP_CONFIG?.platform==='desktop'?'마또 PC':'마또 도우미'):'TFT 도우미';document.title=appName;$('appName').textContent=$('boardBrand').textContent=appName;if(matto){document.body.classList.add('matto');$('brandIcon').src='matto.jpg';$('splash').hidden=false;const phrases=["좋은 조합 고르는 중!","사과 한 입 먹는 중!","두근두근, 준비하고 있어!","행운 한 스푼 준비 중!","오늘도 같이 일등하자!","마또가 덱 가져올게!"];let index=Math.floor(Math.random()*phrases.length);try{const prev=Number(localStorage.getItem(key+'-phrase'));if(index===prev)index=(index+1)%phrases.length;localStorage.setItem(key+'-phrase',String(index))}catch{}$('splashText').textContent=phrases[index];}let light=matto;try{const v=localStorage.getItem(key+'-light');if(v!==null)light=v==='true'}catch{}setTheme(light);
function download(content,name,type){const blob=content instanceof Blob?content:new Blob([content],{type});if(window.NativeDownloads?.save){const reader=new FileReader();reader.onload=()=>window.NativeDownloads.save(name,reader.result);reader.readAsDataURL(blob);return}const a=E('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$('saveProject').onclick=()=>download(JSON.stringify(state,null,2),appName+'-작업.json','application/json');$('loadProject').onclick=()=>$('projectFile').click();$('projectFile').onchange=async()=>{try{const f=$('projectFile').files[0];if(!f)return;if(f.size>5000000)throw Error('작업 파일이 너무 큽니다.');state=TFT.normalize(JSON.parse(await f.text()));save();renderEditor();toast('작업 불러오기 완료')}catch(e){toast(e.message)}finally{$('projectFile').value=''}};
// Simulation input is separate from the placement board; only the explicit import button copies it.
let sim={gold:30,hp:70,level:7,stage:3,units:[{name:'',count:1},{name:'',count:1}],augments:['','','']};try{const c=JSON.parse(localStorage.getItem(key+'-sim'));if(c&&Array.isArray(c.units)&&Array.isArray(c.augments))sim={...sim,...c,units:c.units.slice(0,8),augments:Array.from({length:3},(_,i)=>String(c.augments[i]||''))}}catch{}
function saveSim(){try{localStorage.setItem(key+'-sim',JSON.stringify(sim))}catch{}}
function autocomplete(input,names,onchange){const wrap=E('div','autocomplete'),results=E('div','suggestions');results.hidden=true;input.setAttribute('aria-autocomplete','list');results.setAttribute('role','listbox');wrap.append(input,results);input.oninput=()=>{onchange(input.value);const q=TFT.canon(input.value);results.replaceChildren();if(q){for(const n of [...new Set(names())].filter(n=>TFT.canon(n).includes(q)&&n!==input.value).slice(0,7)){const b=E('button','',n);b.type='button';b.setAttribute('role','option');b.onpointerdown=e=>e.preventDefault();b.onclick=()=>{input.value=n;onchange(n);results.hidden=true;input.focus()};results.append(b)}}results.hidden=!results.childElementCount;input.setAttribute('aria-expanded',String(!results.hidden))};input.onblur=()=>setTimeout(()=>{results.hidden=true},150);return wrap}
function simRows(){$('simUnits').replaceChildren();sim.units.forEach((u,i)=>{const row=E('div','sim-unit'),input=E('input'),count=E('input'),remove=E('button','','×');input.placeholder='유닛 이름 검색';input.value=u.name;input.setAttribute('aria-label','보유 기물 '+(i+1));count.type='number';count.min=1;count.max=9;count.value=u.count;count.setAttribute('aria-label','기물 장수');count.oninput=()=>{u.count=+count.value;saveSim()};remove.setAttribute('aria-label','기물 입력 삭제');remove.onclick=()=>{sim.units.splice(i,1);saveSim();simRows()};row.append(autocomplete(input,()=>catalogs.champions.filter(c=>c.cost>0).map(c=>c.name),n=>{u.name=n;saveSim()}),count,remove);$('simUnits').append(row)});$('addSimUnit').disabled=sim.units.length>=8}
for(const [id,k] of [['simGold','gold'],['simHp','hp'],['simLevel','level'],['simStage','stage']]){$(id).value=sim[k];$(id).onchange=$(id).oninput=()=>{sim[k]=+$(id).value;saveSim()}}sim.augments.forEach((n,i)=>{const input=E('input');input.value=n;input.placeholder='증강 '+(i+1)+' 검색';input.setAttribute('aria-label','선택 증강 '+(i+1));$('simAugments').append(autocomplete(input,()=>catalogs.augments.map(a=>a.name),v=>{sim.augments[i]=v;saveSim()}))});
$('addSimUnit').onclick=()=>{if(sim.units.length<8){sim.units.push({name:'',count:1});saveSim();simRows()}};$('importBoard').onclick=()=>{const map=new Map();for(const u of state.units)if(u.name&&catalogs.champions.some(c=>c.name===u.name&&c.cost>0))map.set(u.name,Math.min(9,(map.get(u.name)||0)+[1,3,9][u.star-1]));sim.units=[...map].slice(0,8).map(([name,count])=>({name,count}));saveSim();simRows();toast('배치에서 핵심 기물 최대 8종을 가져왔습니다.')};
function deckAdvice(d){return d.tipLines;}
function readSim(){if(!Number.isFinite(sim.gold)||sim.gold<0||sim.gold>999||sim.hp<1||sim.hp>100||sim.level<1||sim.level>10)throw Error('골드·체력·레벨을 확인해주세요.');for(const u of sim.units){if(u.name&&!catalogs.champions.some(c=>c.name===u.name))throw Error('검색 후보에서 정확한 유닛 이름을 선택해주세요.');if(u.name&&(!Number.isInteger(u.count)||u.count<1||u.count>9))throw Error('기물 장수는 1~9장으로 입력해주세요.')}for(const n of sim.augments)if(n&&!catalogs.augments.some(c=>c.name===n))throw Error('검색 후보에서 정확한 증강 이름을 선택해주세요.');return sim}
function showPath(r){const s=readSim(),d=r.deck,root=$('simGuide');root.replaceChildren();root.hidden=false;$('simResults').hidden=true;const back=E('button','','← 다른 덱 비교');back.onclick=()=>{root.hidden=true;$('simResults').hidden=false};root.append(back,E('h3','',d.title+' · 다음 레벨 계획'),E('p','muted',`현재 ${s.level}레벨 · ${s.gold}골드 · 체력 ${s.hp}`));if(s.hp<=30)root.append(E('p','muted','체력이 낮습니다. 아래 성장 목표보다 현재 보드의 2성·탱커 확보를 우선 검토하세요.'));if(d.conditions.length)root.append(E('p','muted','필수 구성: '+d.conditions.join(' / ')));deckAdvice(d).forEach((line,i)=>{const step=E('section','path-step');step.append(E('h4','',['완성 배치','핵심 아이템','보조 아이템'][i]),E('p','',line));root.append(step)});const b=E('button','primary wide','최종 덱을 배치툴에 적용');b.onclick=()=>applyDeck(d);root.append(b);root.scrollIntoView({behavior:'smooth',block:'nearest'})}
$('runSim').onclick=()=>{try{const s=readSim(),results=TFT.rank(data.recommendations,s);$('simGuide').hidden=true;$('simResults').hidden=false;$('simResults').replaceChildren();$('simStatus').textContent=s.units.some(u=>u.name)?'입력한 기물·증강 기준으로 전환 후보를 비교했습니다.':'기물을 입력하면 보유 덱에 맞춰 비교합니다. 현재는 티어 순으로 표시합니다.';for(const [i,r] of results.entries()){const card=E('article','sim-result');card.append(E('span','chip',(i+1)+'순위'),E('h3','',r.deck.title),E('p','',`완성 ${r.deck.level}레벨 · 원문 ${r.deck.tier}\n보유 일치: ${r.owned.join(' · ')||'없음'}\n아직 없는 기물: ${r.missing.join(' · ')||'없음'}`));if(r.deck.conditions.length)card.append(E('p','','필수 구성: '+r.deck.conditions.join(' / ')));const path=E('button','primary wide','7·8·9레벨 운영 보기 →');path.onclick=()=>showPath(r);card.append(path);$('simResults').append(card)}}catch(e){$('simStatus').textContent=e.message}};
$('importCode').onclick=()=>{
 try{
  const code=$('teamCode').value.trim();
  if(!/^02(?:[0-9a-f]{3}){10}TFTSet19$/i.test(code))throw Error('세트 19 팀코드를 입력해주세요.');
  const reverse=new Map(Object.entries(window.TFT_CODES).map(([name,id])=>[id,name]));
  const units=[];
  for(let i=2;i<32;i+=3){
   const id=parseInt(code.slice(i,i+3),16);
   if(!id)continue;
   if(!reverse.has(id))throw Error('팀코드에서 확인할 수 없는 유닛이 있습니다.');
   units.push(reverse.get(id));
  }
  if(!units.length)throw Error('유닛이 없는 팀코드입니다.');
  const signature=units.slice().sort().join('|');
  const match=data.recommendations.find(d=>d.units.filter(n=>!d.summons.includes(n)).sort().join('|')===signature);
  if(match){applyDeck(match);$('codeStatus').textContent='추천 덱 배치로 적용했습니다.';return;}
  state=TFT.blank();
  units.forEach((name,i)=>{state.units[i].name=name});
  selected=0;selectionVisible=false;save();renderEditor();tab('editor');
  window.dispatchEvent(new Event('matto:deck-change'));
  $('codeStatus').textContent='팀코드 순서대로 유닛을 배치했습니다.';
 }catch(e){$('codeStatus').textContent=e.message}
};
async function copyTeamCode(){
 try{
  const names=state.units.map(u=>u.name).filter(n=>n&&catalogs.champions.some(c=>c.name===n&&c.cost>0));
  if(!names.length||names.length>10)throw Error('1~10개 유닛을 배치해주세요.');
  if(names.includes('아칼리'))throw Error('아칼리를 K/DA 또는 True Damage로 다시 선택해주세요.');
  const ids=names.map(n=>window.TFT_CODES?.[n]);
  if(ids.some(x=>!x))throw Error('팀코드 번호가 확인되지 않은 유닛이 있습니다.');
  const code='02'+ids.map(id=>id.toString(16).padStart(3,'0')).join('').padEnd(30,'0')+'TFTSet19';
  $('teamCode').value=code;
  try{await navigator.clipboard.writeText(code);}catch{
   const field=$('teamCode');field.focus();field.select();
   let copied=false;
   try{copied=document.execCommand('copy')}catch{}
   if(!copied){$('codeStatus').textContent='생성한 팀코드를 직접 복사해주세요.';window.prompt('팀코드를 길게 누르거나 Ctrl+C로 복사해주세요.',code);return;}
  }
  $('codeStatus').textContent='팀코드를 복사했습니다.';toast('팀코드를 복사했어요!');
 }catch(e){$('codeStatus').textContent=e.message;toast(e.message);}
}
$('exportCode').onclick=copyTeamCode;
$('copyBoardCode').onclick=copyTeamCode;
$('exportImage').onclick=async()=>{const c=document.createElement('canvas');c.width=3200;c.height=2500;const g=c.getContext('2d');g.scale(2,2);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.fillStyle=matto?'#fff6f1':'#111526';g.fillRect(0,0,c.width,c.height);g.fillStyle=matto?'#543641':'#f4f3ff';g.font='bold 38px sans-serif';g.fillText(state.title||appName,45,70,1500);g.font='20px sans-serif';g.fillText(state.tier,45,110);const imageCache=new Map();async function icon(type,n){const record=catalogs[type].find(x=>x.name===n),url=type==='champions'&&window.TFTPortraits?TFTPortraits.source(record):record?.url;if(!url)return null;if(!imageCache.has(url))imageCache.set(url,new Promise(resolve=>{const im=new Image();im.crossOrigin='anonymous';const timer=setTimeout(()=>resolve(null),5000);im.onload=()=>{clearTimeout(timer);resolve(im)};im.onerror=()=>{clearTimeout(timer);resolve(null)};im.src=url}));return imageCache.get(url)}
await Promise.all(state.units.filter(u=>u.name).flatMap(u=>[icon('champions',u.name),...u.items.filter(Boolean).map(n=>icon('items',n))]));for(let i=0;i<28;i++){const u=state.units[i],r=Math.floor(i/7),col=i%7,x=45+col*198+(r%2)*99,y=150+r*170;g.fillStyle=matto?'#f3e2dc':'#242b43';g.beginPath();g.moveTo(x+45,y);g.lineTo(x+135,y);g.lineTo(x+180,y+75);g.lineTo(x+135,y+150);g.lineTo(x+45,y+150);g.lineTo(x,y+75);g.closePath();g.fill();if(u.name){const im=await icon('champions',u.name);if(im)g.drawImage(im,x+59,y+20,62,62);g.fillStyle=matto?'#543641':'#f4f3ff';g.font='bold 18px sans-serif';g.textAlign='center';g.fillText(u.name,x+90,y+108,145);g.fillStyle='#c49b51';g.fillText('★'.repeat(u.star),x+90,y+16);for(const [j,n]of u.items.filter(Boolean).entries()){const im=await icon('items',n);if(im)g.drawImage(im,x+54+j*27,y+117,24,24)}}}g.textAlign='left';g.fillStyle=matto?'#543641':'#f4f3ff';g.font='20px sans-serif';let y=875;for(let t=0;t<3;t++){g.fillText(tiers[t]+' · '+(state.augments.slice(t*3,t*3+3).filter(Boolean).join(' / ')||'선택 없음'),45,y,1500);y+=40}g.font='18px sans-serif';for(const line of state.summary.split('\n').slice(0,4)){g.fillText(line,45,y+15,1500);y+=28}g.font='bold 20px sans-serif';g.fillText(appName+' · 나만의 조합, 나만의 다음 수.',45,1210);c.toBlob(blob=>{if(blob)download(blob,appName+'.png','image/png');else toast('이미지를 저장하지 못했습니다.')},'image/png')};
async function finishLoading(){
 const images=['matto.jpg','matto-wallpaper.jpg','matto-theme-portrait.jpg'].map(src=>{const im=new Image();im.src=src;return typeof im.decode==='function'?im.decode().catch(()=>{}):Promise.resolve();});
 await Promise.race([Promise.allSettled([...images,document.fonts?.ready||Promise.resolve()]),new Promise(resolve=>setTimeout(resolve,3500))]);
 await new Promise(resolve=>setTimeout(resolve,650));
 requestAnimationFrame(()=>requestAnimationFrame(()=>{document.body.classList.remove('booting');$('splash').hidden=true;}));
}
tab('recommend');renderBoard();renderEditor();renderDecks();for(const type of ['champions','items','augments'])renderCatalog(type);simRows();$('undo').disabled=true;$('redo').disabled=true;status(true);finishLoading();updateData();document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateData()});
window.MattoPCInit?.({getData:()=>data,getState:()=>state,catalogs,E,toast,renderDecks});
})();


