import { memo, useRef, useState, useEffect } from 'react'
import { View } from 'react-native'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { createStyle, toast } from '@/utils/tools'
import { unlink, writeFile } from '@/utils/fs'
import ChoosePath, { type ChoosePathType } from '@/components/common/ChoosePath'
import Text from '@/components/common/Text'
import SubTitle from '../../components/SubTitle'
import Button from '../../components/Button'
import CheckBoxItem from '../../components/CheckBoxItem'
import { log } from '@/utils/log'
import { applyConcurrency, getDownloadDirSize } from '@/core/download'
import { sizeFormate } from '@/utils/common'

const DownloadSettings = memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const savePath = useSettingValue('download.savePath')
  const fileNameType = useSettingValue('download.fileName')
  const maxConcurrent = useSettingValue('download.maxConcurrent')
  const downloadEnable = useSettingValue('download.enable')
  const [busy, setBusy] = useState(false)
  const [dirSize, setDirSize] = useState(-1)
  const choosePathRef = useRef<ChoosePathType>(null)

  useEffect(() => {
    void getDownloadDirSize().then(setDirSize).catch(() => { setDirSize(-1) })
  }, [savePath])

  const handleSelectDir = () => {
    if (busy) return
    choosePathRef.current?.show({
      title: t('alx_setting_download_dir_select'),
      dirOnly: true,
    })
  }

  const handlePathConfirm = (path: string) => {
    if (!path) return
    setBusy(true)
    const probe = `${path}/.lx_write_test`
    void writeFile(probe, 'ok').then(async() => {
      await unlink(probe).catch(() => {})
      updateSetting({ 'download.savePath': path })
      toast(t('alx_setting_download_dir_selected', { name: path }))
      log.info('[ALX] download dir set to', path)
    }).catch(err => {
      log.error('[ALX] select download dir failed', path, err)
      toast(t('alx_setting_download_dir_failed', { msg: err?.message ?? err }))
    }).finally(() => {
      setBusy(false)
    })
  }

  const handleClearDir = () => {
    updateSetting({ 'download.savePath': '' })
    toast(t('alx_setting_download_dir_cleared'))
  }

  const fileNameTypes: Array<LX.AppSetting['download.fileName']> = ['歌名 - 歌手', '歌手 - 歌名', '歌名']
  const concurrencyOptions = [1, 2, 3, 4]

  return (
    <>
      <SubTitle title={t('alx_setting_download_title')}>
      <View style={styles.row}>
        <CheckBoxItem
          check={downloadEnable}
          label={t('setting_download_enable')}
          onChange={(enable) => { updateSetting({ 'download.enable': enable }) }}
        />
      </View>
      <View style={styles.row}>
        <Text size={13} color={theme['c-400']} numberOfLines={2}>
          {savePath || t('alx_download_default_dir')}
        </Text>
        <Text size={12} color={theme['c-400']} style={styles.dirSize}>
          {t('alx_download_dir_size', { size: dirSize < 0 ? '…' : sizeFormate(dirSize) })}
        </Text>
      </View>
      <View style={styles.btnRow}>
        <Button onPress={handleSelectDir}>{t('alx_setting_download_dir_select')}</Button>
        {savePath ? <Button onPress={handleClearDir}>{t('alx_setting_download_dir_clear')}</Button> : null}
      </View>
      <View style={styles.row}>
        <Text size={13} color={theme['c-400']}>{t('alx_setting_download_file_name')}</Text>
      </View>
      <View style={styles.btnRow}>
        {fileNameTypes.map(type => (
          <Button key={type} onPress={() => { updateSetting({ 'download.fileName': type }) }}>
            <Text size={12} color={fileNameType == type ? theme['c-primary'] : theme['c-350']}>{type}</Text>
          </Button>
        ))}
      </View>
      <View style={styles.row}>
        <Text size={13} color={theme['c-400']}>{t('alx_setting_download_concurrent')}</Text>
      </View>
      <View style={styles.btnRow}>
        {concurrencyOptions.map(num => (
          <Button key={num} onPress={() => {
            updateSetting({ 'download.maxConcurrent': num })
            applyConcurrency()
          }}>
            <Text size={12} color={maxConcurrent == num ? theme['c-primary'] : theme['c-350']}>{num}</Text>
          </Button>
        ))}
      </View>
      <View style={styles.row}>
        <Text size={12} color={theme['c-350']}>{t('alx_setting_download_concurrent_tip')}</Text>
      </View>
      </SubTitle>
      <ChoosePath ref={choosePathRef} onConfirm={handlePathConfirm} />
    </>
  )
})

const styles = createStyle({
  dirSize: {
    marginTop: 4,
  },
  row: { marginTop: 4 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
})

export default DownloadSettings
