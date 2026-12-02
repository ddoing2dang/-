/* Explicitly separate source builds from situational suggestions. Never auto-equip. */
window.MattoAssist=(()=>{
 function alternatives(d,data){
  const normal=new Set(window.TFT_ITEM_POLICY.items.filter(i=>i.category==='normal').map(i=>i.name)),result=[];
  for(const [unit]of d.carries||[]){
   const base=new Set(d.equipment[unit]||[]),found=new Map();
   for(const other of data.decks||[]){if(other.patch!==data.patch||other.url===d.url||!['academy','lolchess'].includes(other.source))continue;
    for(const item of other.equipment?.[unit]||[]){if(!normal.has(item)||base.has(item)||item==='도적의 장갑')continue;
     if(!found.has(item))found.set(item,{name:item,note:'같은 챔피언의 다른 현재 패치 공략에서 사용된 일반 아이템이에요. 조합·다른 장비에 따라 효율이 달라져요.',sources:[]});
     const row=found.get(item);if(!row.sources.some(s=>s.url===other.url))row.sources.push({title:other.title,url:other.url});
    }
   }
   const items=[...found.values()].sort((a,b)=>b.sources.length-a.sources.length||a.name.localeCompare(b.name,'ko')).slice(0,4);
   if(items.length)result.push({unit,items});
  }
  return result;
 }
 return {alternatives};
})();
