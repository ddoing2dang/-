"""Publish season 19 boards and catalogs from the Korean live guide."""
import datetime as dt
import gzip
import http.client
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
import zlib
from email.utils import parsedate_to_datetime
from pathlib import Path

from artifact_guides import attach_artifacts
from augment_ratings import attach_augment_ratings
from effect_text import effect_text, trait_effects

ROOT = Path(__file__).resolve().parents[1]
NOW = dt.datetime.now(dt.timezone.utc).isoformat()
FETCH_TIMEOUT = 45
FETCH_RETRIES = 4
FETCH_BASE_DELAY = 1.0
DEFAULT_USER_AGENT = (
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 '
    '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
)
_LOG_LOCK = threading.Lock()
_STREAM_ERRORS = (http.client.IncompleteRead, EOFError, zlib.error, gzip.BadGzipFile)


def _format_error(err):
    if isinstance(err, urllib.error.HTTPError):
        server = (err.headers or {}).get('Server')
        suffix = f' (Server: {server})' if server else ''
        return f'HTTPError: HTTP {err.code} {err.reason}{suffix}'
    return f'{type(err).__name__}: {err}'


def _log_failure(err, url=None, attempts=None):
    detail = _format_error(err)
    if url:
        detail = f'url={url} | {detail}'
    if attempts:
        detail = f'(attempt {attempts}) {detail}'
    detail = ' '.join(detail.splitlines()).replace(chr(96), "'")
    with _LOG_LOCK:
        print(f'[refresh_set19] {detail}', file=sys.stderr, flush=True)
        err._refresh_logged = True
        summary = os.environ.get('GITHUB_STEP_SUMMARY')
        if summary:
            try:
                with open(summary, 'a', encoding='utf-8') as out:
                    out.write(f'### TFT refresh failure\n- `{detail}`\n\n')
            except OSError as exc:
                print(f'Cannot write GITHUB_STEP_SUMMARY: {exc}', file=sys.stderr)


def _retry_after(value):
    value = value.strip()
    if value.isdigit():
        return float(value)
    try:
        return max(0, parsedate_to_datetime(value).timestamp() - time.time())
    except (ValueError, TypeError, OverflowError, OSError):
        return 0


def fetch(url, timeout=FETCH_TIMEOUT, retries=FETCH_RETRIES, base_delay=FETCH_BASE_DELAY):
    headers = {
        'User-Agent': os.environ.get('TFT_USER_AGENT') or DEFAULT_USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
        'Accept-Encoding': 'gzip',
    }
    for attempt in range(retries + 1):
        try:
            request = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(request, timeout=timeout) as response:
                raw = response.read()
                encoding = response.headers.get('Content-Encoding', '').lower()
                charset = response.headers.get_content_charset() or 'utf-8'
            if 'gzip' in encoding:
                if not raw:
                    raise EOFError('Empty gzip stream')
                raw = gzip.decompress(raw)
            return raw.decode(charset)
        except Exception as err:
            delay = base_delay * (2 ** attempt)
            if isinstance(err, urllib.error.HTTPError):
                err.close()
                retry = err.code == 429 or 500 <= err.code < 600
                if retry:
                    delay = max(delay, _retry_after((err.headers or {}).get('Retry-After', '')))
                    # Respect longer server cooldowns without blocking the entire job.
                    retry = delay <= 30
            else:
                retry = isinstance(err, (urllib.error.URLError, TimeoutError, ConnectionError) + _STREAM_ERRORS)
            if not retry or attempt == retries:
                _log_failure(err, url, f'{attempt + 1}/{retries + 1}')
                if isinstance(err, _STREAM_ERRORS):
                    # Optional sources already handle OSError and retain their fallback.
                    failure = OSError(f'{url}: {_format_error(err)}')
                    failure._refresh_logged = True
                    raise failure from err
                raise
            with _LOG_LOCK:
                print(f'[fetch] Retry {attempt + 1}/{retries} in {delay:.1f}s: url={url} | {_format_error(err)}',
                      file=sys.stderr, flush=True)
            time.sleep(delay)


def queries(url):
    page = fetch(url)
    match = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', page, re.S)
    if not match:
        raise ValueError(f'Missing __NEXT_DATA__ in {url}')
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
    from elite import HERO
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
        primary={'재즈 징크스미치':'징크스','알리스타 오로라':'오로라','[상징] 비치 팝 유미':'탈리야','매니저 아리 알룬':'아리','락 베인 파이크':'베인'}.get(title)
        if primary in equipment:
            carries.sort(key=lambda c:c[0]!=primary)
        summary=[f'{level}레벨 완성 배치 · '+', '.join(n for n in units if n not in summons),*[c[0]+' · '+' / '.join(c[1:]) for c in carries[:2]]][:3]
        if len(summary)<3:summary.append('앞줄 · '+', '.join(n for s,n in layout.items() if int(s)<14))
        reroll_units=[champions[s['champion']]['name'] for s in slots
                      if s.get('star')==3 and 0<champions[s['champion']]['cost'][0]<=3]
        seen.add(signature)
        decks.append(dict(source='lolchess',referenceSource='lolchess',sources=['lolchess'],sourceCount=1,patch=patch,sourceTitle=title,title=title,tier=g.get('tier') or '추천',url='https://lolchess.gg/builder/guide/'+g['teamBuilderKey']+'?type=guide',rank=len(decks)+1,layout=layout,units=units,stars={str(s['index']):s.get('star',1) for s in slots},equipment=equipment,carries=carries[:3],mainCarry=carries[0][0],summons=summons,level=level,capacity=level,augments=rows,conditions=[n+' · '+i for n,v in equipment.items() for i in v if '상징' in i],layoutVerified=True,strictSourceData=True,comparisons=[],summary='\n'.join(summary),tipLines=summary,sourceTips=compact(summary),sourceAugmentTip='',trend={},strategy='reroll' if reroll_units else 'leveling'))
        deck=decks[-1]
        if title in HERO:
            deck['conditions'].append('필수 증강 · '+HERO[title])
        unlocks={}
        for slot in slots:
            c=champions[slot['champion']]
            if c.get('unlock') and c['name']!='스미치':
                text=re.sub(r'%i:[^%]+%', '', c['unlock']['desc'])
                unlocks[c['name']]=text.replace('Ionic Spark','아이오닉').replace('True Damage','트루 데미지').replace(' + 요구 사항: ',' · ')
        deck['unlocks']=unlocks
    decks.sort(key=lambda d:({'S':0,'A':1,'B':2,'C':3}.get(d['tier'],4),d['rank']))
    assert len(decks)>=25
    result=dict(schema=4,patch=patch,publishedAt=NOW,checkedAt=NOW,catalogs=catalogs,decks=decks,recommendations=[dict(d) for d in decks],sources={'lolchess':dict(patch=patch)},refreshReport=dict(published=True,recommendationCount=25,sourceReports=[dict(id='lolchess',collected=len(decks),status='verified')]))
    from lolchess_top import apply
    previous=json.loads((ROOT/'data/latest.json').read_text())
    tier_audit=apply(result,champions.values(),previous,fetch)
    try:
        attach_augment_ratings(result,tier_audit,fetch)
    except (ValueError, OSError, KeyError, TypeError) as error:
        print(f'Augment ratings unavailable: {error}')
        if patch in ('19.2','19.2b'):
            fallback=json.loads((ROOT/'data/augment-ratings-19.2.json').read_text())
            if fallback['patch']==patch:
                result['augmentRatings']=fallback
            elif fallback['patch']=='19.2':
                result['referenceAugmentRatings']=fallback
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
    from server_coach import attach
    attach(result,{c['ingameKey']:c['name'] for c in champions.values()},fetch)
    if sum(d['hot'] for d in result['recommendations'])!=5:
        raise ValueError('Missing hot decks')
    item_names={x['name'] for x in policy}
    for deck in result['recommendations']:
        real=[name for name in deck['units'] if name not in deck['summons']]
        if (len(real)!=deck['level'] or len({team_codes[name] for name in real})!=len(real)
            or len(deck['tipLines'])!=3 or deck['mainCarry'] not in deck['equipment']
            or any(deck['stars'][slot] not in (2,3) for slot,n in deck['layout'].items() if n in real)
            or not set(deck['equipment'])<=set(deck['units'])
            or any(it not in item_names for gear in deck['equipment'].values() for it in gear)):
            raise ValueError('Incomplete deck data: '+deck['title'])
    outputs={'data/tier-review-set19.json':compact(tier_audit),'data/item-catalog-set19.json':compact(dict(season=19,items=policy)),'data/catalog.json':compact([c['name'] for c in catalogs['champions']]),'data/item_catalog.json':compact([i['name'] for i in policy]),'data/augment_catalog.json':compact([a['name'] for a in catalogs['augments']]),'data/champion_ids.json':compact({k.lower():c['name'] for k,c in champions.items()}),'data/latest.json':compact(result),'web/data.js':js('TFT_SEED',result)+js('TFT_CATALOG',catalogs),'web/items.js':js('TFT_ITEM_POLICY',dict(season=19,items=policy)),'web/board-data.js':js('TFT_BOARD_DATA',board),'web/codes.js':js('TFT_CODES',team_codes)}
    for path,value in outputs.items():(ROOT/path).write_text(value.rstrip()+'\n')


if __name__=='__main__':
    try:
        build()
    except Exception as err:
        if not getattr(err, '_refresh_logged', False):
            _log_failure(err)
        raise
