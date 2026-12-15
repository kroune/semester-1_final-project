export function calculateRemaining(capacity, itemId, bookings) {
  return bookings.reduce(
    (remaining, booking) =>
      booking.itemId === itemId && booking.status === 'active'
        ? remaining - booking.quantity
        : remaining,
    capacity,
  )
}

export function itemWithRemaining(item, bookings) {
  return { ...item, remaining: calculateRemaining(item.capacity, item.id, bookings) }
}
