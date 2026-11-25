import {onMounted, onUnmounted} from 'vue'
import {siteSettingKey, siteSettings} from '@/config/site-settings'
import {useStoredSetting} from './useStoredSetting'

export function useSiteSettings(site: keyof typeof siteSettings) {
  const rows = Object.fromEntries(Object.entries(siteSettings[site]).map(([name, {label, defaultValue}]) => {
    const key = siteSettingKey(site, name)
    return [name, {key, label, defaultValue, setting: useStoredSetting({key, defaultValue})}] as const
  }))

  function sync(changes: Record<string, {newValue?: unknown}>, area: string) {
    if (area !== 'local') return
    for (const row of Object.values(rows)) {
      if (!Object.hasOwn(changes, row.key)) continue
      const value = changes[row.key].newValue
      row.setting.value = typeof value === 'boolean' ? value : row.defaultValue
    }
  }

  onMounted(() => {
    globalThis.chrome?.storage?.onChanged.addListener(sync)
    for (const row of Object.values(rows)) void row.setting.get()
  })
  onUnmounted(() => globalThis.chrome?.storage?.onChanged.removeListener(sync))
  return rows
}
