import { useRef } from 'react'

import { TouchableOpacity } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { useTheme } from '@/store/theme/hook'
import { scaleSizeW } from '@/utils/pixelRatio'
import { BTN_ICON_SIZE, BTN_WIDTH } from './Btn'
import { createStyle } from '@/utils/tools'
import SoundEffectPopup, { type SoundEffectPopupType } from '../../components/SoundEffectPopup'

export default () => {
  const popupRef = useRef<SoundEffectPopupType>(null)
  const theme = useTheme()
  const iconSize = scaleSizeW(BTN_ICON_SIZE)
  return (
    <>
      <TouchableOpacity
        activeOpacity={0.5}
        onPress={() => { popupRef.current?.show() }}
        style={styles.btn}
      >
        <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24">
          <Path
            fill={theme['c-550']}
            d="M22 12L20 13L19 14L18 13L17 16L16 13L15 21L14 13L13 15L12 13L11 17L10 13L9 22L8 13L7 19L6 13L5 14L4 13L2 12L4 11L5 10L6 11L7 5L8 11L9 2L10 11L11 7L12 11L13 9L14 11L15 3L16 11L17 8L18 11L19 10L20 11L22 12Z"
          />
        </Svg>
      </TouchableOpacity>
      <SoundEffectPopup ref={popupRef} position="bottom" />
    </>
  )
}

const styles = createStyle({
  btn: {
    width: BTN_WIDTH,
    height: BTN_WIDTH,
    justifyContent: 'center',
    alignItems: 'center',
  },
})
