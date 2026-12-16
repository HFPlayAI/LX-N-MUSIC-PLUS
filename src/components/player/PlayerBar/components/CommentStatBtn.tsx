import { memo, useCallback, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import Btn from '@/screens/PlayDetail/Horizontal/MoreBtn/Btn'
import Text from '@/components/common/Text'
import { usePlayMusicInfo } from '@/store/player/hook'
import playerState from '@/store/player/state'
import commonState from '@/store/common/state'
import { COMPONENT_IDS } from '@/config/constant'
import { navigations } from '@/navigation'
import { getNewComment } from '@/screens/Comment/utils'

const formatCount = (count: number | null) => {
  if (count == null || !Number.isFinite(count) || count < 0) return ''
  if (count < 1000) return String(count)
  if (count < 10000) return '999+'
  if (count < 100000) return '1W+'
  return '10W+'
}

export default memo(({ isHome = false }: { isHome?: boolean }) => {
  const playMusicInfo = usePlayMusicInfo()
  const rawMusicInfo = playMusicInfo.musicInfo
  const musicInfo = rawMusicInfo && 'progress' in rawMusicInfo ? rawMusicInfo.metadata.musicInfo : rawMusicInfo
  const songId = musicInfo?.source == 'wy' ? musicInfo.id : null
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

  return (
    <View style={styles.container}>
      <Btn icon="comment" marginBottom={0} onPress={handlePress} />
      {
        countText
          ? (
              <View style={styles.badge} pointerEvents="none">
                <Text size={9} color="#fff" style={styles.badgeText}>{countText}</Text>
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
    top: -4,
    right: -8,
    minWidth: 14,
    height: 14,
    paddingHorizontal: 3,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  badgeText: {
    includeFontPadding: false,
  },
})
