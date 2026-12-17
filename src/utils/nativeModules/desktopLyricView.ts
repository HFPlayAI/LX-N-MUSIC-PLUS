import { NativeEventEmitter, NativeModules } from 'react-native'

const { DesktopLyricModule } = NativeModules

export interface DesktopLyricOptions {
  isLock: boolean
  width: number
  height: number
  positionX: number
  positionY: number
  fontScale: number
  color: string
  align: LX.AppSetting['desktopLyric.align']
  bare: boolean
  backgroundOpacity: number
}

export const showDesktopLyricWindow = async(options: DesktopLyricOptions): Promise<void> => {
  return DesktopLyricModule.showDesktopLyric(options)
}

export const hideDesktopLyricWindow = async(): Promise<void> => {
  return DesktopLyricModule.hideDesktopLyric()
}

export const setDesktopLyricDocument = async(
  lyric: string,
  translation: string,
  roma: string,
): Promise<void> => {
  return DesktopLyricModule.setLyric(lyric, translation || '', roma || '')
}

export const playDesktopLyricAt = async(positionMs: number): Promise<void> => {
  return DesktopLyricModule.play(positionMs)
}

export const seekDesktopLyricAt = async(positionMs: number): Promise<void> => {
  return DesktopLyricModule.seek(positionMs)
}

export const pauseDesktopLyricAt = async(): Promise<void> => {
  return DesktopLyricModule.pause()
}

export const setDesktopLyricRate = async(rate: number): Promise<void> => {
  return DesktopLyricModule.setPlaybackRate(rate)
}

export const setDesktopLyricTranslation = async(visible: boolean): Promise<void> => {
  return DesktopLyricModule.toggleTranslation(visible)
}

export const setDesktopLyricRoma = async(visible: boolean): Promise<void> => {
  return DesktopLyricModule.toggleRoma(visible)
}

export const setDesktopLyricLock = async(locked: boolean): Promise<void> => {
  return DesktopLyricModule.toggleLock(locked)
}

export const setDesktopLyricFontScale = async(percent: number): Promise<void> => {
  return DesktopLyricModule.setFontScale(percent)
}

export const setDesktopLyricTextColor = async(color: string): Promise<void> => {
  return DesktopLyricModule.setColor(color)
}

export const setDesktopLyricAlignMode = async(
  align: LX.AppSetting['desktopLyric.align'],
): Promise<void> => {
  return DesktopLyricModule.setAlign(align)
}

export const setDesktopLyricBareMode = async(bare: boolean): Promise<void> => {
  return DesktopLyricModule.setBare(bare)
}

export const setDesktopLyricBackgroundOpacity = async(percent: number): Promise<void> => {
  return DesktopLyricModule.setBackgroundOpacity(percent)
}

export const setDesktopLyricWindowSize = async(
  widthPercent: number,
  heightDp: number,
): Promise<void> => {
  return DesktopLyricModule.setWindowSize(widthPercent, heightDp)
}

export const setDesktopLyricWindowPosition = async(
  xPercent: number,
  yPercent: number,
): Promise<void> => {
  return DesktopLyricModule.setPosition(xPercent, yPercent)
}

export const checkDesktopLyricOverlayPermission = async(): Promise<void> => {
  return DesktopLyricModule.checkOverlayPermission()
}

export const openDesktopLyricOverlayPermission = async(): Promise<void> => {
  return DesktopLyricModule.openOverlayPermissionActivity()
}

export const onDesktopLyricWindowPositionChange = (
  handler: (position: { x: number, y: number }) => void,
): () => void => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  const eventEmitter = new NativeEventEmitter(DesktopLyricModule)
  const listener = eventEmitter.addListener('desktop-lyric-position', event => {
    handler(event as { x: number, y: number })
  })
  return () => {
    listener.remove()
  }
}

export const onDesktopLyricOpenSettings = (handler: () => void): () => void => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  const eventEmitter = new NativeEventEmitter(DesktopLyricModule)
  const listener = eventEmitter.addListener('desktop-lyric-open-settings', handler)
  return () => {
    listener.remove()
  }
}
