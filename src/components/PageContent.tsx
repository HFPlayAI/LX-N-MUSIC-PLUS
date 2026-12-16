import { Dimensions, StyleSheet, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import ImageBackground from '@/components/common/ImageBackground'
import { useMemo } from 'react'
import SizeView from './SizeView'
import DynamicBackground from './common/DynamicBackground'
import BgPicPreloader from './common/BgPicPreloader'

interface Props {
  children: React.ReactNode
}

export default ({ children }: Props) => {
  const theme = useTheme()
  const screen = Dimensions.get('screen')

  const themeBackground = useMemo(() => (
    <>
      <ImageBackground
        style={{ position: 'absolute', left: 0, top: 0, width: screen.width, height: screen.height }}
        source={theme['bg-image']}
        resizeMode="cover"
      />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme['c-main-background'] }]} />
    </>
  ), [theme, screen.width, screen.height])

  return (
    <>
      <SizeView />
      <View style={{ flex: 1, overflow: 'hidden', backgroundColor: theme['c-content-background'] }}>
        {themeBackground}
        <DynamicBackground>
          {children}
        </DynamicBackground>
      </View>
      <BgPicPreloader />
    </>
  )
}
