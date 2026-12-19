import type { ButtonHTMLAttributes, ReactNode } from 'react'

export function LogoFilaOptique({
  onClick,
  className = '',
  version = 'couleur',
}: {
  onClick?: () => void
  className?: string
  version?: 'couleur' | 'blanc'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Fila Optique - Retour en haut de page"
      className={`relative flex h-[44px] w-[158px] shrink-0 cursor-pointer items-center rounded-[8px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5a059] ${className}`}
    >
      <img
        src={
          version === 'blanc'
            ? '/assets/logo-fila-optique-blanc.png'
            : '/assets/logo-fila-optique.png'
        }
        alt="Fila Optique"
        width={158}
        height={44}
        className="h-[44px] w-[158px] object-contain"
      />
    </button>
  )
}

export function SignatureFilDor({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center ${className}`}
    >
      <img
        src="/assets/petites-lunettes.svg"
        alt=""
        className="block shrink-0"
      />
    </div>
  )
}

export function BadgeEnStock({ label = 'En stock' }: { label?: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-[6px] rounded-[999px] bg-[#e1e8e4] px-[12px] py-[4px]">
      <span aria-hidden="true" className="size-[7px] shrink-0 rounded-full bg-[#34d399]" />
      <span className="font-sans text-[13px] font-semibold leading-[1.4] text-[#1b2a4a] whitespace-nowrap">
        {label}
      </span>
    </span>
  )
}

export function BadgeSurCommande({ label = 'Sur commande' }: { label?: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-[6px] rounded-[999px] border border-[#c5a059] bg-[#fbf7ee] px-[10px] py-[4px]">
      <img
        src="/assets/badge-point-commande.svg"
        alt=""
        aria-hidden="true"
        className="block shrink-0"
      />
      <span className="font-sans text-[13px] font-semibold leading-[1.4] text-[#7a5c1e] whitespace-nowrap">
        {label}
      </span>
    </span>
  )
}

export function BadgeStockLimite({ count }: { count: number }) {
  const label = count <= 1 ? 'Il reste 1 article' : `Il reste ${count} articles`
  return (
    <span className="inline-flex shrink-0 items-center gap-[6px] rounded-[999px] border border-[#fed7aa] bg-[#fff3e6] px-[10px] py-[4px]">
      <span aria-hidden="true" className="size-[7px] shrink-0 rounded-full bg-[#ea580c]" />
      <span className="font-sans text-[12.5px] font-semibold leading-[1.4] text-[#9a3412] whitespace-nowrap">
        {label}
      </span>
    </span>
  )
}

export function BadgeDisponibilite({
  inStock,
  stockCount,
  detailed = false,
}: {
  inStock: boolean
  stockCount?: number
  detailed?: boolean
}) {
  if (!inStock || stockCount === 0) {
    return <BadgeSurCommande />
  }
  if (typeof stockCount === 'number' && stockCount > 0 && stockCount <= 4) {
    return <BadgeStockLimite count={stockCount} />
  }
  if (typeof stockCount === 'number' && stockCount >= 5) {
    return (
      <BadgeEnStock
        label={detailed ? `En stock (${stockCount} articles)` : `En stock (${stockCount})`}
      />
    )
  }
  return <BadgeEnStock />
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
}

export function BoutonPrimaire({
  children,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex h-[48px] shrink-0 cursor-pointer items-center justify-center rounded-[12px] bg-[#c5a059] px-[24px] font-sans text-[16px] font-bold leading-[1.2] text-[#1b2a4a] whitespace-nowrap shadow-[0px_4px_6px_rgba(27,42,74,0.18)] transition-all duration-150 hover:brightness-95 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5a059] ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function BoutonPrincipal({
  children,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      data-btn-primary="true"
      className={`inline-flex h-[48px] shrink-0 cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15.5px] font-semibold leading-[1.2] text-white whitespace-nowrap shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-all duration-150 hover:bg-[#111c33] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5a059] ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function BoutonSecondaire({
  children,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      data-btn-secondary="true"
      className={`inline-flex h-[48px] shrink-0 cursor-pointer items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[24px] font-sans text-[15.5px] font-semibold leading-[1.2] text-[#1b2a4a] whitespace-nowrap transition-all duration-150 hover:bg-[#eef2f6] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5a059] ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export function PastilleIcone({ src, alt }: { src: string; alt: string }) {
  return (
    <span
      data-pastille-icone="true"
      className="flex size-[36px] shrink-0 items-center justify-center rounded-[999px] bg-[#e1e8e4]"
    >
      <img src={src} alt={alt} className="block shrink-0" />
    </span>
  )
}
