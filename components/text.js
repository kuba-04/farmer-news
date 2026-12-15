import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import styles from './text.module.scss'

// Plain markdown for posts and replies. Raw HTML is not rendered, and images
// show as links: uploads come later, and loading pictures from other sites
// would tell those sites who is reading.
const components = {
  a: ({ node, href, children, ...props }) => (
    <a href={href} target='_blank' rel='noopener noreferrer nofollow ugc' {...props}>{children}</a>
  ),
  img: ({ src, alt }) => (
    <a href={src} target='_blank' rel='noopener noreferrer nofollow ugc'>{alt || src}</a>
  ),
  h1: ({ node, ...props }) => <h3 className='h6' {...props} />,
  h2: ({ node, ...props }) => <h3 className='h6' {...props} />,
  h3: ({ node, ...props }) => <h4 className='h6' {...props} />
}

const allowedProtocol = /^(https?:|mailto:|#|\/)/i
function urlTransform (url) {
  return allowedProtocol.test(url) ? url : ''
}

export default function Text ({ children, className }) {
  if (!children) return null
  return (
    <div className={`${styles.text} ${className ?? ''}`}>
      <Markdown remarkPlugins={[remarkGfm]} components={components} skipHtml urlTransform={urlTransform}>
        {children}
      </Markdown>
    </div>
  )
}
