import type { TeamPrescription } from './equipeData'

export type InvoiceCategory = 'proforma' | 'definitive'
export type InvoiceCorrectionType = 'simple' | 'progressif'

export interface ProformaInvoiceData {
  id: string
  orderId?: string
  invoiceCategory: InvoiceCategory
  correctionType: InvoiceCorrectionType
  proformaNumber: string
  dateLabel: string
  boutiqueAddress: string
  lastName: string
  firstName: string
  phone: string
  frameName: string
  odSphere: string
  odCylinder: string
  odAxis: string
  odPrice: number
  ogSphere: string
  ogCylinder: string
  ogAxis: string
  ogPrice: number
  additionValue: string
  additionPrice: number
  montureMontagePrice: number
  dip: string
  teinte: string
  lentille: string
  verre: string
  dateLivraison: string
  gerantName: string
  sentAtLabel?: string
  status: 'Brouillon' | 'Envoyée au client'
}

const STORAGE_LIST_KEY = 'fila_optique_invoices_list_v2'
const STORAGE_CLIENT_ACTIVE_KEY = 'fila_optique_client_invoice_v2'

const FRENCH_MONTHS_UPPER = [
  'JANVIER',
  'FÉVRIER',
  'MARS',
  'AVRIL',
  'MAI',
  'JUIN',
  'JUILLET',
  'AOÛT',
  'SEPTEMBRE',
  'OCTOBRE',
  'NOVEMBRE',
  'DÉCEMBRE',
]

const FRENCH_MONTHS_LOWER = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
]

export function formatFrenchUpperDate(date = new Date()): string {
  const day = String(date.getDate()).padStart(2, '0')
  const month = FRENCH_MONTHS_UPPER[date.getMonth()] ?? 'DÉCEMBRE'
  const year = date.getFullYear()
  return `LE ${day} ${month} ${year}`
}

export function formatFrenchDeliveryDate(date = new Date()): string {
  const day = String(date.getDate()).padStart(2, '0')
  const month = FRENCH_MONTHS_LOWER[date.getMonth()] ?? 'décembre'
  const year = date.getFullYear()
  return `Le ${day} ${month} ${year}`
}

/** Formate un montant au format officiel Fila Optique : ex. 24000 -> "24.000f" */
export function formatProformaAmount(amount: number): string {
  const clean = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0))
  return `${clean.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}f`
}

export function getProformaTotal(data: ProformaInvoiceData): number {
  const base =
    Math.max(0, Math.round(data.odPrice || 0)) +
    Math.max(0, Math.round(data.ogPrice || 0)) +
    Math.max(0, Math.round(data.montureMontagePrice || 0))
  if (data.correctionType === 'progressif') {
    return base + Math.max(0, Math.round(data.additionPrice || 0))
  }
  return base
}

export function splitClientName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { firstName: 'CLIENT', lastName: 'FILA' }
  if (parts.length === 1) return { firstName: parts[0].toUpperCase(), lastName: '' }
  return {
    firstName: parts.slice(0, -1).join(' ').toUpperCase(),
    lastName: parts[parts.length - 1].toUpperCase(),
  }
}

export function createInvoiceFromPrescription(
  rx: TeamPrescription,
  invoiceCategory: InvoiceCategory = 'proforma',
  correctionType: InvoiceCorrectionType = 'simple',
  proformaNumber?: string,
): ProformaInvoiceData {
  const { firstName, lastName } = splitClientName(rx.clientName)
  const eachLens = Math.round(rx.defaultLensPrice / 2)
  const isProgressive = correctionType === 'progressif'
  const teinte = isProgressive
    ? 'Photochromique + anti-reflet anti UV'
    : rx.recommendedLens === 'Correcteurs photogray'
      ? 'Photochromique anti-reflets'
      : rx.recommendedLens === 'Correcteurs blue cut'
        ? 'Clair anti-reflets'
        : 'Organique anti-reflets'
  const verre =
    rx.recommendedLens === 'Correcteurs blue cut'
      ? 'Traiter Anti-Lumière Bleu'
      : rx.recommendedLens === 'Correcteurs photogray'
        ? 'Traiter Anti-Lumière Bleu'
        : 'Organique durci anti-reflets'

  const baseNum = invoiceCategory === 'definitive' ? 19849 : 37581
  const computedNum =
    proformaNumber ?? String(baseNum + (Number(rx.orderId.replace(/\D/g, '') || 0) % 90))

  return {
    id: `${invoiceCategory}-${rx.id}`,
    orderId: rx.orderId,
    invoiceCategory,
    correctionType,
    proformaNumber: computedNum,
    dateLabel: formatFrenchUpperDate(),
    boutiqueAddress: 'PIKINE NORD EN FACE SAF BAR',
    lastName,
    firstName,
    phone: rx.phone,
    frameName: rx.frameName,
    odSphere: rx.odSphere === '—' ? 'Plan' : rx.odSphere.replace('−', '-'),
    odCylinder: rx.odCylinder === '—' ? 'Plan' : rx.odCylinder.replace('−', '-'),
    odAxis: rx.odAxis === '—' ? '00' : rx.odAxis.replace('°', ''),
    odPrice: isProgressive ? 28000 : eachLens,
    ogSphere: rx.ogSphere === '—' ? 'Plan' : rx.ogSphere.replace('−', '-'),
    ogCylinder: rx.ogCylinder === '—' ? 'Plan' : rx.ogCylinder.replace('−', '-'),
    ogAxis: rx.ogAxis === '—' ? '00' : rx.ogAxis.replace('°', ''),
    ogPrice: isProgressive ? 22000 : eachLens,
    additionValue: isProgressive ? '+1,50' : '',
    additionPrice: isProgressive ? 25000 : 0,
    montureMontagePrice: rx.framePrice,
    dip: rx.pupillaryDistance || '64 mm',
    teinte,
    lentille: isProgressive ? '' : 'Unifocal 1.56',
    verre,
    dateLivraison:
      invoiceCategory === 'definitive' ? formatFrenchDeliveryDate() : 'Maximum 05 jours',
    gerantName: 'MANGONÉ BITÉYE',
    status: rx.status === 'Devis envoyé' ? 'Envoyée au client' : 'Brouillon',
  }
}

export function createDefaultClientProforma(): ProformaInvoiceData {
  return {
    id: 'proforma-default-sita',
    orderId: 'FO-1025',
    invoiceCategory: 'proforma',
    correctionType: 'simple',
    proformaNumber: '37581',
    dateLabel: formatFrenchUpperDate(),
    boutiqueAddress: 'PIKINE NORD EN FACE SAF BAR',
    lastName: 'MBENGUE',
    firstName: 'SITA',
    phone: '77 000 00 00',
    frameName: 'Cartier carrée',
    odSphere: '-2,25',
    odCylinder: '-0,50',
    odAxis: '90',
    odPrice: 12500,
    ogSphere: '-1,75',
    ogCylinder: '-0,25',
    ogAxis: '85',
    ogPrice: 12500,
    additionValue: '',
    additionPrice: 0,
    montureMontagePrice: 15000,
    dip: '64 mm',
    teinte: 'Photochromique anti-reflets',
    lentille: 'Unifocal 1.56',
    verre: 'Traiter Anti-Lumière Bleu',
    dateLivraison: 'Maximum 05 jours',
    gerantName: 'MANGONÉ BITÉYE',
    sentAtLabel: 'Établie par l’opticien Fila Optique',
    status: 'Envoyée au client',
  }
}

export function createInitialTeamInvoices(): ProformaInvoiceData[] {
  return [
    {
      id: 'proforma-example-gueye',
      invoiceCategory: 'proforma',
      correctionType: 'simple',
      proformaNumber: '37581',
      dateLabel: 'LE 05 DÉCEMBRE 2026',
      boutiqueAddress: 'PIKINE NORD EN FACE SAF BAR',
      lastName: 'GUEYE',
      firstName: 'BINTA',
      phone: '77 000 00 00',
      frameName: 'Cartier carrée',
      odSphere: '+0,50',
      odCylinder: '-4,50',
      odAxis: '90',
      odPrice: 24000,
      ogSphere: '+1,50',
      ogCylinder: '-5,00',
      ogAxis: '85',
      ogPrice: 36000,
      additionValue: '',
      additionPrice: 0,
      montureMontagePrice: 20000,
      dip: '64 mm',
      teinte: 'Photochromique anti-reflets',
      lentille: 'Unifocal 1.56',
      verre: 'Traiter Anti-Lumière Bleu',
      dateLivraison: 'Maximum 05 jours',
      gerantName: 'MANGONÉ BITÉYE',
      sentAtLabel: 'Envoyée le 05/12/2026',
      status: 'Envoyée au client',
    },
    {
      id: 'definitive-example-dieye',
      invoiceCategory: 'definitive',
      correctionType: 'simple',
      proformaNumber: '37581',
      dateLabel: 'LE 08 DÉCEMBRE 2026',
      boutiqueAddress: 'PIKINE NORD EN FACE SAF BAR',
      lastName: 'DIEYE',
      firstName: 'MODOU',
      phone: '78 000 00 01',
      frameName: 'Puma carrée noire',
      odSphere: '-0,50',
      odCylinder: '-1,75',
      odAxis: '15',
      odPrice: 44000,
      ogSphere: 'Plan',
      ogCylinder: '-2,25',
      ogAxis: '175',
      ogPrice: 56000,
      additionValue: '',
      additionPrice: 0,
      montureMontagePrice: 25000,
      dip: '67 mm',
      teinte: 'Photochromique anti-reflets',
      lentille: 'Unifocal 1.56',
      verre: 'Traiter Anti-Lumière Bleu',
      dateLivraison: 'Le 08 décembre 2026',
      gerantName: 'MANGONÉ BITÉYE',
      sentAtLabel: 'Émise le 08/12/2026',
      status: 'Envoyée au client',
    },
    {
      id: 'definitive-example-ndiaye-prog',
      invoiceCategory: 'definitive',
      correctionType: 'progressif',
      proformaNumber: '19849',
      dateLabel: 'LE 09 DÉCEMBRE 2026',
      boutiqueAddress: 'PIKINE NORD EN FACE SAF BAR',
      lastName: 'NDIAYE',
      firstName: 'MAME IBRAHIMA MBARICK',
      phone: '77 000 00 02',
      frameName: 'Boss ronde écaille',
      odSphere: '+0,25',
      odCylinder: 'Plan',
      odAxis: '00',
      odPrice: 28000,
      ogSphere: '+0,50',
      ogCylinder: '-0,25',
      ogAxis: '160',
      ogPrice: 22000,
      additionValue: '+1,50',
      additionPrice: 25000,
      montureMontagePrice: 10000,
      dip: '65 mm',
      teinte: 'Photochromique + anti-reflet anti UV',
      lentille: '',
      verre: 'Traiter Anti-Lumière Bleu',
      dateLivraison: 'Le 09 décembre 2026',
      gerantName: 'MANGONÉ BITÉYE',
      sentAtLabel: 'Émise le 09/12/2026',
      status: 'Envoyée au client',
    },
  ]
}

export function loadSavedProformas(): ProformaInvoiceData[] {
  if (typeof window === 'undefined') return createInitialTeamInvoices()
  try {
    const raw = window.localStorage.getItem(STORAGE_LIST_KEY)
    if (!raw) return createInitialTeamInvoices()
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as ProformaInvoiceData[]
    }
  } catch {
    // fallback
  }
  return createInitialTeamInvoices()
}

export function saveProformasList(list: ProformaInvoiceData[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_LIST_KEY, JSON.stringify(list))
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveClientProforma(): ProformaInvoiceData {
  if (typeof window === 'undefined') return createDefaultClientProforma()
  try {
    const raw = window.localStorage.getItem(STORAGE_CLIENT_ACTIVE_KEY)
    if (!raw) return createDefaultClientProforma()
    const parsed = JSON.parse(raw) as ProformaInvoiceData
    if (parsed && parsed.proformaNumber) return parsed
  } catch {
    // fallback
  }
  return createDefaultClientProforma()
}

export function saveActiveClientProforma(proforma: ProformaInvoiceData) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_CLIENT_ACTIVE_KEY, JSON.stringify(proforma))
  } catch {
    // ignore
  }
}
