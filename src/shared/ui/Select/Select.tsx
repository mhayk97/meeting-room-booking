import { ChevronDown } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cx } from '@/shared/lib/cx'
import controls from '../controls.module.css'
import styles from './Select.module.css'

/** Native select (best keyboard and mobile support) with consistent styling. */
export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <span className={cx(styles.wrapper, className)}>
      <select className={cx(controls.control, styles.select)} {...props}>
        {children}
      </select>
      <ChevronDown className={styles.chevron} size={16} aria-hidden />
    </span>
  )
}
