import { memo, useMemo } from 'react'
import {
  Dimensions,
  Image,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useBgPic } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import ImageBackground from './ImageBackground'
import { defaultHeaders } from './Image'

// 对齐桌面端 #dynamic-bg：扩边 40、模糊 40、透明度 0.35
const EXPAND_SIZE = 40
const BLUR_RADIUS = 40
const OPACITY = 0.35

interface Props {
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
  offsetX?: number
  offsetY?: number
}

export default memo(({ children, style, offsetX = 0, offsetY = 0 }: Props) => {
  const theme = useTheme()
  const bgPic = useBgPic()
  const dynamicBg = useSettingValue('theme.dynamicBg')
  const screen = Dimensions.get('screen')
  const isHighlightGlass = theme.id == 'highlight_glass'

  const background = useMemo(() => {
    const showDynamicBg = dynamicBg && !!bgPic
    const showStaticBg = isHighlightGlass && !dynamicBg && !!theme['bg-image']
    const showCoverBg = showDynamicBg || showStaticBg
    const showThemeBg = !isHighlightGlass
    const coverSource = showDynamicBg
      ? { uri: bgPic, headers: defaultHeaders }
      : showStaticBg ? theme['bg-image'] : null
    return (
      <>
        {
          showThemeBg
            ? (
                <ImageBackground
                  style={{
                    position: 'absolute',
                    left: -offsetX,
                    top: -offsetY,
                    width: screen.width,
                    height: screen.height,
                  }}
                  source={theme['bg-image']}
                  resizeMode="cover"
                />
              )
            : null
        }
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: -offsetX,
            top: -offsetY,
            width: screen.width,
            height: screen.height,
            backgroundColor: theme['c-main-background'],
          }}
        />
        {
          showCoverBg && coverSource
            ? (
                <Image
                  source={coverSource}
                  style={{
                    position: 'absolute',
                    left: -offsetX - EXPAND_SIZE,
                    top: -offsetY - EXPAND_SIZE,
                    width: screen.width + EXPAND_SIZE * 2,
                    height: screen.height + EXPAND_SIZE * 2,
                    opacity: OPACITY,
                  }}
                  blurRadius={BLUR_RADIUS}
                  resizeMode="cover"
                />
              )
            : null
        }
      </>
    )
  }, [bgPic, dynamicBg, isHighlightGlass, offsetX, offsetY, screen.height, screen.width, theme])

  return (
    <View style={[styles.container, { backgroundColor: theme['c-content-background'] }, style]}>
      {background}
      <View style={styles.content}>{children}</View>
    </View>
  )
})

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  content: {
    flex: 1,
  },
})
