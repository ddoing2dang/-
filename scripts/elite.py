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
HEART='[상징] Heart 아펠리오스'
APHEL='하트스틸 아펠리오스'
PENTA='[상징] 7펜타킬 케일'
# Trait, minimum units, required emblem holder and item.
EMBLEMS={
 BEACH:('OceanSong',7,'DA_Yuumi19',BEACH_ITEM),
 HEART:('Heartsteel',7,'DA_DrMundo19','DA_Heartsteel19_Emblem'),
 PENTA:('Pentakill',7,'DA_Locke19','DA_Pentakill19_Emblem'),
}
# Identify families from observed cores. Cap units and target star levels are optional.
RULES={
 BEACH:('유미 탈리야 자크','OceanSong'),
 APHEL:('아펠리오스 요네 케인','Heartsteel'),
 HEART:('아펠리오스 요네','Heartsteel'),
 PENTA:('케일 요릭','Pentakill'),
 '알리스타 오로라':('알리스타 오로라','Frontman'),
 '재즈 아리 스미치':('아리 가렌','Jazz'),
 '무법자 키아나 리롤':('키아나 그라가스','Renegade'),
 '잭스 세라핀 리롤':('잭스 세라핀 나서스','Bodyguard'),
 '트루 데미지 세나':('세나 에코','TrueDamage'),
 '학살자 비에고':('비에고 브라이어','Mosher'),
 '고풍 자야':('자야 오공','Heavenscale'),
 '재즈 케일 스미치':('케일 요릭','Jazz Pentakill'),
 '재즈 징크스미치':('징크스 쉬바나','Jazz'),
 '클래식 재즈 진':('진 루시안','Jazz Virtuosos'),
 '고밸류 제리':('제리 잭스','Swiftstriker'),
 '펜타킬 모데카이저':('모데카이저 요릭 비에고','Pentakill'),
 '재주꾼 베인 트페':('베인 드레이븐 브라움','Trickshot'),
 '재즈 자야':('자야 오공','Jazz'),
 '재주꾼 카이사 드레이븐':('카이사 드레이븐 브라움','Trickshot'),
 '전쟁기계 베인 그브':('베인 그레이브즈 자크','Juggernaut'),
 'K/DA 니코 리롤':('니코 그라가스','KDA'),
 '룰루 애쉬 리롤':('애쉬 룰루','GlitterBomb'),
 '하이퍼팝 직스 세라핀':('직스 세라핀 코부코','GlitterBomb'),
 '신동 말자하':('말자하 에코','Prodigy'),
 '비에고 드레이븐':('비에고 드레이븐 브라움','Trickshot'),
 '아이오닉 징크스':('징크스 쉬바나 애니','IonicSpark'),
 '매니저 아리 알룬':('아리 알룬','Manager'),
 '95 블라디미르 밸류':('블라디미르 바드','Arcanist'),
 '재즈 블라디미르 제리':('블라디미르 제리','Jazz'),
 '6경호대 레나타':('레나타_글라스크 잭스','Bodyguard'),
 '6전쟁기계 유미':('유미 탈리야','Juggernaut'),
 '락 베인 파이크':('베인 파이크 로크','DemonVision'),
 '무법자 그레이브즈':('그레이브즈 사미라','Renegade'),
 '앙코르 이즈리얼 리롤':('이즈리얼 루시안','Encore'),
 '아무무 바드 리롤':('아무무 바드 크산테','Jazz'),
}
# Additional observed builds share the same family, never a second vote.
VARIANTS={
 '아이오닉 징크스':set('징크스 그웬 엘리스 레오나 쉬바나 티버 오로라 애니'.split())|{'미스 포츈'},
 '펜타킬 모데카이저':set('케일 모데카이저 비에고 올라프 카서스 요릭 가렌 나르'.split()),
}
MIN_TRAITS={APHEL:('Heartsteel',5),'6경호대 레나타':('Bodyguard',6),'6전쟁기계 유미':('Juggernaut',6),
            '아이오닉 징크스':('IonicSpark',5)}
def match(boards,units,player):
    active={t['name']:t['num_units'] for t in player['traits'] if t['tier_current']>0}
    scores=[]
    # Smeech must not change the winner or the similarity denominator.
    observed=units-{'스미치'}
    for title,base in boards.items():
        if title not in RULES:continue
        core,traits=RULES[title]
        if not {n.replace('_',' ') for n in core.split()}<=observed:continue
        if not all('DA_'+k+'19' in active for k in traits.split()):continue
        if title in MIN_TRAITS:
            trait,minimum=MIN_TRAITS[title]
            if active.get('DA_'+trait+'19',0)<minimum:continue
        if title==APHEL and any('DA_Heartsteel19_Emblem' in u['items'] for u in player['units']):continue
        if title in EMBLEMS:
            trait,minimum,holder,item=EMBLEMS[title]
            if active.get('DA_'+trait+'19',0)<minimum:continue
            if not any(u['character_id']==holder and item in u['items'] for u in player['units']):continue
        # Dice similarity gives partial boards credit without requiring late slots.
        best=0
        for reference in [base,VARIANTS.get(title,set())]:
            reference=reference-{'스미치'}
            hits=len(observed&reference)
            if hits>=4:best=max(best,Fraction(2*hits,len(observed)+len(reference)))
        if best>=Fraction(3,5):scores.append((best,title))
    scores.sort(reverse=True)
    if not scores or len(scores)>1 and scores[0][0]==scores[1][0]:return None
    return scores[0][1]

def metrics(rows):
    n=len(rows)
    if n<3 or len({i for i,a in rows})<2:return None
    places=[a['placement'] for i,a in rows]
    top=Fraction(sum(1<=p<=3 for p in places),n)
    win=Fraction(places.count(1),n)
    return ((3*top+win)/4,-Fraction(sum(places),n),top,win)

def display(m):
    return dict(score=round(float(m[0])*100,2),avg=round(float(-m[1]),2),
                top3=round(float(m[2])*100,1),win=round(float(m[3])*100,1))

def optimize(d,rows,cost,slots):
    groups=defaultdict(list)
    for i,a,units in rows:
        if len(units)!=a['level'] or len(a['units'])!=len(units) or not units<=cost.keys():continue
        if any('emblem' in item.lower() for u in a['units'] for item in u['items']):continue
        groups[frozenset(units)].append((i,a))
    valid={k:value for k,v in groups.items() if (value:=metrics(v))}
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

    if not d.get('derived') and base in valid and len(groups[base])>=10:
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
