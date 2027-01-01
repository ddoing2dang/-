"""Rank each seat once in complete ranked lobbies sampled via global leaders."""
import json
from collections import Counter, defaultdict
from itertools import count as page_numbers
from urllib.parse import quote
from final_boards import target_cost
from elite import match,metrics,display,optimize,HERO,RULES,EMBLEMS
from concurrent.futures import ThreadPoolExecutor

ROOT='https://tft.dakgg.io/api/v1/'
TOP=ROOT+'leaderboards/summoners/global?hl=ko&tier=ALL&queueId=1100&page=1'

def history(player):
    name=quote(player['gameName']+'-'+player['tagLine'],safe='')
    return ROOT+'summoners/'+player['shard']+'/'+name+'/matches?season=set19&page=1&queueId=1100&size=20'

MIN_ROWS=50
MIN_PLAYERS=10
BOARD_URL='https://lolchess.gg/leaderboards?region=global&mode=ranked'


def add_observed_board(result):
    """Keep this emblem-free 8-unit composition separate from the emblem guide."""
    from elite import APHEL, HEART
    guides=result['decks']
    template=next((g for g in guides if g['title']==HEART),None)
    if result['patch']!='19.2b' or not template:return
    layout={'1':'크산테','2':'세트','3':'레오나','21':'케인','24':'이즈리얼',
            '25':'알룬','26':'요네','27':'아펠리오스'}
    units=list(layout.values())
    if any(g['title']==APHEL or (set(g['units'])==set(units) and not g['conditions']) for g in guides):return
    gear={'아펠리오스':['구인수의 격노검','무한의 대검','최후의 속삭임'],
          '크산테':['가고일 돌갑옷','정령의 형상','저녁갑주'],
          '레오나':['정령의 형상','가고일 돌갑옷','태양불꽃 망토']}
    tips=['8레벨에 케인과 이즈리얼을 넣어 상징 없이 하트스틸 7을 맞추세요.',
          '알룬이나 요네를 2성으로 만들어 아펠리오스를 해금하세요.',
          '구인수는 아펠리오스, 방템은 크산테와 레오나 중 먼저 2성이 된 쪽부터 주세요.']
    deck=dict(template,title=APHEL,sourceTitle=APHEL,source='matto',referenceSource='matto',
              sources=['matto'],url=BOARD_URL+'#heartsteel-8',tier='추천',rank=len(guides)+1,
              layout=layout,units=units,stars={slot:2 for slot in layout},level=8,capacity=8,
              equipment=gear,carries=[[n,*v] for n,v in gear.items()],mainCarry='아펠리오스',
              conditions=[],summons=[],strategy='leveling',layoutVerified=False,
              unlocks={k:v for k,v in template['unlocks'].items() if k in units},
              augments=[[n for n in group if n!='HEARTSTEEL 머리띠'] for group in template['augments']],tipLines=tips,summary='\n'.join(tips),
              sourceTips=json.dumps(tips,ensure_ascii=False),derived=True)
    guides.append(deck)
    result['recommendations'].append(dict(deck))


def placements(rows):
    counts=Counter(a['placement'] for _,a,_ in rows)
    return [counts[i] for i in range(1,9)]


def summary(rows,minimum=10):
    value={'sample':len(rows)}
    if len(rows)>=minimum:
        metric=metrics([(i,a) for i,a,_ in rows])
        if metric:value.update(display(metric))
    return value


def held_results(decks):
    # Preserve observed finishes without assigning a ranking score to a small sample.
    held=[]
    for row in decks.values():
        sample=sum(row['placements'])
        if not row.get('holdReason') or not sample:
            continue
        held.append(dict(title=row['title'],sample=sample,players=row['players'],
                         placements=row['placements'] if row['title'] in RULES else []))
    return sorted(held,key=lambda row:-row['sample'])


def apply(result, champions, previous, fetch):
    page=json.loads(fetch(TOP))
    meta=page['meta']
    players=page['summonerRankings'][:10]
    if (meta['shard'],meta['season'],meta['queueId'],meta['page'])!=('global','set19',1100,1) or len({p['puuid'] for p in players})!=10:
        raise ValueError('Incomplete global leaderboard')
    if any(not p['puuid'] for p in players):raise ValueError('Invalid leaderboard')
    if any(not p['shard'] or 'pbe' in p['shard'].lower() for p in players):raise ValueError('Non-live shard')
    names={c['ingameKey']:c['name'] for c in champions if c['cost'][0]>0}
    known_names=set(names.values())
    add_observed_board(result)
    boards={d['title']:set(d['units'])-set(d['summons']) for d in result['recommendations']}
    old={d['title']:d for d in previous['recommendations']}
    by_title={d['title']:d for d in result['recommendations']}
    selected=list(by_title.values())
    mandatory={'트루 데미지 세나','룰루 애쉬 리롤','잭스 세라핀 리롤'}
    if len(selected)!=len(result['recommendations']) or not mandatory.issubset(by_title):raise ValueError('Review missing guides before refreshing')
    start=meta['updatedAt']-14*86400000
    def read(p):
        seen=set()
        oldest=None
        for page_no in page_numbers(1):
            url=history(p).replace('page=1&',f'page={page_no}&')
            games=json.loads(fetch(url))['matches']
            if page_no==1 and not games:raise ValueError('Missing history')
            for m in games:
                if not start<=m['gameCreatedAt']<=meta['updatedAt']:continue
                if (m['season'],m['queueId'],m['patchVersion'],m['shard'])!=('set19',1100,result['patch'],p['shard']):continue
                if not m['matchId']:raise ValueError('Missing match ID')
                if m['matchId'] in seen:continue
                seen.add(m['matchId'])
                if not any(u['puuid']==p['puuid'] for u in m['participants']):raise ValueError('Wrong match owner')
                yield m
            if len(games)<20 or games[-1]['gameCreatedAt']<start:break
            last=games[-1]['gameCreatedAt']
            if oldest is not None and last>=oldest:
                raise ValueError('Ranked history pagination stalled')
            oldest=last
    groups=defaultdict(list)
    leaders={p['puuid'] for p in players}
    matches=set()
    versions={result['patch'],result['patch'].rstrip('abcdefghijklmnopqrstuvwxyz')}
    identities=set()
    regions=Counter()
    unknown=Counter()
    unclassified_boards=Counter()
    game_versions=Counter()
    with ThreadPoolExecutor(5) as pool:
        for games in pool.map(lambda p:list(read(p)),players):
            for m in games:
                key=(m['shard'],m['matchId'])
                if key in matches:continue
                matches.add(key)
                lobby=m['participants']
                if m['gameVersion'] not in versions:
                    raise ValueError('Game version conflicts with patch')
                seats={a['puuid'] for a in lobby}
                if (not all(seats) or len(seats)!=8 or not seats&leaders
                    or sorted(a['placement'] for a in lobby)!=list(range(1,9))):
                    raise ValueError('Incomplete ranked lobby')
                regions[m['shard']]+=1
                game_versions[m['gameVersion']]+=1
                identities.update(seats)
                for a in lobby:
                    units={names.get(u['character_id'],u['character_id']) for u in a['units']}
                    title=match(boards,units,a)
                    groups[title].append((a['puuid'],a,units))
                    if not title:
                        if len(units)>=6 and units<=known_names:
                            unclassified_boards[tuple(sorted(units))]+=1
                        unknown.update({names[u['character_id']] for u in a['units']
                                        if len(u['items'])==3 and u['character_id'] in names})
    total=len(matches)*8
    leader_total=sum(i in leaders for rows in groups.values() for i,_,_ in rows)
    unassigned=groups[None]
    if not leaders<=identities or len(unassigned)>total/2:
        raise ValueError('Incomplete leaderboard or low family coverage')
    report=dict(method='rankedLobbies',topCutoff=3,since=start,updatedAt=meta['updatedAt'],url=BOARD_URL,
                games=len(matches),participants=total,players=len(identities),regions=len(regions),
                assigned=total-len(unassigned),leaders=leader_total,
                leaderAssigned=leader_total-sum(i in leaders for i,_,_ in unassigned),
                minSample=MIN_ROWS,minPlayers=MIN_PLAYERS)
    audit=dict(patch=result['patch'],source=TOP,**report,shards=dict(regions),gameVersions=dict(game_versions),
               unassigned=placements(unassigned),unassignedItems=dict(sorted(unknown.items(),key=lambda x:(-x[1],x[0]))[:20]),decks={})
    # Recurring unseen rosters are review leads only. Never assign them a guide's score.
    audit['unclassifiedBoards']=[dict(units=units,sample=n) for units,n in
        sorted(unclassified_boards.items(),key=lambda item:(-item[1],item[0]))[:20] if n>=3]
    cost={c['name']:c['cost'][0] for c in champions if c['cost'][0]>0}
    slots=defaultdict(set)
    for guide in result['decks']:
        for slot,n in guide['layout'].items():slots[n].add(int(slot)//7)
    normal={item['ingameKey']:item['name'] for item in result['catalogs']['items'] if item['category']=='normal'}
    scores={}
    for d in selected:
        title=d['title']
        rows=groups[title]
        ranked=[row for row in rows if row[0] in leaders]
        count=len({i for i,_,_ in rows})
        below=[row for row in rows if row[1]['level']<d['level']]
        roster=boards[title]
        audit['decks'][d['url']]=record=dict(title=title,placements=placements(rows),players=count,
                                             leaders=placements(ranked),belowTarget=placements(below))
        d['familySample']=len(rows)
        d['fieldStats']=dict(players=count,share=round(100*len(rows)/total,2),
                             leaders=summary(ranked),belowTarget=summary(below))
        if '스미치' in roster:
            without=[row for row in rows if '스미치' not in row[2]]
            record['withoutSmeech']=placements(without)
            d['fieldStats']['withoutSmeech']=summary(without)
            d['fieldStats']['withSmeech']=summary([row for row in rows if '스미치' in row[2]])
        if title not in RULES:
            d['holdReason']='전용 증강 선택 기록 확인 불가' if title in HERO or title.startswith('[') else '분류 기준 미확정'
        elif len(rows)<MIN_ROWS or count<MIN_PLAYERS:
            d['holdReason']=f'계열 {len(rows)}건 · 최소 {MIN_ROWS}건 / {MIN_PLAYERS}명 필요'
        if title in RULES:
            gear=Counter(item for _,a,_ in rows for u in a['units']
                         if names.get(u['character_id'])==d['mainCarry']
                         for item in set(u['items']) if item in normal)
            d['observedGear']=[dict(name=normal[item],sample=n)
                               for item,n in sorted(gear.items(),key=lambda pair:(-pair[1],pair[0]))[:3] if n>=2]
            expected=[EMBLEMS[title][3]] if title in EMBLEMS else []
            def exact(units):
                return sum(us==units and len(a['units'])==len(us) and a['level']==len(us)
                           and sorted(it for u in a['units'] for it in u['items'] if 'emblem' in it.lower())==expected
                           for _,a,us in rows)
            d['exactSample']=exact(roster)
            if d.get('derived') and d['exactSample']<10:
                d['holdReason']='동일 기물·레벨·상징 기록 10건 미만'
        if 'holdReason' in d:
            record['holdReason']=d['holdReason']
            continue
        metric=metrics([(i,a) for i,a,_ in rows])
        scores[title]=metric
        record['stats']=d['eliteStats']=dict(display(metric),sample=len(rows))
        if not d['conditions']:optimize(d,rows,cost,slots)
        if d.get('adjustment'):
            source=next(g for g in result['decks'] if g['url']==d['url'])
            source['originalLayout']=source['layout']
            source['originalUnits']=source['units']
            source.update({k:d[k] for k in ('layout','units','tipLines','summary','layoutVerified','adjustment')})
            d['exactSample']=exact(set(d['units'])-set(d['summons']))
    # Do not let a refresh silently publish when any seat is dropped or counted twice.
    distributions=[audit['unassigned']]+[v['placements'] for v in audit['decks'].values()]
    if any(sum(column)!=len(matches) for column in zip(*distributions)):
        raise ValueError('Placement totals disagree with lobby count')
    if len(scores)<15:raise ValueError('Too few supported families to replace current rankings')
    def order(d):
        if d['title'] in scores:return scores[d['title']][:2]
        return (-1,not d['conditions'],d['familySample'],d['title'])
    selected.sort(key=order,reverse=True)
    # The three requested rerolls are membership constraints only. Never boost scores.
    chosen={d['title'] for d in selected[:25]}|mandatory
    for d in reversed(selected):
        if len(chosen)<=25:break
        if d['title'] not in mandatory:chosen.discard(d['title'])
    selected=[d for d in selected if d['title'] in chosen]
    if len(selected)!=25:raise ValueError('Missing recommendations')
    report['listed']=sum(d['familySample'] for d in selected)
    report['held']=held_results(audit['decks'])
    for entry in audit['decks'].values():
        entry['listed']=entry['title'] in chosen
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
    result.update(recommendations=selected,recommendationRanking={'version':1},tierRanking=report)
    result['refreshReport']['recommendationCount']=len(selected)
    audit['listed']=report['listed']
    if len({tuple(sorted(d['units'])) for d in selected})!=25:
        raise ValueError('Duplicate recommended board')
    return audit
