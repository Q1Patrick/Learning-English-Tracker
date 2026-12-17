export const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
export const formatScore = (value: number) => `${number.format(value)}%`

export function localReviewTime(timeZone: string) {
  const formatter = (zone: string) => ({
    zone,
    time: new Intl.DateTimeFormat('vi-VN', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }),
  })
  try {
    return formatter(timeZone)
  } catch {
    // An older browser may lack the profile time zone. Label its UTC fallback explicitly.
    return formatter('UTC')
  }
}
