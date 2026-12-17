import { StyleSheet, TouchableOpacity } from 'react-native'
import { navigations } from '@/navigation'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { scaleSizeH } from '@/utils/pixelRatio'
import commonState from '@/store/common/state'
import playerState from '@/store/player/state'
import { LIST_IDS, NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import Image from '@/components/common/Image'
import { useCallback, useEffect, useState } from 'react'
import { setLoadErrorPicUrl, setMusicInfo } from '@/core/player/playInfo'
import { cacheCoverFile, getMemoryCoverFile, getPersistedCoverFile } from '@/utils/coverCache'

const PIC_HEIGHT = scaleSizeH(46)

const styles = StyleSheet.create({
  image: {
    width: PIC_HEIGHT,
    height: PIC_HEIGHT,
    borderRadius: 2,
  },
})

export default ({ isHome, disableNavigate = false }: { isHome: boolean, disableNavigate?: boolean }) => {
  const musicInfo = usePlayerMusicInfo()
  const [displayPic, setDisplayPic] = useState(() => getMemoryCoverFile(musicInfo.pic) || musicInfo.pic)

  useEffect(() => {
    const pic = musicInfo.pic
    setDisplayPic(getMemoryCoverFile(pic) || pic)
    if (!pic || !/^https?:\/\//i.test(pic)) return
    let cancelled = false
    void getPersistedCoverFile(pic).then((filePath) => {
      if (!cancelled && filePath) setDisplayPic(filePath)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [musicInfo.pic])

  const handleLoad = useCallback(() => {
    const pic = musicInfo.pic
    if (!pic || !/^https?:\/\//i.test(pic)) return
    void cacheCoverFile(pic).then((filePath) => {
      if (filePath) setDisplayPic(filePath)
    }).catch(() => {})
  }, [musicInfo.pic])

  const handlePress = () => {
    // 播放页详情里只作播放条展示，避免重复 push 播放器页面
    if (disableNavigate) return
    // console.log('')
    // console.log(playMusicInfo)
    if (!musicInfo.id) return
    navigations.pushPlayDetailScreen(commonState.componentIds.home!)

    // toast(global.i18n.t('play_detail_todo_tip'), 'long')
  }

  const handleLongPress = () => {
    if (!isHome) return
    const listId = playerState.playMusicInfo.listId
    if (!listId || listId == LIST_IDS.DOWNLOAD) return
    global.app_event.jumpListPosition()
  }

  const handleError = useCallback((url: string | number) => {
    setLoadErrorPicUrl(url as string)
    setMusicInfo({
      pic: null,
    })
  }, [])

  return (
    <TouchableOpacity onLongPress={handleLongPress} onPress={handlePress} activeOpacity={0.7} >
      <Image url={displayPic} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic} style={styles.image} onError={handleError} onLoad={handleLoad} />
    </TouchableOpacity>
  )
}


// const styles = StyleSheet.create({
//   playInfoImg: {

//   },
// })
