import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { StorageError } from './errors.mjs'

export const seedFile = fileURLToPath(new URL('../data/seed.json', import.meta.url))
export const dataFile = resolve(
  process.env.DATA_FILE || fileURLToPath(new URL('../.runtime/data.json', import.meta.url)),
)

function validItem(item) {
  return (
    typeof item?.id === 'string' &&
    item.id.length > 0 &&
    typeof item.title === 'string' &&
    item.title.trim().length >= 3 &&
    item.title.trim().length <= 80 &&
    ['yard', 'park', 'sorting'].includes(item.category) &&
    typeof item.description === 'string' &&
    item.description.length >= 40 &&
    item.description.length <= 400 &&
    typeof item.feature === 'string' &&
    item.feature.length >= 1 &&
    item.feature.length <= 80 &&
    Number.isInteger(item.capacity) &&
    item.capacity >= 3 &&
    item.capacity <= 20
  )
}

function validBooking(booking) {
  return (
    typeof booking?.id === 'string' &&
    booking.id.length > 0 &&
    typeof booking.itemId === 'string' &&
    typeof booking.name === 'string' &&
    booking.name.trim().length >= 2 &&
    booking.name.trim().length <= 60 &&
    typeof booking.email === 'string' &&
    booking.email.length <= 120 &&
    Number.isInteger(booking.quantity) &&
    booking.quantity >= 1 &&
    booking.quantity <= 5 &&
    typeof booking.comment === 'string' &&
    booking.comment.length <= 200 &&
    (booking.status === 'active' || booking.status === 'cancelled') &&
    typeof booking.createdAt === 'string' &&
    !Number.isNaN(Date.parse(booking.createdAt))
  )
}

function validData(value) {
  if (
    typeof value !== 'object' ||
    value === null ||
    !Array.isArray(value.items) ||
    !Array.isArray(value.bookings) ||
    !value.items.every(validItem) ||
    !value.bookings.every(validBooking)
  ) {
    return false
  }

  const itemIds = new Set(value.items.map((item) => item.id))
  const bookingIds = new Set(value.bookings.map((booking) => booking.id))
  return (
    itemIds.size === value.items.length &&
    bookingIds.size === value.bookings.length &&
    value.bookings.every((booking) => itemIds.has(booking.itemId)) &&
    value.items.every(
      (item) =>
        value.bookings
          .filter((booking) => booking.itemId === item.id && booking.status === 'active')
          .reduce((total, booking) => total + booking.quantity, 0) <= item.capacity,
    )
  )
}

async function readJson(path) {
  let text
  try {
    text = await readFile(path, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') return null
    throw new StorageError('Не удалось прочитать файл данных.', { cause: error })
  }

  try {
    const value = JSON.parse(text)
    if (!validData(value)) throw new Error('invalid schema')
    return value
  } catch (error) {
    throw new StorageError('Файл данных повреждён. Восстановите его вручную или выполните seed.', {
      cause: error,
    })
  }
}

let initialization = null

export async function writeData(data) {
  const temporary = `${dataFile}.${process.pid}.tmp`
  try {
    await mkdir(dirname(dataFile), { recursive: true })
    await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
    await rename(temporary, dataFile)
  } catch (error) {
    await rm(temporary, { force: true }).catch(() => {})
    throw new StorageError('Не удалось записать файл данных. Изменения не сохранены.', {
      cause: error,
    })
  }
}

export async function readData() {
  const current = await readJson(dataFile)
  if (current) return current
  if (!initialization) {
    initialization = resetData().finally(() => {
      initialization = null
    })
  }
  return initialization
}

export async function resetData() {
  const seed = await readJson(seedFile)
  if (!seed) throw new StorageError('Не найден исходный каталог.')
  await writeData(seed)
  return seed
}
