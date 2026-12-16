import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import musicSdk from '@/utils/musicSdk'
import { toOldMusicInfo } from '@/utils'

/**
 * 网易云播放历史同步（歌曲打点）：
 * 曲目切换 / 播放队列结束时，若上一首实际播放超过一半且开启开关并已登录，
 * 将 wy 源歌曲上报到网易云「最近播放」与「听歌排行」。
 */
interface TrackEventInfo {
  track?: number | null
  position?: number
}

const parseTrackEventInfo = (info: unknown): TrackEventInfo => {
  if (!info || typeof info !== 'object') return {}
  const data = info as Record<string, unknown>
  return {
    track: typeof data.track === 'number' ? data.track : null,
    position: typeof data.position === 'number' && Number.isFinite(data.position) ? data.position : undefined,
  }
}

let lastPlayed: {
  songId: string | null
  played: number
  duration: number
} = { songId: null, played: 0, duration: 0 }
let lastReported = { songId: '', at: 0 }
const REPORT_DEDUPE_INTERVAL = 5000

const canScrobble = (): boolean => {
  const cookie = settingState.setting['common.wy_cookie']
  const scrobbleEnabled = settingState.setting['common.wy_scrobble']
  return !!(cookie && scrobbleEnabled)
}

const reportScrobble = async(songId: string, duration: number) => {
  try {
    await musicSdk.wy.user.scrobble(songId, '0', Math.min(Math.floor(duration), 14400))
    console.log('wy scrobble success:', songId)
  } catch (err) {
    console.warn('wy scrobble failed:', err)
  }
}

const getCurrentSongId = (): string | null => {
  const playMusicInfo = playerState.playMusicInfo.musicInfo
  if (!playMusicInfo) return null
  const musicInfo = 'progress' in playMusicInfo ? playMusicInfo.metadata.musicInfo : playMusicInfo
  if (musicInfo.source !== 'wy') return null
  try {
    const oldInfo = toOldMusicInfo(musicInfo)
    const songId = oldInfo.songmid ?? oldInfo.meta?.songId
    return songId ? String(songId) : null
  } catch {
    return null
  }
}

const resetLastPlayed = () => {
  lastPlayed = { songId: null, played: 0, duration: 0 }
}

const reportIfEligible = (played: number, duration: number) => {
  const songId = lastPlayed.songId
  if (!songId || !canScrobble()) return
  if (!(played > 0)) return
  // 播放超过一半（时长未知时播放超过 30 秒）视为有效播放
  if (!(duration > 0 ? played >= duration * 0.5 : played > 30)) return
  const now = Date.now()
  if (lastReported.songId === songId && now - lastReported.at < REPORT_DEDUPE_INTERVAL) return
  lastReported = { songId, at: now }
  const reportTime = duration > 0 && played >= duration - 2 ? duration : played
  void reportScrobble(songId, reportTime)
}

const handlePlayProgressChanged = (progress: typeof playerState.progress) => {
  // 切歌时 progress 会被重置为 0，忽略这些重置，保留上一首的末次播放进度
  if (progress.nowPlayTime <= 0) return
  const songId = getCurrentSongId()
  if (!songId) return
  lastPlayed = {
    songId,
    played: progress.nowPlayTime,
    duration: progress.maxPlayTime > 0
      ? progress.maxPlayTime
      : lastPlayed.songId === songId ? lastPlayed.duration : 0,
  }
}

global.state_event.on('playProgressChanged', handlePlayProgressChanged)

const handleTrackFinish = (info: TrackEventInfo) => {
  if (!lastPlayed.songId) return
  const eventPosition = info.position ?? null
  // 切到 default 占位轨时原生事件的 position 为 0，不能拿上一首的旧进度重复上报
  const played = eventPosition ?? lastPlayed.played
  reportIfEligible(played, lastPlayed.duration)
  resetLastPlayed()
}

/**
 * 曲目切换时：若上一首播放超过一半，上报播放记录
 */
export const handleTrackChanged = (info?: unknown) => {
  const payload = parseTrackEventInfo(info)
  if (payload.track == null) return
  handleTrackFinish(payload)
}

/**
 * 播放队列结束时：上报最后一首
 */
export const handleQueueEnded = (info?: unknown) => {
  const payload = parseTrackEventInfo(info)
  if (payload.track == null) return
  handleTrackFinish(payload)
}
