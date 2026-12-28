"""Set 19 core identities. Names include required secondary carries and front line."""
from collections import defaultdict
from fractions import Fraction
from final_boards import target_cost, target_stars

HERO={
 '티버! 무대가 안 보여 애니':'티버! 무대가 안 보여',
 '[안전요원 근무중] 레넥톤':'안전 요원 근무 중',
 '[펀치라인] 세트':'펀치라인'
}

BEACH='[상징] 비치 팝 유미'
BEACH_ITEM='DA_Oceansong19_Emblem'
RULES={
 BEACH:('유미 탈리야 자크','OceanSong'),
 '알리스타 오로라':('알리스타 오로라','Frontman'),
 '재즈 아리 스미치':('아리 스미치 가렌','Jazz'),
 '무법자 키아나 리롤':('키아나 그라가스','Renegade'),
 '잭스 세라핀 리롤':('잭스 세라핀 나서스','Bodyguard'),
 '트루 데미지 세나':('세나 에코 아무무','TrueDamage'),
 '학살자 비에고':('비에고 아무무','Mosher'),
 '고풍 자야':('자야 오공','Heavenscale'),
 '재즈 케일 스미치':('케일 요릭 스미치','Jazz Pentakill'),
 '재즈 징크스미치':('징크스 스미치 쉬바나','Jazz'),
 '클래식 재즈 진':('진 쓰레쉬 스미치','Jazz Virtuosos'),
 '고밸류 제리':('제리 문도_박사','Manager'),
 '펜타킬 모데카이저':('모데카이저 렐','Pentakill'),
 '재주꾼 베인 트페':('베인 트위스티드_페이트 자크','Trickshot'),
 '재즈 자야':('자야 스미치 오공','Jazz'),
 '재주꾼 카이사 드레이븐':('카이사 드레이븐 브라움','Trickshot'),
 '전쟁기계 베인 그브':('베인 그레이브즈 자크','Juggernaut'),
 'K/DA 니코 리롤':('니코 그라가스','KDA'),
 '룰루 애쉬 리롤':('애쉬 룰루 애니','GlitterBomb'),
 '하이퍼팝 직스 세라핀':('직스 세라핀 코부코','GlitterBomb'),
 '신동 말자하':('말자하 아무무','Prodigy'),
 '비에고 드레이븐':('비에고 드레이븐 브라움','Trickshot')
}
def match(boards,units,player):
    active={t['name'] for t in player['traits'] if t['tier_current']>0}
    scores=[]
    for title,base in boards.items():
        if title not in RULES:continue
        if title==BEACH:
            if not any(t['name']=='DA_OceanSong19' and t['num_units']>=7 for t in player['traits']):continue
            if not any(u['character_id']=='DA_Yuumi19' and BEACH_ITEM in u['items'] for u in player['units']):continue
        core,traits=RULES[title]
        if not {n.replace('_',' ') for n in core.split()}<=units:continue
        if not {'DA_'+k+'19' for k in traits.split()}<=active:continue
        score=Fraction(len(units&base),max(len(units),len(base)))
        if score>=Fraction(3,4):scores.append((score,title))
    scores.sort(reverse=True)
    if not scores or len(scores)>1 and scores[0][0]==scores[1][0]:return None
    return scores[0][1]

def metrics(rows):
    n=len(rows)
    if n<3 or len({i for i,a in rows})<2:return None
    places=[a['placement'] for i,a in rows]
    top=Fraction(sum(p<=4 for p in places),n)
    win=Fraction(places.count(1),n)
    return ((3*top+win)/4,-Fraction(sum(places),n),top,win)

def display(m):
    return dict(score=round(float(m[0])*100,2),avg=round(float(-m[1]),2),
                top4=round(float(m[2])*100,1),win=round(float(m[3])*100,1))

def optimize(d,rows,cost,slots):
    groups=defaultdict(list)
    for i,a,units in rows:
        if len(units)!=a['level'] or len(a['units'])!=len(units) or not units<=cost.keys():continue
        if any('emblem' in item.lower() for u in a['units'] for item in u['items']):continue
        groups[frozenset(units)].append((i,a))
    valid={k:metrics(v) for k,v in groups.items() if metrics(v)}
    base=frozenset(d['units'])-set(d['summons'])
    # Only replace unitemized flex units in rows used by the new unit in a guide.
    options=[]
    # Compare only boards with enough observations and no lost trait tier.
    def common_traits(board):
        counts=defaultdict(int)
        for _,a in groups[board]:
            for t in a['traits']:
                for tier in range(1,t['tier_current']+1):
                    counts[t['name'],tier]+=1
        return {key for key,n in counts.items() if n*2>len(groups[board])}

    if base in valid and len(groups[base])>=10:
        required=common_traits(base)
        for alt in valid:
            if len(alt)!=len(base) or len(alt-base)!=1:continue
            old,=base-alt
            new,=alt-base
            if len(groups[alt])<10 or cost[new]<cost[old] or cost[old]>=5:continue
            if not required<=common_traits(alt):continue
            if old in d['equipment'] or valid[alt][0]<=valid[base][0]:continue
            slot=next(i for i,n in d['layout'].items() if n==old)
            if int(slot)//7 not in slots[new] or d['stars'].get(slot,1)==3:continue
            options.append((valid[alt][:2],len(groups[alt]),old,new,alt))
    if options:
        _,_,old,new,alt=max(options)
        d['adjustment']=dict(out=old,into=new,before=display(valid[base]),after=display(valid[alt]),
                             baseSample=len(groups[base]),newSample=len(groups[alt]))
        d['layout']={s:new if n==old else n for s,n in d['layout'].items()}
        d['units']=list(d['layout'].values())
        d['tipLines']=[s.replace(old,new) for s in d['tipLines']]
        d['summary']='\n'.join(d['tipLines'])
        d['layoutVerified']=False
        base=alt
    # Only repeated, emblem-free extensions. Do not compare higher levels with the base.
    price=lambda u:target_cost(d,u,cost)
    candidates=[u for u in valid if len(u)==len(base)+1 and len(u)<=10 and
                len(base-u)<=1 and price(u)>price(base) and any(cost[n]>=5 for n in u-base)]
    if candidates:
        best=max(candidates,key=lambda u:(valid[u][:2],price(u),sorted(u)))
        d['finalBoards']=[dict(level=len(best),targetStars=target_stars(d,best),base=price(base),value=price(best),units=sorted(best),
                              add=sorted(best-base),remove=sorted(base-best),emblems=[],stats=display(valid[best]),sample=len(groups[best]))]
