import { View, Text, TextInput, type KeyboardTypeOptions, type TextStyle } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { PasswordInput } from './PasswordInput'

interface FormFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  placeholder?: string
  multiline?: boolean
  keyboard?: KeyboardTypeOptions
  secureTextEntry?: boolean
  testID?: string
  /** Alto fijo del input (48 en Login y Registro). */
  height?: number
  /** Agrega «· opcional» en ink3 al label. */
  optional?: boolean
}

export function FormField({ label, value, onChange, error, placeholder, multiline, keyboard, secureTextEntry, testID, height, optional }: FormFieldProps) {
  const { theme } = useTheme()

  const inputStyle: TextStyle = {
    padding: 12,
    borderRadius: 10,
    // El relleno gris era lo que hundia el contraste del placeholder.
    // Con fondo de superficie y borde visible el campo se sigue leyendo
    // como campo, y el placeholder cumple AA.
    backgroundColor: theme.background.surface,
    color: theme.text.primary,
    borderColor: error ? theme.danger.solid : theme.border.strong,
    borderWidth: 1,
    height: multiline ? 80 : height,
    fontSize: height ? 15 : undefined,
    textAlignVertical: multiline ? 'top' : undefined,
  }

  return (
    <View style={{ gap: height ? 6 : 4 }}>
      <Text style={{ color: theme.text.primary, fontSize: 13, fontWeight: '600' }}>
        {label}
        {optional ? <Text style={{ color: theme.text.muted, fontWeight: '400' }}> · opcional</Text> : null}
      </Text>
      {secureTextEntry ? (
        // Contraseña con el toggle Ver/Ocultar de toda la app (GF-021).
        <PasswordInput testID={testID} placeholder={placeholder} value={value} onChangeText={onChange} style={inputStyle} />
      ) : (
        <TextInput
          testID={testID}
          placeholder={placeholder}
          placeholderTextColor={theme.text.placeholder}
          value={value}
          onChangeText={onChange}
          keyboardType={keyboard}
          // Emails: sin mayúscula inicial ni autocorrector («Olvido@…»).
          autoCapitalize={keyboard === 'email-address' ? 'none' : undefined}
          autoCorrect={keyboard === 'email-address' ? false : undefined}
          autoComplete={keyboard === 'email-address' ? 'email' : undefined}
          multiline={multiline}
          style={inputStyle}
        />
      )}
      {error ? <Text style={{ color: theme.danger.solid, fontSize: 12 }}>{error}</Text> : null}
    </View>
  )
}
