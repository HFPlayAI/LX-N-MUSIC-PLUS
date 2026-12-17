import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import musicSdk from '@/utils/musicSdk'

/**
 * 网易云播放历史同步（歌曲打点）。
 *
 * 以一次实际播放会话为最小单位：达到有效播放时长后立即上报一次；
 * 切歌、队列结束、暂停或停止只做兜底，不要求等到曲目切换才上报。
 */
interface TrackEventInfo {
  track?: number | null
  position?: number
}

interface PlaybackSession {
  songId: string
  played: number
  duration: number
  reported: boolean
  reportInFlight: boolean
  lastFailureAt: number
}

const REPORT_DEDUPE_INTERVAL = 5000
const REPORT_RETRY_INTERVAL = 30000
const UNKNOWN_DURATION_THRESHOLD = 30

let currentSession: PlaybackSession | null = null
let lastReported = { songId: '', at: 0 }

const parseTrackEventInfo = (info: unknown): TrackEventInfo => {
  if (!info || typeof info !== 'object') return {}
  const data = info as Record<string, unknown>
  return {
    track: typeof data.track === 'number' ? data.track : null,
    position: typeof data.position === 'number' && Number.isFinite(data.position)
      ? data.position
      : undefined,
  }
}

const canScrobble = (): boolean => {
  const cookie = settingState.setting['common.wy_cookie']
  const scrobbleEnabled = settingState.setting['common.wy_scrobble']
  return !!(cookie && scrobbleEnabled)
}

const resolveWySongId = (musicInfo: LX.Music.MusicInfo | null | undefined): string | null => {
  if (!musicInfo) return null
  let resolved = musicInfo
  if (resolved.source !== 'wy' && resolved.meta?.toggleMusicInfo?.source === 'wy') {
    resolved = resolved.meta.toggleMusicInfo
  }
  if (resolved.source !== 'wy') return null

  const metaId = resolved.meta?.songId
  if (metaId != null && String(metaId).trim()) return String(metaId).trim()
  const id = String(resolved.id ?? '').replace(/^wy_/, '').trim()
  return id || null
}

const getCurrentSongId = (): string | null => {
  const playMusic = playerState.playMusicInfo.musicInfo
  if (!playMusic) return null
  const musicInfo = 'progress' in playMusic ? playMusic.metadata.musicInfo : playMusic
  return resolveWySongId(musicInfo)
}

const isPlaybackEligible = (played: number, duration: number): boolean => {
  if (!(played > 0)) return false
  if (duration > 0) return played >= duration * 0.5
  return played > UNKNOWN_DURATION_THRESHOLD
}

const createSession = (songId: string, duration = 0): PlaybackSession => ({
  songId,
  played: 0,
  duration,
  reported: false,
  reportInFlight: false,
  lastFailureAt: 0,
})

const reportScrobble = async(songId: string, durationSeconds: number) => {
  try {
    await musicSdk.wy.user.scrobble(songId, '0', durationSeconds)
    console.log('wy scrobble success:', songId)
  } catch (err: any) {
    console.warn('wy scrobble failed:', err?.message ?? err)
    throw err
  }
}

const reportIfEligible = (session: PlaybackSession, played = session.played) => {
  if (session.reported || session.reportInFlight || !canScrobble()) return
  if (!isPlaybackEligible(played, session.duration)) return

  const now = Date.now()
  if (lastReported.songId === session.songId && now - lastReported.at < REPORT_DEDUPE_INTERVAL) {
    session.reported = true
    return
  }
  if (session.lastFailureAt > 0 && now - session.lastFailureAt < REPORT_RETRY_INTERVAL) return

  const reportDuration = session.duration > 0
    ? Math.max(session.duration, played)
    : played
  const seconds = Math.min(Math.max(1, Math.floor(reportDuration)), 14400)
  session.reportInFlight = true
  void reportScrobble(session.songId, seconds).then(() => {
    session.reported = true
    lastReported = { songId: session.songId, at: Date.now() }
  }).catch(() => {
    session.lastFailureAt = Date.now()
  }).finally(() => {
    session.reportInFlight = false
  })
}

const finishSession = (session: PlaybackSession | null, eventPosition?: number) => {
  if (!session) return
  const played = eventPosition != null && eventPosition > 0
    ? Math.max(session.played, eventPosition)
    : session.played
  reportIfEligible(session, played)
  if (currentSession === session) currentSession = null
}

const handlePlayProgressChanged = (progress: typeof playerState.progress) => {
  const songId = getCurrentSongId()
  if (!songId) {
    finishSession(currentSession)
    currentSession = null
    return
  }

  if (!currentSession || currentSession.songId !== songId) {
    finishSession(currentSession)
    currentSession = createSession(songId, progress.maxPlayTime > 0 ? progress.maxPlayTime : 0)
  }

  if (progress.nowPlayTime > currentSession.played) {
    currentSession.played = progress.nowPlayTime
  }
  if (progress.maxPlayTime > 0) currentSession.duration = progress.maxPlayTime
  reportIfEligible(currentSession)
}

global.state_event.on('playProgressChanged', handlePlayProgressChanged)

export const handleTrackChanged = (info?: unknown) => {
  const payload = parseTrackEventInfo(info)
  if (payload.track == null) return
  finishSession(currentSession, payload.position)
}

export const handleQueueEnded = (info?: unknown) => {
  const payload = parseTrackEventInfo(info)
  if (payload.track == null) return
  finishSession(currentSession, payload.position)
}

export const handlePlaybackPaused = () => {
  if (!currentSession) return
  reportIfEligible(currentSession)
}

export const handlePlaybackStopped = () => {
  finishSession(currentSession)
}
