"""Public regional top-five snapshots, restricted to the requested live ranked patch."""
import html
import json
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from fractions import Fraction

REGIONS = 'kr na euw eune jp br lan las tr oce vn tw ru sea me'.split()
ROOT = 'https://op.gg/ko/tft/'
WEIGHTS = dict(world=30, lab=30, lolchess=10, academy=10, opgg=10, qq=10)


def collect(fetch, patch, boards):
    def read(url):
        try:
            return fetch(url)
        except (OSError, ValueError):
            return ''
    profiles = {}
    with ThreadPoolExecutor(5) as pool:
        for region, page in zip(REGIONS, pool.map(read, [ROOT+'leaderboards/ranked?region='+r for r in REGIONS])):
            paths = re.findall('href="(/ko/tft/summoners/'+region+'/[^"]+)"', page)
            for rank, path in enumerate(dict.fromkeys(paths),1):
                if rank>5:break
                profiles[region,rank] = 'https://op.gg'+html.unescape(path)
        pages = pool.map(read, profiles.values())
        players, games, wins = Counter(), set(), {}
        for (region,rank), page in zip(profiles,pages):
            raw = page.replace('\\"','"')
            try:
                rows = json.JSONDecoder().raw_decode(raw,raw.index('"matches":[{"id":')+10)[0]
            except ValueError:
                continue
            players[region]+=1
            for m in rows:
                if (m.get('version'),m.get('set'),m.get('queueId'),m.get('region'),m.get('gameType')) != (patch,19,1100,region,'standard'):
                    continue
                if not m.get('id') or not m.get('startedAt'):continue
                games.add((m['id'],region,rank))
                if m.get('placement')!=1 or m['id'] in wins:continue
                units={u['key'] for u in m['units'] if u['cost']>0}
                scores=sorted([(Fraction(len(units & b),max(len(units),len(b))),title) for title,b in boards.items() if b],reverse=True)
                title=None
                if scores and scores[0][0]>=Fraction(3,4) and (len(scores)==1 or scores[0][0]>scores[1][0]):
                    title=scores[0][1]
                wins[m['id']]=dict(region=region,rank=rank,profile=profiles[region,rank],start=m['startedAt'],patch=patch,queue=1100,placement=1,units=sorted(units),title=title)
    counts=Counter(m['title'] for m in wins.values() if m['title'])
    return dict(patch=patch,players=dict(players),playerGames=len(games),wins=wins,counts=dict(counts),weights=WEIGHTS)


def score(votes, wins, maximum):
    # Keep missing shares unassigned. Three wins is a provisional publication floor.
    if wins<3 or not maximum or any(k not in votes for k in WEIGHTS if k!='world'):
        return None
    total=sum(weight*votes[k] for k,weight in WEIGHTS.items() if k!='world')
    return (total+120*Fraction(wins,maximum))/100
