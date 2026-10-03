export function createRepository(source) {
  return {
    get(...parameters) {
      return source.get(...parameters)
    },
    async getItems(...parameters) {
      try {
        const items = await source.get(...parameters)

        return Array.isArray(items) ? items : []
      } catch {
        return []
      }
    },
    store(...parameters) {
      return source.store(...parameters)
    },
    update(...parameters) {
      return source.update(...parameters)
    },
    delete(...parameters) {
      return source.delete(...parameters)
    },
  }
}

const chromeStorageSource = {
  async get(resource) {
    if (globalThis.chrome?.storage?.local) {
      const storedResources = await chrome.storage.local.get(resource)

      return storedResources[resource]
    }

    // The standalone development preview has no extension APIs.
    const storedValue = localStorage.getItem(`blackbox.${resource}`)

    return storedValue === null ? undefined : JSON.parse(storedValue)
  },
  async store(resource, data) {
    if (globalThis.chrome?.storage?.local) {
      return chrome.storage.local.set({[resource]: data})
    }

    localStorage.setItem(`blackbox.${resource}`, JSON.stringify(data))
  },
  update(resource, data) {
    return chromeStorageSource.store(resource, data)
  },
  async delete(resource) {
    if (globalThis.chrome?.storage?.local) {
      return chrome.storage.local.remove(resource)
    }

    localStorage.removeItem(`blackbox.${resource}`)
  },
}

export const settingsRepository = createRepository(chromeStorageSource)
