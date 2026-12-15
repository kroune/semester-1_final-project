export const CATEGORIES = [
  { id: 'yard', title: 'Двор' },
  { id: 'park', title: 'Парк' },
  { id: 'sorting', title: 'Сортировка' },
] as const

export type CategoryId = (typeof CATEGORIES)[number]['id']
export type BookingStatus = 'active' | 'cancelled'

export interface Item {
  id: string
  title: string
  category: CategoryId
  description: string
  feature: string
  capacity: number
  remaining: number
}

export interface Booking {
  id: string
  itemId: string
  name: string
  email: string
  quantity: number
  comment: string
  status: BookingStatus
  createdAt: string
}

export interface BookingInput {
  itemId: string
  name: string
  email: string
  quantity: number
  comment: string
}

export interface BookingDraft {
  itemId: string
  name: string
  email: string
  quantity: string
  comment: string
}

export interface CatalogFilters {
  search: string
  category: 'all' | CategoryId
}

export type BookingField = keyof BookingInput | 'form'
export type BookingErrors = Partial<Record<BookingField, string>>
