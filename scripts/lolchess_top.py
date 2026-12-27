"""Global LoLCHESS leaderboard. Only a listed player's own winning board qualifies."""
import json
from collections import defaultdict
from fractions import Fraction
from final_boards import consider
from urllib.parse import quote
from concurrent.futures import ThreadPoolExecutor

ROOT='https://tft.dakgg.io/api/v1/'
TOP=ROOT+'leaderboards/summoners/global?hl=ko&tier=ALL&queueId=1100&page=1'

def history(player):
    name=quote(player['gameName']+'-'+player['tagLine'],safe='')
    return ROOT+'summoners/'+player['shard']+'/'+name+'/matches?season=set19&page=1&queueId=1100&size=20'

def apply(result, champions, previous, fetch):
    page=json.loads(fetch(TOP))
    meta=page['meta']
    players=page['summonerRankings'][:10]
    if (meta['shard'],meta['season'],meta['queueId'],meta['page'])!=('global','set19',1100,1) or len({p['puuid'] for p in players})!=10:
        raise ValueError('Incomplete global leaderboard')
    names={c['ingameKey']:c['name'] for c in champions if c['cost'][0]>0}
    boards={d['title']:set(d['units'])-set(d['summons']) for d in result['recommendations']}
    by_title={d['title']:d for d in result['recommendations']}
    seen=set()
    hits=defaultdict(list)
    with ThreadPoolExecutor(4) as pool:
        for rank,(p,raw) in enumerate(zip(players,pool.map(fetch,map(history,players))),1):
            games=json.loads(raw)['matches']
            if not games:raise ValueError('Missing history')
            for m in games[:20]:
                if m['gameCreatedAt']>meta['updatedAt']:continue
                if (m['season'],m['queueId'],m['patchVersion'],m['shard'])!=('set19',1100,result['patch'],p['shard']):continue
                player=next(u for u in m['participants'] if u['puuid']==p['puuid'])
                key=(m['shard'],m['matchId'])
                if player['placement']!=1 or key in seen:continue
                seen.add(key)
                records={names.get(u['character_id'],u['character_id']):u for u in player['units']}
                units=set(records)
                scores=sorted(((Fraction(len(b&units),max(len(b),len(units))),title) for title,b in boards.items()),reverse=True)
                value,title=scores[0]
                if value<Fraction(3,4) or value==scores[1][0]:continue
                if title.startswith('[') and title[1:title.find(']')]!='상징':continue
                consider(result,by_title[title],player,records)
                hits[title].append((value,rank))
    if not hits:raise ValueError('No matching winners')
    old={d['title']:d for d in previous['recommendations']}
    # Additional current guide variants. Inclusion never grants a ranking.
    additions=['[펀치라인] 세트','[상징] 7펜타킬 케일','학살자 비에고','재즈 자야']
    prior=list(old)+[t for t in additions if t not in old]
    def order(d):
        rows=hits.get(d['title'],[])
        if not rows:return (0,prior.index(d['title']))
        return (-len(rows),-len({r for _,r in rows}),-sum(v for v,_ in rows),min((r for _,r in rows),default=99),d['title'])
    selected=sorted([d for d in result['recommendations'] if d['title'] in hits or d['title'] in prior],key=order)
    mandatory={'트루 데미지 세나','룰루 애쉬 리롤','잭스 세라핀 리롤'}
    while len(selected)>25:
        drop=next(d for d in reversed(selected) if d['title'] not in mandatory and d['title'] not in hits)
        selected.remove(drop)
    if len(selected)!=25 or not mandatory.issubset({d['title'] for d in selected}):raise ValueError('Incomplete recommendations')
    for i,d in enumerate(selected,1):
        d['rank']=i
        d['topTenMatched']=d['title'] in hits
        if d['title']=='재즈 아리 스미치':
            d['review']={'levels':{
                '6':['가렌과 갈리오로 앞줄을 구성하세요','임시 주문력 딜러에게 쇼진을 주세요','앞줄이 버티면 골드를 모으세요'],
                '7':['레오나를 확보하세요','유미에게 모렐로를 주세요','체력이 낮으면 앞줄 2성을 먼저 맞추세요'],
                '8':['스미치를 제외한 8명을 목표로 하세요','아리에게 쇼진과 보석 건틀릿을 옮기세요','전열이 안정되면 9레벨을 준비하세요'],
                '9':['가렌·크산테·일라오이·갈리오·레오나·루시안·유미·아리를 기본으로 두세요','해금 전에는 임시 기물을 교체하며 일반 특성 9개 활성화를 확인하세요','해금 후 스미치로 교체하고 도적의 장갑을 주세요']}}
        if d['title']=='티버! 무대가 안 보여 애니':
            d['review']={'levels':{
                '6':['애니를 모으세요','쇼진과 보석 건틀릿을 우선하세요','엘리스와 쉬바나로 전열을 보강하세요'],
                '7':['애니 3성까지 남은 장수를 확인하세요','경쟁자가 많으면 무리한 리롤을 피하세요','쉬바나에게 방어 아이템을 주세요'],
                '8':['그웬에게 모렐로와 공허의 지팡이를 주세요','럭스와 오로라를 확보하세요','전열이 버티면 레벨업하세요'],
                '9':['멜과 크산테를 확보하세요','상대 주력 방향에 맞춰 쉬바나와 티버를 배치하세요','애니가 먼저 공격받지 않게 위치를 조정하세요']}}
        prev=old.get(d['title'],{})
        if set(prev.get('units',[]))==set(d['units']) and prev.get('review',{}).get('levels'):
            d['review']={'levels':prev['review']['levels'],'guidePatch':prev['review'].get('guidePatch',prev['patch'])}
    result.update(recommendations=selected,recommendationRanking={'version':1},tierRanking={'method':'lolchessGlobal10','updatedAt':meta['updatedAt'],'url':'https://lolchess.gg/leaderboards?region=global&mode=ranked'})
    result['refreshReport']['recommendationCount']=len(selected)
    return {'patch':result['patch'],'decks':{},'source':TOP,'updatedAt':meta['updatedAt']}
