import { useState } from 'react'
import { WHATSAPP_URL } from '../data/accueilData'

/* ============================================================================
 * ÉCRAN 25 : Guide des verres (Figma 809:939)
 * ========================================================================== */
interface GuideDesVerresPageProps {
  onSeeModels: (lensFilter: 'Vue' | 'Photogray') => void
  onOpenCallback: () => void
  onNavigateHome: () => void
}

type LensOptionId = 'correcteurs' | 'blue-cut' | 'photogray'

const NEEDS = [
  'voir de loin, au soleil',
  'travailler sur écran (téléphone et ordinateur)',
  'lire de près et voir de loin',
]

export function GuideDesVerresPage({
  onSeeModels,
  onOpenCallback,
  onNavigateHome,
}: GuideDesVerresPageProps) {
  const [needIndex, setNeedIndex] = useState(0)
  const [selectedLens, setSelectedLens] = useState<LensOptionId>('correcteurs')

  const options: Array<{ id: LensOptionId; title: string; subtitle: string }> = [
    {
      id: 'correcteurs',
      title: 'Verres correcteurs',
      subtitle: 'Avec ordonnance - antireflet ou photogray - 25 000 FCFA',
    },
    {
      id: 'blue-cut',
      title: 'Blue cut',
      subtitle: 'Téléphone et ordinateur, moins de fatigue - 25 000 FCFA',
    },
    {
      id: 'photogray',
      title: 'Photogray',
      subtitle: 'Prêtes à porter, sans ordonnance - voir le catalogue',
    },
  ]

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[24px] px-[20px] py-[32px] md:px-[40px]">
      <nav className="flex flex-wrap items-center gap-2 font-sans text-[13px] text-[#49556e]">
        <button type="button" onClick={onNavigateHome} className="cursor-pointer hover:text-[#1b2a4a]">
          Accueil
        </button>
        <span>/</span>
        <span>Lunettes de vue</span>
        <span>/</span>
        <span className="text-[#1b2a4a]">Guide des verres</span>
      </nav>

      <div className="flex flex-col gap-[4px]">
        <p className="inline-flex w-fit items-center rounded-full border border-[#c5a059] bg-[#fbf7ee] px-[12px] py-[4px] font-sans text-[13px] font-semibold text-[#7a5c1e]">
          Étape 2 sur 3 - Type de verre
        </p>
        <h1 className="font-serif text-[38px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[48px]">
          Quel verre vous <span className="italic text-[#7a5c1e]">convient</span> ?
        </h1>
      </div>

      <div className="flex w-full flex-col items-start gap-[32px] lg:flex-row">
        <section className="flex w-full flex-col items-start gap-[16px] lg:w-[760px] lg:shrink-0">
          <div className="flex w-full items-center justify-between gap-4 rounded-[12px] border border-[#e2e8f0] bg-white px-[20px] py-[14px] font-sans text-[14px] font-semibold shadow-[0_4px_12px_rgba(27,42,74,0.06)]">
            <span className="text-[#1e293b]">Besoin : {NEEDS[needIndex]}</span>
            <button
              type="button"
              onClick={() => setNeedIndex((prev) => (prev + 1) % NEEDS.length)}
              className="cursor-pointer font-semibold text-[#7a5c1e] underline underline-offset-2 hover:text-[#1b2a4a]"
            >
              Modifier
            </button>
          </div>

          {options.map((opt) => {
            const active = selectedLens === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedLens(opt.id)}
                className={`flex w-full cursor-pointer items-center gap-[16px] rounded-[12px] px-[24px] py-[20px] text-left transition-all ${
                  active
                    ? 'border-2 border-[#1b2a4a] bg-[#eef2f6] text-[#1b2a4a] shadow-[0_4px_12px_rgba(27,42,74,0.08)]'
                    : 'border border-[#cbd5e1] bg-white text-[#1e293b] hover:border-[#1b2a4a]'
                }`}
              >
                <span
                  data-radio-ring="true"
                  data-radio-selected={active ? 'true' : 'false'}
                  aria-hidden="true"
                  className={`flex size-[20px] shrink-0 items-center justify-center rounded-full border-2 ${
                    active ? 'border-[#1b2a4a] bg-white' : 'border-[#64748b]'
                  }`}
                >
                  {active && (
                    <span
                      data-radio-dot="true"
                      className="size-[9px] rounded-full bg-[#1b2a4a]"
                    />
                  )}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-[4px]">
                  <span
                    className={`font-serif text-[24px] leading-[1.2] ${
                      active ? 'font-bold text-[#1b2a4a]' : 'font-semibold text-[#1e293b]'
                    }`}
                  >
                    {opt.title}
                  </span>
                  <span className="font-sans text-[15px] font-normal leading-[1.5] text-[#475569]">
                    {opt.subtitle}
                  </span>
                </span>
              </button>
            )
          })}

          <div className="w-full rounded-[12px] border border-[#cbd5e1] bg-[#e1e8e4] p-[20px]">
            <p className="font-sans text-[15px] leading-[1.5] text-[#1e293b]">
              Lunettes de vue : vous choisissez la monture, vous envoyez votre ordonnance et
              l’opticien vous envoie un devis.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSeeModels(selectedLens === 'photogray' ? 'Photogray' : 'Vue')}
            className="flex h-[48px] w-[240px] cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15.5px] font-semibold text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33]"
          >
            Voir les modèles
          </button>
        </section>

        <aside className="flex w-full min-w-0 flex-1 flex-col gap-[16px] rounded-[12px] border border-[#e2e8f0] bg-white p-[28px] shadow-[0_4px_12px_rgba(27,42,74,0.06)] sm:p-[32px]">
          <h2 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
            Vous <span className="italic text-[#7a5c1e]">hésitez</span> ?
          </h2>
          <p className="font-sans text-[15px] leading-[1.5] text-[#475569]">
            Un opticien vous rappelle gratuitement pour vous conseiller.
          </p>
          <button
            type="button"
            onClick={onOpenCallback}
            className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15.5px] font-semibold text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33]"
          >
            Être rappelé
          </button>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="flex h-[48px] w-full items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[24px] font-sans text-[15.5px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#eef2f6]"
          >
            Écrire sur WhatsApp
          </a>
        </aside>
      </div>
    </main>
  )
}

/* ============================================================================
 * ÉCRANS 26 & 27 : Être rappelé + Demande de rappel envoyée (Figma 809:1016 & 809:1095)
 * ========================================================================== */
interface EtreRappelePageProps {
  onContinueShopping: () => void
  onNavigateHome: () => void
  onSubmitCallback?: (payload: {
    fullName: string
    phone: string
    moment: 'Matin' | 'Après-midi' | 'Soir'
    question: string
  }) => void
}

type CallbackMoment = 'Matin' | 'Après-midi' | 'Soir'

export function EtreRappelePage({
  onContinueShopping,
  onNavigateHome,
  onSubmitCallback,
}: EtreRappelePageProps) {
  const [firstName, setFirstName] = useState('')
  const [phone, setPhone] = useState('')
  const [moment, setMoment] = useState<CallbackMoment>('Matin')
  const [question, setQuestion] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!firstName.trim()) {
      setError('Veuillez indiquer votre prénom.')
      return
    }
    if (phone.replace(/\D/g, '').length < 8) {
      setError('Veuillez indiquer un numéro de téléphone valide.')
      return
    }
    setError(null)
    onSubmitCallback?.({
      fullName: firstName.trim(),
      phone: phone.trim(),
      moment,
      question: question.trim(),
    })
    setSubmitted(true)
  }

  const momentPhrase =
    moment === 'Matin' ? 'ce matin' : moment === 'Après-midi' ? 'cet après-midi' : 'ce soir'

  if (submitted) {
    /* ÉCRAN 27 : Demande de rappel envoyée (Figma 809:1095) */
    return (
      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col items-center gap-[24px] px-[20px] py-[32px] md:px-[40px]">
        <nav className="flex w-full items-center gap-2 font-sans text-[13px] text-[#49556e]">
          <button type="button" onClick={onNavigateHome} className="cursor-pointer hover:text-[#1b2a4a]">
            Accueil
          </button>
          <span>/</span>
          <span>Aide</span>
          <span>/</span>
          <span className="text-[#1b2a4a]">Être rappelé</span>
        </nav>

        <section className="flex w-full max-w-[640px] flex-col items-center gap-[16px] rounded-[12px] bg-white p-[32px] text-center sm:p-[48px]">
          <div className="flex size-[72px] items-center justify-center rounded-full bg-[#e1e8e4] text-[#3d6b52]">
            <svg className="size-[34px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h1 className="font-serif text-[40px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[48px]">
            C’est noté, {firstName.trim()} !
          </h1>
          <p className="font-sans text-[16px] leading-[1.5] text-[#49556e]">
            Un opticien vous appelle {momentPhrase} au {phone.trim()}.
          </p>
          <div className="mt-2 grid w-full grid-cols-1 gap-[16px] sm:grid-cols-2">
            <button
              type="button"
              onClick={onContinueShopping}
              className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[16px] font-bold text-white drop-shadow-[0px_4px_6px_rgba(27,42,74,0.18)] transition-colors hover:bg-[#24375f]"
            >
              Continuer mes achats
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[24px] font-sans text-[16px] font-bold text-[#1b2a4a] transition-colors hover:bg-[#f8f9fa]"
            >
              Retour à l’accueil
            </button>
          </div>
        </section>
      </main>
    )
  }

  /* ÉCRAN 26 : Être rappelé (Figma 809:1016) */
  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-[24px] px-[20px] py-[32px] md:px-[40px]">
      <nav className="flex items-center gap-2 font-sans text-[13px] text-[#49556e]">
        <button type="button" onClick={onNavigateHome} className="cursor-pointer hover:text-[#1b2a4a]">
          Accueil
        </button>
        <span>/</span>
        <span>Aide</span>
        <span>/</span>
        <span className="text-[#1b2a4a]">Être rappelé</span>
      </nav>

      <div className="flex w-full flex-col items-start gap-[32px] lg:flex-row">
        <form
          onSubmit={handleSubmit}
          className="flex w-full flex-col gap-[20px] rounded-[12px] bg-white p-[24px] sm:p-[32px] lg:w-[760px] lg:shrink-0"
        >
          <h1 className="font-serif text-[38px] font-bold leading-[1.1] text-[#1b2a4a] sm:text-[48px]">
            Être <span className="italic text-[#8e6e30]">rappelé</span>
          </h1>
          <p className="font-sans text-[16px] leading-[1.5] text-[#49556e]">
            Un opticien de Fila Optique vous rappelle pour vous conseiller. C’est gratuit.
          </p>

          <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
            <label className="flex flex-col gap-[6px]">
              <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">Prénom</span>
              <input
                type="text"
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value)
                  setError(null)
                }}
                placeholder="Sita"
                className="h-[48px] rounded-[8px] border border-[#d1d4db] bg-white px-[14px] font-sans text-[16px] text-[#1b2a4a] focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-[6px]">
              <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">Téléphone</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value)
                  setError(null)
                }}
                placeholder="77 000 00 00"
                className="h-[48px] rounded-[8px] border border-[#d1d4db] bg-white px-[14px] font-sans text-[16px] text-[#1b2a4a] focus:border-[#1b2a4a] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-col gap-[10px]">
            <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
              Quand voulez-vous être rappelé ?
            </span>
            <div className="flex flex-wrap gap-[12px]">
              {(['Matin', 'Après-midi', 'Soir'] as const).map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setMoment(slot)}
                  className={`cursor-pointer rounded-[12px] px-[20px] py-[10px] font-sans text-[14px] transition-all ${
                    moment === slot
                      ? 'border-2 border-[#1b2a4a] bg-[#eef2f6] font-bold text-[#1b2a4a]'
                      : 'border border-[#cbd5e1] bg-white font-semibold text-[#1e293b] hover:border-[#1b2a4a]'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-[6px]">
            <span className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
              Votre question (facultatif)
            </span>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Quel verre pour lire mes dossiers au cabinet ?"
              className="h-[48px] rounded-[8px] border border-[#d1d4db] bg-white px-[14px] font-sans text-[16px] text-[#1b2a4a] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>

          <p className="font-sans text-[13px] text-[#49556e]">
            Nous vous rappelons dans la journée.
          </p>

          {error && (
            <p className="rounded-[10px] bg-[#f3ecde] px-4 py-2.5 font-sans text-[13px] font-semibold text-[#7c5c1f]">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2">
            <button
              type="submit"
              className="flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#1b2a4a] px-[24px] font-sans text-[15.5px] font-semibold text-white shadow-[0_4px_12px_rgba(27,42,74,0.16)] transition-colors hover:bg-[#111c33]"
            >
              Être rappelé
            </button>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noreferrer"
              className="flex h-[48px] w-full items-center justify-center rounded-[12px] border-[1.5px] border-[#1b2a4a] bg-white px-[24px] font-sans text-[15.5px] font-semibold text-[#1b2a4a] transition-colors hover:bg-[#eef2f6]"
            >
              Écrire sur WhatsApp
            </a>
          </div>
        </form>

        <aside className="flex w-full min-w-0 flex-1 flex-col gap-[12px] rounded-[12px] bg-[#e1e8e4] p-[28px] sm:p-[32px]">
          <h2 className="font-serif text-[32px] font-bold leading-[1.15] text-[#1b2a4a]">
            Fila Optique
          </h2>
          <p className="font-sans text-[16px] text-[#1b2a4a]">Pikine, en face Saf Bar</p>
          <p className="font-sans text-[14px] font-semibold text-[#1b2a4a]">
            77 243 58 22 - 77 920 97 97
          </p>
          <p className="font-sans text-[13px] text-[#49556e]">Ouvert de 9 h à 20 h</p>
        </aside>
      </div>
    </main>
  )
}
