import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  canStartSession,
  freeSessionsLeft,
  isSpotPremium,
  isPremium,
  setPremium,
  redeemAccessCode,
  normalizeAccessCode,
} from './premium'
import { getSessionsToday } from './storage'

// localStorage minimal en mémoire (même approche que storage.test.js).
let store
beforeEach(() => {
  store = {}
  globalThis.localStorage = {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => {
      store[k] = String(v)
    },
    removeItem: (k) => {
      delete store[k]
    },
  }
})
afterEach(() => {
  delete globalThis.localStorage
})

const now = Date.now()
const YESTERDAY = now - 2 * 86400000 // 48 h : jamais « aujourd'hui », quel que soit le fuseau

describe('isSpotPremium', () => {
  it('open et bb_defense sont gratuits', () => {
    expect(isSpotPremium('open')).toBe(false)
    expect(isSpotPremium('bb_defense')).toBe(false)
  })

  it('vs_3bet est premium', () => {
    expect(isSpotPremium('vs_3bet')).toBe(true)
  })
})

describe('getSessionsToday', () => {
  it('ne compte que les sessions terminées aujourd\'hui', () => {
    expect(getSessionsToday([YESTERDAY, now, now])).toBe(2)
  })
})

describe('canStartSession (cap de sessions gratuites)', () => {
  it('gratuit, 0 session aujourd\'hui : autorisé', () => {
    expect(canStartSession({ sessionLog: [] })).toBe(true)
    expect(canStartSession({ sessionLog: [YESTERDAY] })).toBe(true)
  })

  it('gratuit, 1 session aujourd\'hui : bloqué', () => {
    expect(canStartSession({ sessionLog: [now] })).toBe(false)
  })

  it('premium : toujours autorisé', () => {
    setPremium(true)
    expect(canStartSession({ sessionLog: [now, now, now] })).toBe(true)
  })
})

describe('flag premium et sessions restantes', () => {
  it('setPremium écrit puis supprime la clé', () => {
    expect(isPremium()).toBe(false)
    setPremium(true)
    expect(store.suited_premium).toBe('1')
    expect(isPremium()).toBe(true)
    setPremium(false)
    expect(store.suited_premium).toBeUndefined()
    expect(isPremium()).toBe(false)
  })

  it('freeSessionsLeft : 1 à 0 session, 0 à 1 session, null en premium', () => {
    expect(freeSessionsLeft({ sessionLog: [] })).toBe(1)
    expect(freeSessionsLeft({ sessionLog: [now] })).toBe(0)
    setPremium(true)
    expect(freeSessionsLeft({ sessionLog: [now] })).toBeNull()
  })
})

// Code en clair autorisé ICI uniquement (le source ne contient que son empreinte SHA-256).
const REVIEW_CODE = 'SUITED-R7KQ-26'

describe("code d'accès (reviewers, testeurs)", () => {
  it('normalise la saisie : espaces retirés, majuscules', () => {
    expect(normalizeAccessCode(' suited-r7kq-26 ')).toBe(REVIEW_CODE)
    expect(normalizeAccessCode('SUITED - R7KQ - 26')).toBe(REVIEW_CODE)
  })

  it('bon code accepté : pose la clé séparée', async () => {
    expect(await redeemAccessCode(REVIEW_CODE)).toBe(true)
    expect(store.suited_access_unlock).toBe('1')
    expect(store.suited_premium).toBeUndefined()
  })

  it('variantes normalisées acceptées', async () => {
    expect(await redeemAccessCode(' suited-r7kq-26 ')).toBe(true)
  })

  it('mauvais code (ou vide) refusé, sans rien poser', async () => {
    expect(await redeemAccessCode('SUITED-R7KQ-27')).toBe(false)
    expect(await redeemAccessCode('')).toBe(false)
    expect(store.suited_access_unlock).toBeUndefined()
    expect(isPremium()).toBe(false)
  })

  it('isPremium() vrai après déblocage, et le cap de sessions est levé', async () => {
    expect(isPremium()).toBe(false)
    await redeemAccessCode(REVIEW_CODE)
    expect(isPremium()).toBe(true)
    expect(canStartSession({ sessionLog: [now, now] })).toBe(true)
  })

  it("setPremium(false) n'efface PAS le déblocage par code", async () => {
    await redeemAccessCode(REVIEW_CODE)
    setPremium(true)
    setPremium(false)
    expect(store.suited_access_unlock).toBe('1')
    expect(isPremium()).toBe(true)
  })

  it('sans crypto.subtle : renvoie false proprement', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto')
    Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true })
    try {
      expect(await redeemAccessCode(REVIEW_CODE)).toBe(false)
      expect(isPremium()).toBe(false)
    } finally {
      Object.defineProperty(globalThis, 'crypto', original)
    }
  })
})
