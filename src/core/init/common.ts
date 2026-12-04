// import musicSdk from '@/utils/musicSdk'
// import commonActions from '@/store/common/action'
import playerState from '@/store/player/state'
import { setBgPic } from '@/core/common'
import settingState from '@/store/setting/state'

// const handleUpdateSourceNmaes = () => {
//   const prefix = settingState.setting['common.sourceNameType'] == 'real' ? 'source_' : 'source_alias_'
//   const sourceNames: Record<LX.OnlineSource | 'all', string> = {
//     kw: 'kw',
//     tx: 'tx',
//     kg: 'kg',
//     mg: 'mg',
//     wy: 'wy',
//     // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
//     all: global.i18n.t(prefix + 'all' as any),
//   }
//   for (const { id } of musicSdk.sources) {
//     // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
//     sourceNames[id as LX.OnlineSource] = global.i18n.t(prefix + id as any)
//   }
//   commonActions.setSourceNames(sourceNames)
// }
const formatUri = <T extends string | null>(url: T) => {
  return (typeof url == 'string' && url.startsWith('/')) ? `file://${url}` : url
}

export default async(setting: LX.AppSetting) => {
  // const handleConfigUpdated = (keys: Array<keyof LX.AppSetting>, setting: Partial<LX.AppSetting>) => {
  //   // if (keys.includes('common.sourceNameType')) handleUpdateSourceNmaes()
  //   handleConfigUpdate(keys, setting)
  // }

  let isDynamicBg = setting['theme.dynamicBg']

  // 直接读当前歌曲封面，不缓存闭包变量。
  // 之前缓存的 pic 和 playerState.musicInfo.pic 会因切主题 / 重新取封面而不一致，
  // 导致「关掉开关再打开」时 handleUpdatePic 因为对不上而直接 return，背景再也回不来。
  const applyBgPic = () => {
    const currentPic = playerState.musicInfo.pic
    // 封面为空时「保持现状」而不是主动清空。
    // 切主题会让封面重新取一次，期间 pic 会瞬时为 null；
    // 如果这时 setBgPic(null)，而之后没有再触发 playerMusicInfoChanged，
    // 背景就永久消失了（表现为「切几个主题后动态背景失效」）。
    if (!currentPic || currentPic == playerState.loadErrorPicUrl) return
    const picUrl = formatUri(currentPic)
    console.log('[dynamicBg] setBgPic:', picUrl)
    setBgPic(picUrl)
  }

  const handlePicUpdate = () => {
    // 直接读实时设置，不用闭包里的 isDynamicBg：
    // init 传入的 setting 快照在配置尚未加载完时可能不含该项。
    if (!settingState.setting['theme.dynamicBg']) return
    applyBgPic()
  }

  const handleConfigUpdate = (keys: Array<keyof LX.AppSetting>, setting: Partial<LX.AppSetting>) => {
    if (!keys.includes('theme.dynamicBg')) return
    isDynamicBg = setting['theme.dynamicBg']!
    console.log('[dynamicBg] configUpdated:', isDynamicBg)
    if (isDynamicBg) applyBgPic()
    else setBgPic(null)
  }

  handlePicUpdate()
  global.state_event.on('playerMusicInfoChanged', handlePicUpdate)
  global.state_event.on('configUpdated', handleConfigUpdate)
}
