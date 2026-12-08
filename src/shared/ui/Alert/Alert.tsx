import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from '@/shared/lib/cx'
import styles from './Alert.module.css'

export type AlertTone = 'error' | 'warning' | 'info' | 'success'

const ICONS: Record<AlertTone, LucideIcon> = {
  error: CircleAlert,
  warning: TriangleAlert,
  info: Info,
  success: CircleCheck,
}

type AlertProps = {
  tone?: AlertTone
  title?: string
  children?: ReactNode
  /** Optional action, e.g. a retry button. */
  action?: ReactNode
  className?: string
}

/** Errors interrupt screen readers (role="alert"); other tones are announced politely. */
export function Alert({ tone = 'info', title, children, action, className }: AlertProps) {
  const Icon = ICONS[tone]

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx(styles.alert, styles[tone], className)}
    >
      <Icon className={styles.icon} size={18} aria-hidden />
      <div className={styles.body}>
        {title && <p className={styles.title}>{title}</p>}
        {children && <div className={styles.content}>{children}</div>}
      </div>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  )
}
