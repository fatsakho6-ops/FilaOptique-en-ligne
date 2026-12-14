import {
  formatShortAmount,
  getOrderTabForStatus,
  type TeamOrder,
  type TeamOrderStatus,
  type TeamOrderTab,
} from '../../data/equipeData'
import { formatFcfa } from '../../data/orderTypes'
import {
  IconBell,
  IconCheck,
  IconFileText,
  IconList,
  IconMessageCircle,
  IconPhone,
  IconReceipt,
  IconTruck,
} from './EquipeIcons'

export function EquipeCommandesListView({
  orders,
  activeTab,
  onSelectTab,
  onOpenOrder,
  pendingRxCount,
  pendingCallbacksCount,
  unreadNotificationsCount,
  onOpenNotifications,
  onNavigateSection,
  onPreviewClientTracking,
}: {
  orders: TeamOrder[]
  activeTab: TeamOrderTab
  onSelectTab: (tab: TeamOrderTab) => void
  onOpenOrder: (orderId: string) => void
  pendingRxCount: number
  pendingCallbacksCount: number
  unreadNotificationsCount: number
  onOpenNotifications: () => void
  onNavigateSection: (section: 'commandes' | 'ordonnances' | 'produits' | 'rappels' | 'paiements') => void
  onPreviewClientTracking: () => void
}) {
  const newOrders = orders.filter((o) => getOrderTabForStatus(o.status) === 'nouvelles')
  const prepOrders = orders.filter((o) => getOrderTabForStatus(o.status) === 'en-preparation')
  const readyOrders = orders.filter((o) => getOrderTabForStatus(o.status) === 'pretes')
  const doneOrders = orders.filter((o) => getOrderTabForStatus(o.status) === 'terminees')
  const deliveriesInProgress = orders.filter((o) => o.status === 'en-livraison').length

  const filteredOrders =
    activeTab === 'nouvelles'
      ? newOrders
      : activeTab === 'en-preparation'
        ? prepOrders
        : activeTab === 'pretes'
          ? readyOrders
          : doneOrders

  const highlightOrder = newOrders[0] ?? orders[0]

  const tabs: { id: TeamOrderTab; label: string; count: number }[] = [
    { id: 'nouvelles', label: 'Nouvelles', count: newOrders.length },
    { id: 'en-preparation', label: 'En préparation', count: prepOrders.length },
    { id: 'pretes', label: 'Prêtes', count: readyOrders.length },
    { id: 'terminees', label: 'Livrées ou retirées', count: doneOrders.length },
  ]

  const todayLabel = (() => {
    const raw = new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date())
    return raw.charAt(0).toUpperCase() + raw.slice(1)
  })()

  return (
    <div className="space-y-[22px]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[32px] font-bold leading-[1.12] text-[#1b2a4a]">
            Commandes
          </h1>
          <p className="mt-[4px] font-sans text-[14.5px] text-[#49556e]">{todayLabel}</p>
        </div>

        <div className="flex items-center gap-[12px]">
          <button
            type="button"
            onClick={onPreviewClientTracking}
            className="inline-flex h-[40px] cursor-pointer items-center gap-[6px] rounded-full border border-[#d1d4db] bg-white px-[16px] font-sans text-[13px] font-medium text-[#1b2a4a] transition-colors hover:border-[#1b2a4a] hover:bg-[#faf8f4]"
          >
            Voir le suivi client
            <span aria-hidden="true">↗</span>
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Ouvrir les notifications"
            className="relative flex size-[40px] cursor-pointer items-center justify-center rounded-full border border-[#d1d4db] bg-white text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
          >
            <IconBell size={18} />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-[8px] right-[9px] size-[8px] rounded-full bg-[#c5a059] ring-2 ring-white" />
            )}
          </button>
        </div>
      </div>

      {/* Alert banner */}
      {highlightOrder && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[#1b2a4a] px-[20px] py-[13px] text-white shadow-[0_6px_18px_rgba(27,42,74,0.12)]">
          <div className="flex items-center gap-[10px]">
            <span className="shrink-0 text-[#c5a059]">
              <IconBell size={16} />
            </span>
            <p className="font-sans text-[13.5px] font-medium leading-[1.45] text-white">
              Nouvelle commande {highlightOrder.id} · {highlightOrder.clientName} ·{' '}
              {highlightOrder.paidAmount > 0
                ? `avance de ${formatFcfa(
                    highlightOrder.reception === 'Livraison' && highlightOrder.paidAmount === 27000
                      ? 25000
                      : highlightOrder.paidAmount,
                  )} payée (frais de livraison réglés au livreur)`
                : highlightOrder.paymentBadge}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenOrder(highlightOrder.id)}
            className="cursor-pointer font-sans text-[13.5px] font-semibold text-[#c5a059] underline underline-offset-4 hover:text-[#f3ecde]"
          >
            Voir
          </button>
        </div>
      )}

      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onSelectTab('nouvelles')}
          className="flex cursor-pointer items-center gap-[14px] rounded-[14px] border border-[#e6e8ec] bg-white px-[18px] py-[18px] text-left transition-shadow hover:shadow-sm"
        >
          <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-[#f3ecde] text-[#8e6e30]">
            <IconList size={18} />
          </span>
          <div>
            <p className="font-sans text-[20px] font-bold leading-tight text-[#1b2a4a]">
              {newOrders.length}
            </p>
            <p className="font-sans text-[13px] text-[#49556e]">Nouvelles commandes</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('ordonnances')}
          className="flex cursor-pointer items-center gap-[14px] rounded-[14px] border border-[#e6e8ec] bg-white px-[18px] py-[18px] text-left transition-shadow hover:shadow-sm"
        >
          <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-[#e1e8e4] text-[#6b8e78]">
            <IconFileText size={18} />
          </span>
          <div>
            <p className="font-sans text-[20px] font-bold leading-tight text-[#1b2a4a]">
              {pendingRxCount}
            </p>
            <p className="font-sans text-[13px] text-[#49556e]">Ordonnances à vérifier</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('rappels')}
          className="flex cursor-pointer items-center gap-[14px] rounded-[14px] border border-[#e6e8ec] bg-white px-[18px] py-[18px] text-left transition-shadow hover:shadow-sm"
        >
          <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-[#e1e8e4] text-[#6b8e78]">
            <IconPhone size={18} />
          </span>
          <div>
            <p className="font-sans text-[20px] font-bold leading-tight text-[#1b2a4a]">
              {pendingCallbacksCount}
            </p>
            <p className="font-sans text-[13px] text-[#49556e]">Clients à rappeler</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('paiements')}
          className="flex cursor-pointer items-center gap-[14px] rounded-[14px] border border-[#e6e8ec] bg-white px-[18px] py-[18px] text-left transition-shadow hover:shadow-sm"
        >
          <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-[#e1e8e4] text-[#6b8e78]">
            <IconTruck size={18} />
          </span>
          <div>
            <p className="font-sans text-[20px] font-bold leading-tight text-[#1b2a4a]">
              {deliveriesInProgress}
            </p>
            <p className="font-sans text-[13px] text-[#49556e]">Livraisons en cours</p>
          </div>
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-[10px]">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`inline-flex h-[40px] cursor-pointer items-center justify-center rounded-full px-[18px] font-sans text-[13.5px] font-semibold transition-colors ${
                isActive
                  ? 'bg-[#1b2a4a] text-white shadow-xs'
                  : 'border border-[#d1d4db] bg-white text-[#1b2a4a] hover:bg-[#f3ecde]/45'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          )
        })}
      </div>

      {/* Orders Table — Vue cartes sur mobile & tablette (zéro débordement), tableau sur grand écran */}
      <div className="space-y-[12px] xl:hidden">
        {filteredOrders.length === 0 ? (
          <div className="rounded-[14px] border border-[#e6e8ec] bg-white px-[20px] py-[36px] text-center font-sans text-[14px] text-[#49556e]">
            Aucune commande dans cet onglet pour le moment.
          </div>
        ) : (
          filteredOrders.map((order) => (
            <article
              key={order.id}
              className="flex flex-col gap-[12px] rounded-[14px] border border-[#e6e8ec] bg-white p-[16px] shadow-[0_2px_10px_rgba(27,42,74,0.03)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eceef2] pb-[10px]">
                <div className="flex items-center gap-[10px]">
                  <span className="font-sans text-[14px] font-bold text-[#1b2a4a]">{order.id}</span>
                  <span className="font-sans text-[14px] font-medium text-[#1b2a4a]">
                    {order.clientName}
                  </span>
                </div>
                <span className="font-sans text-[14px] font-bold text-[#1b2a4a]">
                  {formatShortAmount(order.total)}
                </span>
              </div>

              <div className="flex items-center gap-[12px]">
                <div className="flex h-[42px] w-[58px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-[#eceef2] bg-[#f8f9fa] p-[3px]">
                  <img
                    src={order.modelImage}
                    alt={order.modelName}
                    loading="lazy"
                    className="size-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-sans text-[14px] font-semibold text-[#1b2a4a]">
                    {order.modelName}
                  </p>
                  {order.modelSubtitle && (
                    <p className="truncate font-sans text-[12.5px] text-[#49556e]">
                      {order.modelSubtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-[2px] font-sans text-[12.5px]">
                <div className="flex flex-wrap items-center gap-[8px]">
                  {order.prescriptionStatus === 'Vérifiée' && (
                    <span className="inline-flex items-center gap-[5px] rounded-full bg-[#e1e8e4] px-[10px] py-[3px] font-semibold text-[#1b2a4a]">
                      <span className="size-[6px] rounded-full bg-[#6b8e78]" />
                      Ordonnance vérifiée
                    </span>
                  )}
                  {order.prescriptionStatus === 'À vérifier' && (
                    <span className="inline-flex items-center gap-[5px] rounded-full bg-[#f3ecde] px-[10px] py-[3px] font-semibold text-[#8e6e30]">
                      <span className="size-[6px] rounded-full bg-[#c5a059]" />
                      Ordonnance à vérifier
                    </span>
                  )}
                  <span className="rounded-full bg-[#f1f5f9] px-[10px] py-[3px] font-medium text-[#475569]">
                    {order.reception}
                  </span>
                  <span className="text-[#49556e]">{order.paymentBadge}</span>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenOrder(order.id)}
                  className="cursor-pointer rounded-[8px] border border-[#1b2a4a] bg-white px-[14px] py-[6px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#1b2a4a] hover:text-white"
                >
                  Ouvrir
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <div className="hidden overflow-hidden rounded-[14px] border border-[#e6e8ec] bg-white shadow-[0_2px_10px_rgba(27,42,74,0.03)] xl:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#eceef2] bg-[#f8f9fa] font-sans text-[12.5px] font-semibold text-[#49556e]">
                <th className="px-[16px] py-[13px]">N°</th>
                <th className="px-[12px] py-[13px]">Client</th>
                <th className="px-[12px] py-[13px]">Modèle</th>
                <th className="px-[12px] py-[13px]">Ordonnance</th>
                <th className="px-[12px] py-[13px]">Réception</th>
                <th className="px-[12px] py-[13px]">Paiement</th>
                <th className="px-[12px] py-[13px]">Total</th>
                <th className="px-[16px] py-[13px] text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eceef2] font-sans text-[13.5px] text-[#1b2a4a]">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-[20px] py-[36px] text-center text-[#49556e]">
                    Aucune commande dans cet onglet pour le moment.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="transition-colors hover:bg-[#faf8f4]/70"
                  >
                    <td className="px-[16px] py-[14px] font-semibold whitespace-nowrap">
                      {order.id}
                    </td>
                    <td className="px-[12px] py-[14px] font-medium">{order.clientName}</td>
                    <td className="px-[12px] py-[14px]">
                      <div className="flex items-center gap-[10px]">
                        <div className="flex h-[36px] w-[48px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-[#eceef2] bg-[#f8f9fa] p-[3px]">
                          <img
                            src={order.modelImage}
                            alt={order.modelName}
                            loading="lazy"
                            className="size-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-[#1b2a4a]">{order.modelName}</p>
                          {order.modelSubtitle && (
                            <p className="text-[12px] text-[#49556e]">{order.modelSubtitle}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-[12px] py-[14px] whitespace-nowrap">
                      {order.prescriptionStatus === 'Vérifiée' && (
                        <span className="inline-flex items-center gap-[6px] rounded-full bg-[#e1e8e4] px-[10px] py-[4px] text-[12px] font-semibold text-[#1b2a4a]">
                          <span className="size-[6px] rounded-full bg-[#6b8e78]" />
                          Vérifiée
                        </span>
                      )}
                      {order.prescriptionStatus === 'À vérifier' && (
                        <span className="inline-flex items-center gap-[6px] rounded-full bg-[#f3ecde] px-[10px] py-[4px] text-[12px] font-semibold text-[#8e6e30]">
                          <span className="size-[6px] rounded-full bg-[#c5a059]" />
                          À vérifier
                        </span>
                      )}
                      {order.prescriptionStatus === 'Sans ordonnance' && (
                        <span className="text-[13px] text-[#7a8396]">—</span>
                      )}
                    </td>
                    <td className="px-[12px] py-[14px] whitespace-nowrap">{order.reception}</td>
                    <td className="px-[12px] py-[14px] text-[13px]">{order.paymentBadge}</td>
                    <td className="px-[12px] py-[14px] font-semibold whitespace-nowrap">
                      {formatShortAmount(order.total)}
                    </td>
                    <td className="px-[16px] py-[14px] text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenOrder(order.id)}
                        className="cursor-pointer font-semibold text-[#8e6e30] underline underline-offset-4 hover:text-[#1b2a4a]"
                      >
                        Ouvrir
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function getStatusPill(status: TeamOrderStatus) {
  switch (status) {
    case 'nouvelle':
      return { label: 'Avance payée', bg: 'bg-[#e1e8e4]', dot: 'bg-[#6b8e78]' }
    case 'en-preparation':
      return { label: 'En préparation', bg: 'bg-[#f3ecde]', dot: 'bg-[#c5a059]' }
    case 'prete':
      return { label: 'Prête en boutique', bg: 'bg-[#e1e8e4]', dot: 'bg-[#6b8e78]' }
    case 'en-livraison':
      return { label: 'En livraison', bg: 'bg-[#f3ecde]', dot: 'bg-[#c5a059]' }
    case 'livree':
      return { label: 'Livrée', bg: 'bg-[#e1e8e4]', dot: 'bg-[#6b8e78]' }
    case 'retiree':
      return { label: 'Retirée & payée', bg: 'bg-[#e1e8e4]', dot: 'bg-[#6b8e78]' }
  }
}

export function EquipeCommandeDetailView({
  order,
  onBack,
  onAdvanceStatus,
  onNotifyClient,
  onCallClient,
  onOpenPrescription,
  onOpenReceipt,
  unreadNotificationsCount,
  onOpenNotifications,
}: {
  order: TeamOrder
  onBack: () => void
  onAdvanceStatus: (order: TeamOrder) => void
  onNotifyClient: (order: TeamOrder) => void
  onCallClient: (order: TeamOrder) => void
  onOpenPrescription: (orderId: string) => void
  onOpenReceipt: (order: TeamOrder) => void
  unreadNotificationsCount: number
  onOpenNotifications: () => void
}) {
  const isPickup = order.reception === 'Retrait boutique'
  const steps = order.hasPrescription
    ? isPickup
      ? ['Commande reçue', 'Ordonnance vérifiée', 'En préparation', 'Prête en boutique', 'Retirée']
      : [
          'Commande reçue',
          'Ordonnance vérifiée',
          'Avance payée',
          'En préparation',
          'En livraison',
          'Livrée',
        ]
    : isPickup
      ? ['Commande reçue', 'En préparation', 'Prête en boutique', 'Retirée']
      : ['Commande reçue', 'En préparation', 'En livraison', 'Livrée']

  const currentStepIdx = order.hasPrescription
    ? isPickup
      ? order.status === 'nouvelle'
        ? 2
        : order.status === 'en-preparation'
          ? 2
          : order.status === 'prete'
            ? 3
            : 4
      : order.status === 'nouvelle'
        ? 3
        : order.status === 'en-preparation'
          ? 3
          : order.status === 'prete' || order.status === 'en-livraison'
            ? 4
            : 5
    : order.status === 'nouvelle'
      ? 0
      : order.status === 'en-preparation'
        ? 1
        : order.status === 'prete' || order.status === 'en-livraison'
          ? 2
          : 3

  const statusPill = getStatusPill(order.status)

  const primaryActionLabel =
    order.status === 'nouvelle'
      ? 'Lancer la préparation'
      : order.status === 'en-preparation'
        ? isPickup
          ? 'Marquer prête en boutique'
          : 'Lancer la livraison'
        : order.status === 'prete'
          ? `Marquer retirée et payée (${formatFcfa(order.remainingAmount || order.total)})`
          : order.status === 'en-livraison'
            ? 'Marquer livrée'
            : null

  const whatsappText = encodeURIComponent(
    `Bonjour ${order.clientName}, ici Fila Optique au sujet de votre commande ${order.id} (${order.modelName}).`,
  )

  return (
    <div className="space-y-[20px]">
      {/* Back link */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-[6px] font-sans text-[13.5px] font-semibold text-[#8e6e30] underline underline-offset-4 hover:text-[#1b2a4a]"
      >
        ← Retour aux commandes
      </button>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[32px] font-bold leading-[1.12] text-[#1b2a4a]">
            Commande {order.id}
          </h1>
          <p className="mt-[4px] font-sans text-[14.5px] text-[#49556e]">
            {order.clientName} · {order.createdAtLabel} ·{' '}
            {isPickup ? 'retrait en boutique à Pikine' : `livraison à ${order.cityShort}`}
          </p>
        </div>

        <div className="flex items-center gap-[12px]">
          <span
            className={`inline-flex items-center gap-[7px] rounded-full px-[14px] py-[6px] font-sans text-[13px] font-semibold text-[#1b2a4a] ${statusPill.bg}`}
          >
            <span className={`size-[7px] rounded-full ${statusPill.dot}`} />
            {statusPill.label}
          </span>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Ouvrir les notifications"
            className="relative flex size-[40px] cursor-pointer items-center justify-center rounded-full border border-[#d1d4db] bg-white text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
          >
            <IconBell size={18} />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-[8px] right-[9px] size-[8px] rounded-full bg-[#c5a059] ring-2 ring-white" />
            )}
          </button>
        </div>
      </div>

      {/* Horizontal Stepper Card */}
      <div className="overflow-x-auto rounded-[14px] border border-[#e6e8ec] bg-white px-[22px] py-[18px]">
        <div className="flex min-w-[680px] items-center justify-between gap-2">
          {steps.map((stepLabel, idx) => {
            const isCompleted =
              idx < currentStepIdx ||
              order.status === 'livree' ||
              order.status === 'retiree'
            const isCurrent =
              idx === currentStepIdx &&
              order.status !== 'livree' &&
              order.status !== 'retiree'
            return (
              <div key={stepLabel} className="flex flex-1 items-center last:flex-none">
                <div className="flex items-center gap-[9px]">
                  <span
                    className={`flex size-[22px] shrink-0 items-center justify-center rounded-full ${
                      isCompleted
                        ? 'bg-[#1b2a4a] text-white ring-2 ring-[#c5a059]'
                        : isCurrent
                          ? 'border-2 border-[#1b2a4a] bg-white'
                          : 'bg-[#e2e5eb]'
                    }`}
                  >
                    {isCompleted && <IconCheck size={12} />}
                  </span>
                  <span
                    className={`font-sans text-[13px] whitespace-nowrap ${
                      isCompleted || isCurrent
                        ? 'font-semibold text-[#1b2a4a]'
                        : 'font-medium text-[#7a8396]'
                    }`}
                  >
                    {stepLabel}
                  </span>
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={`mx-[10px] h-[2px] flex-1 rounded-full ${
                      idx < currentStepIdx ? 'bg-[#c5a059]' : 'bg-[#e2e5eb]'
                    }`}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Two-column Details */}
      <div className="grid grid-cols-1 gap-[20px] lg:grid-cols-[1.65fr_1fr]">
        {/* Articles card */}
        <div className="rounded-[14px] border border-[#e6e8ec] bg-white p-[24px]">
          <h2 className="font-sans text-[17px] font-bold text-[#1b2a4a]">Articles</h2>

          <div className="mt-[18px] space-y-[16px]">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-sans text-[14.5px] font-medium text-[#1b2a4a]">{item.label}</p>
                  {item.subtitle && (
                    <p className="mt-[2px] font-sans text-[12.5px] text-[#49556e]">
                      {item.subtitle}
                    </p>
                  )}
                </div>
                <span className="shrink-0 font-sans text-[15px] font-medium text-[#1b2a4a]">
                  {formatFcfa(item.amount)}
                </span>
              </div>
            ))}
          </div>

          <div className="my-[18px] h-px bg-[#eceef2]" />

          <div className="space-y-[12px]">
            <div className="flex items-center justify-between gap-4">
              <span className="font-sans text-[14.5px] font-medium text-[#1b2a4a]">Total</span>
              <span className="font-sans text-[18px] font-bold text-[#1b2a4a]">
                {formatFcfa(order.total)}
              </span>
            </div>

            {order.paidAmount > 0 && (
              <div className="flex items-center justify-between gap-4">
                <span className="font-sans text-[14px] text-[#49556e]">
                  {order.paidBreakdownLabel ?? `Payé (${order.paymentMethodLabel})`}
                </span>
                <span className="font-sans text-[15.5px] font-bold text-[#6b8e78]">
                  {formatFcfa(order.paidAmount)}
                </span>
              </div>
            )}

            {order.remainingAmount > 0 && (
              <div className="flex items-center justify-between gap-4">
                <span className="font-sans text-[14px] text-[#49556e]">
                  {order.remainingLabel ?? 'Reste à payer'}
                </span>
                <span className="font-sans text-[15.5px] font-bold text-[#7a5c1e]">
                  {formatFcfa(order.remainingAmount)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Client card */}
        <div className="rounded-[14px] border border-[#e6e8ec] bg-white p-[24px]">
          <h2 className="font-sans text-[17px] font-bold text-[#1b2a4a]">Client</h2>

          <div className="mt-[16px] space-y-[12px] font-sans">
            <div>
              <p className="text-[12px] text-[#7a8396]">Nom</p>
              <p className="text-[14.5px] font-medium text-[#1b2a4a]">{order.clientName}</p>
            </div>
            <div>
              <p className="text-[12px] text-[#7a8396]">Téléphone</p>
              <p className="text-[14.5px] font-medium text-[#1b2a4a]">{order.phone}</p>
            </div>
            <div>
              <p className="text-[12px] text-[#7a8396]">Adresse</p>
              <p className="text-[14.5px] font-medium text-[#1b2a4a]">{order.address}</p>
            </div>

            {order.hasPrescription && (
              <div>
                <p className="text-[12px] text-[#7a8396]">Ordonnance</p>
                <p className="text-[14.5px] font-medium text-[#1b2a4a]">
                  {order.prescriptionStatus === 'Vérifiée'
                    ? `Vérifiée par ${order.prescriptionVerifiedBy ?? 'Magnone Biteye'}`
                    : 'À vérifier par l’opticien'}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenPrescription(order.id)}
                  className="mt-[4px] cursor-pointer text-[13px] font-semibold text-[#8e6e30] underline underline-offset-4 hover:text-[#1b2a4a]"
                >
                  Voir l’ordonnance
                </button>
              </div>
            )}
          </div>

          <div className="mt-[18px] flex flex-wrap items-center gap-[10px]">
            <button
              type="button"
              onClick={() => onCallClient(order)}
              className="inline-flex h-[38px] cursor-pointer items-center gap-[7px] rounded-[10px] bg-[#1b2a4a] px-[16px] font-sans text-[13px] font-semibold text-white transition-colors hover:bg-[#24365c]"
            >
              <IconPhone size={14} />
              Appeler
            </button>
            <a
              href={`https://wa.me/221${order.phone.replace(/\s+/g, '')}?text=${whatsappText}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-[38px] items-center gap-[7px] rounded-[10px] border border-[#d1d4db] bg-white px-[16px] font-sans text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
            >
              <IconMessageCircle size={14} />
              WhatsApp
            </a>
          </div>
        </div>
      </div>

      {/* Action Footer Bar */}
      <div className="flex flex-wrap items-center gap-[12px] pt-[4px]">
        {primaryActionLabel && (
          <button
            type="button"
            onClick={() => onAdvanceStatus(order)}
            className="inline-flex h-[46px] cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[14.5px] font-bold text-white shadow-[0_4px_10px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24365c]"
          >
            {primaryActionLabel}
          </button>
        )}

        <button
          type="button"
          onClick={() => onNotifyClient(order)}
          className="inline-flex h-[46px] cursor-pointer items-center justify-center rounded-[12px] border border-[#1b2a4a] bg-white px-[20px] font-sans text-[14.5px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
        >
          Prévenir le client
        </button>

        {(order.paidAmount > 0 || order.status === 'livree' || order.status === 'retiree') && (
          <button
            type="button"
            onClick={() => onOpenReceipt(order)}
            className="inline-flex h-[46px] cursor-pointer items-center justify-center gap-[8px] rounded-[12px] border border-[#c5a059] bg-[#f3ecde]/50 px-[18px] font-sans text-[14px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f3ecde]"
          >
            <IconReceipt size={16} />
            Voir le reçu
          </button>
        )}

        {order.noteFooter && (
          <span className="font-sans text-[13px] text-[#49556e]">{order.noteFooter}</span>
        )}
      </div>
    </div>
  )
}
