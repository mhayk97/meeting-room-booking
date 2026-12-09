import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/global.css'
import { App } from '@/app/App'

async function enableMocking(): Promise<void> {
  const { startMockApi } = await import('@/mocks/browser')
  await startMockApi()
}

function showStartupError(root: HTMLElement) {
  const message = document.createElement('p')
  message.className = 'startup-error'
  message.setAttribute('role', 'alert')
  message.textContent = 'The booking service could not be started. Refresh the page to try again.'
  root.replaceChildren(message)
}

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element #root not found')

enableMocking()
  .then(() => {
    createRoot(rootElement).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
  .catch((error: Error) => {
    console.error(error)
    showStartupError(rootElement)
  })
