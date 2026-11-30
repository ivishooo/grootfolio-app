/**
 * Campo de dinero con máscara (GF-022), par del `MoneyInput` de web: signo de
 * la moneda adelante (US$, $, €) y miles y decimales en formato es-AR mientras
 * se tipea. El valor es el TEXTO formateado; convertilo con `parseMoneyInput`.
 *
 * El teclado `decimal-pad` de iOS muestra coma o punto según el idioma del
 * teléfono: la máscara toma cualquiera de los dos como decimal recién tecleado.
 */
import { View, Text, TextInput } from 'react-native'
import { currencySymbol, formatMoneyInput } from '@grootfolio/shared'
import { useTheme } from '@/theme/ThemeProvider'

interface MoneyFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  /** Moneda del importe: define el signo de adelante. */
  currency: string
  /** Decimales que se aceptan: 2 para comisiones, más para precios de cripto. */
  maxDecimals?: number
  error?: string
  placeholder?: string
  optional?: boolean
  testID?: string
}

export function MoneyField({ label, value, onChange, currency, maxDecimals = 2, error, placeholder = '0', optional, testID }: MoneyFieldProps) {
  const { theme } = useTheme()

  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: theme.text.primary, fontSize: 13, fontWeight: '600' }}>
        {label}
        {optional ? <Text style={{ color: theme.text.muted, fontWeight: '400' }}> · opcional</Text> : null}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          borderRadius: 10,
          borderWidth: 1,
          borderColor: error ? theme.danger.solid : theme.border.strong,
          backgroundColor: theme.background.surface,
          paddingLeft: 12,
        }}
      >
        <Text accessibilityElementsHidden importantForAccessibility="no" style={{ color: theme.text.muted, fontSize: 15, fontWeight: '600', marginRight: 6 }}>
          {currencySymbol(currency)}
        </Text>
        <TextInput
          testID={testID}
          accessibilityLabel={`${label} en ${currency}`}
          placeholder={placeholder}
          placeholderTextColor={theme.text.placeholder}
          value={value}
          onChangeText={(raw) => onChange(formatMoneyInput(raw, maxDecimals, value))}
          keyboardType="decimal-pad"
          autoCorrect={false}
          style={{ flex: 1, paddingVertical: 12, paddingRight: 12, color: theme.text.primary, fontSize: 15 }}
        />
      </View>
      {error ? <Text style={{ color: theme.danger.solid, fontSize: 12 }}>{error}</Text> : null}
    </View>
  )
}
