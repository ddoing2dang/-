"""Publish provisional ordering only for the reviewed snapshot."""
import json

def apply(result, root):
    a=json.loads((root/'data/world-review-19.2.json').read_text())
    w=a['world']
    if result['patch']!=w['patch'] or a['patch']!=w['patch']:raise ValueError('Snapshot patch mismatch')
    prior=json.loads((root/'data/latest.json').read_text())['recommendations']
    old={d['title']:d for d in prior}
    candidates=[]
    for d in result['recommendations']:
        row=a['decks'].get(d['url'])
        if not row or row['title']!=d['title']:continue
        wins=row['wins']
        if not wins and d['title'] not in old:continue
        d['worldReview']=dict(wins=wins,bounds=row['bounds100'],coverage=row['coverage'],pending=wins<3)
        d['trend']={}
        prev=old.get(d['title'],{})
        if set(prev.get('units',[]))==set(d['units']) and prev.get('review',{}).get('levels'):
            d['review']={'levels':prev['review']['levels'],'guidePatch':prev['review'].get('guidePatch',prev['patch'])}
        if d['title']=='재주꾼 카이사 드레이븐':
            d['review']={'levels':{
              '6':['베인에게 공격 속도 아이템을 맡기세요.','일라오이와 스웨인으로 앞줄을 구성하세요.','앞줄이 약하면 방어 아이템을 먼저 완성하세요.'],
              '7':['카이사와 드레이븐을 찾으면 한 자리씩 교체하세요.','브라움에게 탱커 아이템을 모으세요.','앞줄이 버티면 8레벨 비용을 남기세요.'],
              '8':['카이사와 드레이븐 2성을 우선하세요.','카이사에게 구인수와 최후의 속삭임을 주세요.','드레이븐은 반대편에 두어 광역 피해를 분산하세요.'],
              '9':['8레벨 핵심 기물 2성을 먼저 확인하세요.','상대 화력이 강하면 앞줄을 추가하세요.','적 주력과의 거리를 확인해 카이사를 옮기세요.']}}
        if d['title']=='펜타킬 모데카이저':
            d['review']={'levels':{
              '6':['올라프와 요릭을 확보하세요.','전열 2성에 방어 아이템을 맡기세요.','모데카이저용 피바라기 재료를 남기세요.'],
              '7':['모데카이저가 나오면 공격 아이템을 넘기세요.','가렌과 요릭으로 앞줄을 보강하세요.','체력이 안정적이면 8레벨 비용을 모으세요.'],
              '8':['모데카이저 2성을 우선하세요.','근접 딜러가 먼저 집중 공격을 받지 않게 배치하세요.','카서스와 비에고를 확보하세요.'],
              '9':['렐과 멜로 최종 조합을 완성하세요.','렐에게 방어 아이템을 넘기세요.','멜에게 남은 마나와 주문력 아이템을 주세요.']}}
        candidates.append(d)
    candidates.sort(key=lambda d:(d['worldReview']['pending'],-d['worldReview']['bounds'][0] if not d['worldReview']['pending'] else 0,-d['worldReview']['wins'],old.get(d['title'],{}).get('rank',99)))
    mandatory={'룰루 애쉬 리롤','잭스 세라핀 리롤','트루 데미지 세나'}
    chosen=mandatory|{d['title'] for d in candidates if d['worldReview']['wins']}
    for d in candidates:
        if len(chosen)>=21:break
        chosen.add(d['title'])
    selected=[d for d in candidates if d['title'] in chosen]
    if len(selected)!=21:raise ValueError('Missing guide')
    for i,d in enumerate(selected,1):d['rank']=i
    result.update(recommendations=selected,recommendationRanking={'version':1},tierRanking={'version':2,'method':'worldPreview','players':sum(w['players'].values()),'wins':len(w['wins']),'matched':sum(w['counts'].values()),'regions':len(w['players']),'date':a['reviewDate']})
    result['refreshReport']['recommendationCount']=len(selected)
    return a
