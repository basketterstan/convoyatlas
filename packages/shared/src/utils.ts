export function formatCurrency(amount: number, currency = 'EUR'): string {
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency }).format(amount)
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(
    typeof date === 'string' ? new Date(date) : date
  )
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h}u ${m.toString().padStart(2, '0')}m`
}

export function calculateTripCost(params: {
  distanceKm: number
  durationMinutes: number
  loadingStops: number
  unloadingStops: number
  fuelSurcharge: boolean
  pricePerKm: number
  hourlyRate: number
  loadingSurcharge: number
  unloadingSurcharge: number
  fuelSurchargeAmount: number
  vatRate: number
}): {
  kmCost: number
  timeCost: number
  loadingCost: number
  unloadingCost: number
  fuelCost: number
  subtotal: number
  vatAmount: number
  total: number
} {
  const kmCost = params.distanceKm * params.pricePerKm
  const timeCost = (params.durationMinutes / 60) * params.hourlyRate
  const loadingCost = params.loadingStops * params.loadingSurcharge
  const unloadingCost = params.unloadingStops * params.unloadingSurcharge
  const fuelCost = params.fuelSurcharge ? params.fuelSurchargeAmount : 0
  const subtotal = kmCost + timeCost + loadingCost + unloadingCost + fuelCost
  const vatAmount = subtotal * (params.vatRate / 100)
  const total = subtotal + vatAmount
  return { kmCost, timeCost, loadingCost, unloadingCost, fuelCost, subtotal, vatAmount, total }
}

export function generateInvoiceNumber(prefix: string, sequence: number): string {
  const year = new Date().getFullYear()
  return `${prefix}${year}-${sequence.toString().padStart(4, '0')}`
}
