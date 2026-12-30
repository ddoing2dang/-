# 19.2b 추천 순위 재집계 · 2026년 12월 30일

[변경 전 집계](review-19.2b-1230.md)와 같은 [롤체지지 글로벌 TOP 10](https://lolchess.gg/leaderboards?region=global&mode=ranked) 15시 47분 45초 KST 스냅숏을 사용했다. 세트 19 본서버 랭크의 최근 14일 이내 경기만 확인했다. 원본 경기의 gameVersion은 19.2까지 표기된다. 핫픽스 분리는 경기별 patchVersion이 정확히 19.2b인 기록을 사용했다. 19.2로 표시된 362건은 제외했다. 서버별 배포 시각을 독립 검증한 결과는 아니다.

## 달라진 점

- 이전에는 TOP 10 본인 1,181건 중 647건만 분류했다. 같은 참가 기록에 새 기준을 적용하면 1,009건이 분류된다. 기존 25개 공략을 고정하던 방식은 새 후보를 차단했고, 스미치 필수 조건은 일부 재즈 계열의 저레벨 종료 기록을 빠뜨렸다.
- 순위는 7개 서버의 서로 다른 1,142경기에 참여한 1,739명의 최종 보드 9,136건을 사용했다. 각 등수는 1,142건씩이다. 7,674건을 계열로 분류했고 1,462건은 미분류로 남겼다. 추천에 표시한 계열은 7,555건이고 실제 점수에 쓴 24개 계열은 7,534건이다. 한 경기에서 같은 덱을 여러 명이 플레이할 수 있다. 선택 비율은 전체 참가 기록에서의 비중이다.
- 핵심 기물과 활성 특성을 먼저 보고, 상징 전용 조합은 장착자와 특성 단계를 확인한다. 스미치를 양쪽 기물 목록에서 빼고 공통 기물 4명 이상, 공통 기물 수의 2배를 양쪽 기물 수 합으로 나눈 값이 60% 이상일 때만 분류한다. 최고 유사도가 동률이면 제외한다. 목표 레벨과 목표 성급은 분류 조건이 아니다. [세부 규칙](../scripts/elite.py)
- 현재 공략 41개와 실전에서 확인한 하트스틸 8레벨 파생안 1개를 검토했다. 전용 증강 내역을 확인할 수 없어 세트 중심 증강 덱으로 단정하지 않았다. 일반 하트스틸 아펠리오스는 8레벨 동일 기물·상징 없음 65건을 확인했다. 배치와 장비 조합은 제안이다. 아이오닉 징크스와 펜타킬 모데는 변형 기물도 비교한다. [영상](https://youtu.be/DYL-qhCPFA8)의 등급이나 공략 순서를 가산하지 않았다.
- 10명 이상, 50건 이상인 덱만 순방률 75%와 1위율 25%로 계산한다. 반올림 전 동점이면 평균 등수가 낮은 쪽이 앞선다. 표본이 부족하면 순위 없이 목록 뒤에 두며 일반 조합을 먼저, 같은 조건에서는 표본 수 순으로 보여 준다. TOP 10 본인과 조건별 부분집합은 2명·10건 미만일 때 성적을 숨긴다. 핫덱과 오늘의 픽은 점수와 독립이다.
- 클래식 재즈 진의 스미치 포함 158건은 순방률 75.9%, 미포함 192건은 14.1%다. 9레벨 미만 141건을 포함한 계열 전체 순방률은 42.0%다. 스미치 획득과 높은 등수 사이의 인과관계는 확인할 수 없다. 핵심 기물 확보 전 탈락이나 전환 의도는 판별할 수 없으며 표본은 글로벌 TOP 10이 참여한 경기로 한정된다.

## 추천 25개

덱 이름은 공략 또는 실전 기록 출처로 연결된다. 일치는 레벨·기물·상징 기준이며 좌표·장비·성급까지 같다는 뜻은 아니다. [1~8등별 건수와 미분류 내역](../data/tier-review-set19.json)에서 placements는 1등부터 8등까지 순서다. leaders, belowTarget, withoutSmeech는 중복될 수 있는 부분집합이다.

| 번호 | 기존 | 덱 | 표본 | 일치 | 순방률 | 1위율 | 평균 등수 | 점수 |
|---:|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | 7 | [무법자 키아나 리롤](https://lolchess.gg/builder/guide/97635f91dc0a3eb9a300f92edeb9c4f4894b5f87?type=guide) | 670 | 35 | 61.5% | 17.0% | 3.91 | 50.37 |
| 2 | 3 | [트루 데미지 세나](https://lolchess.gg/builder/guide/e2f6add78fedd1c2b875422d17682a3123e8e699?type=guide) | 169 | 6 | 59.2% | 18.9% | 3.99 | 49.11 |
| 3 | 9 | [고풍 자야](https://lolchess.gg/builder/guide/760131acc99623db568020b660ea72ab513f0cd6?type=guide) | 106 | 13 | 54.7% | 17.9% | 4.09 | 45.52 |
| 4 | 14 | [잭스 세라핀 리롤](https://lolchess.gg/builder/guide/a2aa4a81114c3acf588b6e84dcde154b39f2085d?type=guide) | 647 | 84 | 53.5% | 17.8% | 4.31 | 44.55 |
| 5 | 5 | [펜타킬 모데카이저](https://lolchess.gg/builder/guide/79f437336a235cd68cbaa2f18b76b056d939fa73?type=guide) | 232 | 5 | 53.0% | 18.1% | 4.15 | 44.29 |
| 6 | 10 | [재주꾼 카이사 드레이븐](https://lolchess.gg/builder/guide/f989a09ce99cb24e364e59985261664f0f4e3df2?type=guide) | 610 | 47 | 51.1% | 17.5% | 4.36 | 42.75 |
| 7 | 보류 | [[상징] 비치 팝 유미](https://lolchess.gg/builder/guide/cb74846964161825480c1257f3ab4c60636d91c1?type=guide) | 64 | 6 | 53.1% | 10.9% | 4.27 | 42.58 |
| 8 | 신규 | [아이오닉 징크스](https://lolchess.gg/builder/guide/a75926b6c3357e2930930bdcc049acbfbdfae775?type=guide) | 228 | 6 | 52.2% | 10.5% | 4.46 | 41.78 |
| 9 | 12 | [룰루 애쉬 리롤](https://lolchess.gg/builder/guide/2de13f9d962b7e72eff3ec4b4eeb376eaccc115f?type=guide) | 158 | 13 | 54.4% | 3.8% | 4.38 | 41.77 |
| 10 | 4 | [재즈 케일 스미치](https://lolchess.gg/builder/guide/9ad9e2d8012723a57861af212e2a60c4c2cc03e9?type=guide) | 653 | 45 | 52.8% | 7.2% | 4.41 | 41.42 |
| 11 | 13 | [전쟁기계 베인 그브](https://lolchess.gg/builder/guide/8c5d66f780a4487af72a21708a69467051cdbc4b?type=guide) | 699 | 182 | 52.2% | 8.9% | 4.45 | 41.38 |
| 12 | 보류 | [재주꾼 베인 트페](https://lolchess.gg/builder/guide/ba97be94f9a786f4581bc62bd0a7de286adce965?type=guide) | 116 | 11 | 50.9% | 12.9% | 4.40 | 41.38 |
| 13 | 8 | [학살자 비에고](https://lolchess.gg/builder/guide/66368b098edc5fee606967b3a732007ff37214a8?type=guide) | 88 | 5 | 51.1% | 9.1% | 4.38 | 40.62 |
| 14 | 11 | [알리스타 오로라](https://lolchess.gg/builder/guide/1b68cebd10a7cfffa16ba6a5bd35dd96bc1e80d3?type=guide) | 500 | 165 | 50.8% | 8.8% | 4.59 | 40.30 |
| 15 | 보류 | [신동 말자하](https://lolchess.gg/builder/guide/78372d7b533edbd3278341f09811c4b170a49893?type=guide) | 82 | 6 | 50.0% | 8.5% | 4.63 | 39.63 |
| 16 | 2 | [재즈 아리 스미치](https://lolchess.gg/builder/guide/98271c2420a4a52fb6e8ca2eda01b2a72be2ee62?type=guide) | 859 | 65 | 48.2% | 11.1% | 4.63 | 38.91 |
| 17 | 15 | [K/DA 니코 리롤](https://lolchess.gg/builder/guide/6fb00f0924d25e33ebb14701fc63daa387acaf2d?type=guide) | 62 | 2 | 48.4% | 9.7% | 4.87 | 38.71 |
| 18 | 신규 | [매니저 아리 알룬](https://lolchess.gg/builder/guide/504ce7eb270af402d3c8deb522df0b55d98d407d?type=guide) | 167 | 4 | 46.7% | 11.4% | 4.63 | 37.87 |
| 19 | 보류 | [고밸류 제리](https://lolchess.gg/builder/guide/91a7bcef7ab954f7cdec0cef2fe4b4f6550d7184?type=guide) | 72 | 3 | 44.4% | 18.1% | 4.69 | 37.85 |
| 20 | 보류 | [재즈 자야](https://lolchess.gg/builder/guide/ada999833d67cca8cbfdad98c7101f39f9af5dc4?type=guide) | 65 | 1 | 46.2% | 12.3% | 4.45 | 37.69 |
| 21 | 6 | [재즈 징크스미치](https://lolchess.gg/builder/guide/4dbfd00a2d43b1a52f8af22e0d37229936cd696c?type=guide) | 523 | 71 | 46.7% | 8.2% | 4.64 | 37.05 |
| 22 | 1 | [클래식 재즈 진](https://lolchess.gg/builder/guide/7f017db2aa0dd88beeff0a431af730e368e82f9d?type=guide) | 350 | 34 | 42.0% | 12.6% | 4.76 | 34.64 |
| 23 | 보류 | [하이퍼팝 직스 세라핀](https://lolchess.gg/builder/guide/81777acba188f7df0f5a6bbd3ee5902a2c58b6d2?type=guide) | 64 | 15 | 39.1% | 9.4% | 4.94 | 31.64 |
| 24 | 신규 | [하트스틸 아펠리오스](https://lolchess.gg/leaderboards?region=global&mode=ranked#heartsteel-8) | 350 | 65 | 37.4% | 8.6% | 5.06 | 30.21 |
| 25 | 신규 | [락 베인 파이크](https://lolchess.gg/builder/guide/fe93f034c6162d43ac5753bb254edfcf9c561be0?type=guide) | 21 | 0 | — | — | — | 집계 보류 |

## 표본 부족 계열

락 베인 파이크 21건 · [상징] 7펜타킬 케일 20건 · 95 블라디미르 밸류 18건 · [상징] Heart 아펠리오스 16건 · 재즈 블라디미르 제리 15건 · 6전쟁기계 유미 14건 · 앙코르 이즈리얼 리롤 14건 · 아무무 바드 리롤 12건 · 비에고 드레이븐 4건 · 무법자 그레이브즈 4건 · 6경호대 레나타 2건
