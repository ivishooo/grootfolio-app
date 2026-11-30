/**
 * Formulario de cambio de contraseña (GF-021). Lo usan Configuración ›
 * Seguridad y la pantalla obligatoria después de entrar con una temporal.
 */
import { useState } from 'react'
import { Text, View } from 'react-native'
import { changePasswordInputSchema } from '@grootfolio/shared'
import { useTheme } from '@/theme/ThemeProvider'
import { useAuth } from '@/auth/AuthProvider'
import { FormField } from '@/components/ui/FormField'
import { AuthSubmit } from './AuthLayout'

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
  const { theme } = useTheme()
  const { changePassword } = useAuth()
  const [values, setValues] = useState<Record<Field, string>>({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (k: Field) => (t: string) => {
    setValues((p) => ({ ...p, [k]: t }))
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

  return (
    <View style={{ gap: 14 }}>
      <FormField testID="pwd-actual" label={currentLabel} value={values.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} secureTextEntry height={48} />
      <View style={{ gap: 4 }}>
        <FormField testID="pwd-nueva" label="Contraseña nueva" value={values.newPassword} onChange={set('newPassword')} error={errors.newPassword} secureTextEntry height={48} />
        {!errors.newPassword && <Text style={{ color: theme.text.muted, fontSize: 12 }}>Mínimo 8 caracteres.</Text>}
      </View>
      <FormField testID="pwd-repetir" label="Repetí la contraseña nueva" value={values.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} secureTextEntry height={48} />
      {formError && <Text style={{ color: theme.trend.neg, textAlign: 'center', fontSize: 13 }}>{formError}</Text>}
      <AuthSubmit testID="pwd-guardar" onPress={submit} disabled={submitting || !values.currentPassword || !values.newPassword}>
        {submitting ? 'Guardando…' : submitLabel}
      </AuthSubmit>
    </View>
  )
}
