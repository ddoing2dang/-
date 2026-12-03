window.MattoPCLevelTips={
 forDeck(deck){
  if(deck.review?.levels)return {levels:deck.review.levels,summary:deck.tipLines};
  return {levels:{},summary:deck.tipLines||[]};
 }
};
