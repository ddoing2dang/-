"""Rank all qualifying placements by current global leaders."""
import json
from collections import Counter, defaultdict
from itertools import count
from urllib.parse import quote
from final_boards import target_cost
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
    if any('pbe' in p['shard'].lower() for p in players):raise ValueError('Non-live shard')
    names={c['ingameKey']:c['name'] for c in champions if c['cost'][0]>0}
    boards={d['title']:set(d['units'])-set(d['summons']) for d in result['recommendations']}
    from elite import match,metrics,display,optimize,HERO,RULES,BEACH,BEACH_ITEM
    old={d['title']:d for d in previous['recommendations']}
    by_title={d['title']:d for d in result['recommendations']}
    selected=[by_title[t] for t in old if t in by_title]
    mandatory={'트루 데미지 세나','룰루 애쉬 리롤','잭스 세라핀 리롤'}
    if len(selected)!=25 or not mandatory.issubset(old):raise ValueError('Review missing guides before refreshing')
    start=meta['updatedAt']-14*86400000
    def read(p):
        seen=set()
        oldest=None
        for page_no in count(1):
            url=history(p).replace('page=1&',f'page={page_no}&')
            games=json.loads(fetch(url))['matches']
            if page_no==1 and not games:raise ValueError('Missing history')
            for m in games:
                if not start<=m['gameCreatedAt']<=meta['updatedAt']:continue
                if (m['season'],m['queueId'],m['patchVersion'],m['shard'])!=('set19',1100,result['patch'],p['shard']):continue
                if m['matchId'] in seen:continue
                seen.add(m['matchId'])
                yield next(u for u in m['participants'] if u['puuid']==p['puuid'])
            if len(games)<20 or games[-1]['gameCreatedAt']<start:break
            last=games[-1]['gameCreatedAt']
            if oldest is not None and last>=oldest:
                raise ValueError('Ranked history pagination stalled')
            oldest=last
    groups=defaultdict(list)
    with ThreadPoolExecutor(5) as pool:
        for i,games in enumerate(pool.map(lambda p:list(read(p)),players)):
            for a in games:
                units={names.get(u['character_id'],u['character_id']) for u in a['units']}
                title=match(boards,units,a)
                if title:groups[title].append((i,a,units))
    cost={c['name']:c['cost'][0] for c in champions if c['cost'][0]>0}
    slots=defaultdict(set)
    for guide in result['decks']:
        for slot,n in guide['layout'].items():slots[n].add(int(slot)//7)
    normal={item['ingameKey']:item['name'] for item in result['catalogs']['items'] if item['category']=='normal'}
    scores={}
    for d in selected:
        title=d['title']
        rows=groups[title]
        if title in HERO:
            d['holdReason']='전용 증강 선택 기록 확인 불가'
        elif title not in RULES:
            d['holdReason']='상징 장착 확인 필요' if d['conditions'] else '분류 기준 미확정'
        else:
            d['familySample']=len(rows)
            gear=Counter(item for _,a,_ in rows for u in a['units']
                         if names.get(u['character_id'])==d['mainCarry']
                         for item in set(u['items']) if item in normal)
            d['observedGear']=[dict(name=normal[item],sample=n)
                               for item,n in sorted(gear.items(),key=lambda pair:(-pair[1],pair[0]))[:3] if n>=2]
            if len(rows)<10 or len({i for i,_,_ in rows})<2:
                d['holdReason']=f'계열 {len(rows)}건 · '+('최소 10건 필요' if len(rows)<10 else '최소 2명 필요')
        metric=metrics([(i,a) for i,a,_ in rows])
        if metric and len(rows)>=10:
            scores[title]=metric
            d['eliteStats']=dict(display(metric),sample=len(rows))
            if not d['conditions']:optimize(d,rows,cost,slots)
            if d.get('adjustment'):
                source=next(g for g in result['decks'] if g['url']==d['url'])
                source['originalLayout']=source['layout']
                source['originalUnits']=source['units']
                source.update({k:d[k] for k in ('layout','units','tipLines','summary','layoutVerified','adjustment')})
        if title in RULES:
            roster=set(d['units'])-set(d['summons'])
            d['exactSample']=sum(us==roster and len(a['units'])==len(us) and a['level']==len(us)
                                 and sorted(it for u in a['units'] for it in u['items'] if 'emblem' in it.lower())==([BEACH_ITEM] if title==BEACH else [])
                                 for _,a,us in rows)
    if not scores:raise ValueError('No supported compositions')
    selected.sort(key=lambda d:scores.get(d['title'],(-1,-9))[:2],reverse=True)
    for i,d in enumerate(selected,1):
        d['rank']=i
        d['targetCost']=target_cost(d,d['units'],cost)
        d['topTenMatched']=d['title'] in scores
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
    result.update(recommendations=selected,recommendationRanking={'version':1},tierRanking={'method':'eliteCore','since':start,'updatedAt':meta['updatedAt'],'url':'https://lolchess.gg/leaderboards?region=global&mode=ranked'})
    result['refreshReport']['recommendationCount']=len(selected)
    return {'patch':result['patch'],'decks':{},'source':TOP,'updatedAt':meta['updatedAt']}
