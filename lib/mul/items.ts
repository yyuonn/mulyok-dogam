import type { Category } from './types'

// Picked from the title while drawing, so nothing extra is saved with a record.
// Order matters: 컵케이크 is a cake, 노트북 가방 is a bag, 보드게임 is not a console.
const rules = [
  ['bag', /가방|백팩|에코백|토트백|크로스백/],
  ['headphones', /헤드폰|이어폰|헤드셋|에어팟|버즈/],
  ['cake', /케이크|디저트|빵|쿠키|도넛|마카롱|초콜릿|초코|아이스크림/],
  ['cup', /텀블러|머그|컵|커피|라떼|음료/],
  ['wallet', /지갑/],
  ['shoes', /신발|운동화|구두|스니커즈|샌들|슬리퍼|부츠/],
  ['clothes', /옷|셔츠|니트|코트|자켓|재킷|바지|치마|원피스|후드|패딩|가디건|맨투맨/],
  ['laptop', /노트북|맥북|태블릿|아이패드|모니터|키보드/],
  ['phone', /핸드폰|휴대폰|스마트폰|아이폰|갤럭시/],
  ['camera', /카메라|사진기|필름/],
  ['paint', /그림|물감|붓|색연필|스케치|미술/],
  ['yarn', /뜨개|털실|자수|바느질/],
  ['puzzle', /퍼즐|보드게임|레고/],
  ['game', /게임|닌텐도|플스|플레이스테이션/],
  ['ticket', /티켓|전시|관람|영화|공연|콘서트|뮤지컬|입장권/],
  ['book', /소설|만화|잡지|도서|문제집|다이어리|(^|\s)책(\s|$)/],
  ['plant', /화분|식물|꽃|다육/],
  ['umbrella', /우산|양산/],
  ['makeup', /화장품|립스틱|틴트|쿠션|향수|로션/],
  ['meal', /도시락|점심|저녁|식사|치킨|피자|떡볶이|라면|밥/],
] as const

export type ItemKind = (typeof rules)[number][0] | 'box'

const fallback: Record<Category, ItemKind> = {
  패션: 'clothes',
  전자기기: 'laptop',
  식비: 'meal',
  취미: 'puzzle',
  기타: 'box',
}

export function itemFor(title: string, category: Category): ItemKind {
  return rules.find(([, words]) => words.test(title))?.[0] ?? fallback[category]
}
