const isGitHubPagesBuild = import.meta.env.BASE_URL === '/ShopSphere/'
const apiBaseUrl = isGitHubPagesBuild
  ? (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '')
  : ''

export function apiUrl(path) {
  return `${apiBaseUrl}${path}`
}

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {})
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  let response
  try {
    response = await fetch(apiUrl(path), {
      ...options,
      headers,
      credentials: 'include',
    })
  } catch (cause) {
    const error = new Error('ShopSphere API is unreachable. Start the backend and check the frontend API proxy configuration.')
    error.cause = cause
    throw error
  }

  if (response.status === 204) return null
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = data.error || (
      response.status === 502 || response.status === 503
        ? 'ShopSphere API is unavailable. Start the backend and check its MongoDB and JWT configuration.'
        : `Request failed with status ${response.status}.`
    )
    const error = new Error(message)
    error.status = response.status
    throw error
  }
  return data
}
