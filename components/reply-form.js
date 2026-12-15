import { useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import MarkdownInput from '@/components/markdown-input'
import { UPSERT_COMMENT } from '@/fragments/items'
import { errorKeys } from '@/lib/errors'

// Reply to a post or reply (parentId), or edit a reply (id).
// When paid replies arrive this is where the BLIK step will be shown.
export default function ReplyForm ({ parentId, id, initialText = '', onDone, onCancel, autoFocus, rows = 4 }) {
  const t = useTranslations('Reply')
  const tErr = useTranslations('Errors')
  const [text, setText] = useState(initialText)
  const [errors, setErrors] = useState({ form: null, fields: {} })
  const [upsert, { loading }] = useMutation(UPSERT_COMMENT, { refetchQueries: ['Item'], awaitRefetchQueries: true })

  const onSubmit = async e => {
    e.preventDefault()
    setErrors({ form: null, fields: {} })
    try {
      await upsert({ variables: { id, parentId, text } })
      if (!id) setText('')
      onDone?.()
    } catch (err) {
      setErrors(errorKeys(err))
    }
  }

  return (
    <Form onSubmit={onSubmit} className='mt-2'>
      <MarkdownInput
        name={`reply-${id ?? parentId}`}
        value={text}
        onChange={setText}
        rows={rows}
        autoFocus={autoFocus}
        placeholder={t('placeholder')}
        error={errors.fields.text && tErr(errors.fields.text)}
      />
      {errors.form && <p className='text-danger small'>{tErr(errors.form)}</p>}
      <div className='d-flex gap-2'>
        <Button type='submit' size='sm' disabled={loading || !text.trim()}>
          {id ? t('save') : t('submit')}
        </Button>
        {onCancel && <Button variant='link' size='sm' onClick={onCancel}>{t('cancel')}</Button>}
      </div>
    </Form>
  )
}
