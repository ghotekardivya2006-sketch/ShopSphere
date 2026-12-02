import { apiUrl } from './apiClient.js'

export async function downloadAdminCsv(report, query) {
  const response = await fetch(apiUrl(`/api/admin/exports/${report}?${query}`), { credentials: 'include' })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.error || `Report export failed with status ${response.status}.`)
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `shopsphere-${report}.csv`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function rangeQuery(range, from, to) {
  const params = new URLSearchParams({ range })
  if (range === 'custom') {
    params.set('from', from)
    params.set('to', to)
  }
  return params.toString()
}
