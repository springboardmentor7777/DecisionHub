import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Automatically attach JWT access token
api.interceptors.request.use(
    (config) => {
      try {
        const storedSession = sessionStorage.getItem('decisionhub_auth')

        if (storedSession) {
          const session = JSON.parse(storedSession)

          if (session?.token && !config.url?.startsWith('/auth/')) {
            config.headers.Authorization = `Bearer ${session.token}`
          }
        }
      } catch {
        sessionStorage.removeItem('decisionhub_auth')
      }

      return config
    },
    (error) => Promise.reject(error)
)

export default api