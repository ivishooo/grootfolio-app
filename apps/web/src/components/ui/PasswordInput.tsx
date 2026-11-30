/**
 * Campo de contraseña con el botón para verla (GF-021). Toda contraseña de la
 * web pasa por acá —Login, Registro, Configuración, el panel de Usuarios— para
 * que el toggle esté siempre y se comporte igual. Arranca oculta.
 *
 * Recibe los mismos props que un `<input>`; `className` es el del input, y el
 * componente le suma el padding derecho que ocupa el botón.
 */
import { forwardRef, useState, type InputHTMLAttributes } from 'react'

export function EyeIcon({ off, size = 18 }: { off?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M3 3l18 18" />}
    </svg>
  )
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>

export const PasswordInput = forwardRef<HTMLInputElement, Props>(function PasswordInput({ className = '', ...input }, ref) {
  const [revealed, setRevealed] = useState(false)
  return (
    <div className="relative">
      <input ref={ref} {...input} type={revealed ? 'text' : 'password'} className={`${className} pr-11`} />
      <button
        type="button"
        onClick={() => setRevealed((r) => !r)}
        aria-label={revealed ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        aria-pressed={revealed}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-[10px] text-ink-3 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <EyeIcon off={revealed} />
      </button>
    </div>
  )
})
