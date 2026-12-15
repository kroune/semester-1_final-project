import { CATEGORIES } from '../models/types'
import type { CatalogFilters } from '../models/types'
import { isRecord } from '../domain/validation'

const FILTERS_KEY = 'ryadom:filters:v1'

export interface FiltersResult {
  filters: CatalogFilters
  warning: string
}

function isFilters(value: unknown): value is CatalogFilters {
  return (
    isRecord(value) &&
    typeof value.search === 'string' &&
    (value.category === 'all' || CATEGORIES.some((category) => category.id === value.category))
  )
}

export function loadFilters(): FiltersResult {
  const empty: CatalogFilters = { search: '', category: 'all' }
  try {
    const raw = sessionStorage.getItem(FILTERS_KEY)
    if (raw === null) return { filters: empty, warning: '' }
    const parsed: unknown = JSON.parse(raw)
    if (!isFilters(parsed)) throw new Error('invalid filters')
    return { filters: parsed, warning: '' }
  } catch {
    try {
      sessionStorage.removeItem(FILTERS_KEY)
    } catch {
      return {
        filters: empty,
        warning: 'Сессионное хранилище недоступно. Фильтры не восстановлены.',
      }
    }
    return { filters: empty, warning: 'Сохранённые фильтры повреждены и были сброшены.' }
  }
}

export function saveFilters(filters: CatalogFilters): string {
  try {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(filters))
    return ''
  } catch {
    return 'Не удалось сохранить фильтры в этой вкладке.'
  }
}
