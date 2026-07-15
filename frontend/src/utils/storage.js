export const AUTH_STORAGE_KEYS = {
  token: 'icoa_token',
  user: 'icoa_user',
  permissions: 'icoa_permissions',
  biometricSession: 'icoa_biometric_session'
}

export function readStorageJson(key, fallback = null) {
  const raw = localStorage.getItem(key)
  if (!raw) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    localStorage.removeItem(key)
    return fallback
  }
}

export function readAuthSession() {
  const user = readStorageJson(AUTH_STORAGE_KEYS.user, null)
  const permissions = readStorageJson(AUTH_STORAGE_KEYS.permissions, [])
  return {
    token: localStorage.getItem(AUTH_STORAGE_KEYS.token) || '',
    user: user && typeof user === 'object' ? user : null,
    permissions: Array.isArray(permissions) ? permissions : []
  }
}

export function writeAuthSession({ token, user, permissions }) {
  localStorage.setItem(AUTH_STORAGE_KEYS.token, token || '')
  localStorage.setItem(AUTH_STORAGE_KEYS.user, JSON.stringify(user || null))
  localStorage.setItem(AUTH_STORAGE_KEYS.permissions, JSON.stringify(Array.isArray(permissions) ? permissions : []))
}

export function clearAuthSession() {
  localStorage.removeItem(AUTH_STORAGE_KEYS.token)
  localStorage.removeItem(AUTH_STORAGE_KEYS.user)
  localStorage.removeItem(AUTH_STORAGE_KEYS.permissions)
}

export function isDemoToken(value = localStorage.getItem(AUTH_STORAGE_KEYS.token)) {
  return String(value || '').startsWith('demo-token')
}

export function loadLocalRows(key, fallback) {
  try {
    const rows = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(rows) && rows.length ? rows : fallback
  } catch {
    return fallback
  }
}

export function loadLocalObject(key, fallback = {}) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : fallback
  } catch {
    return fallback
  }
}

