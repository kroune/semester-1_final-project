import { describe, expect, it, vi } from 'vitest'
import { createApiClient } from '../src/api/client'
import type { Item } from '../src/models/types'

const item: Item = {
  id: 'item-a',
  title: 'Чистый двор',
  category: 'yard',
  description: 'Убираем листья и мусор во дворе вместе с соседями и координатором акции.',
  feature: 'Для новичков',
  capacity: 5,
  remaining: 5,
}

describe('U4: API-клиент', () => {
  it('разбирает успешный ответ', async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify([item]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    const api = createApiClient(transport)
    await expect(api.getItems()).resolves.toEqual([item])
    expect(transport).toHaveBeenCalledOnce()
  })

  it('сохраняет статус и код ошибочного HTTP-ответа', async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 'CAPACITY_EXCEEDED', message: 'Мест нет' } }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    const api = createApiClient(transport)
    await expect(api.getItems()).rejects.toMatchObject({
      status: 409,
      code: 'CAPACITY_EXCEEDED',
      message: 'Мест нет',
    })
  })

  it('не превращает отказ сети в успех', async () => {
    const transport = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed'))
    const api = createApiClient(transport)
    await expect(api.getBookings()).rejects.toThrow('fetch failed')
  })

  it('отклоняет неверные данные даже при HTTP 200', async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify([{ id: 'broken' }]), { status: 200 }))
    const api = createApiClient(transport)
    await expect(api.getItems()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })
})
