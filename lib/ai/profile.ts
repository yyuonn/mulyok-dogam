import type { Input, Result } from './contracts'

type Summary = Input<'analysis'>
type Profile = Result<'analysis'>

export function dominantFeeling(input: Summary) {
  return input.feelings
    .map(({ bought, skipped }, index) => ({
      index,
      count: Math.max(bought, skipped),
      total: bought + skipped,
      decision: bought > skipped ? 'bought' : 'skipped',
    }))
    .filter((g) => g.count >= 4 && g.count >= g.total * 0.75)
    .sort((a, b) => b.count - a.count)[0]
}

// Order is the tie breaker. The same rules constrain both server and browser.
export function profile(input: Summary): Profile {
  const total = input.months.reduce((s, n) => s + n, 0)
  const purchases = total - input.skipped
  const top = input.categories.reduce((a, b) => (b.purchases > a.purchases ? b : a))
  const mood = dominantFeeling(input)
  if (input.skipped > purchases && input.skipMonths >= 2)
    return {
      type: '지갑 수호자',
      title: '기다림을 기록하는 사람',
      evidence: 'skipped',
      value: input.skipped,
      observation: '여러 달에 걸쳐 구매보다 보류를 더 자주 선택했어요.',
      action: '최근 보류한 물건이 지금도 필요한지 회고에 남겨 보세요.',
    }
  if (input.considered >= total * 0.6)
    return {
      type: '신중한 탐정',
      title: '고민을 적어 두는 탐정',
      evidence: 'considered',
      value: input.considered,
      observation: '재판에서 고민을 적고 결정한 일기가 전체 기록의 절반을 넘었어요.',
      action: '다음 고민에는 비교할 조건을 먼저 적어 보세요.',
    }
  if (input.positiveUse >= 3)
    return {
      type: '가치 감별사',
      title: '쓰임을 다시 살피는 눈',
      evidence: 'positiveUse',
      value: input.positiveUse,
      observation: '높은 점수를 준 구매에서 잘 쓰고 있다는 회고가 반복됐어요.',
      action: '자주 쓰는 물건의 공통점을 내 기준으로 남겨 보세요.',
    }
  if (input.smallHappy >= 3)
    return {
      type: '소확행 탐험가',
      title: '작은 선택의 발견자',
      evidence: 'smallHappy',
      value: input.smallHappy,
      observation: '기간 내 구매 금액의 중앙값보다 적게 쓴 구매에서 높은 평가가 반복됐어요.',
      action: '기억에 남는 작은 구매의 만족 이유를 적어 보세요.',
    }
  if (mood)
    return {
      type: '감정 여행자',
      title: '마음을 따라 남긴 발자국',
      evidence: 'repeatedChoice',
      value: mood.count,
      observation:
        '같은 감정을 적은 기록에서 ' + (mood.decision === 'bought' ? '구매' : '보류') + ' 선택이 반복됐어요.',
      action: '다음 일기에는 선택 직후의 마음을 덧붙여 보세요.',
    }
  if (top.monthCount >= 2 && top.purchases >= 5 && top.purchases >= purchases * 0.6)
    return {
      type: '취향 수집가',
      title: top.category + '에 눈길이 가는 사람',
      evidence: 'topPurchases',
      value: top.purchases,
      observation: top.category + ' 분야의 구매가 여러 달 이어졌고 전체 구매의 절반을 넘었어요.',
      action: '이 분야에서 다시 고르고 싶은 물건의 조건을 적어 보세요.',
    }
  if (input.distributed && purchases >= 8 && input.categories.filter((c) => c.purchases > 0).length >= 4)
    return {
      type: '균형 조율사',
      title: '고르게 채운 선반',
      evidence: 'purchases',
      value: purchases,
      observation: '여러 분야에 걸쳐 구매했고 지출도 특정 분야에 쏠리지 않았어요.',
      action: '서로 다른 분야에서 만족스러웠던 선택을 비교해 보세요.',
    }
  if (input.uniqueItems >= 10 && input.fields >= 4)
    return {
      type: '호기심 연구원',
      title: '다양한 선택의 탐구자',
      evidence: 'uniqueItems',
      value: input.uniqueItems,
      observation: '여러 분야에서 서로 다른 물건이나 경험을 기록했어요.',
      action: '처음 기록한 분야에서 다음에 확인할 점을 골라 보세요.',
    }
  return {
    type: '근거 부족',
    title: '기록 관찰 중',
    evidence: 'purchases',
    value: purchases,
    observation: '현재 기록만으로는 한 가지 경향을 고르기 어려워요.',
    action: '다음 일기에는 선택한 이유를 함께 적어 보세요.',
  }
}

export function supported(input: Summary, out: Profile) {
  const expected = profile(input)
  if (out.type === '근거 부족') {
    const counts = {
      rated: input.categories.reduce((sum, c) => sum + c.rated, 0),
      purchases: input.categories.reduce((sum, c) => sum + c.purchases, 0),
      skipped: input.skipped,
    }
    return Object.hasOwn(counts, out.evidence) && counts[out.evidence as keyof typeof counts] === out.value
  }
  return expected.type === out.type && expected.evidence === out.evidence && expected.value === out.value
}
