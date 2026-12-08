import { LoaderCircle } from 'lucide-react'
import { cx } from '@/shared/lib/cx'
import styles from './Spinner.module.css'

type SpinnerProps = {
  /** Announced to screen readers. Omit when the surrounding element already conveys loading. */
  label?: string
  size?: number
  className?: string
}

export function Spinner({ label, size = 16, className }: SpinnerProps) {
  const icon = <LoaderCircle className={cx(styles.spinner, className)} size={size} aria-hidden />

  if (!label) return icon

  return (
    <span role="status" className={styles.wrapper}>
      {icon}
      <span className="visually-hidden">{label}</span>
    </span>
  )
}
