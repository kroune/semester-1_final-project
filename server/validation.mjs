import { HttpError } from './errors.mjs'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const bookingFields = ['itemId', 'name', 'email', 'quantity', 'comment']

function invalid(message) {
  throw new HttpError(400, 'VALIDATION_ERROR', message)
}

export function validateBookingPayload(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    invalid('Ожидался объект с данными заявки.')
  }
  if (Object.keys(value).some((key) => !bookingFields.includes(key))) {
    invalid('В запросе есть неизвестные поля.')
  }
  if (typeof value.itemId !== 'string' || value.itemId.trim() === '') {
    invalid('Поле itemId должно содержать id акции.')
  }
  if (
    typeof value.name !== 'string' ||
    value.name.trim().length < 2 ||
    value.name.trim().length > 60
  ) {
    invalid('Имя должно содержать от 2 до 60 символов.')
  }
  if (typeof value.email !== 'string') invalid('Поле email должно быть строкой.')
  const email = value.email.trim()
  if (email.length > 120 || !emailPattern.test(email)) {
    invalid('Email должен соответствовать формату name@example.ru.')
  }
  if (!Number.isInteger(value.quantity) || value.quantity < 1 || value.quantity > 5) {
    invalid('Количество должно быть целым числом от 1 до 5.')
  }
  if (
    value.comment !== undefined &&
    (typeof value.comment !== 'string' || value.comment.length > 200)
  ) {
    invalid('Комментарий должен быть строкой не длиннее 200 символов.')
  }

  return {
    itemId: value.itemId.trim(),
    name: value.name.trim(),
    email,
    quantity: value.quantity,
    comment: value.comment ?? '',
  }
}

export function validateCancellationPayload(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    invalid('Ожидался объект со статусом заявки.')
  }
  if (Object.keys(value).length !== 1 || value.status !== 'cancelled') {
    invalid('Допустимо только поле status со значением cancelled.')
  }
  return { status: 'cancelled' }
}
