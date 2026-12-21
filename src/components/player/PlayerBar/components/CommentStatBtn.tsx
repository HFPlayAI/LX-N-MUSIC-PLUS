import { memo, useCallback, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import Btn, { BTN_ICON_SIZE, BTN_WIDTH } from '@/screens/PlayDetail/Horizontal/MoreBtn/Btn'
import { scaleSizeW } from '@/utils/pixelRatio'
import Text from '@/components/common/Text'
import { usePlayMusicInfo } from '@/store/player/hook'
import playerState from '@/store/player/state'
import commonState from '@/store/common/state'
import { COMPONENT_IDS } from '@/config/constant'
import { navigations } from '@/navigation'
import { getNewComment } from '@/screens/Comment/utils'
import { useTheme } from '@/store/theme/hook'

const formatCount = (count: number | null) => {
  if (count == null || !Number.isFinite(count) || count < 0) return ''
  if (count < 1000) return String(count)
  if (count < 10000) return '999+'
  if (count < 100000) return '1W+'
  return '10W+'
}

const badgeEdgeGap = Math.max(0, (BTN_WIDTH - scaleSizeW(BTN_ICON_SIZE)) / 2)
const badgeRight = Math.max(0, Math.round(badgeEdgeGap - scaleSizeW(5)))
const badgeTop = Math.max(0, Math.round(badgeEdgeGap - scaleSizeW(1)))

export default memo(({ isHome = false }: { isHome?: boolean }) => {
  const theme = useTheme()
  const playMusicInfo = usePlayMusicInfo()
  const rawMusicInfo = playMusicInfo.musicInfo
  const musicInfo = rawMusicInfo && 'progress' in rawMusicInfo ? rawMusicInfo.metadata.musicInfo : rawMusicInfo
  const isWySong = musicInfo?.source == 'wy'
  const songId = isWySong ? musicInfo.id : null
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    setCount(null)
    if (!songId) return
    let cancelled = false
    let current = playerState.playMusicInfo.musicInfo
    if (!current) return
    if ('progress' in current) current = current.metadata.musicInfo
    if (current.source != 'wy' || current.id != songId) return
    void getNewComment(current, 1, 20).then(res => {
      if (!cancelled) setCount(typeof res.total == 'number' ? res.total : null)
    }).catch(() => {
      if (!cancelled) setCount(null)
    })
    return () => { cancelled = true }
  }, [songId])

  const handlePress = useCallback(() => {
    const componentId = isHome
      ? commonState.componentIds[COMPONENT_IDS.home]
      : (commonState.componentIds[COMPONENT_IDS.playDetail] ?? commonState.componentIds[COMPONENT_IDS.home])
    if (!componentId) return
    navigations.pushCommentScreen(componentId)
  }, [isHome])

  const countText = formatCount(count)

  if (!isWySong) return null

  return (
    <View style={styles.container}>
      <Btn icon="comment" marginBottom={0} onPress={handlePress} />
      {
        countText
          ? (
              <View style={styles.badge} pointerEvents="none">
                <Text size={9} color={theme['c-550']} style={styles.badgeText}>{countText}</Text>
              </View>
            )
          : null
      }
    </View>
  )
})

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: badgeTop,
    right: badgeRight,
  },
  badgeText: {
    includeFontPadding: false,
  },
})
