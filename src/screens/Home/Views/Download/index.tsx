import { useEffect, useMemo, useState, useCallback } from 'react'
import { View, FlatList, TouchableOpacity, Alert } from 'react-native'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { createStyle, toast } from '@/utils/tools'
import { LIST_IDS } from '@/config/constant'
import { addListMusics } from '@/core/list'
import { playListById } from '@/core/player/player'
import settingState from '@/store/setting/state'
import { sizeFormate } from '@/utils/common'
import { readDir, unlink } from '@/utils/fs'
import { init as initDownloads, subscribe, removeTask, pauseTask, resumeTask, startAll, clearCompleted, getDownloadDirSize, getDownloadDir } from '@/core/download'

const DownloadView = () => {
  const t = useI18n()
  const theme = useTheme()
  const [list, setList] = useState<LX.Download.ListItem[]>([])

  useEffect(() => {
    let mounted = true
    void initDownloads()
    const unsub = subscribe(data => {
      if (mounted) setList(data)
    })
    return () => {
      mounted = false
      unsub()
    }
  }, [])

  const [dirSize, setDirSize] = useState(-1)
  useEffect(() => {
    void getDownloadDirSize().then(setDirSize).catch(() => { setDirSize(-1) })
  }, [list.length])

  const completedCount = useMemo(() => list.filter(item => item.isComplate).length, [list])
  const dir = settingState.setting['download.savePath'] || global.i18n.t('alx_download_default_dir')

  const handlePlay = useCallback((item: LX.Download.ListItem) => {
    if (!item.isComplate) return
    const musicInfo = item.metadata.musicInfo
    void addListMusics(LIST_IDS.DEFAULT, [musicInfo], 'top').then(() => {
      void playListById(LIST_IDS.DEFAULT, musicInfo.id)
    })
  }, [])

  // 「清除已完成」默认只清列表，不动磁盘文件；这里给用户一个明确的二选一，
  // 否则会出现「列表清空了但目录占用还在」的困惑。
  const handleClearDir = useCallback(() => {
    Alert.alert(
      t('alx_download_clear_dir_title'),
      t('alx_download_clear_dir_msg', { size: sizeFormate(Math.max(0, dirSize)) }),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('alx_download_clear_dir_ok'),
          style: 'destructive',
          onPress: () => {
            void (async() => {
              const dir = await getDownloadDir()
              const items = await readDir(dir).catch(() => [] as Array<{ path: string, isFile: boolean }>)
              for (const item of items) {
                if (item.isFile) await unlink(item.path).catch(() => {})
              }
              toast(t('alx_download_clear_dir_done'))
              setDirSize(0)
            })()
          },
        },
      ],
    )
  }, [dirSize, t])

  const handleClear = useCallback(() => {
    if (!list.some(item => item.isComplate)) {
      toast(t('alx_download_clear_none'))
      return
    }
    Alert.alert(
      t('alx_download_clear_title'),
      t('alx_download_clear_msg'),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('alx_download_clear_only'),
          onPress: () => {
            void clearCompleted(false)
            toast(t('alx_download_clear_keep_tip'))
          },
        },
        {
          text: t('alx_download_clear_with_file'),
          style: 'destructive',
          onPress: () => { void clearCompleted(true) },
        },
      ],
    )
  }, [list, t])

  const handlePlayAll = useCallback(() => {
    const done = list.filter(item => item.isComplate)
    if (!done.length) {
      toast(t('alx_download_play_all_empty'))
      return
    }
    const musics = done.map(item => item.metadata.musicInfo)
    void addListMusics(LIST_IDS.DEFAULT, musics, 'top').then(() => {
      void playListById(LIST_IDS.DEFAULT, musics[0].id)
    })
  }, [list, t])

  const renderItem = ({ item, index }: { item: LX.Download.ListItem, index: number }) => {
    const isRunning = item.status == 'run'
    const isError = item.status == 'error'
    const percent = Math.round((item.progress || 0) * 100)
    const statusText = item.isComplate
      ? t('alx_download_completed')
      : isError
        ? (item.statusText || t('alx_download_failed'))
        : isRunning
          ? `${percent}%${item.speed ? ' · ' + item.speed : ''}`
          : item.statusText || t('alx_download_waiting')

    return (
      <TouchableOpacity style={styles.row} onPress={() => { handlePlay(item) }} activeOpacity={0.7}>
        <Text style={styles.colIdx} size={12} color={theme['c-350']}>{index + 1}</Text>
        <View style={styles.colName}>
          <Text numberOfLines={1}>{item.metadata.musicInfo.name}</Text>
          <Text style={styles.sub} size={12} color={isError ? theme['c-primary'] : theme['c-400']} numberOfLines={1}>
            {item.metadata.musicInfo.singer} · {statusText}
          </Text>
          {!item.isComplate && !isError ? (
            <View style={styles.progressTrack}>
              <View style={{ ...styles.progressBar, width: `${percent}%`, backgroundColor: theme['c-primary'] }} />
            </View>
          ) : null}
        </View>
        <Text style={styles.colTime} size={12} color={theme['c-400']}>{item.metadata.musicInfo.interval ?? '--:--'}</Text>
        <Text style={styles.colSize} size={12} color={theme['c-400']}>{item.fileSize ? sizeFormate(item.fileSize) : '-'}</Text>
        <View style={styles.colActions}>
          {item.isComplate
            ? <Icon name="play" size={18} color={theme['c-350']} />
            : isRunning
              ? (
                <TouchableOpacity onPress={() => { pauseTask(item.id) }} style={styles.actionBtn}>
                  <Icon name="pause" size={18} color={theme['c-350']} />
                </TouchableOpacity>
                )
              : (
                <TouchableOpacity onPress={() => { resumeTask(item.id) }} style={styles.actionBtn}>
                  <Icon name="download-2" size={18} color={theme['c-350']} />
                </TouchableOpacity>
                )}
          <TouchableOpacity onPress={() => { void removeTask(item.id, false) }} style={styles.actionBtn}>
            <Icon name="close" size={16} color={theme['c-350']} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text size={13} color={theme['c-400']} numberOfLines={1}>
          {t('alx_download_summary', { done: completedCount, total: list.length })}
        </Text>
        <Text size={11} color={theme['c-350']} numberOfLines={1}>{t('alx_download_dir')}{dir}</Text>
        <Text size={11} color={theme['c-350']} numberOfLines={1}>
          {t('alx_download_dir_size', { size: dirSize < 0 ? '…' : sizeFormate(dirSize) })}
        </Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.headerBtn} onPress={handlePlayAll}>
            <Text size={12}>{t('alx_download_play_all')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerBtn} onPress={() => { startAll(); toast(t('alx_download_start_all_tip')) }}>
            <Text size={12}>{t('alx_download_start_all')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerBtn} onPress={handleClear}>
            <Text size={12}>{t('alx_download_clear_done')}</Text>
          </TouchableOpacity>
        </View>
      </View>
      {
        list.length
          ? (
            <View style={styles.tableHead}>
              <Text style={styles.colIdx} size={11} color={theme['c-350']}>#</Text>
              <Text style={styles.colName} size={11} color={theme['c-350']}>{t('alx_download_col_name')}</Text>
              <Text style={styles.colTime} size={11} color={theme['c-350']}>{t('alx_download_col_time')}</Text>
              <Text style={styles.colSize} size={11} color={theme['c-350']}>{t('alx_download_col_size')}</Text>
              <View style={styles.colActions} />
            </View>
            )
          : null
      }
      {
        list.length
          ? <FlatList data={list} keyExtractor={item => item.id} renderItem={renderItem} />
          : (
            <View style={styles.empty}>
              <Text color={theme['c-400']}>{t('alx_download_empty')}</Text>
              {dirSize > 0
                ? (
                  <TouchableOpacity style={styles.emptyClean} onPress={handleClearDir}>
                    <Text size={12} color={theme['c-primary']}>
                      {t('alx_download_dir_orphan', { size: sizeFormate(dirSize) })}
                    </Text>
                  </TouchableOpacity>
                  )
                : null}
            </View>
            )
      }
    </View>
  )
}

const styles = createStyle({
  container: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8 },
  headerActions: { flexDirection: 'row', marginTop: 6 },
  headerBtn: { paddingRight: 16, paddingVertical: 4 },
  tableHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: 'rgba(128,128,128,0.2)' },
  colIdx: { width: 36 },
  colName: { flex: 1, paddingRight: 8 },
  colTime: { width: 64, textAlign: 'right' },
  colSize: { width: 76, textAlign: 'right' },
  colActions: { width: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  rowInfo: { flex: 1, paddingRight: 8 },
  sub: { marginTop: 3 },
  progressTrack: { height: 3, backgroundColor: 'rgba(128,128,128,0.25)', borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  progressBar: { height: 3, borderRadius: 2 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  actionBtn: { padding: 8 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyClean: { marginTop: 12, paddingVertical: 6, paddingHorizontal: 12 },
})

export default DownloadView
