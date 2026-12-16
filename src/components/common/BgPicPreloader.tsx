import { memo } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { useBgPicPending } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { handleBgPicError, handleBgPicLoad } from '@/core/dynamicBg'
import { defaultHeaders } from './Image'

// 用隐藏 Image 真实加载封面，避免 Image.prefetch 在封面服务返回 403 时误判成功
export default memo(() => {
  const pending = useBgPicPending()
  const dynamicBg = useSettingValue('theme.dynamicBg')
  const theme = useTheme()

  if ((!dynamicBg && theme.id != 'highlight_glass') || !pending) return null
  const { url, token } = pending

  return (
    <View pointerEvents="none" style={styles.container}>
      <Image
        key={`${token}:${url}`}
        source={{ uri: url, headers: defaultHeaders }}
        style={styles.image}
        onLoad={() => { handleBgPicLoad(url, token) }}
        onError={() => { handleBgPicError(url, token) }}
      />
    </View>
  )
})

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 1,
    height: 1,
    opacity: 0,
  },
  image: {
    width: 1,
    height: 1,
  },
})
