import {
  saveLyric,
  saveMusicUrl,
  getMusicUrl as getStoreMusicUrl,
} from '@/utils/data'
import { updateListMusics } from '@/core/list'
import settingState from '@/store/setting/state'

import {
  buildLyricInfo,
  getPlayQuality,
  handleGetOnlineLyricInfo,
  handleGetOnlineMusicUrl,
  handleGetOnlinePicUrl,
  getCachedLyricInfo,
} from './utils'

const coverUrlCache = new Map<string, string>()
type CoverUrlListener = (url: string) => void
const coverUrlListeners = new Map<string, Set<CoverUrlListener>>()

const getCoverKey = (musicInfo: { source: string, id: string }) => `${musicInfo.source}:${musicInfo.id}`

export const getCachedCoverUrl = (musicInfo: { source: string, id: string }) => {
  return coverUrlCache.get(getCoverKey(musicInfo)) ?? ''
}

const rememberCoverUrl = (musicInfo: { source: string, id: string }, url: string) => {
  if (!url) return
  const key = getCoverKey(musicInfo)
  if (coverUrlCache.get(key) === url) return
  coverUrlCache.set(key, url)
  if (coverUrlCache.size > 3000) coverUrlCache.delete(coverUrlCache.keys().next().value!)
  coverUrlListeners.get(key)?.forEach(listener => { listener(url) })
}

export const subscribeCoverUrl = (musicInfo: { source: string, id: string }, listener: CoverUrlListener) => {
  const key = getCoverKey(musicInfo)
  let listeners = coverUrlListeners.get(key)
  if (!listeners) {
    listeners = new Set()
    coverUrlListeners.set(key, listeners)
  }
  listeners.add(listener)
  const cachedUrl = coverUrlCache.get(key)
  if (cachedUrl) listener(cachedUrl)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) coverUrlListeners.delete(key)
  }
}

/* export const setMusicUrl = ({ musicInfo, type, url }: {
  musicInfo: LX.Music.MusicInfo
  type: LX.Quality
  url: string
}) => {
  saveMusicUrl(musicInfo, type, url)
}

export const setPic = (datas: {
  listId: string
  musicInfo: LX.Music.MusicInfo
  url: string
}) => {
  datas.musicInfo.img = datas.url
  updateMusicInfo({
    listId: datas.listId,
    id: datas.musicInfo.songmid,
    data: { img: datas.url },
    musicInfo: datas.musicInfo,
  })
}
 */


export const getMusicUrl = async({ musicInfo, quality, isRefresh, allowToggleSource = true, onToggleSource = () => {} }: {
  musicInfo: LX.Music.MusicInfoOnline
  quality?: LX.Quality
  isRefresh: boolean
  allowToggleSource?: boolean
  onToggleSource?: (musicInfo?: LX.Music.MusicInfoOnline) => void
}): Promise<string> => {
  // if (!musicInfo._types[type]) {
  //   // 兼容旧版酷我源搜索列表过滤128k音质的bug
  //   if (!(musicInfo.source == 'kw' && type == '128k')) throw new Error('该歌曲没有可播放的音频')

  //   // return Promise.reject(new Error('该歌曲没有可播放的音频'))
  // }
  const targetQuality = quality ?? getPlayQuality(settingState.setting['player.playQuality'], musicInfo)
  const cachedUrl = await getStoreMusicUrl(musicInfo, targetQuality)
  if (cachedUrl && !isRefresh) return cachedUrl

  return handleGetOnlineMusicUrl({ musicInfo, quality, onToggleSource, isRefresh, allowToggleSource }).then(({ url, quality: targetQuality, musicInfo: targetMusicInfo, isFromCache }) => {
    if (targetMusicInfo.id != musicInfo.id && !isFromCache) void saveMusicUrl(targetMusicInfo, targetQuality, url)
    void saveMusicUrl(musicInfo, targetQuality, url)
    return url
  })
}

export const getPicUrl = async({ musicInfo, listId, isRefresh, allowToggleSource = true, onToggleSource = () => {} }: {
  musicInfo: LX.Music.MusicInfoOnline
  listId?: string | null
  isRefresh: boolean
  allowToggleSource?: boolean
  onToggleSource?: (musicInfo?: LX.Music.MusicInfoOnline) => void
}): Promise<string> => {
  const coverKey = getCoverKey(musicInfo)
  if (!isRefresh) {
    const cachedUrl = musicInfo.meta.picUrl ? musicInfo.meta.picUrl : coverUrlCache.get(coverKey)
    if (cachedUrl) {
      if (!musicInfo.meta.picUrl) musicInfo.meta.picUrl = cachedUrl
      rememberCoverUrl(musicInfo, cachedUrl)
      return cachedUrl
    }
  }
  return handleGetOnlinePicUrl({ musicInfo, onToggleSource, isRefresh, allowToggleSource }).then(({ url, musicInfo: targetMusicInfo, isFromCache }) => {
    if (url) {
      rememberCoverUrl(musicInfo, url)
      musicInfo.meta.picUrl = url
    }
    if (listId) {
      void updateListMusics([{ id: listId, musicInfo }])
    }
    // savePic({ musicInfo, url, listId })
    return url
  })
}
export const getLyricInfo = async({ musicInfo, isRefresh, allowToggleSource = true, onToggleSource = () => {} }: {
  musicInfo: LX.Music.MusicInfoOnline
  isRefresh: boolean
  allowToggleSource?: boolean
  onToggleSource?: (musicInfo?: LX.Music.MusicInfoOnline) => void
}): Promise<LX.Player.LyricInfo> => {
  if (!isRefresh) {
    const lyricInfo = await getCachedLyricInfo(musicInfo)
    if (lyricInfo) return buildLyricInfo(lyricInfo)
  }

  // lrcRequest = music[musicInfo.source].getLyric(musicInfo)
  return handleGetOnlineLyricInfo({ musicInfo, onToggleSource, isRefresh, allowToggleSource }).then(async({ lyricInfo, musicInfo: targetMusicInfo, isFromCache }) => {
    // lrcRequest = null
    if (isFromCache) return buildLyricInfo(lyricInfo)
    if (targetMusicInfo.id == musicInfo.id) void saveLyric(musicInfo, lyricInfo)
    else void saveLyric(targetMusicInfo, lyricInfo)

    return buildLyricInfo(lyricInfo)
  })
}
