import { memo, useEffect, useState } from 'react'

import Image from './Image'
import { getPicUrl } from '@/core/music/online'
import { scaleSizeH } from '@/utils/pixelRatio'

const COVER_SIZE = scaleSizeH(32)
const MAX_CONCURRENT_REQUESTS = 4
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

const loadCoverUrl = async(musicInfo: LX.Music.MusicInfoOnline) => {
  const key = getMusicKey(musicInfo)
  const cached = coverUrlCache.get(key)
  if (cached) return cached
  const pending = pendingRequests.get(key)
  if (pending) return pending

  const request = withRequestSlot(async() => {
    return getPicUrl({
      musicInfo,
      isRefresh: false,
      allowToggleSource: false,
    })
  }).then((url) => {
    if (url) coverUrlCache.set(key, url)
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

  useEffect(() => {
    const directUrl = getDirectCoverUrl(musicInfo, key)
    setResolvedUrl(directUrl)
    if (directUrl || musicInfo.source === 'local') return

    let cancelled = false
    void loadCoverUrl(musicInfo).then((url) => {
      if (!cancelled) setResolvedUrl(url)
    }).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [key, musicInfo])

  return <Image url={resolvedUrl} style={COVER_STYLE} />
})
