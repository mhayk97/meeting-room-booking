import type { ComponentProps } from 'react'
import { cx } from '@/shared/lib/cx'
import controls from '../controls.module.css'

export function TextInput({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return <input type={type} className={cx(controls.control, className)} {...props} />
}
