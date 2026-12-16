import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import themeState from '@/store/theme/state'
import commonState from '@/store/common/state'
import { setBgPic, setBgPicPending } from '@/core/common'

// 与桌面端 displayPic 保持一致：
// - 新封面加载成功后才替换当前背景
// - 无歌曲立即清空
// - 切到新歌但暂时没有封面时，旧背景保留 4 秒后清空
// - 新封面加载失败立即清空，不保留上一张
// - 用 token 防止旧请求覆盖新状态
const EMPTY_TIMEOUT = 4000

let currentSongId: string | null = null
let currentPic: string | null = null
let requestToken = 0
let emptyTimer: ReturnType<typeof setTimeout> | null = null

const shouldUseCoverBg = () => settingState.setting['theme.dynamicBg'] || themeState.theme.id == 'highlight_glass'

const formatUri = <T extends string | null>(url: T) => {
  return (typeof url == 'string' && url.startsWith('/')) ? `file://${url}` : url
}

const cancelEmptyTimer = () => {
  if (!emptyTimer) return
  clearTimeout(emptyTimer)
  emptyTimer = null
}

const clearBg = () => {
  cancelEmptyTimer()
  requestToken++
  if (commonState.bgPicPending) setBgPicPending(null)
  if (commonState.bgPic != null) setBgPic(null)
}

const requestBg = (rawPic: string) => {
  const url = formatUri(rawPic)
  const pending = commonState.bgPicPending
  if (pending && pending.url == url) return
  if (!pending && commonState.bgPic == url) return
  cancelEmptyTimer()
  const token = ++requestToken
  setBgPicPending({ url, token })
}

const startEmptyTimer = (songId: string) => {
  cancelEmptyTimer()
  // 让尚未完成的旧歌曲封面加载失效
  requestToken++
  if (commonState.bgPicPending) setBgPicPending(null)
  if (commonState.bgPic == null) return
  const token = requestToken
  emptyTimer = setTimeout(() => {
    emptyTimer = null
    if (token != requestToken) return
    if (!shouldUseCoverBg()) return
    if (currentSongId != songId) return
    if (currentPic && currentPic != playerState.loadErrorPicUrl) return
    setBgPic(null)
  }, EMPTY_TIMEOUT)
}

const handleMusicInfo = (musicInfo: typeof playerState.musicInfo) => {
  const songId = musicInfo.id ?? null
  const pic = musicInfo.pic ?? null
  const hadPic = !!currentPic
  const songChanged = songId != currentSongId
  currentSongId = songId
  currentPic = pic

  if (!shouldUseCoverBg()) return
  if (!songId) {
    clearBg()
    return
  }

  const isLoadError = pic != null && pic == playerState.loadErrorPicUrl
  if (pic && !isLoadError) {
    requestBg(pic)
    return
  }

  if (songChanged) {
    startEmptyTimer(songId)
    return
  }

  if (isLoadError || hadPic) {
    clearBg()
  }
}

export const handleBgPicLoad = (url: string, token: number) => {
  if (!shouldUseCoverBg()) return
  if (token != requestToken) return
  const pending = commonState.bgPicPending
  if (!pending || pending.url != url || pending.token != token) return
  setBgPicPending(null)
  if (commonState.bgPic != url) setBgPic(url)
}

export const handleBgPicError = (url: string, token: number) => {
  if (token != requestToken) return
  const pending = commonState.bgPicPending
  if (!pending || pending.url != url || pending.token != token) return
  clearBg()
}

const syncCoverBg = () => {
  cancelEmptyTimer()
  requestToken++
  if (commonState.bgPicPending) setBgPicPending(null)
  if (!shouldUseCoverBg()) {
    if (commonState.bgPic != null) setBgPic(null)
    currentSongId = playerState.musicInfo.id ?? null
    currentPic = playerState.musicInfo.pic ?? null
    return
  }
  currentSongId = null
  currentPic = null
  handleMusicInfo(playerState.musicInfo)
}

const handleConfigUpdated: typeof global.state_event.configUpdated = (keys, setting) => {
  if (!keys.includes('theme.dynamicBg')) return
  syncCoverBg()
}

const handleThemeUpdated = () => {
  syncCoverBg()
}

export default () => {
  if (shouldUseCoverBg()) handleMusicInfo(playerState.musicInfo)
  global.state_event.on('playerMusicInfoChanged', handleMusicInfo)
  global.state_event.on('configUpdated', handleConfigUpdated)
  global.state_event.on('themeUpdated', handleThemeUpdated)
}
