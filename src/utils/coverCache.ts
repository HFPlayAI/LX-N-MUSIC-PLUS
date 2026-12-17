import RNFS from 'react-native-fs'
import { stringMd5 } from 'react-native-quick-md5'
import { mkdir, stat, temporaryDirectoryPath, unlink } from '@/utils/fs'

const COVER_CACHE_DIR = `${temporaryDirectoryPath}/music-covers`
const COVER_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/69.0.3497.100 Safari/537.36'

const memoryCache = new Map<string, string>()
const pendingTasks = new Map<string, Promise<string | null>>()

const isRemoteUrl = (url: string) => /^https?:\/\//i.test(url)

const getFileExt = (url: string) => {
  const match = /\.(png|webp|jpe?g|gif)(?:$|[?#])/i.exec(url)
  if (!match) return 'jpg'
  return match[1].toLowerCase().replace('jpeg', 'jpg')
}

const getCoverFilePath = (url: string) => `${COVER_CACHE_DIR}/${stringMd5(url)}.${getFileExt(url)}`

export const getMemoryCoverFile = (url?: string | null) => {
  if (!url) return ''
  return memoryCache.get(url) ?? ''
}

export const getPersistedCoverFile = async(url: string): Promise<string | null> => {
  if (!isRemoteUrl(url)) return url
  const cached = memoryCache.get(url)
  if (cached) return cached
  const filePath = getCoverFilePath(url)
  const existing = await stat(filePath).catch(() => null)
  if (!existing || (existing.size ?? 0) <= 0) return null
  memoryCache.set(url, filePath)
  return filePath
}

export const cacheCoverFile = async(url: string): Promise<string | null> => {
  if (!isRemoteUrl(url)) return url
  const pending = pendingTasks.get(url)
  if (pending) return pending

  const task = (async() => {
    const cached = await getPersistedCoverFile(url)
    if (cached) return cached
    const filePath = getCoverFilePath(url)

    try {
      await mkdir(COVER_CACHE_DIR).catch(() => {})
      const result = await RNFS.downloadFile({
        fromUrl: url,
        toFile: filePath,
        headers: { 'User-Agent': COVER_USER_AGENT },
        connectionTimeout: 10000,
        readTimeout: 10000,
      }).promise
      if (result.statusCode >= 200 && result.statusCode < 300) {
        const info = await stat(filePath).catch(() => null)
        if (info && (info.size ?? 0) > 0) {
          memoryCache.set(url, filePath)
          return filePath
        }
      }
      await unlink(filePath).catch(() => {})
      return null
    } catch {
      await unlink(filePath).catch(() => {})
      return null
    }
  })().finally(() => {
    pendingTasks.delete(url)
  })

  pendingTasks.set(url, task)
  return task
}
