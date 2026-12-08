import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from '../Button/Button'
import { Alert } from './Alert'

describe('Alert', () => {
  it('announces errors immediately with role="alert"', () => {
    render(
      <Alert tone="error" title="Slot taken" action={<Button>Retry</Button>}>
        Someone else booked this time.
      </Alert>,
    )

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Slot taken')
    expect(alert).toHaveTextContent('Someone else booked this time.')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it.each(['info', 'warning', 'success'] as const)('uses a polite status role for %s', (tone) => {
    render(<Alert tone={tone}>Note</Alert>)
    expect(screen.getByRole('status')).toHaveTextContent('Note')
  })
})
