import { createContext, useContext, useState, useCallback } from 'react'
import { authApi } from '../api/client'

const AuthContext = createContext(null)

/** Decode the JWT payload and build a user info object. */
function decodeUserFromToken(token, email) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return { id: payload.sub, email, role: payload.role ?? 'organiser' }
  } catch {
    return { id: null, email, role: 'organiser' }
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('user')
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  const login = useCallback(async (email, password) => {
    const { data } = await authApi.login({ email, password })
    localStorage.setItem('access_token', data.access_token)
    localStorage.setItem('refresh_token', data.refresh_token)
    const userInfo = decodeUserFromToken(data.access_token, email)
    localStorage.setItem('user', JSON.stringify(userInfo))
    setUser(userInfo)
    return data
  }, [])

  /** Register only — does NOT log in. Account will be pending approval. */
  const register = useCallback(async (formData) => {
    const { data } = await authApi.register(formData)
    return data
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('user')
    setUser(null)
  }, [])

  const isAdmin     = user?.role === 'admin'
  const isOrganiser = user?.role === 'organiser'
  const isClient    = user?.role === 'client'

  return (
    <AuthContext.Provider value={{
      user,
      login,
      register,
      logout,
      isAuthenticated: !!user,
      isAdmin,
      isOrganiser,
      isClient,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
