import type { BookingErrors, BookingInput } from '../models/types'

export type BookingValidation =
  { success: true; value: BookingInput } | { success: false; errors: BookingErrors }

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isEmail(value: string): boolean {
  return value.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function validateBookingInput(value: unknown): BookingValidation {
  if (!isRecord(value)) {
    return { success: false, errors: { form: 'Проверьте данные формы.' } }
  }

  const allowed = ['itemId', 'name', 'email', 'quantity', 'comment']
  const errors: BookingErrors = {}
  const itemId = typeof value.itemId === 'string' ? value.itemId.trim() : ''
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  const email = typeof value.email === 'string' ? value.email.trim() : ''
  const quantity = typeof value.quantity === 'number' ? value.quantity : Number.NaN
  const comment = typeof value.comment === 'string' ? value.comment : ''

  if (Object.keys(value).some((key) => !allowed.includes(key))) {
    errors.form = 'В данных есть неизвестные поля.'
  }
  if (itemId === '') errors.itemId = 'Выберите акцию из каталога.'
  if (name.length < 2 || name.length > 60) {
    errors.name = 'Введите имя от 2 до 60 символов.'
  }
  if (!isEmail(email)) errors.email = 'Введите email в формате name@example.ru.'
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 5) {
    errors.quantity = 'Укажите целое число от 1 до 5.'
  }
  if (
    value.comment !== undefined &&
    (typeof value.comment !== 'string' || value.comment.length > 200)
  ) {
    errors.comment = 'Комментарий должен быть не длиннее 200 символов.'
  }

  if (Object.keys(errors).length > 0) return { success: false, errors }

  return {
    success: true,
    value: { itemId, name, email, quantity, comment },
  }
}

function formValue(formData: FormData, key: string): FormDataEntryValue | null {
  return formData.get(key)
}

export function bookingInputFromFormData(formData: FormData): unknown {
  const rawQuantity = formValue(formData, 'quantity')
  const quantityText = typeof rawQuantity === 'string' ? rawQuantity.trim() : ''
  const isNumeric = /^-?\d+(?:\.\d+)?$/.test(quantityText)

  return {
    itemId: formValue(formData, 'itemId'),
    name: formValue(formData, 'name'),
    email: formValue(formData, 'email'),
    quantity: quantityText !== '' && isNumeric ? Number(quantityText) : Number.NaN,
    comment: formValue(formData, 'comment') ?? '',
  }
}
