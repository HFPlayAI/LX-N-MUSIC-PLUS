import type { I18n } from '@/lang/i18n'

declare global {
  namespace LX {
    type AddMusicLocationType = 'top' | 'bottom'

    interface WyAccountInfo {
      /**
       * 登录 Cookie（含 MUSIC_U）
       */
      cookie: string
      /**
       * 账号昵称
       */
      nickname?: string
      /**
       * 账号头像 URL
       */
      avatarUrl?: string
      /**
       * 网易云 UID
       */
      uid?: string
      /**
       * 该账号 Cookie 的签发/最近续期时间（毫秒时间戳）
       */
      cookieAt?: number
    }

    interface AppSetting {
      version: string
      /**
       * 是否跟随系统切换亮暗主题
       */
      'common.isAutoTheme': boolean

      /**
       * 语言id
       */
      'common.langId': I18n['locale'] | null

      /**
       * api id
       */
      'common.apiSource': string

      /**
       * 网易云登录 Cookie（含 MUSIC_U），空串表示未登录
       */
      'common.wy_cookie': string

      /**
       * 当前 Cookie 的签发/最近续期时间（毫秒时间戳），0 表示未知
       */
      'common.wy_cookie_at': number

      /**
       * 最近一次尝试刷新网易云凭证的时间（毫秒时间戳）
       */
      'common.wy_refresh_checked_at': number

      /**
       * 是否定时检查网易云登录态，并在服务端支持时尝试刷新凭证
       */
      'common.wy_auto_refresh': boolean

      /**
       * 网易云多账号已保存的账号列表
       */
      'common.wy_accounts': LX.WyAccountInfo[]

      /**
       * 是否将播放记录同步到网易云（每日播放打点）
       */
      'common.wy_scrobble': boolean

      /**
       * 是否自动检查内置 GitHub 音源仓库的新版本（每 24 小时）
       */
      'common.sourceRepoAutoUpdate': boolean

      /**
       * 更新音源后，若当前使用「合并优质源」，是否自动重新合并
       */
      'common.sourceRepoAutoMerge': boolean

      /**
       * 启动后自动合并优质源，并将成功合并时间作为 24 小时周期起点
       */
      'common.sourceRepoAutoMergeSchedule': boolean

      /**
       * 音源名称类型，原名、别名
       */
      'common.sourceNameType': 'alias' | 'real'

      /**
       * 歌曲分享方式
       */
      'common.shareType': 'system' | 'clipboard'

      /**
       * 是否同意软件协议
       */
      'common.isAgreePact': boolean

      /**
       * 是否在键盘弹出时隐藏播放栏
       */
      'common.autoHidePlayBar': boolean

      /**
       * 抽屉组件弹出方向
       */
      'common.drawerLayoutPosition': 'left' | 'right'

      /**
       * 启用首页滑动
       */
      'common.homePageScroll': boolean

      /**
       * 允许通过底栏进度条调整进度
       */
      'common.allowProgressBarSeek': boolean

      /**
       * 是否显示返回按钮
       */
      'common.showBackBtn': boolean

      /**
       * 是否显示退出按钮
       */
      'common.showExitBtn': boolean

      /**
       * 使用系统文件选择器
       */
      'common.useSystemFileSelector': boolean

      /**
       * 总是保留状态栏高度
       */
      'common.alwaysKeepStatusbarHeight': boolean

      /**
       * 主题id
       */
      'theme.id': string

      /**
       * 亮色主题id
       */
      'theme.lightId': string

      /**
       * 暗色主题id
       */
      'theme.darkId': string

      /**
       * 隐藏黑色主题背景
       */
      'theme.hideBgDark': boolean

      /**
       * 动态背景
       */
      'theme.dynamicBg': boolean

      /**
       * 字体阴影
       */
      'theme.fontShadow': boolean

      /**
       * 启动时自动播放歌曲
       */
      'player.startupAutoPlay': boolean

      /**
       * 全源竞速：开 = 每次取链并发抢，关 = 当前源失败后才换源
       */
      'player.raceAllSources': boolean

      /**
       * 启动后打开歌曲详细界面
       */
      'player.startupPushPlayDetailScreen': boolean

      /**
       * 切歌模式
       */
      'player.togglePlayMethod': 'listLoop' | 'random' | 'singleLoop'

      /**
       * 横屏播放栏样式
       */
      'player.playBarStyle': 'simple' | 'medium'

      /**
       * 优先播放的音质
       */
      'player.playQuality': LX.Quality

      /**
       * 「合并优质源」判定达标的响应耗时上限（ms）
       */
      'player.mergeSpeedLimit': number

      /**
       * 启动软件时是否恢复上次播放进度
       */
      'player.isSavePlayTime': boolean

      /**
       * 音量大小
       */
      'player.volume': number

      /**
       * 播放速率
       */
      'player.playbackRate': number

      /**
       * 音调调整倍率，0.5 至 1.5
       */
      'player.soundEffect.pitchShifter.playbackRate': number

      /**
       * 环境混响脉冲文件名，空串表示关闭
       */
      'player.soundEffect.convolution.fileName': string

      /**
       * 环境混响原始音频增益，0 至 50，对应 0% 至 500%
       */
      'player.soundEffect.convolution.mainGain': number

      /**
       * 环境混响效果增益，0 至 50，对应 0% 至 500%
       */
      'player.soundEffect.convolution.sendGain': number

      'player.soundEffect.biquadFilter.hz31': number
      'player.soundEffect.biquadFilter.hz62': number
      'player.soundEffect.biquadFilter.hz125': number
      'player.soundEffect.biquadFilter.hz250': number
      'player.soundEffect.biquadFilter.hz500': number
      'player.soundEffect.biquadFilter.hz1000': number
      'player.soundEffect.biquadFilter.hz2000': number
      'player.soundEffect.biquadFilter.hz4000': number
      'player.soundEffect.biquadFilter.hz8000': number
      'player.soundEffect.biquadFilter.hz16000': number

      /**
       * 是否开启 3D 立体环绕
       */
      'player.soundEffect.panner.enable': boolean

      /**
       * 3D 环绕声音距离，内部除以 10 后使用
       */
      'player.soundEffect.panner.soundR': number

      /**
       * 3D 环绕速度，1 至 50
       */
      'player.soundEffect.panner.speed': number

      /**
       * 缓存大小设置 unit MiB
       */
      'player.cacheSize': string

      /**
       * 定时暂停播放-倒计时时间
       */
      'player.timeoutExit': string

      /**
       * 定时暂停播放-是否等待歌曲播放完毕再暂停
       */
      'player.timeoutExitPlayed': boolean

      /**
       * 点击相同列表内的歌曲切歌时是否清空已播放列表（随机模式下列表内所有歌曲会重新参与随机）
       */
      'player.isAutoCleanPlayedList': boolean

      /**
       * 其他应用播放声音时是否自动暂停
       */
      'player.isHandleAudioFocus': boolean

      /**
       * 是否启用音频卸载功能（这可以节省耗电量，没有播放异常问题不建议关闭）
       */
      'player.isEnableAudioOffload': boolean

      /**
       * 是否显示语音点歌提示（Toast 反馈）
       */
      'player.isShowVoiceTip': boolean

      /**
       * 是否显示歌词翻译
       */
      'player.isShowLyricTranslation': boolean

      /**
       * 是否显示歌词罗马音
       */
      'player.isShowLyricRoma': boolean

      /**
       * 是否在通知栏显示歌曲图片
       */
      'player.isShowNotificationImage': boolean

      /**
       * 是否将歌词从简体转换为繁体
       */
      'player.isS2t': boolean

      /**
       * 是否启用蓝牙歌词
       */
      'player.isShowBluetoothLyric': boolean

      /**
       * 是否启用蓝牙完整歌词
       */
      'player.isShowBluetoothFullLyric': boolean

      /**
       * 播放详情页-是否缩放当前播放的歌词行
       */
      // 'playDetail.isZoomActiveLrc': boolean

      /**
       * 播放详情页-是否允许通过歌词调整播放进度
       */
      // 'playDetail.isShowLyricProgressSetting': boolean

      /**
       * 播放详情页-歌词对齐方式
       */
      'playDetail.style.align': 'center' | 'left' | 'right'

      /**
       * 竖屏歌词字体大小
       */
      'playDetail.vertical.style.lrcFontSize': number

      /**
       * 横屏歌词字体大小
       */
      'playDetail.horizontal.style.lrcFontSize': number

      /**
       * 播放详情页-是否允许通过歌词调整播放进度
       */
      'playDetail.isShowLyricProgressSetting': boolean

      /**
       * 播放详情页-封面是否旋转（唱片模式），false 为静止海报
       */
      'playDetail.isCoverSpin': boolean

      /**
       * 是否启用桌面歌词
       */
      'desktopLyric.enable': boolean

      /**
       * 是否锁定桌面歌词
       */
      'desktopLyric.isLock': boolean

      /**
       * 桌面歌词窗口宽度，占屏幕宽度的百分比
       */
      'desktopLyric.windowWidth': number

      /**
       * 桌面歌词窗口高度，单位 dp
       */
      'desktopLyric.windowHeight': number

      /**
       * 桌面歌词水平对齐方式
       */
      'desktopLyric.align': 'left' | 'center' | 'right'

      /**
       * 纯净歌词模式：只移除悬浮窗背景
       */
      'desktopLyric.bare': boolean

      /**
       * 桌面歌词窗口背景透明度，0-100
       */
      'desktopLyric.backgroundOpacity': number

      /**
       * 桌面歌词字号百分比，40-200
       */
      'desktopLyric.style.fontScale': number

      /**
       * 桌面歌词文字颜色
       */
      'desktopLyric.style.color': string

      /**
       * 桌面歌词窗口宽度
       */
      'desktopLyric.width': number

      /**
       * 桌面歌词最大行数
       */
      'desktopLyric.maxLineNum': number

      /**
       * 桌面歌词是否使用单行显示
       */
      'desktopLyric.isSingleLine': boolean

      /**
       * 桌面歌词是否启用歌词切换动画
       */
      'desktopLyric.showToggleAnima': boolean

      /**
       * 桌面歌词窗口x坐标
       */
      'desktopLyric.position.x': number

      /**
       * 桌面歌词窗口y坐标
       */
      'desktopLyric.position.y': number

      /**
       * 歌词水平对齐方式
       */
      'desktopLyric.textPosition.x': 'left' | 'center' | 'right'

      /**
       * 歌词垂直对齐方式
       */
      'desktopLyric.textPosition.y': 'top' | 'center' | 'bottom'

      /**
       * 桌面歌词字体大小
       */
      'desktopLyric.style.fontSize': number

      /**
       * 桌面歌词字体透明度
       */
      'desktopLyric.style.opacity': number

      /**
       * 桌面歌词未播放字体颜色
       */
      'desktopLyric.style.lyricUnplayColor': string

      /**
        * 桌面歌词已播放字体颜色
        */
      'desktopLyric.style.lyricPlayedColor': string

      /**
        * 桌面歌词字体阴影颜色
        */
      'desktopLyric.style.lyricShadowColor': string

      /**
       * 是否显示热门搜索
       */
      'search.isShowHotSearch': boolean

      /**
       * 是否显示搜索历史
       */
      'search.isShowHistorySearch': boolean

      /**
       * 是否启用双击列表里的歌曲时自动切换到当前列表播放（仅对歌单、排行榜有效）
       */
      'list.isClickPlayList': boolean

      /**
       * 是否显示歌曲来源（仅对我的列表有效）
       */
      'list.isShowSource': boolean

      /**
       * 是否显示歌曲专辑名
       */
      'list.isShowAlbumName': boolean

      /**
       * 是否显示歌曲时长
       */
      'list.isShowInterval': boolean

      /**
       * 横屏歌曲列表是否显示歌曲封面
       */
      'list.isShowCoverHorizontal': boolean

      /**
       * 是否自动恢复列表滚动位置（仅对我的列表有效）
       */
      'list.isSaveScrollLocation': boolean

      /**
       * 添加歌曲到我的列表时的方式
       */
      'list.addMusicLocationType': AddMusicLocationType

      /**
       * 文件命名方式
       */
      'download.savePath': string
      'download.maxConcurrent': number
      'download.enable': boolean
      'player.cacheLocation': 'internal' | 'external' | 'custom'
      'player.cachePath': string
      'download.fileName': '歌名 - 歌手' | '歌手 - 歌名' | '歌名'

      /**
       * 是否启用同步
       */
      'sync.enable': boolean
    }
  }
}

