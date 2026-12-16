"""Match public editorial tier ratings to independently sourced playable boards."""
import json
import re
from fractions import Fraction

URL = 'https://www.tftlabs.cc/ko'
from world_wins import WEIGHTS, collect, score as combined_score
POINTS = {'SS': 4, 'S': 4, 'A': 3, 'B': 2, 'C': 1, 'D': 0}


def find_feed(node):
    if isinstance(node, dict):
        if node.get('comps') and isinstance(node['comps'], list) and 'board_json' in node['comps'][0]:
            return node
        node = list(node.values())
    if isinstance(node, list):
        for child in node:
            result = find_feed(child)
            if result:
                return result
    return None


def read_lab(html, patch):
    for raw in re.findall(r'self\.__next_f\.push\((.*?)\)</script>', html):
        frame = json.loads(raw)
        if frame[0] != 1 or '"comps":[' not in frame[1]:
            continue
        for line in frame[1].splitlines():
            try:
                root = json.loads(line.partition(':')[2])
            except ValueError:
                continue
            feed = find_feed(root)
            if feed:
                if not re.search(r'19시즌',feed['heading']) or patch.lower() not in feed['subText'].lower():
                    raise ValueError('Editorial feed patch mismatch')
                return feed
    raise ValueError('Missing editorial tier list')


def attach_weighted(result, champions, fetch):
    feed=read_lab(fetch(URL),result['patch'])
    by_key={c['key']:c['name'] for c in champions if c['cost'][0]>0}
    keys={c['name']:c['ingameKey'] for c in champions if c['cost'][0]>0}
    lineups={d['title']:{keys[n] for n in d['units'] if n in keys} for d in result['recommendations']}
    world=collect(fetch,result['patch'],lineups)
    maximum=max(world['counts'].values(),default=0)
    boards=[]
    for row in feed['comps']:
        if not row.get('published') or row['tier'] not in POINTS or not row.get('board'):
            continue
        # A few entries use explicit form aliases. Unknown units are excluded from matching.
        keys=[u['championKey'] for u in row['board']]
        if any(k not in by_key for k in keys if k not in ('InfernalIdol','Tibbers','SeraphineSuperstar')):
            continue
        names={by_key[k] for k in keys if k in by_key}
        carries={by_key[u['championKey']] for u in row['board'] if u['championKey'] in by_key and u.get('carry')}
        boards.append((row,names,carries))
    if len(boards)<15:
        raise ValueError('Incomplete tier list')
    aliases={
        '알리스타 오로라':'로크 오로라',
        '학살자 비에고':'학살자 비에고',
        '룰루 애쉬 리롤':'애쉬 룰루 리롤',
        '재즈 케일 스미치':'재즈 케일',
        '무법자 키아나 리롤':'키아나 리롤',
        '잭스 세라핀 리롤':'잭스 리롤',
        '클래식 재즈 진':'재즈 진',
        '하이퍼팝 직스 세라핀':'하이퍼팝 세라핀',
        '고밸류 제리':'EDM 제리 벨류',
        '전쟁기계 베인 그브':'베인 그브',
        '재주꾼 베인 트페':'재주꾼 베인',
        '[상징] 비치 팝 유미':'비치팝 유미',
        '재즈 징크스미치':'재즈 징크스',
        '비에고 드레이븐':'드븐 비에고',
        'K/DA 니코 리롤':'K/DA 리롤',
        '아무무 바드 리롤':'바드 리롤',
        '[상징] Heart 아펠리오스':'하트스틸',
    }
    audit={}
    for deck in result['recommendations']:
        units=set(deck['units'])-set(deck['summons'])
        candidates=[]
        for row,names,carries in boards:
            overlap=Fraction(len(units & names),max(len(units),len(names)))
            explicit=aliases.get(deck['title'])==row['title']
            if overlap<Fraction(3,5) or (not explicit and overlap<Fraction(4,5)) or (not explicit and bool(row['is_reroll'])!=(deck['strategy']=='reroll')):
                continue
            if not explicit and (deck['mainCarry'] not in names or (carries and not any(n in deck['title'] and n in deck['equipment'] for n in carries) and deck['mainCarry'] not in carries)):
                continue
            candidates.append((overlap+int(explicit),row))
        candidates.sort(key=lambda c:-c[0])
        votes={'lolchess':deck['tier']}
        votes.update({x['source']:x['tier'] for x in deck['comparisons']
                      if x['source'] in ('academy','opgg','qq') and x.get('patch')==result['patch']})
        match=None
        if candidates and (len(candidates)==1 or candidates[0][0]>candidates[1][0]):
            overlap,row=candidates[0]
            votes['lab']=row['tier']
            match={'title':row['title'],'slug':row['slug'],'overlap':float(overlap-1 if overlap>1 else overlap)}
        available={k:v for k,v in votes.items() if v in POINTS}
        wins=world['counts'].get(deck['title'],0)
        score=combined_score({k:POINTS[v] for k,v in available.items()},wins,maximum)
        coverage=sum(WEIGHTS[k] for k in available)+(30 if wins>=3 else 0)
        lower=sum(WEIGHTS[k]*POINTS[v]/4 for k,v in available.items())+(30*wins/maximum if wins>=3 else 0)
        bounds=[round(lower,2),round(lower+100-coverage,2)]
        deck.pop('consensus',None)
        if score is not None:
            deck['consensus']={'tier':'DCBAS'[int(score+Fraction(1,2))],'score':float(score),'coverage':coverage}
        audit[deck['url']]={'title':deck['title'],'votes':available,'match':match,'wins':wins,'bounds100':bounds,'coverage':coverage,'score':float(score) if score is not None else None}
    result['tierRanking']={'version':2,'method':'worldWinsAndGuides','updatedAt':result['checkedAt']}
    result['recommendations'].sort(key=lambda d:(
        -d.get('consensus',{}).get('score',-1),
        -d['trend'].get('recommendationScore',-1),
        d['trend'].get('averagePlacement',8),
    ))
    return {'world':world,'source':URL,'patch':result['patch'],'weights':WEIGHTS,
            'updatedAt':feed.get('metaNote',{}).get('updatedAtText'),
            'matched':sum('lab' in x['votes'] for x in audit.values()),'decks':audit}
