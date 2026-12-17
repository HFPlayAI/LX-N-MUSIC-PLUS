import { memo, useCallback, useEffect, useRef, useState } from 'react'

import Image from './Image'
import { getPicPath } from '@/core/music'
import { getCachedCoverUrl, subscribeCoverUrl } from '@/core/music/online'
import { scaleSizeH } from '@/utils/pixelRatio'

const COVER_SIZE = scaleSizeH(32)
const MAX_CONCURRENT_REQUESTS = 4
const MAX_COVER_RETRIES = 2
const RETRY_DELAY = 800
const COVER_STYLE = {
  width: COVER_SIZE,
  height: COVER_SIZE,
  borderRadius: scaleSizeH(3),
}

const coverUrlCache = new Map<string, string>()
const pendingRequests = new Map<string, Promise<string>>()
const requestQueue: Array<() => void> = []
let activeRequests = 0

const getMusicKey = (musicInfo: LX.Music.MusicInfo) => `${musicInfo.source}:${musicInfo.id}`
const getDirectCoverUrl = (musicInfo: LX.Music.MusicInfo, key: string) => {
  const picUrl = musicInfo.meta?.picUrl
  if (picUrl) return picUrl
  return coverUrlCache.get(key) ?? getCachedCoverUrl(musicInfo)
}

async function withRequestSlot<T>(task: () => Promise<T>): Promise<T> {
  if (activeRequests >= MAX_CONCURRENT_REQUESTS) {
    await new Promise<void>(resolve => { requestQueue.push(resolve) })
  }
  activeRequests++
  try {
    return await task()
  } finally {
    activeRequests--
    requestQueue.shift()?.()
  }
}

const loadCoverUrl = async(musicInfo: LX.Music.MusicInfo, force = false) => {
  const key = getMusicKey(musicInfo)
  const cached = force ? '' : coverUrlCache.get(key) ?? getCachedCoverUrl(musicInfo)
  if (cached) return cached
  const pending = pendingRequests.get(key)
  if (pending) return pending

  const request = withRequestSlot(async() => {
    return getPicPath({
      musicInfo,
      isRefresh: force,
    })
  }).then((url) => {
    if (url) {
      coverUrlCache.set(key, url)
      if (musicInfo.meta.picUrl !== url) musicInfo.meta.picUrl = url
    }
    return url
  }).finally(() => {
    pendingRequests.delete(key)
  })
  pendingRequests.set(key, request)
  return request
}

export default memo(({ musicInfo }: { musicInfo: LX.Music.MusicInfo }) => {
  const key = getMusicKey(musicInfo)
  const musicInfoRef = useRef(musicInfo)
  musicInfoRef.current = musicInfo
  const [resolved, setResolved] = useState(() => ({ key, url: getDirectCoverUrl(musicInfo, key) }))
  const resolvedUrl = resolved.key === key ? resolved.url : getDirectCoverUrl(musicInfo, key)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const imageRetryRef = useRef(0)

  const clearRetryTimer = useCallback(() => {
    if (!retryTimerRef.current) return
    clearTimeout(retryTimerRef.current)
    retryTimerRef.current = null
  }, [])

  useEffect(() => {
    imageRetryRef.current = 0
    const latest = musicInfoRef.current
    const directUrl = getDirectCoverUrl(latest, key)
    setResolved({ key, url: directUrl })
    const unsubscribe = subscribeCoverUrl(latest, (url) => {
      if (url) setResolved({ key, url })
    })
    if (directUrl || latest.source === 'local') return unsubscribe

    let cancelled = false
    const load = (attempt = 0) => {
      void loadCoverUrl(musicInfoRef.current).then((url) => {
        if (cancelled) return
        if (url) {
          setResolved({ key, url })
          return
        }
        if (attempt >= MAX_COVER_RETRIES) return
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null
          load(attempt + 1)
        }, RETRY_DELAY * (attempt + 1))
      }).catch(() => {
        if (cancelled || attempt >= MAX_COVER_RETRIES) return
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null
          load(attempt + 1)
        }, RETRY_DELAY * (attempt + 1))
      })
    }
    load()
    return () => {
      cancelled = true
      unsubscribe()
      clearRetryTimer()
    }
  }, [clearRetryTimer, key])

  const handleImageError = useCallback(() => {
    const latest = musicInfoRef.current
    if (latest.source === 'local') return
    if (imageRetryRef.current >= MAX_COVER_RETRIES) return
    imageRetryRef.current++
    clearRetryTimer()
    setResolved({ key, url: '' })
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null
      void loadCoverUrl(musicInfoRef.current, true).then((nextUrl) => {
        if (nextUrl) setResolved({ key, url: nextUrl })
      }).catch(() => {})
    }, RETRY_DELAY)
  }, [clearRetryTimer, key])

  return <Image url={resolvedUrl} style={COVER_STYLE} onError={handleImageError} />
})
