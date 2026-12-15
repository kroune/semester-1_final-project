import { CATEGORIES } from '../models/types'
import type { Item } from '../models/types'

function required<T>(value: T | null): T {
  if (value === null) throw new Error('Не удалось создать карточку акции')
  return value
}

export class ItemSelectEvent extends CustomEvent<{ id: string }> {
  constructor(id: string) {
    super('defense-select', { detail: { id }, bubbles: true, composed: true })
  }
}

export class ItemCard extends HTMLElement {
  static readonly tagName = 'item-card'

  private data: Item | null = null
  private selectedValue = false
  private connection: AbortController | null = null
  private readonly button: HTMLButtonElement
  private readonly category: HTMLElement
  private readonly titleElement: HTMLElement
  private readonly description: HTMLElement
  private readonly feature: HTMLElement
  private readonly availability: HTMLElement
  private readonly capacity: HTMLElement
  private readonly action: HTMLElement

  constructor() {
    super()
    const root = this.attachShadow({ mode: 'open' })
    root.innerHTML = `
      <style>
        :host { display: block; height: 100%; }
        * { box-sizing: border-box; }
        .item-card__button {
          width: 100%; height: 100%; min-height: 250px; padding: 20px;
          display: flex; flex-direction: column; gap: 12px; text-align: left;
          color: #20352a; background: #fff; border: 1px solid #d7ded6;
          border-radius: 6px; cursor: pointer; font: inherit;
          transition: border-color 150ms ease;
        }
        .item-card__button:hover { border-color: #286b45; }
        .item-card__button:focus-visible { outline: 2px solid #286b45; outline-offset: 3px; }
        .item-card__button[aria-pressed="true"] { padding: 19px; background: #f0f5ed; border: 2px solid #286b45; }
        .item-card__button:disabled { cursor: not-allowed; opacity: .6; }
        .item-card__top, .item-card__bottom { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .item-card__category { color: #286b45; font-size: 13px; font-weight: 700; }
        .item-card__availability { color: #66736a; font-size: 13px; white-space: nowrap; }
        .item-card__availability--empty { color: #a13f2d; }
        .item-card__title { display: block; font-size: 22px; font-weight: 700; line-height: 1.25; }
        .item-card__description { display: block; color: #66736a; font-size: 14px; line-height: 1.5; }
        .item-card__feature { display: block; margin-top: auto; padding-top: 12px; border-top: 1px solid #d7ded6; color: #66736a; font-size: 13px; }
        .item-card__feature-value { color: #20352a; }
        .item-card__bottom { color: #66736a; font-size: 13px; }
        .item-card__action { color: #286b45; font-weight: 700; white-space: nowrap; }
        @media (prefers-reduced-motion: reduce) { .item-card__button { transition: none; } }
      </style>
      <button class="item-card__button" type="button" aria-pressed="false">
        <span class="item-card__top"><span class="item-card__category"></span><span class="item-card__availability"></span></span>
        <span class="item-card__title"></span>
        <span class="item-card__description"></span>
        <span class="item-card__feature">Тип участия: <span class="item-card__feature-value"></span></span>
        <span class="item-card__bottom"><span class="item-card__meta"></span><span class="item-card__action">Выбрать</span></span>
      </button>`
    this.button = required(root.querySelector('button'))
    this.category = required(root.querySelector<HTMLElement>('.item-card__category'))
    this.titleElement = required(root.querySelector<HTMLElement>('.item-card__title'))
    this.description = required(root.querySelector<HTMLElement>('.item-card__description'))
    this.feature = required(root.querySelector<HTMLElement>('.item-card__feature-value'))
    this.availability = required(root.querySelector<HTMLElement>('.item-card__availability'))
    this.capacity = required(root.querySelector<HTMLElement>('.item-card__meta'))
    this.action = required(root.querySelector<HTMLElement>('.item-card__action'))
  }

  connectedCallback(): void {
    this.connection?.abort()
    this.connection = new AbortController()
    this.button.addEventListener(
      'click',
      () => {
        if (this.data) this.dispatchEvent(new ItemSelectEvent(this.data.id))
      },
      { signal: this.connection.signal },
    )
    this.render()
  }

  disconnectedCallback(): void {
    this.connection?.abort()
    this.connection = null
  }

  get item(): Item | null {
    return this.data
  }

  set item(value: Item | null) {
    this.data = value
    this.render()
  }

  get selected(): boolean {
    return this.selectedValue
  }

  set selected(value: boolean) {
    this.selectedValue = value
    this.render()
  }

  private render(): void {
    const item = this.data
    this.button.disabled = !item || item.remaining === 0
    this.button.setAttribute('aria-pressed', String(this.selectedValue))
    this.toggleAttribute('selected', this.selectedValue)
    if (!item) return

    this.dataset.itemId = item.id
    this.dataset.testid = `item-${item.id}`
    this.button.setAttribute(
      'aria-label',
      `${item.title}. ${this.selectedValue ? 'Выбрано' : 'Выбрать акцию'}. Свободно ${item.remaining} из ${item.capacity}`,
    )
    this.category.textContent =
      CATEGORIES.find((category) => category.id === item.category)?.title ?? item.category
    this.titleElement.textContent = item.title
    this.description.textContent = item.description
    this.feature.textContent = item.feature
    this.availability.textContent = item.remaining === 0 ? 'Мест нет' : `${item.remaining} свободно`
    this.availability.classList.toggle('item-card__availability--empty', item.remaining === 0)
    this.capacity.textContent = `Всего ${item.capacity} мест`
    this.action.textContent = this.selectedValue ? 'Выбрано' : 'Выбрать'
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'item-card': ItemCard
  }
}

if (!customElements.get(ItemCard.tagName)) {
  customElements.define(ItemCard.tagName, ItemCard)
}
