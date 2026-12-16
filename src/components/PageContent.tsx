import SizeView from './SizeView'
import PageBackground from './common/PageBackground'
import BgPicPreloader from './common/BgPicPreloader'

interface Props {
  children: React.ReactNode
}

export default ({ children }: Props) => {
  return (
    <>
      <SizeView />
      <PageBackground>{children}</PageBackground>
      <BgPicPreloader />
    </>
  )
}
