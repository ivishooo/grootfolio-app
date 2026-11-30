/**
 * «¿Olvidaste tu contraseña?» en mobile (GF-021). Mismo flujo que la web: el
 * pedido les llega a los admins, uno genera una contraseña temporal y se la
 * hace llegar, y al entrar con ella la app pide elegir una nueva. La respuesta
 * es la misma exista o no el email, así que el éxito habla en condicional.
 */
import { useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { forgotPasswordInputSchema } from '@grootfolio/shared'
import { useTheme } from '@/theme/ThemeProvider'
import { api } from '@/lib/api'
import type { RootStackParamList } from '@/navigation/RootNavigator'
import { FormField } from '@/components/ui/FormField'
import { AuthLayout, AuthSubmit } from './AuthLayout'

export function ForgotPasswordScreen() {
  const { theme } = useTheme()
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const route = useRoute<RouteProp<RootStackParamList, 'ForgotPassword'>>()
  const [email, setEmail] = useState(route.params?.email ?? '')
  const [error, setError] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const submit = async () => {
    const parsed = forgotPasswordInputSchema.safeParse({ email })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Ingresá un email válido')
      return
    }
    setError('')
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

  const back = (
    <TouchableOpacity testID="forgot-volver" onPress={() => nav.navigate('Login')} accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ color: theme.text.secondary, fontSize: 14, textAlign: 'center' }}>
        {sent ? '' : '¿Te acordaste? '}
        <Text style={{ color: theme.brand.ink, fontWeight: '600' }}>Volver a ingresar</Text>
      </Text>
    </TouchableOpacity>
  )

  if (sent) {
    return (
      <AuthLayout title="Pedido enviado" subtitle="Groot ya le avisó al equipo.">
        <View style={{ gap: 10, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: theme.border.default, backgroundColor: theme.background.surface }}>
          <Text style={{ color: theme.text.secondary, fontSize: 14, lineHeight: 20 }}>
            Si <Text style={{ color: theme.text.primary, fontWeight: '700' }}>{email.trim()}</Text> tiene una cuenta, un administrador va a generarte una{' '}
            <Text style={{ color: theme.text.primary, fontWeight: '700' }}>contraseña temporal</Text> y te la va a hacer llegar.
          </Text>
          <Text style={{ color: theme.text.secondary, fontSize: 14, lineHeight: 20 }}>Cuando entres con ella, te vamos a pedir que elijas una nueva.</Text>
        </View>
        {back}
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="¿Olvidaste tu contraseña?" subtitle="Dejanos tu email y le avisamos a un administrador para que te genere una nueva.">
      <FormField
        testID="forgot-email"
        label="Email"
        placeholder="tu@email.com"
        value={email}
        onChange={(t) => {
          setEmail(t)
          setError('')
        }}
        error={error}
        keyboard="email-address"
        height={48}
      />
      {formError && <Text style={{ color: theme.trend.neg, textAlign: 'center', fontSize: 13 }}>{formError}</Text>}
      <AuthSubmit testID="forgot-submit" onPress={submit} disabled={submitting || !email.trim()}>
        {submitting ? 'Enviando…' : 'Pedir una contraseña nueva'}
      </AuthSubmit>
      {back}
    </AuthLayout>
  )
}
