import type { AppData, ArtKey, Category, World, WorldId } from './types'

export const WORLDS: World[] = [
  {
    id: 'court',
    name: '소비 재판소',
    space: '나의 사건 기록실',
    symbol: '-|=|-',
    enter: '소비 재판소로 입장',
    tagline: '물건이 증인으로 출석하는 곳',
    paper: '#FFFAF0',
  },
  {
    id: 'lab',
    name: '물욕 연구소',
    space: '관찰 선반',
    symbol: '|_o_|',
    enter: '물욕 연구소로 입장',
    tagline: '갖고 싶은 마음을 관찰하는 곳',
    paper: '#EDF9F3',
  },
  {
    id: 'village',
    name: '소비 마을',
    space: '우리 집',
    symbol: '/^^\\',
    enter: '소비 마을로 입장',
    tagline: '물건들이 이웃처럼 사는 곳',
    paper: '#FFF7E8',
  },
  {
    id: 'museum',
    name: '욕망 박물관',
    space: '나의 전시실',
    symbol: '|[_]|',
    enter: '욕망 박물관으로 입장',
    tagline: '산 것과 안 산 것을 함께 전시하는 곳',
    paper: '#FCF8F1',
  },
  {
    id: 'inner',
    name: '내면세계',
    space: '마음의 방',
    symbol: '( o )',
    enter: '내면세계로 입장',
    tagline: '고민이 조용히 머무는 곳',
    paper: '#191D38',
  },
]

export const getWorld = (id: WorldId) => WORLDS.find((w) => w.id === id) ?? WORLDS[0]

export const CATEGORIES: Category[] = ['패션', '전자기기', '식비', '취미', '기타']

export const FEELINGS = ['후련해요', '아쉬워요', '아직 고민돼요'] as const

export const AI_KEYWORD: Record<string, string> = { bag: '수납공간' }

export const EXAMPLE_TOUR: {
  title: string
  price: number
  rating: number
  category: Category
  art: ArtKey
  note: string
}[] = [
  {
    title: '작은 가방',
    price: 42000,
    rating: 2,
    category: '패션',
    art: 'bag',
    note: '지갑이랑 휴대폰만 겨우 들어갔어.',
  },
  {
    title: '전시 티켓',
    price: 18000,
    rating: 5,
    category: '취미',
    art: 'ticket',
    note: '친구랑 두 시간이나 보고 왔어.',
  },
]

export function createInitialData(): AppData {
  return {
    version: 1,
    visited: false,
    world: 'museum',
    tieQuipShown: false,
    diaries: [],
    criteria: [],
    trials: [
      {
        id: 'headphone',
        caseNo: '2026-0412',
        title: '무선 헤드폰',
        price: 129000,
        category: '전자기기',
        worry: '통학할 때 지하철 소리가 너무 커. 이어폰이 있어도 하나 더 살까?',
        art: 'headphones',
        lines: [
          { speaker: '지하철', text: '끼이이이이이익' },
          { speaker: '이어폰', text: '이건 저도 좀' },
        ],
        owner: 'other',
        isExample: true,
        baseBuy: 3,
        baseWait: 2,
        myVote: null,
        comments: [
          {
            id: 'c-h1',
            author: '배심원 17',
            text: '매일 한 시간씩 타면 귀가 먼저 지쳐요. 매일 쓸 거면 사도 괜찮아 보여요.',
          },
          {
            id: 'c-h2',
            author: '배심원 23',
            text: '지금 이어폰 노이즈 캔슬링부터 켜 보고, 한 주만 더 버텨 봐요.',
          },
        ],
        decision: null,
        visibility: 'public',
        createdAt: '2026-12-27',
      },
      {
        id: 'exhibition',
        caseNo: '2026-0388',
        title: '사진전 관람권',
        price: 18000,
        category: '취미',
        worry: '시험 끝나고 친구랑 전시 보러 갈까? 18,000원이면 조금 고민돼.',
        art: 'ticket',
        lines: [
          { speaker: '관람권', text: '입장은 한 번입니다' },
          { speaker: '친구', text: '시험은 끝났잖아' },
        ],
        owner: 'other',
        isExample: true,
        baseBuy: 5,
        baseWait: 1,
        myVote: 'buy',
        comments: [{ id: 'c-e1', author: '배심원 4', text: '시험 끝난 기념이면 찬성이에요.' }],
        decision: 'bought',
        review: '친구랑 두 시간이나 보고 왔어.',
        visibility: 'public',
        createdAt: '2026-12-12',
      },
      {
        id: 'bag',
        caseNo: '2026-0420',
        title: '통학 가방',
        price: 68000,
        category: '패션',
        worry: '노트북이랑 텀블러를 같이 넣으면 지금 가방 지퍼가 안 잠겨. 새로 살까?',
        art: 'tumblerBag',
        lines: [
          { speaker: '재판장', text: '증인, 들어가세요.' },
          { speaker: '텀블러', text: '가방 안으로요...?' },
        ],
        owner: 'me',
        isExample: true,
        baseBuy: 2,
        baseWait: 5,
        myVote: null,
        comments: [
          { id: 'c-b1', author: '배심원 8', text: '텀블러도 들어가?' },
          { id: 'c-b2', author: '배심원 31', text: '매장에서 노트북 넣어 보고 정해도 늦지 않아요.' },
          { id: 'c-b3', author: '배심원 2', text: '매일 메는 거면 68,000원도 오래 쓰는 값이에요.' },
        ],
        decision: null,
        visibility: 'friends',
        createdAt: '2026-12-28',
      },
    ],
  }
}
