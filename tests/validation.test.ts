import { describe, expect, it } from 'vitest'
import { bookingInputFromFormData, validateBookingInput } from '../src/domain/validation'

function validInput() {
  return {
    itemId: 'item-a',
    name: ' Алексей ',
    email: ' hello@example.ru ',
    quantity: 2,
    comment: ' <b>пример</b> ',
  }
}

describe('U3: внешний ввод', () => {
  it('отклоняет пустые значения', () => {
    const result = validateBookingInput({ itemId: '', name: ' ', email: '', quantity: Number.NaN })
    expect(result).toMatchObject({
      success: false,
      errors: {
        itemId: expect.any(String),
        name: expect.any(String),
        email: expect.any(String),
        quantity: expect.any(String),
      },
    })
  })

  it('отклоняет неверные типы, границы и неизвестные поля', () => {
    expect(validateBookingInput(null).success).toBe(false)
    expect(validateBookingInput({ ...validInput(), quantity: '2' }).success).toBe(false)
    expect(validateBookingInput({ ...validInput(), quantity: 2.5 }).success).toBe(false)
    expect(validateBookingInput({ ...validInput(), extra: true })).toMatchObject({
      success: false,
      errors: { form: expect.any(String) },
    })
  })

  it('нормализует разрешённые поля и сохраняет комментарий', () => {
    expect(validateBookingInput(validInput())).toEqual({
      success: true,
      value: {
        itemId: 'item-a',
        name: 'Алексей',
        email: 'hello@example.ru',
        quantity: 2,
        comment: ' <b>пример</b> ',
      },
    })
  })

  it('преобразует количество из FormData после trim', () => {
    const form = new FormData()
    form.set('itemId', 'item-a')
    form.set('name', 'Алексей')
    form.set('email', 'hello@example.ru')
    form.set('quantity', ' 2 ')
    form.set('comment', '')
    expect(validateBookingInput(bookingInputFromFormData(form))).toMatchObject({
      success: true,
      value: { quantity: 2 },
    })
  })

  it('не превращает пустое количество в ноль', () => {
    const form = new FormData()
    form.set('quantity', '')
    const input = bookingInputFromFormData(form)
    expect(validateBookingInput(input).success).toBe(false)
  })
})
