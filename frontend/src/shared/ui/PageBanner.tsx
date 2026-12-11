import type { ReactNode, Ref } from 'react'
import type { LucideIcon } from 'lucide-react'
import './tracker-ui.css'

export default function PageBanner({
  id, title, description, icon: Icon, headingRef, children,
}: {
  id: string
  title: string
  description: string
  icon: LucideIcon
  headingRef?: Ref<HTMLHeadingElement>
  children?: ReactNode
}) {
  return (
    <header className="tracker-banner tracker-enter">
      <div className="tracker-banner__copy">
        <span className="tracker-banner__icon" aria-hidden="true"><Icon size={23} /></span>
        <div>
          <h1 id={id} ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h1>
          <p>{description}</p>
        </div>
      </div>
      {children}
    </header>
  )
}
