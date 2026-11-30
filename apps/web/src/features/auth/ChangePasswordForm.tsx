/**
 * Formulario de cambio de contraseña (GF-021). Lo usan Configuración › Seguridad
 * y la pantalla obligatoria después de entrar con una contraseña temporal.
 */
import { useState } from 'react'
import { changePasswordInputSchema } from '@grootfolio/shared'
import { useAuth } from '@/auth/AuthProvider'
import { PasswordInput } from '@/components/ui/PasswordInput'

const INPUT =
  'h-[46px] w-full rounded-[10px] border border-ctl bg-surface px-3 text-[15px] text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-brand-500 aria-[invalid=true]:border-neg'

type Field = 'currentPassword' | 'newPassword' | 'confirmPassword'

export function ChangePasswordForm({
  currentLabel = 'Contraseña actual',
  submitLabel = 'Cambiar contraseña',
  onDone,
}: {
  currentLabel?: string
  submitLabel?: string
  onDone?: () => void
}) {
  const { changePassword } = useAuth()
  const [values, setValues] = useState<Record<Field, string>>({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (k: Field) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((p) => ({ ...p, [k]: e.target.value }))
    setErrors((p) => ({ ...p, [k]: undefined }))
  }

  const submit = async () => {
    const parsed = changePasswordInputSchema.safeParse(values)
    if (!parsed.success) {
      const fe = parsed.error.flatten().fieldErrors
      setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v?.[0]])) as Partial<Record<Field, string>>)
      return
    }
    setErrors({})
    setFormError(null)
    setSubmitting(true)
    try {
      await changePassword(values.currentPassword, values.newPassword)
      setValues({ currentPassword: '', newPassword: '', confirmPassword: '' })
      onDone?.()
    } catch (err) {
      const e = err as { code?: string; message?: string }
      if (e.code === 'AUTH_WRONG_PASSWORD') setErrors({ currentPassword: 'La contraseña actual no es correcta.' })
      else if (e.code === 'AUTH_SAME_PASSWORD') setErrors({ newPassword: 'Elegí una contraseña distinta de la actual.' })
      else setFormError(e.message || 'No se pudo cambiar la contraseña.')
    } finally {
      setSubmitting(false)
    }
  }

  const field = (k: Field, label: string, autoComplete: string, hint?: string) => (
    <label className="grid gap-1.5 text-[13px] font-semibold">
      <span>{label}</span>
      <PasswordInput
        className={INPUT}
        autoComplete={autoComplete}
        value={values[k]}
        onChange={set(k)}
        aria-invalid={errors[k] ? true : undefined}
      />
      {errors[k] ? (
        <span className="text-xs font-normal text-neg">{errors[k]}</span>
      ) : hint ? (
        <span className="text-xs font-normal text-ink-3">{hint}</span>
      ) : null}
    </label>
  )

  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      {field('currentPassword', currentLabel, 'current-password')}
      {field('newPassword', 'Contraseña nueva', 'new-password', 'Mínimo 8 caracteres.')}
      {field('confirmPassword', 'Repetí la contraseña nueva', 'new-password')}
      {formError && <p className="m-0 rounded-lg bg-neg-soft px-3 py-2 text-center text-sm text-neg">{formError}</p>}
      <button
        type="submit"
        disabled={submitting || !values.currentPassword || !values.newPassword}
        className="h-[46px] rounded-[10px] bg-brand-500 px-4 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
      >
        {submitting ? 'Guardando…' : submitLabel}
      </button>
    </form>
  )
}
