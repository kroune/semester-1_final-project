import { parseBooking, parseBookings, parseItem, parseItems } from '../models/guards'
import type { Booking, BookingInput, Item } from '../models/types'
import { isRecord } from '../domain/validation'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function responseJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    throw new ApiError('Сервер вернул нечитаемый ответ.', response.status, 'INVALID_RESPONSE')
  }
}

async function request<T>(
  fetcher: typeof fetch,
  path: string,
  init: RequestInit,
  parse: (value: unknown) => T,
): Promise<T> {
  const response = await fetcher(path, init)
  const body = await responseJson(response)

  if (!response.ok) {
    const error = isRecord(body) && isRecord(body.error) ? body.error : null
    throw new ApiError(
      error && typeof error.message === 'string'
        ? error.message
        : `Запрос завершился с ошибкой ${response.status}.`,
      response.status,
      error && typeof error.code === 'string' ? error.code : 'HTTP_ERROR',
    )
  }

  try {
    return parse(body)
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      error instanceof Error ? error.message : 'Сервер вернул неверные данные.',
      response.status,
      'INVALID_RESPONSE',
    )
  }
}

export function createApiClient(fetcher: typeof fetch = globalThis.fetch.bind(globalThis)) {
  const jsonHeaders = { 'Content-Type': 'application/json' }

  return {
    getItems: (): Promise<Item[]> => request(fetcher, '/api/items', {}, parseItems),
    getItem: (id: string): Promise<Item> =>
      request(fetcher, `/api/items/${encodeURIComponent(id)}`, {}, parseItem),
    getBookings: (): Promise<Booking[]> => request(fetcher, '/api/bookings', {}, parseBookings),
    createBooking: (input: BookingInput): Promise<Booking> =>
      request(
        fetcher,
        '/api/bookings',
        { method: 'POST', headers: jsonHeaders, body: JSON.stringify(input) },
        parseBooking,
      ),
    cancelBooking: (id: string): Promise<Booking> =>
      request(
        fetcher,
        `/api/bookings/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers: jsonHeaders,
          body: JSON.stringify({ status: 'cancelled' }),
        },
        parseBooking,
      ),
  }
}

export type ApiClient = ReturnType<typeof createApiClient>
