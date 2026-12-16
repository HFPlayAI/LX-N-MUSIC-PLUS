import { memo, useCallback, useState } from 'react'
import {
  Image,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useBgPic } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { defaultHeaders } from './Image'

// 对齐桌面端 #dynamic-bg：扩边 40、模糊 40、透明度 0.35
const EXPAND_SIZE = 40
const BLUR_RADIUS = 40
const OPACITY = 0.35

interface Props {
  children?: React.ReactNode
  style?: StyleProp<ViewStyle>
}

export default memo(({ children, style }: Props) => {
  const bgPic = useBgPic()
  const dynamicBg = useSettingValue('theme.dynamicBg')
  const theme = useTheme()
  const [size, setSize] = useState({ width: 0, height: 0 })

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout
    setSize(prev => prev.width == width && prev.height == height ? prev : { width, height })
  }, [])

  const isHighlightGlass = theme.id == 'highlight_glass'
  const showDynamicBg = dynamicBg && !!bgPic
  const showStaticBg = isHighlightGlass && !dynamicBg && !!theme['bg-image']
  const showBg = (showDynamicBg || showStaticBg) && size.width > 0 && size.height > 0
  const bgSource = showDynamicBg
    ? { uri: bgPic, headers: defaultHeaders }
    : showStaticBg ? theme['bg-image'] : null

  return (
    <View style={[styles.container, style]} onLayout={handleLayout}>
      {
        showBg && bgSource
          ? (
              <Image
                source={bgSource}
                style={{
                  position: 'absolute',
                  left: -EXPAND_SIZE,
                  top: -EXPAND_SIZE,
                  width: size.width + EXPAND_SIZE * 2,
                  height: size.height + EXPAND_SIZE * 2,
                  opacity: OPACITY,
                }}
                blurRadius={BLUR_RADIUS}
                resizeMode="cover"
              />
            )
          : null
      }
      <View style={styles.content}>{children ?? null}</View>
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
