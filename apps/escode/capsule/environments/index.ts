import type { CapsuleEnvironment } from '../environment'
import { python } from './python'
import { javascript } from './javascript'
import { php } from './php'
import { vueButton } from './vue-button'

export const environments: readonly CapsuleEnvironment[] = [python, php, javascript, vueButton]
export const defaultEnvironment = python

export function getEnvironment(id: string): CapsuleEnvironment {
  const environment = environments.find((candidate) => candidate.id === id)
  if (!environment) throw new Error('This environment is not available.')
  return environment
}
