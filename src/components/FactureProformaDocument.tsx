import {
  formatProformaAmount,
  getProformaTotal,
  type ProformaInvoiceData,
} from '../data/proformaTypes'

interface FactureProformaDocumentProps {
  proforma: ProformaInvoiceData
  compact?: boolean
}

/**
 * Gabarit officiel des factures Fila Optique (Pikine Nord, en face SAF Bar) :
 * - Facture Proforma (Simple ou Progressive)
 * - Facture Définitive (Simple ou Progressive avec ligne Addition)
 * Fidèle aux modèles papier officiels utilisés par le gérant Mangoné Bitéye.
 */
export function FactureProformaDocument({
  proforma,
  compact = false,
}: FactureProformaDocumentProps) {
  const total = getProformaTotal(proforma)
  const isDefinitive = proforma.invoiceCategory === 'definitive'
  const isProgressive = proforma.correctionType === 'progressif'

  return (
    <article
      data-studio-photo="true"
      data-proforma-sheet="true"
      className={`fila-proforma-print w-full rounded-[10px] border border-[#cbd5e1] bg-white text-[#111111] shadow-[0_10px_30px_rgba(27,42,74,0.08)] ${
        compact
          ? 'px-[22px] py-[24px] sm:px-[30px] sm:py-[28px]'
          : 'px-[24px] py-[28px] sm:px-[48px] sm:py-[42px]'
      }`}
      style={{ fontFamily: '"Times New Roman", Georgia, Cambria, serif' }}
    >
      {/* Filet supérieur sobre comme sur l'en-tête papier */}
      <div className="mb-[20px] h-[1px] w-full bg-[#9ca3af]" />

      {/* En-tête : Bloc logo & NINEA à gauche, Date / Type & N° Facture / Adresse à droite */}
      <div className="flex flex-col justify-between gap-[18px] sm:flex-row sm:items-start">
        <div className="flex w-fit flex-col items-center rounded-[4px] border border-[#d1d5db] bg-gradient-to-b from-[#e9ecef] via-[#f8f9fa] to-[#dfe4ea] px-[14px] py-[10px] text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
          <img
            src="/assets/logo-fila-optique.png"
            alt="Fila Optique"
            className="h-[44px] w-auto object-contain"
          />
          <p className="mt-[4px] font-sans text-[9.5px] font-semibold leading-[1.3] text-[#111827]">
            Adresse pikine saf bar, Dakar, Sénégal
          </p>
          <p className="font-sans text-[9.5px] font-bold leading-[1.3] text-[#111827]">
            +221 77 243 58 22 / +221 77 920 97 97
          </p>
          <p className="font-sans text-[9.5px] font-bold leading-[1.3] text-[#111827]">
            N.I.N.E.A: 010039510
          </p>
        </div>

        <div className="flex flex-col items-start gap-[8px] sm:items-end sm:pt-[18px] sm:text-right">
          <p className="text-[16px] font-bold tracking-[0.02em] text-[#111111] uppercase sm:text-[17px]">
            {proforma.dateLabel}
          </p>
          <p className="text-[16px] text-[#111111] sm:text-[18px]">
            <span className="font-bold underline underline-offset-4">
              {isDefinitive ? 'Facture définitive :' : 'Facture Proforma :'}
            </span>{' '}
            <span className="font-normal">N {proforma.proformaNumber}</span>
          </p>
          <p className="text-[14px] text-[#111111] sm:text-[15px]">
            <span className="font-bold underline underline-offset-4">Adresse:</span>{' '}
            <span className="font-bold uppercase">{proforma.boutiqueAddress}</span>
          </p>
        </div>
      </div>

      {/* Titre centré souligné : Simple ou Progressif */}
      <h2 className="mt-[22px] text-center text-[17px] font-bold text-[#111111] underline underline-offset-4 sm:text-[19px]">
        {isProgressive ? 'Commande de correcteur Progressif:' : 'Commande de correcteur :'}
      </h2>

      {/* Identité patient : Nom / Prénom */}
      <div className="mt-[16px] space-y-[8px] text-[16px] text-[#111111] sm:text-[18px]">
        <p>
          <span className="font-bold underline underline-offset-4">Nom:</span>{' '}
          <span className="ml-[10px] font-bold uppercase tracking-[0.02em]">
            {proforma.lastName || '—'}
          </span>
        </p>
        <p>
          <span className="font-bold underline underline-offset-4">Prénom :</span>{' '}
          <span className="ml-[6px] font-bold uppercase tracking-[0.02em]">
            {proforma.firstName || '—'}
          </span>
        </p>
      </div>

      {/* Tableau optique officiel exact (avec ligne Addition si Progressif) */}
      <div className="mt-[18px] w-full overflow-x-auto">
        <table className="w-full min-w-[460px] border-collapse border border-[#374151] text-left text-[14.5px] text-[#111111] sm:text-[15.5px]">
          <thead>
            <tr>
              <th
                rowSpan={2}
                className="w-[26%] border border-[#374151] px-[10px] py-[7px] font-normal"
              />
              <th
                rowSpan={2}
                className="w-[22%] border border-[#374151] px-[10px] py-[7px] align-top font-normal"
              >
                Sphère
              </th>
              <th
                colSpan={2}
                className="w-[26%] border border-[#374151] px-[10px] py-[6px] font-normal"
              >
                Cylindre
              </th>
              <th
                rowSpan={2}
                className="w-[26%] border border-[#374151] px-[10px] py-[7px] align-top font-normal"
              >
                Prix unitaire
              </th>
            </tr>
            <tr>
              <th className="w-[14%] border border-[#374151] px-[10px] py-[5px] font-normal">
                Degré
              </th>
              <th className="w-[12%] border border-[#374151] px-[10px] py-[5px] font-normal">
                axe
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-[#374151] px-[10px] py-[7px]">Œil droit</td>
              <td className="border border-[#374151] px-[10px] py-[7px]">
                {proforma.odSphere || '—'}
              </td>
              <td className="border border-[#374151] px-[10px] py-[7px]">
                {proforma.odCylinder || '—'}
              </td>
              <td className="border border-[#374151] px-[10px] py-[7px]">
                {proforma.odAxis || '—'}
              </td>
              <td className="border border-[#374151] px-[10px] py-[7px]">
                {formatProformaAmount(proforma.odPrice)}
              </td>
            </tr>
            <tr>
              <td className="border border-[#374151] px-[10px] py-[7px]">Œil gauche</td>
              <td className="border border-[#374151] px-[10px] py-[7px]">
                {proforma.ogSphere || '—'}
              </td>
              <td className="border border-[#374151] px-[10px] py-[7px]">
                {proforma.ogCylinder || '—'}
              </td>
              <td className="border border-[#374151] px-[10px] py-[7px]">
                {proforma.ogAxis || '—'}
              </td>
              <td className="border border-[#374151] px-[10px] py-[7px]">
                {formatProformaAmount(proforma.ogPrice)}
              </td>
            </tr>

            {/* Ligne Addition uniquement pour Correcteur Progressif */}
            {isProgressive && (
              <tr>
                <td className="border border-[#374151] px-[10px] py-[7px]">Addition</td>
                <td
                  colSpan={3}
                  className="border border-[#374151] px-[10px] py-[7px] text-center"
                >
                  {proforma.additionValue || '+1,50'}
                </td>
                <td className="border border-[#374151] px-[10px] py-[7px]">
                  {formatProformaAmount(proforma.additionPrice)}
                </td>
              </tr>
            )}

            <tr>
              <td colSpan={4} className="border border-[#374151] px-[10px] py-[7px]">
                Monture + Montage
                {proforma.frameName ? (
                  <span className="ml-[6px] text-[13.5px] text-[#374151]">
                    ({proforma.frameName})
                  </span>
                ) : null}
              </td>
              <td className="border border-[#374151] px-[10px] py-[7px]">
                {formatProformaAmount(proforma.montureMontagePrice)}
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="border border-[#374151] px-[10px] py-[8px] font-bold">
                {isProgressive ? 'TOTAL GÉNÉRAL' : 'Total général'}
              </td>
              <td className="border border-[#374151] px-[10px] py-[8px] font-bold">
                {formatProformaAmount(total)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Lignes techniques officielles */}
      <div className="mt-[22px] space-y-[10px] text-[15.5px] leading-[1.45] text-[#111111] sm:text-[16.5px]">
        <p>
          <span className="font-bold underline underline-offset-4">
            {isProgressive ? 'DIP:' : 'Dip:'}
          </span>{' '}
          <span className="ml-[4px] font-bold">{proforma.dip || '64 mm'}</span>
        </p>
        <p>
          <span className="font-bold underline underline-offset-4">Teinte:</span>{' '}
          <span className="ml-[4px]">{proforma.teinte || 'Photochromique anti-reflets'}</span>
        </p>
        {(!isProgressive || proforma.lentille.trim() !== '') && (
          <p>
            <span className="font-bold underline underline-offset-4">Lentille:</span>{' '}
            <span className="ml-[4px]">{proforma.lentille || 'Unifocal 1.56'}</span>
          </p>
        )}
        <p>
          <span className="font-bold underline underline-offset-4">Verre:</span>{' '}
          <span className="ml-[4px]">{proforma.verre || 'Traiter Anti-Lumière Bleu'}</span>
        </p>
        <p>
          <span className="font-bold underline underline-offset-4">Date de livraison:</span>{' '}
          <span className="ml-[6px]">{proforma.dateLivraison || 'Maximum 05 jours'}</span>
        </p>
      </div>

      {/* Signature & Cachet officiel de la boutique en bas à droite sous le nom du gérant */}
      <div className="mt-[30px] flex flex-col items-end gap-[8px] text-[15.5px] text-[#111111] sm:text-[17px]">
        <p>
          <span className="font-bold underline underline-offset-4">Le Gérant:</span>{' '}
          <span className="ml-[8px] uppercase tracking-[0.02em]">
            {proforma.gerantName || 'MANGONÉ BITÉYE'}
          </span>
        </p>
        <img
          src="/assets/cachet-fila-optique.png"
          alt="Cachet officiel et signature — Fila Optique Mangoné Bitéye"
          className="pointer-events-none mr-[4px] h-auto w-[190px] object-contain opacity-95 select-none sm:w-[215px]"
          style={{ mixBlendMode: 'multiply' }}
        />
      </div>
    </article>
  )
}
