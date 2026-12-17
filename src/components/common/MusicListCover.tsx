import { memo, useCallback, useEffect, useRef, useState } from 'react'

import Image from './Image'
import { getPicPath } from '@/core/music'
import { scaleSizeH } from '@/utils/pixelRatio'

const COVER_SIZE = scaleSizeH(32)
const MAX_CONCURRENT_REQUESTS = 4
const MAX_COVER_RETRIES = 1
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
  return coverUrlCache.get(key) ?? ''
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

const loadCoverUrl = async(musicInfo: LX.Music.MusicInfo) => {
  const key = getMusicKey(musicInfo)
  const cached = coverUrlCache.get(key)
  if (cached) return cached
  const pending = pendingRequests.get(key)
  if (pending) return pending

  const request = withRequestSlot(async() => {
    return getPicPath({
      musicInfo,
      isRefresh: false,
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
  const [resolvedUrl, setResolvedUrl] = useState(getDirectCoverUrl(musicInfo, key))
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const imageRetryRef = useRef(0)

  const clearRetryTimer = useCallback(() => {
    if (!retryTimerRef.current) return
    clearTimeout(retryTimerRef.current)
    retryTimerRef.current = null
  }, [])

  useEffect(() => {
    imageRetryRef.current = 0
    const directUrl = getDirectCoverUrl(musicInfo, key)
    setResolvedUrl(directUrl)
    if (directUrl || musicInfo.source === 'local') return

    let cancelled = false
    const load = (attempt = 0) => {
      void loadCoverUrl(musicInfo).then((url) => {
        if (cancelled) return
        if (url) {
          setResolvedUrl(url)
          return
        }
        if (attempt >= MAX_COVER_RETRIES) return
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null
          load(attempt + 1)
        }, RETRY_DELAY)
      }).catch(() => {
        if (cancelled || attempt >= MAX_COVER_RETRIES) return
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null
          load(attempt + 1)
        }, RETRY_DELAY)
      })
    }
    load()
    return () => {
      cancelled = true
      clearRetryTimer()
    }
  }, [clearRetryTimer, key, musicInfo])

  const handleImageError = useCallback(() => {
    if (musicInfo.source === 'local') return
    if (imageRetryRef.current >= MAX_COVER_RETRIES) return
    imageRetryRef.current++
    clearRetryTimer()
    setResolvedUrl('')
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null
      const url = getDirectCoverUrl(musicInfo, key)
      if (url) {
        setResolvedUrl(url)
        return
      }
      void loadCoverUrl(musicInfo).then((nextUrl) => {
        if (nextUrl) setResolvedUrl(nextUrl)
      }).catch(() => {})
    }, RETRY_DELAY)
  }, [clearRetryTimer, key, musicInfo])

  return <Image url={resolvedUrl} style={COVER_STYLE} onError={handleImageError} />
})
