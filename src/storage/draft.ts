import type { BookingDraft } from '../models/types'
import { isRecord } from '../domain/validation'

const DRAFT_KEY = 'ryadom:draft:v1:defense'

export interface DraftResult {
  draft: BookingDraft | null
  warning: string
}

function isDraft(value: unknown): value is BookingDraft {
  return (
    isRecord(value) &&
    typeof value.itemId === 'string' &&
    typeof value.name === 'string' &&
    typeof value.email === 'string' &&
    typeof value.quantity === 'string' &&
    typeof value.comment === 'string'
  )
}

export function loadDraft(): DraftResult {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (raw === null) return { draft: null, warning: '' }
    const parsed: unknown = JSON.parse(raw)
    if (!isDraft(parsed)) throw new Error('invalid draft')
    return { draft: parsed, warning: '' }
  } catch {
    try {
      localStorage.removeItem(DRAFT_KEY)
    } catch {
      return { draft: null, warning: 'Локальное хранилище недоступно. Черновик не загружен.' }
    }
    return { draft: null, warning: 'Сохранённый черновик повреждён и не был восстановлен.' }
  }
}

export function saveDraft(draft: BookingDraft): string {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    return ''
  } catch {
    return 'Не удалось сохранить черновик. Проверьте доступ к локальному хранилищу.'
  }
}

export function clearDraft(): string {
  try {
    localStorage.removeItem(DRAFT_KEY)
    return ''
  } catch {
    return 'Не удалось удалить черновик из локального хранилища.'
  }
}
