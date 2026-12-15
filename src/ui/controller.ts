import { ApiError } from '../api/client'
import type { ApiClient } from '../api/client'
import { ItemSelectEvent } from '../components/item-card'
import { isQuantityAvailable } from '../domain/availability'
import { bookingInputFromFormData, validateBookingInput } from '../domain/validation'
import { CATEGORIES } from '../models/types'
import type {
  Booking,
  BookingDraft,
  BookingErrors,
  BookingStatus,
  CatalogFilters,
  Item,
} from '../models/types'
import { clearDraft, loadDraft, saveDraft } from '../storage/draft'
import { loadFilters, saveFilters } from '../storage/filters'

function byId<T extends HTMLElement>(id: string, Type: new () => T): T {
  const element = document.getElementById(id)
  if (!(element instanceof Type)) throw new Error(`Не найден элемент #${id}`)
  return element
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof TypeError)
    return 'Сервер недоступен. Проверьте соединение и повторите запрос.'
  return 'Что-то пошло не так. Попробуйте ещё раз.'
}

function bookingStatusLabel(status: BookingStatus): string {
  return status === 'active' ? 'Действует' : 'Отменена'
}

function placeWord(quantity: number): string {
  const lastTwo = quantity % 100
  const last = quantity % 10
  if (lastTwo >= 11 && lastTwo <= 14) return 'мест'
  if (last === 1) return 'место'
  if (last >= 2 && last <= 4) return 'места'
  return 'мест'
}

export class AppController {
  private readonly search = byId('search', HTMLInputElement)
  private readonly category = byId('category', HTMLSelectElement)
  private readonly catalogCount = byId('catalog-count', HTMLElement)
  private readonly catalogStatus = byId('catalog-status', HTMLElement)
  private readonly catalogError = byId('catalog-error', HTMLElement)
  private readonly catalogEmpty = byId('catalog-empty', HTMLElement)
  private readonly catalogList = byId('catalog-list', HTMLElement)
  private readonly resetFiltersButton = byId('reset-filters', HTMLButtonElement)
  private readonly detailsEmpty = byId('details-empty', HTMLElement)
  private readonly details = byId('details', HTMLElement)
  private readonly form = byId('booking-form', HTMLFormElement)
  private readonly itemId = byId('item-id', HTMLInputElement)
  private readonly name = byId('name', HTMLInputElement)
  private readonly email = byId('email', HTMLInputElement)
  private readonly quantity = byId('quantity', HTMLInputElement)
  private readonly comment = byId('comment', HTMLTextAreaElement)
  private readonly commentCounter = byId('comment-counter', HTMLOutputElement)
  private readonly submit = byId('submit-booking', HTMLButtonElement)
  private readonly bookingsStatus = byId('bookings-status', HTMLElement)
  private readonly bookingsEmpty = byId('bookings-empty', HTMLElement)
  private readonly bookingsError = byId('bookings-error', HTMLElement)
  private readonly bookingsList = byId('bookings-list', HTMLElement)
  private readonly notice = byId('notice', HTMLElement)

  private items: Item[] = []
  private bookings: Booking[] = []
  private filters: CatalogFilters = { search: '', category: 'all' }
  private selectedId = ''
  private itemsLoading = false
  private bookingsLoading = false
  private itemsLoaded = false
  private bookingsLoaded = false
  private itemsError = ''
  private bookingsErrorMessage = ''
  private submitting = false
  private readonly cancelling = new Set<string>()

  constructor(private readonly api: ApiClient) {
    this.addCategories()
    this.restoreState()
    this.bindEvents()
    this.renderAll()
  }

  async start(): Promise<void> {
    await this.refreshData()
  }

  private addCategories(): void {
    const options = CATEGORIES.map((category) => {
      const option = document.createElement('option')
      option.value = category.id
      option.textContent = category.title
      return option
    })
    this.category.append(...options)
  }

  private restoreState(): void {
    const restoredFilters = loadFilters()
    const restoredDraft = loadDraft()
    this.filters = restoredFilters.filters
    this.search.value = this.filters.search
    this.category.value = this.filters.category

    if (restoredDraft.draft) {
      this.fillForm(restoredDraft.draft)
      this.selectedId = restoredDraft.draft.itemId
      this.itemId.value = this.selectedId
    }

    const warning = [restoredFilters.warning, restoredDraft.warning].filter(Boolean).join(' ')
    if (warning) this.showNotice(warning, true)
  }

  private bindEvents(): void {
    this.search.addEventListener('input', () => {
      this.filters.search = this.search.value
      this.keepFilters()
      this.renderCatalog()
    })
    this.category.addEventListener('change', () => {
      const selected = CATEGORIES.find((category) => category.id === this.category.value)
      this.filters.category = this.category.value === 'all' ? 'all' : (selected?.id ?? 'all')
      this.keepFilters()
      this.renderCatalog()
    })
    this.catalogList.addEventListener('defense-select', (event) => {
      if (event instanceof ItemSelectEvent) this.selectItem(event.detail.id)
    })
    this.resetFiltersButton.addEventListener('click', () => this.resetFilters())
    byId('empty-reset', HTMLButtonElement).addEventListener('click', () => this.resetFilters())
    byId('retry-items', HTMLButtonElement).addEventListener('click', () => void this.loadItems())
    byId('retry-bookings', HTMLButtonElement).addEventListener(
      'click',
      () => void this.loadBookings(),
    )
    byId('refresh-bookings', HTMLButtonElement).addEventListener('click', () => {
      void this.refreshData().then(([itemsOk, bookingsOk]) => {
        this.showNotice(
          itemsOk && bookingsOk
            ? 'Данные обновлены.'
            : 'Не все данные удалось обновить. Попробуйте ещё раз.',
          !(itemsOk && bookingsOk),
        )
      })
    })
    byId('save-draft', HTMLButtonElement).addEventListener('click', () => this.saveCurrentDraft())
    byId('clear-form', HTMLButtonElement).addEventListener('click', () => this.clearForm())
    this.comment.addEventListener('input', () => this.updateCommentCounter())
    this.form.addEventListener('submit', (event) => {
      event.preventDefault()
      void this.submitBooking()
    })
  }

  private keepFilters(): void {
    const warning = saveFilters(this.filters)
    if (warning) this.showNotice(warning, true)
  }

  private resetFilters(): void {
    this.filters = { search: '', category: 'all' }
    this.search.value = ''
    this.category.value = 'all'
    this.keepFilters()
    this.renderCatalog()
    this.search.focus()
  }

  private selectItem(id: string): void {
    if (!this.items.some((item) => item.id === id)) return
    this.selectedId = id
    this.itemId.value = id
    this.setFieldError(this.itemId, byId('item-id-error', HTMLElement), '')
    byId('form-error', HTMLElement).textContent = ''
    this.renderCatalog()
    this.renderDetails()
    if (window.matchMedia('(width <= 900px)').matches) {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      byId('booking-panel', HTMLElement).scrollIntoView({
        behavior: reducedMotion ? 'instant' : 'smooth',
        block: 'start',
      })
      byId('booking-title', HTMLElement).focus({ preventScroll: true })
    }
  }

  private async refreshData(): Promise<[boolean, boolean]> {
    return Promise.all([this.loadItems(), this.loadBookings()])
  }

  private async loadItems(): Promise<boolean> {
    this.itemsLoading = true
    this.renderCatalog()
    try {
      this.items = await this.api.getItems()
      this.itemsLoaded = true
      this.itemsError = ''
      this.checkSelectedItem()
      return true
    } catch (error) {
      const reason = errorMessage(error).replace(/\.+$/, '')
      this.itemsError = `Не удалось загрузить каталог: ${reason}. Повторите попытку.`
      return false
    } finally {
      this.itemsLoading = false
      this.renderCatalog()
      this.renderDetails()
    }
  }

  private async loadBookings(): Promise<boolean> {
    this.bookingsLoading = true
    this.renderBookings()
    try {
      this.bookings = await this.api.getBookings()
      this.bookingsLoaded = true
      this.bookingsErrorMessage = ''
      return true
    } catch (error) {
      this.bookingsErrorMessage = errorMessage(error)
      return false
    } finally {
      this.bookingsLoading = false
      this.renderBookings()
    }
  }

  private checkSelectedItem(): void {
    if (!this.selectedId) return
    if (this.items.some((item) => item.id === this.selectedId)) return
    this.selectedId = ''
    this.itemId.value = ''
    this.showNotice(
      'Акция из черновика больше недоступна. Остальные поля сохранены; выберите другую акцию.',
      true,
    )
  }

  private renderAll(): void {
    this.renderCatalog()
    this.renderDetails()
    this.renderBookings()
    this.updateCommentCounter()
  }

  private updateCommentCounter(): void {
    this.commentCounter.textContent = `Комментарий: ${this.comment.value.length} / 200`
  }

  private renderCatalog(): void {
    const query = this.filters.search.trim().toLocaleLowerCase('ru')
    const visible = this.items.filter(
      (item) =>
        (item.title.toLocaleLowerCase('ru').includes(query) ||
          item.description.toLocaleLowerCase('ru').includes(query)) &&
        (this.filters.category === 'all' || item.category === this.filters.category),
    )
    const filtersActive = this.filters.search !== '' || this.filters.category !== 'all'

    this.catalogCount.textContent = this.itemsLoaded
      ? `Показано ${visible.length} из ${this.items.length} акций`
      : 'Загружаем акции…'
    this.resetFiltersButton.hidden = !filtersActive
    this.catalogStatus.hidden = !this.itemsLoading || this.itemsLoaded
    this.catalogError.hidden = this.itemsError === ''
    if (this.itemsError) {
      const text = this.catalogError.querySelector('p')
      if (text) text.textContent = this.itemsError
    }

    if (this.itemsLoaded && this.items.length === 0 && !this.itemsLoading) {
      this.catalogStatus.hidden = false
      const text = this.catalogStatus.querySelector('p')
      if (text) text.textContent = 'В центре пока нет открытых акций. Загляните позже.'
    }

    this.catalogEmpty.hidden =
      !this.itemsLoaded || this.itemsLoading || this.items.length === 0 || visible.length > 0
    this.catalogList.hidden = visible.length === 0

    const cards = visible.map((item) => {
      const card = document.createElement('item-card')
      card.item = item
      card.selected = item.id === this.selectedId
      return card
    })
    this.catalogList.replaceChildren(...cards)
  }

  private selectedItem(): Item | null {
    return this.items.find((item) => item.id === this.selectedId) ?? null
  }

  private renderDetails(): void {
    const item = this.selectedItem()
    this.detailsEmpty.hidden = item !== null
    this.details.hidden = item === null
    if (item) {
      byId('details-category', HTMLElement).textContent =
        CATEGORIES.find((category) => category.id === item.category)?.title ?? item.category
      byId('details-title', HTMLElement).textContent = item.title
      byId('details-description', HTMLElement).textContent = item.description
      byId('details-feature', HTMLElement).textContent = item.feature
      byId('details-remaining', HTMLElement).textContent =
        `${item.remaining} из ${item.capacity} ${placeWord(item.capacity)}`
    }
    this.submit.disabled = this.submitting || !item || item.remaining === 0
    this.submit.textContent = this.submitting
      ? 'Сохраняем заявку…'
      : item?.remaining === 0
        ? 'Свободных мест нет'
        : 'Забронировать'
    this.form.setAttribute('aria-busy', String(this.submitting))
  }

  private renderBookings(): void {
    this.bookingsStatus.hidden = !this.bookingsLoading || this.bookingsLoaded
    this.bookingsError.hidden = this.bookingsErrorMessage === ''
    if (this.bookingsErrorMessage) {
      const text = this.bookingsError.querySelector('p')
      if (text) text.textContent = this.bookingsErrorMessage
    }
    this.bookingsEmpty.hidden =
      !this.bookingsLoaded || this.bookingsLoading || this.bookings.length > 0

    const dateFormatter = new Intl.DateTimeFormat('ru', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    })
    const cards = this.bookings.map((booking) => {
      const article = document.createElement('article')
      article.className = 'booking-card'
      article.dataset.testid = `booking-${booking.id}`

      const main = document.createElement('div')
      main.className = 'booking-card__main'
      const heading = document.createElement('div')
      heading.className = 'booking-card__heading'
      const title = document.createElement('h3')
      title.textContent =
        this.items.find((item) => item.id === booking.itemId)?.title ?? 'Акция недоступна'
      const status = document.createElement('span')
      status.className = `booking-card__status booking-card__status--${booking.status}`
      status.textContent = bookingStatusLabel(booking.status)
      heading.append(title, status)

      const meta = document.createElement('p')
      meta.className = 'booking-card__meta'
      meta.textContent = `${booking.name} · ${booking.quantity} ${placeWord(booking.quantity)} · ${dateFormatter.format(new Date(booking.createdAt))}`
      main.append(heading, meta)

      if (booking.comment) {
        const comment = document.createElement('p')
        comment.className = 'booking-card__comment'
        comment.textContent = `«${booking.comment}»`
        main.append(comment)
      }

      article.append(main)
      if (booking.status === 'active') {
        const button = document.createElement('button')
        button.className = 'text-button booking-card__cancel'
        button.type = 'button'
        button.textContent = this.cancelling.has(booking.id) ? 'Отменяем…' : 'Отменить заявку'
        button.disabled = this.cancelling.has(booking.id)
        button.addEventListener('click', () => void this.cancelBooking(booking.id))
        article.append(button)
      }
      return article
    })
    this.bookingsList.replaceChildren(...cards)
  }

  private async submitBooking(): Promise<void> {
    if (this.submitting) return
    this.clearErrors()
    const validation = validateBookingInput(bookingInputFromFormData(new FormData(this.form)))
    if (!validation.success) {
      this.showErrors(validation.errors)
      return
    }

    const item = this.selectedItem()
    if (!item || item.id !== validation.value.itemId) {
      this.showErrors({ itemId: 'Выберите доступную акцию из каталога.' })
      return
    }
    if (!isQuantityAvailable(validation.value.quantity, item.remaining)) {
      this.showErrors({
        quantity: `Сейчас свободно ${item.remaining} ${placeWord(item.remaining)}. Уменьшите количество.`,
      })
      return
    }

    this.submitting = true
    this.renderDetails()
    try {
      await this.api.createBooking(validation.value)
      this.clearFieldsAfterSuccess()
      const draftWarning = clearDraft()
      this.showNotice('Заявка сохранена. Остаток и список заявок обновлены.', false)
      const [itemsOk, bookingsOk] = await this.refreshData()
      if (!itemsOk || !bookingsOk) {
        this.showNotice(
          'Заявка сохранена, но данные на странице не обновились. Нажмите «Обновить данные». Повторно отправлять форму не нужно.',
          true,
        )
      } else if (draftWarning) {
        this.showNotice(`Заявка сохранена. ${draftWarning}`, true)
      }
    } catch (error) {
      const message = errorMessage(error)
      byId('form-error', HTMLElement).textContent =
        error instanceof ApiError && error.code === 'CAPACITY_EXCEEDED'
          ? `${message} Измените количество и попробуйте снова.`
          : `${message} Введённые данные сохранены. Перед повтором можно обновить список заявок.`
    } finally {
      this.submitting = false
      this.renderDetails()
    }
  }

  private async cancelBooking(id: string): Promise<void> {
    if (this.cancelling.has(id)) return
    this.cancelling.add(id)
    this.renderBookings()
    try {
      await this.api.cancelBooking(id)
      const [itemsOk, bookingsOk] = await this.refreshData()
      this.showNotice(
        itemsOk && bookingsOk
          ? 'Заявка отменена. Места снова доступны для бронирования.'
          : 'Заявка отменена, но страница не обновилась. Нажмите «Обновить данные».',
        !(itemsOk && bookingsOk),
      )
    } catch (error) {
      this.showNotice(`${errorMessage(error)} Заявка не отменена.`, true)
    } finally {
      this.cancelling.delete(id)
      this.renderBookings()
    }
  }

  private currentDraft(): BookingDraft {
    return {
      itemId: this.selectedId,
      name: this.name.value,
      email: this.email.value,
      quantity: this.quantity.value,
      comment: this.comment.value,
    }
  }

  private saveCurrentDraft(): void {
    const warning = saveDraft(this.currentDraft())
    this.showNotice(
      warning || 'Черновик сохранён в этом браузере. Он не бронирует места автоматически.',
      Boolean(warning),
    )
  }

  private fillForm(draft: BookingDraft): void {
    this.name.value = draft.name
    this.email.value = draft.email
    this.quantity.value = draft.quantity
    this.comment.value = draft.comment
  }

  private clearFieldsAfterSuccess(): void {
    this.name.value = ''
    this.email.value = ''
    this.quantity.value = '1'
    this.comment.value = ''
    this.clearErrors()
    this.updateCommentCounter()
  }

  private clearForm(): void {
    this.form.reset()
    this.selectedId = ''
    this.itemId.value = ''
    this.clearErrors()
    this.updateCommentCounter()
    const warning = clearDraft()
    this.renderCatalog()
    this.renderDetails()
    this.showNotice(
      warning || 'Форма и черновик очищены. Отправленные заявки сохранены.',
      Boolean(warning),
    )
  }

  private clearErrors(): void {
    this.showErrors({})
  }

  private showErrors(errors: BookingErrors): void {
    this.setFieldError(this.itemId, byId('item-id-error', HTMLElement), errors.itemId)
    this.setFieldError(this.name, byId('name-error', HTMLElement), errors.name)
    this.setFieldError(this.email, byId('email-error', HTMLElement), errors.email)
    this.setFieldError(this.quantity, byId('quantity-error', HTMLElement), errors.quantity)
    this.setFieldError(this.comment, byId('comment-error', HTMLElement), errors.comment)
    byId('form-error', HTMLElement).textContent = errors.form ?? ''
  }

  private setFieldError(
    field: HTMLInputElement | HTMLTextAreaElement,
    container: HTMLElement,
    message = '',
  ): void {
    container.textContent = message
    field.setAttribute('aria-invalid', String(Boolean(message)))
  }

  private showNotice(message: string, isError: boolean): void {
    this.notice.hidden = false
    this.notice.textContent = message
    this.notice.classList.toggle('notice--error', isError)
    this.notice.setAttribute('role', isError ? 'alert' : 'status')
  }
}
