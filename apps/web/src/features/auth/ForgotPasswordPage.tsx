/**
 * «¿Olvidaste tu contraseña?» (GF-021). Sin mailer no hay link por email: el
 * pedido les llega a los admins como notificación, uno genera una contraseña
 * temporal y se la hace llegar. Al entrar con ella, la app pide elegir otra.
 *
 * La respuesta es la misma exista o no el email (no filtramos cuentas), así que
 * el mensaje de éxito habla en condicional.
 */
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { forgotPasswordInputSchema } from '@grootfolio/shared'
import { api } from '@/lib/api'
import { AuthShell, AuthField, AUTH_SUBMIT } from './AuthShell'

export function ForgotPasswordPage() {
  const location = useLocation()
  const [email, setEmail] = useState(((location.state ?? {}) as { email?: string }).email ?? '')
  const [error, setError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const submit = async () => {
    const parsed = forgotPasswordInputSchema.safeParse({ email })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Ingresá un email válido')
      return
    }
    setError(null)
    setFormError(null)
    setSubmitting(true)
    try {
      await api.post('/auth/forgot-password', { email: parsed.data.email })
      setSent(true)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No pudimos enviar el pedido. Probá de nuevo.')
    } finally {
      setSubmitting(false)
    }
  }

  if (sent) {
    return (
      <AuthShell title="Pedido enviado" subtitle="Groot ya le avisó al equipo.">
        <div className="grid gap-3 rounded-xl border border-line bg-surface p-4 text-sm leading-relaxed text-ink-2">
          <p className="m-0">
            Si <strong className="text-ink">{email.trim()}</strong> tiene una cuenta, un administrador va a generarte una{' '}
            <strong className="text-ink">contraseña temporal</strong> y te la va a hacer llegar.
          </p>
          <p className="m-0">Cuando entres con ella, te vamos a pedir que elijas una nueva.</p>
        </div>
        <Link to="/login" className={`${AUTH_SUBMIT} grid place-items-center`}>
          Volver a ingresar
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="¿Olvidaste tu contraseña?" subtitle="Dejanos tu email y le avisamos a un administrador para que te genere una nueva.">
      <form
        className="grid gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <AuthField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="tu@email.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setError(null)
          }}
          error={error ?? undefined}
          autoFocus
        />
        {formError && <p className="rounded-lg bg-neg-soft px-3 py-2 text-center text-sm text-neg">{formError}</p>}
        <button type="submit" className={AUTH_SUBMIT} disabled={submitting || !email.trim()}>
          {submitting ? 'Enviando…' : 'Pedir una contraseña nueva'}
        </button>
        <p className="m-0 text-center text-sm text-ink-2">
          ¿Te acordaste?{' '}
          <Link to="/login" className="font-semibold text-brand-ink hover:underline">
            Volver a ingresar
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
