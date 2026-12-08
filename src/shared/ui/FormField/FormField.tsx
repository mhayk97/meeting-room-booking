import { useId, type ReactNode } from 'react'
import { cx } from '@/shared/lib/cx'
import styles from './FormField.module.css'

export type FieldControlProps = {
  id: string
  'aria-invalid': boolean
  'aria-describedby'?: string
}

type FormFieldProps = {
  label: string
  error?: string
  hint?: string
  className?: string
  /** Receives the props that connect the control to its label, hint and error. */
  children: (control: FieldControlProps) => ReactNode
}

export function FormField({ label, error, hint, className, children }: FormFieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cx(styles.field, className)}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy })}
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  )
}
