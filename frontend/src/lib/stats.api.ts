import axios from 'axios'

export type PlatformStats = {
  openProjects: number
  usdcInEscrow: string
}

const publicApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
})

let inflight: Promise<PlatformStats> | null = null

export const getPlatformStats = () => {
  if (inflight) return inflight

  inflight = publicApi
    .get<PlatformStats>('/stats')
    .then((res) => res.data)
    .finally(() => {
      inflight = null
    })

  return inflight
}

/** Start the public stats request as soon as the app boots. */
export function prefetchPlatformStats() {
  void getPlatformStats()
}

export function formatUsdcStat(amount: string) {
  const value = Number(amount)
  if (!Number.isFinite(value) || value < 0) return '—'

  const whole = Math.round(value)
  if (value > 0 && whole === 0) return '<1'
  return whole.toLocaleString()
}

export function platformStatLine(stats: PlatformStats) {
  return `${stats.openProjects} open projects · ${formatUsdcStat(stats.usdcInEscrow)} USDC in escrow`
}
