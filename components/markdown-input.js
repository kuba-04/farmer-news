import { useState } from 'react'
import { useTranslations } from 'next-intl'
import Form from 'react-bootstrap/Form'
import Nav from 'react-bootstrap/Nav'
import Text from '@/components/text'
import { TEXT_MAX } from '@/lib/constants'
import styles from './markdown-input.module.scss'

// A plain textarea with a preview tab. Markdown only, no rich editor yet.
export default function MarkdownInput ({ value, onChange, error, rows = 5, autoFocus, name = 'text', label, placeholder }) {
  const t = useTranslations('Editor')
  const [tab, setTab] = useState('write')
  return (
    <Form.Group className={styles.group}>
      <div className={styles.head}>
        {label && <Form.Label htmlFor={name} className='mb-0'>{label}</Form.Label>}
        <Nav variant='underline' className={styles.tabs} activeKey={tab} onSelect={k => setTab(k)}>
          <Nav.Item><Nav.Link eventKey='write'>{t('write')}</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey='preview'>{t('preview')}</Nav.Link></Nav.Item>
        </Nav>
      </div>
      {tab === 'write'
        ? (
          <Form.Control
            as='textarea'
            id={name}
            name={name}
            rows={rows}
            value={value}
            maxLength={TEXT_MAX}
            autoFocus={autoFocus}
            placeholder={placeholder}
            isInvalid={Boolean(error)}
            onChange={e => onChange(e.target.value)}
          />
          )
        : (
          <div className={styles.preview}>
            {value.trim() ? <Text>{value}</Text> : <span className='text-secondary'>{t('nothingToPreview')}</span>}
          </div>
          )}
      {error && <div className='invalid-feedback d-block'>{error}</div>}
      <Form.Text className={styles.hint}>{t('markdownHint')}</Form.Text>
    </Form.Group>
  )
}
