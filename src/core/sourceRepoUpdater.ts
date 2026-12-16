import BackgroundTimer from 'react-native-background-timer'
import { getData, saveData } from '@/plugins/storage'
import {
  downloadFile,
  existsFile,
  mkdir,
  readDir,
  readFile,
  temporaryDirectoryPath,
  unlink,
} from '@/utils/fs'
import { unzipFile } from '@/utils/nativeModules/utils'
import { httpFetch } from '@/utils/request'
import { importUserApi, removeUserApi } from '@/core/userApi'
import { setApiSource } from '@/core/apiSource'
import { runMergeSources, MERGED_API_NAME } from '@/core/mergeSource/mergeSources'
import { state as userApiState } from '@/store/userApi'
import settingState from '@/store/setting/state'
import { toast } from '@/utils/tools'

export const SOURCE_REPO_OWNER = 'guoyue2010'
export const SOURCE_REPO_NAME = 'lxmusic-'
export const SOURCE_REPO_URL = `https://github.com/${SOURCE_REPO_OWNER}/${SOURCE_REPO_NAME}`

const RELEASE_API_URL = `https://api.github.com/repos/${SOURCE_REPO_OWNER}/${SOURCE_REPO_NAME}/releases/latest`
const PROXY_PREFIX = 'https://gh-proxy.com/'
const STATE_KEY = '@source_repo_state_v1'
const AUTO_CHECK_INTERVAL = 24 * 60 * 60 * 1000
const AUTO_CHECK_TIMER_INTERVAL = 6 * 60 * 60 * 1000
const AUTO_CHECK_START_DELAY = 10 * 1000

interface GitHubAsset {
  name?: string
  browser_download_url?: string
}

interface GitHubRelease {
  tag_name?: string
  name?: string
  published_at?: string
  zipball_url?: string
  assets?: GitHubAsset[]
}

interface SourceRepoState {
  tag: string
  checkedAt: number
  updatedAt: number
  sourceIds: string[]
}

interface RepoScript {
  family: string
  name: string
  version: string
  script: string
  path: string
}

export interface SourceRepoUpdateResult {
  updated: boolean
  tag: string
  imported: number
  removed: number
  merged: boolean
  message: string
}

export interface SourceRepoLastState {
  tag: string
  checkedAt: number
  updatedAt: number
}

interface UpdateOptions {
  onProgress?: (text: string) => void
  autoMerge?: boolean
}

const defaultState = (): SourceRepoState => ({
  tag: '',
  checkedAt: 0,
  updatedAt: 0,
  sourceIds: [],
})

const loadState = async(): Promise<SourceRepoState> => {
  try {
    const saved = await getData<Partial<SourceRepoState>>(STATE_KEY)
    if (!saved) return defaultState()
    return {
      tag: typeof saved.tag === 'string' ? saved.tag : '',
      checkedAt: Number(saved.checkedAt) || 0,
      updatedAt: Number(saved.updatedAt) || 0,
      sourceIds: Array.isArray(saved.sourceIds) ? saved.sourceIds.filter(id => typeof id === 'string') : [],
    }
  } catch (err) {
    console.warn('[source-repo] load state failed:', err)
    return defaultState()
  }
}

const saveState = async(state: SourceRepoState) => {
  try {
    await saveData(STATE_KEY, state)
  } catch (err) {
    console.warn('[source-repo] save state failed:', err)
  }
}

const getHeaderInfo = (script: string) => {
  const header = /^\/\*[\s\S]*?\*\//.exec(script)?.[0] ?? ''
  const pick = (key: string) => {
    const match = new RegExp(`^\\s*\\*\\s*@${key}\\s+(.+)$`, 'm').exec(header)
    return match?.[1]?.trim() ?? ''
  }
  return { name: pick('name'), version: pick('version') }
}

const FAMILY_RULES: Array<[string, RegExp]> = [
  ['anni', /安妮/],
  ['helloworld', /helloworld|𝖧౿ᥣᥣ𝗈|Ԝ𝗈𝗋ᥣᑯ/i],
  ['huibi', /回避聚合|huibi/i],
  ['molan', /墨澜/],
  ['xinghai', /星海/],
  ['qixian', /栖弦/],
  ['dujia', /独家音源/],
  ['kulao', /裤佬/i],
  ['hywmusic', /hywmusic/i],
  ['xingchen', /星尘/],
  ['sanyinyuan', /三音源/],
  ['jiexiang', /杰翔/],
  ['yezi', /椰子/],
]
const FAMILY_ORDER = [
  'anni', 'helloworld', 'huibi', 'molan', 'xinghai', 'qixian', 'dujia', 'kulao',
  'hywmusic', 'xingchen', 'sanyinyuan', 'jiexiang', 'yezi',
]

const getSourceFamily = (name: string) => {
  const normalized = String(name ?? '').trim()
  for (const [family, rxp] of FAMILY_RULES) {
    if (rxp.test(normalized)) return family
  }
  return `name:${normalized.toLowerCase()}`
}

const parseJsonBody = (body: unknown): unknown => {
  if (typeof body !== 'string') return body
  try {
    return JSON.parse(body)
  } catch {
    return null
  }
}

const fetchLatestRelease = async(): Promise<GitHubRelease> => {
  const urls = [RELEASE_API_URL, PROXY_PREFIX + RELEASE_API_URL]
  for (const url of urls) {
    try {
      const { body, statusCode } = await httpFetch(url, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'LX-N-Music',
        },
        timeout: 15000,
      }).promise
      if (statusCode !== 200) continue
      const data = parseJsonBody(body) as GitHubRelease | null
      if (data && typeof data === 'object' && data.tag_name) return data
    } catch (err) {
      console.log('[source-repo] fetch release failed:', url, err instanceof Error ? err.message : String(err))
    }
  }
  throw new Error('检查 GitHub 音源仓库失败，请检查网络后重试')
}

const pickZipAssetUrl = (release: GitHubRelease) => {
  const assets = Array.isArray(release.assets) ? release.assets : []
  const zipAssets = assets.filter(item =>
    typeof item.browser_download_url === 'string' &&
    /\.zip$/i.test(item.name ?? item.browser_download_url),
  )
  const asset = zipAssets.find(item => !/(源码|source|src)/i.test(item.name ?? '')) ?? zipAssets[0]
  if (asset?.browser_download_url) return asset.browser_download_url
  if (typeof release.zipball_url === 'string' && release.zipball_url) return release.zipball_url
  throw new Error('最新 release 未找到 zip 资源')
}

const downloadZip = async(url: string, zipPath: string, report: (text: string) => void) => {
  const urls = [url, PROXY_PREFIX + url]
  let lastError: unknown = null
  for (const candidate of urls) {
    try {
      if (await existsFile(zipPath)) await unlink(zipPath).catch(() => {})
      const { promise } = downloadFile(candidate, zipPath, {
        headers: {
          'User-Agent': 'LX-N-Music',
          Accept: 'application/octet-stream',
        },
        connectionTimeout: 15000,
        readTimeout: 60000,
        progressInterval: 300,
        progress: (res) => {
          if (res.contentLength > 0) {
            const percent = Math.min(100, Math.round(res.bytesWritten / res.contentLength * 100))
            report(`正在下载音源压缩包… ${percent}%`)
          }
        },
      })
      const res = await promise
      if (res.statusCode >= 200 && res.statusCode < 300) return
      lastError = new Error(`HTTP ${res.statusCode}`)
    } catch (err) {
      lastError = err
    }
    console.log('[source-repo] download failed:', candidate, lastError instanceof Error ? lastError.message : String(lastError))
  }
  throw new Error(`下载音源压缩包失败：${lastError instanceof Error ? lastError.message : String(lastError)}`)
}

const collectJsFiles = async(root: string): Promise<Array<{ path: string, script: string }>> => {
  const files: Array<{ path: string, script: string }> = []
  const walk = async(dir: string) => {
    let list
    try {
      list = await readDir(dir)
    } catch {
      return
    }
    for (const item of list) {
      if (item.isDirectory) {
        await walk(item.path)
        continue
      }
      if (!item.name.toLowerCase().endsWith('.js')) continue
      try {
        const content = await readFile(item.path, 'utf8')
        if (typeof content === 'string' && content.trim()) files.push({ path: item.path, script: content })
      } catch (err) {
        console.warn('[source-repo] read script failed:', item.path, err)
      }
    }
  }
  await walk(root)
  return files
}

const parseRepoTargets = (files: Array<{ path: string, script: string }>): RepoScript[] => {
  const toScript = (file: { path: string, script: string }): RepoScript | null => {
    if (!/^\/\*[\s\S]*?\*\//.test(file.script)) return null
    const info = getHeaderInfo(file.script)
    if (!info.name) return null
    return {
      family: getSourceFamily(info.name),
      name: info.name,
      version: info.version,
      script: file.script,
      path: file.path,
    }
  }

  const qualityFiles = files.filter(file => /(^|[\\/])优质([\\/]|$)/.test(file.path))
  const sourceFiles = qualityFiles.length ? qualityFiles : files
  const byName = new Map<string, RepoScript>()
  for (const file of sourceFiles) {
    const target = toScript(file)
    if (!target) continue
    const key = target.name.toLowerCase()
    if (!byName.has(key)) byName.set(key, target)
  }
  const order = (family: string) => {
    const index = FAMILY_ORDER.indexOf(family)
    return index < 0 ? FAMILY_ORDER.length : index
  }
  return Array.from(byName.values()).sort((a, b) => {
    return order(a.family) - order(b.family) || a.path.localeCompare(b.path)
  })
}

let running = false
let autoStartTimer: ReturnType<typeof BackgroundTimer.setTimeout> | null = null
let autoTimer: ReturnType<typeof BackgroundTimer.setInterval> | null = null

export const isSourceRepoUpdating = () => running

export const getSourceRepoLastState = async(): Promise<SourceRepoLastState> => {
  const state = await loadState()
  return { tag: state.tag, checkedAt: state.checkedAt, updatedAt: state.updatedAt }
}

export const checkAndUpdateSourceRepo = async(options: UpdateOptions = {}): Promise<SourceRepoUpdateResult> => {
  if (running) throw new Error('正在检查音源更新，请稍候')
  running = true
  const report = (text: string) => {
    options.onProgress?.(text)
    console.log('[source-repo]', text)
  }
  let workDir = ''
  let zipPath = ''
  try {
    report('正在检查 GitHub 最新版本…')
    const release = await fetchLatestRelease()
    const tag = String(release.tag_name ?? release.name ?? '').trim()
    if (!tag) throw new Error('GitHub release 缺少版本号')

    const prevState = await loadState()
    const existingIds = new Set(userApiState.list.map(api => api.id))
    const managedExists = prevState.sourceIds.length > 0 && prevState.sourceIds.every(id => existingIds.has(id))
    if (prevState.tag === tag && managedExists) {
      await saveState({ ...prevState, checkedAt: Date.now() })
      report(`已是最新版本 ${tag}`)
      return {
        updated: false,
        tag,
        imported: 0,
        removed: 0,
        merged: false,
        message: `音源已是最新版本 ${tag}`,
      }
    }

    const assetUrl = pickZipAssetUrl(release)
    const safeTag = tag.replace(/[^A-Za-z0-9._-]/g, '_')
    workDir = `${temporaryDirectoryPath}/source_repo_${safeTag}_${Date.now()}`
    zipPath = `${workDir}.zip`
    if (!(await existsFile(temporaryDirectoryPath))) await mkdir(temporaryDirectoryPath)
    await downloadZip(assetUrl, zipPath, report)
    report('下载完成，正在解压…')
    if (!(await existsFile(workDir))) await mkdir(workDir)
    const extracted = await unzipFile(zipPath, workDir)
    if (!extracted) throw new Error('压缩包为空或解压失败')
    report(`已解压 ${extracted} 个文件，正在读取「优质」目录…`)
    const targets = parseRepoTargets(await collectJsFiles(workDir))
    if (!targets.length) throw new Error('最新压缩包内未找到「优质」音源脚本')

    const oldActiveId = settingState.setting['common.apiSource'] ?? ''
    const oldActive = userApiState.list.find(api => api.id === oldActiveId)
    const wasMerged = oldActive?.name === MERGED_API_NAME
    const oldFamily = oldActive && !wasMerged ? getSourceFamily(oldActive.name) : ''
    const oldIds = userApiState.list.map(api => api.id)
    const removedCount = oldIds.length
    const nextIds: string[] = []

    report(`发现 ${targets.length} 个音源，先导入新音源…`)
    try {
      for (const target of targets) {
        report(`正在导入：${target.name}`)
        const info = await importUserApi(target.script)
        nextIds.push(info.id)
      }
      if (oldIds.length) {
        report(`正在清空 ${oldIds.length} 个旧音源…`)
        await removeUserApi(oldIds)
      }
    } catch (err) {
      if (nextIds.length) await removeUserApi(nextIds).catch(() => {})
      throw err
    }

    let selectedIndex = targets.findIndex(target => target.family === 'anni')
    if (selectedIndex < 0) selectedIndex = 0
    if (oldFamily) {
      const matchedIndex = targets.findIndex(target => target.family === oldFamily)
      if (matchedIndex >= 0) selectedIndex = matchedIndex
    }
    const selectedId = nextIds[selectedIndex]
    if (selectedId) setApiSource(selectedId)

    let merged = false
    const shouldAutoMerge = wasMerged &&
      settingState.setting['common.sourceRepoAutoMerge'] &&
      options.autoMerge !== false
    if (shouldAutoMerge) {
      report('音源已更新，正在重新生成合并优质源…')
      try {
        await runMergeSources({ onProgress: (progress) => { report(progress.text) } })
        merged = true
      } catch (err) {
        console.warn('[source-repo] auto merge failed:', err)
      }
    }

    const now = Date.now()
    await saveState({
      tag,
      checkedAt: now,
      updatedAt: now,
      sourceIds: nextIds,
    })

    let mergeText = ''
    if (wasMerged) {
      if (merged) mergeText = '，已重新生成合并优质源'
      else if (settingState.setting['common.sourceRepoAutoMerge']) mergeText = '，自动重新合并失败，请手动合并'
      else mergeText = '，请手动重新合并优质源'
    }
    const message = `音源已更新到 ${tag}：已清空旧音源并导入 ${targets.length} 个音源${mergeText}`
    report(message)
    return {
      updated: true,
      tag,
      imported: targets.length,
      removed: removedCount,
      merged,
      message,
    }
  } catch (err) {
    console.warn('[source-repo] update failed:', err)
    throw err
  } finally {
    // eslint-disable-next-line require-atomic-updates
    running = false
    if (zipPath) await unlink(zipPath).catch(() => {})
    if (workDir) await unlink(workDir).catch(() => {})
  }
}

const runAutoCheck = async(force = false) => {
  if (!settingState.setting['common.sourceRepoAutoUpdate']) return
  if (running) return
  const state = await loadState()
  if (!force && state.checkedAt > 0 && Date.now() - state.checkedAt < AUTO_CHECK_INTERVAL) return
  try {
    const result = await checkAndUpdateSourceRepo()
    if (result.updated) toast(result.message, 'long')
  } catch (err) {
    console.warn('[source-repo] auto check failed:', err instanceof Error ? err.message : String(err))
  }
}

export const initSourceRepoAutoUpdate = () => {
  if (autoStartTimer != null || autoTimer != null) return
  autoStartTimer = BackgroundTimer.setTimeout(() => {
    autoStartTimer = null
    void runAutoCheck()
    autoTimer = BackgroundTimer.setInterval(() => {
      void runAutoCheck()
    }, AUTO_CHECK_TIMER_INTERVAL)
  }, AUTO_CHECK_START_DELAY)
}
