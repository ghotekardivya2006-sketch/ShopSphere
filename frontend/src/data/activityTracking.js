import { apiRequest } from './apiClient.js'

const consentStorageKey = 'shopsphere-analytics-consent-v1'
const anonymousSessionKey = 'shopsphere-anonymous-session-v1'
const uuidPattern = /^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i

export function readAnalyticsConsent() {
  try {
    return window.localStorage.getItem(consentStorageKey) === 'granted'
  } catch (error) {
    console.error('Unable to read ShopSphere analytics consent.', error)
    return false
  }
}

export function hasAnalyticsPreference() {
  try {
    return window.localStorage.getItem(consentStorageKey) !== null
  } catch (error) {
    console.error('Unable to read ShopSphere analytics preference.', error)
    return false
  }
}

export function writeAnalyticsConsent(consented) {
  window.localStorage.setItem(consentStorageKey, consented ? 'granted' : 'denied')
  if (!consented) window.localStorage.removeItem(anonymousSessionKey)
}

export function getAnonymousSessionId() {
  const existing = readStoredAnonymousSessionId()
  if (uuidPattern.test(existing || '')) return existing
  const sessionId = crypto.randomUUID()
  window.localStorage.setItem(anonymousSessionKey, sessionId)
  return sessionId
}

export function readStoredAnonymousSessionId() {
  try {
    const sessionId = window.localStorage.getItem(anonymousSessionKey)
    return uuidPattern.test(sessionId || '') ? sessionId : ''
  } catch (error) {
    console.error('Unable to read ShopSphere anonymous session state.', error)
    return ''
  }
}

export async function sendActivityEvents(events) {
  if (!readAnalyticsConsent() || !Array.isArray(events) || events.length === 0) return null
  return apiRequest('/api/activity/events', {
    method: 'POST',
    body: JSON.stringify({
      sessionId: getAnonymousSessionId(),
      events,
    }),
  })
}
