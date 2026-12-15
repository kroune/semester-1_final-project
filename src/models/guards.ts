import { CATEGORIES } from './types'
import type { Booking, Item } from './types'
import { isRecord } from '../domain/validation'

export function isItem(value: unknown): value is Item {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.title === 'string' &&
    value.title.length >= 3 &&
    value.title.length <= 80 &&
    typeof value.category === 'string' &&
    CATEGORIES.some((category) => category.id === value.category) &&
    typeof value.description === 'string' &&
    value.description.length >= 40 &&
    value.description.length <= 400 &&
    typeof value.feature === 'string' &&
    value.feature.length >= 1 &&
    value.feature.length <= 80 &&
    typeof value.capacity === 'number' &&
    Number.isInteger(value.capacity) &&
    value.capacity >= 3 &&
    value.capacity <= 20 &&
    typeof value.remaining === 'number' &&
    Number.isInteger(value.remaining) &&
    value.remaining >= 0 &&
    value.remaining <= value.capacity
  )
}

export function isBooking(value: unknown): value is Booking {
  if (!isRecord(value)) return false
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.itemId === 'string' &&
    value.itemId.length > 0 &&
    typeof value.name === 'string' &&
    typeof value.email === 'string' &&
    typeof value.quantity === 'number' &&
    Number.isInteger(value.quantity) &&
    typeof value.comment === 'string' &&
    (value.status === 'active' || value.status === 'cancelled') &&
    typeof value.createdAt === 'string' &&
    !Number.isNaN(Date.parse(value.createdAt))
  )
}

export function parseItems(value: unknown): Item[] {
  if (!Array.isArray(value) || !value.every(isItem)) {
    throw new Error('Сервер вернул неверный каталог.')
  }
  return value
}

export function parseItem(value: unknown): Item {
  if (!isItem(value)) throw new Error('Сервер вернул неверное предложение.')
  return value
}

export function parseBookings(value: unknown): Booking[] {
  if (!Array.isArray(value) || !value.every(isBooking)) {
    throw new Error('Сервер вернул неверный список заявок.')
  }
  return value
}

export function parseBooking(value: unknown): Booking {
  if (!isBooking(value)) throw new Error('Сервер вернул неверную заявку.')
  return value
}
