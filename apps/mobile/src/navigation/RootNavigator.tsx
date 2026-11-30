import { ActivityIndicator, View } from 'react-native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import type { NavigatorScreenParams } from '@react-navigation/native'
import type { TabParamList } from './TabNavigator'
import { useAuth } from '@/auth/AuthProvider'
import { useTheme } from '@/theme/ThemeProvider'
import { LoginScreen } from '@/screens/LoginScreen'
import { RegisterScreen } from '@/screens/RegisterScreen'
import { ForgotPasswordScreen } from '@/screens/ForgotPasswordScreen'
import { ChangePasswordScreen } from '@/screens/ChangePasswordScreen'
import { ProfileResultScreen } from '@/screens/ProfileResultScreen'
import { AddAssetScreen } from '@/screens/AddAssetScreen'
import { AdminUsersScreen } from '@/screens/AdminUsersScreen'
import { AdminUserDetailScreen } from '@/screens/AdminUserDetailScreen'
import { AdminContentScreen } from '@/screens/AdminContentScreen'
import { AdminKbScreen } from '@/screens/AdminKbScreen'
import { NotificationsScreen } from '@/screens/NotificationsScreen'
import { AccountSuspendedScreen } from '@/screens/AccountSuspendedScreen'
import { ProfileTestScreen } from '@/screens/ProfileTestScreen'
import { SettingsScreen } from '@/screens/SettingsScreen'
import { Assistant } from '@/components/assistant/Assistant'
import { TabNavigator } from './TabNavigator'
import { GrootProvider } from '@/components/groot/GrootProvider'
import { AppHeader } from './AppHeader'

export type RootStackParamList = {
  Login: undefined
  Register: undefined
  /** Prefill con lo que ya escribió en el login (GF-021). */
  ForgotPassword: { email?: string } | undefined
  /** Entró con una contraseña temporal: tiene que elegir otra (GF-021). */
  ChangePassword: undefined
  Main: NavigatorScreenParams<TabParamList> | undefined
  ProfileResult: undefined
  /** `rehacer`: arranca el test aunque ya haya perfil. */
  ProfileTest: { rehacer?: boolean } | undefined
  Settings: undefined
  /** Prefill desde Activos: «+ Comprar más» / «Vender». */
  AddAsset: { symbol?: string; kind?: 'buy' | 'sell' } | undefined
  /** Desde la notificación de un pedido de blanqueo (GF-021): filtra esos usuarios. */
  AdminUsers: { resetRequested?: boolean } | undefined
  AdminUserDetail: { id: string }
  AdminContent: undefined
  AdminKb: undefined
  Notifications: undefined
  AccountSuspended: { reason: string | null; suspendedUntil: string | null }
}

const Stack = createNativeStackNavigator<RootStackParamList>()

/**
 * Las tabs con el launcher del asistente encima. Va acá y no dentro de una
 * pantalla para que la burbuja acompañe a todas las tabs, y no aparezca en
 * pantallas empujadas como "Cargar activo". Perfil de inversor y Configuración
 * ya no son tabs (ADR-0006): se abren desde el menú del avatar.
 */
function MainWithAssistant() {
  return (
    <View style={{ flex: 1 }}>
      <TabNavigator />
      <Assistant />
    </View>
  )
}

export function RootNavigator() {
  const { isAuthenticated, loading, user } = useAuth()
  const { theme } = useTheme()

  // Mientras recuperamos la sesion (/me), evitamos parpadear el login.
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.background.canvas }}>
        <ActivityIndicator color={theme.brand.solid} />
      </View>
    )
  }

  return (
    // `headerBackTitle` fijo: el back nativo tomaba el nombre de la ruta previa
    // y todas las pantallas mostraban "‹ Main", que es un nombre interno.
    <GrootProvider>
    <Stack.Navigator screenOptions={{ headerShown: false, headerBackTitle: 'Volver' }}>
      {isAuthenticated && user?.mustChangePassword ? (
        // Contraseña temporal (GF-021): hasta cambiarla, no hay otra pantalla.
        <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      ) : isAuthenticated ? (
        <>
          <Stack.Screen name="Main" component={MainWithAssistant} />
          <Stack.Screen name="AddAsset" component={AddAssetScreen} />
          {/* Pantallas secundarias: header de la app con «‹ {pantalla anterior}». */}
          <Stack.Group screenOptions={{ headerShown: true, header: () => <AppHeader back /> }}>
            <Stack.Screen name="ProfileTest" component={ProfileTestScreen} />
            <Stack.Screen name="ProfileResult" component={ProfileResultScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="AdminUsers" component={AdminUsersScreen} />
            <Stack.Screen name="AdminUserDetail" component={AdminUserDetailScreen} />
            <Stack.Screen name="AdminContent" component={AdminContentScreen} />
          </Stack.Group>
          {/* Sin título propio en la pantalla: conserva el header nativo con título. */}
          <Stack.Screen name="AdminKb" component={AdminKbScreen} options={{ headerShown: true, title: 'Base de conocimiento' }} />
        </>
      ) : (
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="AccountSuspended" component={AccountSuspendedScreen} />
        </>
      )}
    </Stack.Navigator>
    </GrootProvider>
  )
}
