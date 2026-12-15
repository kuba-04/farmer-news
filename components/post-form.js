import { useState } from 'react'
import { useRouter } from 'next/router'
import { useMutation } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import MarkdownInput from '@/components/markdown-input'
import { UPSERT_POST } from '@/fragments/items'
import { CATEGORIES } from '@/lib/categories'
import { TITLE_MAX, URL_MAX } from '@/lib/constants'
import { errorKeys } from '@/lib/errors'

// New post, or edit one (item given). A post has a title, a category, and a
// link, some text, or both. When paid posts arrive, the BLIK step goes here.
export default function PostForm ({ item, defaultCategory }) {
  const t = useTranslations('Post')
  const tCat = useTranslations('Categories')
  const tErr = useTranslations('Errors')
  const router = useRouter()
  const [values, setValues] = useState({
    title: item?.title ?? '',
    url: item?.url ?? '',
    text: item?.text ?? '',
    category: item?.category ?? defaultCategory ?? ''
  })
  const [errors, setErrors] = useState({ form: null, fields: {} })
  const [upsert, { loading }] = useMutation(UPSERT_POST)
  const set = name => value => setValues(v => ({ ...v, [name]: value }))
  const fieldError = name => errors.fields[name] && tErr(errors.fields[name])

  const onSubmit = async e => {
    e.preventDefault()
    setErrors({ form: null, fields: {} })
    try {
      const { data } = await upsert({ variables: { id: item?.id, input: values } })
      router.push(`/items/${data.upsertPost.id}`)
    } catch (err) {
      setErrors(errorKeys(err))
    }
  }

  return (
    <Form onSubmit={onSubmit} noValidate>
      <Form.Group className='mb-3' controlId='title'>
        <Form.Label>{t('title')}</Form.Label>
        <Form.Control
          value={values.title}
          maxLength={TITLE_MAX}
          autoFocus={!item}
          isInvalid={Boolean(fieldError('title'))}
          onChange={e => set('title')(e.target.value)}
        />
        <Form.Control.Feedback type='invalid'>{fieldError('title')}</Form.Control.Feedback>
      </Form.Group>
      <Form.Group className='mb-3' controlId='category'>
        <Form.Label>{t('category')}</Form.Label>
        <Form.Select
          value={values.category}
          isInvalid={Boolean(fieldError('category'))}
          onChange={e => set('category')(e.target.value)}
        >
          <option value=''>{t('chooseCategory')}</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{tCat(c)}</option>)}
        </Form.Select>
        <Form.Control.Feedback type='invalid'>{fieldError('category')}</Form.Control.Feedback>
      </Form.Group>
      <Form.Group className='mb-3' controlId='url'>
        <Form.Label>{t('url')} <span className='text-secondary small'>{t('optional')}</span></Form.Label>
        <Form.Control
          type='url'
          inputMode='url'
          placeholder='https://'
          value={values.url}
          maxLength={URL_MAX}
          isInvalid={Boolean(fieldError('url'))}
          onChange={e => set('url')(e.target.value)}
        />
        <Form.Control.Feedback type='invalid'>{fieldError('url')}</Form.Control.Feedback>
      </Form.Group>
      <MarkdownInput
        label={<>{t('text')} <span className='text-secondary small'>{t('optional')}</span></>}
        value={values.text}
        onChange={set('text')}
        rows={8}
        error={fieldError('text')}
      />
      {errors.form && <p className='text-danger'>{tErr(errors.form)}</p>}
      <Button type='submit' disabled={loading}>{item ? t('save') : t('submit')}</Button>
    </Form>
  )
}
