import { View, TouchableOpacity } from 'react-native'

import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'

export interface PresetOption {
  id: string
  label: string
}

export default ({
  options,
  activeId,
  onSelect,
  columns = 2,
}: {
  options: readonly PresetOption[]
  activeId: string
  onSelect: (id: string) => void
  columns?: number
}) => {
  const theme = useTheme()
  return (
    <View style={styles.grid}>
      {options.map(option => {
        const active = activeId === option.id
        return (
          <TouchableOpacity
            key={option.id}
            activeOpacity={0.72}
            onPress={() => { onSelect(option.id) }}
            style={[
              styles.item,
              { width: `${100 / columns}%` },
            ]}
          >
            <View style={{
              ...styles.pill,
              backgroundColor: active ? theme['c-primary-background-active'] : theme['c-button-background'],
              borderColor: active ? theme['c-primary'] : 'transparent',
            }}>
              <Text
                size={12}
                numberOfLines={1}
                color={active ? theme['c-primary-font'] : theme['c-button-font']}
              >
                {option.label}
              </Text>
            </View>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

const styles = createStyle({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  item: {
    paddingRight: 8,
    paddingBottom: 8,
  },
  pill: {
    minHeight: 36,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
