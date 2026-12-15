import type { Booking } from '../models/types'

export function calculateRemaining(
  capacity: number,
  itemId: string,
  bookings: readonly Booking[],
): number {
  const reserved = bookings.reduce(
    (total, booking) =>
      booking.itemId === itemId && booking.status === 'active' ? total + booking.quantity : total,
    0,
  )
  return capacity - reserved
}

export function isQuantityAvailable(quantity: number, remaining: number): boolean {
  return (
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity <= 5 &&
    Number.isInteger(remaining) &&
    remaining >= 0 &&
    quantity <= remaining
  )
}
