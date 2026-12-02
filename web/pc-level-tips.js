window.MattoPCLevelTips={forDeck(deck){
 const summary=deck.tipLines;
 if(!summary?.length)return null;
 const levels={};
 for(const level of [6,7,8,9,10]){
  const stage=level===deck.level?'완성 배치':level<deck.level?'완성까지 '+(deck.level-level)+'레벨':'원문 완성 배치 '+deck.level+'레벨';
  levels[level]=[stage+' · '+deck.title,...summary.slice(1)];
 }
 return {levels,summary};
}};
