import { dataFile, resetData } from './storage.mjs'

try {
  await resetData()
  console.log(`Учебные данные сброшены: ${dataFile}`)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
