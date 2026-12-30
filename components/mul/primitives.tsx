'use client'

import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Variant = 'primary' | 'outline' | 'quiet' | 'seal'

const variants: Record<Variant, string> = {
  primary: 'rounded-xl border-2 border-primary bg-primary text-primary-foreground hover:bg-primary/90',
  outline: 'rounded-xl border border-primary bg-card text-primary hover:bg-muted',
  quiet: 'min-h-11 px-1 text-primary underline decoration-1 underline-offset-4 hover:decoration-2',
  seal: 'rounded-xl border-2 border-accent bg-background text-accent hover:bg-muted',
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
  'min-h-12 w-full rounded-xl border border-input bg-card px-3 text-base outline-none placeholder:text-muted-foreground/80 focus:border-primary aria-[invalid=true]:border-accent disabled:opacity-60'

export const textareaClass =
  'ruled min-h-28 w-full resize-y rounded-xl border border-input bg-card px-3 py-1 text-base leading-8 outline-none placeholder:text-muted-foreground/80 focus:border-primary aria-[invalid=true]:border-accent'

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
      <div className={options.length === 2 ? 'grid grid-cols-2 gap-2' : 'flex flex-wrap gap-2'}>
        {options.map((o) => {
          const active = value === o.value
          return (
            <label
              key={o.value}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border px-3.5 text-[15px] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring',
                active
                  ? 'border-primary bg-primary font-bold text-primary-foreground underline underline-offset-4'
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
            'relative h-6 w-11 rounded-full border-2 transition-colors',
            checked ? 'border-primary bg-primary' : 'border-foreground/70 bg-background',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 left-0.5 size-4 rounded-full transition-transform motion-reduce:transition-none',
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
    <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-primary">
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
