import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import {
  ALL_FRAMES,
  BRANDS,
  COLLECTIONS,
  FEATURED_FRAMES,
  MEN_BRANDS,
  SERVICES,
  WHATSAPP_URL,
  WOMEN_BRANDS,
  WOMEN_CATALOG_FRAMES,
  findFrameById,
  type FrameProduct,
} from './data/accueilData'
import {
  BoutonPrimaire,
  BoutonSecondaire,
  LogoFilaOptique,
  PastilleIcone,
  SignatureFilDor,
} from './components/DesignPrimitives'
import { ProductCard } from './components/ProductCard'
import { AccueilModals, type ModalKind } from './components/AccueilModals'
import { BoutiqueFooter } from './components/BoutiqueFooter'
import type { CatalogGender, CatalogState } from './components/CataloguePage'
import type { PrescriptionFlowData } from './components/OrdonnanceDevisFlowPages'
import {
  MobileBottomNavBar,
  MobileHeaderBar,
  MobileMenuDrawer,
  type MobileActiveTab,
} from './components/MobileNavigationShell'
import {
  type CartLineItem,
  type PlacedOrder,
} from './data/orderTypes'
import { initCustomFrameAssets } from './utils/customFrameAssets'
import {
  loadActiveClientProforma,
  type ProformaInvoiceData,
} from './data/proformaTypes'
import {
  cleanLegacyTestLocalStorage,
  fetchClientOwnProforma,
  syncClientCallbackToTeam,
  syncClientOrderToTeam,
  syncClientPrescriptionToTeam,
} from './utils/boutiqueSync'
import { registerFilaServiceWorker } from './utils/webPushClient'
import {
  DEFAULT_PUBLIC_SETTINGS,
  fetchPublicShopSettings,
  type PublicShopSettings,
} from './utils/shopSettings'

// Découpage du bundle JS par route (React.lazy) - l'Espace équipe est 100 % séparé du site client
const CataloguePage = lazy(() =>
  import('./components/CataloguePage').then((m) => ({ default: m.CataloguePage })),
)
const FicheProduitPage = lazy(() =>
  import('./components/FicheProduitPage').then((m) => ({ default: m.FicheProduitPage })),
)
const Vue360Page = lazy(() =>
  import('./components/Vue360Page').then((m) => ({ default: m.Vue360Page })),
)
const StudioPhotosModal = lazy(() =>
  import('./components/StudioPhotosModal').then((m) => ({ default: m.StudioPhotosModal })),
)
const EssayagePhotoPage = lazy(() =>
  import('./components/EssayagePhotoPage').then((m) => ({ default: m.EssayagePhotoPage })),
)
const MonOrdonnancePage = lazy(() =>
  import('./components/MonOrdonnancePage').then((m) => ({ default: m.MonOrdonnancePage })),
)
const MonPanierPage = lazy(() =>
  import('./components/MonPanierPage').then((m) => ({ default: m.MonPanierPage })),
)
const CommandePage = lazy(() =>
  import('./components/CommandePage').then((m) => ({ default: m.CommandePage })),
)
const ConfirmationEtSuiviPage = lazy(() =>
  import('./components/ConfirmationEtSuiviPage').then((m) => ({
    default: m.ConfirmationEtSuiviPage,
  })),
)
const FactureProformaPage = lazy(() =>
  import('./components/OrdonnanceDevisFlowPages').then((m) => ({
    default: m.FactureProformaPage,
  })),
)
const MonDevisPage = lazy(() =>
  import('./components/OrdonnanceDevisFlowPages').then((m) => ({ default: m.MonDevisPage })),
)
const OrdonnanceEnvoyeePage = lazy(() =>
  import('./components/OrdonnanceDevisFlowPages').then((m) => ({
    default: m.OrdonnanceEnvoyeePage,
  })),
)
const VerifierOrdonnancePage = lazy(() =>
  import('./components/OrdonnanceDevisFlowPages').then((m) => ({
    default: m.VerifierOrdonnancePage,
  })),
)
const EtreRappelePage = lazy(() =>
  import('./components/GuideEtRappelPages').then((m) => ({ default: m.EtreRappelePage })),
)
const GuideDesVerresPage = lazy(() =>
  import('./components/GuideEtRappelPages').then((m) => ({ default: m.GuideDesVerresPage })),
)
const EspaceEquipePage = lazy(() =>
  import('./components/equipe/EspaceEquipePage').then((m) => ({ default: m.EspaceEquipePage })),
)
const NotFoundPage = lazy(() =>
  import('./components/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)

const DEFAULT_CATALOG_STATE: CatalogState = {
  category: 'all',
  price: 'all',
  availability: 'all',
  brand: null,
  sort: 'selection',
}

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[55vh] w-full items-center justify-center px-[20px] py-[48px] font-sans text-[14.5px] font-medium text-[#475569]"
    >
      Chargement de la page...
    </div>
  )
}

type PageView =
  | { kind: 'accueil' }
  | { kind: 'catalogue-femme' }
  | { kind: 'catalogue-homme' }
  | { kind: 'produit'; frameId: string }
  | { kind: 'produit-360'; frameId: string }
  | { kind: 'essayage'; frameId: string; autoStartCamera?: boolean }
  | { kind: 'ordonnance'; frameId?: string }
  | { kind: 'ordonnance-verifier' }
  | { kind: 'ordonnance-envoyee' }
  | { kind: 'devis' }
  | { kind: 'facture-proforma' }
  | { kind: 'guide-verres' }
  | { kind: 'rappel' }
  | { kind: 'panier' }
  | { kind: 'commande' }
  | { kind: 'confirmation' }
  | { kind: 'suivi' }
  | { kind: 'equipe' }
  | { kind: 'not-found'; path: string }

const IS_AGENT_BUILD = import.meta.env.VITE_APP_MODE === 'agent'
const DEFAULT_TRYON_FRAME = WOMEN_CATALOG_FRAMES[2] // Cartier carrée (matches Figma 783:4666)

function createDefaultPrescriptionFlow(): PrescriptionFlowData {
  return {
    fullName: '',
    phone: '',
    previewUrl: '',
    frame: DEFAULT_TRYON_FRAME,
    sentTimeLabel: 'Aujourd’hui',
    quoteNumber: `D-${Math.floor(1000 + Math.random() * 8999)}`,
    proformaNumber: '',
    lensPrice: 25000,
  }
}

function createDefaultOrder(): PlacedOrder {
  return {
    orderNumber: `FO-${Math.floor(1000 + Math.random() * 8999)}`,
    items: [],
    deliveryMode: 'livraison',
    paymentMethod: 'wave',
    fullName: '',
    phone: '',
    address: '',
    subtotal: 0,
    shippingFee: 0,
    total: 0,
    createdAtLabel: 'Aujourd’hui',
  }
}

function normalizeRoutePath(raw: string): string {
  const withoutQuery = raw.split('?')[0].split('#')[0]
  if (!withoutQuery || withoutQuery === '/') return '/'
  const withLeadingSlash = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`
  return withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, '') : '/'
}

function parseRoutePath(rawPath: string): PageView {
  const p = normalizeRoutePath(rawPath)
  if (p === '/') {
    return IS_AGENT_BUILD ? { kind: 'equipe' } : { kind: 'accueil' }
  }
  if (p === '/catalogue/femme') return { kind: 'catalogue-femme' }
  if (p === '/catalogue/homme') return { kind: 'catalogue-homme' }
  if (p.startsWith('/produit/')) {
    const rest = p.slice('/produit/'.length)
    if (rest.endsWith('/360')) {
      const frameId = decodeURIComponent(rest.slice(0, -'/360'.length))
      if (findFrameById(frameId)) {
        return { kind: 'produit-360', frameId }
      }
      return { kind: 'not-found', path: p }
    }
    const frameId = decodeURIComponent(rest)
    if (findFrameById(frameId)) {
      return { kind: 'produit', frameId }
    }
    return { kind: 'not-found', path: p }
  }
  if (p === '/essayage') {
    return { kind: 'essayage', frameId: DEFAULT_TRYON_FRAME.id }
  }
  if (p.startsWith('/essayage/')) {
    const frameId = decodeURIComponent(p.slice('/essayage/'.length))
    return {
      kind: 'essayage',
      frameId: findFrameById(frameId)?.id ?? DEFAULT_TRYON_FRAME.id,
    }
  }
  if (p === '/ordonnance') return { kind: 'ordonnance' }
  if (p === '/ordonnance/verifier') return { kind: 'ordonnance-verifier' }
  if (p === '/ordonnance/envoyee') return { kind: 'ordonnance-envoyee' }
  if (p.startsWith('/ordonnance/')) {
    const frameId = decodeURIComponent(p.slice('/ordonnance/'.length))
    if (findFrameById(frameId)) {
      return { kind: 'ordonnance', frameId }
    }
    return { kind: 'not-found', path: p }
  }
  if (p === '/devis') return { kind: 'devis' }
  if (p === '/facture-proforma') return { kind: 'facture-proforma' }
  if (p === '/guide-des-verres') return { kind: 'guide-verres' }
  if (p === '/rappel') return { kind: 'rappel' }
  if (p === '/panier') return { kind: 'panier' }
  if (p === '/commande') return { kind: 'commande' }
  if (p === '/confirmation') return { kind: 'confirmation' }
  if (p === '/suivi') return { kind: 'suivi' }
  if (p === '/equipe' || p.startsWith('/equipe/')) return { kind: 'equipe' }

  return { kind: 'not-found', path: p }
}

function getPageFromLocation(): PageView {
  if (typeof window === 'undefined') {
    return IS_AGENT_BUILD ? { kind: 'equipe' } : { kind: 'accueil' }
  }
  // Redirection douce des anciens liens en #/... vers de vraies URLs propres
  const hash = window.location.hash
  if (hash && hash.startsWith('#/')) {
    const upgradedPath = normalizeRoutePath(hash.slice(1))
    window.history.replaceState(null, '', upgradedPath)
    return parseRoutePath(upgradedPath)
  }
  return parseRoutePath(window.location.pathname)
}

function pageToPath(target: PageView): string {
  if (target.kind === 'catalogue-femme') return '/catalogue/femme'
  if (target.kind === 'catalogue-homme') return '/catalogue/homme'
  if (target.kind === 'produit') return `/produit/${encodeURIComponent(target.frameId)}`
  if (target.kind === 'produit-360') return `/produit/${encodeURIComponent(target.frameId)}/360`
  if (target.kind === 'essayage') return `/essayage/${encodeURIComponent(target.frameId)}`
  if (target.kind === 'ordonnance') {
    return target.frameId ? `/ordonnance/${encodeURIComponent(target.frameId)}`: '/ordonnance'
  }
  if (target.kind === 'ordonnance-verifier') return '/ordonnance/verifier'
  if (target.kind === 'ordonnance-envoyee') return '/ordonnance/envoyee'
  if (target.kind === 'devis') return '/devis'
  if (target.kind === 'facture-proforma') return '/facture-proforma'
  if (target.kind === 'guide-verres') return '/guide-des-verres'
  if (target.kind === 'rappel') return '/rappel'
  if (target.kind === 'panier') return '/panier'
  if (target.kind === 'commande') return '/commande'
  if (target.kind === 'confirmation') return '/confirmation'
  if (target.kind === 'suivi') return '/suivi'
  if (target.kind === 'equipe') return '/equipe'
  if (target.kind === 'not-found') return target.path || '/404'
  return '/'
}

function getDocumentTitleForPage(target: PageView): string {
  switch (target.kind) {
    case 'accueil':
      return 'Fila Optique - Votre opticien à Pikine, Dakar'
    case 'catalogue-femme':
      return 'Catalogue Femme - Fila Optique'
    case 'catalogue-homme':
      return 'Catalogue Homme - Fila Optique'
    case 'produit': {
      const f = findFrameById(target.frameId)
      return f ? `${f.name} (${f.price}) - Fila Optique`: 'Monture - Fila Optique'
    }
    case 'produit-360': {
      const f = findFrameById(target.frameId)
      return f ? `Vue 360° ${f.name} - Fila Optique`: 'Vue 360° - Fila Optique'
    }
    case 'essayage':
      return 'Essayage virtuel avec votre photo - Fila Optique'
    case 'ordonnance':
    case 'ordonnance-verifier':
    case 'ordonnance-envoyee':
      return 'Envoyer mon ordonnance - Fila Optique'
    case 'devis':
      return 'Mon devis optique - Fila Optique'
    case 'facture-proforma':
      return 'Ma facture proforma - Fila Optique'
    case 'guide-verres':
      return 'Guide des verres - Fila Optique'
    case 'rappel':
      return 'Être rappelé par un opticien - Fila Optique'
    case 'panier':
      return 'Mon panier - Fila Optique'
    case 'commande':
      return 'Finaliser ma commande - Fila Optique'
    case 'confirmation':
      return 'Commande confirmée - Fila Optique'
    case 'suivi':
      return 'Suivi de commande - Fila Optique'
    case 'equipe':
      return 'Espace équipe - Fila Optique'
    case 'not-found':
      return 'Page introuvable (404) - Fila Optique'
  }
}

export default function App() {
  const [page, setPage] = useState<PageView>(getPageFromLocation)
  const [searchQuery, setSearchQuery] = useState('')
  const [womenCatalog, setWomenCatalog] = useState<CatalogState>(DEFAULT_CATALOG_STATE)
  const [menCatalog, setMenCatalog] = useState<CatalogState>(DEFAULT_CATALOG_STATE)
  const [favorites, setFavorites] = useState<Record<string, boolean>>({})
  const [cartLineItems, setCartLineItems] = useState<CartLineItem[]>([])
  const [lastOrder, setLastOrder] = useState<PlacedOrder>(createDefaultOrder)
  const [prescriptionFlow, setPrescriptionFlow] = useState<PrescriptionFlowData>(
    createDefaultPrescriptionFlow,
  )
  const [activeClientProforma, setActiveClientProforma] = useState<ProformaInvoiceData | null>(
    loadActiveClientProforma,
  )
  const [shopSettings, setShopSettings] = useState<PublicShopSettings>(DEFAULT_PUBLIC_SETTINGS)
  const [modal, setModal] = useState<ModalKind>(null)
  const [studioModalFrameId, setStudioModalFrameId] = useState<string | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [quickAddToast, setQuickAddToast] = useState<string | null>(null)
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return window.localStorage.getItem('fila-optique-theme') === 'dark'
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    window.localStorage.setItem('fila-optique-theme', isDark ? 'dark' : 'light')
  }, [isDark])

  useEffect(() => {
    if (!quickAddToast) return
    const timer = window.setTimeout(() => setQuickAddToast(null), 2400)
    return () => window.clearTimeout(timer)
  }, [quickAddToast])

  useEffect(() => {
    cleanLegacyTestLocalStorage()
    void initCustomFrameAssets()
    void registerFilaServiceWorker()
    void fetchPublicShopSettings().then((live) => {
      setShopSettings(live)
      setPrescriptionFlow((prev) => ({
        ...prev,
        lensPrice: live.salesRules.advanceAmount || prev.lensPrice,
      }))
    })
  }, [])

  // Met à jour dynamiquement le titre de l'onglet selon la page affichée
  useEffect(() => {
    document.title = getDocumentTitleForPage(page)
  }, [page])

  // Synchronise uniquement la facture proforma personnelle du client (via jeton privé)
  useEffect(() => {
    if (IS_AGENT_BUILD) return
    let cancelled = false
    const pullClientSync = () => {
      void fetchClientOwnProforma().then((proforma) => {
        if (cancelled) return
        if (proforma) {
          setActiveClientProforma(proforma)
        }
      })
    }
    pullClientSync()
    const id = window.setInterval(pullClientSync, 6000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])

  useEffect(() => {
    const onLocationChange = () => {
      setPage(getPageFromLocation())
    }
    window.addEventListener('popstate', onLocationChange)
    window.addEventListener('hashchange', onLocationChange)
    return () => {
      window.removeEventListener('popstate', onLocationChange)
      window.removeEventListener('hashchange', onLocationChange)
    }
  }, [])

  const navigateTo = (target: PageView, scrollToId?: string) => {
    setPage(target)
    const targetPath = pageToPath(target)
    if (window.location.pathname !== targetPath || window.location.hash) {
      window.history.pushState(null, '', targetPath)
    }

    requestAnimationFrame(() => {
      if (scrollToId) {
        const el = document.getElementById(scrollToId)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' })
          return
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }

  const openCatalog = (gender: CatalogGender, overrides?: Partial<CatalogState>) => {
    const nextState: CatalogState = {
      ...DEFAULT_CATALOG_STATE,
      ...overrides,
    }
    if (gender === 'femme') {
      setWomenCatalog(nextState)
    } else {
      setMenCatalog(nextState)
    }
    setSearchQuery('')
    navigateTo({ kind: gender === 'femme' ? 'catalogue-femme' : 'catalogue-homme' })
  }

  const openProduct = (frame: FrameProduct) => {
    navigateTo({ kind: 'produit', frameId: frame.id })
  }

  const openProduct360 = (frame: FrameProduct) => {
    navigateTo({ kind: 'produit-360', frameId: frame.id })
  }

  const openTryOn = (frame?: FrameProduct, autoStartCamera = true) => {
    navigateTo({
      kind: 'essayage',
      frameId: frame?.id ?? DEFAULT_TRYON_FRAME.id,
      autoStartCamera,
    })
  }

  const openPrescription = (frame?: FrameProduct) => {
    navigateTo({
      kind: 'ordonnance',
      frameId: frame?.id,
    })
  }

  const filteredHomeFrames = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return FEATURED_FRAMES
    return FEATURED_FRAMES.filter(
      (frame) =>
        frame.name.toLowerCase().includes(query) ||
        frame.brand.toLowerCase().includes(query) ||
        frame.type.toLowerCase().includes(query) ||
        frame.category.toLowerCase().includes(query),
    )
  }, [searchQuery])

  const handleToggleFavorite = (id: string) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const totalCartCount = cartLineItems.reduce((sum, item) => sum + item.quantity, 0)

  const handleAddToCart = (frame: FrameProduct) => {
    setCartLineItems((prev) => {
      const existing = prev.find((item) => item.frame.id === frame.id)
      if (existing) {
        return prev.map((item) =>
          item.frame.id === frame.id ? { ...item, quantity: item.quantity + 1 } : item,
        )
      }
      return [...prev, { frame, quantity: 1 }]
    })
  }

  const handleUpdateCartQuantity = (frameId: string, delta: number) => {
    setCartLineItems((prev) =>
      prev
        .map((item) =>
          item.frame.id === frameId
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    )
  }

  const handleRemoveCartFrame = (frameId: string) => {
    setCartLineItems((prev) => prev.filter((item) => item.frame.id !== frameId))
  }

  const handleRemoveFromCartByIndex = (index: number) => {
    setCartLineItems((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleQuickAddFrame = (frame: FrameProduct) => {
    handleAddToCart(frame)
    setQuickAddToast(`${frame.name} ajoutée au panier`)
  }

  const handleBrandClickFromHome = (brand: string) => {
    if (MEN_BRANDS.has(brand)) {
      openCatalog('homme', { brand, sort: 'price-asc' })
      return
    }
    if (WOMEN_BRANDS.has(brand) || brand === 'Fila Collection') {
      openCatalog('femme', { brand, sort: 'price-asc' })
      return
    }
    openCatalog('femme', { brand, sort: 'price-asc' })
  }

  const brandShelves = useMemo(() => {
    const definitions = [
      {
        brand: 'Prada',
        title: 'Collection Prada',
        tagline: 'Lignes papillon & silhouettes contemporaines',
        range: '10 000 à 25 000 FCFA',
      },
      {
        brand: 'Cartier',
        title: 'Collection Cartier',
        tagline: 'Montures carrées & solaires aux finitions dorées',
        range: '10 000 à 25 000 FCFA',
      },
      {
        brand: 'Dior',
        title: 'Collection Dior',
        tagline: 'Formes géométriques lumineuses & verres sur mesure',
        range: '10 000 à 25 000 FCFA',
      },
    ] as const

    return definitions.map((def) => ({
      ...def,
      frames: ALL_FRAMES.filter((f) => f.brand === def.brand).sort(
        (a, b) => a.priceNumeric - b.priceNumeric,
      ),
    }))
  }, [])

  const activeCatalogSort =
    page.kind === 'catalogue-homme' ? menCatalog.sort : womenCatalog.sort

  const handleChangeSortOrder = (sort: CatalogState['sort']) => {
    if (page.kind === 'catalogue-homme') {
      setMenCatalog((prev) => ({ ...prev, sort }))
    } else {
      setWomenCatalog((prev) => ({ ...prev, sort }))
    }
  }

  const isVueShortcutActive =
    (page.kind === 'catalogue-femme' && womenCatalog.category === 'Vue') ||
    (page.kind === 'catalogue-homme' && menCatalog.category === 'Vue')

  const selectedProductFrame =
    page.kind === 'produit' || page.kind === 'produit-360'
      ? findFrameById(page.frameId)
      : undefined

  const selectedTryOnFrame =
    page.kind === 'essayage'
      ? findFrameById(page.frameId) ?? DEFAULT_TRYON_FRAME
      : DEFAULT_TRYON_FRAME

  const selectedPrescriptionFrame =
    page.kind === 'ordonnance' && page.frameId
      ? findFrameById(page.frameId) ?? null
      : null

  if (page.kind === 'equipe') {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <EspaceEquipePage
          onReturnToBoutique={() => {
            if (IS_AGENT_BUILD && typeof window !== 'undefined') {
              window.open('https://fila-optique-en-ligne.vercel.app/', '_blank', 'noopener,noreferrer')
              return
            }
            navigateTo({ kind: 'accueil' })
          }}
          onPreviewClientTracking={() => navigateTo({ kind: 'suivi' })}
          onPreviewClientUpload={() => navigateTo({ kind: 'ordonnance' })}
          onPreviewClientDevis={() => navigateTo({ kind: 'devis' })}
          onPreviewClientProforma={() => navigateTo({ kind: 'facture-proforma' })}
          onPreviewClientCallback={() => navigateTo({ kind: 'rappel' })}
          onSendProformaToClient={(proforma) => {
            setActiveClientProforma(proforma)
            setPrescriptionFlow((prev) => ({
              ...prev,
              fullName: `${proforma.firstName} ${proforma.lastName}`.trim() || prev.fullName,
              phone: proforma.phone || prev.phone,
              proformaNumber: proforma.proformaNumber,
              lensPrice:
                (proforma.odPrice || 0) +
                  (proforma.ogPrice || 0) +
                  (proforma.correctionType === 'progressif' ? proforma.additionPrice || 0 : 0) ||
                prev.lensPrice,
            }))
          }}
        />
      </Suspense>
    )
  }

  const mobilePageTitle =
    page.kind === 'catalogue-femme' || page.kind === 'catalogue-homme'
      ? 'Catalogue'
      : page.kind === 'produit'
        ? selectedProductFrame?.type === 'Soleil'
          ? 'Lunettes de soleil'
          : selectedProductFrame?.type === 'Photogray'
            ? 'Photogray'
            : 'Lunettes de vue'
        : page.kind === 'produit-360'
          ? 'Vue 360°'
          : page.kind === 'essayage'
            ? 'Essayer avec ma photo'
            : page.kind === 'ordonnance' ||
                page.kind === 'ordonnance-verifier' ||
                page.kind === 'ordonnance-envoyee'
              ? 'Mon ordonnance'
              : page.kind === 'devis'
                ? 'Mon devis'
                : page.kind === 'facture-proforma'
                  ? 'Facture proforma'
                  : page.kind === 'panier'
                    ? 'Mon panier'
                    : page.kind === 'commande'
                      ? 'Commande'
                      : page.kind === 'confirmation'
                        ? 'Confirmation'
                        : page.kind === 'suivi'
                          ? 'Suivi de commande'
                          : page.kind === 'guide-verres'
                            ? 'Guide des verres'
                            : page.kind === 'rappel'
                              ? 'Être rappelé'
                              : 'Fila Optique'

  const mobileActiveTab: MobileActiveTab =
    page.kind === 'catalogue-femme' ||
    page.kind === 'catalogue-homme' ||
    page.kind === 'produit' ||
    page.kind === 'produit-360'
      ? 'catalogue'
      : page.kind === 'panier' || page.kind === 'commande'
        ? 'panier'
        : page.kind === 'rappel' || page.kind === 'guide-verres'
          ? 'aide'
          : 'accueil'

  const showMobileBottomTabs =
    page.kind !== 'produit' &&
    page.kind !== 'produit-360' &&
    page.kind !== 'essayage' &&
    page.kind !== 'commande'

  const handleMobileBack = () => {
    if (page.kind === 'produit-360' && selectedProductFrame) {
      openProduct(selectedProductFrame)
      return
    }
    if (page.kind === 'produit' && selectedProductFrame) {
      openCatalog(selectedProductFrame.category === 'Homme' ? 'homme' : 'femme')
      return
    }
    if (page.kind === 'commande') {
      navigateTo({ kind: 'panier' })
      return
    }
    if (page.kind === 'ordonnance-verifier') {
      navigateTo({ kind: 'ordonnance' })
      return
    }
    if (page.kind === 'facture-proforma') {
      navigateTo({ kind: 'devis' })
      return
    }
    navigateTo({ kind: 'accueil' })
  }

  return (
    <div id="presentation" className="flex min-h-screen flex-col bg-[#f8f9fa] text-[#1b2a4a]">
      {/* En-tête fixe : Bandeau de réassurance + Navigation mobile & desktop */}
      <header className="fila-no-print sticky top-0 z-40 w-full shadow-[0px_1px_0px_rgba(27,42,74,0.06)]">
        {/* Bandeau slogan personnalisé et animé Fila Optique */}
        <div
          aria-label="Slogan Fila Optique"
          className="fila-slogan-banner relative w-full overflow-hidden bg-[#1b2a4a] text-white"
        >
          <div className="fila-slogan-track items-center py-[7px] font-sans text-[12.5px] font-medium tracking-[0.02em] leading-[1.35] sm:text-[13px]">
            {[0, 1].map((dupIdx) => (
              <div
                key={dupIdx}
                aria-hidden={dupIdx === 1}
                className="flex shrink-0 items-center gap-[28px] pr-[28px]"
              >
                <span className="inline-flex items-center gap-[8px] whitespace-nowrap">
                  <span className="font-serif text-[15px] italic text-[#e3c683]">
                    Voir clair, voir beau
                  </span>
                  <span className="text-white/85">- votre regard mérite une monture qui vous ressemble</span>
                </span>
                <span aria-hidden="true" className="text-[#c5a059]">- </span>
                <span className="whitespace-nowrap text-white/90">
                  Lunettes de vue, soleil &amp; photogray - Livraison Dakar :{' '}
                  {shopSettings.salesRules.delayText}
                </span>
                <span aria-hidden="true" className="text-[#c5a059]">- </span>
                <span className="whitespace-nowrap text-white/90">
                  Retrait &amp; réglage offerts - {shopSettings.shopInfo.address} - Wave &amp; Orange Money
                </span>
                <span aria-hidden="true" className="text-[#c5a059]">- </span>
              </div>
            ))}
          </div>
        </div>

        {/* En-tête Mobile (exact Figma 44:696 - Barre du haut 58px) */}
        <MobileHeaderBar
          isHome={page.kind === 'accueil'}
          pageTitle={mobilePageTitle}
          cartCount={totalCartCount}
          searchOpen={mobileSearchOpen}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          onToggleSearch={() => setMobileSearchOpen((v) => !v)}
          onOpenMenu={() => setMobileMenuOpen(true)}
          onBack={handleMobileBack}
          onGoHome={() => {
            setSearchQuery('')
            navigateTo({ kind: 'accueil' })
          }}
          onOpenCart={() => navigateTo({ kind: 'panier' })}
        />

        {/* Barre de recherche mobile (toujours visible sur Accueil comme Figma 44:696, ou au clic sur loupe) */}
        {(page.kind === 'accueil' || mobileSearchOpen) && (
          <div className="border-b border-[#eceef2] bg-[#f8f9fa] px-[16px] py-[10px] lg:hidden">
            <div className="flex h-[42px] items-center gap-[8px] rounded-full border border-[#d1d4db]/70 bg-white px-[14px] focus-within:border-[#c5a059]">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" className="shrink-0 text-[#49556e]">
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.9" />
                <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => {
                  const nextQuery = event.target.value
                  setSearchQuery(nextQuery)
                  if (page.kind === 'accueil' && nextQuery.trim()) {
                    const el = document.getElementById('les-plus-demandes')
                    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  } else if (
                    (page.kind === 'produit' ||
                      page.kind === 'essayage' ||
                      page.kind === 'ordonnance') &&
                    nextQuery.trim()
                  ) {
                    openCatalog('femme')
                  }
                }}
                placeholder="Rechercher une monture, une marque..."
                aria-label="Rechercher une monture"
                className="w-full bg-transparent font-sans text-[14px] text-[#1b2a4a] placeholder:text-[#7a8396] focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Navigation desktop (80px) - Style Jumia + Bascule Mode Clair / Sombre (zéro débordement 900px-1280px+) */}
        <div className="hidden w-full bg-white lg:block">
          <nav
            aria-label="Navigation principale"
            className="mx-auto flex min-h-[80px] w-full max-w-[1280px] items-center gap-x-[12px] px-[16px] lg:gap-x-[14px] lg:px-[20px] xl:gap-x-[22px] xl:px-[40px]"
          >
            <LogoFilaOptique
              version={isDark ? 'blanc' : 'couleur'}
              className="!w-[132px] xl:!w-[158px]"
              onClick={() => {
                setSearchQuery('')
                navigateTo({ kind: 'accueil' })
              }}
            />

            <button
              type="button"
              onClick={() => openCatalog('femme')}
              className={`shrink-0 cursor-pointer font-sans text-[13.5px] font-semibold leading-[1.4] whitespace-nowrap transition-colors hover:text-[#8e6e30] xl:text-[14px] ${
                page.kind === 'catalogue-femme' && womenCatalog.category !== 'Vue'
                  ? 'text-[#8e6e30]'
                  : 'text-[#1b2a4a]'
              }`}
            >
              Femme
            </button>

            <button
              type="button"
              onClick={() => openCatalog('homme')}
              className={`shrink-0 cursor-pointer font-sans text-[13.5px] font-semibold leading-[1.4] whitespace-nowrap transition-colors hover:text-[#8e6e30] xl:text-[14px] ${
                page.kind === 'catalogue-homme' && menCatalog.category !== 'Vue'
                  ? 'text-[#8e6e30]'
                  : 'text-[#1b2a4a]'
              }`}
            >
              Homme
            </button>

            <button
              type="button"
              onClick={() =>
                openCatalog(page.kind === 'catalogue-homme' ? 'homme' : 'femme', {
                  category: 'Vue',
                })
              }
              className={`shrink-0 cursor-pointer font-sans text-[13.5px] font-semibold leading-[1.4] whitespace-nowrap transition-colors hover:text-[#8e6e30] xl:text-[14px] ${
                isVueShortcutActive ? 'text-[#8e6e30]' : 'text-[#1b2a4a]'
              }`}
            >
              Lunettes de vue
            </button>

            <button
              type="button"
              onClick={() => navigateTo({ kind: 'accueil' }, 'nos-marques')}
              className="shrink-0 cursor-pointer font-sans text-[13.5px] font-semibold leading-[1.4] text-[#1b2a4a] whitespace-nowrap transition-colors hover:text-[#8e6e30] xl:text-[14px]"
            >
              Nos marques
            </button>

            {/* Barre de recherche flexible (ne pousse jamais Panier hors écran) */}
            <div className="flex min-w-[110px] flex-1 items-center gap-[8px] rounded-[999px] border border-[#e2e8f0] bg-[#f8f9fa] px-[12px] py-[9px] ring-1 ring-transparent transition-all focus-within:ring-[#c5a059] xl:px-[16px] xl:py-[10px]">
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => {
                  const nextQuery = event.target.value
                  setSearchQuery(nextQuery)
                  if (page.kind === 'accueil' && nextQuery.trim()) {
                    const el = document.getElementById('les-plus-demandes')
                    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  } else if (
                    (page.kind === 'produit' ||
                      page.kind === 'essayage' ||
                      page.kind === 'ordonnance') &&
                    nextQuery.trim()
                  ) {
                    navigateTo({ kind: 'catalogue-femme' })
                  }
                }}
                placeholder="Rechercher une monture..."
                aria-label="Rechercher une monture"
                className="w-full !border-0 !bg-transparent font-sans text-[13px] font-normal leading-[1.4] text-[#1b2a4a] placeholder:text-[#475569] focus:outline-none"
              />
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className={`shrink-0 ${isDark ? 'text-[#c5a059]' : 'text-[#475569]'}`}
              >
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.9" />
                <path
                  d="m20 20-3.5-3.5"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            {/* Bascule Mode Clair / Mode Sombre (icône dorée sur fond bleu nuit en mode sombre) */}
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Passer en mode clair' : 'Passer en mode sombre'}
              title={isDark ? 'Passer en mode clair' : 'Passer en mode sombre'}
              className={`flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full border transition-all ${
                isDark
                  ? 'border-[#c5a059] bg-[#162238] text-[#e3c683] shadow-[0_0_14px_rgba(197,160,89,0.28)] hover:bg-[#1e2d4a]'
                  : 'border-[#cbd5e1] bg-[#f8f9fa] text-[#1b2a4a] hover:border-[#c5a059]'
              }`}
            >
              {isDark ? (
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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

            {/* Aide avec icône SVG cercle point d'interrogation (blanc pur lumineux sur mode sombre) */}
            <button
              type="button"
              onClick={() => setModal({ type: 'aide' })}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-[7px] font-sans text-[14px] font-semibold leading-[1.4] whitespace-nowrap transition-colors ${
                isDark
                  ? 'text-white hover:text-[#e3c683]'
                  : 'text-[#1b2a4a] hover:text-[#7a5c1e]'
              }`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.9" />
                <path
                  d="M9.4 9.3a2.6 2.6 0 0 1 5.1.8c0 1.8-2.5 2.4-2.5 3.8M12 17.4h.01"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </svg>
              <span>Aide</span>
            </button>

            {/* Panier avec icône chariot e-commerce + badge compteur doré #C5A059 */}
            <button
              type="button"
              onClick={() => navigateTo({ kind: 'panier' })}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-[8px] font-sans text-[14px] font-semibold leading-[1.4] whitespace-nowrap transition-colors ${
                isDark
                  ? 'text-[#e8cb84] hover:text-white'
                  : page.kind === 'panier' || page.kind === 'commande'
                    ? 'text-[#7a5c1e]'
                    : 'text-[#1b2a4a] hover:text-[#7a5c1e]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <svg
                  width="21"
                  height="21"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className={isDark ? 'text-[#c5a059]' : 'text-current'}
                >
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
                {totalCartCount > 0 && (
                  <span className="absolute -top-[7px] -right-[9px] flex min-w-[18px] items-center justify-center rounded-full bg-[#c5a059] px-[4px] font-sans text-[11px] font-bold leading-[18px] text-[#0f172a] shadow-xs">
                    {totalCartCount}
                  </span>
                )}
              </span>
              <span>Panier ({totalCartCount})</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Contenu principal : Accueil, Catalogues, Fiche produit, Essayage photo, Mon ordonnance, 404 */}
      <Suspense fallback={<RouteLoadingFallback />}>
      {page.kind === 'not-found' ? (
        <NotFoundPage
          path={page.path}
          onNavigateHome={() => navigateTo({ kind: 'accueil' })}
          onOpenCatalog={() => openCatalog('femme')}
          onOpenTryOn={() => openTryOn(DEFAULT_TRYON_FRAME, true)}
        />
      ) : page.kind === 'catalogue-femme' ? (
        <CataloguePage
          gender="femme"
          state={womenCatalog}
          searchQuery={searchQuery}
          favorites={favorites}
          onChangeState={setWomenCatalog}
          onResetAll={() => {
            setWomenCatalog(DEFAULT_CATALOG_STATE)
            setSearchQuery('')
          }}
          onNavigateHome={() => {
            setSearchQuery('')
            navigateTo({ kind: 'accueil' })
          }}
          onOpenSortModal={() => setModal({ type: 'tri' })}
          onOpenTryOnModal={() => openTryOn(WOMEN_CATALOG_FRAMES[0], true)}
          onToggleFavorite={handleToggleFavorite}
          onSelectFrame={openProduct}
          onSwitchGender={(next) => openCatalog(next)}
          onQuickAdd={handleQuickAddFrame}
          onTryOnFrame={(f) => openTryOn(f)}
        />
      ) : page.kind === 'catalogue-homme' ? (
        <CataloguePage
          gender="homme"
          state={menCatalog}
          searchQuery={searchQuery}
          favorites={favorites}
          onChangeState={setMenCatalog}
          onResetAll={() => {
            setMenCatalog(DEFAULT_CATALOG_STATE)
            setSearchQuery('')
          }}
          onNavigateHome={() => {
            setSearchQuery('')
            navigateTo({ kind: 'accueil' })
          }}
          onOpenSortModal={() => setModal({ type: 'tri' })}
          onOpenTryOnModal={() => openTryOn(FEATURED_FRAMES[0], true)}
          onToggleFavorite={handleToggleFavorite}
          onSelectFrame={openProduct}
          onSwitchGender={(next) => openCatalog(next)}
          onQuickAdd={handleQuickAddFrame}
          onTryOnFrame={(f) => openTryOn(f)}
        />
      ) : page.kind === 'produit' && selectedProductFrame ? (
        <FicheProduitPage
          frame={selectedProductFrame}
          shopSettings={shopSettings}
          onNavigateHome={() => {
            setSearchQuery('')
            navigateTo({ kind: 'accueil' })
          }}
          onNavigateCatalog={(gender) => openCatalog(gender)}
          onOpenZoom={(frame) => setModal({ type: 'zoom', frame })}
          onPrimaryAction={(frame) => {
            if (frame.type === 'Vue') {
              openPrescription(frame)
            } else {
              handleAddToCart(frame)
              navigateTo({ kind: 'panier' })
            }
          }}
          onOpenTryOn={() => openTryOn(selectedProductFrame, true)}
          onOpen360={() => openProduct360(selectedProductFrame)}
        />
      ) : page.kind === 'produit-360' && selectedProductFrame ? (
        <Vue360Page
          frame={selectedProductFrame}
          onGoHome={() => {
            setSearchQuery('')
            navigateTo({ kind: 'accueil' })
          }}
          onGoCategory={(gender) => openCatalog(gender)}
          onBackToProduct={openProduct}
          onTryOn={(frame) => openTryOn(frame, true)}
          onOrderWithPrescription={(frame) => {
            if (frame.type === 'Vue') {
              openPrescription(frame)
            } else {
              handleAddToCart(frame)
              navigateTo({ kind: 'panier' })
            }
          }}
          onOpenStudio={(frameId) => setStudioModalFrameId(frameId)}
        />
      ) : page.kind === 'essayage' ? (
        <EssayagePhotoPage
          selectedFrame={selectedTryOnFrame}
          autoStartCamera={page.autoStartCamera}
          onSelectFrame={(frame) => {
            setPage({ kind: 'essayage', frameId: frame.id, autoStartCamera: false })
            window.history.replaceState(null, '', `/essayage/${encodeURIComponent(frame.id)}`)
          }}
          onOpenResultModal={(payload) => setModal({ type: 'resultat-essayage', payload })}
          onChooseFrameForOrder={openProduct}
          onAddToCart={handleQuickAddFrame}
          onOpenStudio={(frameId) => setStudioModalFrameId(frameId)}
        />
      ) : page.kind === 'ordonnance' ? (
        <MonOrdonnancePage
          selectedFrame={selectedPrescriptionFrame}
          onNavigateHome={() => {
            setSearchQuery('')
            navigateTo({ kind: 'accueil' })
          }}
          onNavigateCatalogFemme={() => openCatalog('femme', { category: 'Vue' })}
          onSubmitSuccess={(payload) => {
            const now = new Date()
            const hh = String(now.getHours()).padStart(2, '0')
            const mm = String(now.getMinutes()).padStart(2, '0')
            setPrescriptionFlow((prev) => ({
              ...prev,
              fullName: payload.fullName || prev.fullName,
              phone: payload.phone || prev.phone,
              previewUrl: payload.previewUrl || prev.previewUrl,
              frame: payload.frame ?? prev.frame,
              sentTimeLabel: `Aujourd’hui, ${hh} h ${mm}`,
            }))
            navigateTo({ kind: 'ordonnance-verifier' })
          }}
          onOpenCallbackModal={() => navigateTo({ kind: 'rappel' })}
        />
      ) : page.kind === 'ordonnance-verifier' ? (
        <VerifierOrdonnancePage
          data={prescriptionFlow}
          onUpdateContact={(fullName, phone) =>
            setPrescriptionFlow((prev) => ({ ...prev, fullName, phone }))
          }
          onRetakePhoto={() => openPrescription(prescriptionFlow.frame)}
          onChangeFrame={() => openCatalog('femme', { category: 'Vue' })}
          onConfirmSend={() => {
            void syncClientPrescriptionToTeam({
              fullName: prescriptionFlow.fullName,
              phone: prescriptionFlow.phone,
              frameName: prescriptionFlow.frame.name,
              framePrice: prescriptionFlow.frame.priceNumeric,
              quoteNumber: prescriptionFlow.quoteNumber,
              previewUrl: prescriptionFlow.previewUrl,
            })
            navigateTo({ kind: 'ordonnance-envoyee' })
          }}
          onNavigateHome={() => navigateTo({ kind: 'accueil' })}
        />
      ) : page.kind === 'ordonnance-envoyee' ? (
        <OrdonnanceEnvoyeePage
          data={prescriptionFlow}
          activeProforma={activeClientProforma}
          onOpenQuote={() => navigateTo({ kind: 'devis' })}
          onOpenProforma={() => navigateTo({ kind: 'facture-proforma' })}
          onNavigateHome={() => navigateTo({ kind: 'accueil' })}
        />
      ) : page.kind === 'devis' ? (
        <MonDevisPage
          data={prescriptionFlow}
          onOpenProforma={() => navigateTo({ kind: 'facture-proforma' })}
          onAcceptQuote={() => {
            setCartLineItems([{ frame: prescriptionFlow.frame, quantity: 1 }])
            navigateTo({ kind: 'commande' })
          }}
          onAskQuestion={() => navigateTo({ kind: 'rappel' })}
          onNavigateHome={() => navigateTo({ kind: 'accueil' })}
        />
      ) : page.kind === 'facture-proforma' ? (
        <FactureProformaPage
          data={prescriptionFlow}
          proforma={activeClientProforma}
          onBackToQuote={() => navigateTo({ kind: 'devis' })}
          onNavigateHome={() => navigateTo({ kind: 'accueil' })}
        />
      ) : page.kind === 'guide-verres' ? (
        <GuideDesVerresPage
          onSeeModels={(lensFilter) => openCatalog('femme', { category: lensFilter })}
          onOpenCallback={() => navigateTo({ kind: 'rappel' })}
          onNavigateHome={() => navigateTo({ kind: 'accueil' })}
        />
      ) : page.kind === 'rappel' ? (
        <EtreRappelePage
          onContinueShopping={() => openCatalog('femme')}
          onNavigateHome={() => navigateTo({ kind: 'accueil' })}
          onSubmitCallback={(cb) => {
            void syncClientCallbackToTeam(cb)
          }}
        />
      ) : page.kind === 'panier' ? (
        <MonPanierPage
          items={cartLineItems}
          onUpdateQuantity={handleUpdateCartQuantity}
          onRemoveItem={handleRemoveCartFrame}
          onProceedToCheckout={() => navigateTo({ kind: 'commande' })}
          onContinueShopping={() => openCatalog('femme')}
          onNavigateHome={() => navigateTo({ kind: 'accueil' })}
          onOpenProduct={openProduct}
          onOpenTryOn={() => openTryOn()}
          onOpenTrackOrder={() => setModal({ type: 'suivre-commande' })}
        />
      ) : page.kind === 'commande' ? (
        <CommandePage
          items={cartLineItems}
          shopSettings={shopSettings}
          onSubmitOrder={(order) => {
            setLastOrder(order)
            setCartLineItems([])
            void syncClientOrderToTeam(order)
            navigateTo({ kind: 'confirmation' })
          }}
          onBackToCart={() => navigateTo({ kind: 'panier' })}
        />
      ) : page.kind === 'confirmation' ? (
        <ConfirmationEtSuiviPage
          mode="confirmation"
          order={lastOrder}
          onGoToTracking={() => navigateTo({ kind: 'suivi' })}
          onNavigateHome={() => navigateTo({ kind: 'accueil' })}
        />
      ) : page.kind === 'suivi' ? (
        <ConfirmationEtSuiviPage
          mode="suivi"
          order={lastOrder}
          onGoToTracking={() => navigateTo({ kind: 'suivi' })}
          onNavigateHome={() => navigateTo({ kind: 'accueil' })}
        />
      ) : (
        <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[20px] px-[16px] pt-[14px] pb-[112px] md:px-[40px] lg:gap-[24px] lg:py-[32px]">
          {/* Présentation de Fila Optique (Hero - Mobile 44:696 + Desktop) */}
          <section
            aria-label="Présentation de Fila Optique"
            className="relative grid w-full grid-cols-1 overflow-hidden rounded-[20px] bg-[#1b2a4a] lg:grid-cols-2 lg:rounded-[12px]"
          >
            {/* Visuel net et lumineux des lunettes en haut du Hero Mobile */}
            <div className="relative h-[200px] w-full overflow-hidden bg-white sm:h-[230px] lg:hidden">
              <img
                src="/assets/hero-collection.webp"
                alt="Monture noire et dorée de la collection Fila Optique"
                className="size-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[44px] bg-gradient-to-t from-[#1b2a4a] via-[#1b2a4a]/55 to-transparent"
              />
              <div className="absolute top-[12px] left-[14px] inline-flex items-center gap-[8px] rounded-full bg-[#1b2a4a]/88 px-[12px] py-[5px] backdrop-blur-xs">
                <p className="font-sans text-[11.5px] font-semibold leading-[1.35] tracking-[0.5px] text-[#f3ecde]">
                  Votre opticien à Pikine
                </p>
              </div>
            </div>

            {/* Message et actions */}
            <div className="relative z-10 flex flex-col items-start justify-center gap-[14px] p-[20px] pt-[12px] sm:p-[32px] lg:min-h-[360px] lg:gap-[16px]">
              <div className="hidden items-center gap-[12px] lg:flex lg:w-full">
                <SignatureFilDor className="inline-flex" />
                <p className="font-sans text-[14px] font-semibold leading-[1.4] tracking-[1.12px] text-[#c5a059] uppercase">
                  Votre opticien à Pikine
                </p>
              </div>

              <h1 className="w-full font-serif text-[36px] font-bold leading-[1.08] text-white sm:text-[44px] lg:text-[48px]">
                Des lunettes qui vous{' '}
                <span className="italic text-[#c5a059]">ressemblent</span>
              </h1>

              <p className="w-full font-sans text-[14.5px] font-normal leading-[1.5] text-white/95 lg:text-[16px] lg:text-white">
                Vue, soleil et photogray. Le prix et le stock de chaque modèle, sans écrire sur
                WhatsApp.
              </p>

              <div className="flex w-full flex-wrap items-center gap-[10px] pt-[4px] lg:gap-[16px]">
                <BoutonPrimaire
                  onClick={() => openCatalog('femme')}
                  className="w-full sm:w-[248px]"
                >
                  Découvrir les modèles
                </BoutonPrimaire>

                <BoutonSecondaire
                  onClick={() => openTryOn(DEFAULT_TRYON_FRAME, true)}
                  className="w-full border-white/60 bg-white/10 text-white hover:bg-white/20 sm:w-[252px] lg:border-[#1b2a4a] lg:bg-white lg:text-[#1b2a4a] lg:hover:bg-[#f8f9fa]"
                >
                  Essayer avec ma photo
                </BoutonSecondaire>
              </div>

              <p className="pt-[2px] font-sans text-[12.5px] text-white/80 lg:hidden">
                Paiement Wave et Orange Money - livraison directe
              </p>
            </div>

            {/* Photo de la collection (Desktop) */}
            <div className="relative hidden min-h-[280px] overflow-hidden lg:block lg:min-h-[360px]">
              <img
                src="/assets/hero-collection.webp"
                alt="Monture noire et dorée de la collection Fila Optique"
                className="absolute inset-0 size-full object-cover"
              />

              {/* Carte flottante : Ordonnance vérifiée (cliquez pour envoyer une ordonnance) */}
              <button
                type="button"
                onClick={() => openPrescription()}
                className="absolute bottom-[24px] left-[24px] flex cursor-pointer items-center gap-[12px] rounded-[14px] bg-white py-[12px] pr-[18px] pl-[14px] text-left shadow-[0px_8px_24px_0px_rgba(27,42,74,0.18)] transition-transform hover:scale-[1.01]"
              >
                <PastilleIcone
                  src="/assets/icon-shield.svg"
                  alt="Garantie ordonnance vérifiée"
                />
                <div className="flex flex-col items-start gap-[2px] leading-[1.4]">
                  <p className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
                    Ordonnance vérifiée
                  </p>
                  <p className="font-sans text-[13px] font-normal text-[#49556e]">
                    par notre opticien, avant la fabrication
                  </p>
                </div>
              </button>
            </div>
          </section>

          {/* Services et réassurance (3 cartes compactes côte à côte sur mobile comme Figma 44:696) */}
          <section
            aria-label="Services et réassurance"
            className="grid w-full grid-cols-3 gap-[8px] rounded-[12px] lg:gap-[32px] lg:bg-white lg:p-[16px]"
          >
            {SERVICES.map((service) => (
              <button
                key={service.id}
                type="button"
                onClick={() => {
                  if (service.action === 'essai') {
                    openTryOn(DEFAULT_TRYON_FRAME, true)
                  } else {
                    setModal({ type: 'boutique' })
                  }
                }}
                className="flex flex-1 cursor-pointer flex-col items-center gap-[8px] rounded-[14px] border border-[#e6e8ec] bg-white p-[12px] text-center transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5a059] lg:flex-row lg:gap-[14px] lg:rounded-[8px] lg:border-0 lg:bg-transparent lg:p-0 lg:text-left"
              >
                <PastilleIcone src={service.icon} alt={service.iconAlt} />
                <div className="flex min-w-0 flex-1 flex-col items-center gap-[2px] leading-[1.35] lg:items-start lg:gap-[4px]">
                  <p className="w-full font-sans text-[12.5px] font-semibold text-[#1b2a4a] lg:text-[14px]">
                    {service.title}
                  </p>
                  <p className="w-full font-sans text-[12px] font-normal text-[#49556e] lg:text-[13px]">
                    {service.subtitle}
                  </p>
                </div>
              </button>
            ))}
          </section>

          {/* Cartes Femme & Homme compactes sur Mobile (exact Figma 44:696) */}
          <section aria-label="Collections rapides" className="grid w-full grid-cols-2 gap-[12px] lg:hidden">
            {COLLECTIONS.map((collection) => (
              <button
                key={collection.id}
                type="button"
                onClick={() => openCatalog(collection.id)}
                className="relative h-[132px] w-full cursor-pointer overflow-hidden rounded-[16px] bg-[#1b2a4a] text-left shadow-sm"
              >
                <img
                  src={collection.image}
                  alt={collection.imageAlt}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 size-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1b2a4a]/90 via-[#1b2a4a]/25 to-transparent" />
                <div className="absolute right-[12px] bottom-[12px] left-[12px]">
                  <p className="font-serif text-[22px] font-bold leading-tight text-white">
                    {collection.title}
                  </p>
                  <p className="font-sans text-[12px] text-white/85">{collection.buttonLabel}</p>
                </div>
              </button>
            ))}
          </section>

          {/* Nos marques */}
          <section
            id="nos-marques"
            aria-label="Nos marques"
            className="flex w-full scroll-mt-[132px] flex-col items-start gap-[12px] lg:flex-row lg:flex-wrap lg:items-baseline lg:gap-x-[24px] lg:gap-y-[10px]"
          >
            <div className="flex flex-col items-start gap-[6px] lg:flex-row">
              <SignatureFilDor className="lg:hidden" />
              <h2 className="shrink-0 font-serif text-[24px] font-semibold leading-[1.2] text-[#1b2a4a] whitespace-nowrap">
                Nos <span className="italic text-[#8e6e30]">marques</span>
              </h2>
            </div>

            <div className="flex w-full gap-[8px] overflow-x-auto pb-[2px] [scrollbar-width:none] lg:w-auto lg:flex-wrap lg:items-center lg:gap-x-[24px] lg:gap-y-[8px] lg:overflow-visible">
              {BRANDS.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => handleBrandClickFromHome(brand)}
                  className="shrink-0 cursor-pointer rounded-full border border-[#d1d4db] bg-white px-[14px] py-[7px] font-sans text-[13.5px] font-semibold leading-[1.4] text-[#1b2a4a] whitespace-nowrap transition-colors hover:border-[#8e6e30] hover:text-[#8e6e30] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:text-[14px]"
                >
                  {brand}
                </button>
              ))}
            </div>
          </section>

          {/* Titre + Sélection de montures : Les plus demandés */}
          <section
            id="les-plus-demandes"
            aria-labelledby="titre-plus-demandes"
            className="flex w-full scroll-mt-[132px] flex-col gap-[24px] pt-[8px]"
          >
            <div className="flex flex-wrap items-end justify-between gap-[16px]">
              <div className="flex flex-col items-start gap-[8px]">
                <SignatureFilDor />
                <h2
                  id="titre-plus-demandes"
                  className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]"
                >
                  Les plus <span className="italic text-[#8e6e30]">demandés</span>
                </h2>
              </div>

              {searchQuery.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="cursor-pointer rounded-[999px] bg-[#e1e8e4] px-[14px] py-[6px] font-sans text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#d1d4db]"
                >
                  Recherche : « {searchQuery.trim()} » - Effacer ×
                </button>
              )}
            </div>

            {filteredHomeFrames.length > 0 ? (
              <div className="grid w-full grid-cols-2 gap-[12px] sm:gap-[20px] md:grid-cols-3 lg:grid-cols-5 lg:gap-[24px]">
                {filteredHomeFrames.map((frame) => (
                  <ProductCard
                    key={frame.id}
                    frame={frame}
                    isFavorite={Boolean(favorites[frame.id])}
                    onToggleFavorite={handleToggleFavorite}
                    onSelect={openProduct}
                    onQuickAdd={handleQuickAddFrame}
                    onTryOn={(f) => openTryOn(f)}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-start gap-[12px] rounded-[12px] border border-[#d1d4db] bg-white p-[24px]">
                <p className="font-sans text-[15px] text-[#49556e]">
                  Aucun modèle dans les plus demandés ne correspond à cette recherche.
                </p>
                <BoutonSecondaire onClick={() => setSearchQuery('')}>
                  Voir tous les modèles
                </BoutonSecondaire>
              </div>
            )}
          </section>

          {/* Rayonnages inspirés de Jumia par marque : Collection Prada, Cartier, Dior */}
          <section
            aria-label="Collections par marque"
            className="grid w-full grid-cols-1 gap-[20px] pt-[8px] lg:grid-cols-3"
          >
            {brandShelves.map((shelf) => (
              <div
                key={shelf.brand}
                className="flex flex-col overflow-hidden rounded-[16px] border border-[#d1d4db] bg-white shadow-[0px_4px_18px_rgba(27,42,74,0.06)]"
              >
                {/* Bandeau d'en-tête élégant façon rayonnage Jumia */}
                <div className="flex items-center justify-between gap-[12px] bg-[#1b2a4a] px-[18px] py-[13px] text-white">
                  <div className="min-w-0">
                    <h3 className="truncate font-serif text-[22px] font-bold leading-tight text-white">
                      {shelf.title}
                    </h3>
                    <p className="font-sans text-[11.5px] font-medium text-[#e3c683]">
                      {shelf.range}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleBrandClickFromHome(shelf.brand)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-[4px] rounded-full bg-white/12 px-[12px] py-[5px] font-sans text-[12.5px] font-semibold text-white transition-colors hover:bg-[#c5a059] hover:text-[#1b2a4a]"
                  >
                    <span>Voir plus</span>
                    <span aria-hidden="true">&gt;</span>
                  </button>
                </div>

                {/* Produits de la marque triés par prix croissant + bouton rapide + */}
                <div className="flex flex-1 flex-col justify-between gap-[12px] p-[14px]">
                  <p className="font-sans text-[12.5px] leading-[1.4] text-[#49556e]">
                    {shelf.tagline}
                  </p>

                  <div
                    className={`grid gap-[12px] ${
                      shelf.frames.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {shelf.frames.map((frame) => (
                      <ProductCard
                        key={frame.id}
                        frame={frame}
                        isFavorite={Boolean(favorites[frame.id])}
                        onToggleFavorite={handleToggleFavorite}
                        onSelect={openProduct}
                        onQuickAdd={handleQuickAddFrame}
                        onTryOn={(f) => openTryOn(f)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </section>

          {/* Bannière Mobile Lunettes de soleil (exact Figma 44:696) */}
          <section
            aria-label="Lunettes de soleil"
            className="flex items-center justify-between gap-[14px] rounded-[16px] bg-[#f3ecde] p-[18px] lg:hidden"
          >
            <div className="min-w-0 flex-1 space-y-[6px]">
              <p className="font-sans text-[12px] font-semibold tracking-[0.7px] text-[#8e6e30] uppercase">
                Lunettes de soleil
              </p>
              <p className="font-serif text-[22px] font-bold leading-[1.15] text-[#1b2a4a]">
                De 10 000 à 15 000 FCFA
              </p>
              <button
                type="button"
                onClick={() => openCatalog('femme', { category: 'Soleil' })}
                className="cursor-pointer font-sans text-[13.5px] font-semibold text-[#1b2a4a] underline underline-offset-4"
              >
                Voir les modèles
              </button>
            </div>
            <div className="flex h-[84px] w-[116px] shrink-0 items-center justify-center rounded-[12px] bg-white p-[8px]">
              <img
                src="/assets/360/moscot-soleil-trois-quarts.webp"
                alt="Lunettes de soleil Fila Optique"
                loading="lazy"
                decoding="async"
                className="max-h-full max-w-full object-contain"
              />
            </div>
          </section>

          {/* Titre + Collections Femme et Homme : Pour qui ? (Desktop) */}
          <section
            id="pour-qui"
            aria-labelledby="titre-pour-qui"
            className="hidden w-full flex-col gap-[24px] pt-[8px] lg:flex"
          >
            <div className="flex flex-col items-start gap-[8px]">
              <SignatureFilDor />
              <h2
                id="titre-pour-qui"
                className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]"
              >
                Pour <span className="italic text-[#8e6e30]">qui</span> ?
              </h2>
            </div>

            <div className="grid w-full grid-cols-1 gap-[24px] md:grid-cols-2">
              {COLLECTIONS.map((collection) => (
                <div
                  key={collection.id}
                  className="flex flex-col items-start gap-[16px] overflow-hidden rounded-[12px] bg-white p-[24px]"
                >
                  <div className="relative h-[210px] w-full shrink-0 overflow-hidden bg-[#f8f9fa]">
                    <img
                      src={collection.image}
                      alt={collection.imageAlt}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                  </div>
                  <h3 className="w-full font-serif text-[24px] font-semibold leading-[1.2] text-[#1b2a4a]">
                    {collection.title}
                  </h3>
                  <BoutonSecondaire
                    onClick={() => openCatalog(collection.id)}
                    className="w-[240px]"
                  >
                    {collection.buttonLabel}
                  </BoutonSecondaire>
                </div>
              ))}
            </div>
          </section>

          {/* Conseil et boutique */}
          <section
            aria-label="Conseil et boutique"
            className="grid w-full grid-cols-1 gap-[24px] rounded-[12px] bg-[#e1e8e4] p-[24px] font-sans text-[16px] font-normal leading-[1.5] text-[#1b2a4a] md:grid-cols-2"
          >
            <a
              href={shopSettings.shopInfo.whatsappUrl || WHATSAPP_URL}
              target="_blank"
              rel="noreferrer"
              className="block rounded-[8px] transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b2a4a]"
            >
              <p className="mb-0">Besoin d’un conseil ?</p>
              <p className="mb-0">
                Un opticien vous répond sur WhatsApp ({shopSettings.shopInfo.phonePrimary}) ou vous
                rappelle.
              </p>
            </a>

            <button
              type="button"
              onClick={() => setModal({ type: 'boutique' })}
              className="block cursor-pointer rounded-[8px] text-left transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b2a4a]"
            >
              <p className="mb-0">Notre boutique à Pikine</p>
              <p className="mb-0">
                {shopSettings.shopInfo.address} - {shopSettings.shopInfo.hours}
              </p>
            </button>
          </section>
        </main>
      )}
      </Suspense>

      {/* Pied de page Maison Fila Optique (Desktop & Mobile Accueil) */}
      <div className={page.kind === 'accueil' ? 'block' : 'hidden lg:block'}>
        <BoutiqueFooter
          shopSettings={shopSettings}
          onNavigateHome={() => {
            setSearchQuery('')
            navigateTo({ kind: 'accueil' })
          }}
          onOpenFemme={() => openCatalog('femme')}
          onOpenHomme={() => openCatalog('homme')}
          onOpenVue={() => openCatalog('femme', { category: 'Vue' })}
          onOpenSoleil={() => openCatalog('femme', { category: 'Soleil' })}
          onOpenTryOn={() => openTryOn(DEFAULT_TRYON_FRAME, true)}
          onOpenPrescription={() => openPrescription()}
          onOpenGuide={() => navigateTo({ kind: 'guide-verres' })}
          onOpenCallback={() => navigateTo({ kind: 'rappel' })}
          onOpenTrackOrder={() => setModal({ type: 'suivre-commande' })}
          onOpenBoutique={() => setModal({ type: 'boutique' })}
          onOpenAide={() => setModal({ type: 'aide' })}
          onOpenMentionsLegales={() => setModal({ type: 'mentions-legales' })}
          onOpenConfidentialite={() => setModal({ type: 'confidentialite' })}
          onOpenEquipe={() => navigateTo({ kind: 'equipe' })}
        />
      </div>

      {/* Studio Photos Boutique (import & détourage auto 1-clic Face / Côté / Arrière) */}
      {studioModalFrameId !== null && (
        <Suspense fallback={null}>
          <StudioPhotosModal
            initialFrameId={studioModalFrameId}
            onClose={() => setStudioModalFrameId(null)}
          />
        </Suspense>
      )}

      {/* Navigation & tiroir Mobile (exact Figma 44:696) */}
      <MobileMenuDrawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        onNavigateFemme={() => openCatalog('femme')}
        onNavigateHomme={() => openCatalog('homme')}
        onNavigateVue={() => openCatalog('femme', { category: 'Vue' })}
        onNavigateTryOn={() => openTryOn(DEFAULT_TRYON_FRAME, true)}
        onNavigatePrescription={() => openPrescription()}
        onNavigateGuide={() => navigateTo({ kind: 'guide-verres' })}
        onNavigateCallback={() => navigateTo({ kind: 'rappel' })}
        onOpenTrackOrder={() => setModal({ type: 'suivre-commande' })}
        onOpenBoutique={() => setModal({ type: 'boutique' })}
        onOpenEquipe={() => navigateTo({ kind: 'equipe' })}
      />

      {showMobileBottomTabs && (
        <MobileBottomNavBar
          activeTab={mobileActiveTab}
          cartCount={totalCartCount}
          showWhatsAppFab={
            page.kind === 'accueil' ||
            page.kind === 'catalogue-femme' ||
            page.kind === 'catalogue-homme'
          }
          onSelectHome={() => {
            setSearchQuery('')
            navigateTo({ kind: 'accueil' })
          }}
          onSelectCatalog={() => openCatalog('femme')}
          onSelectCart={() => navigateTo({ kind: 'panier' })}
          onSelectHelp={() => setModal({ type: 'aide' })}
        />
      )}

      {/* Notification discrète d'ajout rapide au panier (+) */}
      {quickAddToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-[16px] bottom-[84px] z-50 flex items-center gap-[10px] rounded-[12px] border border-[#c5a059]/60 bg-[#1b2a4a] px-[16px] py-[11px] font-sans text-[13.5px] font-semibold text-white shadow-[0_12px_28px_rgba(15,23,42,0.3)] lg:bottom-[24px]"
        >
          <span className="flex size-[20px] items-center justify-center rounded-full bg-[#c5a059] text-[#1b2a4a]">
            <svg className="size-[12px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </span>
          <span>{quickAddToast}</span>
          <button
            type="button"
            onClick={() => navigateTo({ kind: 'panier' })}
            className="ml-[4px] cursor-pointer text-[#e3c683] underline underline-offset-2 hover:text-white"
          >
            Voir panier
          </button>
        </div>
      )}

      {/* Fenêtres modales (Boutique, Aide, Tri, Zoom, Résultat essayage, Ordonnance reçue, Rappel, Panier) */}
      <AccueilModals
        modal={modal}
        shopSettings={shopSettings}
        onClose={() => setModal(null)}
        cartItems={cartLineItems.map((i) => i.frame)}
        onAddToCart={handleAddToCart}
        onRemoveFromCart={handleRemoveFromCartByIndex}
        sortOrder={activeCatalogSort}
        onChangeSortOrder={handleChangeSortOrder}
        onChooseFrameFromTryOn={openProduct}
        onNavigateHome={() => navigateTo({ kind: 'accueil' })}
        onNavigateCatalogFemme={() => openCatalog('femme')}
        onTrackOrder={(orderNumber, phone) => {
          setLastOrder((prev) => ({
            ...prev,
            orderNumber,
            phone,
          }))
          navigateTo({ kind: 'suivi' })
        }}
      />
    </div>
  )
}
