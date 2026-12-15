"""Attach current-patch augment grades and roster-matched recommendations."""
import json
import re
import unicodedata
from urllib.parse import urljoin
from weighted_tiers import read_lab, URL as GUIDE_URL

OP_URL = 'https://op.gg/ko/tft/meta-trends/augments?region=global&tier=ALL&version='
GUIDE_AUGMENTS = 'https://www.tftlabs.cc/ko/augments'
GRADE_ORDER = ('OP', 'S', 'A', 'B', 'C', 'D')
RARITY = {'silver': 0, 'gold': 1, 'prismatic': 2}


def canonical(name):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', name)).casefold().replace('ionic spark', '아이오닉').replace('ionicspark', '아이오닉')


def find_page(html, predicate):
    def walk(value):
        if isinstance(value, dict):
            if predicate(value):
                return value
            value = list(value.values())
        if isinstance(value, list):
            for child in value:
                found = walk(child)
                if found is not None:
                    return found
    chunks=[]
    for raw in re.findall(r'self\.__next_f\.push\((.*?)\)</script>', html):
        frame=json.loads(raw)
        if frame[0]==1:
            chunks.append(frame[1])
    for line in [line for chunk in chunks for line in chunk.splitlines()]+''.join(chunks).splitlines():
        try:
            value=json.loads(line.partition(':')[2])
        except ValueError:
            continue
        found=walk(value)
        if found is not None:
            return found
    raise ValueError('Missing augment source data')


def attach_augment_ratings(result, audit, fetch):
    patch=result['patch']
    page=find_page(fetch(OP_URL+patch),lambda d:d.get('tab')=='augments' and 'context' in d and 'metadata' in d)
    context=page['context']
    if context['version']!=patch or context['season']!=19:
        raise ValueError('Augment rating patch mismatch')
    grades={x['key']:x['opTier'] for x in page['augments'] if x.get('sourceVersion')==patch and x.get('opTier') in GRADE_ORDER}
    op={(canonical(a['name']), RARITY[a['tier']]):a for a in page['metadata']['augments'] if a['tier'] in RARITY}
    lab=find_page(fetch(GUIDE_AUGMENTS),lambda d:isinstance(d.get('augments'),list) and bool(d['augments']) and 'rarity' in d['augments'][0] and 'comps' in d)
    keys={x['key']:x for x in lab['augments']}
    lab_icons={(canonical(a['name_ko']),a['rarity']-1):urljoin(GUIDE_URL,a['icon']) for a in keys.values() if a.get('icon')}
    catalog={(canonical(a['name']),a['tier']):a for a in result['catalogs']['augments']}
    ratings={}
    for identity,a in catalog.items():
        row=op.get(identity)
        grade=grades.get(row['key']) if row else None
        icons=list(dict.fromkeys(u for u in [row.get('imageUrl') if row else None,a.get('url'),lab_icons.get(identity)] if u and u.startswith('https://')))
        if icons:
            ratings[str(a['tier'])+':'+a['name']]={'grade':grade,'icons':icons,'tier':a['tier']}
    if sum(bool(x['grade']) for x in ratings.values())<200:
        raise ValueError('Incomplete augment ratings')
    guides={r['slug']:r for r in read_lab(fetch(GUIDE_URL),patch)['comps']}
    for deck in result['recommendations']:
        match=audit['decks'].get(deck['url'],{}).get('match')
        rows=[list(group) for group in deck['augments']]
        if match and match['overlap']>=0.75:
            guide=guides[match['slug']]
            for group in guide.get('augments',[]):
                for entry in group:
                    a=keys.get(entry['key'])
                    if not a:
                        continue
                    identity=(canonical(a['name_ko']),a['rarity']-1)
                    known=catalog.get(identity)
                    if known and known['name'] not in rows[identity[1]]:
                        rows[identity[1]].append(known['name'])
        for tier,group in enumerate(rows):
            group.sort(key=lambda n:GRADE_ORDER.index(ratings[str(tier)+':'+n]['grade']) if ratings.get(str(tier)+':'+n,{}).get('grade') in GRADE_ORDER else len(GRADE_ORDER))
        deck['augmentSuggestions']=rows
    result['augmentRatings']={'patch':patch,'source':OP_URL+patch,'region':context['region'],'tier':context['tier'],'records':ratings}
