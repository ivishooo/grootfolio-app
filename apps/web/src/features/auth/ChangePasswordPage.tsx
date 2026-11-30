/**
 * Cambio obligatorio de contraseña (GF-021). Se llega solo: `ProtectedRoute`
 * manda acá a quien entró con una contraseña temporal generada por un admin, y
 * no lo deja pasar a otra pantalla hasta que elija una propia.
 */
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthProvider'
import { useToast } from '@/components/ui/ToastProvider'
import { AuthShell } from './AuthShell'
import { ChangePasswordForm } from './ChangePasswordForm'

export function ChangePasswordPage() {
  const { user, logout } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  return (
    <AuthShell title="Elegí una contraseña nueva" subtitle="Entraste con una contraseña temporal. Cambiala para seguir.">
      <ChangePasswordForm
        currentLabel="Contraseña temporal"
        submitLabel="Guardar y entrar"
        onDone={() => {
          toast('Contraseña actualizada', 'success', { description: 'Ya podés usar GrootFolio con tu contraseña nueva.' })
          navigate('/dashboard', { replace: true })
        }}
      />
      <p className="m-0 text-center text-sm text-ink-2">
        {user?.email} ·{' '}
        <button
          type="button"
          className="font-semibold text-brand-ink hover:underline"
          onClick={async () => {
            await logout()
            navigate('/login', { replace: true })
          }}
        >
          Salir
        </button>
      </p>
    </AuthShell>
  )
}
