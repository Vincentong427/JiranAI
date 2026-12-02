export const officialUpdatesPath = '/api/official-updates'
export const sourceCheckMinutes = 15

export const officialSources = {
  power: {
    name: 'TNB Power Alert',
    url: 'https://www.tnb.com.my/residential/power-alert',
  },
  national: {
    name: 'NADMA national updates',
    url: 'https://www.nadma.gov.my/bi/media-en/media-en',
  },
  council: {
    name: 'Majlis Perbandaran Muar',
    url: 'https://www.mpmuar.gov.my/pusat-media/berita-pengumuman',
  },
} as const

export const officialSourceIds = ['power', 'council', 'national'] as const
export type OfficialSourceId = typeof officialSourceIds[number]

type Update = {
  id: string
  title: string
  url: string
  date: string
}

export type OfficialUpdate =
  | (Update & { kind: 'power'; area: string; duration: string; endsAt: string | null })
  | (Update & { kind: 'council-news' | 'council-notice' | 'national' })

export type SourceSnapshot = {
  status: 'checking' | 'ready' | 'failed' | 'disabled'
  failure?: 'timeout' | 'network' | 'http' | 'format'
  lastSuccess: string | null
  items: OfficialUpdate[]
}

export type OfficialUpdates = Record<keyof typeof officialSources, SourceSnapshot>
