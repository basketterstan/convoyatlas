import { KlantForm } from '@/components/forms/KlantForm'

export default function NieuweKlantPage() {
  return (
    <div className="p-8 max-w-xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Klant toevoegen</h1>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><KlantForm /></div>
    </div>
  )
}
