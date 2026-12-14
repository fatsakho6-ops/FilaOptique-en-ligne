/**
 * Notification automatique WhatsApp vers l'opticien Fila Optique.
 * Déclenchée côté serveur à chaque nouvelle commande, ordonnance ou demande de rappel.
 *
 * Fournisseurs pris en charge (dans l'ordre de priorité) :
 * 1. CallMeBot (100 % gratuit, activation en 30 s) :
 *      CALLMEBOT_PHONE=221772435822
 *      CALLMEBOT_APIKEY=1234567
 * 2. Meta WhatsApp Cloud API (officiel Business) :
 *      WHATSAPP_CLOUD_TOKEN=...
 *      WHATSAPP_PHONE_NUMBER_ID=...
 *      WHATSAPP_OPTICIAN_TO=221772435822
 * 3. Twilio WhatsApp :
 *      TWILIO_ACCOUNT_SID=...
 *      TWILIO_AUTH_TOKEN=...
 *      TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
 *      WHATSAPP_OPTICIAN_TO=221772435822
 */

function cleanPhone(raw: string): string {
  return raw.replace(/[^\d]/g, '')
}

export interface WhatsAppNotifyResult {
  sent: boolean
  provider: 'callmebot' | 'meta-cloud' | 'twilio' | 'none'
  error?: string
}

export async function sendOpticianWhatsApp(message: string): Promise<WhatsAppNotifyResult> {
  const callmebotKey = process.env.CALLMEBOT_APIKEY?.trim()
  const callmebotPhone = cleanPhone(
    process.env.CALLMEBOT_PHONE || process.env.WHATSAPP_OPTICIAN_TO || '221772435822',
  )

  if (callmebotKey && callmebotPhone) {
    try {
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
        callmebotPhone,
      )}&text=${encodeURIComponent(message)}&apikey=${encodeURIComponent(callmebotKey)}`
      const resp = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(4500),
      })
      if (resp.ok) {
        return { sent: true, provider: 'callmebot' }
      }
      return { sent: false, provider: 'callmebot', error: `HTTP ${resp.status}` }
    } catch (err) {
      return {
        sent: false,
        provider: 'callmebot',
        error: err instanceof Error ? err.message : 'Erreur CallMeBot',
      }
    }
  }

  const metaToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim()
  const metaPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
  const opticianTo = cleanPhone(process.env.WHATSAPP_OPTICIAN_TO || '221772435822')

  if (metaToken && metaPhoneId && opticianTo) {
    try {
      const resp = await fetch(`https://graph.facebook.com/v21.0/${metaPhoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${metaToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: opticianTo,
          type: 'text',
          text: { body: message },
        }),
        signal: AbortSignal.timeout(4500),
      })
      if (resp.ok) {
        return { sent: true, provider: 'meta-cloud' }
      }
      return { sent: false, provider: 'meta-cloud', error: `HTTP ${resp.status}` }
    } catch (err) {
      return {
        sent: false,
        provider: 'meta-cloud',
        error: err instanceof Error ? err.message : 'Erreur Meta Cloud',
      }
    }
  }

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim()
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim()
  const twilioFrom = process.env.TWILIO_WHATSAPP_FROM?.trim()

  if (twilioSid && twilioToken && twilioFrom && opticianTo) {
    try {
      const params = new URLSearchParams({
        From: twilioFrom.startsWith('whatsapp:') ? twilioFrom : `whatsapp:+${cleanPhone(twilioFrom)}`,
        To: `whatsapp:+${opticianTo}`,
        Body: message,
      })
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64')
      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
          signal: AbortSignal.timeout(4500),
        },
      )
      if (resp.ok) {
        return { sent: true, provider: 'twilio' }
      }
      return { sent: false, provider: 'twilio', error: `HTTP ${resp.status}` }
    } catch (err) {
      return {
        sent: false,
        provider: 'twilio',
        error: err instanceof Error ? err.message : 'Erreur Twilio',
      }
    }
  }

  return { sent: false, provider: 'none' }
}

function formatAmount(value: unknown): string {
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num) || num <= 0) return '—'
  return `${Math.round(num).toLocaleString('fr-FR')} FCFA`
}

export function buildOrderWhatsAppMessage(order: Record<string, unknown>): string {
  const id = String(order.id ?? 'FO-0000')
  const client = String(order.clientName ?? 'Client')
  const phone = String(order.phone ?? '—')
  const model = String(order.modelName ?? 'Monture')
  const reception = String(order.reception ?? 'Livraison')
  const address = String(order.address ?? order.cityShort ?? '')
  const payment = String(order.paymentMethodLabel ?? order.paymentBadge ?? '')
  const total = formatAmount(order.total)

  return [
    `🔔 NOUVELLE COMMANDE FILA OPTIQUE`,
    `Bon n° : ${id}`,
    `Client : ${client} (${phone})`,
    `Modèle : ${model}`,
    `Réception : ${reception}${address ? ` · ${address}` : ''}`,
    `Paiement : ${payment}`,
    `Total : ${total}`,
    `👉 Espace équipe : https://fila-optique-agent.vercel.app`,
  ].join('\n')
}

export function buildPrescriptionWhatsAppMessage(rx: Record<string, unknown>): string {
  const id = String(rx.orderId ?? rx.id ?? 'D-0000')
  const client = String(rx.clientName ?? 'Client')
  const phone = String(rx.phone ?? '—')
  const frame = String(rx.frameName ?? 'Monture à confirmer')

  return [
    `📋 NOUVELLE ORDONNANCE FILA OPTIQUE`,
    `Référence : ${id}`,
    `Client : ${client} (${phone})`,
    `Monture souhaitée : ${frame}`,
    `La photo sécurisée est prête à vérifier dans l’Espace équipe :`,
    `👉 https://fila-optique-agent.vercel.app`,
  ].join('\n')
}

export function buildCallbackWhatsAppMessage(cb: Record<string, unknown>): string {
  const client = String(cb.clientName ?? 'Client')
  const phone = String(cb.phone ?? '—')
  const reason = String(cb.reason ?? 'Demande de conseil')
  const slot = String(cb.slot ?? 'Dès que possible')

  return [
    `📞 DEMANDE DE RAPPEL FILA OPTIQUE`,
    `Client : ${client} (${phone})`,
    `Sujet : ${reason}`,
    `Créneau : ${slot}`,
    `👉 Espace équipe : https://fila-optique-agent.vercel.app`,
  ].join('\n')
}
