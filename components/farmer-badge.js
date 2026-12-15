import { useTranslations } from 'next-intl'
import styles from './farmer-badge.module.scss'

export default function FarmerBadge () {
  const t = useTranslations('Item')
  return <span className={styles.badge}>{t('farmer')}</span>
}
