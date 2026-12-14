import './lib/keyboardHP';
import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { adalahHP } from './mobile/perangkat'
import { mulaiPWA } from './mobile/pwa'

// HP membuka aplikasi khusus mobile, perangkat lain membuka aplikasi desktop.
const App = lazy(() => import('./App.tsx'))
const MobileApp = lazy(() => import('./mobile/MobileApp'))

const hp = adalahHP()
mulaiPWA(hp)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}>{hp ? <MobileApp /> : <App />}</Suspense>
  </StrictMode>,
)
import './tombolWA';
