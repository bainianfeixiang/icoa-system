import axios from 'axios'
import { AUTH_STORAGE_KEYS } from '../utils/storage'

export const apiBase = import.meta.env.VITE_API_BASE || '/icoa/api'
export const appOrigin = import.meta.env.VITE_API_BASE
  ? new URL(import.meta.env.VITE_API_BASE).origin
  : ''

export const api = axios.create({
  baseURL: apiBase,
  timeout: 30000
})

api.interceptors.request.use(config => {
  const token = localStorage.getItem(AUTH_STORAGE_KEYS.token)
  if (token) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  response => response,
  error => {
    const isLoginRequest = String(error.config?.url || '').includes('/auth/login')
    if (error.response?.status === 401 && !isLoginRequest) {
      window.dispatchEvent(new CustomEvent('icoa:unauthorized'))
    }
    return Promise.reject(error)
  }
)
