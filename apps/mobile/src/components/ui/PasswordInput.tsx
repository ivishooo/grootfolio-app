/**
 * Campo de contraseña con el botón para verla (GF-021). Lo usan `FormField`
 * (Login, Registro, Configuración) y los formularios del panel de Usuarios, así
 * que toda contraseña de la app tiene el mismo toggle. Arranca oculta.
 */
import { useState } from 'react'
import { TextInput, TouchableOpacity, View, type StyleProp, type TextInputProps, type TextStyle } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { EyeIcon, EyeOffIcon } from './icons'

type Props = Omit<TextInputProps, 'secureTextEntry' | 'style'> & { style?: StyleProp<TextStyle> }

export function PasswordInput({ style, ...input }: Props) {
  const { theme } = useTheme()
  const [revealed, setRevealed] = useState(false)
  return (
    <View style={{ justifyContent: 'center' }}>
      <TextInput
        placeholderTextColor={theme.text.placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        {...input}
        secureTextEntry={!revealed}
        style={[style, { paddingRight: 46 }]}
      />
      <TouchableOpacity
        onPress={() => setRevealed((r) => !r)}
        accessibilityRole="button"
        accessibilityLabel={revealed ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        hitSlop={8}
        style={{ position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: 4 }}
      >
        {revealed ? <EyeOffIcon color={theme.text.secondary} size={20} /> : <EyeIcon color={theme.text.secondary} size={20} />}
      </TouchableOpacity>
    </View>
  )
}
