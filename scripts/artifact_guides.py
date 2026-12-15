"""Patch-specific champion/item observations, not deck-conditioned win rates."""
SOURCE = 'https://op.gg/tft/meta-trends/item/'
# holder, item, recommended replacement, average, top4 %, win %, games, observed source
GOLD = 'DA_Artifact_GoldCollector?detailsTab=builds&region=global&tier=ALL'
GAMBLER = 'DA_Artifact_GamblersBlade?tier=ALL'
HYDRA = 'DA_Artifact_TitanicHydra?detailsTab=builds&region=global&tier=ALL'
MOGUL = 'DA_Artifact_MogulsMail?detailsTab=items&tier=ALL'
DEATH = 'DA_Artifact_DeathsDefiance?tier=ALL'
ROWS = {
 '클래식 재즈 진': [
 ('진','황금 징수의 총','죽음의 검',3.65,65.0,23.5,28418,GOLD),
 ('쓰레쉬','거물의 갑옷','가고일 돌갑옷',3.90,60.3,20.8,10093,MOGUL)],
 '무법자 키아나 리롤': [
 ('키아나','황금 징수의 총','정의의 손길',3.81,63.7,16.9,10924,GOLD),
 ('키아나','죽음의 저항','정의의 손길',4.24,54.0,12.1,2048,DEATH)],
 '잭스 세라핀 리롤': [
 ('잭스','리치베인','거인의 결의',3.53,66.5,27.2,7868,'DA_Artifact_LichBane?region=global&tier=ALL')],
 '전쟁기계 베인 그브': [
 ('그레이브즈','거대한 히드라','거인 학살자',3.54,69.4,20.7,9039,HYDRA),
 ('베인','도박꾼의 칼날','구인수의 격노검',3.91,61.9,15.6,16130,GAMBLER),
 ('베인','거대한 히드라','크라켄의 분노',3.91,62.4,15.5,1361,HYDRA)],
 '[안전요원 근무중] 레넥톤': [
 ('자크','거물의 갑옷','워모그의 갑옷',3.82,64.4,15.5,9679,MOGUL),
 ('레넥톤','죽음의 저항','정의의 손길',4.50,51.4,6.9,1221,DEATH)],
 '재즈 징크스미치': [
 ('징크스','황금 징수의 총','무한의 대검',4.01,59.2,15.5,11254,GOLD),
 ('징크스','도박꾼의 칼날','구인수의 격노검',4.00,59.3,16.0,6770,GAMBLER)],
}
ECON = {'황금 징수의 총','도박꾼의 칼날','거물의 갑옷'}
def attach_artifacts(data):
    if data['patch'] != '19.1c':
        return
    allowed={x['name'] for x in data['catalogs']['items'] if x['category']=='artifact'}
    for d in data['recommendations']:
        augments={a for g in d.get('augmentSuggestions',d['augments']) for a in g}
        econ=any(a.startswith('반짝이는 것들') for a in augments)
        general=bool(augments & {'휴대용 대장간','간이 대장간'})
        if not (econ or general):continue
        rows=[]
        for unit,item,repl,avg,top4,win,n,source in ROWS.get(d['title'],[]):
            if unit not in d['units'] or item not in allowed:continue
            if item not in ECON and not general:continue
            if repl not in d['equipment'].get(unit,[]):repl=None
            rows.append(dict(unit=unit,item=item,replace=repl,average=avg,top4=top4,win=win,games=n,source=SOURCE+source,patch='19.1c',augment=('반짝이는 것들 / 대장간' if econ and general else '반짝이는 것들' if econ else '대장간') if item in ECON else '대장간'))
        if rows:d['artifactRecommendations']=rows
