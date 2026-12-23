import { useState } from 'react'
import { PREMIUM_OFFERS, redeemAccessCode } from '../lib/premium'

const COPY = {
  'daily-limit': {
    title: 'Tu as fait ta session du jour',
    subtitle: "Passe en illimité pour t'entraîner autant que tu veux.",
  },
  'premium-spot': {
    title: 'Le spot vs 3-bet est premium',
    subtitle: "Débloque tous les spots et l'entraînement illimité.",
  },
  'premium-feature': {
    title: 'Fonctionnalité premium',
    subtitle: "Débloque ce mode et l'entraînement illimité.",
  },
}

/**
 * Paywall réutilisable : overlay plein écran avec les 3 offres. Les achats ne sont pas encore branchés.
 * Props : reason ('daily-limit' | 'premium-spot' | 'premium-feature'), onClose,
 * onUnlocked (optionnel) : appelé après un déblocage par code d'accès, à la place de onClose, pour que
 * l'appelant ferme le paywall ET reprenne l'action demandée (le premium est alors actif).
 */
export default function Paywall({ reason, onClose, onUnlocked }) {
  const [notice, setNotice] = useState('')
  const [codeStatus, setCodeStatus] = useState('closed') // closed | open | checking | invalid | unlocked
  const [code, setCode] = useState('')
  const copy = COPY[reason] ?? COPY['premium-feature']

  async function onRedeem(e) {
    e.preventDefault()
    if (codeStatus === 'checking' || codeStatus === 'unlocked') return
    setCodeStatus('checking')
    const ok = await redeemAccessCode(code)
    if (!ok) {
      setCodeStatus('invalid')
      return
    }
    setCodeStatus('unlocked')
    // Court délai pour laisser lire « Premium débloqué », puis on rend la main à l'appelant.
    setTimeout(() => (onUnlocked ?? onClose)(), 900)
  }

  // TODO RevenueCat : lancer l'achat de l'offre `id`, puis setPremium(true) à la validation.
  function onSubscribe(id) {
    console.log('Paywall : offre choisie', id)
    setNotice('Les achats arriveront bientôt')
  }

  return (
    <div className="paywall-overlay" role="dialog" aria-modal="true" aria-label={copy.title}>
      <div className="card light paywall-card">
        <h2 className="paywall-title">{copy.title}</h2>
        <p className="paywall-sub">{copy.subtitle}</p>

        <div className="paywall-offers">
          {PREMIUM_OFFERS.map((offer) => (
            <button key={offer.id} type="button" className="paywall-offer" onClick={() => onSubscribe(offer.id)}>
              <span className="po-label">
                {offer.label}
                {offer.note && <em className="po-note">{offer.note}</em>}
              </span>
              <span className="po-price">{offer.price}</span>
              <span className="po-period">{offer.period}</span>
            </button>
          ))}
        </div>

        <p className="paywall-notice" aria-live="polite">
          {notice}
        </p>

        {/* Code d'accès (reviewers Google Play, testeurs) : volontairement discret. */}
        {codeStatus === 'closed' ? (
          <button type="button" className="paywall-code-link" onClick={() => setCodeStatus('open')}>
            J'ai un code d'accès
          </button>
        ) : (
          <form className="paywall-code" onSubmit={onRedeem}>
            {codeStatus === 'unlocked' ? (
              <p className="paywall-code-msg ok" role="status">
                Premium débloqué
              </p>
            ) : (
              <>
                <div className="paywall-code-row">
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value)
                      if (codeStatus === 'invalid') setCodeStatus('open')
                    }}
                    placeholder="Ton code"
                    aria-label="Code d'accès"
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    autoFocus
                  />
                  <button type="submit" disabled={!code.trim() || codeStatus === 'checking'}>
                    Valider
                  </button>
                </div>
                {codeStatus === 'invalid' && (
                  <p className="paywall-code-msg err" role="alert">
                    Code invalide
                  </p>
                )}
              </>
            )}
          </form>
        )}

        <button type="button" className="btn ghost" onClick={onClose}>
          Plus tard
        </button>
      </div>
    </div>
  )
}
