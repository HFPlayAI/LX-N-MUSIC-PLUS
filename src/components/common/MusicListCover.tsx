import { memo, useEffect, useState } from 'react'
import { View } from 'react-native'
import Image from './Image'
import { subscribeCoverUrl } from '@/core/music/online'
import { useTheme } from '@/store/theme/hook'
import { getListMusicPic, getThumbnailUrl } from '@/utils/listMusicPic'
import { scaleSizeH } from '@/utils/pixelRatio'

const COVER_SIZE = scaleSizeH(32)

export default memo(({ musicInfo }: { musicInfo: LX.Music.MusicInfo }) => {
  const theme = useTheme()
  const [url, setUrl] = useState<string | null>(musicInfo.meta.picUrl ?? null)

  useEffect(() => {
    const picUrl = musicInfo.meta.picUrl ?? null
    setUrl(picUrl)
    const unsubscribe = subscribeCoverUrl(musicInfo, (nextUrl) => {
      if (!nextUrl) return
      musicInfo.meta.picUrl = nextUrl
      setUrl(nextUrl)
    })
    if (picUrl) return unsubscribe
    const cancel = getListMusicPic(musicInfo, setUrl)
    return () => {
      cancel()
      unsubscribe()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [musicInfo.id])

  return (
    <View style={{
      width: COVER_SIZE,
      height: COVER_SIZE,
      borderRadius: scaleSizeH(3),
      overflow: 'hidden',
      backgroundColor: theme['c-primary-light-900-alpha-200'],
    }}>
      <Image url={getThumbnailUrl(url, 150)} style={{ width: COVER_SIZE, height: COVER_SIZE }} />
    </View>
  )
})
