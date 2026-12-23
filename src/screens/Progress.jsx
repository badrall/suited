import { useState } from 'react'
import { Icon } from '../components/Icons'
import ProgressBar, { masteryColor } from '../components/ProgressBar'
import LevelCard from '../components/LevelCard'
import {
  loadState,
  getAllMastery,
  getAllMasteryBySpot,
  getTrainingRank,
  getOverallMastery,
  getSessionsThisWeek,
  getPseudo,
  setPseudo,
  getTopMissedHands,
  getMonthCalendar,
  canRetakeOnboarding,
  daysUntilOnboardingRetake,
} from '../lib/storage'
import { isPremium, setPremium } from '../lib/premium'
import { PRIVACY_URL } from '../lib/legal'
import { estimateLevel } from '../lib/levelEstimator'
import { getNotificationPermission, requestNotificationPermission, scheduleDailyReminder } from '../lib/notifications'
import { ALL_HERO_GROUPS, SPOTS, SPOT_LABELS } from '../lib/hands'

export default function Progress({ onRetakeOnboarding }) {
  const state = loadState()
  const mastery = getAllMastery(state.history)
  const masteryBySpot = getAllMasteryBySpot(state.history)
  const level = estimateLevel(state.history)
  const missed = getTopMissedHands(state.history, 5)
  const { days, monthLabel } = getMonthCalendar(state.streak.playedDates)
  const [copyLabel, setCopyLabel] = useState('COPIER MES STATS')
  const [notifPermission, setNotifPermission] = useState(getNotificationPermission())
  const canRetake = canRetakeOnboarding(state.onboarding)
  const [, setDevTick] = useState(0)

  async function handleEnableReminders() {
    const permission = await requestNotificationPermission()
    setNotifPermission(permission)
    if (permission === 'granted') scheduleDailyReminder()
  }

  function handleCopyStats() {
    let pseudo = getPseudo()
    if (!pseudo) {
      const entered = window.prompt('Ton pseudo pour le partage ?')?.trim()
      if (!entered) return
      pseudo = entered
      setPseudo(pseudo)
    }
    const rank = getTrainingRank(state.xp)
    const overallMastery = getOverallMastery(state.history) ?? 0
    const sessionsThisWeek = getSessionsThisWeek(state.sessionLog)
    const text = `🃏 ${pseudo} : Streak ${state.streak.count} 🔥 | Rang ${rank.label} | Maîtrise ${overallMastery}% | ${sessionsThisWeek} sessions cette semaine`
    navigator.clipboard.writeText(text)
    setCopyLabel('COPIÉ !')
    setTimeout(() => setCopyLabel('COPIER MES STATS'), 2000)
  }

  return (
    <div className="screen with-nav">
      <div className="watermark">
        <span style={{ bottom: 60, right: -36 }}>♥</span>
      </div>

      <div className="topbar">
        <b>Ton niveau</b>
        <div className="chip fire">
          <Icon name="flame" />
          {state.streak.count}
        </div>
      </div>

      <LevelCard level={level} onboardingStartingIQ={state.onboarding.startingPokerIQ} />

      <h5>Test de positionnement</h5>
      <div className="card" style={{ marginBottom: 14 }}>
        {state.onboarding.status === 'done' ? (
          <>
            <small style={{ fontWeight: 800, color: 'var(--text-muted)' }}>
              Point de départ (estimation provisoire) : <b style={{ color: 'var(--text)' }}>{state.onboarding.startingPokerIQ}</b>
            </small>
            <button
              type="button"
              className="btn ghost"
              style={{ marginTop: 10 }}
              disabled={!canRetake}
              onClick={onRetakeOnboarding}
            >
              {canRetake ? 'REFAIRE LE TEST' : `DISPONIBLE DANS ${daysUntilOnboardingRetake(state.onboarding)} J`}
            </button>
          </>
        ) : (
          <>
            <small style={{ fontWeight: 800, color: 'var(--text-muted)' }}>
              Fais le test de positionnement pour connaître ton point de départ.
            </small>
            <button type="button" className="btn ghost" style={{ marginTop: 10 }} onClick={onRetakeOnboarding}>
              FAIRE LE TEST
            </button>
          </>
        )}
      </div>

      <h5>Maîtrise par position</h5>
      <div className="card" style={{ marginBottom: 14 }}>
        {ALL_HERO_GROUPS.map((group) => (
          <div className="pos" key={group}>
            <span>{group}</span>
            <ProgressBar percent={mastery[group] ?? 0} color={masteryColor(mastery[group])} />
            <b>{mastery[group] == null ? '-' : `${mastery[group]}%`}</b>
          </div>
        ))}
      </div>

      <h5>Maîtrise par situation</h5>
      <div className="card" style={{ marginBottom: 14 }}>
        {SPOTS.map((spot) => (
          <div className="pos" key={spot}>
            <span style={{ width: 90 }}>{SPOT_LABELS[spot]}</span>
            <ProgressBar percent={masteryBySpot[spot] ?? 0} color={masteryColor(masteryBySpot[spot])} />
            <b>{masteryBySpot[spot] == null ? '-' : `${masteryBySpot[spot]}%`}</b>
          </div>
        ))}
      </div>

      <h5>{capitalize(monthLabel)} · streak</h5>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="cal">
          {days.map(({ day, played }) => (
            <i key={day} className={played ? 'ok' : ''}>
              {day}
            </i>
          ))}
        </div>
      </div>

      <h5>Top 5 des mains ratées</h5>
      <div className="card" style={{ marginBottom: 14 }}>
        {missed.length === 0 && (
          <small style={{ fontWeight: 800, color: 'var(--text-muted)' }}>
            Aucune erreur pour l'instant, continue comme ça !
          </small>
        )}
        {missed.map(({ notation, count }) => (
          <div className="missed-hand" key={notation}>
            <span>{notation}</span>
            <span className="count">{count}×</span>
          </div>
        ))}
      </div>

      {notifPermission !== 'unsupported' && (
        <>
          <h5>Rappel quotidien</h5>
          <div className="card" style={{ marginBottom: 14 }}>
            {notifPermission === 'default' && (
              <>
                <small style={{ fontWeight: 800, color: 'var(--text-muted)' }}>
                  Reçois un rappel à 19h pour ta session du jour (il ne se déclenche que si Suited reste ouvert).
                </small>
                <button type="button" className="btn ghost" style={{ marginTop: 10 }} onClick={handleEnableReminders}>
                  ACTIVER LE RAPPEL (19H)
                </button>
              </>
            )}
            {notifPermission === 'granted' && (
              <small style={{ fontWeight: 800, color: 'var(--green-l)' }}>Rappel quotidien activé (19h).</small>
            )}
            {notifPermission === 'denied' && (
              <small style={{ fontWeight: 800, color: 'var(--text-muted)' }}>
                Notifications bloquées : autorise-les dans les réglages de ton navigateur pour activer le rappel.
              </small>
            )}
          </div>
        </>
      )}

      <button type="button" className="btn ghost" onClick={handleCopyStats}>
        {copyLabel}
      </button>

      {/* Toggle de test du socle premium : jamais inclus dans le build de production. */}
      {import.meta.env.DEV && (
        <button
          type="button"
          className="dev-toggle"
          onClick={() => {
            setPremium(!isPremium())
            setDevTick((t) => t + 1) // re-render pour relire le flag
          }}
        >
          DEV : premium {isPremium() ? 'ON' : 'OFF'}
        </button>
      )}

      {/* Lien confidentialité volontairement très discret (dernière ligne de l'écran). target=_blank :
          en natif (Capacitor), la page s'ouvre dans le navigateur du téléphone sans remplacer l'app. */}
      <a className="legal-link" href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">
        Confidentialité
      </a>
    </div>
  )
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
