"""Publish season 19 boards and catalogs from the Korean live guide."""
import datetime as dt
import json
import re
import urllib.request
from pathlib import Path

from academy_tiers import URL as ACADEMY_URL, attach_academy
from extra_guides import attach_extra
from weighted_tiers import attach_weighted
from augment_ratings import attach_augment_ratings
from effect_text import effect_text, trait_effects
from artifact_guides import attach_artifacts
from deck_trends import attach_trends, rank_recommendations

ROOT = Path(__file__).resolve().parents[1]
NOW = dt.datetime.now(dt.timezone.utc).isoformat()


def fetch(url):
    request = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(request, timeout=45) as response:
        return response.read().decode()


def queries(url):
    page = fetch(url)
    match = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', page, re.S)
    rows = json.loads(match[1])['props']['pageProps']['dehydratedState']['queries']
    return {r['queryKey'][0]: r['state']['data'] for r in rows}


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def js(name, value):
    return f'window.{name}={compact(value)};\n'


def qiyana_placement(guide, slots):
    if guide['name']!='무법자 키아나 리롤':
        return slots
    positions={'Qiyana':0,'Gragas':1,'KSante':2,'Ekko':3,'Kennen':4,
               'Graves':7,'Evelynn':14,'Aurora':21}
    by_key={slot['champion']:slot for slot in slots}
    if len(slots)!=len(positions) or by_key.keys()!=positions.keys():
        return slots
    tank_items=by_key['Ekko'].get('items',[])
    return [dict(by_key[key],index=index,star=2 if key=='Ekko' else by_key[key]['star'],
                 items=tank_items if key=='Gragas' else [] if key=='Ekko' else by_key[key].get('items',[]))
            for key,index in positions.items()]


def build():
    data = queries('https://lolchess.gg/meta')
    aug = queries('https://lolchess.gg/augments/set19')['augmentRefs']
    live = data['getGuideDecks']
    label = next(g['name'] for g in live['guides'] if g['key'] == 'live')
    patch = re.search(r'v(19\.\d+[a-z]?)', label)[1]
    for group in [aug] + [data[k] for k in ('championRefs','itemRefs','traitsRefs')]:
        assert group['season'] == 'set19'
    for ref in data['traitsRefs']['traits'] + aug['augments']:
        ref['name']=ref['name'].replace('Ionic Spark', '아이오닉')
        if isinstance(ref.get('desc'), str):
            ref['desc']=ref['desc'].replace('Ionic Spark', '아이오닉')
    for item in data['itemRefs']['items']:
        if item['name']=='Ionic Spark 상징':
            item['name']='아이오닉 상징'
    board_keys = {slot['champion'] for g in live['guideDecks'] if g['season']=='set19' for slot in g['data']['slots']}
    champions = {c['key']:c for c in data['championRefs']['champions'] if not c.get('isHidden') or c['key'] in board_keys}
    for key, name in (('Akali', '아칼리 (True Damage)'), ('AkaliAP', '아칼리 (K/DA)')):
        if key in champions:
            champions[key]['name'] = name
    items = {i['key']:i for i in data['itemRefs']['items'] if not i.get('isHidden')}
    augments = {a['key']:a for a in aug['augments'] if a.get('tier') in (1,2,3) and not a.get('isHidden')}
    traits = data['traitsRefs']['traits']
    policy = []
    flags = [('isEmblem','emblem'),('isArtifact','artifact'),('isRadiant','radiant'),('isFromItem','component'),('isSupport','support')]
    for k,i in items.items():
        policy.append(dict(key=k,name=i['name'],ingameKey=i['ingameKey'],url=i['imageUrl'],category=next((v for flag,v in flags if i.get(flag)), 'normal')))
    catalogs = dict(champions=[dict(name=c['name'],url=c['imageUrl'],cost=c['cost'][0]) for c in champions.values()],items=policy,augments=[dict(name=a['name'],tier=a['tier']-1,url=a['imageUrl'],description=effect_text(a.get('desc'))) for a in augments.values()])
    requested_rerolls = {
        '룰루 애쉬 리롤': '애쉬',
        '잭스 세라핀 리롤': '잭스',
        '트루 데미지 세나': '세나',
    }
    decks = []
    seen = set()
    for g in live['guideDecks']:
        if g['season']!='set19' or g['data'].get('set')!='set19' or '요약' in g['name']:continue
        slots=qiyana_placement(g,g['data']['slots'])
        if any(s['champion'] not in champions or any(k not in items for k in s.get('items',[])) for s in slots):continue
        layout={str(s['index']):champions[s['champion']]['name'] for s in slots}
        units=list(layout.values())
        signature=tuple(sorted(units))
        if signature in seen or len(units)!=len(set(units)) or any(not 0<=int(k)<28 for k in layout):continue
        summons=[champions[s['champion']]['name'] for s in slots if champions[s['champion']]['cost'][0]==0]
        level=len(units)-len(summons)
        equipment={layout[str(s['index'])]:[items[k]['name'] for k in s['items']] for s in slots if s.get('items')}
        if level not in (6,7,8,9,10) or not equipment:continue
        rows=[[],[],[]]
        for k in g['data'].get('augments',[]):
            if k in augments:
                a=augments[k];rows[a['tier']-1].append(a['name'])
        carries=[[n,*v] for n,v in equipment.items()]
        title=g['name'].replace('Ionic Spark', '아이오닉').replace('True Damage', '트루 데미지').replace('Heartsteel', '하트스틸')
        carries.sort(key=lambda c:(c[0] not in title,-len(c)))
        summary=[f'{level}레벨 완성 배치 · '+', '.join(units),*[c[0]+' · '+' / '.join(c[1:]) for c in carries[:2]]][:3]
        if len(summary)<3:summary.append('앞줄 · '+', '.join(n for s,n in layout.items() if int(s)<14))
        reroll_units=[champions[s['champion']]['name'] for s in slots
                      if s.get('star')==3 and 0<champions[s['champion']]['cost'][0]<=3]
        seen.add(signature)
        decks.append(dict(source='lolchess',referenceSource='lolchess',sources=['lolchess'],sourceCount=1,patch=patch,sourceTitle=title,title=title,tier=g.get('tier') or '추천',url='https://lolchess.gg/builder/guide/'+g['teamBuilderKey']+'?type=guide',rank=len(decks)+1,layout=layout,units=units,stars={str(s['index']):s.get('star',1) for s in slots},equipment=equipment,carries=carries[:3],mainCarry=carries[0][0],summons=summons,level=level,capacity=level,augments=rows,conditions=[n+' · '+i for n,v in equipment.items() for i in v if '상징' in i],layoutVerified=True,strictSourceData=True,comparisons=[],summary='\n'.join(summary),tipLines=summary,sourceTips=compact(summary),sourceAugmentTip='',trend={},strategy='reroll' if reroll_units else 'leveling'))
    decks.sort(key=lambda d:({'S':0,'A':1,'B':2,'C':3}.get(d['tier'],4),d['rank']))
    assert len(decks)>=20
    result=dict(schema=4,patch=patch,publishedAt=NOW,checkedAt=NOW,catalogs=catalogs,decks=decks,recommendations=[dict(d) for d in decks],sources={'lolchess':dict(patch=patch)},refreshReport=dict(published=True,recommendationCount=20,sourceReports=[dict(id='lolchess',collected=len(decks),status='verified')]))
    if patch=='19.2':
        from world_release import apply
        tier_audit=apply(result,ROOT)
    else:
        attach_academy(result, json.loads(fetch(ACADEMY_URL))['guides'], champions.values())
        previous=json.loads((ROOT/'data/latest.json').read_text())
        meta=json.loads(fetch('https://api-hc.metatft.com/tft-comps-api/comps_data'))
        version=json.loads(fetch('https://api-hc.metatft.com/tft-stat-api/patch'))
        if (meta['tft_set']!='TFTSet19' or meta['queue_id']!=1100
                or version['patch']+(version.get('b_patch_version') or '')!=patch):
            raise ValueError('Missing matching subpatch')
        url=f"https://api-hc.metatft.com/tft-comps-api/comps_stats?patch={version['patch']}&queue=1100&cluster_id={meta['cluster_id']}&server=KR&b_patch={version.get('b_patch_version') or ''}&days=1"
        stats=json.loads(fetch(url))
        start=dt.datetime.fromisoformat(version['start'].replace('Z','+00:00'))
        end=dt.datetime.fromtimestamp(stats['updated']/1000,dt.timezone.utc)
        if end-start<dt.timedelta(hours=26) or abs(dt.datetime.now(dt.timezone.utc)-end)>dt.timedelta(hours=6):
            raise ValueError('Incomplete post-patch window or stale snapshot')
        result['sources']['metatft']=dict(patch=patch,statsEndpoint=url,patchStart=version['start'],region='KR',tier='ALL',days=1)
        attach_trends(result,meta,stats,{c['ingameKey']:c for c in champions.values()},previous)
        rank_recommendations(result)
        attach_extra(result,champions.values(),fetch,NOW)
        tier_audit=attach_weighted(result,champions.values(),fetch)
        # Publish each ranked cluster once. Never fill missing scores with editorial ranks.
        ranked={}
        for deck in result['recommendations']:
            t=deck['trend']
            if 'recommendationScore' in t:
                ranked.setdefault(t['sourceId'],deck)
        featured = {}
        for deck in result['recommendations']:
            carry = requested_rerolls.get(deck['title'])
            if carry and carry in deck['equipment'] and deck['strategy']=='reroll':
                featured[deck['title']] = deck
        if featured.keys()!=requested_rerolls.keys():
            raise ValueError('Missing featured reroll guide')
        featured_keys = [d['trend']['sourceId'] for d in featured.values() if 'recommendationScore' in d['trend']]
        if len(set(featured_keys))!=len(featured_keys):
            raise ValueError('Featured rerolls share a ranked cluster')
        senna = featured.pop('트루 데미지 세나')
        reserved = {d['trend']['sourceId'] for d in featured.values() if 'recommendationScore' in d['trend']}
        selected = {d['url'] for d in featured.values()}
        for key, deck in ranked.items():
            if len(selected)==20:
                break
            if key not in reserved:
                selected.add(deck['url'])
        if len(selected)!=20:
            raise ValueError('Fewer than 20 eligible recommendations')
        selected.add(senna['url'])
        result['recommendations']=[d for d in result['recommendations'] if d['url'] in selected]
        result['refreshReport']['recommendationCount']=len(selected)
        result['refreshReport']['sourceReports'].append(dict(id='metatft',collected=len(ranked),status='ranked'))
        for i,d in enumerate(result['recommendations'],1):d['rank']=i
    try:
        attach_augment_ratings(result,tier_audit,fetch)
    except (ValueError, OSError, KeyError, TypeError) as error:
        print(f'Augment ratings unavailable: {error}')
        if patch=='19.2':
            fallback=json.loads((ROOT/'data/augment-ratings-19.2.json').read_text())
            if fallback['patch']==patch:
                result['augmentRatings']=fallback
    attach_artifacts(result)
    review=json.loads((ROOT/'data/review-set19.json').read_text())
    if review['patch'].rstrip('abcdefghijklmnopqrstuvwxyz')==patch.rstrip('abcdefghijklmnopqrstuvwxyz'):
        for deck in result['recommendations']:
            entry=review['decks'].get(deck['url'])
            if entry and entry['units']==deck['units'] and entry['equipment']==deck['equipment']:
                deck['review']={k:v for k,v in entry.items() if k not in ('title','units','equipment','source','comparisonStats')}
                if review['patch']!=patch:
                    deck['review']={'levels':entry['levels']}
                deck['review']['rankSnapshot']=review['rankSnapshot']
                deck['review']['statsEndpoint']=review['statsEndpoint']
    board=dict(season=19,source='https://lolchess.gg/meta',snapshotDate=NOW[:10],traits=[dict(key=t['key'],name=t['name'],url=t['imageUrl'],thresholds=[s['min'] for s in t.get('styles',[])],**trait_effects(t)) for t in traits],champions=[dict(key=c['key'],name=c['name'],traits=c['traits']) for c in champions.values()],emblems={i['name']:t['key'] for i in items.values() for t in traits if i.get('isEmblem') and i['name']==t['name']+' 상징'},recipes=[dict(name=i['name'],parts=[items[k]['name'] for k in i['compositions']]) for i in items.values() if len(i.get('compositions',[]))==2 and all(k in items for k in i['compositions'])])
    planner=json.loads(fetch('https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/tftchampions-teamplanner.json'))
    codes=json.loads((ROOT/'data/team-planner-set19.json').read_text())['codes']
    codes.update({r['character_id'].lower():r['team_planner_code'] for r in planner.get('TFTSet19',[]) if r.get('team_planner_code')})
    playable=[c for c in champions.values() if c['cost'][0]>0]
    team_codes={c['name']:codes[c['ingameKey'].lower()] for c in playable}
    if len(set(team_codes.values()))!=len(playable) or any(type(i)!=int or not 0<i<4096 for i in team_codes.values()):
        raise ValueError('Invalid or duplicate Set 19 planner code')
    outputs={'data/tier-review-set19.json':compact(tier_audit),'data/item-catalog-set19.json':compact(dict(season=19,items=policy)),'data/catalog.json':compact([c['name'] for c in catalogs['champions']]),'data/item_catalog.json':compact([i['name'] for i in policy]),'data/augment_catalog.json':compact([a['name'] for a in catalogs['augments']]),'data/champion_ids.json':compact({k.lower():c['name'] for k,c in champions.items()}),'data/latest.json':compact(result),'web/data.js':js('TFT_SEED',result)+js('TFT_CATALOG',catalogs),'web/items.js':js('TFT_ITEM_POLICY',dict(season=19,items=policy)),'web/board-data.js':js('TFT_BOARD_DATA',board),'web/codes.js':js('TFT_CODES',team_codes)}
    for path,value in outputs.items():(ROOT/path).write_text(value.rstrip()+'\n')


if __name__=='__main__':
    build()
