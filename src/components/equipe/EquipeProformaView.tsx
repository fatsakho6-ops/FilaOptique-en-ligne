import { useEffect, useState } from 'react'
import { WHATSAPP_URL } from '../../data/accueilData'
import type { TeamPrescription } from '../../data/equipeData'
import {
  createInvoiceFromPrescription,
  formatFrenchDeliveryDate,
  formatFrenchUpperDate,
  formatProformaAmount,
  getProformaTotal,
  type InvoiceCategory,
  type InvoiceCorrectionType,
  type ProformaInvoiceData,
} from '../../data/proformaTypes'
import { FactureProformaDocument } from '../FactureProformaDocument'
import { IconBell, IconCheck } from './EquipeIcons'
import { ProtectedRxImage } from './ProtectedRxImage'

interface EquipeProformaViewProps {
  mode: InvoiceCategory
  prescriptions: TeamPrescription[]
  savedInvoices: ProformaInvoiceData[]
  initialPrescriptionId?: string | null
  initialDraftOverride?: ProformaInvoiceData | null
  onClearDraftOverride?: () => void
  onSendInvoiceToClient: (invoice: ProformaInvoiceData, rxId?: string) => void
  onConvertToDefinitive?: (proforma: ProformaInvoiceData) => void
  onPreviewClientProforma: () => void
  unreadNotificationsCount: number
  onOpenNotifications: () => void
}

const TEINTE_PRESETS = [
  'Photochromique anti-reflets',
  'Photochromique + anti-reflet anti UV',
  'Clair anti-reflets',
  'Organique anti-reflets',
  'Solaire teinté UV400',
]

const LENTILLE_PRESETS = ['Unifocal 1.56', 'Unifocal aminci 1.60', 'Progressif 1.56', 'Progressif 1.60']

const VERRE_PRESETS = [
  'Traiter Anti-Lumière Bleu',
  'Organique durci anti-reflets',
  'Traiter Anti-Lumière Bleu & UV400',
]

function buildDirectInvoice(
  category: InvoiceCategory,
  correctionType: InvoiceCorrectionType,
  nextNumber: string,
): ProformaInvoiceData {
  const isProgressive = correctionType === 'progressif'
  return {
    id: `${category}-direct-${Date.now()}`,
    invoiceCategory: category,
    correctionType,
    proformaNumber: nextNumber,
    dateLabel: formatFrenchUpperDate(),
    boutiqueAddress: 'PIKINE NORD EN FACE SAF BAR',
    lastName: '',
    firstName: '',
    phone: '',
    frameName: '',
    odSphere: isProgressive ? '+0,25' : '-0,50',
    odCylinder: isProgressive ? 'Plan' : '-1,75',
    odAxis: isProgressive ? '00' : '15',
    odPrice: isProgressive ? 28000 : 24000,
    ogSphere: isProgressive ? '+0,50' : 'Plan',
    ogCylinder: isProgressive ? '-0,25' : '-2,25',
    ogAxis: isProgressive ? '160' : '175',
    ogPrice: isProgressive ? 22000 : 24000,
    additionValue: isProgressive ? '+1,50' : '',
    additionPrice: isProgressive ? 25000 : 0,
    montureMontagePrice: isProgressive ? 10000 : 20000,
    dip: isProgressive ? '65 mm' : '64 mm',
    teinte: isProgressive
      ? 'Photochromique + anti-reflet anti UV'
      : 'Photochromique anti-reflets',
    lentille: isProgressive ? '' : 'Unifocal 1.56',
    verre: 'Traiter Anti-Lumière Bleu',
    dateLivraison:
      category === 'definitive' ? formatFrenchDeliveryDate() : 'Maximum 05 jours',
    gerantName: 'MAGNONE BITEYE',
    status: 'Brouillon',
  }
}

export function EquipeProformaView({
  mode,
  prescriptions,
  savedInvoices,
  initialPrescriptionId,
  initialDraftOverride,
  onClearDraftOverride,
  onSendInvoiceToClient,
  onConvertToDefinitive,
  onPreviewClientProforma,
  unreadNotificationsCount,
  onOpenNotifications,
}: EquipeProformaViewProps) {
  const isDefinitiveMode = mode === 'definitive'
  const categoryInvoices = savedInvoices.filter((inv) => inv.invoiceCategory === mode)

  const getNextInvoiceNumber = () => {
    const base = isDefinitiveMode ? 19850 : 37582
    return String(base + categoryInvoices.length)
  }

  const resolveInitialDraft = (rxId?: string | null): ProformaInvoiceData => {
    if (initialDraftOverride && initialDraftOverride.invoiceCategory === mode) {
      return initialDraftOverride
    }
    if (rxId) {
      const targetRx = prescriptions.find((p) => p.id === rxId)
      if (targetRx) {
        const existing = categoryInvoices.find((p) => p.orderId === targetRx.orderId)
        if (existing) return existing
        return createInvoiceFromPrescription(targetRx, mode, 'simple')
      }
    }
    if (categoryInvoices.length > 0) {
      return categoryInvoices[0]
    }
    return buildDirectInvoice(mode, 'simple', getNextInvoiceNumber())
  }

  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    initialPrescriptionId ?? (initialDraftOverride ? 'custom' : categoryInvoices[0]?.id ?? 'custom'),
  )
  const [draft, setDraft] = useState<ProformaInvoiceData>(() =>
    resolveInitialDraft(initialPrescriptionId),
  )
  const [zoomRxPhoto, setZoomRxPhoto] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [justSent, setJustSent] = useState(false)

  // Synchronise le brouillon quand on bascule entre « Factures proforma » et « Factures définitives »
  useEffect(() => {
    if (initialDraftOverride && initialDraftOverride.invoiceCategory === mode) {
      setDraft(initialDraftOverride)
      setSelectedSourceId('custom')
      setJustSent(false)
      setFormError(null)
      onClearDraftOverride?.()
      return
    }
    if (initialPrescriptionId) {
      const rx = prescriptions.find((p) => p.id === initialPrescriptionId)
      if (rx) {
        const existing = savedInvoices.find(
          (inv) => inv.invoiceCategory === mode && inv.orderId === rx.orderId,
        )
        setSelectedSourceId(rx.id)
        setDraft(existing ?? createInvoiceFromPrescription(rx, mode, 'simple'))
        setJustSent(false)
        setFormError(null)
        return
      }
    }
    const firstInCategory = savedInvoices.find((inv) => inv.invoiceCategory === mode)
    if (firstInCategory) {
      setSelectedSourceId(firstInCategory.id)
      setDraft(firstInCategory)
    } else {
      setSelectedSourceId('custom')
      setDraft(buildDirectInvoice(mode, 'simple', getNextInvoiceNumber()))
    }
    setJustSent(false)
    setFormError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialPrescriptionId, initialDraftOverride])

  const activeRx = prescriptions.find((p) => p.id === selectedSourceId) ?? null
  const isProgressive = draft.correctionType === 'progressif'
  const total = getProformaTotal(draft)

  const handleChoosePrescription = (rx: TeamPrescription) => {
    setSelectedSourceId(rx.id)
    setJustSent(false)
    setFormError(null)
    const existing = categoryInvoices.find((p) => p.orderId === rx.orderId)
    setDraft(existing ?? createInvoiceFromPrescription(rx, mode, draft.correctionType))
  }

  const handleStartDirectInvoice = (correctionType: InvoiceCorrectionType) => {
    setSelectedSourceId('custom')
    setJustSent(false)
    setFormError(null)
    setDraft(buildDirectInvoice(mode, correctionType, getNextInvoiceNumber()))
  }

  const handleSwitchCorrectionType = (nextType: InvoiceCorrectionType) => {
    setJustSent(false)
    setDraft((prev) => {
      if (prev.correctionType === nextType) return prev
      const becomingProgressive = nextType === 'progressif'
      return {
        ...prev,
        correctionType: nextType,
        additionValue: becomingProgressive ? prev.additionValue || '+1,50' : '',
        additionPrice: becomingProgressive ? prev.additionPrice || 25000 : 0,
        teinte: becomingProgressive
          ? 'Photochromique + anti-reflet anti UV'
          : 'Photochromique anti-reflets',
        lentille: becomingProgressive ? '' : prev.lentille || 'Unifocal 1.56',
      }
    })
  }

  const updateField = <K extends keyof ProformaInvoiceData>(
    key: K,
    value: ProformaInvoiceData[K],
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
    setJustSent(false)
    setFormError(null)
  }

  const handleSubmitInvoice = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.lastName.trim() && !draft.firstName.trim()) {
      setFormError('Renseignez au moins le nom ou le prénom du client avant d’enregistrer.')
      return
    }
    if (!draft.proformaNumber.trim()) {
      setFormError('Indiquez un numéro de facture (ex. 37581 ou 19849).')
      return
    }
    const now = new Date()
    const hh = String(now.getHours()).padStart(2, '0')
    const mm = String(now.getMinutes()).padStart(2, '0')
    const finalized: ProformaInvoiceData = {
      ...draft,
      invoiceCategory: mode,
      lastName: draft.lastName.trim().toUpperCase(),
      firstName: draft.firstName.trim().toUpperCase(),
      sentAtLabel: isDefinitiveMode
        ? `Émise aujourd’hui à ${hh} h ${mm}`
        : `Envoyée aujourd’hui à ${hh} h ${mm}`,
      status: 'Envoyée au client',
    }
    setDraft(finalized)
    onSendInvoiceToClient(finalized, activeRx?.id)
    setJustSent(true)
  }

  const cleanWaPhone = draft.phone.replace(/\D/g, '')
  const waTargetBase =
    cleanWaPhone.length >= 9
      ? `https://wa.me/${cleanWaPhone.startsWith('221') ? cleanWaPhone : `221${cleanWaPhone}`}`
      : WHATSAPP_URL

  const whatsappInvoiceHref = `${waTargetBase}?text=${encodeURIComponent(
    [
      `FILA OPTIQUE · ${isDefinitiveMode ? 'Facture définitive' : 'Facture Proforma'} N° ${draft.proformaNumber}`,
      `${draft.dateLabel} · ${draft.boutiqueAddress}`,
      `${isProgressive ? 'Commande de correcteur Progressif' : 'Commande de correcteur Simple'}`,
      `Client : ${draft.firstName} ${draft.lastName}`,
      `OD : Sph ${draft.odSphere} | Cyl ${draft.odCylinder} (Axe ${draft.odAxis}) — ${formatProformaAmount(draft.odPrice)}`,
      `OG : Sph ${draft.ogSphere} | Cyl ${draft.ogCylinder} (Axe ${draft.ogAxis}) — ${formatProformaAmount(draft.ogPrice)}`,
      ...(isProgressive
        ? [`Addition : ${draft.additionValue || '+1,50'} — ${formatProformaAmount(draft.additionPrice)}`]
        : []),
      `Monture + Montage${draft.frameName ? ` (${draft.frameName})` : ''} : ${formatProformaAmount(draft.montureMontagePrice)}`,
      `Total général : ${formatProformaAmount(total)}`,
      `DIP : ${draft.dip} · Teinte : ${draft.teinte}${draft.lentille ? ` · Lentille : ${draft.lentille}` : ''} · Verre : ${draft.verre}`,
      `Date de livraison : ${draft.dateLivraison} · Le Gérant : ${draft.gerantName}`,
    ].join('\n'),
  )}`

  return (
    <div className="space-y-[22px]">
      {/* En-tête de section (masqué à l'impression) */}
      <div className="fila-no-print flex flex-wrap items-start justify-between gap-4">
        <div>
          <span
            className={`inline-flex items-center rounded-full px-[10px] py-[3px] font-sans text-[11.5px] font-bold ${
              isDefinitiveMode
                ? 'bg-[#e1e8e4] text-[#1b2a4a]'
                : 'border border-[#c5a059] bg-[#fbf7ee] text-[#7a5c1e]'
            }`}
          >
            {isDefinitiveMode ? 'Facturation définitive' : 'Devis & Mutuelle / IPM'}
          </span>
          <h1 className="mt-[6px] font-serif text-[32px] font-bold leading-[1.12] text-[#1b2a4a]">
            {isDefinitiveMode ? 'Factures définitives' : 'Factures proforma'}
          </h1>
          <p className="mt-[4px] font-sans text-[14.5px] text-[#49556e]">
            {isDefinitiveMode
              ? 'Établissez directement une facture définitive (Simple ou Progressive) et transmettez-la au client.'
              : 'Remplissez une facture proforma (Simple ou Progressive) depuis une ordonnance ou directement en saisie libre.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[10px]">
          <button
            type="button"
            onClick={onPreviewClientProforma}
            className="inline-flex h-[40px] cursor-pointer items-center gap-[6px] rounded-full border border-[#d1d4db] bg-white px-[16px] font-sans text-[13px] font-semibold text-[#1b2a4a] transition-colors hover:border-[#1b2a4a] hover:bg-[#faf8f4]"
          >
            Voir la facture côté client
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

      {/* Boutons d'écriture directe Simple / Progressive + Ordonnances reçues */}
      <div className="fila-no-print space-y-[10px] rounded-[14px] border border-[#e6e8ec] bg-white p-[14px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-sans text-[12.5px] font-bold text-[#1b2a4a]">
            Créer une nouvelle {isDefinitiveMode ? 'facture définitive' : 'facture proforma'} directement :
          </p>
          <div className="flex flex-wrap items-center gap-[8px]">
            <button
              type="button"
              onClick={() => handleStartDirectInvoice('simple')}
              className="inline-flex cursor-pointer items-center gap-[6px] rounded-full border border-[#1b2a4a] bg-[#1b2a4a] px-[14px] py-[7px] font-sans text-[12.5px] font-bold text-white transition-colors hover:bg-[#24375f]"
            >
              + Écrire une facture Simple
            </button>
            <button
              type="button"
              onClick={() => handleStartDirectInvoice('progressif')}
              className="inline-flex cursor-pointer items-center gap-[6px] rounded-full border border-[#c5a059] bg-[#fbf7ee] px-[14px] py-[7px] font-sans text-[12.5px] font-bold text-[#7a5c1e] transition-colors hover:bg-[#f3ecde]"
            >
              + Écrire une facture Progressive
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-[8px] border-t border-[#eef0f4] pt-[10px]">
          <span className="font-sans text-[12px] font-semibold text-[#475569]">
            Ou partir d’une ordonnance reçue :
          </span>
          {prescriptions.map((rx) => {
            const active = selectedSourceId === rx.id
            return (
              <button
                key={rx.id}
                type="button"
                onClick={() => handleChoosePrescription(rx)}
                className={`inline-flex cursor-pointer items-center gap-[6px] rounded-full border px-[12px] py-[5px] font-sans text-[12.5px] font-semibold transition-all ${
                  active
                    ? 'border-[#1b2a4a] bg-[#eef2f6] text-[#1b2a4a]'
                    : 'border-[#d1d4db] bg-white text-[#475569] hover:border-[#c5a059] hover:text-[#1b2a4a]'
                }`}
              >
                <span>
                  {rx.clientName} · {rx.orderId}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Espace de travail 2 colonnes : Formulaire optique à gauche, Aperçu officiel en direct à droite */}
      <div className="grid grid-cols-1 items-start gap-[22px] xl:grid-cols-[1.04fr_1fr]">
        {/* COLONNE GAUCHE : Formulaire */}
        <form
          onSubmit={handleSubmitInvoice}
          className="fila-no-print space-y-[18px] rounded-[16px] border border-[#e6e8ec] bg-white p-[20px] shadow-[0_2px_12px_rgba(27,42,74,0.04)] sm:p-[24px]"
        >
          {/* Sélecteur 2 façons : Simple (Unifocal) vs Progressif (+ Addition) */}
          <div className="flex flex-col gap-[8px] rounded-[12px] border border-[#e2e8f0] bg-[#f8f9fa] p-[12px]">
            <span className="font-sans text-[12px] font-bold text-[#1b2a4a]">
              Type de correcteur sur cette {isDefinitiveMode ? 'facture définitive' : 'facture proforma'} :
            </span>
            <div className="grid grid-cols-2 gap-[8px]">
              <button
                type="button"
                data-active-pill={!isProgressive ? 'true' : undefined}
                onClick={() => handleSwitchCorrectionType('simple')}
                className={`flex cursor-pointer flex-col items-start rounded-[10px] border px-[12px] py-[10px] text-left transition-all ${
                  !isProgressive
                    ? 'border-2 border-[#1b2a4a] bg-[#1b2a4a] text-white'
                    : 'border-[#cbd5e1] bg-white text-[#1b2a4a] hover:border-[#c5a059]'
                }`}
              >
                <span className="font-sans text-[13.5px] font-bold">Correcteur Simple</span>
                <span
                  className={`font-sans text-[11.5px] ${
                    !isProgressive ? 'text-white/80' : 'text-[#475569]'
                  }`}
                >
                  Unifocal · OD / OG + Monture
                </span>
              </button>

              <button
                type="button"
                data-active-pill={isProgressive ? 'true' : undefined}
                onClick={() => handleSwitchCorrectionType('progressif')}
                className={`flex cursor-pointer flex-col items-start rounded-[10px] border px-[12px] py-[10px] text-left transition-all ${
                  isProgressive
                    ? 'border-2 border-[#1b2a4a] bg-[#1b2a4a] text-white'
                    : 'border-[#cbd5e1] bg-white text-[#1b2a4a] hover:border-[#c5a059]'
                }`}
              >
                <span className="font-sans text-[13.5px] font-bold">Correcteur Progressif</span>
                <span
                  className={`font-sans text-[11.5px] ${
                    isProgressive ? 'text-white/80' : 'text-[#475569]'
                  }`}
                >
                  OD / OG + ligne Addition
                </span>
              </button>
            </div>
          </div>

          {/* Photo de l'ordonnance reçue (si liée à une ordonnance) */}
          {activeRx && (
            <div className="rounded-[12px] border border-[#e6e8ec] bg-[#f8f9fa] p-[12px]">
              <div className="mb-[8px] flex items-center justify-between gap-2">
                <p className="font-sans text-[12.5px] font-bold text-[#1b2a4a]">
                  Ordonnance reçue · {activeRx.clientName} ({activeRx.frameName})
                </p>
                <button
                  type="button"
                  onClick={() => setZoomRxPhoto((z) => !z)}
                  className="cursor-pointer font-sans text-[12px] font-semibold text-[#7a5c1e] underline underline-offset-2 hover:text-[#1b2a4a]"
                >
                  {zoomRxPhoto ? 'Réduire la photo' : 'Agrandir la photo'}
                </button>
              </div>
              <div className="flex justify-center overflow-hidden rounded-[8px] bg-white p-[6px]">
                <ProtectedRxImage
                  src={activeRx.photoUrl}
                  alt={`Ordonnance de ${activeRx.clientName}`}
                  className={`object-contain transition-all duration-200 ${
                    zoomRxPhoto ? 'max-h-[340px]' : 'max-h-[140px]'
                  }`}
                />
              </div>
            </div>
          )}

          {/* Numéro & Date */}
          <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-2">
            <label className="block space-y-[5px]">
              <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">
                {isDefinitiveMode ? 'N° Facture définitive' : 'N° Facture Proforma'}
              </span>
              <input
                type="text"
                value={draft.proformaNumber}
                onChange={(e) => updateField('proformaNumber', e.target.value)}
                placeholder={isDefinitiveMode ? '19849' : '37581'}
                className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1b2a4a] focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>

            <label className="block space-y-[5px]">
              <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">Date</span>
              <input
                type="text"
                value={draft.dateLabel}
                onChange={(e) => updateField('dateLabel', e.target.value)}
                placeholder="LE 09 DÉCEMBRE 2026"
                className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1b2a4a] focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>
          </div>

          {/* Identité patient */}
          <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-2">
            <label className="block space-y-[5px]">
              <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">
                Nom du patient
              </span>
              <input
                type="text"
                value={draft.lastName}
                onChange={(e) => updateField('lastName', e.target.value)}
                placeholder="DIEYE"
                className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] font-semibold text-[#1b2a4a] uppercase focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>

            <label className="block space-y-[5px]">
              <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">
                Prénom du patient
              </span>
              <input
                type="text"
                value={draft.firstName}
                onChange={(e) => updateField('firstName', e.target.value)}
                placeholder="MODOU"
                className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] font-semibold text-[#1b2a4a] uppercase focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>

            <label className="block space-y-[5px]">
              <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">
                Téléphone client
              </span>
              <input
                type="tel"
                value={draft.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="77 000 00 00"
                className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1b2a4a] focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>

            <label className="block space-y-[5px]">
              <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">
                Monture (optionnel)
              </span>
              <input
                type="text"
                value={draft.frameName}
                onChange={(e) => updateField('frameName', e.target.value)}
                placeholder="Ex. Boss ronde écaille"
                className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1b2a4a] focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>
          </div>

          {/* Tableau de saisie optique OD / OG / Addition (si Progressif) / Monture */}
          <div className="space-y-[10px]">
            <p className="font-sans text-[13.5px] font-bold text-[#1b2a4a]">
              {isProgressive
                ? 'Commande de correcteur Progressif (OD / OG / Addition)'
                : 'Commande de correcteur Simple (OD / OG)'}
            </p>

            {/* Œil droit */}
            <div className="rounded-[12px] border border-[#e2e8f0] bg-[#f8f9fa] p-[12px]">
              <p className="mb-[8px] font-sans text-[12.5px] font-bold text-[#1b2a4a]">
                Œil droit (OD)
              </p>
              <div className="grid grid-cols-2 gap-[8px] sm:grid-cols-4">
                <label className="block space-y-[3px]">
                  <span className="font-sans text-[11.5px] font-medium text-[#475569]">Sphère</span>
                  <input
                    type="text"
                    value={draft.odSphere}
                    onChange={(e) => updateField('odSphere', e.target.value)}
                    placeholder="+0,25"
                    className="h-[36px] w-full rounded-[8px] border border-[#cbd5e1] bg-white px-[9px] font-sans text-[13.5px] text-[#1b2a4a]"
                  />
                </label>
                <label className="block space-y-[3px]">
                  <span className="font-sans text-[11.5px] font-medium text-[#475569]">
                    Cyl. Degré
                  </span>
                  <input
                    type="text"
                    value={draft.odCylinder}
                    onChange={(e) => updateField('odCylinder', e.target.value)}
                    placeholder="Plan"
                    className="h-[36px] w-full rounded-[8px] border border-[#cbd5e1] bg-white px-[9px] font-sans text-[13.5px] text-[#1b2a4a]"
                  />
                </label>
                <label className="block space-y-[3px]">
                  <span className="font-sans text-[11.5px] font-medium text-[#475569]">Axe</span>
                  <input
                    type="text"
                    value={draft.odAxis}
                    onChange={(e) => updateField('odAxis', e.target.value)}
                    placeholder="00"
                    className="h-[36px] w-full rounded-[8px] border border-[#cbd5e1] bg-white px-[9px] font-sans text-[13.5px] text-[#1b2a4a]"
                  />
                </label>
                <label className="block space-y-[3px]">
                  <span className="font-sans text-[11.5px] font-medium text-[#475569]">
                    Prix (FCFA)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={draft.odPrice}
                    onChange={(e) => updateField('odPrice', Number(e.target.value) || 0)}
                    className="h-[36px] w-full rounded-[8px] border border-[#cbd5e1] bg-white px-[9px] font-sans text-[13.5px] font-semibold text-[#1b2a4a]"
                  />
                </label>
              </div>
            </div>

            {/* Œil gauche */}
            <div className="rounded-[12px] border border-[#e2e8f0] bg-[#f8f9fa] p-[12px]">
              <p className="mb-[8px] font-sans text-[12.5px] font-bold text-[#1b2a4a]">
                Œil gauche (OG)
              </p>
              <div className="grid grid-cols-2 gap-[8px] sm:grid-cols-4">
                <label className="block space-y-[3px]">
                  <span className="font-sans text-[11.5px] font-medium text-[#475569]">Sphère</span>
                  <input
                    type="text"
                    value={draft.ogSphere}
                    onChange={(e) => updateField('ogSphere', e.target.value)}
                    placeholder="+0,50"
                    className="h-[36px] w-full rounded-[8px] border border-[#cbd5e1] bg-white px-[9px] font-sans text-[13.5px] text-[#1b2a4a]"
                  />
                </label>
                <label className="block space-y-[3px]">
                  <span className="font-sans text-[11.5px] font-medium text-[#475569]">
                    Cyl. Degré
                  </span>
                  <input
                    type="text"
                    value={draft.ogCylinder}
                    onChange={(e) => updateField('ogCylinder', e.target.value)}
                    placeholder="-0,25"
                    className="h-[36px] w-full rounded-[8px] border border-[#cbd5e1] bg-white px-[9px] font-sans text-[13.5px] text-[#1b2a4a]"
                  />
                </label>
                <label className="block space-y-[3px]">
                  <span className="font-sans text-[11.5px] font-medium text-[#475569]">Axe</span>
                  <input
                    type="text"
                    value={draft.ogAxis}
                    onChange={(e) => updateField('ogAxis', e.target.value)}
                    placeholder="160"
                    className="h-[36px] w-full rounded-[8px] border border-[#cbd5e1] bg-white px-[9px] font-sans text-[13.5px] text-[#1b2a4a]"
                  />
                </label>
                <label className="block space-y-[3px]">
                  <span className="font-sans text-[11.5px] font-medium text-[#475569]">
                    Prix (FCFA)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={draft.ogPrice}
                    onChange={(e) => updateField('ogPrice', Number(e.target.value) || 0)}
                    className="h-[36px] w-full rounded-[8px] border border-[#cbd5e1] bg-white px-[9px] font-sans text-[13.5px] font-semibold text-[#1b2a4a]"
                  />
                </label>
              </div>
            </div>

            {/* Ligne Addition (uniquement pour Correcteur Progressif) */}
            {isProgressive && (
              <div className="rounded-[12px] border border-[#dfcfa8] bg-[#fbf7ee] p-[12px]">
                <p className="mb-[8px] font-sans text-[12.5px] font-bold text-[#7a5c1e]">
                  Addition (Correcteur Progressif)
                </p>
                <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-2">
                  <label className="block space-y-[3px]">
                    <span className="font-sans text-[11.5px] font-medium text-[#475569]">
                      Valeur Addition
                    </span>
                    <input
                      type="text"
                      value={draft.additionValue}
                      onChange={(e) => updateField('additionValue', e.target.value)}
                      placeholder="+1,50"
                      className="h-[38px] w-full rounded-[8px] border border-[#cbd5e1] bg-white px-[10px] font-sans text-[14px] font-semibold text-[#1b2a4a]"
                    />
                  </label>
                  <label className="block space-y-[3px]">
                    <span className="font-sans text-[11.5px] font-medium text-[#475569]">
                      Prix Addition (FCFA)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={draft.additionPrice}
                      onChange={(e) => updateField('additionPrice', Number(e.target.value) || 0)}
                      className="h-[38px] w-full rounded-[8px] border border-[#cbd5e1] bg-white px-[10px] font-sans text-[14px] font-semibold text-[#1b2a4a]"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Monture + Montage & Total auto */}
            <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-2">
              <label className="block space-y-[5px]">
                <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">
                  Monture + Montage (FCFA)
                </span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={draft.montureMontagePrice}
                  onChange={(e) => updateField('montureMontagePrice', Number(e.target.value) || 0)}
                  className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] font-semibold text-[#1b2a4a]"
                />
              </label>

              <div className="flex flex-col justify-center rounded-[10px] border border-[#dfcfa8] bg-[#fbf7ee] px-[14px] py-[8px]">
                <span className="font-sans text-[11.5px] font-semibold text-[#7a5c1e]">
                  Total général calculé automatiquement
                </span>
                <span className="font-sans text-[20px] font-bold text-[#1b2a4a]">
                  {formatProformaAmount(total)}
                </span>
              </div>
            </div>
          </div>

          {/* Caractéristiques techniques */}
          <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-2">
            <label className="block space-y-[5px]">
              <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">DIP</span>
              <input
                type="text"
                value={draft.dip}
                onChange={(e) => updateField('dip', e.target.value)}
                placeholder="65 mm"
                className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1b2a4a]"
              />
            </label>

            <label className="block space-y-[5px]">
              <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">
                Date de livraison
              </span>
              <input
                type="text"
                value={draft.dateLivraison}
                onChange={(e) => updateField('dateLivraison', e.target.value)}
                placeholder={isDefinitiveMode ? 'Le 09 décembre 2026' : 'Maximum 05 jours'}
                className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1b2a4a]"
              />
            </label>

            <label className="block space-y-[5px]">
              <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">Teinte</span>
              <input
                type="text"
                list="fila-teinte-presets"
                value={draft.teinte}
                onChange={(e) => updateField('teinte', e.target.value)}
                className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1b2a4a]"
              />
              <datalist id="fila-teinte-presets">
                {TEINTE_PRESETS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>

            <label className="block space-y-[5px]">
              <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">
                Lentille {isProgressive ? '(optionnel en progressif)' : ''}
              </span>
              <input
                type="text"
                list="fila-lentille-presets"
                value={draft.lentille}
                onChange={(e) => updateField('lentille', e.target.value)}
                placeholder={isProgressive ? 'Laisser vide si non affiché' : 'Unifocal 1.56'}
                className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1b2a4a]"
              />
              <datalist id="fila-lentille-presets">
                {LENTILLE_PRESETS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>

            <label className="block space-y-[5px] sm:col-span-2">
              <span className="font-sans text-[12.5px] font-semibold text-[#1b2a4a]">Verre</span>
              <input
                type="text"
                list="fila-verre-presets"
                value={draft.verre}
                onChange={(e) => updateField('verre', e.target.value)}
                className="h-[40px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1b2a4a]"
              />
              <datalist id="fila-verre-presets">
                {VERRE_PRESETS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>
          </div>

          {formError && (
            <p className="rounded-[10px] border border-[#f5d0ce] bg-[#fef3f2] px-[14px] py-[10px] font-sans text-[13px] font-medium text-[#b42318]">
              {formError}
            </p>
          )}

          {justSent && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#cfe0d6] bg-[#e1e8e4] px-[14px] py-[10px] font-sans text-[13px] font-semibold text-[#1b2a4a]">
              <span className="inline-flex items-center gap-[8px]">
                <IconCheck size={16} />
                {isDefinitiveMode ? 'Facture définitive' : 'Facture proforma'} N°{' '}
                {draft.proformaNumber} envoyée au client !
              </span>
              <button
                type="button"
                onClick={onPreviewClientProforma}
                className="cursor-pointer underline underline-offset-2"
              >
                Ouvrir la vue client ↗
              </button>
            </div>
          )}

          {/* Boutons d'action */}
          <div className="flex flex-col gap-[10px] pt-[4px]">
            <button
              type="submit"
              data-btn-primary="true"
              className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[20px] font-sans text-[15px] font-bold text-white shadow-[0_4px_12px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#111c33]"
            >
              {isDefinitiveMode
                ? 'Enregistrer & envoyer la facture définitive au client'
                : 'Enregistrer & envoyer la facture proforma au client'}
            </button>

            <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-2">
              <a
                href={whatsappInvoiceHref}
                target="_blank"
                rel="noreferrer"
                className="flex h-[44px] items-center justify-center rounded-[12px] bg-[#6b8e78] px-[16px] font-sans text-[13.5px] font-semibold text-white transition-all hover:brightness-105"
              >
                Envoyer sur WhatsApp
              </a>
              <button
                type="button"
                data-btn-secondary="true"
                onClick={() => window.print()}
                className="flex h-[44px] cursor-pointer items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[16px] font-sans text-[13.5px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
              >
                Imprimer / PDF
              </button>
            </div>

            {/* Raccourci métier : convertir une Proforma en Facture définitive à part */}
            {!isDefinitiveMode && onConvertToDefinitive && (
              <button
                type="button"
                onClick={() => onConvertToDefinitive(draft)}
                className="flex h-[42px] w-full cursor-pointer items-center justify-center rounded-[12px] border border-[#c5a059] bg-[#fbf7ee] px-[16px] font-sans text-[13.5px] font-bold text-[#7a5c1e] transition-colors hover:bg-[#f3ecde]"
              >
                Passer cette proforma en Facture définitive →
              </button>
            )}
          </div>
        </form>

        {/* COLONNE DROITE : Aperçu officiel en temps réel */}
        <div className="space-y-[14px]">
          <div className="fila-no-print flex flex-wrap items-center justify-between gap-2">
            <p className="font-sans text-[13px] font-bold text-[#1b2a4a]">
              Aperçu exact ({isDefinitiveMode ? 'Facture définitive' : 'Facture Proforma'} ·{' '}
              {isProgressive ? 'Progressif' : 'Simple'})
            </p>
            <span className="rounded-full bg-[#e1e8e4] px-[10px] py-[3px] font-sans text-[11.5px] font-semibold text-[#1b2a4a]">
              {draft.status}
            </span>
          </div>

          <FactureProformaDocument proforma={draft} compact />
        </div>
      </div>

      {/* Historique dédié UNIQUEMENT à cette catégorie (Proforma à part / Définitives à part) */}
      <section className="fila-no-print rounded-[16px] border border-[#e6e8ec] bg-white p-[20px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-[22px] font-bold text-[#1b2a4a]">
            {isDefinitiveMode
              ? `Factures définitives enregistrées (${categoryInvoices.length})`
              : `Factures proforma enregistrées (${categoryInvoices.length})`}
          </h2>
          <span className="font-sans text-[12.5px] text-[#475569]">
            Classement séparé · Simple &amp; Progressif
          </span>
        </div>

        {categoryInvoices.length === 0 ? (
          <p className="mt-[10px] font-sans text-[13.5px] text-[#475569]">
            Aucune facture enregistrée dans cette catégorie pour le moment.
          </p>
        ) : (
          <div className="mt-[12px] divide-y divide-[#eef0f4]">
            {categoryInvoices.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-[10px]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-[8px]">
                    <p className="font-sans text-[14px] font-bold text-[#1b2a4a]">
                      N° {item.proformaNumber} · {item.firstName} {item.lastName}
                    </p>
                    <span
                      className={`rounded-full px-[8px] py-[2px] font-sans text-[11px] font-bold ${
                        item.correctionType === 'progressif'
                          ? 'bg-[#fbf7ee] text-[#7a5c1e] ring-1 ring-[#c5a059]/60'
                          : 'bg-[#eef2f6] text-[#1b2a4a]'
                      }`}
                    >
                      {item.correctionType === 'progressif' ? 'Progressif' : 'Simple'}
                    </span>
                  </div>
                  <p className="mt-[2px] font-sans text-[12.5px] text-[#475569]">
                    {item.dateLabel} · Total :{' '}
                    <strong>{formatProformaAmount(getProformaTotal(item))}</strong>
                    {item.sentAtLabel ? ` · ${item.sentAtLabel}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-[8px]">
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(item)
                      setSelectedSourceId(item.id)
                      setJustSent(false)
                    }}
                    className="cursor-pointer rounded-full border border-[#cbd5e1] bg-white px-[14px] py-[6px] font-sans text-[12.5px] font-semibold text-[#1b2a4a] transition-colors hover:border-[#c5a059]"
                  >
                    Ouvrir / Imprimer
                  </button>
                  {!isDefinitiveMode && onConvertToDefinitive && (
                    <button
                      type="button"
                      onClick={() => onConvertToDefinitive(item)}
                      className="cursor-pointer rounded-full border border-[#c5a059] bg-[#fbf7ee] px-[12px] py-[6px] font-sans text-[12px] font-bold text-[#7a5c1e] transition-colors hover:bg-[#f3ecde]"
                    >
                      → Définitive
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
