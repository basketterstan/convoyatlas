import { RitForm } from '@/components/forms/RitForm'

export default function NieuweRitPage() {
  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Rit toevoegen</h1>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><RitForm /></div>
    </div>
  )
}
