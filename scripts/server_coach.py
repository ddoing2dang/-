"""Match final ranked boards only. Never infer shopping turns from end states."""
import json
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from statistics import median
from lolchess_top import TOP, history

REGIONS=dict(kr='한국',jp1='일본',na1='북미',euw1='서유럽',eun1='북동유럽',tr1='튀르키예',ru='러시아',br1='브라질',la1='중남미 북부',la2='중남미 남부',oc1='오세아니아',vn2='베트남',tw2='대만',sg2='동남아',me1='중동')

def collect(region,fetch):
    try:
        page=json.loads(fetch(TOP.replace('/global?', '/'+region+'?')))
        p=page['summonerRankings'][0]
        meta=page['meta']
        if (meta['shard'],p['shard'],meta['season'],meta['queueId'],meta['page'])!=(region,region,'set19',1100,1):
            raise ValueError('leaderboard mismatch')
        return meta,p,json.loads(fetch(history(p)))['matches'][:20]
    except (ValueError,KeyError,IndexError,OSError,TypeError) as err:
        print(region,err)
        return None

def attach(data,names,fetch):
    with ThreadPoolExecutor(5) as pool:
        samples=list(pool.map(lambda s:collect(s,fetch),REGIONS))
    summarize(data,names,samples)

def summarize(data,names,samples):
    items={i['ingameKey']:i['name'] for i in data['catalogs']['items'] if i.get('ingameKey')}
    boards={d['title']:set(d['units'])-set(d['summons']) for d in data['decks']}
    servers=[]
    groups=defaultdict(list)
    exposures=Counter()
    for (region,label),sample in zip(REGIONS.items(),samples):
        row=dict(label=label,n=0)
        servers.append(row)
        if not sample:
            row['error']=True
            continue
        meta,p,games=sample
        row.update(player=p['gameName']+'#'+p['tagLine'],at=meta['updatedAt'])
        levels=[]
        stars=[]
        seen=set()
        picks=Counter()
        for g in games:
            if (g['season'],g['queueId'],g['patchVersion'],g['shard'])!=('set19',1100,data['patch'],region) or g['matchId'] in seen or g['gameCreatedAt']>row['at']:continue
            a=next((v for v in g['participants'] if v['puuid']==p['puuid']),None)
            if not a or not a['units']:continue
            seen.add(g['matchId'])
            units={names.get(u['character_id'],u['character_id']):u for u in a['units']}
            levels.append(a['level'])
            stars.append(any(u['tier']>=3 for u in units.values()))
            scores=sorted(((len(b & units.keys())/max(len(b),len(units)),t) for t,b in boards.items()),reverse=True)
            v,t=scores[0]
            if v<.75 or v==scores[1][0]:continue
            picks[t]+=1
            groups[t].append((label,a,units))
        n=len(levels)
        if n:
            row.update(n=n,level=median(levels),high=round(100*sum(l>=9 for l in levels)/n),star=round(100*sum(stars)/n),picks=picks.most_common())
            for title,count in picks.items():exposures[title]+=count/n
    for d in data['recommendations']:
        rows=groups[d['title']]
        carry=d['mainCarry']
        gear=Counter(i for _,_,u in rows for i in set(u.get(carry,{}).get('items',[])) if i in items)
        if rows:
            d['scout']=dict(carryStar=sum(u.get(carry,{}).get('tier',0)>=3 for _,_,u in rows),n=len(rows),regions=list(dict.fromkeys(s for s,_,_ in rows)),level=median(a['level'] for _,a,_ in rows),top=sum(a['placement']<=4 for _,a,_ in rows),gear=[items[i] for i,k in sorted(gear.items(),key=lambda x:(-x[1],x[0])) if k>=2][:3])
    data['coach']=dict(servers=servers,order=[t for t,_ in exposures.most_common() if len(groups[t])>=3],matched=sum(map(len,groups.values())))
