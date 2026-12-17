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
import { isMergingSources, loadMergeResult, runMergeSources, MERGED_API_NAME } from '@/core/mergeSource/mergeSources'
import { state as userApiState } from '@/store/userApi'
import settingState from '@/store/setting/state'
import { toast } from '@/utils/tools'

export const SOURCE_REPO_OWNER = 'guoyue2010'
export const SOURCE_REPO_NAME = 'lxmusic-'
export const SOURCE_REPO_URL = `https://github.com/${SOURCE_REPO_OWNER}/${SOURCE_REPO_NAME}`

const RELEASE_API_URL = `https://api.github.com/repos/${SOURCE_REPO_OWNER}/${SOURCE_REPO_NAME}/releases/latest`
const STATE_KEY = '@source_repo_state_v1'
const AUTO_CHECK_INTERVAL = 24 * 60 * 60 * 1000
const AUTO_CHECK_TIMER_INTERVAL = 6 * 60 * 60 * 1000
const AUTO_CHECK_START_DELAY = 10 * 1000
const MIRROR_CACHE_TTL = 60 * 60 * 1000
const MIRROR_PROBE_TIMEOUT = 4000
const MIRROR_PROBE_CONCURRENCY = 8
const MIRROR_PROBE_LIMIT = 40
const MIRROR_RETRY_LIMIT = 12
const UNKNOWN_LATENCY = 99999

const BUILTIN_MIRRORS: Array<{ url: string, region: string }> = [
  { url: 'https://gh-proxy.com', region: '多国' },
  { url: 'https://ghproxy.net', region: '英国' },
  { url: 'https://gh.llkk.cc', region: '多国' },
  { url: 'https://hub.ddayh.com', region: '多国' },
  { url: 'https://gh.con.sh', region: '多国' },
  { url: 'https://ghproxy.053000.xyz', region: '多国' },
  { url: 'https://gh.h233.eu.org', region: '美国' },
  { url: 'https://gh.ddlc.top', region: '美国' },
  { url: 'https://ghproxy.it', region: '美国' },
  { url: 'https://github.boki.moe', region: '美国' },
  { url: 'https://gh.jasonzeng.dev', region: '美国' },
  { url: 'https://gh.monlor.com', region: '美国' },
  { url: 'https://github.geekery.cn', region: '美国' },
  { url: 'https://github.ednovas.xyz', region: '美国' },
  { url: 'https://ghfile.geekertao.top', region: '美国' },
  { url: 'https://ghp.keleyaa.com', region: '美国' },
  { url: 'https://gh.chjina.com', region: '美国' },
  { url: 'https://ghpxy.hwinzniej.top', region: '美国' },
  { url: 'https://cdn.crashmc.com', region: '美国' },
  { url: 'https://git.yylx.win', region: '美国' },
  { url: 'https://gitproxy.mrhjx.cn', region: '美国' },
  { url: 'https://ghproxy.cxkpro.top', region: '美国' },
  { url: 'https://gh.xxooo.cf', region: '美国' },
  { url: 'https://gh.idayer.com', region: '美国' },
  { url: 'https://gh.zwy.one', region: '美国' },
  { url: 'https://ghproxy.monkeyray.net', region: '美国' },
  { url: 'https://hk.gh-proxy.org', region: '香港' },
  { url: 'https://cdn.gh-proxy.org', region: '日本' },
  { url: 'https://edgeone.gh-proxy.org', region: '多国' },
  { url: 'https://ghfast.top', region: '多国' },
  { url: 'https://wget.la', region: '多国' },
  { url: 'https://down.npee.cn/?', region: '美国' },
]
const API_MIRROR_PRIORITY = [
  'ghproxy.monkeyray.net',
  'cdn.crashmc.com',
  'wget.la',
  'edgeone.gh-proxy.org',
  'gh-proxy.com',
  'cdn.gh-proxy.org',
]
const RELEASE_PAGE_MIRROR_PRIORITY = [
  'hub.ddayh.com',
  'gh.chjina.com',
  'gh.monlor.com',
  'gh.h233.eu.org',
  'ghproxy.monkeyray.net',
  'gh-proxy.com',
]
export const SOURCE_MIRROR_COUNT = BUILTIN_MIRRORS.length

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
  mirror: string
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
  mirror: string
}

export interface SourceRepoMirrorTestResult {
  tested: number
  available: number
  fastest: string
  fastestLatency: number
  source: string
}

interface MirrorNode {
  url: string
  latency: number
  region?: string
}

interface MirrorContext {
  nodes: MirrorNode[]
  source: string
  tested: number
  available: number
  updatedAt: number
}

interface MirrorProbeResult {
  node: MirrorNode
  ok: boolean
  latency: number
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
  mirror: '',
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
      mirror: typeof saved.mirror === 'string' ? saved.mirror : '',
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

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null
}

const parseLatency = (value: unknown) => {
  const latency = Number.parseFloat(String(value ?? ''))
  return Number.isFinite(latency) && latency >= 0 ? latency : UNKNOWN_LATENCY
}

const normalizeMirrorUrl = (value: unknown) => {
  if (typeof value !== 'string') return ''
  const url = value.trim()
  if (!/^https?:\/\//i.test(url)) return ''
  return url.replace(/\/+$/, '')
}

const buildMirrorUrl = (githubUrl: string, mirrorUrl: string) => {
  const node = normalizeMirrorUrl(mirrorUrl)
  if (!node) return ''
  const separator = /[?=&]$/.test(node) ? '' : '/'
  return `${node}${separator}${githubUrl.replace(/^\/+/, '')}`
}

const getMirrorHost = (url: string) => {
  return normalizeMirrorUrl(url).replace(/^https?:\/\//i, '').split(/[/?#]/)[0] ?? url
}

const toMirrorNode = (url: unknown, latency = UNKNOWN_LATENCY, region?: string): MirrorNode | null => {
  const normalized = normalizeMirrorUrl(url)
  if (!normalized) return null
  const node: MirrorNode = {
    url: normalized,
    latency: Number.isFinite(latency) ? Math.max(0, latency) : UNKNOWN_LATENCY,
  }
  if (region) node.region = region
  return node
}

const parseAkamsNodes = (data: unknown): MirrorNode[] => {
  if (!isRecord(data) || Number(data.code) !== 200 || !Array.isArray(data.data)) return []
  const nodes: MirrorNode[] = []
  for (const item of data.data) {
    if (!isRecord(item)) continue
    const node = toMirrorNode(item.url, parseLatency(item.speed))
    if (node) nodes.push(node)
  }
  return nodes
}

const parseMxgNodes = (data: unknown): MirrorNode[] => {
  if (!isRecord(data) || !Array.isArray(data.data)) return []
  const nodes: MirrorNode[] = []
  for (const item of data.data) {
    if (!isRecord(item)) continue
    if (item.status && item.status !== 'success') continue
    const node = toMirrorNode(item.url, parseLatency(item.latency), typeof item.name === 'string' ? item.name : undefined)
    if (node) nodes.push(node)
  }
  return nodes
}

const MIRROR_NODE_APIS: Array<{
  label: string
  url: string
  parse: (data: unknown) => MirrorNode[]
}> = [
  { label: 'akams.cn', url: 'https://api.akams.cn/github', parse: parseAkamsNodes },
  { label: 'mxg.pub', url: 'https://git.mxg.pub/api/github/list', parse: parseMxgNodes },
]

export const SOURCE_MIRROR_NODE_SOURCE_COUNT = MIRROR_NODE_APIS.length

const fetchDynamicMirrorNodes = async(): Promise<MirrorNode[]> => {
  const groups = await Promise.all(MIRROR_NODE_APIS.map(async(source) => {
    try {
      const { body, statusCode } = await httpFetch(source.url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'LX-N-Music',
        },
        timeout: 6000,
      }).promise
      if (statusCode < 200 || statusCode >= 300) return []
      return source.parse(parseJsonBody(body))
    } catch (err) {
      console.log('[source-repo] fetch mirror nodes failed:', source.label, err instanceof Error ? err.message : String(err))
      return []
    }
  }))
  const nodes: MirrorNode[] = []
  for (const group of groups) {
    for (const node of group) nodes.push(node)
  }
  return nodes
}

const mergeMirrorNodes = (dynamicNodes: MirrorNode[]) => {
  const result: MirrorNode[] = []
  const seen = new Set<string>()
  const add = (node: MirrorNode | null) => {
    if (!node) return
    const key = node.url.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    result.push(node)
  }
  const priorityHosts = new Set(API_MIRROR_PRIORITY)
  const prioritized = BUILTIN_MIRRORS.filter(item => priorityHosts.has(getMirrorHost(item.url)))
  const remaining = BUILTIN_MIRRORS.filter(item => !priorityHosts.has(getMirrorHost(item.url)))
  for (const item of prioritized) add(toMirrorNode(item.url, UNKNOWN_LATENCY, item.region))
  for (const item of remaining) add(toMirrorNode(item.url, UNKNOWN_LATENCY, item.region))
  for (const node of dynamicNodes) add(toMirrorNode(node.url, node.latency, node.region))
  return result
}

const getOrderedBuiltinMirrors = (priorityHosts: string[]) => {
  const byHost = new Map<string, { url: string, region: string }>()
  for (const mirror of BUILTIN_MIRRORS) byHost.set(getMirrorHost(mirror.url), mirror)
  const result: MirrorNode[] = []
  const used = new Set<string>()
  const add = (mirror?: { url: string, region: string }) => {
    if (!mirror) return
    const host = getMirrorHost(mirror.url)
    if (used.has(host)) return
    used.add(host)
    const node = toMirrorNode(mirror.url, UNKNOWN_LATENCY, mirror.region)
    if (node) result.push(node)
  }
  for (const host of priorityHosts) add(byHost.get(host))
  for (const mirror of BUILTIN_MIRRORS) add(mirror)
  return result
}

const mapWithConcurrency = async<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> => {
  const results: R[] = new Array<R>(items.length)
  let nextIndex = 0
  const run = async() => {
    while (true) {
      const index = nextIndex++
      if (index >= items.length) return
      results[index] = await worker(items[index])
    }
  }
  const runners: Array<Promise<void>> = []
  const count = Math.min(Math.max(1, concurrency), items.length)
  for (let index = 0; index < count; index++) runners.push(run())
  await Promise.all(runners)
  return results
}

const probeMirrorRoot = async(node: MirrorNode): Promise<MirrorProbeResult> => {
  const separator = /[?&]$/.test(node.url) ? '' : node.url.includes('?') ? '&' : '?'
  const url = `${node.url}${separator}_=${Date.now()}_${Math.random().toString(36).slice(2)}`
  const startedAt = Date.now()
  try {
    const { statusCode } = await httpFetch(url, {
      headers: {
        Accept: '*/*',
        'User-Agent': 'LX-N-Music',
      },
      timeout: MIRROR_PROBE_TIMEOUT,
    }).promise
    const ok = statusCode > 0 && statusCode < 500 && statusCode !== 429
    return {
      node,
      ok,
      latency: ok ? Math.max(1, Date.now() - startedAt) : UNKNOWN_LATENCY,
    }
  } catch {
    return { node, ok: false, latency: UNKNOWN_LATENCY }
  }
}

const probeMirrorNodes = async(nodes: MirrorNode[]) => {
  const probes = await mapWithConcurrency(nodes, MIRROR_PROBE_CONCURRENCY, probeMirrorRoot)
  return probes
    .sort((a, b) => {
      if (a.ok !== b.ok) return a.ok ? -1 : 1
      return a.ok ? a.latency - b.latency : 0
    })
    .map(item => ({
      ...item.node,
      latency: item.ok ? item.latency : UNKNOWN_LATENCY,
    }))
}

let mirrorContextCache: MirrorContext | null = null
let mirrorContextPromise: Promise<MirrorContext> | null = null

const loadMirrorContext = async(): Promise<MirrorContext> => {
  const dynamicNodes = await fetchDynamicMirrorNodes()
  const nodes = mergeMirrorNodes(dynamicNodes).slice(0, MIRROR_PROBE_LIMIT)
  const probed = await probeMirrorNodes(nodes)
  const available = probed.filter(node => node.latency < UNKNOWN_LATENCY).length
  return {
    nodes: probed,
    source: dynamicNodes.length ? `内置镜像 + 在线节点（${dynamicNodes.length} 个）` : '内置镜像',
    tested: probed.length,
    available,
    updatedAt: Date.now(),
  }
}

const getMirrorContext = async(forceProbe = false): Promise<MirrorContext> => {
  if (!forceProbe && mirrorContextCache &&
    Date.now() - mirrorContextCache.updatedAt < MIRROR_CACHE_TTL) {
    return mirrorContextCache
  }
  if (mirrorContextPromise) return mirrorContextPromise
  mirrorContextPromise = loadMirrorContext()
    .then((context) => {
      mirrorContextCache = context
      return context
    })
    .finally(() => {
      mirrorContextPromise = null
    })
  return mirrorContextPromise
}

export const testSourceRepoMirrors = async(): Promise<SourceRepoMirrorTestResult> => {
  const context = await getMirrorContext(true)
  const fastest = context.nodes.find(node => node.latency < UNKNOWN_LATENCY)
  return {
    tested: context.tested,
    available: context.available,
    fastest: fastest ? getMirrorHost(fastest.url) : '',
    fastestLatency: fastest ? fastest.latency : 0,
    source: context.source,
  }
}

interface HttpResponseData {
  body: unknown
  statusCode: number
  url?: string
}

const firstValidHttp = async<T>(
  urls: string[],
  parser: (response: HttpResponseData) => T | null,
  options: { headers?: Record<string, string>, timeout?: number },
  concurrency = 6,
): Promise<T | null> => {
  if (!urls.length) return null
  let nextIndex = 0
  let found: T | null = null
  const run = async() => {
    while (found == null) {
      const index = nextIndex++
      if (index >= urls.length) return
      try {
        const response = await httpFetch(urls[index], options).promise as HttpResponseData
        if (found != null || response.statusCode < 200 || response.statusCode >= 300) continue
        const parsed = parser(response)
        if (parsed != null) found = parsed
      } catch (err) {
        console.log('[source-repo] request failed:', urls[index], err instanceof Error ? err.message : String(err))
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, run))
  return found
}

const parseReleaseData = (response: HttpResponseData): GitHubRelease | null => {
  const data = parseJsonBody(response.body)
  if (!isRecord(data) || typeof data.tag_name !== 'string' || !data.tag_name.trim()) return null
  return data as GitHubRelease
}

const decodeUrlPart = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

const extractReleaseTag = (url: string, html: string) => {
  const match = /\/releases\/tag\/([^"'<>?#\s]+)/i.exec(url) ??
    /\/releases\/tag\/([^"'<>?#\s]+)/i.exec(html)
  return match ? decodeUrlPart(match[1]) : ''
}

const toGitHubDownloadUrl = (href: string) => {
  let value = href.trim().replace(/&amp;/g, '&')
  if (value.startsWith('/')) value = `https://github.com${value}`
  return /^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\//i.test(value) ? value : ''
}

const extractReleaseZipUrl = (html: string) => {
  const urls: string[] = []
  const pattern = /href=["']([^"']*\/releases\/download\/[^"']+\.zip(?:\?[^"']*)?)["']/gi
  let match: RegExpExecArray | null
  while ((match = pattern.exec(html)) != null) {
    const url = toGitHubDownloadUrl(match[1])
    if (url) urls.push(url)
  }
  const selected = urls.find(url => !/(source|src|源码)/i.test(url)) ?? urls[0]
  return selected ?? ''
}

const fetchReleaseFromMirrorPage = async(node: MirrorNode): Promise<GitHubRelease | null> => {
  const latestUrl = buildMirrorUrl(
    `https://github.com/${SOURCE_REPO_OWNER}/${SOURCE_REPO_NAME}/releases/latest`,
    node.url,
  )
  try {
    const latest = await httpFetch(latestUrl, {
      headers: {
        Accept: 'text/html',
        'User-Agent': 'LX-N-Music',
      },
      timeout: 10000,
    }).promise as HttpResponseData
    if (latest.statusCode < 200 || latest.statusCode >= 300) return null
    const html = typeof latest.body === 'string' ? latest.body : ''
    const tag = extractReleaseTag(latest.url ?? '', html)
    if (!tag) return null

    let assetUrl = ''
    const assetsUrl = buildMirrorUrl(
      `https://github.com/${SOURCE_REPO_OWNER}/${SOURCE_REPO_NAME}/releases/expanded_assets/${encodeURIComponent(tag)}`,
      node.url,
    )
    try {
      const assets = await httpFetch(assetsUrl, {
        headers: {
          Accept: 'text/html',
          'User-Agent': 'LX-N-Music',
        },
        timeout: 10000,
      }).promise as HttpResponseData
      if (assets.statusCode >= 200 && assets.statusCode < 300 && typeof assets.body === 'string') {
        assetUrl = extractReleaseZipUrl(assets.body)
      }
    } catch (err) {
      console.log('[source-repo] fetch expanded assets failed:', getMirrorHost(node.url), err instanceof Error ? err.message : String(err))
    }
    if (!assetUrl) {
      assetUrl = `https://github.com/${SOURCE_REPO_OWNER}/${SOURCE_REPO_NAME}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(tag)}.zip`
    }
    return {
      tag_name: tag,
      assets: [{ name: `${tag}.zip`, browser_download_url: assetUrl }],
    }
  } catch (err) {
    console.log('[source-repo] mirror page failed:', getMirrorHost(node.url), err instanceof Error ? err.message : String(err))
    return null
  }
}

const fetchReleaseFromMirrorPages = async(report?: (text: string) => void): Promise<GitHubRelease | null> => {
  const nodes = getOrderedBuiltinMirrors(RELEASE_PAGE_MIRROR_PRIORITY).slice(0, MIRROR_RETRY_LIMIT)
  let nextIndex = 0
  let found: GitHubRelease | null = null
  const run = async() => {
    while (found == null) {
      const index = nextIndex++
      if (index >= nodes.length) return
      const node = nodes[index]
      report?.(`正在通过镜像读取版本页面：${getMirrorHost(node.url)}`)
      const release = await fetchReleaseFromMirrorPage(node)
      if (release && found == null) found = release
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, nodes.length) }, run))
  return found
}

const fetchLatestRelease = async(report?: (text: string) => void): Promise<GitHubRelease> => {
  report?.('正在直连 GitHub 检查最新版本…')
  const direct = await firstValidHttp(
    [RELEASE_API_URL],
    parseReleaseData,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'LX-N-Music',
      },
      timeout: 8000,
    },
    1,
  )
  if (direct) return direct

  const byHost = new Map(BUILTIN_MIRRORS.map(item => [getMirrorHost(item.url), item]))
  const apiMirrorUrls = API_MIRROR_PRIORITY
    .map(host => byHost.get(host))
    .filter((item): item is { url: string, region: string } => item != null)
    .map(item => buildMirrorUrl(RELEASE_API_URL, item.url))
    .filter(Boolean)
  report?.(`直连失败，正在通过 ${apiMirrorUrls.length} 个镜像检查版本…`)
  const mirrored = await firstValidHttp(
    apiMirrorUrls,
    parseReleaseData,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'LX-N-Music',
      },
      timeout: 10000,
    },
  )
  if (mirrored) return mirrored

  report?.('镜像 API 不可用，正在读取镜像版本页面…')
  const pageRelease = await fetchReleaseFromMirrorPages(report)
  if (pageRelease) return pageRelease
  throw new Error('检查 GitHub 音源仓库失败，所有直连与镜像线路均不可用')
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

const downloadZip = async(url: string, zipPath: string, report: (text: string) => void): Promise<string> => {
  let lastError: unknown = null
  const download = async(candidate: string, label: string) => {
    if (await existsFile(zipPath)) await unlink(zipPath).catch(() => {})
    const prefix = `正在通过 ${label} 下载音源压缩包`
    report(`${prefix}…`)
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
          report(`${prefix}… ${percent}%`)
        }
      },
    })
    const res = await promise
    if (res.statusCode < 200 || res.statusCode >= 300) throw new Error(`HTTP ${res.statusCode}`)
    const head = await readFile(zipPath, 'base64')
    if (typeof head !== 'string' || !head.startsWith('UEsD')) throw new Error('返回内容不是有效 zip')
  }

  try {
    await download(url, 'GitHub 直连')
    return 'GitHub 直连'
  } catch (err) {
    lastError = err
    console.log('[source-repo] direct download failed:', lastError instanceof Error ? lastError.message : String(lastError))
  }

  report('直连下载失败，正在测速并切换镜像…')
  let nodes: MirrorNode[] = []
  try {
    const context = await getMirrorContext()
    nodes = context.nodes.slice(0, MIRROR_RETRY_LIMIT)
  } catch (err) {
    console.log('[source-repo] load mirror context failed:', err instanceof Error ? err.message : String(err))
  }
  for (const node of nodes) {
    const label = getMirrorHost(node.url)
    const candidate = buildMirrorUrl(url, node.url)
    if (!candidate) continue
    try {
      await download(candidate, label)
      return label
    } catch (err) {
      lastError = err
      console.log('[source-repo] download failed:', label, lastError instanceof Error ? lastError.message : String(lastError))
    }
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
  return { tag: state.tag, checkedAt: state.checkedAt, updatedAt: state.updatedAt, mirror: state.mirror }
}

export const checkAndUpdateSourceRepo = async(options: UpdateOptions = {}): Promise<SourceRepoUpdateResult> => {
  if (running) throw new Error('正在检查音源更新，请稍候')
  if (isMergingSources()) throw new Error('正在合并优质源，请稍候')
  running = true
  const report = (text: string) => {
    options.onProgress?.(text)
    console.log('[source-repo]', text)
  }
  let workDir = ''
  let zipPath = ''
  try {
    report('正在检查 GitHub 最新版本…')
    const release = await fetchLatestRelease(report)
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
    const mirror = await downloadZip(assetUrl, zipPath, report)
    report(`已通过 ${mirror} 下载完成，正在解压…`)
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
      mirror,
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
  if (running || isMergingSources()) return
  const state = await loadState()
  if (!force && state.checkedAt > 0 && Date.now() - state.checkedAt < AUTO_CHECK_INTERVAL) return
  try {
    const result = await checkAndUpdateSourceRepo()
    if (result.updated) toast(result.message, 'long')
  } catch (err) {
    console.warn('[source-repo] auto check failed:', err instanceof Error ? err.message : String(err))
  }
}

const AUTO_MERGE_INTERVAL = 24 * 60 * 60 * 1000
const runAutoMerge = async() => {
  if (!settingState.setting['common.sourceRepoAutoMergeSchedule']) return
  if (running || isMergingSources()) return
  const last = await loadMergeResult()
  if (last?.mergedAt && Date.now() - last.mergedAt < AUTO_MERGE_INTERVAL) return
  try {
    const result = await runMergeSources()
    toast(`自动合并优质源完成：${result.hitCount}/${result.outcomes.length} 个平台达标`, 'long')
  } catch (err) {
    console.warn('[source-repo] auto merge failed:', err instanceof Error ? err.message : String(err))
  }
}

const runAutoTasks = async() => {
  await runAutoCheck()
  await runAutoMerge()
}

export const initSourceRepoAutoUpdate = () => {
  if (autoStartTimer != null || autoTimer != null) return
  autoStartTimer = BackgroundTimer.setTimeout(() => {
    autoStartTimer = null
    void runAutoTasks()
    autoTimer = BackgroundTimer.setInterval(() => {
      void runAutoTasks()
    }, AUTO_CHECK_TIMER_INTERVAL)
  }, AUTO_CHECK_START_DELAY)
}
