import { useState } from 'react'
import {
  formatShortAmount,
  type TeamCallback,
  type TeamOrder,
} from '../../data/equipeData'
import { formatFcfa } from '../../data/orderTypes'
import {
  IconBell,
  IconBox,
  IconCheck,
  IconHelpCircle,
  IconMessageCircle,
  IconPhone,
  IconReceipt,
  IconShield,
  IconTruck,
} from './EquipeIcons'

export function EquipeRappelsView({
  callbacks,
  onOpenCallModal,
  onOpenNoteModal,
  onPreviewClientCallback,
  unreadNotificationsCount,
  onOpenNotifications,
}: {
  callbacks: TeamCallback[]
  onOpenCallModal: (cb: TeamCallback) => void
  onOpenNoteModal: (cb: TeamCallback) => void
  onPreviewClientCallback: () => void
  unreadNotificationsCount: number
  onOpenNotifications: () => void
}) {
  const [tab, setTab] = useState<'a-rappeler' | 'rappeles' | 'tous'>('a-rappeler')

  const pending = callbacks.filter((c) => c.status === 'À rappeler')
  const done = callbacks.filter((c) => c.status === 'Rappelé')

  const list = tab === 'a-rappeler' ? pending : tab === 'rappeles' ? done : callbacks

  return (
    <div className="space-y-[22px]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[32px] font-bold leading-[1.12] text-[#1b2a4a]">
            Clients à rappeler
          </h1>
          <p className="mt-[4px] font-sans text-[14.5px] text-[#49556e]">
            {pending.length} demande{pending.length > 1 ? 's' : ''} aujourd’hui
          </p>
        </div>

        <div className="flex items-center gap-[12px]">
          <button
            type="button"
            onClick={onPreviewClientCallback}
            className="inline-flex h-[40px] cursor-pointer items-center gap-[6px] rounded-full border border-[#d1d4db] bg-white px-[16px] font-sans text-[13px] font-medium text-[#1b2a4a] transition-colors hover:border-[#1b2a4a] hover:bg-[#faf8f4]"
          >
            Formulaire de rappel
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

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-[10px]">
        {(
          [
            { id: 'a-rappeler', label: `À rappeler (${pending.length})` },
            { id: 'rappeles', label: `Rappelés (${done.length})` },
            { id: 'tous', label: `Tous (${callbacks.length})` },
          ] as const
        ).map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-[40px] cursor-pointer rounded-full px-[18px] font-sans text-[13.5px] font-semibold transition-colors ${
                active
                  ? 'bg-[#1b2a4a] text-white'
                  : 'border border-[#d1d4db] bg-white text-[#1b2a4a] hover:bg-[#f3ecde]/45'
              }`}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-[14px] border border-[#e6e8ec] bg-white shadow-[0_2px_10px_rgba(27,42,74,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#eceef2] bg-[#f8f9fa] font-sans text-[12.5px] font-semibold text-[#49556e]">
                <th className="px-[20px] py-[13px]">Client</th>
                <th className="px-[14px] py-[13px]">Téléphone</th>
                <th className="px-[14px] py-[13px]">Moment</th>
                <th className="px-[14px] py-[13px]">Question</th>
                <th className="px-[14px] py-[13px]">Statut</th>
                <th className="px-[20px] py-[13px] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eceef2] font-sans text-[14px] text-[#1b2a4a]">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-[20px] py-[36px] text-center text-[#49556e]">
                    Tous les clients de cette liste ont été rappelés.
                  </td>
                </tr>
              ) : (
                list.map((cb) => {
                  const waHref = `https://wa.me/221${cb.phone.replace(/\s+/g, '')}?text=${encodeURIComponent(
                    `Bonjour ${cb.clientName}, ici Fila Optique suite à votre question : « ${cb.question} ».`,
                  )}`
                  return (
                    <tr key={cb.id} className="transition-colors hover:bg-[#faf8f4]/70">
                      <td className="px-[20px] py-[16px]">
                        <p className="font-semibold text-[#1b2a4a]">{cb.clientName}</p>
                        <p className="text-[12px] text-[#7a8396]">{cb.requestedAtLabel}</p>
                      </td>
                      <td className="px-[14px] py-[16px] whitespace-nowrap">{cb.phone}</td>
                      <td className="px-[14px] py-[16px] whitespace-nowrap">{cb.moment}</td>
                      <td className="max-w-[270px] px-[14px] py-[16px] leading-[1.45]">
                        {cb.question}
                      </td>
                      <td className="px-[14px] py-[16px] whitespace-nowrap">
                        {cb.status === 'À rappeler' ? (
                          <span className="inline-flex items-center gap-[6px] rounded-full bg-[#f3ecde] px-[10px] py-[4px] text-[12.5px] font-semibold text-[#1b2a4a]">
                            <span className="size-[6px] rounded-full bg-[#c5a059]" />
                            À rappeler
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-[6px] rounded-full bg-[#e1e8e4] px-[10px] py-[4px] text-[12.5px] font-semibold text-[#1b2a4a]">
                            <span className="size-[6px] rounded-full bg-[#6b8e78]" />
                            Rappelé
                          </span>
                        )}
                      </td>
                      <td className="px-[20px] py-[16px] text-right whitespace-nowrap">
                        {cb.status === 'À rappeler' ? (
                          <div className="inline-flex items-center gap-[8px]">
                            <button
                              type="button"
                              onClick={() => onOpenCallModal(cb)}
                              className="inline-flex h-[36px] cursor-pointer items-center gap-[6px] rounded-[9px] bg-[#1b2a4a] px-[14px] text-[13px] font-semibold text-white transition-colors hover:bg-[#24365c]"
                            >
                              <IconPhone size={14} />
                              Appeler
                            </button>
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-[36px] items-center gap-[6px] rounded-[9px] border border-[#d1d4db] bg-white px-[14px] text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
                            >
                              <IconMessageCircle size={14} />
                              WhatsApp
                            </a>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenNoteModal(cb)}
                            className="inline-flex h-[36px] cursor-pointer items-center justify-center rounded-[9px] border border-[#d1d4db] bg-white px-[14px] text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#faf8f4]"
                          >
                            Voir la note
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Soft sage info banner */}
      <div className="flex items-center gap-[10px] rounded-[12px] bg-[#e1e8e4] px-[18px] py-[14px] font-sans text-[13.5px] text-[#1b2a4a]">
        <span className="shrink-0 text-[#49556e]">
          <IconHelpCircle size={17} />
        </span>
        <p>
          Cliquez sur « Appeler », notez la réponse puis « Marquer rappelé » : toute l’équipe voit
          la note.
        </p>
      </div>
    </div>
  )
}

export function EquipeLivraisonsPaiementsView({
  orders,
  onOpenOrder,
  onOpenPrescription,
  onMarkDelivered,
  onNotifyPickup,
  onOpenReceipt,
  unreadNotificationsCount,
  onOpenNotifications,
}: {
  orders: TeamOrder[]
  onOpenOrder: (orderId: string) => void
  onOpenPrescription: (orderId: string) => void
  onMarkDelivered: (order: TeamOrder) => void
  onNotifyPickup: (order: TeamOrder) => void
  onOpenReceipt: (order: TeamOrder) => void
  unreadNotificationsCount: number
  onOpenNotifications: () => void
}) {
  const [filter, setFilter] = useState<'aujourdhui' | 'semaine' | 'attente'>('aujourdhui')

  const collectedTotal = orders.reduce((acc, o) => acc + o.paidAmount, 0)
  const pendingTotal = orders.reduce((acc, o) => acc + o.remainingAmount, 0)
  const deliveriesCount = orders.filter((o) => o.status === 'en-livraison').length
  const pickupsCount = orders.filter(
    (o) => o.reception === 'Retrait boutique' && o.status !== 'retiree',
  ).length

  const filtered = orders.filter((o) => {
    if (filter === 'attente') return o.remainingAmount > 0 || o.total === 0
    if (filter === 'aujourdhui') return o.isToday
    return true
  })

  const renderDeliveryPill = (order: TeamOrder) => {
    if (order.status === 'nouvelle' || order.status === 'en-preparation') {
      const label = order.total === 0 ? 'En attente' : 'En préparation'
      return (
        <span className="inline-flex items-center gap-[6px] rounded-full bg-[#f3ecde] px-[10px] py-[4px] text-[12.5px] font-semibold text-[#1b2a4a]">
          <span className="size-[6px] rounded-full bg-[#c5a059]" />
          {label}
        </span>
      )
    }
    if (order.status === 'en-livraison') {
      return (
        <span className="inline-flex items-center gap-[6px] rounded-full bg-[#f3ecde] px-[10px] py-[4px] text-[12.5px] font-semibold text-[#1b2a4a]">
          <span className="size-[6px] rounded-full bg-[#c5a059]" />
          En route
        </span>
      )
    }
    if (order.status === 'prete') {
      return (
        <span className="inline-flex items-center gap-[6px] rounded-full bg-[#e1e8e4] px-[10px] py-[4px] text-[12.5px] font-semibold text-[#1b2a4a]">
          <span className="size-[6px] rounded-full bg-[#6b8e78]" />
          Prête
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-[6px] rounded-full bg-[#e1e8e4] px-[10px] py-[4px] text-[12.5px] font-semibold text-[#1b2a4a]">
        <span className="size-[6px] rounded-full bg-[#6b8e78]" />
        {order.status === 'retiree' ? 'Retirée' : 'Livrée'}
      </span>
    )
  }

  const renderPaymentPill = (order: TeamOrder) => {
    if (order.total === 0) {
      return (
        <span className="inline-flex items-center gap-[6px] rounded-full bg-[#f3ecde] px-[10px] py-[4px] text-[12.5px] font-semibold text-[#1b2a4a]">
          <span className="size-[6px] rounded-full bg-[#c5a059]" />
          Devis à envoyer
        </span>
      )
    }
    if (order.paidAmount > 0) {
      const label =
        order.remainingAmount > 0
          ? `Wave · ${formatShortAmount(order.paidAmount)} payés`
          : 'Wave · payé'
      return (
        <span className="inline-flex items-center gap-[6px] rounded-full bg-[#e1e8e4] px-[10px] py-[4px] text-[12.5px] font-semibold text-[#1b2a4a]">
          <span className="size-[6px] rounded-full bg-[#6b8e78]" />
          {label}
        </span>
      )
    }
    return (
      <span className="inline-flex items-center rounded-full border border-[#d1d4db] bg-white px-[10px] py-[4px] text-[12.5px] font-medium text-[#1b2a4a]">
        En boutique
      </span>
    )
  }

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
            Livraisons et paiements
          </h1>
          <p className="mt-[4px] font-sans text-[14.5px] text-[#49556e]">{todayLabel}</p>
        </div>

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

      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-[14px] rounded-[14px] border border-[#e6e8ec] bg-white px-[18px] py-[18px]">
          <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-[#e1e8e4] text-[#6b8e78]">
            <IconCheck size={18} />
          </span>
          <div>
            <p className="font-sans text-[19px] font-bold leading-tight text-[#1b2a4a]">
              {formatFcfa(collectedTotal)}
            </p>
            <p className="font-sans text-[13px] text-[#49556e]">Encaissé aujourd’hui</p>
          </div>
        </div>

        <div className="flex items-center gap-[14px] rounded-[14px] border border-[#e6e8ec] bg-white px-[18px] py-[18px]">
          <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-[#f3ecde] text-[#8e6e30]">
            <IconShield size={18} />
          </span>
          <div>
            <p className="font-sans text-[19px] font-bold leading-tight text-[#1b2a4a]">
              {formatFcfa(pendingTotal)}
            </p>
            <p className="font-sans text-[13px] text-[#49556e]">À encaisser</p>
          </div>
        </div>

        <div className="flex items-center gap-[14px] rounded-[14px] border border-[#e6e8ec] bg-white px-[18px] py-[18px]">
          <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-[#e1e8e4] text-[#6b8e78]">
            <IconTruck size={18} />
          </span>
          <div>
            <p className="font-sans text-[19px] font-bold leading-tight text-[#1b2a4a]">
              {deliveriesCount}
            </p>
            <p className="font-sans text-[13px] text-[#49556e]">Livraisons en cours</p>
          </div>
        </div>

        <div className="flex items-center gap-[14px] rounded-[14px] border border-[#e6e8ec] bg-white px-[18px] py-[18px]">
          <span className="flex size-[42px] shrink-0 items-center justify-center rounded-full bg-[#e1e8e4] text-[#6b8e78]">
            <IconBox size={18} />
          </span>
          <div>
            <p className="font-sans text-[19px] font-bold leading-tight text-[#1b2a4a]">
              {pickupsCount}
            </p>
            <p className="font-sans text-[13px] text-[#49556e]">Retraits en boutique</p>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-[10px]">
        {(
          [
            { id: 'aujourdhui', label: 'Aujourd’hui' },
            { id: 'semaine', label: 'Cette semaine' },
            { id: 'attente', label: 'Paiements en attente' },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`h-[40px] cursor-pointer rounded-full px-[18px] font-sans text-[13.5px] font-semibold transition-colors ${
              filter === f.id
                ? 'bg-[#1b2a4a] text-white'
                : 'border border-[#d1d4db] bg-white text-[#1b2a4a] hover:bg-[#f3ecde]/45'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Responsive Cards on mobile/tablet (< xl) + Table on desktop (xl+) */}
      <div className="space-y-[12px] xl:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-[14px] border border-[#e6e8ec] bg-white px-[20px] py-[32px] text-center font-sans text-[14px] text-[#49556e]">
            Aucune livraison ou paiement à afficher pour ce filtre.
          </div>
        ) : (
          filtered.map((order) => (
            <article
              key={order.id}
              className="flex flex-col gap-[10px] rounded-[14px] border border-[#e6e8ec] bg-white p-[16px] shadow-[0_2px_10px_rgba(27,42,74,0.03)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eceef2] pb-[8px]">
                <button
                  type="button"
                  onClick={() => onOpenOrder(order.id)}
                  className="cursor-pointer font-sans text-[14px] font-bold text-[#1b2a4a] hover:text-[#8e6e30] hover:underline"
                >
                  {order.id} · {order.clientName}
                </button>
                <span className="font-sans text-[14px] font-bold text-[#1b2a4a]">
                  {formatShortAmount(order.total)}
                </span>
              </div>
              <p className="font-sans text-[13px] text-[#49556e]">{order.cityShort}</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-[8px]">
                  {renderDeliveryPill(order)}
                  {renderPaymentPill(order)}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    order.total === 0
                      ? onOpenPrescription(order.id)
                      : order.status === 'en-livraison'
                        ? onMarkDelivered(order)
                        : order.status === 'prete'
                          ? onNotifyPickup(order)
                          : order.status === 'livree' || order.status === 'retiree'
                            ? onOpenReceipt(order)
                            : onOpenOrder(order.id)
                  }
                  className="inline-flex h-[34px] cursor-pointer items-center gap-[6px] rounded-[9px] border border-[#1b2a4a] bg-white px-[12px] font-sans text-[12.5px] font-semibold text-[#1b2a4a] hover:bg-[#1b2a4a] hover:text-white"
                >
                  {order.total === 0
                    ? 'Ordonnance'
                    : order.status === 'en-livraison'
                      ? 'Marquer livrée'
                      : order.status === 'prete'
                        ? 'Prévenir'
                        : order.status === 'livree' || order.status === 'retiree'
                          ? 'Reçu'
                          : 'Préparer'}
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
                <th className="px-[12px] py-[13px]">Adresse</th>
                <th className="px-[12px] py-[13px]">Livraison</th>
                <th className="px-[12px] py-[13px]">Paiement</th>
                <th className="px-[12px] py-[13px]">Montant</th>
                <th className="px-[16px] py-[13px] text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eceef2] font-sans text-[13.5px] text-[#1b2a4a]">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-[20px] py-[32px] text-center text-[#49556e]">
                    Aucune livraison ou paiement à afficher pour ce filtre.
                  </td>
                </tr>
              )}
              {filtered.map((order) => (
                <tr key={order.id} className="transition-colors hover:bg-[#faf8f4]/70">
                  <td className="px-[20px] py-[16px] font-semibold whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenOrder(order.id)}
                      className="cursor-pointer hover:text-[#8e6e30] hover:underline"
                    >
                      {order.id}
                    </button>
                  </td>
                  <td className="px-[14px] py-[16px] font-medium">{order.clientName}</td>
                  <td className="px-[14px] py-[16px] text-[#49556e]">{order.cityShort}</td>
                  <td className="px-[14px] py-[16px] whitespace-nowrap">
                    {renderDeliveryPill(order)}
                  </td>
                  <td className="px-[14px] py-[16px] whitespace-nowrap">
                    {renderPaymentPill(order)}
                  </td>
                  <td className="px-[14px] py-[16px] font-semibold whitespace-nowrap">
                    {formatShortAmount(order.total)}
                  </td>
                  <td className="px-[20px] py-[16px] text-right whitespace-nowrap">
                    {order.total === 0 ? (
                      <button
                        type="button"
                        onClick={() => onOpenPrescription(order.id)}
                        className="inline-flex h-[36px] cursor-pointer items-center gap-[6px] rounded-[9px] bg-[#1b2a4a] px-[14px] text-[13px] font-semibold text-white transition-colors hover:bg-[#24365c]"
                      >
                        <IconCheck size={14} />
                        Ordonnance
                      </button>
                    ) : order.status === 'nouvelle' || order.status === 'en-preparation' ? (
                      <button
                        type="button"
                        onClick={() => onOpenOrder(order.id)}
                        className="inline-flex h-[36px] cursor-pointer items-center gap-[6px] rounded-[9px] border border-[#d1d4db] bg-white px-[14px] text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
                      >
                        <IconTruck size={14} />
                        Préparer
                      </button>
                    ) : order.status === 'en-livraison' ? (
                      <button
                        type="button"
                        onClick={() => onMarkDelivered(order)}
                        className="inline-flex h-[36px] cursor-pointer items-center gap-[6px] rounded-[9px] border border-[#d1d4db] bg-white px-[14px] text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
                      >
                        <IconTruck size={14} />
                        Marquer livrée
                      </button>
                    ) : order.status === 'prete' ? (
                      <button
                        type="button"
                        onClick={() => onNotifyPickup(order)}
                        className="inline-flex h-[36px] cursor-pointer items-center gap-[6px] rounded-[9px] border border-[#d1d4db] bg-white px-[14px] text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
                      >
                        <IconPhone size={14} />
                        Prévenir
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(order)}
                        className="inline-flex h-[36px] cursor-pointer items-center gap-[6px] rounded-[9px] border border-[#d1d4db] bg-white px-[14px] text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#faf8f4]"
                      >
                        <IconReceipt size={14} />
                        Reçu
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
