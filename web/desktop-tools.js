'use strict';
window.MattoPCInit=function({getData,getState,catalogs,E,toast,renderDecks}){
 const api=window.MattoDesktop;
 if(window.APP_CONFIG?.platform!=='desktop'||!api||api.version!==1)return;
 let visible=false,publishing=Promise.resolve(),requestedRef='',miniLimit=25;
 const toggle=document.createElement('button');toggle.id='toggleMiniWindow';toggle.type='button';toggle.textContent='▣ 미니 창 켜기';toggle.setAttribute('aria-pressed','false');
 const holder=document.createElement('div');holder.className='button-row desktop-tools';holder.append(toggle);document.querySelector('.header-right').append(holder);
 function update(next){visible=!!next.visible;toggle.textContent=visible?'▣ 미니 창 끄기':'▣ 미니 창 켜기';toggle.setAttribute('aria-pressed',String(visible));}
 function snapshot(preferApplied=false){const data=getData(),state=getState();return {patch:data.patch,publishedAt:data.publishedAt,augmentRatings:data.augmentRatings?.patch===data.patch?data.augmentRatings:data.referenceAugmentRatings||null,selectedRef:preferApplied?state.deckRef:'',
  catalogs:{champions:catalogs.champions,items:catalogs.items,augments:catalogs.augments},
  decks:TFT.recommendationOrder(data).map(d=>window.TFTPortraits?.deck(d)||d).map(d=>{return {ref:d.url,rank:d.displayRank,source:d.referenceSource,patch:d.patch,title:(d.displayRank===null?d.listNumber+' · 집계 보류 · ':'')+(d.hot?'🔥 핫덱 · ':'')+d.title+(d.topTenMatched===false?' · 집계 보류':'')+(d.consensus?' · 종합 '+d.consensus.tier:'')+' · v'+(d.patch||'미확인'),level:d.level,units:d.units,equipment:d.equipment,carries:d.carries,artifactRecommendations:d.artifactRecommendations||[],augments:d.augmentSuggestions||d.augments,activeTraits:window.MattoCompDetails?.activeTraits(window.MattoCompDetails.deckUnits(d))||[],conditions:d.conditions,assist:window.MattoAssist?.alternatives(d,data)||[],academyItems:d.review?.academy?.items||{},guide:d.pcGuide||null,levelTips:window.MattoPCLevelTips?.forDeck(d,data.catalogs.champions)||null,tips:d.tipLines||[]};})};}
 function publish(preferApplied=false){
  publishing=publishing.catch(()=>{}).then(async()=>{
   const payload=snapshot(preferApplied);
   const sendLimited=count=>{
    const chosen=payload.decks.find(d=>d.ref===(requestedRef||payload.selectedRef));
    const decks=payload.decks.slice(0,count);
    if(chosen&&!decks.some(d=>d.ref===chosen.ref))decks[count-1]=chosen;
    return api.publishMini({...payload,decks});
   };
   const formatError=error=>String(error.message).includes('미니 창 데이터 형식 오류');
   for(const limit of [25,20,15]){
    if(limit>miniLimit)continue;
    try{return await sendLimited(limit);}catch(error){
     if(!formatError(error)||limit===15)throw error;
     miniLimit=limit===25?20:15;
    }
   }
  }).then(update);
  return publishing;
 }
 async function action(fn){toggle.disabled=true;try{await publish();update(await fn());}catch(e){toast(e.message||'미니 창을 열지 못했습니다.');}finally{toggle.disabled=false;}}
 toggle.onclick=()=>action(()=>api.toggleMini());
 window.MattoPCTools={deckButton(d){const b=E('button','mini-deck-button','▣ 이 덱 미니 창에 띄우기');b.type='button';b.onclick=()=>{requestedRef=d.url;return action(()=>api.showMini(d.url));};return b;}};
 api.onMiniState(update);window.addEventListener('matto:deck-change',()=>publish(true).catch(()=>{}));window.addEventListener('matto:data-ready',()=>publish().catch(()=>{}));
 publish(true).catch(()=>{});api.getMini().then(r=>update(r.state)).catch(()=>{});renderDecks();
};
