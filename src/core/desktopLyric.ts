import {
  setLyric as setRemoteLyric,
  play as playRemote,
  setSendLyricTextEvent,
} from '@/utils/nativeModules/lyricDesktop'
import {
  checkDesktopLyricOverlayPermission,
  hideDesktopLyricWindow,
  onDesktopLyricOpenSettings,
  onDesktopLyricWindowPositionChange,
  openDesktopLyricOverlayPermission,
  pauseDesktopLyricAt,
  playDesktopLyricAt,
  seekDesktopLyricAt,
  setDesktopLyricAlignMode,
  setDesktopLyricBackgroundOpacity,
  setDesktopLyricBareMode,
  setDesktopLyricDocument,
  setDesktopLyricFontScale,
  setDesktopLyricLock,
  setDesktopLyricRate,
  setDesktopLyricRoma,
  setDesktopLyricTextColor,
  setDesktopLyricTranslation,
  setDesktopLyricWindowPosition,
  setDesktopLyricWindowSize,
  showDesktopLyricWindow,
} from '@/utils/nativeModules/desktopLyricView'
import settingState from '@/store/setting/state'
import playerState from '@/store/player/state'
import { tranditionalize } from '@/utils/simplify-chinese-main'
import { getPosition } from '@/plugins/player'
export {
  onLyricLinePlay,
} from '@/utils/nativeModules/lyricDesktop'
export { onDesktopLyricOpenSettings }

export const showDesktopLyric = async() => {
  const setting = settingState.setting
  await showDesktopLyricWindow({
    isLock: setting['desktopLyric.isLock'],
    width: setting['desktopLyric.windowWidth'],
    height: setting['desktopLyric.windowHeight'],
    positionX: setting['desktopLyric.position.x'],
    positionY: setting['desktopLyric.position.y'],
    fontScale: setting['desktopLyric.style.fontScale'],
    color: setting['desktopLyric.style.color'],
    align: setting['desktopLyric.align'],
    bare: setting['desktopLyric.bare'],
    backgroundOpacity: setting['desktopLyric.backgroundOpacity'],
  })
  let lrc = playerState.musicInfo.lrc ?? ''
  let tlrc = playerState.musicInfo.tlrc ?? ''
  let rlrc = playerState.musicInfo.rlrc ?? ''
  if (setting['player.isS2t']) {
    lrc = tranditionalize(lrc)
    tlrc = tranditionalize(tlrc)
  }
  await setDesktopLyricDocument(lrc, tlrc, rlrc)
  if (!global.lx.gettingUrlId) {
    void getPosition().then(position => {
      if (playerState.isPlay) void playDesktopLyricAt(position * 1000)
      else void seekDesktopLyricAt(position * 1000)
    })
  }
}

export const hideDesktopLyric = async() => {
  return hideDesktopLyricWindow()
}

export const playDesktopLyric = playDesktopLyricAt
export const pauseDesktopLyric = pauseDesktopLyricAt
export const seekDesktopLyric = seekDesktopLyricAt
export const setDesktopLyric = setDesktopLyricDocument
export const setDesktopLyricPlaybackRate = setDesktopLyricRate
export const toggleDesktopLyricTranslation = setDesktopLyricTranslation
export const toggleDesktopLyricRoma = setDesktopLyricRoma
export const toggleDesktopLyricLock = setDesktopLyricLock
export const setDesktopLyricColor = async(_unplayColor: string | null, playedColor: string | null, _shadowColor: string | null) => {
  return setDesktopLyricTextColor(playedColor ?? settingState.setting['desktopLyric.style.color'])
}
export const setDesktopLyricTextColorValue = setDesktopLyricTextColor
export const setDesktopLyricAlpha = setDesktopLyricBackgroundOpacity
export const setDesktopLyricTextSize = setDesktopLyricFontScale
export const setDesktopLyricBare = setDesktopLyricBareMode
export const setDesktopLyricBackgroundOpacityValue = setDesktopLyricBackgroundOpacity
export const setDesktopLyricAlign = setDesktopLyricAlignMode
export const setDesktopLyricWindowSizeValue = setDesktopLyricWindowSize
export const setDesktopLyricPosition = setDesktopLyricWindowPosition
export const setDesktopLyricTextPosition = async(x: LX.AppSetting['desktopLyric.textPosition.x'] | null, _y: LX.AppSetting['desktopLyric.textPosition.y'] | null) => {
  const align = x ?? settingState.setting['desktopLyric.align']
  return setDesktopLyricAlign(align)
}
export { checkDesktopLyricOverlayPermission }
export const openDesktopLyricOverlayPermissionActivity = openDesktopLyricOverlayPermission
export const onDesktopLyricPositionChange = onDesktopLyricWindowPositionChange


export const showRemoteLyric = async(isSend: boolean) => {
  await setSendLyricTextEvent(isSend)
  if (isSend) {
    let lrc = playerState.musicInfo.lrc ?? ''
    let tlrc = playerState.musicInfo.tlrc ?? ''
    let rlrc = playerState.musicInfo.rlrc ?? ''
    if (settingState.setting['player.isS2t']) {
      lrc = tranditionalize(lrc)
      tlrc = tranditionalize(tlrc)
    }
    await setRemoteLyric(lrc, tlrc, rlrc)
    if (playerState.isPlay && !global.lx.gettingUrlId) {
      void getPosition().then(position => {
        void playRemote(position * 1000)
      })
    }
  }
}
