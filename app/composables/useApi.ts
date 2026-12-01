export const useApi = () => {
  const config = useRuntimeConfig()
  const token = useCookie<string | null>('auth_token')

  const api = $fetch.create({
    baseURL: config.public.apiBaseUrl,
    onRequest({ options }) {
      const { distinctId, sessionId } = getPostHogRequestHeaders()
      const headers = {
        ...(options.headers as Record<string, string> | undefined),
      }

      if (token.value) {
        headers.Authorization = `Bearer ${token.value}`
      }

      if (distinctId) {
        headers['X-POSTHOG-DISTINCT-ID'] = distinctId
      }

      if (sessionId) {
        headers['X-POSTHOG-SESSION-ID'] = sessionId
      }

      options.headers = headers
    },
    // Failures are caught by callers, so posthog-js exception autocapture never sees them.
    onRequestError({ request, options, error }) {
      if (!import.meta.client) return
      capturePostHogEvent('api.request_failed', apiFailureProperties({
        request: String(request),
        method: options.method,
        error,
        online: navigator.onLine
      }))
    },
    async onResponseError({ request, options, response }) {
      if (import.meta.client && response.status >= 500) {
        capturePostHogEvent('api.request_failed', apiFailureProperties({
          request: String(request),
          method: options.method,
          status: response.status,
          online: navigator.onLine
        }))
      }

      if (response.status === 401) {
        token.value = null
        resetPostHogUser()
        await navigateTo('/login')
        return
      }
    }
  })

  return { api }
}
