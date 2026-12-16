import { TouchableOpacity } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeW } from '@/utils/pixelRatio'
import { forwardRef } from 'react'

export const BTN_WIDTH = scaleSizeW(32)
export const BTN_ICON_SIZE = 22

interface BtnProps {
  icon: string
  color?: string
  onPress: () => void
  onLongPress?: () => void
  marginBottom?: number
}

// 支持 ref 转发（用于弹出定位菜单，与竖屏 Btn 一致）
const Btn = forwardRef<TouchableOpacity, BtnProps>(({ icon, color, onPress, onLongPress, marginBottom = 5 }, ref) => {
  const theme = useTheme()
  return (
    <TouchableOpacity ref={ref} style={{ ...styles.cotrolBtn, width: BTN_WIDTH, height: BTN_WIDTH, marginBottom }} activeOpacity={0.5} onPress={onPress} onLongPress={onLongPress}>
      <Icon name={icon} color={color ?? theme['c-font-label']} size={BTN_ICON_SIZE} />
    </TouchableOpacity>
  )
})

export default Btn

const styles = createStyle({
  cotrolBtn: {
    marginBottom: 5,
    justifyContent: 'center',
    alignItems: 'center',

    // backgroundColor: '#ccc',
    shadowOpacity: 1,
    textShadowRadius: 1,
  },
})
