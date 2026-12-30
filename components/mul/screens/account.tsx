'use client'

import { useCallback, useEffect, useState } from 'react'
import { closeAccount, finishLink, loadAccount, logout, startLogin } from '@/lib/auth/client'
import type { Provider } from '@/lib/auth/server'
import { useMul } from '@/lib/mul/store'
import { PaperButton, Switch } from '../primitives'

type Status = 'loading' | Provider | 'out' | 'failed'

const NAMES = { google: '구글', kakao: '카카오' }

export function AccountScreen({ result }: { result?: 'done' | 'failed' }) {
  const [status, setStatus] = useState<Status>('loading')
  const [unlinked, setUnlinked] = useState(false)
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setStatus('loading')
    const next = await loadAccount()
    if (next !== 'out' && next !== 'failed') setUnlinked(!(await finishLink()))
    setStatus(next)
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="flex flex-col gap-6 break-keep">
      {result === 'failed' && status === 'out' && !notice && (
        <p role="alert" className="font-bold text-accent">
          로그인하지 못했어요. 다시 눌러 주세요.
        </p>
      )}
      {notice && (
        <p role="status" className="font-bold">
          {notice}
        </p>
      )}
      {status === 'loading' && <p className="text-[15px] text-muted-foreground">확인하는 중이에요.</p>}
      {status === 'failed' && (
        <div className="flex flex-col items-start">
          <p role="alert">로그인 상태를 확인하지 못했어요.</p>
          <PaperButton variant="quiet" className="px-0" onClick={() => void load()}>
            다시 확인하기
          </PaperButton>
        </div>
      )}
      {status === 'out' && <LoggedOut />}
      {(status === 'google' || status === 'kakao') && (
        <LoggedIn
          provider={status}
          unlinked={unlinked}
          onRetry={() => void load()}
          onLeft={(text) => {
            setNotice(text)
            setStatus('out')
          }}
        />
      )}
      <p className="border-t border-border pt-4 text-sm">
        <a href="/privacy" className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4">
          개인정보 처리방침
        </a>
      </p>
    </div>
  )
}

function LoggedOut() {
  const { login: offered } = useMul()
  const [agreed, setAgreed] = useState(false)
  const [link, setLink] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [inApp, setInApp] = useState(false)
  // Google refuses to show its login page inside other apps' built-in browsers.
  useEffect(() => setInApp(/KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(|Line\//i.test(navigator.userAgent)), [])

  async function login(provider: Provider) {
    if (sending) return
    if (!agreed) return setError('만 14세 이상인지 확인하고 동의해 주세요.')
    setSending(true)
    setError('')
    if (!(await startLogin(provider, link))) {
      setSending(false)
      setError('로그인을 시작하지 못했어요. 잠시 뒤에 다시 눌러 주세요.')
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl leading-tight font-black">어느 기기에서든 내 글을 관리해요</h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          로그인하면 공개한 고민과 투표, 의견을 다른 기기에서도 확인하고 지울 수 있어요. 로그인하지 않아도 모든 기능을 쓸 수
          있어요.
        </p>
      </div>
      <ul className="flex list-disc flex-col gap-1 rounded-2xl bg-muted py-3 pr-4 pl-8 text-[15px] leading-relaxed">
        <li>이름, 이메일, 사진은 받지 않아요.</li>
        <li>다른 사람에게는 지금처럼 ‘익명’으로 보여요.</li>
        <li>내 재판, 일기, 도감 기록은 계속 이 브라우저에만 저장돼요.</li>
      </ul>
      {inApp && offered.includes('google') && (
        <p className="rounded-2xl border border-border px-4 py-3 text-[15px] font-bold">
          이 앱 안에서는 구글 로그인이 안 될 수 있어요. {offered.includes('kakao') && '카카오로 로그인하거나, '}메뉴에서 ‘다른
          브라우저로 열기’를 눌러 크롬이나 사파리에서 열어 주세요.
        </p>
      )}
      <Switch id="login-link" label="이 브라우저에서 올린 글을 내 계정으로 옮기기" checked={link} onChange={setLink} />
      <label className="flex min-h-11 items-center gap-3 text-[15px]">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => {
            setAgreed(e.target.checked)
            setError('')
          }}
          className="size-5 shrink-0 accent-primary"
        />
        만 14세 이상이고 개인정보 처리방침에 동의해요.
      </label>
      {offered.includes('kakao') && (
        // Kakao allows only its own colours, symbol and wording, so this is its official button image.
        <button
          type="button"
          disabled={sending}
          onClick={() => void login('kakao')}
          className="rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-60"
        >
          <img src="/kakao-login.png" alt="카카오 로그인" width={600} height={90} className="h-auto w-full" />
        </button>
      )}
      {offered.includes('google') && (
        <PaperButton block disabled={sending} onClick={() => void login('google')}>
          구글로 로그인
        </PaperButton>
      )}
      {sending && (
        <p role="status" className="text-sm">
          로그인 화면으로 이동하는 중이에요.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm font-bold text-accent">
          {error}
        </p>
      )}
    </section>
  )
}

function LoggedIn({
  provider,
  unlinked,
  onRetry,
  onLeft,
}: {
  provider: Provider
  unlinked: boolean
  onRetry: () => void
  onLeft: (notice: string) => void
}) {
  const [asking, setAsking] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  async function leave(work: () => Promise<boolean>, done: string, failed: string) {
    if (sending) return
    setSending(true)
    setError('')
    const ok = await work()
    setSending(false)
    if (ok) onLeft(done)
    else setError(failed)
  }

  return (
    <section className="flex flex-col items-start gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl leading-tight font-black">{NAMES[provider]} 계정으로 로그인했어요</h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          {`재판소의 ‘모두의 고민’에서 내 고민과 의견을 지울 수 있어요. 다른 기기에서도 ${NAMES[provider]}로 로그인하면 돼요.`}
        </p>
      </div>
      {unlinked && (
        <div className="w-full rounded-2xl bg-muted px-4 py-3">
          <p role="alert" className="font-bold">
            이 브라우저에서 올린 글을 아직 옮기지 못했어요.
          </p>
          <PaperButton variant="quiet" className="px-0" onClick={onRetry}>
            다시 옮기기
          </PaperButton>
        </div>
      )}
      <PaperButton
        variant="outline"
        disabled={sending}
        onClick={() => void leave(logout, '로그아웃했어요.', '로그아웃하지 못했어요. 잠시 뒤에 다시 눌러 주세요.')}
      >
        로그아웃
      </PaperButton>
      {asking ? (
        <div role="alertdialog" aria-labelledby="leave-q" className="flex w-full flex-col gap-3 rounded-2xl border border-accent bg-card p-4">
          <p id="leave-q" className="font-bold">
            탈퇴하면 이 계정으로 공개한 고민과 투표, 의견이 모두 삭제돼요. 되돌릴 수 없어요.
          </p>
          <p className="text-sm">이 브라우저에 저장된 재판과 일기, 도감은 그대로 남아요.</p>
          <div className="grid grid-cols-2 gap-2">
            <PaperButton variant="outline" onClick={() => setAsking(false)}>
              취소
            </PaperButton>
            <PaperButton
              disabled={sending}
              className="border-accent bg-accent text-accent-foreground hover:bg-accent/90"
              onClick={() => void leave(closeAccount, '탈퇴했어요.', '탈퇴하지 못했어요. 잠시 뒤에 다시 눌러 주세요.')}
            >
              탈퇴하기
            </PaperButton>
          </div>
        </div>
      ) : (
        <PaperButton variant="quiet" className="px-0 text-accent" onClick={() => setAsking(true)}>
          회원 탈퇴
        </PaperButton>
      )}
      {error && (
        <p role="alert" className="text-sm font-bold text-accent">
          {error}
        </p>
      )}
    </section>
  )
}
