'use client'

import { useLang } from '@/contexts/LanguageContext'
import { CamionForm } from '@/components/forms/CamionForm'

export default function NieuwCamionPage() {
  const { t } = useLang()
  return (
    <div className="p-8 max-w-xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">{t('newVehicle')}</h1>
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <CamionForm />
      </div>
    </div>
  )
}
