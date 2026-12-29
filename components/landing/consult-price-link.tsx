import { cn } from '@/lib/utils'
import { consultAriaLabel, consultUrl } from '@/lib/landing/consult'

/** "Consultar precio" WhatsApp link for treatments without a price. */
export function ConsultPriceLink({
  treatmentName,
  className,
}: {
  treatmentName: string
  className?: string
}) {
  return (
    <a
      href={consultUrl(treatmentName)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={consultAriaLabel(treatmentName)}
      className={cn(
        'inline-flex min-h-10 items-center justify-center rounded-full border border-brand-sage-btn px-4 py-1.5 text-sm font-semibold text-brand-sage-btn cursor-pointer transition-[color,background-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:bg-brand-sage-btn hover:text-white hover:shadow-md active:translate-y-0 active:scale-[0.97] motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-sage-btn dark:border-brand-sage-dark dark:text-foreground dark:hover:bg-brand-sage-btn',
        className,
      )}
    >
      Consultar precio
    </a>
  )
}
