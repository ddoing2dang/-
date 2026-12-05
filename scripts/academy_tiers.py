"""Attach the public Set 19 editorial tier list and unambiguous board matches."""
URL = 'https://tftacademy.com/api/tierlist/comps?set=19'


def attach_academy(result, guides, champions):
    names = {c['ingameKey']: c['name'] for c in champions}
    boards = []
    tiers = []
    for guide in guides:
        if guide.get('set') != 19 or not guide.get('isPublic') or guide.get('tier') not in ('S', 'A', 'B', 'C'):
            continue
        url = 'https://tftacademy.com/tierlist/comps/' + guide['compSlug']
        row = dict(title=guide['title'].replace('Ionic Spark','아이오닉'), tier=guide['tier'], url=url, updatedAt=guide['updated'])
        tiers.append(row)
        keys = [unit['apiName'] for unit in guide['finalComp']]
        if all(k in names for k in keys):
            boards.append((row, {names[k] for k in keys}, names.get((guide.get('mainChampion') or {}).get('apiName'))))
    if not tiers:
        raise ValueError('Missing public Set 19 Academy tiers')
    result['academyTiers'] = tiers
    result['sources']['academy'] = dict(set=19, url=URL)
    result['refreshReport']['sourceReports'].append(dict(id='academy', collected=len(tiers), status='comparison'))
    for deck in result['decks'] + result['recommendations']:
        units = set(deck['units'])
        matches = []
        for row, board, carry in boards:
            overlap = len(board & units) / max(len(board), len(units))
            if overlap == 1 or (overlap >= .8 and carry in deck['equipment']):
                matches.append((overlap, row))
        matches.sort(key=lambda match: -match[0])
        if not matches or (len(matches)>1 and matches[0][0]==matches[1][0]):
            continue
        overlap, row = matches[0]
        deck['comparisons'] = [dict(row, source='academy', patch='세트 19', freshness='공략별 패치 미표기',
                                    match='동일 구성' if overlap==1 else '유사 구성')]
        deck['sources'] = ['lolchess', 'academy']
        deck['sourceCount'] = 2
