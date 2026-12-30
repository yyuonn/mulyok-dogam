# Design Improvement

2026-12-30 · [개선 계획](../mulyok-dogam-design-improvement-plan.md) · [디자인 문서](../mulyok-dogam-design.md) · [새 전체 화면 시안](../mulyok-dogam-full-design.html) · [화면 촬영 코드](../../tests/capture-screens.mjs)

**G1~G12를 모두 반영하고 로컬 검수를 통과했다. 새 시안의 사용자 확인은 아직 받지 않았고 운영판은 바꾸지 않았다.**

## What changed

- 강조색을 판결 도장, 사건번호, 삭제, 오류에만 남겼다. 기록이 0건인 달은 더 이상 오류처럼 보이지 않는다.
- 선반의 구매·보류 표시를 공통 도장으로 바꿨다. 접수처의 ‘접수 중’은 알약 모양 배지다.
- 투표한 버튼에 밑줄을 더했다. ‘+ 내 고민 올리기’와 ‘지금 마음 적기’는 48px이다.
- 일기 목록의 공책 줄을 항목 사이 구분선으로 바꿨다. 한글은 단어 단위로 줄을 바꾼다.
- 글자 크기, 모서리, 날짜 글꼴, 빈 선반 색, 배경 무늬의 색 토큰을 디자인 문서에 맞췄다.
- 화면 문구, 화면 이동, 저장 형식, AI 전송 항목은 바꾸지 않았다.

## Verification

| 검수 | 결과 |
| --- | --- |
| 자동 테스트, 타입 검사, 운영 빌드 | 46건과 타입 검사, 빌드 통과 |
| 브라우저 회귀 | p1~p7, design, dress, art 통과. p8은 360·390·430px 모의 AI와 429에서 통과 |
| AI를 끈 운영 빌드 | p8 세 가지 폭 통과. AI 설정 숨김, 네 API 403, 글꼴 로드 확인 |
| 전체 화면 | 54개 화면 × 다섯 세계를 360·390·430px에서 검사. axe-core 위반과 가로 넘침 0건 |
| 360×740 재판소 | ‘+ 내 고민 올리기’와 하단 탭 사이 44px. 다섯 세계 동일 |
| 입력란 테두리 대비 | 최저 3.51:1 |

도장의 색과 모양은 다섯 세계에서 구매와 보류가 같은지 계산된 스타일로 비교했다. 실제 스크린 리더 음성과 실제 휴대전화는 확인하지 않았다. [디자인 미리보기](../mulyok-dogam-design-preview.html) 안의 앱 사진은 이번 범위가 아니어서 개선 전 모습이다.

## Reproduction

[P8 검수 기록](2026-12-30-p8-release.md#reproduction)처럼 테스트 도구와 모의 AI 서버를 준비한 뒤 실행한다.

```sh
AUDIT=1 VIEWPORT_WIDTH=360 node tests/capture-screens.mjs
DESIGN_HTML=docs/mulyok-dogam-full-design.html node tests/capture-screens.mjs
```
