export class HttpError extends Error {
  constructor(status, code, message, allow = '') {
    super(message)
    this.status = status
    this.code = code
    this.allow = allow
  }
}

export class StorageError extends Error {
  constructor(message, options) {
    super(message, options)
    this.name = 'StorageError'
  }
}
