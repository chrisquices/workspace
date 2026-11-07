import {useStorage} from '@vueuse/core';

export function useLocalPreference<T>(key: string, defaultValue: T, validate: (value: unknown) => value is T) {
  function fallback(): T {
    return structuredClone(defaultValue);
  }

  return useStorage<T>(`paragon.${key}`, fallback(), undefined, {
    serializer: {
      read(raw: string): T {
        try {
          const value: unknown = typeof defaultValue === 'string' ? raw : JSON.parse(raw);

          return validate(value) ? value : fallback();
        } catch {
          return fallback();
        }
      },
      write(value: T): string {
        const validValue = validate(value) ? value : fallback();

        return typeof validValue === 'string' ? validValue : JSON.stringify(validValue);
      },
    },
  });
}
