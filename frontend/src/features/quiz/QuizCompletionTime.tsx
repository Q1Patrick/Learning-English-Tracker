const formatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })

export default function QuizCompletionTime({ value }: { value: string }) {
  return <time dateTime={value}>{formatter.format(new Date(value))}</time>
}
