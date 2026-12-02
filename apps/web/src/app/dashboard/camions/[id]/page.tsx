import { CamionDetailClient } from './client'

export function generateStaticParams() { return [{ id: '_' }] }

export default function CamionDetailPage() {
  return <CamionDetailClient />
}
