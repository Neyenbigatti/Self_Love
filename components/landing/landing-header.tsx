import Image from 'next/image'
import Link from 'next/link'
import { BRAND_NAME } from './constants'

export type LandingAccount = { href: '/dashboard' | '/patient' } | null

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className ?? ''}`}>
      <Image
        src="/brand/logo-mark.png"
        alt=""
        width={29}
        height={42}
        className="h-10 w-auto"
        priority
      />
      <span className="font-serif text-lg font-bold leading-tight">{BRAND_NAME}</span>
    </span>
  )
}

const navLink =
  'inline-flex min-h-11 items-center rounded-md px-1 font-semibold text-foreground outline-none cursor-pointer transition-colors duration-150 hover:text-accent hover:underline hover:underline-offset-4 active:scale-[0.97] motion-reduce:transform-none motion-reduce:transition-none focus-visible:ring-[3px] focus-visible:ring-ring/60'

export function LandingHeader({ account }: { account: LandingAccount }) {
  return (
    <header className="border-b border-brand-warm-border bg-card">
      <div className="mx-auto flex min-h-16 max-w-[1200px] items-center gap-4 px-5">
        <Link
          href="/"
          aria-label={`${BRAND_NAME} — inicio`}
          className="rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <BrandMark />
        </Link>
        <nav aria-label="Principal" className="ml-auto flex items-center gap-4">
          <a href="#catalogo" className={`${navLink} hidden sm:inline-flex`}>
            Tratamientos
          </a>
          {account ? (
            <Link href={account.href} className={navLink}>
              Mi cuenta
            </Link>
          ) : (
            <Link href="/login" className={navLink}>
              Ingresar
            </Link>
          )}
        </nav>
      </div>
    </header>
  )
}
