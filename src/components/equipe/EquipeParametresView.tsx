import { useEffect, useState } from 'react'
import {
  addTeamMemberServer,
  changeTeamPasswordServer,
  DEFAULT_SALES_RULES,
  DEFAULT_SHOP_INFO,
  fetchTeamShopSettings,
  formatSenegalPhoneDisplay,
  removeTeamMemberServer,
  saveSalesRulesServer,
  saveShopInfoServer,
  type SalesRulesSettings,
  type ShopInfoSettings,
  type TeamSettingsMember,
} from '../../utils/shopSettings'
import {
  getDetailedPushStatus,
  subscribeTeamWebPush,
  unsubscribeTeamWebPush,
  type PushStatusKind,
} from '../../utils/webPushClient'
import { IconBell } from './EquipeIcons'

interface EquipeParametresViewProps {
  currentMember: TeamSettingsMember | null
  unreadNotificationsCount: number
  onOpenNotifications: () => void
  onPushStatusChanged: (active: boolean) => void
  onShowToast: (message: string, icon?: 'check' | 'message') => void
}

export function EquipeParametresView({
  currentMember,
  unreadNotificationsCount,
  onOpenNotifications,
  onPushStatusChanged,
  onShowToast,
}: EquipeParametresViewProps) {
  const [loading, setLoading] = useState(true)
  const [pushStatus, setPushStatus] = useState<PushStatusKind>('inactive')
  const [pushBusy, setPushBusy] = useState(false)
  const [pushError, setPushError] = useState<string | null>(null)

  // Infos boutique
  const [shopInfo, setShopInfo] = useState<ShopInfoSettings>(DEFAULT_SHOP_INFO)
  const [savingShop, setSavingShop] = useState(false)

  // Règles de vente
  const [salesRules, setSalesRules] = useState<SalesRulesSettings>(DEFAULT_SALES_RULES)
  const [savingSales, setSavingSales] = useState(false)

  // Mon compte (changement mot de passe)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  // Équipe (réservé au gérant)
  const [isManager, setIsManager] = useState<boolean>(() =>
    Boolean(
      currentMember?.isManager ||
        currentMember?.id === 'gerant-magnone' ||
        /g[eé]rant/i.test(currentMember?.role || ''),
    ),
  )
  const [teamMembers, setTeamMembers] = useState<TeamSettingsMember[]>([])
  const [newMemberName, setNewMemberName] = useState('')
  const [newMemberRole, setNewMemberRole] = useState('Opticien adjoint')
  const [newMemberPhone, setNewMemberPhone] = useState('')
  const [newMemberPassword, setNewMemberPassword] = useState('')
  const [memberBusy, setMemberBusy] = useState(false)
  const [memberError, setMemberError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void Promise.all([fetchTeamShopSettings(), getDetailedPushStatus()]).then(
      ([serverSettings, status]) => {
        if (!active) return
        if (serverSettings) {
          setShopInfo(serverSettings.shopInfo)
          setSalesRules(serverSettings.salesRules)
          setIsManager(Boolean(serverSettings.currentMember?.isManager))
          setTeamMembers(serverSettings.teamMembers)
        }
        setPushStatus(status)
        onPushStatusChanged(status === 'active')
        setLoading(false)
      },
    )
    return () => {
      active = false
    }
  }, [onPushStatusChanged])

  const handleTogglePush = async () => {
    if (pushBusy) return
    setPushError(null)
    setPushBusy(true)
    if (pushStatus === 'active') {
      const ok = await unsubscribeTeamWebPush()
      setPushBusy(false)
      if (ok) {
        setPushStatus('inactive')
        onPushStatusChanged(false)
        onShowToast('Notifications coupées sur cet appareil.', 'check')
      }
      return
    }

    const res = await subscribeTeamWebPush()
    const nextStatus = await getDetailedPushStatus()
    setPushStatus(nextStatus)
    setPushBusy(false)
    if (res.ok) {
      onPushStatusChanged(true)
      onShowToast('Notifications activées sur ce téléphone.', 'check')
    } else {
      onPushStatusChanged(false)
      setPushError(res.message)
    }
  }

  const handleSaveShopInfo = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingShop(true)
    const res = await saveShopInfoServer(shopInfo)
    setSavingShop(false)
    if (res.ok) {
      setShopInfo(res.data.shopInfo)
      onShowToast('Infos de la boutique enregistrées et mises à jour sur le site client.', 'check')
    } else {
      onShowToast(res.error, 'message')
    }
  }

  const handleSaveSalesRules = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingSales(true)
    const res = await saveSalesRulesServer(salesRules)
    setSavingSales(false)
    if (res.ok) {
      setSalesRules(res.data.salesRules)
      onShowToast('Règles de vente enregistrées côté serveur.', 'check')
    } else {
      onShowToast(res.error, 'message')
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError(null)
    if (newPassword.trim().length < 6) {
      setPasswordError('Le nouveau mot de passe doit contenir au moins 6 caractères.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('La confirmation ne correspond pas au nouveau mot de passe.')
      return
    }
    setSavingPassword(true)
    const res = await changeTeamPasswordServer(currentPassword, newPassword)
    setSavingPassword(false)
    if (res.ok) {
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      onShowToast('Votre mot de passe a été modifié.', 'check')
    } else {
      setPasswordError(res.error)
    }
  }

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault()
    setMemberError(null)
    setMemberBusy(true)
    const res = await addTeamMemberServer({
      name: newMemberName,
      role: newMemberRole,
      phone: newMemberPhone,
      password: newMemberPassword,
    })
    setMemberBusy(false)
    if (res.ok) {
      setTeamMembers(res.data.teamMembers)
      setNewMemberName('')
      setNewMemberRole('Opticien adjoint')
      setNewMemberPhone('')
      setNewMemberPassword('')
      onShowToast('Nouveau membre ajouté à l\'équipe.', 'check')
    } else {
      setMemberError(res.error)
    }
  }

  const handleRemoveMember = async (member: TeamSettingsMember) => {
    if (!window.confirm(`Retirer ${member.name} de l'équipe Fila Optique ?`)) return
    setMemberError(null)
    setMemberBusy(true)
    const res = await removeTeamMemberServer(member.id)
    setMemberBusy(false)
    if (res.ok) {
      setTeamMembers(res.data.teamMembers)
      onShowToast(`${member.name} retiré de l'équipe.`, 'check')
    } else {
      setMemberError(res.error)
    }
  }

  const pushBadge =
    pushStatus === 'active'
      ? { label: 'Activées', cls: 'bg-[#e1e8e4] text-[#14532d] border-[#86efac]' }
      : pushStatus === 'denied'
        ? { label: 'Refusées', cls: 'bg-red-50 text-red-700 border-red-200' }
        : pushStatus === 'unsupported'
          ? { label: 'Non prises en charge', cls: 'bg-slate-100 text-slate-600 border-slate-200' }
          : { label: 'Désactivées', cls: 'bg-[#fbf7ee] text-[#7a5c1e] border-[#c5a059]' }

  return (
    <div className="space-y-[24px]">
      {/* En-tête */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[32px] font-bold leading-[1.12] text-[#1b2a4a]">
            Paramètres
          </h1>
          <p className="mt-[4px] font-sans text-[14.5px] text-[#49556e]">
            Notifications, sécurité du compte, informations de la boutique et gestion de l'équipe.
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

      {loading && (
        <div className="rounded-[14px] border border-[#e2e8f0] bg-white p-[24px] font-sans text-[14px] text-[#475569]">
          Chargement des paramètres serveur...
        </div>
      )}

      {/* 1. NOTIFICATIONS SUR CE TÉLÉPHONE */}
      <section className="rounded-[16px] border border-[#e2e8f0] bg-white p-[20px] shadow-[0_4px_12px_rgba(27,42,74,0.05)] sm:p-[24px]">
        <div className="flex flex-wrap items-center justify-between gap-[14px]">
          <div className="min-w-0 flex-1 space-y-[4px]">
            <div className="flex flex-wrap items-center gap-[10px]">
              <h2 className="font-serif text-[22px] font-bold text-[#1b2a4a]">Notifications</h2>
              <span
                className={`inline-flex items-center rounded-full border px-[10px] py-[2px] font-sans text-[12px] font-semibold ${pushBadge.cls}`}
              >
                {pushBadge.label}
              </span>
            </div>
            <p className="font-sans text-[13.5px] text-[#475569]">
              Activez ou coupez les alertes de nouvelles commandes, ordonnances et avances sur ce
              téléphone.
            </p>
          </div>

          {/* Interrupteur accessible */}
          <button
            type="button"
            role="switch"
            aria-checked={pushStatus === 'active'}
            aria-label="Activer ou couper les notifications sur ce téléphone"
            disabled={pushBusy || pushStatus === 'unsupported'}
            onClick={() => void handleTogglePush()}
            className={`relative inline-flex h-[32px] w-[58px] shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              pushStatus === 'active' ? 'bg-[#1b2a4a]' : 'bg-[#cbd5e1]'
            }`}
          >
            <span
              className={`inline-block size-[24px] transform rounded-full bg-white shadow transition-transform ${
                pushStatus === 'active' ? 'translate-x-[30px]' : 'translate-x-[4px]'
              }`}
            />
          </button>
        </div>

        {pushError && (
          <p className="mt-[12px] rounded-[10px] bg-red-50 px-[12px] py-[9px] font-sans text-[13px] font-medium text-red-700">
            {pushError}
          </p>
        )}

        <div className="mt-[14px] rounded-[10px] border border-[#c5a059]/60 bg-[#fbf7ee] px-[14px] py-[10px] font-sans text-[13px] leading-[1.45] text-[#7a5c1e]">
          <strong>Aide iPhone :</strong> Ajoutez le site à l'écran d'accueil (bouton Partager puis
          « Sur l'écran d'accueil ») pour recevoir les notifications push.
        </div>
      </section>

      {/* 2. INFOS DE LA BOUTIQUE (répercutées automatiquement sur le site client) */}
      <form
        onSubmit={(e) => void handleSaveShopInfo(e)}
        className="rounded-[16px] border border-[#e2e8f0] bg-white p-[20px] shadow-[0_4px_12px_rgba(27,42,74,0.05)] sm:p-[24px]"
      >
        <div className="mb-[16px]">
          <h2 className="font-serif text-[22px] font-bold text-[#1b2a4a]">Infos de la boutique</h2>
          <p className="mt-[2px] font-sans text-[13.5px] text-[#475569]">
            Ces informations s'affichent automatiquement sur le site client (en-tête, pied de page,
            fiche boutique et bouton WhatsApp).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-[14px] md:grid-cols-2">
          <label className="block space-y-[5px] md:col-span-2">
            <span className="font-sans text-[13px] font-semibold text-[#1b2a4a]">Adresse</span>
            <input
              type="text"
              value={shopInfo.address}
              onChange={(e) => setShopInfo((prev) => ({ ...prev, address: e.target.value }))}
              className="h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[14px] font-sans text-[14.5px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>

          <label className="block space-y-[5px]">
            <span className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
              Téléphone mobile (principal)
            </span>
            <input
              type="tel"
              value={shopInfo.phonePrimary}
              onChange={(e) => setShopInfo((prev) => ({ ...prev, phonePrimary: e.target.value }))}
              placeholder="77 243 58 22"
              className="h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[14px] font-sans text-[14.5px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>

          <label className="block space-y-[5px]">
            <span className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
              Téléphone fixe / boutique
            </span>
            <input
              type="tel"
              value={shopInfo.phoneSecondary}
              onChange={(e) => setShopInfo((prev) => ({ ...prev, phoneSecondary: e.target.value }))}
              placeholder="33 834 60 90"
              className="h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[14px] font-sans text-[14.5px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>

          <label className="block space-y-[5px]">
            <span className="font-sans text-[13px] font-semibold text-[#1b2a4a]">Horaires</span>
            <input
              type="text"
              value={shopInfo.hours}
              onChange={(e) => setShopInfo((prev) => ({ ...prev, hours: e.target.value }))}
              placeholder="Lun - Sam - 9 h 00 - 20 h 00"
              className="h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[14px] font-sans text-[14.5px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>

          <label className="block space-y-[5px]">
            <span className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
              Lien WhatsApp
            </span>
            <input
              type="url"
              value={shopInfo.whatsappUrl}
              onChange={(e) => setShopInfo((prev) => ({ ...prev, whatsappUrl: e.target.value }))}
              placeholder="https://wa.me/221772435822"
              className="h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[14px] font-sans text-[14.5px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>
        </div>

        <div className="mt-[16px] flex justify-end">
          <button
            type="submit"
            disabled={savingShop}
            className="h-[44px] cursor-pointer rounded-[12px] bg-[#1b2a4a] px-[22px] font-sans text-[14px] font-semibold text-white transition-colors hover:bg-[#111c33] disabled:opacity-60"
          >
            {savingShop ? 'Enregistrement...' : 'Enregistrer les infos boutique'}
          </button>
        </div>
      </form>

      {/* 3. RÈGLES DE VENTE */}
      <form
        onSubmit={(e) => void handleSaveSalesRules(e)}
        className="rounded-[16px] border border-[#e2e8f0] bg-white p-[20px] shadow-[0_4px_12px_rgba(27,42,74,0.05)] sm:p-[24px]"
      >
        <div className="mb-[16px]">
          <h2 className="font-serif text-[22px] font-bold text-[#1b2a4a]">Règles de vente</h2>
          <p className="mt-[2px] font-sans text-[13.5px] text-[#475569]">
            Montant de l'avance verres, tarif de livraison payé au livreur et message de délai
            affiché aux clients.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-[14px] md:grid-cols-2">
          <label className="block space-y-[5px]">
            <span className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
              Montant de l'avance (FCFA)
            </span>
            <input
              type="number"
              min={0}
              step={500}
              value={salesRules.advanceAmount}
              onChange={(e) =>
                setSalesRules((prev) => ({
                  ...prev,
                  advanceAmount: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[14px] font-sans text-[14.5px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>

          <label className="block space-y-[5px]">
            <span className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
              Prix de la livraison (FCFA - payés au livreur)
            </span>
            <input
              type="number"
              min={0}
              step={500}
              value={salesRules.deliveryFee}
              onChange={(e) =>
                setSalesRules((prev) => ({
                  ...prev,
                  deliveryFee: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[14px] font-sans text-[14.5px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>

          <label className="block space-y-[5px] md:col-span-2">
            <span className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
              Texte sur le délai
            </span>
            <input
              type="text"
              value={salesRules.delayText}
              onChange={(e) => setSalesRules((prev) => ({ ...prev, delayText: e.target.value }))}
              placeholder="Le délai dépend de la commande"
              className="h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[14px] font-sans text-[14.5px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>
        </div>

        <div className="mt-[16px] flex justify-end">
          <button
            type="submit"
            disabled={savingSales}
            className="h-[44px] cursor-pointer rounded-[12px] bg-[#1b2a4a] px-[22px] font-sans text-[14px] font-semibold text-white transition-colors hover:bg-[#111c33] disabled:opacity-60"
          >
            {savingSales ? 'Enregistrement...' : 'Enregistrer les règles de vente'}
          </button>
        </div>
      </form>

      {/* 4. MON COMPTE (changer son mot de passe) */}
      <form
        onSubmit={(e) => void handleChangePassword(e)}
        className="rounded-[16px] border border-[#e2e8f0] bg-white p-[20px] shadow-[0_4px_12px_rgba(27,42,74,0.05)] sm:p-[24px]"
      >
        <div className="mb-[16px]">
          <h2 className="font-serif text-[22px] font-bold text-[#1b2a4a]">Mon compte</h2>
          <p className="mt-[2px] font-sans text-[13.5px] text-[#475569]">
            Connecté en tant que <strong>{currentMember?.name || 'Équipe'}</strong> (
            {currentMember?.role || 'Opticien'}) -{' '}
            {formatSenegalPhoneDisplay(currentMember?.phone || '')}.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-[14px] md:grid-cols-3">
          <label className="block space-y-[5px]">
            <span className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
              Mot de passe actuel
            </span>
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[14px] font-sans text-[14.5px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>

          <label className="block space-y-[5px]">
            <span className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
              Nouveau mot de passe
            </span>
            <input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min. 6 caractères"
              className="h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[14px] font-sans text-[14.5px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>

          <label className="block space-y-[5px]">
            <span className="font-sans text-[13px] font-semibold text-[#1b2a4a]">
              Confirmer le mot de passe
            </span>
            <input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-[44px] w-full rounded-[10px] border border-[#cbd5e1] bg-white px-[14px] font-sans text-[14.5px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
            />
          </label>
        </div>

        {passwordError && (
          <p className="mt-[12px] rounded-[10px] bg-red-50 px-[12px] py-[9px] font-sans text-[13px] font-medium text-red-700">
            {passwordError}
          </p>
        )}

        <div className="mt-[16px] flex justify-end">
          <button
            type="submit"
            disabled={savingPassword}
            className="h-[44px] cursor-pointer rounded-[12px] bg-[#1b2a4a] px-[22px] font-sans text-[14px] font-semibold text-white transition-colors hover:bg-[#111c33] disabled:opacity-60"
          >
            {savingPassword ? 'Mise à jour...' : 'Changer mon mot de passe'}
          </button>
        </div>
      </form>

      {/* 5. ÉQUIPE (strictement réservé au gérant) */}
      {isManager && (
        <section className="rounded-[16px] border border-[#e2e8f0] bg-white p-[20px] shadow-[0_4px_12px_rgba(27,42,74,0.05)] sm:p-[24px]">
          <div className="mb-[16px] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-[22px] font-bold text-[#1b2a4a]">Équipe</h2>
              <p className="mt-[2px] font-sans text-[13.5px] text-[#475569]">
                Réservé au gérant. Ajoutez ou retirez les accès à l'espace équipe.
              </p>
            </div>
            <span className="rounded-full border border-[#c5a059] bg-[#fbf7ee] px-[12px] py-[3px] font-sans text-[12px] font-semibold text-[#7a5c1e]">
              Accès gérant
            </span>
          </div>

          <div className="divide-y divide-[#eceef2] rounded-[12px] border border-[#eceef2]">
            {teamMembers.map((m) => {
              const isSelfOrMain = m.id === currentMember?.id || m.id === 'gerant-magnone'
              return (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-[16px] py-[12px]"
                >
                  <div>
                    <p className="font-sans text-[14.5px] font-semibold text-[#1b2a4a]">
                      {m.name}{' '}
                      {m.isManager && (
                        <span className="ml-[6px] rounded-full bg-[#eef2f6] px-[8px] py-[2px] text-[11.5px] font-semibold text-[#1b2a4a]">
                          Gérant
                        </span>
                      )}
                    </p>
                    <p className="font-sans text-[13px] text-[#475569]">
                      {m.role} - {formatSenegalPhoneDisplay(m.phone)}
                    </p>
                  </div>
                  {!isSelfOrMain && (
                    <button
                      type="button"
                      disabled={memberBusy}
                      onClick={() => void handleRemoveMember(m)}
                      className="cursor-pointer rounded-[8px] border border-red-200 bg-red-50 px-[12px] py-[6px] font-sans text-[12.5px] font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50"
                    >
                      Retirer
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          <form
            onSubmit={(e) => void handleAddMember(e)}
            className="mt-[18px] rounded-[12px] border border-[#e2e8f0] bg-[#f8f9fa] p-[16px]"
          >
            <p className="mb-[12px] font-sans text-[14px] font-semibold text-[#1b2a4a]">
              Ajouter un membre de l'équipe
            </p>
            <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Nom complet (ex. Moussa Ndiaye)"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                className="h-[42px] rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
              />
              <input
                type="text"
                required
                placeholder="Rôle (ex. Opticien adjoint)"
                value={newMemberRole}
                onChange={(e) => setNewMemberRole(e.target.value)}
                className="h-[42px] rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
              />
              <input
                type="tel"
                required
                placeholder="Téléphone (ex. 77 000 00 00)"
                value={newMemberPhone}
                onChange={(e) => setNewMemberPhone(e.target.value)}
                className="h-[42px] rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
              />
              <input
                type="password"
                required
                placeholder="Mot de passe initial (min. 6 car.)"
                value={newMemberPassword}
                onChange={(e) => setNewMemberPassword(e.target.value)}
                className="h-[42px] rounded-[10px] border border-[#cbd5e1] bg-white px-[12px] font-sans text-[14px] text-[#1e293b] focus:border-[#1b2a4a] focus:outline-none"
              />
            </div>

            {memberError && (
              <p className="mt-[10px] rounded-[8px] bg-red-50 px-[10px] py-[7px] font-sans text-[12.5px] font-medium text-red-700">
                {memberError}
              </p>
            )}

            <div className="mt-[12px] flex justify-end">
              <button
                type="submit"
                disabled={memberBusy}
                className="h-[42px] cursor-pointer rounded-[10px] bg-[#1b2a4a] px-[18px] font-sans text-[13.5px] font-semibold text-white transition-colors hover:bg-[#111c33] disabled:opacity-60"
              >
                {memberBusy ? 'Ajout...' : 'Ajouter le membre'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  )
}
