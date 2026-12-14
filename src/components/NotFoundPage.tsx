import { BoutonPrimaire, BoutonSecondaire, SignatureFilDor } from './DesignPrimitives'

interface NotFoundPageProps {
  path: string
  onNavigateHome: () => void
  onOpenCatalog: () => void
  onOpenTryOn: () => void
}

export function NotFoundPage({
  path,
  onNavigateHome,
  onOpenCatalog,
  onOpenTryOn,
}: NotFoundPageProps) {
  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col items-center justify-center px-[20px] py-[56px] md:px-[40px]">
      <section className="flex w-full max-w-[640px] flex-col items-center gap-[18px] rounded-[20px] border border-[#e2e8f0] bg-white p-[32px] text-center shadow-[0_8px_28px_rgba(27,42,74,0.06)] sm:p-[44px]">
        <SignatureFilDor />
        <span className="inline-flex items-center rounded-full border border-[#c5a059] bg-[#fbf7ee] px-[14px] py-[4px] font-sans text-[12.5px] font-bold tracking-[0.06em] text-[#7a5c1e] uppercase">
          Erreur 404
        </span>
        <h1 className="font-serif text-[36px] font-bold leading-[1.12] text-[#1b2a4a] sm:text-[44px]">
          Page <span className="italic text-[#8e6e30]">introuvable</span>
        </h1>
        <p className="max-w-[480px] font-sans text-[15px] leading-[1.6] text-[#475569]">
          L’adresse <code className="rounded bg-[#f1f5f9] px-[6px] py-[2px] text-[13.5px] text-[#1b2a4a]">{path}</code> ne
          correspond à aucune page de la boutique Fila Optique.
        </p>

        <div className="mt-[8px] flex w-full flex-col justify-center gap-[12px] sm:flex-row">
          <BoutonPrimaire onClick={onNavigateHome} className="w-full sm:w-auto">
            Retour à l’accueil
          </BoutonPrimaire>
          <BoutonSecondaire onClick={onOpenCatalog} className="w-full sm:w-auto">
            Voir le catalogue
          </BoutonSecondaire>
        </div>

        <button
          type="button"
          onClick={onOpenTryOn}
          className="mt-[4px] cursor-pointer font-sans text-[13.5px] font-semibold text-[#7a5c1e] underline underline-offset-4 hover:text-[#1b2a4a]"
        >
          Ou essayer nos montures avec votre photo →
        </button>
      </section>
    </main>
  )
}
