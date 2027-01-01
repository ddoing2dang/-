# 마또 개발 인수인계

## 추천 순위 갱신 작업 재개 · 2027-01-01

[기준 커밋 e1fd040](https://github.com/ddoing2dang/-/commit/e1fd040df42b9656a6accd9ff3cc0fe77337d1bf)에서 확인한 상태다. 아래 표는 다음 갱신 전후 비교용으로 보존한다. 새 작업에서는 먼저 원격 main과 data/latest.json의 patch, publishedAt, tierRanking을 다시 확인한다.

- 19.2b 데이터 발행 시각은 2026-12-30 17:25:46 KST다. 7개 서버 1,142경기에서 참가 기록 9,136건을 집계했다. 12월 31일 상성 배치 검토용 381경기는 순위에 추가하지 않는다.
- 추천 25개의 순번은 1~25이고 URL은 중복되지 않는다. 각 덱의 팁은 3줄이며 web/data.js의 TFT_SEED와 data/latest.json이 일치한다. 오늘의 픽 3개와 핫덱 5개는 순위와 별개다.
- 12월 31일 요청한 운영 코치 메뉴 3개와 추천덱 하단의 집계 근거 통합은 이미 반영됐다. 다음 수정 시 아래 상성 배치 검토와 메뉴 정리 항목을 함께 확인한다. 특히 좌우 반전 후 악기와 그웬의 인접 범위, 아군과 상대 기물 표기를 점검한다.

| 순위 | 덱 | 계열 표본 | 순방률 | 1위율 | 평균 등수 | 저장 점수 |
|---:|---|---:|---:|---:|---:|---:|
| 1 | 무법자 키아나 리롤 | 670 | 61.5% | 17% | 3.91 | 50.37 |
| 2 | 트루 데미지 세나 | 169 | 59.2% | 18.9% | 3.99 | 49.11 |
| 3 | 고풍 자야 | 106 | 54.7% | 17.9% | 4.09 | 45.52 |
| 4 | 잭스 세라핀 리롤 | 647 | 53.5% | 17.8% | 4.31 | 44.55 |
| 5 | 펜타킬 모데카이저 | 232 | 53% | 18.1% | 4.15 | 44.29 |

다음 갱신 요청이 오면 기존 TOP 5와 새 TOP 5를 나란히 비교하고 집계 보류 덱을 구분한다. 패치가 바뀌면 19.2b 전용 파생 조합과 mattoBaseMoves, 상성별 좌표를 다시 검토한다. 이번 기록 작업에서는 추천 재집계, 기기 테스트, 설치 파일 빌드를 진행하지 않았다.

## 공동 작업 시작

Antigravity에서 GitHub 계정에 접근 가능한 저장소를 복제하거나 기존 저장소 루트를 연다. web 폴더만 열면 공통 규칙과 수집 코드가 빠질 수 있다. 최초 복제 명령은 다음과 같다.

```sh
git clone https://github.com/ddoing2dang/-.git matto
cd matto
git status --short --branch
git fetch origin main
git log -1 --oneline origin/main
git diff --stat HEAD origin/main
```

기존 작업 폴더에서는 복제 단계를 생략한다. main에 있는 깨끗한 작업 폴더는 git pull --ff-only origin main으로 동기화할 수 있다. 충돌하거나 이력이 갈리면 먼저 변경점을 비교한다. GitHub에는 커밋한 파일만 공유된다. 로컬 수정과 채팅 기록은 자동 전송되지 않는다.

## 기능별 위치

| 작업 | 파일과 확인할 점 |
|---|---|
| 추천 목록과 배치 | web/app.js, web/index.html, web/style.css. 숫자만 표시하는 목록 번호, 검색, 즐겨찾기, 한 번 더 누르면 해제되는 운영덱·리롤덱 필터 유지 |
| 팀코드와 순서 | web/engine.js, web/codes.js, data/team-planner-set19.json. 실제 기물과 소환물을 구분하고 배치·아이템·팀코드의 연결 유지 |
| 상성 배치 | web/pc-level-tips.js의 mattoPositions와 mattoPositionNotes, web/comp-details.js의 matchupPanel을 메인과 미니창에서 공유 |
| 운영 코치 | web/pc-level-tips.js의 forDeck과 mattoPivotTips. web/app.js의 coachPanel과 web/desktop-tools.js, web/pc-mini.js가 공유 |
| 증강과 시너지 | web/comp-details.js, web/comp-details.css, web/board-data.js. 현재 켜진 단계 효과와 증강 설명은 제자리에서 접고 펼친다. 유물 추천은 scripts/artifact_guides.py 확인 |
| PC 화면 | 배치판과 3줄 설명 하단 정렬, 버튼 중앙 정렬 유지. 시뮬레이션에서 배치 편집. 추천 탭 우측 배너는 web/matto-links.js와 web/matto-links.webp. 6초 회전, 마우스 정지, SOOP·마이주·롤체지지 링크 |
| 자동 업데이트 | desktop/matto/web-updates.js, app/src/main/java/kr/personal/tftguide/WebUpdates.java. web 폴더가 공용 화면이며 원본 보관용 desktop/original은 운영 대상에서 제외 |

## 추천 갱신 순서

1. .github/workflows/refresh.yml은 목요일 한국시간 오전 9시에 갱신을 시도한다. 실제 진입점은 scripts/refresh.mjs → scripts/refresh_set19.py다. 수동 갱신 명령 node scripts/refresh.mjs는 파일을 다시 쓰므로 갱신 요청 때만 사용한다.
2. scripts/lolchess_top.py의 rankedLobbies는 롤체지지 글로벌 TOP 10의 최근 14일 이내 세트 19 본서버 랭크(queueId 1100)를 수집한다. 200건 제한 없이 기간 끝까지 읽고 페이지 정체 시 중단한다. 경기별 patchVersion이 현재 패치와 정확히 일치하고 gameVersion이 같은 계열인지 확인한다. 서버와 경기 ID로 중복을 제거한 뒤 한 경기 8명 전원의 등수를 한 번씩 센다. 랭커 본인 성적은 부분집합이며 가산하지 않는다. 모든 참가자의 티어가 확인된 표본은 아니다.
3. scripts/elite.py는 현재 공략 전체와 검토한 추가 조합을 대상으로 핵심 기물·활성 특성·필수 상징을 확인한다. 양쪽에서 스미치를 뺀 뒤 공통 기물 4개 이상, Dice 유사도 60% 이상인 단독 최고 일치에만 배정한다. 50건 이상이면서 10명 이상인 계열을 순방률 75% + 1위율 25%로 정렬하고 동점은 평균 등수가 낮은 순이다. 보류는 점수 없이 뒤에 둔다. 애쉬·잭스·세나는 추천에 유지한다. 새 공략은 분류 규칙을 확인하고, 매 갱신 때 data/tier-review-set19.json의 unclassifiedBoards와 unassignedItems에서 반복되는 누락 조합을 검토한다. 실측 파생 조합은 19.2b로 제한하고 동일 레벨·기물·상징 10건을 추가로 요구한다. [집계 변경 근거](review-19.2b-lobbies.md)를 참고한다.
4. scripts/server_coach.py는 서버별 1위의 동일 패치 최종 보드를 바탕으로 서버마다 선택 비율을 구한다. 유사 보드 3건 이상인 추천덱 중 서버별 비율 합계 상위 5개가 핫덱이다. 국가·선수명·우승 횟수는 노출하지 않는다. 대회 배지는 대회명과 경기 1위 계열만 표시한다.
5. 오늘의 픽은 web/app.js의 easyPicks에서 수동 선정한다. 12월 27일 기준 키아나, 잭스·세라핀, 트루 데미지 세나다. 새 패치에서 운영이 쉽고 고점이 높은 3개를 재검토한다. 새 덱 이름이 달라지면 스크립트의 필수 덱과 추가 후보, 코치의 제목 키, 시작 아이템도 대조한다.
6. 애쉬·잭스·세나 리롤 유지 여부와 25개 덱의 3줄 팁, 핵심 기물별 아이템, 추천 증강, 시너지, 배치, 팀코드를 확인한다. 스미치 덱은 기존 기물 중심의 해금 방법을 포함한다. 덱 겹침과 기물 미등장 상황에 각각 유지할 기물·장비·전환 기준을 제시한다. 최종 전적에서 확인할 수 없는 운영 과정은 전략 제안으로 구분한다. 별도 6~9레벨 패널은 복원하지 않는다.
7. 패치 전후 TOP 5를 비교하고 집계 보류와 자료 부족을 명시한다. data/latest.json과 web/data.js의 TFT_SEED, web/items.js, web/board-data.js, web/codes.js 등 생성물의 차이를 확인한다. 과거 패치 증강 참고 자료는 패치를 구분해 표시한다.

운영코치는 추천 25개 각각의 실전 운영과 해금 조건을 확인한다. 대표 딜러는 재즈 징크스의 징크스, 알리스타 오로라의 오로라, 비치 팝 상징 유미의 탈리야를 먼저 표시한다. 전용 증강 기록이 없는 애니·레넥톤·세트는 집계 보류한다. 비치 팝 유미는 유미의 상징과 비치 팝 7, 탈리야·자크를 확인한다. 덱 계열 표본과 같은 레벨·동일 기물·동일 상징 표본을 구분한다. 경기 기록으로 배치 좌표와 운영 순서는 검증할 수 없다.

## 밸류덱 최종덱

기물 가격은 scripts/final_boards.py의 target_cost로 계산한다. 원본 배치의 3성 목표는 9장, 나머지와 최종덱 신규 기물은 2성 3장 기준이다. 소환물·리롤·경험치 비용은 제외한다. 최종덱에 남은 기물만 합산하며 기본 덱의 targetCost와 최종덱의 base가 일치해야 한다.

scripts/elite.py에서 상징 없이 완전히 같은 기물이 각각 2명 이상, 3건 이상 관측된 조합만 비교한다. 기본 기물 교체는 같은 레벨에서 양쪽 각각 10건 이상이고 대안 점수가 높을 때만 검토한다. 장비 보유·3성·5코 이상 기물은 유지한다. 낮은 코스트로 교체하거나 과반에서 활성화된 특성 단계를 잃는 경우는 제외한다. 기존 배치 행에 대체 기물의 공략 사례가 있어야 한다. 한 레벨 높은 조합 중 기존 기물을 최대 하나 빼고 5코 이상을 추가하며 가격 합이 증가한 후보는 별도 최종덱으로 비교한다. 소표본이므로 우위를 단정하지 않는다.

운영코치 참고 영상 https://youtu.be/xcjlV2PcrjQ (1:27 정찰, 3:23 그브 베인, 4:55 나르 교체). 8레벨 교체와 9레벨 추가 기물을 구분한다. 영상의 운영 제안은 순위에 합산하지 않는다.

## 검증과 배포

변경한 파일에 맞춰 정적 검사만 수행한다. 다음은 저장소 루트에서 쓸 수 있는 예다.

```sh
git diff --check
git diff --cached --check
node --check web/app.js
node --check web/pc-level-tips.js
python -m py_compile scripts/refresh_set19.py scripts/lolchess_top.py scripts/server_coach.py
node -e "const d=require('./data/latest.json'),r=d.recommendations,a=require('node:assert/strict');global.window=global;require('./web/data.js');a.deepEqual(TFT_SEED,d);a.equal(r.length,25);a.equal(new Set(r.map(x=>x.url)).size,25);a.ok(r.every((x,i)=>x.rank===i+1&&x.tipLines.length===3));console.log(d.patch,d.publishedAt)"
```

- PC와 Android는 main의 web 스냅샷을 내려받는다. data/latest.json은 별도로 갱신된다. web/sw.js의 캐시와 새 자산 목록도 확인한다. 네이티브 셸 변경은 웹 자동 패치로 전달되지 않으며 구형 PC 미니창의 20개 제한이 남을 수 있다.
- main에서 desktop/matto/**, app/**, scripts/bundle-web.cjs 또는 빌드 워크플로 수정 시 자동 빌드가 시작될 수 있다. 사용자가 빌드를 요청하지 않은 경우 범위와 트리거를 검토한다. GitHub push 워크플로를 모두 생략하려면 해당 커밋의 [skip ci]가 데이터 갱신까지 건너뛴다는 점도 고려한다. [skip data refresh]는 이 저장소의 데이터 작업만 생략한다.
- 결과를 공유할 때 변경 커밋, 확인한 데이터, 실행하지 않은 테스트와 배포 한계를 구분한다. 팀원이 이어받을 내용은 관련 파일과 남은 문제를 커밋 설명에 기록한다.

## 2026-12-31 상성 배치 검토

- 19.2b 추천 25개에 대응 2가지씩을 넣었다. 각 plans의 좌표는 units 순서에 대응하며 소환물을 포함한다. 0~6이 전방, 21~27이 후방이다. 덱 이름·패치·기물 집합이 달라지면 기존 배치안을 숨긴다. 갱신할 때 기물별 좌표와 공략 링크를 함께 검토한다. mattoScoutingSample에는 동일 조건 수와 그중 목표 성급 이상인 수, 해당 덱이 목표 성급을 갖추고 2위로 마친 로비에서 앞선 계열의 대표 기물을 기록했다. 이 기록은 추천 순위 집계와 별도다.
- 12월 25일 0시 이후 [LoLCHESS](https://lolchess.gg/leaderboards?region=global&mode=ranked) 12월 31일 07:02:45 스냅샷에서 글로벌 상위 10명 참여 7개 서버 랭크 381경기를 ID로 중복 제거해 확인했다. 마지막 경기 시작은 한국 시간 12월 31일 06시 54분이다. 같은 레벨·기물·지정 상징 324건 중 목표 성급 이상은 15건, 이 중 2위는 4건이고 권장 장비까지 전부 일치한 기록은 없었다. 같은 로비 상위 두 계열은 정찰 상대를 고르는 참고 자료로만 사용했다. 라운드 대진·좌표·패인을 알 수 없어 직접 대결 승률이나 확정 약상성으로 표시하지 않는다.
- [TFT Academy](https://tftacademy.com/tierlist/comps)의 12월 30일 유사 조합 위치와 배치 팁, LoLCHESS 스킬, 12월 25~31일 공개 영상의 설명과 확인 가능한 화면을 참고했다. 영상별 링크는 mattoPositionNotes에 있다. 매니저 아리와 재주꾼 베인 트페는 일반 배치 원칙을 적용했다. OP.GG·Tactics.tools의 조합 집계는 대전 위치의 근거에서 제외했다. 뚜빠 영상 설명 중 매니저 아리 관련 주의점은 정찰 참고용이며 영상에 인용된 19.2 수치를 합산하지 않았다.
- 7 비치 팝은 기본 배치와 두 상성 배치에서 유미 상징을 포함한 7명 모두 봉고 또는 우쿨렐레와 인접해야 한다. 2·4열은 반 칸 오른쪽으로 밀리므로 두 악기가 있고 두 줄의 마지막 칸이 비면 1·3열은 7칸, 2·4열은 앞 6칸을 반전한다. 편집한 보드의 끝 칸에 기물이 있으면 기존 7칸 반전을 유지하고 인접 누락을 표시한다.
- 추천 배치를 바꿀 때는 `python scripts/check_positioning.py`로 25개 덱의 기본 배치와 상대별 2안, 좌우 반전까지 검사한다. 원문 배치와 성급은 보존하고 19.2b에서 검토한 기본 위치 조정만 mattoBaseMoves에 둔다. 다음 패치에서는 해당 이동과 검사 기준을 다시 확인한다.
- 그웬은 시작 시 쉬바나를 포함한 전열 여섯을 인접시킨다. [선율의 심장](https://tft.tools/info/traits/da_gwen19_uniquetrait)은 첫 12초 동안 안개 안에 있을 때만 내구력 10%를 준다. 인접 수는 전투 중 실제 적용 수와 다를 수 있다. [이모코어·탱고](https://lolchess.gg/synergies/set19/guide?hl=ko)는 아무무 고립과 트페 옆 단독 파트너를 확인한다. 봉고 하나인 조합도 비치 팝 기물 전원 인접을 확인한다. 매니저 스포트라이트 등 실제 게임에서 정해지는 칸은 고정 좌표로 판정하지 않는다.
- 상성 안내에서는 상대 기물 앞에 ‘상대’를 붙이고 같은 기물이 양쪽에 있으면 ‘아군’과 ‘상대’를 모두 명시한다. 원탱 상대의 후열은 특정 기물로 가정하지 않는다. ‘상대 주 딜러 쪽’은 화면에서 좌우 반전에 맞춰 방향을 표시한다. scripts/check_positioning.py가 첫 배치와 재조정 문구의 기물 이름을 덱 명단과 대조한다.

### 2026-12-31 운영 코치 메뉴 정리

추천덱과 배치툴, PC 미니창은 comp-details.js의 coachView를 공유한다. 덱 운영, 상황 대응, 상성 배치 아래에서 세부 주제를 선택한다. 새 plans 항목도 세 그룹 중 한 곳에 등록한다. 표본, 집계 기준, 비교 통계와 공략 출처는 추천덱 목록 뒤의 deckEvidence에서 덱별로 확인한다. 화면 상단에는 연결 오류 등 즉시 필요한 안내만 남긴다.
