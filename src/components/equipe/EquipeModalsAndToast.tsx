import { useEffect, useState } from 'react'
import {
  getInitials,
  type TeamCallback,
  type TeamNotification,
  type TeamOrder,
  type TeamToastIcon,
  type TeamToastState,
} from '../../data/equipeData'
import { formatFcfa } from '../../data/orderTypes'
import {
  IconBagCheck,
  IconBell,
  IconCamera,
  IconCheck,
  IconCheckCircle,
  IconClose,
  IconFileText,
  IconMessageCircle,
  IconPhone,
  IconPrinter,
  IconQuoteBubble,
  IconReceipt,
} from './EquipeIcons'

export function EquipeCallModal({
  callbackItem,
  onClose,
  onMarkRecalled,
}: {
  callbackItem: TeamCallback
  onClose: () => void
  onMarkRecalled: (id: string, note: string) => void
}) {
  const [note, setNote] = useState(callbackItem.note)

  useEffect(() => {
    setNote(callbackItem.note)
  }, [callbackItem])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Appel ${callbackItem.clientName}`}
    >
      <div
        className="w-full max-w-[520px] rounded-[24px] border border-[#f3ecde] bg-white px-[28px] pt-[28px] pb-[24px] shadow-[0_24px_56px_-4px_rgba(15,25,51,0.18),0_6px_16px_rgba(15,25,51,0.08)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-[14px]">
            <div className="flex size-[46px] shrink-0 items-center justify-center rounded-full border border-[#c5a059]/45 bg-[#f3ecde] font-serif text-[18px] font-bold text-[#1b2a4a]">
              {getInitials(callbackItem.clientName)}
            </div>
            <div>
              <p className="font-sans text-[12px] font-semibold tracking-[1.1px] text-[#8e6e30] uppercase">
                Demande de rappel
              </p>
              <h3 className="font-serif text-[26px] font-semibold leading-[1.15] text-[#1b2a4a]">
                {callbackItem.clientName}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="flex size-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#d1d4db]/65 bg-[#f8f9fa] text-[#49556e] transition-colors hover:bg-[#eef1f5]"
          >
            <IconClose size={15} />
          </button>
        </div>

        {/* Contact Strip */}
        <div className="mt-[20px] flex items-center justify-between gap-3 rounded-[14px] border border-[#d1d4db]/50 bg-[#f8f9fa] px-[14px] py-[12px]">
          <div className="flex items-center gap-[12px]">
            <div className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-[#e1e8e4] text-[#6b8e78]">
              <IconPhone size={16} />
            </div>
            <div>
              <p className="font-sans text-[12px] font-medium text-[#49556e]">Téléphone client</p>
              <a
                href={`tel:+221${callbackItem.phone.replace(/\s+/g, '')}`}
                className="font-sans text-[15px] font-semibold text-[#1b2a4a] hover:text-[#8e6e30]"
              >
                {callbackItem.phone}
              </a>
            </div>
          </div>

          <span className="inline-flex items-center gap-[6px] rounded-full bg-[#f3ecde] px-[11px] py-[5px] font-sans text-[12px] font-semibold text-[#8e6e30]">
            <span className="size-[6px] rounded-full bg-[#c5a059]" />
            À rappeler
          </span>
        </div>

        {/* Client question */}
        <div className="mt-[18px]">
          <p className="font-sans text-[12.5px] font-semibold text-[#49556e]">
            Question posée par le client
          </p>
          <div className="mt-[8px] flex items-start gap-[12px] rounded-[14px] border border-[#f3ecde] bg-[#faf7f1] px-[14px] py-[14px]">
            <span className="mt-[3px] shrink-0 text-[#8e6e30]">
              <IconQuoteBubble size={15} />
            </span>
            <p className="font-sans text-[14.5px] font-medium leading-[1.52] text-[#1b2a4a]">
              « {callbackItem.question} »
            </p>
          </div>
        </div>

        {/* Team response textarea */}
        <div className="mt-[18px]">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="equipe-call-note"
              className="font-sans text-[12.5px] font-semibold text-[#49556e]"
            >
              Réponse notée pour l'équipe
            </label>
            <span className="font-sans text-[12px] text-[#7a8396]">Partagée en boutique</span>
          </div>
          <textarea
            id="equipe-call-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Notez ici les conseils donnés au client..."
            className="mt-[8px] w-full resize-none rounded-[14px] border border-[#d1d4db] bg-white px-[16px] py-[13px] font-sans text-[14px] leading-[1.55] text-[#1b2a4a] outline-none transition-colors focus:border-[#1b2a4a]"
          />
        </div>

        {/* Footer */}
        <div className="mt-[20px] flex items-center justify-end gap-[10px] border-t border-[#f3ecde] pt-[18px]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-[44px] cursor-pointer items-center justify-center rounded-full border border-[#d1d4db] bg-white px-[20px] font-sans text-[14px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => onMarkRecalled(callbackItem.id, note.trim() || callbackItem.note)}
            className="inline-flex h-[44px] cursor-pointer items-center justify-center gap-[8px] rounded-full bg-[#1b2a4a] px-[22px] font-sans text-[14px] font-semibold text-white transition-colors hover:bg-[#24365c]"
          >
            <IconCheck size={16} />
            Marquer rappelé
          </button>
        </div>
      </div>
    </div>
  )
}

export function EquipeNoteModal({
  callbackItem,
  onClose,
}: {
  callbackItem: TeamCallback
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Note de rappel ${callbackItem.clientName}`}
    >
      <div
        className="w-full max-w-[490px] rounded-[24px] border border-[#f3ecde] bg-white px-[28px] pt-[28px] pb-[24px] shadow-[0_24px_56px_-4px_rgba(15,25,51,0.18),0_6px_16px_rgba(15,25,51,0.08)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-[14px]">
            <div className="flex size-[46px] shrink-0 items-center justify-center rounded-full border border-[#6b8e78]/35 bg-[#e1e8e4] font-serif text-[18px] font-bold text-[#6b8e78]">
              {getInitials(callbackItem.clientName)}
            </div>
            <div>
              <p className="font-sans text-[12px] font-semibold tracking-[1.1px] text-[#6b8e78] uppercase">
                Note de rappel
              </p>
              <h3 className="font-serif text-[26px] font-semibold leading-[1.15] text-[#1b2a4a]">
                {callbackItem.clientName}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="flex size-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#d1d4db]/65 bg-[#f8f9fa] text-[#49556e] transition-colors hover:bg-[#eef1f5]"
          >
            <IconClose size={15} />
          </button>
        </div>

        {/* Author strip */}
        <div className="mt-[18px] flex items-center justify-between gap-3 rounded-[14px] border border-[#d1d4db]/45 bg-[#f8f9fa] px-[14px] py-[10px]">
          <div className="flex items-center gap-[10px]">
            <div className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-[#1b2a4a] font-sans text-[12px] font-bold text-white">
              MB
            </div>
            <div>
              <p className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
                Rappelé par {callbackItem.recalledBy ?? 'Magnone Biteye'}
              </p>
              <p className="font-sans text-[12px] text-[#49556e]">
                {callbackItem.recalledAtLabel ?? 'Aujourd\'hui'}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-[5px] rounded-full bg-[#e1e8e4] px-[10px] py-[5px] font-sans text-[12px] font-semibold text-[#6b8e78]">
            <IconCheck size={13} />
            Rappelé
          </span>
        </div>

        {/* Memo box */}
        <div className="mt-[18px] rounded-[14px] border border-[#f3ecde] bg-[#faf7f1] px-[18px] py-[16px]">
          <p className="font-sans text-[12px] font-semibold tracking-[0.9px] text-[#8e6e30] uppercase">
            Compte-rendu d'appel
          </p>
          <p className="mt-[8px] font-sans text-[14.5px] leading-[1.6] text-[#1b2a4a]">
            {callbackItem.note}
          </p>
        </div>

        {/* Footer */}
        <div className="mt-[20px] flex justify-end border-t border-[#f3ecde] pt-[18px]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-[44px] cursor-pointer items-center justify-center rounded-full bg-[#1b2a4a] px-[24px] font-sans text-[14px] font-semibold text-white transition-colors hover:bg-[#24365c]"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  )
}

export function EquipeReceiptModal({
  order,
  onClose,
  onSendWhatsApp,
}: {
  order: TeamOrder
  onClose: () => void
  onSendWhatsApp: (order: TeamOrder) => void
}) {
  const isFullyPaid = order.remainingAmount <= 0 || order.status === 'livree' || order.status === 'retiree'
  const statusPillLabel = order.paidAmount > 0 && order.remainingAmount > 0 ? 'Soldé' : 'Payé'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Reçu ${order.id}`}
    >
      <div
        className="w-full max-w-[496px] rounded-[24px] border border-[#f3ecde] bg-white px-[28px] pt-[28px] pb-[24px] shadow-[0_24px_56px_-4px_rgba(15,25,51,0.18),0_6px_16px_rgba(15,25,51,0.08)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-[14px]">
            <div className="flex size-[46px] shrink-0 items-center justify-center rounded-full border border-[#6b8e78]/30 bg-[#e1e8e4] text-[#6b8e78]">
              <IconReceipt size={20} />
            </div>
            <div>
              <p className="font-sans text-[12px] font-semibold tracking-[1.1px] text-[#8e6e30] uppercase">
                Reçu officiel - Fila Optique
              </p>
              <div className="mt-[2px] flex items-center gap-[10px]">
                <h3 className="font-serif text-[26px] font-semibold leading-[1.1] text-[#1b2a4a]">
                  Reçu - {order.id}
                </h3>
                <span className="inline-flex items-center gap-[4px] rounded-full bg-[#e1e8e4] px-[9px] py-[4px] font-sans text-[12px] font-semibold text-[#6b8e78]">
                  <IconCheck size={12} />
                  {isFullyPaid ? statusPillLabel : 'Avance reçue'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="flex size-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#d1d4db]/65 bg-[#f8f9fa] text-[#49556e] transition-colors hover:bg-[#eef1f5]"
          >
            <IconClose size={15} />
          </button>
        </div>

        {/* Client & Date card */}
        <div className="mt-[18px] flex items-center justify-between gap-4 rounded-[14px] border border-[#f3ecde] bg-[#faf8f4] px-[16px] py-[14px]">
          <div>
            <p className="font-sans text-[12px] font-semibold tracking-[0.8px] text-[#7a8396] uppercase">
              {order.clientGender === 'F' ? 'Cliente' : 'Client'}
            </p>
            <p className="mt-[2px] font-sans text-[15px] font-semibold text-[#1b2a4a]">
              {order.clientName}
            </p>
          </div>
          <div className="text-right">
            <p className="font-sans text-[12px] font-semibold tracking-[0.8px] text-[#7a8396] uppercase">
              Date
            </p>
            <p className="mt-[2px] font-sans text-[14.5px] font-medium text-[#1b2a4a]">
              {order.dateShort}
            </p>
          </div>
        </div>

        {/* Itemized lines */}
        <div className="mt-[18px] space-y-[12px] px-[2px]">
          {order.items.map((line, i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <span className="font-sans text-[14px] font-medium text-[#1b2a4a]">{line.label}</span>
              <span className="shrink-0 font-sans text-[14px] font-semibold text-[#1b2a4a]">
                {formatFcfa(line.amount)}
              </span>
            </div>
          ))}
        </div>

        {/* Summary box */}
        <div className="mt-[18px] rounded-[14px] border border-[#e1e8e4] bg-[#f8f9fa] px-[16px] py-[15px]">
          <div className="flex items-center justify-between gap-3">
            <span className="font-sans text-[14.5px] font-semibold text-[#1b2a4a]">
              Total réglé
            </span>
            <span className="font-sans text-[19px] font-bold text-[#1b2a4a]">
              {formatFcfa(order.total || order.paidAmount)}
            </span>
          </div>

          <div className="my-[10px] h-px bg-[#d1d4db]/55" />

          {order.remainingAmount > 0 ? (
            <div className="space-y-[8px]">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-[#49556e]">Avance payée ({order.paymentMethodLabel})</span>
                <span className="font-medium text-[#1b2a4a]">{formatFcfa(order.paidAmount)}</span>
              </div>
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-[#49556e]">
                  {order.status === 'livree' || order.status === 'retiree'
                    ? 'Solde réglé'
                    : 'Solde à régler à la remise'}
                </span>
                <span className="font-semibold text-[#6b8e78]">
                  {formatFcfa(order.remainingAmount)}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[#49556e]">Mode de règlement</span>
              <span className="font-semibold text-[#6b8e78]">{order.paymentMethodLabel}</span>
            </div>
          )}
        </div>

        {/* Boutique signature */}
        <p className="mt-[16px] text-center font-sans text-[12px] leading-[1.5] text-[#7a8396]">
          Fila Optique - Pikine, en face Saf Bar - Tél. 77 243 58 22 - NINEA 010039510
        </p>

        {/* Actions */}
        <div className="mt-[18px] flex flex-wrap items-center justify-end gap-[10px] border-t border-[#f3ecde] pt-[18px]">
          <button
            type="button"
            onClick={() => onSendWhatsApp(order)}
            className="inline-flex h-[44px] cursor-pointer items-center justify-center gap-[8px] rounded-full border border-[#6b8e78]/70 bg-white px-[20px] font-sans text-[14px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f4f8f5]"
          >
            <span className="text-[#6b8e78]">
              <IconMessageCircle size={16} />
            </span>
            Envoyer par WhatsApp
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-[44px] cursor-pointer items-center justify-center gap-[8px] rounded-full bg-[#1b2a4a] px-[22px] font-sans text-[14px] font-semibold text-white transition-colors hover:bg-[#24365c]"
          >
            <IconPrinter size={16} />
            Imprimer
          </button>
        </div>
      </div>
    </div>
  )
}

export function EquipeNotificationsPopover({
  notifications,
  onClose,
  onClickItem,
  onMarkAllRead,
}: {
  notifications: TeamNotification[]
  onClose: () => void
  onClickItem: (item: TeamNotification) => void
  onMarkAllRead: () => void
}) {
  const unreadCount = notifications.filter((n) => n.unread).length

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-label="Notifications équipe"
        className="fixed top-[72px] right-[20px] z-50 w-[min(410px,calc(100vw-32px))] overflow-hidden rounded-[22px] border border-[#f3ecde] bg-white shadow-[0_24px_56px_-4px_rgba(15,25,51,0.18),0_6px_16px_rgba(15,25,51,0.08)] md:right-[36px]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#f3ecde] px-[20px] pt-[18px] pb-[15px]">
          <div className="flex items-center gap-[10px]">
            <div className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-[#f3ecde] text-[#8e6e30]">
              <IconBell size={16} />
            </div>
            <h3 className="font-serif text-[24px] font-semibold leading-none text-[#1b2a4a]">
              Notifications
            </h3>
            <span className="inline-flex items-center justify-center rounded-full bg-[#1b2a4a] px-[8px] py-[2px] font-sans text-[12px] font-bold text-white">
              {unreadCount > 0 ? unreadCount : notifications.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les notifications"
            className="flex size-[32px] cursor-pointer items-center justify-center rounded-full border border-[#d1d4db]/65 bg-[#f8f9fa] text-[#49556e] transition-colors hover:bg-[#eef1f5]"
          >
            <IconClose size={14} />
          </button>
        </div>

        {/* Rows */}
        <div className="divide-y divide-[#f1f3f6]">
          {notifications.map((item) => {
            const iconWrap =
              item.kind === 'payment'
                ? 'bg-[#e1e8e4] text-[#6b8e78]'
                : item.kind === 'prescription'
                  ? 'bg-[#f3ecde] text-[#8e6e30]'
                  : 'bg-[#eaeff7] text-[#1b2a4a]'
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onClickItem(item)}
                className={`flex w-full cursor-pointer items-start gap-[13px] px-[20px] py-[14px] text-left transition-colors hover:bg-[#faf8f4] ${
                  item.unread ? 'bg-[#faf8f4]/80' : 'bg-white'
                }`}
              >
                <div
                  className={`flex size-[38px] shrink-0 items-center justify-center rounded-full ${iconWrap}`}
                >
                  {item.kind === 'payment' && <IconCheckCircle size={17} />}
                  {item.kind === 'prescription' && <IconFileText size={17} />}
                  {item.kind === 'callback' && <IconPhone size={16} />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-sans text-[13.5px] font-semibold text-[#1b2a4a]">
                      {item.title}
                    </p>
                    <div className="flex shrink-0 items-center gap-[6px]">
                      <span className="font-sans text-[12px] font-medium text-[#7a8396]">
                        {item.timeLabel}
                      </span>
                      {item.unread && <span className="size-[7px] rounded-full bg-[#c5a059]" />}
                    </div>
                  </div>
                  <p className="mt-[2px] font-sans text-[12.5px] leading-[1.45] text-[#49556e]">
                    {item.body}
                  </p>
                </div>
              </button>
            )
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#f3ecde] bg-[#f8f9fa] px-[20px] py-[12px]">
          <span className="font-sans text-[12px] text-[#49556e]">Activité boutique en direct</span>
          <button
            type="button"
            onClick={onMarkAllRead}
            className="cursor-pointer font-sans text-[12px] font-semibold text-[#8e6e30] hover:underline"
          >
            Tout marquer lu
          </button>
        </div>
      </div>
    </>
  )
}

export function EquipeToastBanner({
  toast,
  onDismiss,
}: {
  toast: TeamToastState | null
  onDismiss: () => void
}) {
  if (!toast) return null

  const badgeBg: Record<TeamToastIcon, string> = {
    bag: 'bg-[#6b8e78]',
    check: 'bg-[#6b8e78]',
    message: 'bg-[#6b8e78]',
    phone: 'bg-[#c5a059]',
    camera: 'bg-[#6b8e78]',
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-[24px] bottom-[24px] z-50 flex max-w-[min(560px,calc(100vw-32px))] items-center gap-[12px] rounded-full bg-[#1b2a4a] py-[10px] pr-[20px] pl-[12px] text-white shadow-[0_14px_34px_rgba(15,25,51,0.28)]"
    >
      <span
        className={`flex size-[30px] shrink-0 items-center justify-center rounded-full text-white ${badgeBg[toast.icon]}`}
      >
        {toast.icon === 'bag' && <IconBagCheck size={16} />}
        {toast.icon === 'check' && <IconCheck size={16} />}
        {toast.icon === 'message' && <IconMessageCircle size={16} />}
        {toast.icon === 'phone' && <IconPhone size={15} />}
        {toast.icon === 'camera' && <IconCamera size={16} />}
      </span>
      <span className="font-sans text-[14px] font-medium leading-[1.35] text-white">
        {toast.message}
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fermer la notification"
        className="ml-1 flex size-[24px] shrink-0 cursor-pointer items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
      >
        <IconClose size={13} />
      </button>
    </div>
  )
}
