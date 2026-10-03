import {reactive} from 'vue'
import {settingsRepository} from '@repositories/settings-repository'

type SettingValue = string | boolean

interface StoredSetting<T extends SettingValue> {
  value: T
  ready: boolean
  saving: boolean
  error: string
  get(): Promise<void>
  set(value: unknown): Promise<void>
}

interface SettingRepository {
  get(key: string): Promise<unknown>
  update(key: string, value: SettingValue): Promise<unknown>
}

export function useStoredSetting<T extends SettingValue>(
  {key, defaultValue}: {key: string, defaultValue: T},
  repository: SettingRepository = settingsRepository,
): StoredSetting<T> {
  let revision = 0
  const setting = reactive({
    value: defaultValue,
    ready: false,
    saving: false,
    error: '',

    async get() {
      setting.ready = false
      setting.error = ''

      try {
        const storedValue = await repository.get(key)
        setting.value = typeof storedValue === typeof defaultValue ? storedValue as T : defaultValue
        setting.ready = true
      } catch {
        setting.error = 'Could not restore your saved settings. Please retry.'
      }
    },

    async set(value: unknown) {
      if (!setting.ready || typeof value !== typeof defaultValue) {
        return
      }

      setting.value = value as T
      setting.saving = true
      setting.error = ''
      const currentRevision = ++revision

      try {
        // Dispatch each write immediately: closing the panel must not lose a debounce timer.
        await repository.update(key, value as T)
      } catch {
        if (currentRevision === revision) {
          // Keep the draft intact so a failed save can be retried without losing input.
          setting.error = 'Could not save your latest changes. Please retry.'
        }
      } finally {
        if (currentRevision === revision) {
          setting.saving = false
        }
      }
    },
  }) as StoredSetting<T>

  return setting
}
