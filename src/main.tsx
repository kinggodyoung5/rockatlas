import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
// 스타일은 원래 index.css 하나였던 것을 순서 그대로 나눴다 (plan P6-5). cascade가 바뀌므로 순서를 바꾸지 않는다.
import './styles/base.css'
import './styles/catalog.css'
import './styles/detail.css'
import './styles/theme.css'
import './styles/responsive.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
