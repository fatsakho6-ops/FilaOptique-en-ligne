import { useEffect, useRef, useState } from 'react'
import {
  buildInitialTeamProducts,
  getOrderTabForStatus,
  INITIAL_TEAM_CALLBACKS,
  INITIAL_TEAM_NOTIFICATIONS,
  INITIAL_TEAM_ORDERS,
  INITIAL_TEAM_PRESCRIPTIONS,
  type TeamCallback,
  type TeamNotification,
  type TeamOrder,
  type TeamOrderTab,
  type TeamPrescription,
  type TeamProduct,
  type TeamToastIcon,
  type TeamToastState,
} from '../../data/equipeData'
import { formatFcfa } from '../../data/orderTypes'
import {
  EquipeCommandeDetailView,
  EquipeCommandesListView,
} from './EquipeCommandesViews'
import {
  IconBox,
  IconFileText,
  IconList,
  IconPhone,
  IconTruck,
} from './EquipeIcons'
import {
  EquipeCallModal,
  EquipeNoteModal,
  EquipeNotificationsPopover,
  EquipeReceiptModal,
  EquipeToastBanner,
} from './EquipeModalsAndToast'
import {
  EquipeAjouterModeleView,
  EquipeFaireDevisView,
  EquipeOrdonnancesView,
  EquipeProduitsView,
} from './EquipeOrdonnancesAndStockViews'
import {
  EquipeLivraisonsPaiementsView,
  EquipeRappelsView,
} from './EquipeRappelsAndPaiementsViews'
import { EquipeProformaView } from './EquipeProformaView'
import { EquipeParametresView } from './EquipeParametresView'
import {
  formatFrenchDeliveryDate,
  formatFrenchUpperDate,
  loadSavedProformas,
  saveActiveClientProforma,
  saveProformasList,
  getProformaTotal,
  type ProformaInvoiceData,
} from '../../data/proformaTypes'
import {
  hasActivePushSubscription,
  isIosInstallRequiredForPush,
  subscribeTeamWebPush,
} from '../../utils/webPushClient'
import {
  fetchTeamLiveSync,
  getStoredTeamMember,
  getTeamAuthToken,
  loginTeamServer,
  logoutTeamServer,
  resetAllBoutiqueSyncData,
  syncAgentOrderStatus,
  syncAgentProformaToClient,
  verifyTeamSessionServer,
  type TeamMemberSession,
} from '../../utils/boutiqueSync'

function playTeamNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, ctx.currentTime)
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.11)
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.38)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.4)
  } catch {
    // ignore autoplay restriction before user interaction
  }
}

type EquipeSection =
  | 'commandes'
  | 'ordonnances'
  | 'proforma'
  | 'definitive'
  | 'produits'
  | 'rappels'
  | 'paiements'
  | 'parametres'

interface EspaceEquipePageProps {
  onReturnToBoutique: () => void
  onPreviewClientTracking: () => void
  onPreviewClientUpload: () => void
  onPreviewClientDevis: () => void
  onPreviewClientProforma: () => void
  onPreviewClientCallback: () => void
  onSendProformaToClient?: (proforma: ProformaInvoiceData) => void
}

export function EspaceEquipePage({
  onReturnToBoutique,
  onPreviewClientTracking,
  onPreviewClientUpload,
  onPreviewClientDevis,
  onPreviewClientProforma,
  onPreviewClientCallback,
  onSendProformaToClient,
}: EspaceEquipePageProps) {
  // Authentification vérifiée côté serveur (/api/team-auth)
  const [teamMember, setTeamMember] = useState<TeamMemberSession | null>(() =>
    getTeamAuthToken() ? getStoredTeamMember() : null,
  )
  const isAuthenticated = Boolean(teamMember)
  const [checkingSession, setCheckingSession] = useState<boolean>(() => Boolean(getTeamAuthToken()))
  const [loginPhone, setLoginPhone] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  useEffect(() => {
    if (!getTeamAuthToken()) {
      setCheckingSession(false)
      return
    }
    let cancelled = false
    void verifyTeamSessionServer().then((member) => {
      if (cancelled) return
      setTeamMember(member)
      setCheckingSession(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Core workspace navigation
  const [activeSection, setActiveSection] = useState<EquipeSection>('commandes')
  const [orderTab, setOrderTab] = useState<TeamOrderTab>('nouvelles')
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [selectedRxId, setSelectedRxId] = useState<string>(INITIAL_TEAM_PRESCRIPTIONS[0]?.id ?? '')
  const [proformaTargetRxId, setProformaTargetRxId] = useState<string | null>(null)
  const [convertedDefinitiveDraft, setConvertedDefinitiveDraft] =
    useState<ProformaInvoiceData | null>(null)
  const [savedProformas, setSavedProformas] = useState<ProformaInvoiceData[]>(loadSavedProformas)
  const [quotingRx, setQuotingRx] = useState<TeamPrescription | null>(null)
  const [productEditorMode, setProductEditorMode] = useState<'none' | 'add' | 'edit'>('none')
  const [editingProduct, setEditingProduct] = useState<TeamProduct | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Live stateful data
  const [orders, setOrders] = useState<TeamOrder[]>(INITIAL_TEAM_ORDERS)
  const [prescriptions, setPrescriptions] = useState<TeamPrescription[]>(
    INITIAL_TEAM_PRESCRIPTIONS,
  )
  const [products, setProducts] = useState<TeamProduct[]>(buildInitialTeamProducts)
  const [callbacks, setCallbacks] = useState<TeamCallback[]>(INITIAL_TEAM_CALLBACKS)
  const [notifications, setNotifications] = useState<TeamNotification[]>(
    INITIAL_TEAM_NOTIFICATIONS,
  )

  // Overlays & Toasts
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [activeCallModal, setActiveCallModal] = useState<TeamCallback | null>(null)
  const [activeNoteModal, setActiveNoteModal] = useState<TeamCallback | null>(null)
  const [activeReceiptOrder, setActiveReceiptOrder] = useState<TeamOrder | null>(null)
  const [toast, setToast] = useState<TeamToastState | null>(null)
  const [teamPushActive, setTeamPushActive] = useState(false)
  const [teamPushLoading, setTeamPushLoading] = useState(false)
  const iosNeedsHomeScreen = isIosInstallRequiredForPush()

  useEffect(() => {
    // Enregistrement du service worker uniquement à la demande (clic sur Activer les notifications)
    void hasActivePushSubscription().then((active) => setTeamPushActive(active))
  }, [])

  // Ouvre directement la commande ou l'ordonnance ciblée par un clic sur une notification push
  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const targetOrder = params.get('order')
    const targetRx = params.get('rx')
    if (targetOrder && orders.some((o) => o.id === targetOrder)) {
      setActiveSection('commandes')
      setSelectedOrderId(targetOrder)
      window.history.replaceState(null, '', window.location.pathname)
    } else if (targetRx) {
      const rxMatch = prescriptions.find((p) => p.id === targetRx || p.orderId === targetRx)
      if (rxMatch) {
        setActiveSection('ordonnances')
        setSelectedRxId(rxMatch.id)
        window.history.replaceState(null, '', window.location.pathname)
      }
    }
  }, [isAuthenticated, orders, prescriptions])

  const handleEnableTeamPush = async () => {
    setTeamPushLoading(true)
    const res = await subscribeTeamWebPush()
    setTeamPushLoading(false)
    if (res.ok) {
      setTeamPushActive(true)
      showToast('Notifications push activées sur cet appareil.', 'check')
    } else {
      showToast(res.message, 'message')
    }
  }

  const showToast = (message: string, icon: TeamToastIcon = 'check') => {
    setToast({ id: Date.now(), message, icon })
  }

  // Synchronisation temps réel avec la boutique Client (commandes, ordonnances, rappels, notifications)
  const seenRemoteNotifIdsRef = useRef<Set<string>>(new Set())
  const hasInitialSyncRef = useRef(false)

  useEffect(() => {
    if (!isAuthenticated) return
    let cancelled = false

    const pullRemote = async () => {
      const synced = await fetchTeamLiveSync()
      if (cancelled) return
      if (!synced) {
        if (!getTeamAuthToken()) {
          setTeamMember(null)
          setLoginError('Session expirée. Veuillez vous reconnecter.')
        }
        return
      }

      if (synced.orders.length > 0) {
        setOrders((prev) => {
          const remoteMap = new Map(synced.orders.map((o) => [o.id, o]))
          const remaining = prev.filter((o) => !remoteMap.has(o.id))
          return [...synced.orders, ...remaining]
        })
      }

      if (synced.prescriptions.length > 0) {
        setPrescriptions((prev) => {
          const remoteIds = new Set(synced.prescriptions.map((p) => p.id))
          return [...synced.prescriptions, ...prev.filter((p) => !remoteIds.has(p.id))]
        })
        setSelectedRxId((curr) => curr || synced.prescriptions[0].id)
      }

      if (synced.callbacks.length > 0) {
        setCallbacks((prev) => {
          const remoteIds = new Set(synced.callbacks.map((c) => c.id))
          return [...synced.callbacks, ...prev.filter((c) => !remoteIds.has(c.id))]
        })
      }

      if (synced.proformas.length > 0) {
        setSavedProformas((prev) => {
          const remoteIds = new Set(synced.proformas.map((p) => p.id))
          return [...synced.proformas, ...prev.filter((p) => !remoteIds.has(p.id))]
        })
      }

      if (synced.notifications.length > 0) {
        const freshlyArrived = synced.notifications.filter(
          (n) => !seenRemoteNotifIdsRef.current.has(n.id),
        )
        synced.notifications.forEach((n) => seenRemoteNotifIdsRef.current.add(n.id))

        setNotifications((prev) => {
          const existingIds = new Set(prev.map((n) => n.id))
          const toAdd = synced.notifications.filter((n) => !existingIds.has(n.id))
          return toAdd.length > 0 ? [...toAdd, ...prev] : prev
        })

        if (hasInitialSyncRef.current && freshlyArrived.length > 0) {
          const latest = freshlyArrived[0]
          showToast(`${latest.title} - ${latest.body}`, latest.kind === 'callback' ? 'phone' : 'bag')
          playTeamNotificationChime()
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification(`Fila Optique - ${latest.title}`, { body: latest.body })
            } catch {
              // ignore notification error on mobile browsers
            }
          }
        }
      }

      hasInitialSyncRef.current = true
    }

    void pullRemote()
    const intervalId = window.setInterval(() => {
      void pullRemote()
    }, 4000)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!loginPhone.trim() || loginPassword.trim().length < 6) {
      setLoginError('Veuillez saisir votre téléphone et votre mot de passe équipe.')
      return
    }
    setLoginError(null)
    setLoginLoading(true)
    const result = await loginTeamServer(loginPhone, loginPassword)
    setLoginLoading(false)
    if (!result.ok) {
      setLoginError(result.error)
      return
    }
    setTeamMember(result.member)
    setLoginPassword('')
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      void Notification.requestPermission().catch(() => {})
    }
  }

  const handleLogout = () => {
    void logoutTeamServer()
    setTeamMember(null)
    setSelectedOrderId(null)
    setQuotingRx(null)
    setProductEditorMode('none')
    setNotificationsOpen(false)
    setOrders([])
    setPrescriptions([])
    setCallbacks([])
    setNotifications([])
  }

  // Live counts for sidebar badges
  const newOrdersCount = orders.filter((o) => getOrderTabForStatus(o.status) === 'nouvelles').length
  const pendingRxCount = prescriptions.filter((p) => p.status === 'À vérifier').length
  const pendingCallbacksCount = callbacks.filter((c) => c.status === 'À rappeler').length
  const unreadNotifsCount = notifications.filter((n) => n.unread).length

  const goSection = (sec: EquipeSection) => {
    setActiveSection(sec)
    setSelectedOrderId(null)
    setQuotingRx(null)
    setProductEditorMode('none')
    setEditingProduct(null)
    setMobileMenuOpen(false)
  }

  // Order status progression
  const handleAdvanceOrderStatus = (order: TeamOrder) => {
    const isPickup = order.reception === 'Retrait boutique'
    let nextStatus = order.status
    let toastMessage = ''
    let toastIcon: TeamToastIcon = 'check'

    if (order.status === 'nouvelle') {
      nextStatus = 'en-preparation'
      toastMessage = `Commande ${order.id} passée en préparation - ${order.clientName} prévenu.`
      toastIcon = 'message'
    } else if (order.status === 'en-preparation') {
      nextStatus = isPickup ? 'prete' : 'en-livraison'
      toastMessage = isPickup
        ? `Commande ${order.id} prête en boutique - ${order.clientName} prévenu par SMS.`
        : `Livraison lancée pour ${order.id} - ${order.clientName} prévenu.`
      toastIcon = 'message'
    } else if (order.status === 'prete') {
      nextStatus = 'retiree'
      toastMessage = `Commande ${order.id} retirée et payée en boutique (${formatFcfa(order.total)}).`
      toastIcon = 'bag'
    } else if (order.status === 'en-livraison') {
      nextStatus = 'livree'
      toastMessage = `Commande ${order.id} marquée livrée (${order.clientName}).`
      toastIcon = 'check'
    }

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== order.id) return o
        const settled = nextStatus === 'livree' || nextStatus === 'retiree'
        return {
          ...o,
          status: nextStatus,
          paidAmount: settled ? o.total : o.paidAmount,
          remainingAmount: settled ? 0 : o.remainingAmount,
          paymentBadge: settled ? `${o.paymentMethodLabel.split(' - ')[0]} - payé`: o.paymentBadge,
        }
      }),
    )
    if (toastMessage) showToast(toastMessage, toastIcon)
    void syncAgentOrderStatus(order.id, nextStatus)
  }

  const handleOpenPrescriptionByOrderId = (orderId: string) => {
    const match = prescriptions.find((p) => p.orderId === orderId)
    setActiveSection('ordonnances')
    setSelectedOrderId(null)
    setQuotingRx(null)
    if (match) setSelectedRxId(match.id)
  }

  const handleValidateAndOpenQuote = (rx: TeamPrescription) => {
    setPrescriptions((prev) =>
      prev.map((p) => (p.id === rx.id && p.status === 'À vérifier' ? { ...p, status: 'Vérifiée' } : p)),
    )
    setOrders((prev) =>
      prev.map((o) =>
        o.id === rx.orderId
          ? {
              ...o,
              prescriptionStatus: 'Vérifiée',
              prescriptionVerifiedBy: teamMember?.name || 'Magnone Biteye',
            }
          : o,
      ),
    )
    setQuotingRx({ ...rx, status: 'Vérifiée' })
    showToast(`Ordonnance de ${rx.clientName} validée.`, 'check')
  }

  const handleSendQuote = (payload: {
    rx: TeamPrescription
    frameName: string
    framePrice: number
    lensOption: string
    lensPrice: number
    delayLabel: string
    message: string
    channel: 'SMS' | 'WhatsApp'
  }) => {
    const total = payload.framePrice + payload.lensPrice
    setPrescriptions((prev) =>
      prev.map((p) => (p.id === payload.rx.id ? { ...p, status: 'Devis envoyé' } : p)),
    )
    setOrders((prev) =>
      prev.map((o) =>
        o.id === payload.rx.orderId
          ? {
              ...o,
              total: total + (o.reception === 'Livraison' ? 2000 : 0),
              remainingAmount: Math.max(0, total + (o.reception === 'Livraison' ? 2000 : 0) - o.paidAmount),
              paymentBadge:
                o.paidAmount > 0 ? o.paymentBadge : `Devis envoyé (${payload.channel})`,
            }
          : o,
      ),
    )
    showToast(
      `Devis de ${formatFcfa(total)} envoyé à ${payload.rx.clientName} par ${payload.channel}.`,
      'message',
    )
  }

  const handleSendProforma = (proforma: ProformaInvoiceData, rxId?: string) => {
    const nextList = [proforma, ...savedProformas.filter((p) => p.id !== proforma.id)]
    setSavedProformas(nextList)
    saveProformasList(nextList)
    saveActiveClientProforma(proforma)
    onSendProformaToClient?.(proforma)
    void syncAgentProformaToClient(proforma)

    const total = getProformaTotal(proforma)
    if (rxId) {
      setPrescriptions((prev) =>
        prev.map((p) => (p.id === rxId ? { ...p, status: 'Devis envoyé' } : p)),
      )
    }
    if (proforma.orderId) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === proforma.orderId
            ? {
                ...o,
                prescriptionStatus: 'Vérifiée',
                prescriptionVerifiedBy: teamMember?.name || 'Magnone Biteye',
                total: total + (o.reception === 'Livraison' ? 2000 : 0),
                remainingAmount: Math.max(
                  0,
                  total + (o.reception === 'Livraison' ? 2000 : 0) - o.paidAmount,
                ),
                paymentBadge:
                  o.paidAmount > 0 ? o.paymentBadge : `Proforma N° ${proforma.proformaNumber}`,
              }
            : o,
        ),
      )
    }

    const labelKind =
      proforma.invoiceCategory === 'definitive' ? 'Facture définitive' : 'Facture proforma'
    showToast(
      `${labelKind} N° ${proforma.proformaNumber} (${formatFcfa(total)}) envoyée à ${proforma.firstName} ${proforma.lastName}.`,
      'message',
    )
  }

  const handleConvertProformaToDefinitive = (proforma: ProformaInvoiceData) => {
    const converted: ProformaInvoiceData = {
      ...proforma,
      id: `definitive-${Date.now()}`,
      invoiceCategory: 'definitive',
      dateLabel: formatFrenchUpperDate(),
      dateLivraison: formatFrenchDeliveryDate(),
      status: 'Brouillon',
      sentAtLabel: undefined,
    }
    setConvertedDefinitiveDraft(converted)
    setProformaTargetRxId(null)
    setActiveSection('definitive')
    showToast(
      `Proforma N° ${proforma.proformaNumber} préparée en Facture définitive.`,
      'check',
    )
  }

  const handleSaveProduct = (product: TeamProduct, isEdit: boolean) => {
    setProducts((prev) => {
      if (isEdit) {
        return prev.map((p) => (p.id === product.id ? product : p))
      }
      return [product, ...prev]
    })
    setProductEditorMode('none')
    setEditingProduct(null)
    showToast(
      isEdit
        ? `Modèle « ${product.name} » mis à jour.`
        : `Modèle « ${product.name} » ajouté au catalogue.`,
      'check',
    )
  }

  const handleMarkCallbackRecalled = (id: string, note: string) => {
    const target = callbacks.find((c) => c.id === id)
    setCallbacks((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              status: 'Rappelé',
              note,
              recalledBy: teamMember?.name || 'Magnone Biteye',
              recalledAtLabel: 'Aujourd\'hui à l\'instant',
            }
          : c,
      ),
    )
    setActiveCallModal(null)
    if (target) {
      showToast(`${target.clientName} marqué rappelé - note visible par l'équipe.`, 'check')
    }
  }

  const handleNotificationClick = (item: TeamNotification) => {
    setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, unread: false } : n)))
    setNotificationsOpen(false)
    setQuotingRx(null)
    setProductEditorMode('none')
    setActiveSection(item.targetSection)
    if (item.targetSection === 'commandes' && item.targetId) {
      setSelectedOrderId(item.targetId)
    } else if (item.targetSection === 'ordonnances' && item.targetId) {
      setSelectedRxId(item.targetId)
      setSelectedOrderId(null)
    } else {
      setSelectedOrderId(null)
    }
  }

  // ==============================================================
  // SCREEN 12 - CONNEXION ÉQUIPE (vérifiée côté serveur)
  // ==============================================================
  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f9fa] font-sans text-[15px] text-[#49556e]">
        Vérification de votre session équipe...
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="grid min-h-screen w-full grid-cols-1 bg-[#f8f9fa] lg:grid-cols-2">
        {/* Left Navy Visual Panel */}
        <div className="relative flex min-h-[340px] flex-col justify-between overflow-hidden bg-[#1b2a4a] px-[32px] py-[40px] text-white md:px-[64px] md:py-[56px]">
          <img
            src="/assets/hero-collection.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full object-cover opacity-30 mix-blend-luminosity"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#1b2a4a]/92 via-[#1b2a4a]/84 to-[#121e36]/92"
          />

          <div className="relative z-10">
            <button
              type="button"
              onClick={onReturnToBoutique}
              className="inline-flex cursor-pointer items-center gap-[6px] font-sans text-[13px] font-medium text-[#f3ecde]/85 transition-colors hover:text-[#c5a059]"
            > Retour à la boutique en ligne
            </button>
          </div>

          <div className="relative z-10 my-auto max-w-[480px] py-[32px]">
            <div className="inline-flex h-[50px] w-[179px] items-center rounded-[8px] bg-[#1b2a4a]/70 px-[6px]">
              <img
                src="/assets/logo-fila-optique-blanc.png"
                alt="Fila Optique"
                className="h-[44px] w-[164px] object-contain"
              />
            </div>

            <h1 className="mt-[20px] font-serif text-[44px] font-bold leading-[1.08] text-white md:text-[48px]">
              Espace équipe
            </h1>
            <p className="mt-[14px] font-sans text-[16px] leading-[1.55] text-white/90">
              Suivez les commandes, les ordonnances, le stock et les clients à rappeler, au même
              endroit.
            </p>
          </div>

          <div className="relative z-10 font-sans text-[12.5px] text-white/65">
            Fila Optique - Pikine, en face Saf Bar - NINEA 010039510
          </div>
        </div>

        {/* Right Login Form Panel */}
        <div className="flex items-center justify-center px-[24px] py-[48px] md:px-[56px]">
          <form onSubmit={(e) => void handleLogin(e)} className="w-full max-w-[400px] space-y-[20px]">
            <div>
              <h2 className="font-serif text-[34px] font-bold leading-[1.15] text-[#1b2a4a]">
                Connexion
              </h2>
              <p className="mt-[6px] font-sans text-[15.5px] text-[#49556e]">
                Accès sécurisé réservé à l'équipe de la boutique.
              </p>
            </div>

            <div className="space-y-[6px]">
              <label
                htmlFor="equipe-phone"
                className="block font-sans text-[14px] font-semibold text-[#1b2a4a]"
              >
                Téléphone
              </label>
              <input
                id="equipe-phone"
                type="tel"
                autoComplete="username"
                placeholder="77 000 00 00"
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                className="h-[48px] w-full rounded-[8px] border-2 border-[#1b2a4a] bg-white px-[14px] font-sans text-[16px] text-[#1b2a4a] outline-none transition-colors focus:border-[#c5a059]"
              />
            </div>

            <div className="space-y-[6px]">
              <label
                htmlFor="equipe-password"
                className="block font-sans text-[14px] font-semibold text-[#1b2a4a]"
              >
                Mot de passe
              </label>
              <input
                id="equipe-password"
                type="password"
                autoComplete="current-password"
                placeholder="Mot de passe personnel"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="h-[48px] w-full rounded-[8px] border-2 border-[#1b2a4a] bg-white px-[14px] font-sans text-[16px] text-[#1b2a4a] outline-none transition-colors focus:border-[#c5a059]"
              />
            </div>

            {loginError && (
              <p className="rounded-[10px] bg-red-50 px-[12px] py-[9px] font-sans text-[13px] font-medium text-red-700">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[16px] font-bold text-white shadow-[0_4px_10px_rgba(27,42,74,0.22)] transition-all hover:bg-[#24365c] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loginLoading ? 'Vérification en cours...' : 'Se connecter'}
            </button>

            <p className="font-sans text-[13px] text-[#49556e]">
              Mot de passe oublié ? Demandez au gérant Magnone Biteye.
            </p>
          </form>
        </div>
      </div>
    )
  }

  // ==============================================================
  // AUTHENTICATED BACK-OFFICE SHELL
  // ==============================================================
  const navItems: {
    id: EquipeSection
    label: string
    badge?: number
    icon: React.ReactNode
  }[] = [
    {
      id: 'commandes',
      label: 'Commandes',
      badge: newOrdersCount > 0 ? newOrdersCount : undefined,
      icon: <IconList size={17} />,
    },
    {
      id: 'ordonnances',
      label: 'Ordonnances',
      badge: pendingRxCount > 0 ? pendingRxCount : undefined,
      icon: <IconFileText size={17} />,
    },
    {
      id: 'proforma',
      label: 'Factures proforma',
      badge:
        savedProformas.filter((p) => p.invoiceCategory === 'proforma').length > 0
          ? savedProformas.filter((p) => p.invoiceCategory === 'proforma').length
          : undefined,
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6 3h9l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M15 3v5h5M8.5 13h7M8.5 17h5M8.5 9h3"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
    {
      id: 'definitive',
      label: 'Factures définitives',
      badge:
        savedProformas.filter((p) => p.invoiceCategory === 'definitive').length > 0
          ? savedProformas.filter((p) => p.invoiceCategory === 'definitive').length
          : undefined,
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M6 3h9l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="m9 14.5 2 2 4.5-4.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    {
      id: 'produits',
      label: 'Produits et stock',
      icon: <IconBox size={17} />,
    },
    {
      id: 'rappels',
      label: 'Clients à rappeler',
      badge: pendingCallbacksCount > 0 ? pendingCallbacksCount : undefined,
      icon: <IconPhone size={17} />,
    },
    {
      id: 'paiements',
      label: 'Livraisons et paiements',
      icon: <IconTruck size={17} />,
    },
    {
      id: 'parametres',
      label: 'Paramètres',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
  ]

  const selectedOrder = selectedOrderId
    ? orders.find((o) => o.id === selectedOrderId) ?? null
    : null

  return (
    <div className="flex min-h-screen w-full bg-[#f8f9fa] text-[#1b2a4a]">
      {/* Mobile Header Bar */}
      <div className="fila-no-print fixed top-0 right-0 left-0 z-30 flex h-[60px] items-center justify-between bg-[#1b2a4a] px-[16px] text-white lg:hidden">
        <div className="flex items-center gap-[10px]">
          <img
            src="/assets/logo-fila-optique-blanc.png"
            alt="Fila Optique"
            className="h-[32px] w-auto object-contain"
          />
          <span className="font-sans text-[12px] font-medium text-[#c5a059]">Espace équipe</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="rounded-[8px] border border-white/25 px-[12px] py-[6px] font-sans text-[13px] font-semibold text-white"
        >
          {mobileMenuOpen ? 'Fermer' : 'Menu'}
        </button>
      </div>

      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#0f172a]/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Fixed Navy Sidebar */}
      <aside
        className={`fila-no-print fixed top-0 bottom-0 left-0 z-40 flex w-[248px] shrink-0 flex-col justify-between bg-[#1b2a4a] px-[16px] py-[22px] text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Logo & Subtitle */}
          <div className="px-[4px]">
            <button
              type="button"
              onClick={onReturnToBoutique}
              title="Retourner sur la boutique en ligne"
              className="block cursor-pointer text-left"
            >
              <img
                src="/assets/logo-fila-optique-blanc.png"
                alt="Fila Optique"
                className="h-[44px] w-[158px] object-contain"
              />
            </button>
            <p className="mt-[6px] font-sans text-[13px] font-medium text-[#c5a059]">
              Espace équipe
            </p>
          </div>

          {/* Navigation */}
          <nav className="mt-[28px] space-y-[6px]" aria-label="Menu espace équipe">
            {navItems.map((item) => {
              const active = activeSection === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goSection(item.id)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-[10px] rounded-[10px] px-[14px] py-[11px] text-left font-sans text-[13.5px] font-semibold transition-colors ${
                    active
                      ? 'bg-white text-[#1b2a4a] shadow-xs'
                      : 'text-white/90 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-[11px]">
                    <span className={active ? 'text-[#1b2a4a]' : 'text-white/80'}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>

                  {item.badge !== undefined && (
                    <span className="inline-flex size-[22px] shrink-0 items-center justify-center rounded-full bg-[#c5a059] font-sans text-[11.5px] font-bold text-[#1b2a4a]">
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Bottom Logged-in User & Boutique link */}
        <div className="space-y-[10px] border-t border-white/12 px-[6px] pt-[16px]">
          <button
            type="button"
            onClick={() => void handleEnableTeamPush()}
            disabled={teamPushLoading}
            className={`flex w-full cursor-pointer items-center justify-center gap-[8px] rounded-[10px] px-[12px] py-[9px] font-sans text-[12.5px] font-bold transition-colors ${
              teamPushActive
                ? 'border border-[#6b8e78] bg-[#6b8e78]/20 text-[#d1fae5]'
                : 'bg-[#c5a059] text-[#1b2a4a] hover:bg-[#d8b46d]'
            }`}
          >
            <span>
              {teamPushLoading
                ? 'Activation...'
                : teamPushActive
                  ? 'Notifications actives'
                  : 'Activer les notifications'}
            </span>
          </button>
          {iosNeedsHomeScreen && !teamPushActive && (
            <p className="rounded-[8px] bg-white/10 px-[10px] py-[7px] font-sans text-[11px] leading-[1.4] text-[#f3ecde]">
              iPhone : ajoutez le site à l'écran d'accueil pour recevoir les notifications.
            </p>
          )}
          <div className="font-sans text-[12.5px] leading-[1.45] text-white/85">
            <p>Connecté : {teamMember?.name || 'Magnone Biteye'},</p>
            <p>{teamMember?.role || 'opticien et gérant'}</p>
          </div>
          <div className="flex flex-col items-start gap-[6px]">
            <button
              type="button"
              onClick={handleLogout}
              className="cursor-pointer font-sans text-[12.5px] font-medium text-[#f3ecde] underline underline-offset-4 transition-colors hover:text-[#c5a059]"
            >
              Se déconnecter
            </button>
            <button
              type="button"
              onClick={onReturnToBoutique}
              className="cursor-pointer font-sans text-[12px] text-white/65 transition-colors hover:text-white"
            >
              Voir la boutique client </button>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Remettre à 0 toutes les commandes, ordonnances, rappels et factures de test ?',
                  )
                ) {
                  void resetAllBoutiqueSyncData().then(() => {
                    setOrders([])
                    setPrescriptions([])
                    setCallbacks([])
                    setNotifications([])
                    setSavedProformas([])
                    setSelectedOrderId(null)
                    setSelectedRxId('')
                    saveProformasList([])
                    saveActiveClientProforma(null)
                    showToast('Données réinitialisées à 0. Boutique prête !', 'check')
                  })
                }
              }}
              className="cursor-pointer font-sans text-[11.5px] text-white/45 transition-colors hover:text-[#fca5a5]"
            >
              Réinitialiser à 0
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="min-w-0 flex-1 px-[20px] pt-[80px] pb-[44px] md:px-[36px] lg:pt-[32px]">
        <div className="mx-auto max-w-[1040px]">
          {!teamPushActive && (
            <div className="fila-no-print mb-[18px] flex flex-wrap items-center justify-between gap-[12px] rounded-[12px] border border-[#c5a059] bg-[#fbf7ee] px-[16px] py-[12px]">
              <div className="min-w-0 flex-1">
                <p className="font-sans text-[13.5px] font-semibold text-[#1b2a4a]">
                  Recevez chaque nouvelle commande en notification sur votre téléphone
                </p>
                {iosNeedsHomeScreen && (
                  <p className="mt-[2px] font-sans text-[12px] text-[#7a5c1e]">
                    Sur iPhone : ajoutez le site à l'écran d'accueil (Partager puis Sur l'écran d'accueil) pour recevoir les notifications.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => void handleEnableTeamPush()}
                disabled={teamPushLoading}
                className="shrink-0 cursor-pointer rounded-[10px] bg-[#1b2a4a] px-[16px] py-[9px] font-sans text-[13px] font-semibold text-white transition-colors hover:bg-[#111c33] disabled:opacity-65"
              >
                {teamPushLoading ? 'Activation...' : 'Activer les notifications'}
              </button>
            </div>
          )}
          {activeSection === 'commandes' &&
            (selectedOrder ? (
              <EquipeCommandeDetailView
                order={selectedOrder}
                onBack={() => setSelectedOrderId(null)}
                onAdvanceStatus={handleAdvanceOrderStatus}
                onNotifyClient={(o) =>
                  showToast(`${o.clientName} prévenu par WhatsApp / SMS (${o.id}).`, 'message')
                }
                onCallClient={(o) =>
                  showToast(
                    `Appel lancé vers ${o.clientName} (${o.phone}) depuis le téléphone de la boutique.`,
                    'phone',
                  )
                }
                onOpenPrescription={handleOpenPrescriptionByOrderId}
                onOpenReceipt={(o) => setActiveReceiptOrder(o)}
                unreadNotificationsCount={unreadNotifsCount}
                onOpenNotifications={() => setNotificationsOpen((v) => !v)}
              />
            ) : (
              <EquipeCommandesListView
                orders={orders}
                activeTab={orderTab}
                onSelectTab={setOrderTab}
                onOpenOrder={(id) => setSelectedOrderId(id)}
                pendingRxCount={pendingRxCount}
                pendingCallbacksCount={pendingCallbacksCount}
                unreadNotificationsCount={unreadNotifsCount}
                onOpenNotifications={() => setNotificationsOpen((v) => !v)}
                onNavigateSection={goSection}
                onPreviewClientTracking={onPreviewClientTracking}
              />
            ))}

          {activeSection === 'ordonnances' &&
            (quotingRx ? (
              <EquipeFaireDevisView
                rx={quotingRx}
                onSendQuote={handleSendQuote}
                onCancel={() => setQuotingRx(null)}
                onPreviewClientDevis={onPreviewClientDevis}
                unreadNotificationsCount={unreadNotifsCount}
                onOpenNotifications={() => setNotificationsOpen((v) => !v)}
              />
            ) : (
              <EquipeOrdonnancesView
                prescriptions={prescriptions}
                selectedId={selectedRxId}
                onSelectId={setSelectedRxId}
                onValidateAndOpenQuote={handleValidateAndOpenQuote}
                onOpenProformaForRx={(rx) => {
                  setProformaTargetRxId(rx.id)
                  setActiveSection('proforma')
                }}
                onCallClient={(name, phone) =>
                  showToast(
                    `Appel lancé vers ${name} (${phone}) depuis le téléphone de la boutique.`,
                    'phone',
                  )
                }
                onRequestNewPhoto={(rx) =>
                  showToast(
                    `Demande de nouvelle photo nette envoyée à ${rx.clientName} par WhatsApp.`,
                    'message',
                  )
                }
                unreadNotificationsCount={unreadNotifsCount}
                onOpenNotifications={() => setNotificationsOpen((v) => !v)}
                onPreviewClientUpload={onPreviewClientUpload}
              />
            ))}

          {(activeSection === 'proforma' || activeSection === 'definitive') && (
            <EquipeProformaView
              mode={activeSection}
              prescriptions={prescriptions}
              savedInvoices={savedProformas}
              initialPrescriptionId={proformaTargetRxId}
              initialDraftOverride={
                activeSection === 'definitive' ? convertedDefinitiveDraft : null
              }
              onClearDraftOverride={() => setConvertedDefinitiveDraft(null)}
              onSendInvoiceToClient={handleSendProforma}
              onConvertToDefinitive={handleConvertProformaToDefinitive}
              onPreviewClientProforma={onPreviewClientProforma}
              unreadNotificationsCount={unreadNotifsCount}
              onOpenNotifications={() => setNotificationsOpen((v) => !v)}
            />
          )}

          {activeSection === 'produits' &&
            (productEditorMode !== 'none' ? (
              <EquipeAjouterModeleView
                editingProduct={editingProduct}
                onSave={handleSaveProduct}
                onCancel={() => {
                  setProductEditorMode('none')
                  setEditingProduct(null)
                }}
                onPhotoAdded={() => showToast('Photo ajoutée au modèle.', 'camera')}
                unreadNotificationsCount={unreadNotifsCount}
                onOpenNotifications={() => setNotificationsOpen((v) => !v)}
              />
            ) : (
              <EquipeProduitsView
                products={products}
                onOpenAddModel={() => {
                  setEditingProduct(null)
                  setProductEditorMode('add')
                }}
                onEditModel={(p) => {
                  setEditingProduct(p)
                  setProductEditorMode('edit')
                }}
                unreadNotificationsCount={unreadNotifsCount}
                onOpenNotifications={() => setNotificationsOpen((v) => !v)}
              />
            ))}

          {activeSection === 'rappels' && (
            <EquipeRappelsView
              callbacks={callbacks}
              onOpenCallModal={(cb) => setActiveCallModal(cb)}
              onOpenNoteModal={(cb) => setActiveNoteModal(cb)}
              onPreviewClientCallback={onPreviewClientCallback}
              unreadNotificationsCount={unreadNotifsCount}
              onOpenNotifications={() => setNotificationsOpen((v) => !v)}
            />
          )}

          {activeSection === 'paiements' && (
            <EquipeLivraisonsPaiementsView
              orders={orders}
              onOpenOrder={(id) => {
                setActiveSection('commandes')
                setSelectedOrderId(id)
              }}
              onOpenPrescription={handleOpenPrescriptionByOrderId}
              onMarkDelivered={(o) => handleAdvanceOrderStatus(o)}
              onNotifyPickup={(o) =>
                showToast(
                  `${o.clientName} prévenu : commande ${o.id} prête au retrait en boutique.`,
                  'message',
                )
              }
              onOpenReceipt={(o) => setActiveReceiptOrder(o)}
              unreadNotificationsCount={unreadNotifsCount}
              onOpenNotifications={() => setNotificationsOpen((v) => !v)}
            />
          )}

          {activeSection === 'parametres' && (
            <EquipeParametresView
              currentMember={teamMember}
              unreadNotificationsCount={unreadNotifsCount}
              onOpenNotifications={() => setNotificationsOpen((v) => !v)}
              onPushStatusChanged={(active) => setTeamPushActive(active)}
              onShowToast={(msg, icon) => showToast(msg, icon ?? 'check')}
            />
          )}
        </div>
      </main>

      {/* Luxury Redesigned Overlays & Warm Toast */}
      {notificationsOpen && (
        <EquipeNotificationsPopover
          notifications={notifications}
          onClose={() => setNotificationsOpen(false)}
          onClickItem={handleNotificationClick}
          onMarkAllRead={() => {
            setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
            showToast('Toutes les notifications sont marquées comme lues.', 'check')
          }}
        />
      )}

      {activeCallModal && (
        <EquipeCallModal
          callbackItem={activeCallModal}
          onClose={() => setActiveCallModal(null)}
          onMarkRecalled={handleMarkCallbackRecalled}
        />
      )}

      {activeNoteModal && (
        <EquipeNoteModal
          callbackItem={activeNoteModal}
          onClose={() => setActiveNoteModal(null)}
        />
      )}

      {activeReceiptOrder && (
        <EquipeReceiptModal
          order={activeReceiptOrder}
          onClose={() => setActiveReceiptOrder(null)}
          onSendWhatsApp={(o) => {
            setActiveReceiptOrder(null)
            showToast(`Reçu ${o.id} envoyé par WhatsApp à ${o.clientName}.`, 'message')
          }}
        />
      )}

      <EquipeToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
