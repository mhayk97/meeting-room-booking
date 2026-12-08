import type { LucideIcon } from 'lucide-react'
import { cx } from '@/shared/lib/cx'
import { Button, type ButtonProps } from '../Button/Button'
import styles from './IconButton.module.css'

type IconButtonProps = Omit<ButtonProps, 'children' | 'aria-label'> & {
  icon: LucideIcon
  /** Required: icon-only buttons need an accessible name. Also shown as a native tooltip. */
  label: string
}

export function IconButton({
  icon: Icon,
  label,
  variant = 'ghost',
  size = 'md',
  isLoading,
  className,
  ...props
}: IconButtonProps) {
  return (
    <Button
      variant={variant}
      size={size}
      isLoading={isLoading}
      aria-label={label}
      title={label}
      className={cx(styles.iconButton, styles[size], className)}
      {...props}
    >
      {!isLoading && <Icon size={size === 'sm' ? 16 : 18} aria-hidden />}
    </Button>
  )
}
