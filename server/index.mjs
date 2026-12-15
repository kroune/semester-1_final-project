import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { itemWithRemaining, calculateRemaining } from './availability.mjs'
import { HttpError, StorageError } from './errors.mjs'
import { dataFile, readData, writeData } from './storage.mjs'
import { validateBookingPayload, validateCancellationPayload } from './validation.mjs'

const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '127.0.0.1'
const distDirectory = fileURLToPath(new URL('../dist', import.meta.url))
let mutationQueue = Promise.resolve()

function jsonResponse(response, status, value, allow = '') {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  }
  if (allow) headers.Allow = allow
  response.writeHead(status, headers)
  response.end(JSON.stringify(value))
}

function apiError(response, error) {
  if (error instanceof HttpError) {
    jsonResponse(
      response,
      error.status,
      { error: { code: error.code, message: error.message } },
      error.allow,
    )
    return
  }
  if (!(error instanceof StorageError)) console.error(error)
  jsonResponse(response, 500, {
    error: {
      code: 'STORAGE_ERROR',
      message: 'Не удалось прочитать или сохранить данные. Изменения не выполнены.',
    },
  })
}

async function bodyJson(request) {
  const contentType = request.headers['content-type']?.split(';')[0].trim().toLowerCase()
  if (contentType !== 'application/json') {
    throw new HttpError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'Отправьте JSON с Content-Type: application/json.',
    )
  }

  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > 64 * 1024) throw new HttpError(400, 'VALIDATION_ERROR', 'Слишком большой запрос.')
    chunks.push(chunk)
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'INVALID_JSON', 'Не удалось разобрать JSON в теле запроса.')
  }
}

function routeId(pathname, collection) {
  const match = pathname.match(new RegExp(`^/api/${collection}/([^/]+)/?$`))
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    throw new HttpError(404, 'NOT_FOUND', 'Запрошенный ресурс не найден.')
  }
}

function sortedBookings(bookings) {
  return bookings
    .slice()
    .reverse()
    .sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt))
}

function serializeMutation(task) {
  const result = mutationQueue.then(task, task)
  mutationQueue = result.then(
    () => undefined,
    () => undefined,
  )
  return result
}

async function apiRequest(request, response, pathname) {
  const method = request.method || 'GET'
  const itemId = routeId(pathname, 'items')
  const bookingId = routeId(pathname, 'bookings')

  if (pathname === '/api/items' || itemId !== null) {
    if (method !== 'GET')
      throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.', 'GET')
    const data = await readData()
    if (itemId !== null) {
      const item = data.items.find((candidate) => candidate.id === itemId)
      if (!item) throw new HttpError(404, 'NOT_FOUND', 'Акция с таким id не найдена.')
      jsonResponse(response, 200, itemWithRemaining(item, data.bookings))
      return
    }
    jsonResponse(
      response,
      200,
      data.items.map((item) => itemWithRemaining(item, data.bookings)),
    )
    return
  }

  if (pathname === '/api/bookings') {
    if (!['GET', 'POST'].includes(method)) {
      throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.', 'GET, POST')
    }
    if (method === 'GET') {
      const data = await readData()
      jsonResponse(response, 200, sortedBookings(data.bookings))
      return
    }

    const input = validateBookingPayload(await bodyJson(request))
    const booking = await serializeMutation(async () => {
      const data = await readData()
      const item = data.items.find((candidate) => candidate.id === input.itemId)
      if (!item) throw new HttpError(404, 'NOT_FOUND', 'Акция с таким id не найдена.')
      const remaining = calculateRemaining(item.capacity, item.id, data.bookings)
      if (input.quantity > remaining) {
        throw new HttpError(
          409,
          'CAPACITY_EXCEEDED',
          `Свободно только ${remaining} мест. Измените количество.`,
        )
      }
      const created = {
        id: randomUUID(),
        ...input,
        status: 'active',
        createdAt: new Date().toISOString(),
      }
      data.bookings.push(created)
      await writeData(data)
      return created
    })
    jsonResponse(response, 201, booking)
    return
  }

  if (bookingId !== null) {
    if (method !== 'PATCH') {
      throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.', 'PATCH')
    }
    validateCancellationPayload(await bodyJson(request))
    const booking = await serializeMutation(async () => {
      const data = await readData()
      const current = data.bookings.find((candidate) => candidate.id === bookingId)
      if (!current) throw new HttpError(404, 'NOT_FOUND', 'Заявка с таким id не найдена.')
      if (current.status === 'cancelled') return current
      const cancelled = { ...current, status: 'cancelled' }
      data.bookings[data.bookings.indexOf(current)] = cancelled
      await writeData(data)
      return cancelled
    })
    jsonResponse(response, 200, booking)
    return
  }

  throw new HttpError(404, 'NOT_FOUND', 'Маршрут API не найден.')
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

async function staticRequest(request, response, pathname) {
  if (!['GET', 'HEAD'].includes(request.method || 'GET')) {
    response.writeHead(405, { Allow: 'GET, HEAD' })
    response.end()
    return
  }

  try {
    const decoded = decodeURIComponent(pathname)
    let file = resolve(distDirectory, `.${decoded === '/' ? '/index.html' : decoded}`)
    if (file !== distDirectory && !file.startsWith(`${distDirectory}${sep}`)) {
      response.writeHead(404)
      response.end('Not found')
      return
    }
    if (!extname(file)) file = resolve(distDirectory, 'index.html')
    const content = await readFile(file)
    response.writeHead(200, {
      'Content-Type': mimeTypes[extname(file)] || 'application/octet-stream',
    })
    response.end(request.method === 'HEAD' ? undefined : content)
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('Сборка не найдена. Выполните npm run build.')
  }
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://localhost')
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      await apiRequest(request, response, url.pathname)
    } else {
      await staticRequest(request, response, url.pathname)
    }
  } catch (error) {
    if (!response.headersSent) apiError(response, error)
    else response.end()
  }
})

server.on('error', (error) => {
  console.error(`Сервер не запущен: ${error.message}`)
  process.exitCode = 1
})

server.listen(port, host, () => {
  console.log(`Рядом: http://${host}:${port}`)
  console.log(`Данные: ${dataFile}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
  })
}
