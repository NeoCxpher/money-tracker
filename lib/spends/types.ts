export type Category = { id: string; name: string }

export type Spend = {
  id: string
  category_id: string
  amount_paise: number
  note: string
  /** YYYY-MM-DD in the person's own time zone. */
  spent_on: string
  created_at: string
}

export type CategoryTotal = { category_id: string; paise: number }
