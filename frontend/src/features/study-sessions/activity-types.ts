export const activityTypes = {
  speaking: 'Nói', listening: 'Nghe', reading: 'Đọc', writing: 'Viết', vocabulary: 'Từ vựng', grammar: 'Ngữ pháp',
} as const

export type ActivityType = keyof typeof activityTypes

export function isActivityType(value: unknown): value is ActivityType {
  return typeof value === 'string' && Object.hasOwn(activityTypes, value)
}
