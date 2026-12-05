"""Season 19 editorial comparisons, independent of ranked match statistics."""
import json
import re
from urllib.parse import urlencode

OP = 'https://op.gg/ko/tft/meta-trends/comps'
QQ = 'https://game.gtimg.cn/images/lol/act/tftzlkauto/json/lineupJson/s19/6/lineup_detail_total.json'


def index_in(node):
    if isinstance(node, dict):
        if 'tables' in node and isinstance(node['tables'],dict):
            yield node
        node = list(node.values())
    if isinstance(node, list):
        for value in node:
            yield from index_in(value)


def op_index(html):
    chunks = []
    for text in re.findall(r'self\.__next_f\.push\((.*?)\)</script>', html):
        frame = json.loads(text)
        if frame[0] == 1:
            chunks.append(frame[1])
    for line in ''.join(chunks).splitlines():
        try:
            value = json.loads(line.partition(':')[2])
        except ValueError:
            continue
        for root in index_in(value):
            for page in root.values():
                if isinstance(page,dict) and page.get('generation',{}).get('set')==19 and page.get('status')=='ready':
                    return root['tables']['champions'], page
    raise ValueError('Missing season 19 OP.GG index')


def op_boards(fetch):
    champions,page=op_index(fetch(OP+'?region=kr&tier=ALL&window=24'))
    generation=page['generation']
    entries=[]
    for g in page['comps']:
        slots=[s['champion'] for s in g['units']]
        if any(type(i)!=int or not 0<=i<len(champions) for i in slots):
            continue
        ids=[champions[i]['key'] for i in slots]
        params=dict(page['filters'],deckId=g['id'],runId=generation['runId'],version=generation['artifactVersion'])
        entries.append((ids,dict(source='opgg',title=g['name'].replace('Ionic Spark','아이오닉'),tier=g['stats']['tier'],patch=generation['patch'],url=OP+'?'+urlencode(params),sourceId=g['id'])))
    return entries


def qq_boards(fetch):
    result = []
    for g in json.loads(fetch(QQ))['lineup_list']:
        if g.get('simulator_season') != '2026.S19' or str(g.get('modeId')) != '1':
            continue
        detail = json.loads(g['detail'], strict=False)
        ids = [slot['hero_id'] for slot in detail.get('hero_location_l9', []) if slot.get('chess_type') == 'hero']
        result.append((ids, dict(source='qq', title=detail['line_name'], tier=g['quality'], patch='세트 19', simulatorEdition=g['simulator_edition'], url=QQ, sourceId=g['id'])))
    return result


def attach_extra(result, champions, fetch, checked):
    refs = {c['ingameKey']:c for c in champions if c['ingameKey']}
    for source,url,get in [('opgg',OP,op_boards),('qq',QQ,qq_boards)]:
        boards=[]
        try:
            entries=get(fetch)
        except (ValueError, OSError, KeyError, TypeError) as error:
            print(f'{source}: {error}')
            entries=[]
        for entry in entries:
            if not entry:
                continue
            ids,row=entry
            if not ids or any(key not in refs for key in ids):
                continue
            board={refs[k]['name'] for k in ids if refs[k]['cost'][0]>0}
            if 6<=len(board)<=10:
                boards.append((board,row))
        for deck in result['decks']+result['recommendations']:
            units=set(deck['units'])-set(deck['summons'])
            candidates=[]
            for board,row in boards:
                overlap=len(units & board)/max(len(units),len(board))
                if overlap>=0.8 and deck['mainCarry'] in board:
                    candidates.append((overlap,board,row))
            candidates.sort(key=lambda c:-c[0])
            if not candidates or len(candidates)>1 and candidates[0][0]==candidates[1][0]:
                continue
            score,board,row=candidates[0]
            match=dict(row,units=sorted(board),match='동일 구성' if score==1 else '유사 구성',freshness='공략 비교 · 실측 순위 제외')
            deck['comparisons']=[*deck['comparisons'],match]
            deck['sources']=[*deck['sources'],source]
            deck['sourceCount']=len(deck['sources'])
        matched=sum(source in d['sources'] for d in result['recommendations'])
        result['sources'][source]=dict(url=url,set=19,checkedAt=checked)
        result['refreshReport']['sourceReports'].append(dict(id=source,listed=len(entries),collected=len(boards),matched=matched,status='comparison' if boards else 'unavailable'))
