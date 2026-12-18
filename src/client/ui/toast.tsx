import type { ReactElement, ReactNode } from 'react'
import { createContext, useCallback, useContext, useState } from 'react'
import { Toast } from '../components/official'

export type ToastTone = 'success' | 'error' | 'info'
type ShowToast = (text: string, tone?: ToastTone) => void

const ToastContext = createContext<ShowToast>(() => {})

let sequence = 0

export function ToastHost({ children }: { children: ReactNode }): ReactElement {
  const [message, setMessage] = useState<{ id: number, text: string, tone: ToastTone } | null>(null)
  const show = useCallback<ShowToast>((text, tone = 'info') => {
    sequence += 1
    setMessage({ id: sequence, text, tone })
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      {message !== null && (
        <Toast
          key={message.id}
          text={message.text}
          tone={message.tone === 'success' ? 'success' : undefined}
          holdMs={message.tone === 'error' ? 4500 : 3000}
          onDone={() => setMessage(current => (current?.id === message.id ? null : current))}
        />
      )}
    </ToastContext.Provider>
  )
}

export function useToast(): ShowToast {
  return useContext(ToastContext)
}
