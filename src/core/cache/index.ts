import { readDir, stat, unlink, privateStorageDirectoryPath } from '@/utils/fs'
import { log } from '@/utils/log'

export const CACHE_DIR_NAME = 'TrackPlayer'

interface DirItem { path: string, isDirectory: boolean, size: number }

// 原生 TrackPlayer 固定使用 context.getFilesDir()/TrackPlayer（JS 侧对应 privateStorageDirectoryPath），
// 不跟随「缓存位置」设置，统计和清空必须读这个真实目录
export const getPlayerCacheDir = async() => {
  return privateStorageDirectoryPath + '/' + CACHE_DIR_NAME
}

export const getDirSize = async(path: string): Promise<number> => {
  if (!path) return 0
  const info = await stat(path).catch(() => null)
  if (!info) return 0
  if (!info.isDirectory) return info.size || 0
  const list = await readDir(path).catch(() => [] as DirItem[])
  let total = 0
  for (const item of list) total += await getDirSize(item.path)
  return total
}

// 只清空 TrackPlayer 目录里面的内容, 目录本身保留.
// 路径必须落在 TrackPlayer 上, 防止误伤别的目录.
export const clearPlayerCache = async(path: string) => {
  if (!path || !path.endsWith('/' + CACHE_DIR_NAME)) throw new Error('refuse to clear: ' + path)
  const list = await readDir(path).catch(() => [] as DirItem[])
  let removed = 0
  for (const item of list) {
    try {
      await unlink(item.path)
      removed++
    } catch (err) {
      log.warn('[ALX] clear cache item failed', item.path, err)
    }
  }
  return removed
}
