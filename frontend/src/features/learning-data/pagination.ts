export function parsePage(search: string): number | null {
  const values = new URLSearchParams(search).getAll('page')
  if (values.length === 0) return 1
  if (values.length !== 1 || !/^[1-9]\d*$/.test(values[0])) return null
  const page = Number(values[0])
  return Number.isSafeInteger(page) ? page : null
}

export function pageAddress({ pathname, search, hash }: { pathname: string; search: string; hash: string }, page: number) {
  const params = new URLSearchParams(search)
  if (page === 1) params.delete('page')
  else params.set('page', String(page))
  return { pathname, search: params.toString(), hash }
}
