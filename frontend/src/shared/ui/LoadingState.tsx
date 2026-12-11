import './tracker-ui.css'

export default function LoadingState({ children }: { children: string }) {
  return (
    <div className="learning-panel tracker-loading" role="status">
      <p>{children}</p>
      <span aria-hidden="true" />
      <span aria-hidden="true" />
    </div>
  )
}
