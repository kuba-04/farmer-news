import { useState } from 'react'
import { useTranslations } from 'next-intl'
import Button from 'react-bootstrap/Button'
import styles from './auth.module.scss'

// The 12-word recovery code, numbered, with copy and download buttons.
export default function RecoveryCode ({ words, name }) {
  const t = useTranslations('Signup')
  const [copied, setCopied] = useState(false)
  const list = words.split(' ')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(words)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  const download = () => {
    const text = [
      t('fileHeader', { name }),
      '',
      ...list.map((w, i) => `${i + 1}. ${w}`),
      '',
      t('fileFooter'),
      ''
    ].join('\n')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `farmer-news-${name}.txt`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <>
      <ol className={styles.words} data-testid='recovery-code'>
        {list.map((w, i) => <li key={i}><span>{i + 1}.</span>{w}</li>)}
      </ol>
      <div className='d-flex gap-2 mb-3'>
        <Button variant='outline-secondary' size='sm' onClick={copy}>{copied ? t('copied') : t('copy')}</Button>
        <Button variant='outline-secondary' size='sm' onClick={download}>{t('download')}</Button>
      </div>
    </>
  )
}
