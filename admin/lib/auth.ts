import { AdminSession } from './types'

export const COOKIE_NAME = 'admin-session'

export function getSession(): AdminSession | null {
  if (typeof window === 'undefined') return null

  const cookies = document.cookie.split(';')
  for (let c of cookies) {
    const [name, ...rest] = c.trim().split('=')
    if (name === COOKIE_NAME) {
      try {
        const decoded = decodeURIComponent(rest.join('='))
        return JSON.parse(decoded) as AdminSession
      } catch (err) {
        return null
      }
    }
  }
  return null
}

export function setSession(session: AdminSession, days = 7): void {
  if (typeof window === 'undefined') return
  const expires = new Date()
  expires.setTime(expires.getTime() + days * 24 * 60 * 60 * 1000)
  const val = encodeURIComponent(JSON.stringify(session))
  document.cookie = `${COOKIE_NAME}=${val}; expires=${expires.toUTCString()}; path=/; SameSite=Lax`
}

export function clearSession(): void {
  if (typeof window === 'undefined') return
  document.cookie = `${COOKIE_NAME}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Lax`
}
