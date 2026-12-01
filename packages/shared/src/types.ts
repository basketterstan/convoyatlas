export type UserRole = 'admin' | 'driver'

export interface Profile {
  id: string
  full_name: string
  email: string
  role: UserRole
  company_id: string
  created_at: string
}

export interface Company {
  id: string
  name: string
  address: string
  city: string
  postal_code: string
  country: string
  vat_number: string | null
  iban: string | null
  phone: string | null
  email: string | null
  logo_url: string | null
  default_vat_rate: number
  created_at: string
}

export interface Client {
  id: string
  company_id: string
  name: string
  address: string
  city: string
  postal_code: string
  country: string
  vat_number: string | null
  email: string | null
  phone: string | null
  created_at: string
}

export interface Tariff {
  id: string
  company_id: string
  client_id: string | null
  name: string
  price_per_km: number
  hourly_rate: number
  loading_surcharge: number
  unloading_surcharge: number
  fuel_surcharge: number
  vat_rate: number
  created_at: string
}

export interface Trip {
  id: string
  company_id: string
  driver_id: string
  client_id: string
  tariff_id: string
  invoice_id: string | null
  start_address: string | null
  end_address: string | null
  start_lat: number | null
  start_lng: number | null
  end_lat: number | null
  end_lng: number | null
  start_time: string
  end_time: string | null
  distance_km: number | null
  duration_minutes: number | null
  loading_stops: number
  unloading_stops: number
  fuel_surcharge: boolean
  notes: string | null
  status: 'in_progress' | 'completed' | 'invoiced'
  created_at: string
}

export interface Invoice {
  id: string
  company_id: string
  client_id: string
  invoice_number: string
  issue_date: string
  due_date: string
  status: 'draft' | 'sent' | 'paid' | 'overdue'
  subtotal: number
  vat_amount: number
  total: number
  notes: string | null
  pdf_url: string | null
  created_at: string
}

export interface InvoiceItem {
  id: string
  invoice_id: string
  trip_id: string | null
  description: string
  quantity: number
  unit_price: number
  vat_rate: number
  total: number
}
