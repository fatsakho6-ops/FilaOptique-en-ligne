import { useEffect, useState } from 'react'
import { fetchAuthorizedRxPhotoBlobUrl } from '../../utils/boutiqueSync'

interface ProtectedRxImageProps {
  src: string
  alt: string
  className?: string
  onClick?: () => void
}

/**
 * Loads an AES-256-GCM encrypted prescription photo exclusively for authenticated team members
 * via the protected /api/rx-photo proxy (never exposes public image links).
 */
export function ProtectedRxImage({ src, alt, className, onClick }: ProtectedRxImageProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    let createdObjUrl: string | null = null
    setLoading(true)

    if (!src) {
      setResolvedUrl(null)
      setLoading(false)
      return
    }

    if (src.startsWith('data:image/') || src.startsWith('/assets/')) {
      setResolvedUrl(src)
      setLoading(false)
      return
    }

    void fetchAuthorizedRxPhotoBlobUrl(src).then((url) => {
      if (!active) {
        if (url && url.startsWith('blob:')) URL.revokeObjectURL(url)
        return
      }
      if (url && url.startsWith('blob:')) createdObjUrl = url
      setResolvedUrl(url)
      setLoading(false)
    })

    return () => {
      active = false
      if (createdObjUrl) URL.revokeObjectURL(createdObjUrl)
    }
  }, [src])

  if (loading) {
    return (
      <div className="flex h-[180px] w-full items-center justify-center rounded-[10px] bg-[#f8f9fa] font-sans text-[13px] text-[#49556e]">
        Déchiffrement sécurisé de l’ordonnance...
      </div>
    )
  }

  if (!resolvedUrl) {
    return (
      <div className="flex h-[140px] w-full items-center justify-center rounded-[10px] border border-dashed border-[#cbd5e1] bg-[#f8f9fa] px-4 text-center font-sans text-[13px] text-[#49556e]">
        Photo d’ordonnance protégée non disponible (demandez une nouvelle photo au client).
      </div>
    )
  }

  return <img src={resolvedUrl} alt={alt} className={className} onClick={onClick} />
}
