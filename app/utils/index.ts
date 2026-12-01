export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

export function randomFrom<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)]!
}

export function formatDateMonth(dateString: string): string {
  if (!dateString) return 'N/A'
  try {
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
    })
  } catch {
    return 'N/A'
  }
}

export function formatDate(dateString: string): string {
  if (!dateString) return 'N/A'
  try {
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })
  } catch {
    return 'N/A'
  }
}

export function formatDatetime(dateString: string): string {
  if (!dateString) return 'N/A'
  try {
    return new Date(dateString).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
  } catch {
    return 'N/A'
  }
}

export function formatDateLong(dateString: string): string {
  if (!dateString) return 'N/A'
  try {
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
  } catch {
    return 'N/A'
  }
}

export function formatDatetimeLong(dateString: string): string {
  if (!dateString) return 'N/A'
  try {
    return new Date(dateString).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
  } catch {
    return 'N/A'
  }
}

export function formatLocation(location?: { city?: string; region?: string; country?: string }): string {
  if (!location) return 'Location not specified'
  return [location.city, location.region, location.country].filter(Boolean).join(', ') || 'Location not specified'
}

export function formatJobType(type: string): string {
  if (!type) return 'Full Time'
  return type.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (l) => l.toUpperCase())
}

export function formatExperienceLevel(level: string): string {
  if (!level) return 'All Levels'
  const map: Record<string, string> = {
    ENTRY_LEVEL: 'Entry Level',
    JUNIOR: 'Junior',
    MID_LEVEL: 'Mid Level',
    SENIOR: 'Senior',
    LEAD: 'Lead',
    MANAGER: 'Manager',
    DIRECTOR: 'Director'
  }
  return map[level] ?? level.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (l) => l.toUpperCase())
}

export function formatSalary(min: number | null, max: number | null): string {
  if (!min && !max) return 'Salary not specified'
  const fmt = (n: number) => new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', minimumFractionDigits: 0
  }).format(n)
  if (min && max) return `${fmt(min)} – ${fmt(max)}`
  if (min) return `From ${fmt(min)}`
  return `Up to ${fmt(max!)}`
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(price)
}

/** Indonesian-locale date: "5 Mei 2026" */
export function formatDateID(dateString: string): string {
  if (!dateString) return 'N/A'
  try {
    return new Date(dateString).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })
  } catch {
    return 'N/A'
  }
}

/** Indonesian-locale integer with thousand separator: "1.234.567" */
export function formatNumber(n: number): string {
  return new Intl.NumberFormat('id-ID').format(n)
}

/** Compact notation for large numbers: "1,2 jt" / "5,5 rb" (id-ID locale) */
export function formatNumberCompact(n: number): string {
  return new Intl.NumberFormat('id-ID', {
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(n)
}

/** Compact currency notation: "Rp 1,2 jt" / "Rp 5,5 rb" — for stat cards showing large amounts */
export function formatPriceCompact(price: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 1,
    notation: 'compact'
  }).format(price)
}

/**
 * PostHog properties for a failed API call (`api.request_failed`).
 * No status means the browser got no readable response: network drop, server restart,
 * or a proxy error without CORS headers. `browser_online` separates the user's network from ours.
 */
export function apiFailureProperties(input: {
  request: string
  method?: string
  status?: number
  error?: unknown
  online?: boolean
}) {
  const path = input.request.startsWith('http') ? new URL(input.request).pathname : input.request.split('?')[0]

  return {
    kind: input.status ? 'server_error' : 'no_response',
    method: (input.method ?? 'GET').toUpperCase(),
    path,
    status_code: input.status ?? null,
    error_message: input.error instanceof Error ? input.error.message : null,
    browser_online: input.online ?? null
  }
}

export function getApiErrorMessage(error: unknown, fallback = 'An error occurred'): string {
  const fetchError = error as { name?: string, statusCode?: number, response?: unknown } | null
  if (fetchError?.name === 'FetchError') {
    // No response at all: network drop, CORS-blocked proxy error, or server restarting.
    // ofetch's own message ("[POST] <url>: <no response> Failed to fetch") is not for users.
    if (!fetchError.statusCode && !fetchError.response) {
      return 'We couldn\'t reach the server. Please check your connection and try again.'
    }
    if (fetchError.statusCode && fetchError.statusCode >= 500) {
      return 'Something went wrong on our end. Please try again in a moment.'
    }
  }

  const data = (error as Record<string, unknown> & { data?: Record<string, unknown> })?.data
  const details = typeof data?.details === 'string' && data.details.trim() ? data.details : null
  const message =
    details ??
    (typeof data?.message === 'string' && data.message.trim() ? data.message : null) ??
    (error instanceof Error ? error.message : fallback)

  if (message === 'start_date must be before end_date') {
    return 'Please set the start date before the end date'
  }

  return message
}

// ── Cohort module utilities ───────────────────────────────────────────────────

export function formatTime(isoString: string): string {
  if (!isoString) return 'N/A'
  try {
    return new Date(isoString).toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta'
    })
  } catch {
    return 'N/A'
  }
}

export type ModuleStatusInput = {
  session_start_time: string | null
  session_end_time: string | null
}

export type ModuleStatus = 'upcoming' | 'pre_live' | 'live' | 'closing_soon' | 'completed'

export function computeModuleStatus(
  module: ModuleStatusInput,
  now: Date
): ModuleStatus {
  if (!module.session_start_time) return 'upcoming'
  const start = new Date(module.session_start_time)
  const end = module.session_end_time ? new Date(module.session_end_time) : new Date(start.getTime() + 120 * 60 * 1000)
  const preLiveStart = new Date(start.getTime() - 30 * 60 * 1000)
  const closingSoonStart = new Date(end.getTime() - 30 * 60 * 1000)

  if (now < preLiveStart) return 'upcoming'
  if (now < start) return 'pre_live'
  if (now > end) return 'completed'
  if (now >= closingSoonStart) return 'closing_soon'
  return 'live'
}
