import './demo/boot' // نسخة الديمو فقط — بيتشال من النسخة الحقيقية
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { isPreviewMode, PreviewRoot } from './lib/previewBridge.jsx'
import { applyFontScale } from './lib/fontScale'
import { setupAutoUpdate } from './lib/pwaUpdate'

// منع التكبير بالإصبعين / الضغط المزدوج (التكبير الوحيد من زر «حجم الخط»)
applyFontScale();
if (!isPreviewMode() && import.meta.env.MODE !== 'demo') setupAutoUpdate();
['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isPreviewMode() ? <PreviewRoot /> : <App />}
  </StrictMode>,
)
