'use client'

import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { ASCII } from '@/lib/mul/ascii'
import type { ArtKey } from '@/lib/mul/types'
import { cn } from '@/lib/utils'

const artSizes = {
  xs: 'text-[9px]',
  sm: 'text-[11px]',
  md: 'text-[13px]',
  lg: 'text-[15px] min-[380px]:text-[16px]',
}

export function AsciiArt({
  art,
  size = 'md',
  className,
}: {
  art: ArtKey
  size?: keyof typeof artSizes
  className?: string
}) {
  return (
    <pre
      aria-hidden="true"
      className={cn('m-0 font-mono leading-[1.2] whitespace-pre select-none', artSizes[size], className)}
      style={{ letterSpacing: 0 }}
    >
      {ASCII[art]}
    </pre>
  )
}

type Variant = 'primary' | 'outline' | 'quiet' | 'seal'

const variants: Record<Variant, string> = {
  primary: 'border-2 border-primary bg-primary text-primary-foreground hover:bg-primary/90',
  outline: 'border-2 border-foreground bg-background text-foreground hover:bg-muted',
  quiet: 'min-h-11 px-1 text-primary underline decoration-1 underline-offset-4 hover:decoration-2',
  seal: 'border-2 border-accent bg-background text-accent hover:bg-muted',
}

export function PaperButton({
  variant = 'primary',
  block,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; block?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'inline-flex min-h-12 items-center justify-center gap-2 px-4 text-base font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45',
        variants[variant],
        block && 'w-full',
        className,
      )}
    />
  )
}

export function Field({
  id,
  label,
  hint,
  error,
  optional,
  children,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  optional?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
        {optional && <span className="ml-1 font-normal text-muted-foreground">(선택)</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm leading-relaxed text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-bold text-accent">
          {error}
        </p>
      )}
    </div>
  )
}

export const inputClass =
  'min-h-12 w-full border-0 border-b-2 border-foreground/60 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground/80 focus:border-primary aria-[invalid=true]:border-accent disabled:opacity-60'

export const textareaClass =
  'ruled min-h-28 w-full resize-y border border-border bg-transparent px-3 py-1 text-base leading-8 outline-none placeholder:text-muted-foreground/80 focus:border-primary aria-[invalid=true]:border-accent'

export function ChoiceGroup<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  error,
  hideLegend,
}: {
  legend: string
  name: string
  options: { value: T; label: string }[]
  value: T | ''
  onChange: (v: T) => void
  error?: string
  hideLegend?: boolean
}) {
  return (
    <fieldset className="flex min-w-0 flex-col" aria-describedby={error ? `${name}-error` : undefined}>
      <legend className={cn('mb-2 text-sm font-bold', hideLegend && 'sr-only')}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const active = value === o.value
          return (
            <label
              key={o.value}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center justify-center border px-3.5 text-[15px] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
                active
                  ? 'border-foreground bg-foreground font-bold text-background'
                  : 'border-border bg-background text-foreground hover:border-foreground',
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={active}
                onChange={() => onChange(o.value)}
                className="sr-only"
              />
              {o.label}
            </label>
          )
        })}
      </div>
      {error && (
        <p id={`${name}-error`} role="alert" className="mt-1.5 text-sm font-bold text-accent">
          {error}
        </p>
      )}
    </fieldset>
  )
}

export function Switch({
  id,
  label,
  checked,
  onChange,
  disabled,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className={cn('text-sm', disabled ? 'text-muted-foreground' : 'text-foreground')}>
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="group inline-flex h-11 w-14 shrink-0 items-center justify-center focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45"
      >
        <span
          className={cn(
            'relative h-6 w-11 border-2 transition-colors',
            checked ? 'border-primary bg-primary' : 'border-foreground/70 bg-background',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 left-0.5 size-4 transition-transform motion-reduce:transition-none',
              checked ? 'translate-x-5 bg-primary-foreground' : 'bg-foreground/70',
            )}
          />
        </span>
      </button>
    </div>
  )
}

export function Stamp({
  children,
  animate,
  large,
  className,
}: {
  children: ReactNode
  animate?: boolean
  large?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex -rotate-6 items-center border-[3px] border-double border-accent font-black tracking-[0.2em] text-accent',
        large ? 'px-5 py-2 text-3xl' : 'px-2 py-0.5 text-xs',
        animate && 'animate-stamp',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function ExampleTag({ children = '예시 재판' }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center border border-foreground/50 px-1.5 py-0.5 text-xs font-bold text-muted-foreground">
      {children}
    </span>
  )
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-2xl font-black text-balance">{children}</h2>
      {sub && <p className="text-sm leading-relaxed text-pretty text-muted-foreground">{sub}</p>}
    </div>
  )
}

export function Transcript({ lines, className }: { lines: { speaker: string; text: string }[]; className?: string }) {
  if (!lines.length) return null
  return (
    <dl className={cn('grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[15px]', className)}>
      {lines.map((l) => (
        <div key={l.speaker} className="contents">
          <dt className="text-right text-sm font-bold text-muted-foreground">{l.speaker}</dt>
          <dd className="font-medium">{l.text}</dd>
        </div>
      ))}
    </dl>
  )
}
