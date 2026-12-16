import { memo } from 'react'

import Section from '../../components/Section'
import SourceRepo from './SourceRepo'
import MergeSources from './MergeSources'
import SourceList from '../Basic/Source'
import SourceName from '../Basic/SourceName'
import { useI18n } from '@/lang'

export default memo(() => {
  const t = useI18n()

  return (
    <Section title={t('setting_source')}>
      <SourceRepo />
      <MergeSources />
      <SourceList />
      <SourceName />
    </Section>
  )
})
