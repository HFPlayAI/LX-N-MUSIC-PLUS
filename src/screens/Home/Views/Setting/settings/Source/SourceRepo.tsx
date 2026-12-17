import { memo, useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import Text from '@/components/common/Text'
import Button from '../../components/Button'
import CheckBoxItem from '../../components/CheckBoxItem'
import { createStyle, toast } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import {
  checkAndUpdateSourceRepo,
  getSourceRepoLastState,
  isSourceRepoUpdating,
  SOURCE_MIRROR_COUNT,
  SOURCE_MIRROR_NODE_SOURCE_COUNT,
  SOURCE_REPO_URL,
  testSourceRepoMirrors,
  type SourceRepoLastState,
  type SourceRepoMirrorTestResult,
} from '@/core/sourceRepoUpdater'

const formatTime = (time: number) => {
  if (!time) return '尚未检查'
  const date = new Date(time)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export default memo(() => {
  const theme = useTheme()
  const autoUpdate = useSettingValue('common.sourceRepoAutoUpdate')
  const autoMerge = useSettingValue('common.sourceRepoAutoMerge')
  const autoMergeSchedule = useSettingValue('common.sourceRepoAutoMergeSchedule')
  const [running, setRunning] = useState(false)
  const [testingMirrors, setTestingMirrors] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [mirrorResult, setMirrorResult] = useState<SourceRepoMirrorTestResult | null>(null)
  const [lastState, setLastState] = useState<SourceRepoLastState>({
    tag: '',
    checkedAt: 0,
    updatedAt: 0,
    mirror: '',
  })

  const refreshState = useCallback(async() => {
    const state = await getSourceRepoLastState()
    setLastState(state)
  }, [])

  useEffect(() => {
    void refreshState().catch(() => {})
  }, [refreshState])

  const handleUpdate = useCallback(async() => {
    if (isSourceRepoUpdating()) {
      setError('后台正在更新音源，请稍候')
      return
    }
    setRunning(true)
    setProgress('')
    setError('')
    try {
      const result = await checkAndUpdateSourceRepo({
        onProgress: setProgress,
      })
      toast(result.message, 'long')
      await refreshState()
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setError(message)
      toast(message, 'long')
    } finally {
      setRunning(false)
    }
  }, [refreshState])

  const handleMirrorTest = useCallback(async() => {
    if (isSourceRepoUpdating()) {
      setError('后台正在更新音源，请稍候')
      return
    }
    setTestingMirrors(true)
    setError('')
    try {
      const result = await testSourceRepoMirrors()
      setMirrorResult(result)
      if (result.fastest) {
        toast(`镜像可用 ${result.available}/${result.tested}，最快 ${result.fastest} ${result.fastestLatency}ms`, 'long')
      } else {
        toast(`已测 ${result.tested} 个镜像，当前均不可用`, 'long')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setError(message)
      toast(message, 'long')
    } finally {
      setTestingMirrors(false)
    }
  }, [])

  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <Text size={14}>GitHub 音源自动更新</Text>
        <Text size={11} color={theme['c-font-label']} numberOfLines={1}>{SOURCE_REPO_URL.replace('https://', '')}</Text>
      </View>

      <Text size={11} color={theme['c-font-label']} style={styles.line}>
        仓库版本：{lastState.tag || '尚未同步'} · 上次检查：{formatTime(lastState.checkedAt)}
      </Text>
      <Text size={11} color={theme['c-font-label']} style={styles.line}>
        内置 {SOURCE_MIRROR_COUNT} 个镜像节点 + {SOURCE_MIRROR_NODE_SOURCE_COUNT} 个在线节点源 · 上次线路：{lastState.mirror || (lastState.tag ? '旧版本未记录' : '尚未更新')}
      </Text>
      <Text size={11} color={theme['c-font-label']} style={styles.line}>
        每次更新会清空当前全部自定义音源，再导入仓库「优质」目录中的最新一批音源；更新或合并时可能打断正在播放的歌曲。
      </Text>
      <Text size={11} color={theme['c-font-label']} style={styles.line}>
        检查版本和下载均优先直连 GitHub；失败后自动切换镜像并轮换线路，测速结果缓存 1 小时。
      </Text>

      <View style={styles.btnRow}>
        <Button disabled={running || testingMirrors} onPress={() => { void handleUpdate() }}>
          <Text size={12} color={theme['c-button-font']}>{running ? '正在更新…' : '检查并更新音源'}</Text>
        </Button>
        <Button disabled={running || testingMirrors} onPress={() => { void handleMirrorTest() }}>
          <Text size={12} color={theme['c-button-font']}>{testingMirrors ? '正在测速…' : '测速镜像'}</Text>
        </Button>
      </View>

      <CheckBoxItem
        check={autoUpdate}
        label="启动后自动检查并更新（每 24 小时）"
        onChange={(enable) => { updateSetting({ 'common.sourceRepoAutoUpdate': enable }) }}
      />
      <CheckBoxItem
        check={autoMerge}
        label="当前使用「合并优质源」时，更新后自动重新合并"
        onChange={(enable) => { updateSetting({ 'common.sourceRepoAutoMerge': enable }) }}
      />
      <CheckBoxItem
        check={autoMergeSchedule}
        label="启动后自动合并优质源（每 24 小时）"
        onChange={(enable) => { updateSetting({ 'common.sourceRepoAutoMergeSchedule': enable }) }}
      />

      {progress ? <Text size={11} color={theme['c-font-label']} style={styles.line}>进度：{progress}</Text> : null}
      {mirrorResult ? (
        <Text size={11} color={theme['c-font-label']} style={styles.line}>
          镜像测速：已测 {mirrorResult.tested} 个，可用 {mirrorResult.available} 个
          {mirrorResult.fastest ? `，最快 ${mirrorResult.fastest}（${mirrorResult.fastestLatency}ms）` : '，暂无可用节点'}
          {` · ${mirrorResult.source}`}
        </Text>
      ) : null}
      {error ? <Text size={11} color={theme['c-font-label']} style={styles.line}>⚠ {error}</Text> : null}
    </View>
  )
})

const styles = createStyle({
  container: {
    marginTop: 4,
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(120, 120, 120, 0.18)',
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  line: {
    marginBottom: 6,
  },
  btnRow: {
    flexDirection: 'row',
    marginTop: 2,
    marginBottom: 8,
  },
})
