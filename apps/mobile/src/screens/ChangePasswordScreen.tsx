/**
 * Cambio obligatorio de contraseña (GF-021). El `RootNavigator` muestra solo
 * esta pantalla a quien entró con una contraseña temporal generada por un
 * admin; al guardarla, `mustChangePassword` pasa a false y aparece la app.
 */
import { Text, TouchableOpacity } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { useAuth } from '@/auth/AuthProvider'
import { useToast } from '@/components/ui/ToastProvider'
import { AuthLayout } from './AuthLayout'
import { ChangePasswordForm } from './ChangePasswordForm'

export function ChangePasswordScreen() {
  const { theme } = useTheme()
  const { user, logout } = useAuth()
  const { toast } = useToast()
  return (
    <AuthLayout title="Elegí una contraseña nueva" subtitle="Entraste con una contraseña temporal. Cambiala para seguir.">
      <ChangePasswordForm
        currentLabel="Contraseña temporal"
        submitLabel="Guardar y entrar"
        onDone={() => toast('Contraseña actualizada', 'success', { description: 'Ya podés usar GrootFolio con tu contraseña nueva.' })}
      />
      <TouchableOpacity onPress={() => logout()} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
        <Text style={{ color: theme.text.secondary, fontSize: 14, textAlign: 'center' }}>
          {user?.email} · <Text style={{ color: theme.brand.ink, fontWeight: '600' }}>Salir</Text>
        </Text>
      </TouchableOpacity>
    </AuthLayout>
  )
}
