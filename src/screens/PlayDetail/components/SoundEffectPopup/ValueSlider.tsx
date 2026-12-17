import { useState } from 'react'
import { View } from 'react-native'

import Slider from '@/components/common/Slider'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'

export default ({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  disabled = false,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  format: (value: number) => string
  disabled?: boolean
  onChange: (value: number) => void
}) => {
  const [sliding, setSliding] = useState<number | null>(null)
  const shown = sliding ?? value
  return (
    <View style={{ ...styles.content, opacity: disabled ? 0.4 : 1 }} pointerEvents={disabled ? 'none' : 'auto'}>
      <Text size={12} style={styles.label} numberOfLines={1}>{label}</Text>
      <Slider
        minimumValue={min}
        maximumValue={max}
        step={step}
        value={value}
        onValueChange={(next: number) => { setSliding(next) }}
        onSlidingComplete={(next: number) => {
          setSliding(null)
          onChange(next)
        }}
      />
      <Text size={12} style={styles.value}>{format(shown)}</Text>
    </View>
  )
}

const styles = createStyle({
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  label: {
    width: 88,
  },
  value: {
    width: 48,
    textAlign: 'right',
  },
})
