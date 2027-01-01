"""Static board-data audit. No application code or gameplay simulation is run."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def neighbors(slot):
    row, col = divmod(slot, 7)
    diagonal = col + (1 if row % 2 else -1)
    cells = [(row, col-1), (row, col+1)]
    cells += [(r, c) for r in (row-1, row+1) for c in (col, diagonal)]
    return {7*r+c for r, c in cells if 0 <= r < 4 and 0 <= c < 7}


def mirrored(board):
    # Same reflection axes as boardMirror, with independent row coordinates.
    taken = set(board.values())
    beach = '봉고' in board
    tango = '트위스티드 페이트' in board
    odd = beach and not tango and not taken.intersection({13, 27})
    even = not odd and ('그웬' in board or ('아무무' in board and '브라움' in board) or (beach and tango)) and not taken.intersection({0, 14})
    def flip(i):
        row, col = divmod(i, 7)
        axis = 5 if odd and row % 2 else 7 if even and not row % 2 else 6
        return row * 7 + axis - col
    return {name: flip(i) for name, i in board.items()}


def check(board, members, label):
    slots = set(board.values())
    assert len(slots) == len(board) and slots <= set(range(28)), label
    def near(name):
        return {n for n, i in board.items() if i in neighbors(board[name])}
    if '그웬' in board:
        required = {'쉬바나', '레오나', '애니', '문도 박사', '누누와 윌럼프', '티버'}
        assert required <= near('그웬'), (label, required - near('그웬'))
    if '아무무' in board:
        assert not near('아무무'), (label, near('아무무'))
    if '트위스티드 페이트' in board:
        partner = '드레이븐' if '카이사' in board else '베인'
        assert near('트위스티드 페이트') == {partner}, (label, near('트위스티드 페이트'))
    if len(members) >= 3:
        instruments = {'봉고', '우쿨렐레'} if len(members) >= 5 else {'봉고'}
        assert instruments <= board.keys(), label
        hit = set().union(*(near(n) for n in instruments))
        assert members <= hit, (label, members - hit)


def check_sides(units, cases, champions, title):
    # An unqualified name in a move must belong to the board being edited.
    aliases = {'그브': '그레이브즈', '미포': '미스 포츈', '트페': '트위스티드 페이트',
               '누누': '누누와 윌럼프', '문도': '문도 박사', '모데': '모데카이저'}
    own = {n.split(' (')[0] for n in units}
    names = sorted(champions | aliases.keys(), key=len, reverse=True)
    pattern = r'(?<![가-힣])(?:(상대|아군) )?(' + '|'.join(map(re.escape, names)) + r')(?=$|[^가-힣]|[이가은는을를의와과도만에로뒤옆앞])'
    for enemy, _, opening, adjust in cases:
        for side, name in re.findall(pattern, opening + ' ' + adjust):
            unit = aliases.get(name, name)
            if side == '상대':
                assert unit == enemy or (enemy, unit) == ('잭스', '나서스'), (title, enemy, name)
            else:
                assert unit in own, (title, enemy, name)
                assert unit != enemy or side == '아군', (title, enemy, '미러전 기물 구분 필요')


def main():
    data = json.loads(read('data/latest.json'))
    assert data == json.loads(read('web/data.js').splitlines()[0].split('=', 1)[1].strip()[:-1])
    catalog, _ = json.JSONDecoder().raw_decode(read('web/board-data.js').split('=', 1)[1])
    native = {x['name'] for x in catalog['champions'] if 'BeachPop' in x['traits']}
    source = read('web/pc-level-tips.js')
    records = re.findall(r'^ "(.*?)":\{units:(\[.*?\]),plans:\[\n(.*?)\n \]\},', source, re.M | re.S)
    plans = {t: (json.loads(u), json.loads('['+p.strip().rstrip(',')+']')) for t, u, p in records}
    raw = source.split('const mattoBaseMoves={', 1)[1].split('};', 1)[0]
    moves = json.loads('{'+raw.strip().rstrip(',')+'}')
    # Retain previous guides when the active 25 change between refreshes.
    active = {deck['title'] for deck in data['recommendations']}
    assert len(plans) == len(records) and len(active) == len(data['recommendations']) == 25
    assert active <= plans.keys(), active - plans.keys()
    count = 0
    for deck in data['recommendations']:
        title = deck['title']
        units, cases = plans[title]
        check_sides(units, cases, {c['name'].split(' (')[0] for c in catalog['champions']}, title)
        base = {name: int(slot) for slot, name in deck['layout'].items()}
        assert deck['patch'] == '19.2b' and len(cases) == 2 and set(units) == set(base), title
        assert len(units) == len(base) == len(deck['layout']), title
        if title in moves:
            name, old, new = moves[title]
            assert units == list(base) and base[name] == old and new not in base.values(), title
            base[name] = new
        members = native.intersection(units) | {n for n, items in deck['equipment'].items() if '비치 팝 상징' in items}
        for enemy, slots, *_ in [['기본', [base[n] for n in units]], *cases]:
            assert len(slots) == len(units), title
            board = dict(zip(units, slots))
            reflected = mirrored(board)
            assert mirrored(reflected) == board, (title, enemy)
            check(board, members, (title, enemy))
            check(reflected, members, (title, enemy, '반전'))
            count += 2
    print(f'{count} boards checked')


if __name__ == '__main__':
    main()
