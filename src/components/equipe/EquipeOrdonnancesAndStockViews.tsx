import { useRef, useState } from 'react'
import type { LensType } from '../../data/accueilData'
import type {
  TeamPrescription,
  TeamProduct,
  TeamProductAudience,
  TeamProductShape,
} from '../../data/equipeData'
import { formatFcfa } from '../../data/orderTypes'
import {
  IconBell,
  IconBox,
  IconCheck,
  IconPhone,
  IconUpload,
} from './EquipeIcons'
import { ProtectedRxImage } from './ProtectedRxImage'

export function EquipeOrdonnancesView({
  prescriptions,
  selectedId,
  onSelectId,
  onValidateAndOpenQuote,
  onOpenProformaForRx,
  onCallClient,
  onRequestNewPhoto,
  unreadNotificationsCount,
  onOpenNotifications,
  onPreviewClientUpload,
}: {
  prescriptions: TeamPrescription[]
  selectedId: string
  onSelectId: (id: string) => void
  onValidateAndOpenQuote: (rx: TeamPrescription) => void
  onOpenProformaForRx?: (rx: TeamPrescription) => void
  onCallClient: (clientName: string, phone: string) => void
  onRequestNewPhoto: (rx: TeamPrescription) => void
  unreadNotificationsCount: number
  onOpenNotifications: () => void
  onPreviewClientUpload: () => void
}) {
  const [zoomPhoto, setZoomPhoto] = useState(false)
  const pendingCount = prescriptions.filter((p) => p.status === 'À vérifier').length
  const selected = prescriptions.find((p) => p.id === selectedId) ?? prescriptions[0]

  return (
    <div className="space-y-[22px]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[32px] font-bold leading-[1.12] text-[#1b2a4a]">
            Ordonnances
          </h1>
          <p className="mt-[4px] font-sans text-[14.5px] text-[#49556e]">
            {pendingCount > 0
              ? `${pendingCount} ordonnance${pendingCount > 1 ? 's' : ''} à vérifier`
              : 'Toutes les ordonnances ont été vérifiées'}
          </p>
        </div>

        <div className="flex items-center gap-[12px]">
          <button
            type="button"
            onClick={onPreviewClientUpload}
            className="inline-flex h-[40px] cursor-pointer items-center gap-[6px] rounded-full border border-[#d1d4db] bg-white px-[16px] font-sans text-[13px] font-medium text-[#1b2a4a] transition-colors hover:border-[#1b2a4a] hover:bg-[#faf8f4]"
          >
            Page ordonnance client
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

      {/* 2-Column Split or Clean Empty State */}
      {prescriptions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[#cbd5e1] bg-white px-[24px] py-[56px] text-center">
          <p className="font-serif text-[22px] font-semibold text-[#1b2a4a]">
            Aucune ordonnance reçue pour le moment
          </p>
          <p className="mt-[8px] max-w-[440px] font-sans text-[14px] text-[#49556e]">
            Dès qu’un client envoie la photo de son ordonnance depuis la boutique en ligne, elle
            apparaîtra automatiquement ici avec une alerte sonore.
          </p>
        </div>
      ) : (
      <div className="grid grid-cols-1 gap-[20px] lg:grid-cols-[310px_1fr]">
        {/* Left List */}
        <div className="space-y-[12px]">
          {prescriptions.map((rx) => {
            const isSelected = rx.id === selected?.id
            return (
              <button
                key={rx.id}
                type="button"
                onClick={() => onSelectId(rx.id)}
                className={`w-full cursor-pointer rounded-[14px] bg-white p-[16px] text-left transition-all ${
                  isSelected
                    ? 'border-2 border-[#1b2a4a] shadow-[0_6px_16px_rgba(27,42,74,0.08)]'
                    : 'border border-[#e6e8ec] hover:border-[#c5a059]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-[15px] font-bold text-[#1b2a4a]">
                    {rx.clientName}
                  </span>
                  {rx.status === 'À vérifier' ? (
                    <span className="inline-flex items-center gap-[5px] rounded-full bg-[#f3ecde] px-[9px] py-[3px] font-sans text-[12px] font-semibold text-[#1b2a4a]">
                      <span className="size-[6px] rounded-full bg-[#c5a059]" />
                      À vérifier
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-[5px] rounded-full bg-[#e1e8e4] px-[9px] py-[3px] font-sans text-[12px] font-semibold text-[#1b2a4a]">
                      <span className="size-[6px] rounded-full bg-[#6b8e78]" />
                      {rx.status}
                    </span>
                  )}
                </div>
                <p className="mt-[6px] font-sans text-[12.5px] text-[#49556e]">
                  {rx.receivedLabel}
                </p>
              </button>
            )
          })}
        </div>

        {/* Right Detail Card */}
        {selected && (
          <div className="rounded-[16px] border border-[#e6e8ec] bg-white p-[24px] shadow-[0_2px_12px_rgba(27,42,74,0.03)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-[26px] font-semibold leading-[1.15] text-[#1b2a4a]">
                  {selected.clientName} · {selected.orderId}
                </h2>
                <p className="mt-[4px] font-sans text-[14px] text-[#49556e]">
                  {selected.frameName} + verres correcteurs
                </p>
              </div>

              {selected.status === 'À vérifier' ? (
                <span className="inline-flex items-center gap-[6px] rounded-full bg-[#f3ecde] px-[12px] py-[5px] font-sans text-[12.5px] font-semibold text-[#1b2a4a]">
                  <span className="size-[6px] rounded-full bg-[#c5a059]" />
                  À vérifier
                </span>
              ) : (
                <span className="inline-flex items-center gap-[6px] rounded-full bg-[#e1e8e4] px-[12px] py-[5px] font-sans text-[12.5px] font-semibold text-[#1b2a4a]">
                  <span className="size-[6px] rounded-full bg-[#6b8e78]" />
                  {selected.status}
                </span>
              )}
            </div>

            {/* Prescription photo preview */}
            <div className="mt-[18px] flex justify-center overflow-hidden rounded-[12px] border border-[#e6e8ec] bg-[#f8f9fa] p-[12px]">
              <button
                type="button"
                onClick={() => setZoomPhoto((z) => !z)}
                className="group relative cursor-zoom-in overflow-hidden rounded-[8px]"
                title="Cliquer pour agrandir ou réduire l’ordonnance"
              >
                <ProtectedRxImage
                  src={selected.photoUrl}
                  alt={`Ordonnance de ${selected.clientName}`}
                  className={`object-contain transition-all duration-200 ${
                    zoomPhoto ? 'max-h-[420px]' : 'max-h-[220px]'
                  }`}
                />
                <span className="absolute right-2 bottom-2 rounded-full bg-[#1b2a4a]/80 px-2.5 py-1 font-sans text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                  {zoomPhoto ? 'Réduire' : 'Agrandir'}
                </span>
              </button>
            </div>

            {/* Optical values table */}
            <div className="mt-[20px]">
              <h3 className="font-sans text-[14px] font-bold text-[#1b2a4a]">
                Valeurs lues par l’opticien
              </h3>

              <div className="mt-[10px] overflow-hidden rounded-[12px] border border-[#e6e8ec]">
                <table className="w-full border-collapse text-left font-sans text-[14px]">
                  <thead>
                    <tr className="border-b border-[#eceef2] bg-[#f8f9fa] text-[12.5px] font-semibold text-[#49556e]">
                      <th className="px-[16px] py-[10px]" />
                      <th className="px-[16px] py-[10px]">Sphère</th>
                      <th className="px-[16px] py-[10px]">Cylindre</th>
                      <th className="px-[16px] py-[10px]">Axe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eceef2] text-[#1b2a4a]">
                    <tr>
                      <td className="px-[16px] py-[12px] font-medium">Œil droit (OD)</td>
                      <td className="px-[16px] py-[12px] font-semibold">{selected.odSphere}</td>
                      <td className="px-[16px] py-[12px]">{selected.odCylinder}</td>
                      <td className="px-[16px] py-[12px]">{selected.odAxis}</td>
                    </tr>
                    <tr>
                      <td className="px-[16px] py-[12px] font-medium">Œil gauche (OG)</td>
                      <td className="px-[16px] py-[12px] font-semibold">{selected.ogSphere}</td>
                      <td className="px-[16px] py-[12px]">{selected.ogCylinder}</td>
                      <td className="px-[16px] py-[12px]">{selected.ogAxis}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p className="mt-[10px] font-sans text-[12.5px] text-[#49556e]">
                {selected.clinicLabel} · Écart pupillaire : {selected.pupillaryDistance}
              </p>
            </div>

            {/* Action buttons */}
            <div className="mt-[18px] flex flex-wrap items-center gap-[12px]">
              <button
                type="button"
                onClick={() => onValidateAndOpenQuote(selected)}
                className="inline-flex h-[46px] cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[14.5px] font-bold text-white shadow-[0_4px_10px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24365c]"
              >
                {selected.status === 'À vérifier'
                  ? 'Valider l’ordonnance'
                  : 'Préparer / modifier le devis'}
              </button>

              {onOpenProformaForRx && (
                <button
                  type="button"
                  onClick={() => onOpenProformaForRx(selected)}
                  className="inline-flex h-[46px] cursor-pointer items-center justify-center rounded-[12px] border border-[#c5a059] bg-[#fbf7ee] px-[20px] font-sans text-[14.5px] font-bold text-[#7a5c1e] transition-colors hover:bg-[#f3ecde]"
                >
                  Remplir la facture proforma
                </button>
              )}

              <button
                type="button"
                onClick={() => onCallClient(selected.clientName, selected.phone)}
                className="inline-flex h-[46px] cursor-pointer items-center justify-center gap-[8px] rounded-[12px] border border-[#1b2a4a] bg-white px-[20px] font-sans text-[14.5px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
              >
                <IconPhone size={15} />
                Appeler
              </button>
            </div>

            <div className="mt-[12px]">
              <button
                type="button"
                onClick={() => onRequestNewPhoto(selected)}
                className="cursor-pointer font-sans text-[13px] font-medium text-[#49556e] underline underline-offset-4 hover:text-[#1b2a4a]"
              >
                Photo floue ? Demander une nouvelle photo
              </button>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  )
}

export function EquipeFaireDevisView({
  rx,
  onSendQuote,
  onCancel,
  onPreviewClientDevis,
  unreadNotificationsCount,
  onOpenNotifications,
}: {
  rx: TeamPrescription
  onSendQuote: (payload: {
    rx: TeamPrescription
    frameName: string
    framePrice: number
    lensOption: string
    lensPrice: number
    delayLabel: string
    message: string
    channel: 'SMS' | 'WhatsApp'
  }) => void
  onCancel: () => void
  onPreviewClientDevis: () => void
  unreadNotificationsCount: number
  onOpenNotifications: () => void
}) {
  const [frameName, setFrameName] = useState(rx.frameName)
  const [framePrice, setFramePrice] = useState(String(rx.framePrice))
  const [lensOption, setLensOption] = useState<TeamPrescription['recommendedLens']>(
    rx.recommendedLens,
  )
  const [lensPrice, setLensPrice] = useState(String(rx.defaultLensPrice))
  const [delayLabel, setDelayLabel] = useState('Selon la commande')
  const [channel, setChannel] = useState<'SMS' | 'WhatsApp'>('WhatsApp')
  const [message, setMessage] = useState(
    `Bonjour ${rx.clientName.split(' ')[0]}, j’ai bien lu votre ordonnance (OD ${rx.odSphere} · OG ${rx.ogSphere}). Je vous propose des verres ${rx.recommendedLens.toLowerCase()} avec antireflet, adaptés à votre vue.`,
  )
  const [sent, setSent] = useState(false)

  const parsedFrame = Number(framePrice.replace(/\s+/g, '')) || 0
  const parsedLens = Number(lensPrice.replace(/\s+/g, '')) || 0
  const total = parsedFrame + parsedLens
  const advance = parsedLens

  const lensChoices: { label: TeamPrescription['recommendedLens']; defaultPrice: number }[] = [
    { label: 'Correcteurs antireflet', defaultPrice: 20000 },
    { label: 'Correcteurs blue cut', defaultPrice: 25000 },
    { label: 'Correcteurs photogray', defaultPrice: 25000 },
  ]

  const handleSubmit = () => {
    onSendQuote({
      rx,
      frameName,
      framePrice: parsedFrame,
      lensOption,
      lensPrice: parsedLens,
      delayLabel,
      message,
      channel,
    })
    setSent(true)
  }

  return (
    <div className="space-y-[22px]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[32px] font-bold leading-[1.12] text-[#1b2a4a]">
            {sent ? 'Devis envoyé' : 'Faire le devis'}
          </h1>
          <p className="mt-[4px] font-sans text-[14.5px] text-[#49556e]">
            Ordonnance vérifiée · commande {rx.orderId} · {rx.clientName}
          </p>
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

      {sent ? (
        <div className="max-w-[680px] rounded-[18px] border border-[#e6e8ec] bg-white p-[32px] shadow-[0_6px_22px_rgba(27,42,74,0.05)]">
          <div className="flex size-[52px] items-center justify-center rounded-full bg-[#e1e8e4] text-[#6b8e78]">
            <IconCheck size={24} />
          </div>
          <h2 className="mt-[16px] font-serif text-[28px] font-semibold text-[#1b2a4a]">
            Devis transmis à {rx.clientName}
          </h2>
          <p className="mt-[8px] font-sans text-[15px] leading-[1.55] text-[#49556e]">
            Le devis de <strong className="text-[#1b2a4a]">{formatFcfa(total)}</strong> (avance
            verres {formatFcfa(advance)}) a été envoyé par <strong className="text-[#1b2a4a]">{channel}</strong>{' '}
            au {rx.phone}. Dès que l’avance Wave est réglée, la commande passe automatiquement en
            préparation.
          </p>

          <div className="mt-[22px] rounded-[14px] border border-[#f3ecde] bg-[#faf8f4] p-[16px] font-sans text-[13.5px] text-[#1b2a4a]">
            <p className="font-semibold">
              {frameName} + {lensOption} · Délai {delayLabel}
            </p>
            <p className="mt-[4px] text-[#49556e]">{message}</p>
          </div>

          <div className="mt-[24px] flex flex-wrap items-center gap-[12px]">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex h-[46px] cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[14.5px] font-bold text-white transition-colors hover:bg-[#24365c]"
            >
              Retour aux ordonnances
            </button>
            <button
              type="button"
              onClick={onPreviewClientDevis}
              className="inline-flex h-[46px] cursor-pointer items-center justify-center rounded-[12px] border border-[#c5a059] bg-[#f3ecde]/60 px-[20px] font-sans text-[14px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f3ecde]"
            >
              Voir le devis côté client ↗
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-[20px] lg:grid-cols-[300px_1fr]">
          {/* Left summary card */}
          <div className="rounded-[16px] border border-[#e6e8ec] bg-white p-[20px]">
            <h2 className="font-sans text-[14.5px] font-bold text-[#1b2a4a]">
              Ordonnance de {rx.clientName.split(' ')[0]}
            </h2>

            <div className="mt-[12px] flex justify-center overflow-hidden rounded-[10px] border border-[#e6e8ec] bg-[#f8f9fa] p-[8px]">
              <ProtectedRxImage
                src={rx.photoUrl}
                alt={`Ordonnance de ${rx.clientName}`}
                className="max-h-[168px] object-contain"
              />
            </div>

            <div className="mt-[14px] overflow-hidden rounded-[10px] border border-[#e6e8ec]">
              <table className="w-full border-collapse text-left font-sans text-[13px]">
                <thead>
                  <tr className="border-b border-[#eceef2] bg-[#f8f9fa] text-[#49556e]">
                    <th className="px-[10px] py-[7px]" />
                    <th className="px-[10px] py-[7px]">Sphère</th>
                    <th className="px-[10px] py-[7px]">Cylindre</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceef2] text-[#1b2a4a]">
                  <tr>
                    <td className="px-[10px] py-[8px] font-semibold">OD</td>
                    <td className="px-[10px] py-[8px] font-semibold">{rx.odSphere}</td>
                    <td className="px-[10px] py-[8px]">{rx.odCylinder}</td>
                  </tr>
                  <tr>
                    <td className="px-[10px] py-[8px] font-semibold">OG</td>
                    <td className="px-[10px] py-[8px] font-semibold">{rx.ogSphere}</td>
                    <td className="px-[10px] py-[8px]">{rx.ogCylinder}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-[14px]">
              <span className="inline-flex items-center gap-[6px] rounded-full bg-[#e1e8e4] px-[10px] py-[4px] font-sans text-[12px] font-semibold text-[#1b2a4a]">
                <span className="size-[6px] rounded-full bg-[#6b8e78]" />
                Vérifiée par Magnone
              </span>
            </div>

            <div className="mt-[14px] space-y-[8px] font-sans text-[13px] leading-[1.5] text-[#1b2a4a]">
              <p>
                <span className="text-[#49556e]">Monture choisie :</span> {rx.frameName}
              </p>
              <p>
                <span className="text-[#49556e]">Verres conseillés :</span> {rx.recommendedLensNote}
              </p>
              <p className="text-[12.5px] text-[#49556e]">
                Écart pupillaire : {rx.pupillaryDistance}
              </p>
            </div>
          </div>

          {/* Right Quote Form */}
          <div className="rounded-[16px] border border-[#e6e8ec] bg-white p-[24px]">
            <h2 className="font-serif text-[26px] font-semibold text-[#1b2a4a]">
              Devis à envoyer
            </h2>

            <div className="mt-[18px] grid grid-cols-1 gap-[16px] sm:grid-cols-2">
              <div>
                <label className="block font-sans text-[13px] font-semibold text-[#1b2a4a]">
                  Monture
                </label>
                <input
                  type="text"
                  value={frameName}
                  onChange={(e) => setFrameName(e.target.value)}
                  className="mt-[6px] h-[44px] w-full rounded-[10px] border border-[#1b2a4a]/60 bg-white px-[14px] font-sans text-[14.5px] text-[#1b2a4a] outline-none focus:border-[#1b2a4a]"
                />
              </div>

              <div>
                <label className="block font-sans text-[13px] font-semibold text-[#1b2a4a]">
                  Prix de la monture (FCFA)
                </label>
                <input
                  type="text"
                  value={framePrice}
                  onChange={(e) => setFramePrice(e.target.value)}
                  className="mt-[6px] h-[44px] w-full rounded-[10px] border border-[#1b2a4a]/60 bg-white px-[14px] font-sans text-[14.5px] text-[#1b2a4a] outline-none focus:border-[#1b2a4a]"
                />
              </div>
            </div>

            {/* Lens pills */}
            <div className="mt-[18px]">
              <p className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
                Verres correcteurs (selon l’ordonnance)
              </p>
              <div className="mt-[8px] flex flex-wrap gap-[10px]">
                {lensChoices.map((choice) => {
                  const active = lensOption === choice.label
                  return (
                    <button
                      key={choice.label}
                      type="button"
                      onClick={() => {
                        setLensOption(choice.label)
                        setLensPrice(String(choice.defaultPrice))
                      }}
                      className={`h-[38px] cursor-pointer rounded-full px-[16px] font-sans text-[13px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#1b2a4a] text-white'
                          : 'border border-[#d1d4db] bg-white text-[#1b2a4a] hover:bg-[#f8f9fa]'
                      }`}
                    >
                      {choice.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-[18px] grid grid-cols-1 gap-[16px] sm:grid-cols-2">
              <div>
                <label className="block font-sans text-[13px] font-semibold text-[#1b2a4a]">
                  Prix des verres (FCFA)
                </label>
                <input
                  type="text"
                  value={lensPrice}
                  onChange={(e) => setLensPrice(e.target.value)}
                  className="mt-[6px] h-[44px] w-full rounded-[10px] border border-[#1b2a4a]/60 bg-white px-[14px] font-sans text-[14.5px] text-[#1b2a4a] outline-none focus:border-[#1b2a4a]"
                />
              </div>

              <div>
                <p className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
                  Délai (lunettes de vue)
                </p>
                <div className="mt-[8px] flex flex-wrap gap-[8px]">
                  {['Selon la commande', 'À confirmer'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDelayLabel(d)}
                      className={`h-[36px] cursor-pointer rounded-full px-[16px] font-sans text-[13px] font-semibold transition-colors ${
                        delayLabel === d
                          ? 'bg-[#1b2a4a] text-white'
                          : 'border border-[#d1d4db] bg-white text-[#1b2a4a]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Client message */}
            <div className="mt-[18px]">
              <label className="block font-sans text-[13px] font-semibold text-[#1b2a4a]">
                Message au client
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-[6px] w-full resize-none rounded-[10px] border border-[#1b2a4a]/60 bg-white px-[14px] py-[12px] font-sans text-[14px] leading-[1.5] text-[#1b2a4a] outline-none focus:border-[#1b2a4a]"
              />
            </div>

            {/* Cream total & channel bar */}
            <div className="mt-[18px] flex flex-wrap items-center justify-between gap-4 rounded-[12px] bg-[#f3ecde] px-[18px] py-[14px]">
              <div>
                <p className="font-sans text-[12px] text-[#49556e]">Total du devis</p>
                <p className="font-sans text-[20px] font-bold text-[#1b2a4a]">
                  {formatFcfa(total)}
                </p>
                <p className="font-sans text-[12px] text-[#49556e]">
                  Avance demandée : {formatFcfa(advance)}
                </p>
              </div>

              <div className="flex items-center gap-[8px]">
                <span className="font-sans text-[12.5px] text-[#49556e]">Envoyer par</span>
                {(['SMS', 'WhatsApp'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChannel(ch)}
                    className={`h-[36px] cursor-pointer rounded-full px-[16px] font-sans text-[13px] font-semibold transition-colors ${
                      channel === ch
                        ? 'bg-[#1b2a4a] text-white'
                        : 'border border-[#1b2a4a]/30 bg-white text-[#1b2a4a]'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            {/* Footer buttons */}
            <div className="mt-[20px] flex flex-wrap items-center gap-[12px]">
              <button
                type="button"
                onClick={handleSubmit}
                className="inline-flex h-[46px] min-w-[200px] cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[14.5px] font-bold text-white shadow-[0_4px_10px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24365c]"
              >
                Envoyer le devis
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex h-[46px] min-w-[160px] cursor-pointer items-center justify-center rounded-[12px] border border-[#1b2a4a] bg-white px-[24px] font-sans text-[14.5px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export type StockFilterKey =
  | 'Tous'
  | 'Femme'
  | 'Homme'
  | 'Vue'
  | 'Soleil'
  | 'Photogray'
  | 'Stock faible'

export function EquipeProduitsView({
  products,
  onOpenAddModel,
  onEditModel,
  unreadNotificationsCount,
  onOpenNotifications,
}: {
  products: TeamProduct[]
  onOpenAddModel: () => void
  onEditModel: (product: TeamProduct) => void
  unreadNotificationsCount: number
  onOpenNotifications: () => void
}) {
  const [filter, setFilter] = useState<StockFilterKey>('Tous')
  const [query, setQuery] = useState('')

  const filters: StockFilterKey[] = [
    'Tous',
    'Femme',
    'Homme',
    'Vue',
    'Soleil',
    'Photogray',
    'Stock faible',
  ]

  const filtered = products.filter((p) => {
    if (query.trim() && !p.name.toLowerCase().includes(query.trim().toLowerCase())) {
      return false
    }
    if (filter === 'Femme') return p.audience === 'Femme' || p.audience === 'Mixte'
    if (filter === 'Homme') return p.audience === 'Homme' || p.audience === 'Mixte'
    if (filter === 'Vue') return p.type === 'Vue'
    if (filter === 'Soleil') return p.type === 'Soleil'
    if (filter === 'Photogray') return p.type === 'Photogray'
    if (filter === 'Stock faible') return p.stock <= 2
    return true
  })

  return (
    <div className="space-y-[22px]">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[32px] font-bold leading-[1.12] text-[#1b2a4a]">
            Produits et stock
          </h1>
          <p className="mt-[4px] font-sans text-[14.5px] text-[#49556e]">
            {products.length} modèles en ligne
          </p>
        </div>

        <div className="flex items-center gap-[12px]">
          <button
            type="button"
            onClick={onOpenAddModel}
            className="inline-flex h-[44px] cursor-pointer items-center gap-[8px] rounded-[12px] bg-[#1b2a4a] px-[20px] font-sans text-[14px] font-bold text-white shadow-[0_4px_10px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24365c]"
          >
            <IconBox size={16} />
            Ajouter un modèle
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

      {/* Filters + subtle search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-[8px]">
          {filters.map((f) => {
            const active = filter === f
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`h-[38px] cursor-pointer rounded-full px-[16px] font-sans text-[13.5px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#1b2a4a] text-white'
                    : 'border border-[#d1d4db] bg-white text-[#1b2a4a] hover:bg-[#f3ecde]/50'
                }`}
              >
                {f}
              </button>
            )
          })}
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un modèle..."
          className="h-[38px] w-full max-w-[230px] rounded-full border border-[#d1d4db] bg-white px-[14px] font-sans text-[13px] text-[#1b2a4a] outline-none focus:border-[#1b2a4a]"
        />
      </div>

      {/* Products Table */}
      <div className="overflow-hidden rounded-[14px] border border-[#e6e8ec] bg-white shadow-[0_2px_10px_rgba(27,42,74,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#eceef2] bg-[#f8f9fa] font-sans text-[12.5px] font-semibold text-[#49556e]">
                <th className="px-[20px] py-[13px]">Modèle</th>
                <th className="px-[14px] py-[13px]">Type</th>
                <th className="px-[14px] py-[13px]">Prix</th>
                <th className="px-[14px] py-[13px]">Stock</th>
                <th className="px-[14px] py-[13px]">Disponibilité</th>
                <th className="px-[20px] py-[13px] text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eceef2] font-sans text-[14px] text-[#1b2a4a]">
              {filtered.map((p) => {
                const isLow = p.stock <= 2
                return (
                  <tr key={p.id} className="transition-colors hover:bg-[#faf8f4]/70">
                    <td className="px-[20px] py-[14px]">
                      <div className="flex items-center gap-[12px]">
                        <div className="flex h-[40px] w-[54px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-[#eceef2] bg-[#f8f9fa] p-[3px]">
                          <img
                            src={p.image}
                            alt={p.name}
                            className="size-full object-contain"
                          />
                        </div>
                        <div>
                          <p className="font-semibold text-[#1b2a4a]">{p.name}</p>
                          {p.dimensions && (
                            <p className="text-[12px] text-[#7a8396]">{p.dimensions}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-[14px] py-[14px]">{p.type}</td>
                    <td className="px-[14px] py-[14px] font-medium whitespace-nowrap">
                      {formatFcfa(p.price)}
                    </td>
                    <td className="px-[14px] py-[14px] whitespace-nowrap">
                      <span className={`font-bold ${isLow ? 'text-[#7a5c1e]' : 'text-[#1b2a4a]'}`}>
                        {p.stock}
                      </span>
                      {isLow && (
                        <span className="ml-[6px] rounded-full border border-[#c5a059] bg-[#fbf7ee] px-[7px] py-[1px] text-[11.5px] font-semibold text-[#7a5c1e]">
                          faible
                        </span>
                      )}
                    </td>
                    <td className="px-[14px] py-[14px] whitespace-nowrap">
                      {p.inStock ? (
                        <span className="inline-flex items-center gap-[6px] rounded-full bg-[#e1e8e4] px-[10px] py-[4px] text-[12.5px] font-semibold text-[#1b2a4a]">
                          <span className="size-[6px] rounded-full bg-[#6b8e78]" />
                          En stock
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-[6px] rounded-full bg-[#f3ecde] px-[10px] py-[4px] text-[12.5px] font-semibold text-[#1b2a4a]">
                          <span className="size-[6px] rounded-full bg-[#c5a059]" />
                          Sur commande
                        </span>
                      )}
                    </td>
                    <td className="px-[20px] py-[14px] text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEditModel(p)}
                        className="cursor-pointer font-semibold text-[#8e6e30] underline underline-offset-4 hover:text-[#1b2a4a]"
                      >
                        Modifier
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export function EquipeAjouterModeleView({
  editingProduct,
  onSave,
  onCancel,
  onPhotoAdded,
  unreadNotificationsCount,
  onOpenNotifications,
}: {
  editingProduct: TeamProduct | null
  onSave: (product: TeamProduct, isEdit: boolean) => void
  onCancel: () => void
  onPhotoAdded: () => void
  unreadNotificationsCount: number
  onOpenNotifications: () => void
}) {
  const [name, setName] = useState(editingProduct?.name ?? 'Carrée écaille')
  const [priceStr, setPriceStr] = useState(
    editingProduct ? String(editingProduct.price) : '15 000',
  )
  const [type, setType] = useState<LensType>(editingProduct?.type ?? 'Vue')
  const [shape, setShape] = useState<TeamProductShape>(editingProduct?.shape ?? 'Carrée')
  const [audience, setAudience] = useState<TeamProductAudience>(
    editingProduct?.audience ?? 'Homme',
  )
  const [stockStr, setStockStr] = useState(editingProduct ? String(editingProduct.stock) : '5')
  const [dimensions, setDimensions] = useState(editingProduct?.dimensions ?? '50 □ 20 – 145')
  const [inStock, setInStock] = useState(editingProduct ? editingProduct.inStock : true)
  const [photos, setPhotos] = useState<string[]>([
    editingProduct?.image ?? '/assets/monture-carree-ecaille.webp',
    ...(editingProduct?.extraPhotos ?? []),
  ])
  const [activePhotoIdx, setActivePhotoIdx] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotos((prev) => [...prev.slice(0, 2), reader.result as string])
        setActivePhotoIdx(Math.min(photos.length, 2))
        onPhotoAdded()
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const parsedPrice = Number(priceStr.replace(/\s+/g, '')) || 15000
    const parsedStock = Math.max(0, Number(stockStr) || 0)
    const slug =
      editingProduct?.id ??
      name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') +
        '-' +
        Date.now().toString().slice(-3)

    onSave(
      {
        id: slug,
        name: name.trim() || 'Nouvelle monture',
        dimensions: dimensions.trim() || undefined,
        type,
        shape,
        audience,
        price: parsedPrice,
        stock: parsedStock,
        inStock: parsedStock > 0 ? inStock : false,
        image: photos[0] ?? '/assets/monture-carree-ecaille.webp',
        extraPhotos: photos.slice(1),
      },
      Boolean(editingProduct),
    )
  }

  return (
    <div className="space-y-[22px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[32px] font-bold leading-[1.12] text-[#1b2a4a]">
            {editingProduct ? `Modifier · ${editingProduct.name}` : 'Ajouter un modèle'}
          </h1>
          <p className="mt-[4px] font-sans text-[14.5px] text-[#49556e]">
            Le modèle apparaît dans le catalogue dès qu’il est enregistré.
          </p>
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

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-[20px] lg:grid-cols-[330px_1fr]"
      >
        {/* Left Photos Card */}
        <div className="rounded-[16px] border border-[#e6e8ec] bg-white p-[22px]">
          <h2 className="font-sans text-[14.5px] font-bold text-[#1b2a4a]">Photos du modèle</h2>

          <div className="mt-[16px] flex h-[220px] items-center justify-center overflow-hidden rounded-[12px] bg-[#f8f9fa] p-[16px]">
            <img
              src={photos[activePhotoIdx] ?? photos[0]}
              alt={name}
              className="max-h-full max-w-full object-contain"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadPhoto}
            className="hidden"
          />

          <div className="mt-[16px] grid grid-cols-3 gap-[10px]">
            {[0, 1, 2].map((slot) => {
              const src = photos[slot]
              if (src) {
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setActivePhotoIdx(slot)}
                    className={`flex h-[74px] cursor-pointer items-center justify-center overflow-hidden rounded-[10px] border bg-[#f8f9fa] p-[6px] ${
                      activePhotoIdx === slot ? 'border-2 border-[#1b2a4a]' : 'border-[#d1d4db]'
                    }`}
                  >
                    <img src={src} alt={`Vue ${slot + 1}`} className="max-h-full object-contain" />
                  </button>
                )
              }
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-[74px] cursor-pointer flex-col items-center justify-center gap-[4px] rounded-[10px] border border-dashed border-[#d1d4db] bg-white font-sans text-[12px] font-medium text-[#49556e] transition-colors hover:border-[#1b2a4a] hover:text-[#1b2a4a]"
                >
                  <IconUpload size={15} />
                  Ajouter
                </button>
              )
            })}
          </div>

          <p className="mt-[14px] font-sans text-[12.5px] text-[#7a8396]">
            3 photos conseillées : face, profil, portée.
          </p>
        </div>

        {/* Right Form Card */}
        <div className="rounded-[16px] border border-[#e6e8ec] bg-white p-[24px]">
          <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
            <div>
              <label className="block font-sans text-[13px] font-semibold text-[#1b2a4a]">
                Nom du modèle
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-[6px] h-[44px] w-full rounded-[10px] border border-[#1b2a4a]/60 bg-white px-[14px] font-sans text-[14.5px] text-[#1b2a4a] outline-none focus:border-[#1b2a4a]"
              />
            </div>

            <div>
              <label className="block font-sans text-[13px] font-semibold text-[#1b2a4a]">
                Prix (FCFA)
              </label>
              <input
                type="text"
                required
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                className="mt-[6px] h-[44px] w-full rounded-[10px] border border-[#1b2a4a]/60 bg-white px-[14px] font-sans text-[14.5px] text-[#1b2a4a] outline-none focus:border-[#1b2a4a]"
              />
            </div>
          </div>

          {/* Type */}
          <div className="mt-[18px]">
            <p className="font-sans text-[13px] font-semibold text-[#1b2a4a]">Type</p>
            <div className="mt-[8px] flex flex-wrap gap-[8px]">
              {(['Vue', 'Soleil', 'Photogray'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`h-[38px] cursor-pointer rounded-full px-[18px] font-sans text-[13.5px] font-semibold transition-colors ${
                    type === t
                      ? 'bg-[#1b2a4a] text-white'
                      : 'border border-[#d1d4db] bg-white text-[#1b2a4a]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Forme */}
          <div className="mt-[18px]">
            <p className="font-sans text-[13px] font-semibold text-[#1b2a4a]">Forme</p>
            <div className="mt-[8px] flex flex-wrap gap-[8px]">
              {(['Ronde', 'Carrée', 'Œil-de-chat', 'Hexagonale'] as const).map((sh) => (
                <button
                  key={sh}
                  type="button"
                  onClick={() => setShape(sh)}
                  className={`h-[38px] cursor-pointer rounded-full px-[18px] font-sans text-[13.5px] font-semibold transition-colors ${
                    shape === sh
                      ? 'bg-[#1b2a4a] text-white'
                      : 'border border-[#d1d4db] bg-white text-[#1b2a4a]'
                  }`}
                >
                  {sh}
                </button>
              ))}
            </div>
          </div>

          {/* Pour */}
          <div className="mt-[18px]">
            <p className="font-sans text-[13px] font-semibold text-[#1b2a4a]">Pour</p>
            <div className="mt-[8px] flex flex-wrap gap-[8px]">
              {(['Femme', 'Homme', 'Mixte'] as const).map((aud) => (
                <button
                  key={aud}
                  type="button"
                  onClick={() => setAudience(aud)}
                  className={`h-[38px] cursor-pointer rounded-full px-[18px] font-sans text-[13.5px] font-semibold transition-colors ${
                    audience === aud
                      ? 'bg-[#1b2a4a] text-white'
                      : 'border border-[#d1d4db] bg-white text-[#1b2a4a]'
                  }`}
                >
                  {aud}
                </button>
              ))}
            </div>
          </div>

          {/* Stock & Dimensions */}
          <div className="mt-[18px] grid grid-cols-1 gap-[16px] sm:grid-cols-2">
            <div>
              <label className="block font-sans text-[13px] font-semibold text-[#1b2a4a]">
                Quantité en stock
              </label>
              <input
                type="number"
                min={0}
                value={stockStr}
                onChange={(e) => setStockStr(e.target.value)}
                className="mt-[6px] h-[44px] w-full rounded-[10px] border border-[#1b2a4a]/60 bg-white px-[14px] font-sans text-[14.5px] text-[#1b2a4a] outline-none focus:border-[#1b2a4a]"
              />
            </div>

            <div>
              <label className="block font-sans text-[13px] font-semibold text-[#1b2a4a]">
                Dimensions
              </label>
              <input
                type="text"
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                placeholder="50 □ 20 – 145"
                className="mt-[6px] h-[44px] w-full rounded-[10px] border border-[#1b2a4a]/60 bg-white px-[14px] font-sans text-[14.5px] text-[#1b2a4a] outline-none focus:border-[#1b2a4a]"
              />
            </div>
          </div>

          {/* Disponibilité */}
          <div className="mt-[18px]">
            <p className="font-sans text-[13px] font-semibold text-[#1b2a4a]">Disponibilité</p>
            <div className="mt-[8px] flex flex-wrap gap-[8px]">
              <button
                type="button"
                onClick={() => setInStock(true)}
                className={`h-[38px] cursor-pointer rounded-full px-[18px] font-sans text-[13.5px] font-semibold transition-colors ${
                  inStock
                    ? 'bg-[#1b2a4a] text-white'
                    : 'border border-[#d1d4db] bg-white text-[#1b2a4a]'
                }`}
              >
                En stock
              </button>
              <button
                type="button"
                onClick={() => setInStock(false)}
                className={`h-[38px] cursor-pointer rounded-full px-[18px] font-sans text-[13.5px] font-semibold transition-colors ${
                  !inStock
                    ? 'bg-[#1b2a4a] text-white'
                    : 'border border-[#d1d4db] bg-white text-[#1b2a4a]'
                }`}
              >
                Sur commande
              </button>
            </div>
          </div>

          {/* Submit buttons */}
          <div className="mt-[22px] flex flex-wrap items-center gap-[12px]">
            <button
              type="submit"
              className="inline-flex h-[46px] min-w-[200px] cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[14.5px] font-bold text-white shadow-[0_4px_10px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24365c]"
            >
              Enregistrer le modèle
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex h-[46px] min-w-[160px] cursor-pointer items-center justify-center rounded-[12px] border border-[#1b2a4a] bg-white px-[24px] font-sans text-[14.5px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
            >
              Annuler
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
