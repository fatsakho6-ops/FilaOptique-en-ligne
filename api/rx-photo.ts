import type { IncomingMessage, ServerResponse } from 'node:http'
import { hasPersistentStore, kvGetBinary } from './_lib/kvStore.js'
import { decryptRxBuffer, setSecureCors, verifyTeamRequest } from './_lib/teamAuth.js'

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    setSecureCors(req, res)
    res.statusCode = 204
    res.end()
    return
  }

  setSecureCors(req, res)

  // Accès strictement réservé à l'opticien et au gérant connectés
  const member = verifyTeamRequest(req)
  if (!member) {
    res.statusCode = 401
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'Accès non autorisé. Connectez-vous à l’espace équipe.' }))
    return
  }

  if (req.method !== 'GET') {
    res.statusCode = 405
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'Méthode non autorisée.' }))
    return
  }

  try {
    const reqUrl = new URL(req.url || '/', 'https://fila-optique-en-ligne.vercel.app')
    const id = (reqUrl.searchParams.get('id') || '').trim()
    if (!id || !/^rx-private\/[a-zA-Z0-9._-]+\.enc$/.test(id)) {
      res.statusCode = 400
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ error: 'Identifiant d’ordonnance invalide.' }))
      return
    }

    if (!hasPersistentStore()) {
      res.statusCode = 404
      res.end()
      return
    }

    const encryptedBuf = await kvGetBinary(id)
    if (!encryptedBuf) {
      res.statusCode = 404
      res.end()
      return
    }

    const decryptedBuf = decryptRxBuffer(encryptedBuf)

    res.statusCode = 200
    res.setHeader('Content-Type', 'image/jpeg')
    res.setHeader('Cache-Control', 'private, no-store, max-age=0')
    res.end(decryptedBuf)
  } catch {
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'Impossible de déchiffrer la photo de l’ordonnance.' }))
  }
}
