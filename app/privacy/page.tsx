import type { Metadata } from 'next'

export const metadata: Metadata = { title: '개인정보 처리방침 · 물욕도감' }

const sections: [string, string[]][] = [
  [
    '저장하는 정보',
    [
      '로그인: 구글이나 카카오가 정한 회원 번호, 가입한 시각, 로그인 유지 정보. 이름, 이메일, 사진은 요청하지 않아요.',
      '직접 공개한 글: 고민의 상품명, 가격, 분야, 내용, 증거로 고른 일기 문장, 결정과 투표, 의견, 신고, 방명록 글, 작성 시각.',
      '글 주인 확인: 브라우저나 계정을 구분하는 값을 알아볼 수 없게 바꾼 값.',
      'AI 사용 횟수: 날짜와 횟수, 브라우저를 구분하는 값을 알아볼 수 없게 바꾼 값.',
    ],
  ],
  [
    '저장하지 않는 정보',
    ['공개하지 않은 재판, 쓰다 만 글, 증거로 고르지 않은 일기 내용, 도감, 내 기준은 쓰고 있는 브라우저에만 저장되고 서버로 보내지 않아요. 단, AI 기능을 직접 요청하면 화면에서 확인한 내용이 Google Gemini로 전송돼요.'],
  ],
  ['쓰는 이유', ['같은 사람이 쓴 글인지 확인하고, 직접 지울 수 있게 하고, 중복 투표와 도배를 막기 위해서만 써요. 광고에는 쓰지 않아요.']],
  [
    '보관 기간',
    [
      '로그인 정보: 탈퇴할 때까지. 로그인은 30일 동안 유지돼요.',
      '공개한 고민과 투표, 의견: 직접 지우거나 탈퇴할 때까지.',
      '방명록 글: 운영자가 지울 때까지. 누가 썼는지 저장하지 않아서 탈퇴해도 함께 지워지지 않아요.',
      'AI 사용 횟수: 7일이 지나면 다음 AI 요청 때 지워요.',
    ],
  ],
  [
    '이용하는 외부 서비스',
    [
      'Vercel(미국): 앱 운영과 방문 통계, 접속 기록.',
      'Neon(미국): 위에 적은 정보의 저장.',
      'Kakao(한국): 로그인 확인.',
      'Google(미국): 로그인 확인, 직접 요청한 AI 응답. Gemini 무료 서비스에 보낸 내용은 제품 개선에 쓰이거나 사람이 검토할 수 있어요.',
    ],
  ],
  [
    '내 권리',
    [
      '공개한 고민과 의견은 앱에서 직접 지울 수 있어요.',
      '설정 → 로그인 → 회원 탈퇴를 누르면 로그인 정보와 계정으로 공개한 고민, 투표, 의견을 바로 삭제해요.',
      '카카오에 남은 연결은 카카오계정의 ‘연결된 서비스 관리’에서 끊을 수 있어요.',
      '로그인은 만 14세 이상만 할 수 있어요. AI 기능은 만 18세 이상만 쓸 수 있어요.',
    ],
  ],
]

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col gap-6 bg-background px-5 py-8 text-foreground break-keep">
      <a href="/" className="inline-flex min-h-11 items-center self-start font-bold text-primary underline underline-offset-4">
        물욕도감으로 돌아가기
      </a>
      <h1 className="text-2xl font-black">개인정보 처리방침</h1>
      <p className="text-sm text-muted-foreground">2026년 12월 30일부터 적용</p>
      {sections.map(([title, lines]) => (
        <section key={title} className="flex flex-col gap-2">
          <h2 className="text-lg font-black">{title}</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-relaxed">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-black">문의</h2>
        <p className="text-[15px] leading-relaxed">
          <a
            href="https://github.com/yyuonn/mulyok-dogam/issues"
            className="font-bold text-primary underline underline-offset-4"
          >
            물욕도감 GitHub
          </a>
          에 남겨 주세요. 누구나 볼 수 있는 곳이니 개인정보는 적지 마세요.
        </p>
      </section>
    </main>
  )
}
