import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import PageErrorBoundary from './components/PageErrorBoundary'

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <PageErrorBoundary>
      <App />
    </PageErrorBoundary>
  </BrowserRouter>,
)
