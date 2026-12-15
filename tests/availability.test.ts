import { describe, expect, it } from 'vitest'
import { calculateRemaining, isQuantityAvailable } from '../src/domain/availability'
import type { Booking } from '../src/models/types'

let sequence = 0
function booking(overrides: Partial<Booking> = {}): Booking {
  sequence += 1
  return {
    id: `booking-${sequence}`,
    itemId: 'item-a',
    name: 'Тестовый участник',
    email: 'test@example.ru',
    quantity: 1,
    comment: '',
    status: 'active',
    createdAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  }
}

describe('U1: расчёт остатка', () => {
  it('не меняет ёмкость без заявок', () => {
    expect(calculateRemaining(5, 'item-a', [])).toBe(5)
  })

  it('учитывает только активные заявки нужного предложения', () => {
    const bookings = [
      booking({ quantity: 2 }),
      booking({ quantity: 1 }),
      booking({ itemId: 'item-b', quantity: 5 }),
      booking({ quantity: 4, status: 'cancelled' }),
    ]
    expect(calculateRemaining(5, 'item-a', bookings)).toBe(2)
  })

  it('не изменяет исходный массив', () => {
    const bookings = [booking({ quantity: 2 }), booking({ status: 'cancelled' })]
    const snapshot = bookings.map((item) => ({ ...item }))
    calculateRemaining(8, 'item-a', bookings)
    expect(bookings).toEqual(snapshot)
  })
})

describe('U2: допустимость количества', () => {
  it.each([1, 5])('принимает границу %i при достаточном остатке', (quantity) => {
    expect(isQuantityAvailable(quantity, 5)).toBe(true)
  })

  it.each([0, 2.5, 6])('отклоняет количество %i', (quantity) => {
    expect(isQuantityAvailable(quantity, 8)).toBe(false)
  })

  it('принимает точный остаток и отклоняет превышение', () => {
    expect(isQuantityAvailable(3, 3)).toBe(true)
    expect(isQuantityAvailable(4, 3)).toBe(false)
  })

  it('не разрешает бронирование при нулевом остатке', () => {
    expect(isQuantityAvailable(1, 0)).toBe(false)
  })
})
