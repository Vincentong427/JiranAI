import { useEffect, useState } from 'react'

export function useBrowserStorage<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key)
      return saved === null ? fallback : JSON.parse(saved) as T
    } catch {
      return fallback
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // The current session can still use the setting if storage is unavailable.
    }
  }, [key, value])

  return [value, setValue] as const
}
