import { WHATSAPP_URL } from '../data/accueilData'

export type MobileActiveTab = 'accueil' | 'catalogue' | 'panier' | 'aide'

interface MobileHeaderBarProps {
  isHome: boolean
  pageTitle?: string
  cartCount: number
  searchOpen: boolean
  isDark: boolean
  onToggleTheme: () => void
  onToggleSearch: () => void
  onOpenMenu: () => void
  onBack: () => void
  onGoHome: () => void
  onOpenCart: () => void
}

export function MobileHeaderBar({
  isHome,
  pageTitle,
  cartCount,
  searchOpen,
  isDark,
  onToggleTheme,
  onToggleSearch,
  onOpenMenu,
  onBack,
  onGoHome,
  onOpenCart,
}: MobileHeaderBarProps) {
  return (
    <div className="w-full border-b border-[#eceef2] bg-white lg:hidden">
      <div className="flex h-[58px] items-center justify-between gap-[12px] px-[16px]">
        {isHome ? (
          <>
            <div className="flex items-center gap-[10px]">
              <button
                type="button"
                onClick={onOpenMenu}
                aria-label="Ouvrir le menu"
                className="flex size-[40px] cursor-pointer items-center justify-center rounded-full text-[#1b2a4a] transition-colors active:bg-[#f3ecde]"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 7h16M4 12h16M4 17h16"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                onClick={onGoHome}
                aria-label="Fila Optique - Accueil"
                className="flex cursor-pointer items-center"
              >
                <img
                  src={isDark ? '/assets/logo-fila-optique-blanc.png' : '/assets/logo-fila-optique.png'}
                  alt="Fila Optique"
                  width={126}
                  height={35}
                  className="h-[35px] w-[126px] object-contain"
                />
              </button>
            </div>

            <div className="flex items-center gap-[6px]">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Passer en mode clair' : 'Passer en mode sombre'}
                title={isDark ? 'Mode clair' : 'Mode sombre'}
                className={`flex size-[36px] cursor-pointer items-center justify-center rounded-full border transition-all ${
                  isDark
                    ? 'border-[#c5a059] bg-[#162238] text-[#e3c683]'
                    : 'border-transparent text-[#1b2a4a] active:bg-[#f8f9fa]'
                }`}
              >
                {isDark ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="4.5" stroke="#E3C683" strokeWidth="2" />
                    <path
                      d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
                      stroke="#E3C683"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.8 6.8 0 0 0 9.8 9.8Z"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
              <button
                type="button"
                onClick={onToggleSearch}
                aria-label="Rechercher une monture"
                className={`flex size-[38px] cursor-pointer items-center justify-center rounded-full transition-colors ${
                  searchOpen
                    ? 'bg-[#f3ecde] text-[#8e6e30]'
                    : isDark
                      ? 'text-white active:bg-[#1e293b]'
                      : 'text-[#1b2a4a] active:bg-[#f8f9fa]'
                }`}
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
                  <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.9" />
                  <path
                    d="m20 20-3.5-3.5"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Mon panier (${cartCount})`}
                className={`relative flex size-[38px] cursor-pointer items-center justify-center rounded-full transition-colors ${
                  isDark ? 'text-[#e3c683]' : 'text-[#1b2a4a] active:bg-[#f8f9fa]'
                }`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M3 4h2.2l1.8 9.2a1.8 1.8 0 0 0 1.8 1.5h8.7a1.8 1.8 0 0 0 1.7-1.3L21 7H6.2"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="9.5" cy="19.5" r="1.5" fill="currentColor" />
                  <circle cx="17.5" cy="19.5" r="1.5" fill="currentColor" />
                </svg>
                {cartCount > 0 && (
                  <span className="absolute top-[2px] right-[1px] flex min-w-[18px] items-center justify-center rounded-full bg-[#c5a059] px-[4px] font-sans text-[11px] font-bold leading-[18px] text-[#0f172a]">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-[8px]">
              <button
                type="button"
                onClick={onBack}
                aria-label="Retour"
                className="flex size-[38px] shrink-0 cursor-pointer items-center justify-center rounded-full text-[#1b2a4a] transition-colors active:bg-[#f3ecde]"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path
                    d="m15 18-6-6 6-6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <span className="truncate font-serif text-[22px] font-semibold leading-none text-[#1b2a4a]">
                {pageTitle ?? 'Fila Optique'}
              </span>
            </div>

            <div className="flex items-center gap-[6px]">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Passer en mode clair' : 'Passer en mode sombre'}
                className={`flex size-[34px] cursor-pointer items-center justify-center rounded-full border transition-all ${
                  isDark
                    ? 'border-[#c5a059] bg-[#162238] text-[#e3c683]'
                    : 'border-transparent text-[#1b2a4a] active:bg-[#f8f9fa]'
                }`}
              >
                {isDark ? (
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="4.5" stroke="#E3C683" strokeWidth="2" />
                    <path
                      d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
                      stroke="#E3C683"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.8 6.8 0 0 0 9.8 9.8Z"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
              <button
                type="button"
                onClick={onToggleSearch}
                aria-label="Rechercher"
                className={`flex size-[36px] cursor-pointer items-center justify-center rounded-full transition-colors ${
                  isDark ? 'text-white' : 'text-[#1b2a4a] active:bg-[#f8f9fa]'
                }`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.9" />
                  <path
                    d="m20 20-3.5-3.5"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Panier (${cartCount})`}
                className={`relative flex size-[36px] cursor-pointer items-center justify-center rounded-full transition-colors ${
                  isDark ? 'text-[#e3c683]' : 'text-[#1b2a4a] active:bg-[#f8f9fa]'
                }`}
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M3 4h2.2l1.8 9.2a1.8 1.8 0 0 0 1.8 1.5h8.7a1.8 1.8 0 0 0 1.7-1.3L21 7H6.2"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="9.5" cy="19.5" r="1.5" fill="currentColor" />
                  <circle cx="17.5" cy="19.5" r="1.5" fill="currentColor" />
                </svg>
                {cartCount > 0 && (
                  <span className="absolute top-[2px] right-[1px] flex min-w-[17px] items-center justify-center rounded-full bg-[#c5a059] px-[4px] font-sans text-[11px] font-bold leading-[17px] text-[#0f172a]">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

interface MobileDrawerProps {
  open: boolean
  onClose: () => void
  onNavigateFemme: () => void
  onNavigateHomme: () => void
  onNavigateVue: () => void
  onNavigateTryOn: () => void
  onNavigatePrescription: () => void
  onNavigateGuide: () => void
  onNavigateCallback: () => void
  onOpenTrackOrder: () => void
  onOpenBoutique: () => void
  onOpenEquipe: () => void
}

export function MobileMenuDrawer({
  open,
  onClose,
  onNavigateFemme,
  onNavigateHomme,
  onNavigateVue,
  onNavigateTryOn,
  onNavigatePrescription,
  onNavigateGuide,
  onNavigateCallback,
  onOpenTrackOrder,
  onOpenBoutique,
  onOpenEquipe,
}: MobileDrawerProps) {
  if (!open) return null

  const run = (fn: () => void) => {
    onClose()
    fn()
  }

  return (
    <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu Fila Optique">
      <div className="fixed inset-0 bg-[#0f172a]/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 flex h-full w-[min(310px,84vw)] flex-col justify-between bg-white px-[20px] py-[22px] shadow-2xl">
        <div className="overflow-y-auto">
          <div className="flex items-center justify-between border-b border-[#f3ecde] pb-[16px]">
            <img
              src="/assets/logo-fila-optique.png"
              alt="Fila Optique"
              className="h-[36px] w-auto object-contain"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le menu"
              className="flex size-[36px] cursor-pointer items-center justify-center rounded-full border border-[#d1d4db]/70 bg-[#f8f9fa] text-[#49556e]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M18 6 6 18M6 6l12 12"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          <div className="mt-[18px] space-y-[4px]">
            <p className="px-[10px] pb-[4px] font-sans text-[12px] font-semibold text-[#8e6e30]">
              Collections
            </p>
            {[
              { label: 'Lunettes Femme', action: onNavigateFemme },
              { label: 'Lunettes Homme', action: onNavigateHomme },
              { label: 'Lunettes de vue', action: onNavigateVue },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => run(item.action)}
                className="flex w-full cursor-pointer items-center justify-between rounded-[12px] px-[12px] py-[12px] text-left font-sans text-[15px] font-semibold text-[#1b2a4a] active:bg-[#faf8f4]"
              >
                <span>{item.label}</span>
                <span className="text-[#8e6e30]">&gt;</span>
              </button>
            ))}
          </div>

          <div className="mt-[18px] space-y-[4px] border-t border-[#f3ecde] pt-[16px]">
            <p className="px-[10px] pb-[4px] font-sans text-[12px] font-semibold text-[#8e6e30]">
              Services boutique
            </p>
            {[
              { label: 'Essayer avec ma photo', action: onNavigateTryOn },
              { label: 'Envoyer mon ordonnance', action: onNavigatePrescription },
              { label: 'Suivre ma commande', action: onOpenTrackOrder },
              { label: 'Guide des verres', action: onNavigateGuide },
              { label: 'Être rappelé par un opticien', action: onNavigateCallback },
              { label: 'Notre boutique à Pikine', action: onOpenBoutique },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => run(item.action)}
                className="flex w-full cursor-pointer items-center justify-between rounded-[12px] px-[12px] py-[11px] text-left font-sans text-[14.5px] font-medium text-[#1b2a4a] active:bg-[#faf8f4]"
              >
                <span>{item.label}</span>
                <span className="text-[#7a8396]">&gt;</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-[10px] border-t border-[#f3ecde] pt-[14px]">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="flex h-[44px] w-full items-center justify-center gap-[8px] rounded-[12px] bg-[#6b8e78] font-sans text-[14px] font-semibold text-white"
          >
            Écrire sur WhatsApp
          </a>
          <button
            type="button"
            onClick={() => run(onOpenEquipe)}
            className="w-full cursor-pointer py-[6px] text-center font-sans text-[13px] font-semibold text-[#8e6e30]"
          >
            Espace équipe boutique
          </button>
        </div>
      </div>
    </div>
  )
}

interface MobileBottomNavBarProps {
  activeTab: MobileActiveTab
  cartCount: number
  showWhatsAppFab?: boolean
  onSelectHome: () => void
  onSelectCatalog: () => void
  onSelectCart: () => void
  onSelectHelp: () => void
}

export function MobileBottomNavBar({
  activeTab,
  cartCount,
  showWhatsAppFab = true,
  onSelectHome,
  onSelectCatalog,
  onSelectCart,
  onSelectHelp,
}: MobileBottomNavBarProps) {
  const tabs: {
    id: MobileActiveTab
    label: string
    onClick: () => void
    badge?: number
    icon: React.ReactNode
  }[] = [
    {
      id: 'accueil',
      label: 'Accueil',
      onClick: onSelectHome,
      icon: (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
          <path
            d="m3 10.5 9-7.5 9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    {
      id: 'catalogue',
      label: 'Catalogue',
      onClick: onSelectCatalog,
      icon: (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" stroke="currentColor" strokeWidth="1.85" />
          <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" stroke="currentColor" strokeWidth="1.85" />
          <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" stroke="currentColor" strokeWidth="1.85" />
          <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" stroke="currentColor" strokeWidth="1.85" />
        </svg>
      ),
    },
    {
      id: 'panier',
      label: 'Panier',
      onClick: onSelectCart,
      badge: cartCount > 0 ? cartCount : undefined,
      icon: (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
          <path
            d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M3 6h18M16 10a4 4 0 0 1-8 0"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    {
      id: 'aide',
      label: 'Aide',
      onClick: onSelectHelp,
      icon: (
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.85" />
          <path
            d="M9.2 9.2a2.8 2.8 0 0 1 5.4.9c0 1.9-2.6 2.5-2.6 3.9M12 17.5h.01"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
  ]

  return (
    <>
      {/* Bouton WhatsApp flottant discret (icône ronde compacte au-dessus du menu, masquée si un bouton principal est en bas) */}
      {showWhatsAppFab && (
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="Besoin d'aide sur WhatsApp"
          title="Besoin d'aide ?"
          className="fixed right-[14px] bottom-[80px] z-30 inline-flex size-[44px] items-center justify-center rounded-full bg-[#6b8e78] text-white shadow-[0_8px_20px_rgba(27,42,74,0.22)] transition-transform active:scale-95 lg:hidden"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>
      )}

      {/* Barre de navigation téléphone exacte Figma (44:696 - 68px) */}
      <nav
        aria-label="Navigation mobile"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#e8eaef] bg-white/98 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(27,42,74,0.06)] backdrop-blur-sm lg:hidden"
      >
        <div className="grid h-[66px] grid-cols-4">
          {tabs.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={tab.onClick}
                className={`relative flex cursor-pointer flex-col items-center justify-center gap-[4px] font-sans text-[12px] transition-colors ${
                  active ? 'font-bold text-[#1b2a4a]' : 'font-medium text-[#49556e]'
                }`}
              >
                <span className="relative">
                  {tab.icon}
                  {tab.badge !== undefined && (
                    <span className="absolute -top-[5px] -right-[9px] flex min-w-[16px] items-center justify-center rounded-full bg-[#c5a059] px-[4px] font-sans text-[10.5px] font-bold leading-[16px] text-[#1b2a4a]">
                      {tab.badge}
                    </span>
                  )}
                </span>
                <span>{tab.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-[4px] h-[3px] w-[20px] rounded-full bg-[#c5a059]"
                  />
                )}
              </button>
            )
          })}
        </div>
      </nav>
    </>
  )
}
