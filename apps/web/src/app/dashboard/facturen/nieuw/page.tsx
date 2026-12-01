import { NieuweFactuurForm } from '@/components/forms/NieuweFactuurForm'

export default function NieuweFactuurPage() {
  return (
    <div className="p-8 max-w-3xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Factuur aanmaken</h1>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><NieuweFactuurForm /></div>
    </div>
  )
}
