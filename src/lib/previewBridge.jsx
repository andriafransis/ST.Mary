import PublicPage from '../pages/PublicPage';
import { applyDraftDeviceLayout, isPreviewMode } from './deviceLayout';
import { applyDraftServiceCards } from './serviceCards';

// وضع المعاينة الحيّة: الصفحة العامة داخل إطار في محرر الأدمن، بتستقبل المسودة بدون حفظ.
export { isPreviewMode };

if (typeof window !== 'undefined' && isPreviewMode()) {
  window.addEventListener('message', (e) => {
    if (e.origin !== window.location.origin) return;
    const d = e.data;
    if (!d || d.type !== 'pp-draft') return;
    if (d.deviceLayout) applyDraftDeviceLayout(d.deviceLayout);
    if (d.serviceCards) applyDraftServiceCards(d.serviceCards);
  });
}

const noop = () => {};
export function PreviewRoot() {
  return <PublicPage isLoggedIn={false} canEdit={false} onOpenLogin={noop} onOpenEdu={noop} onOpenJoseph={noop} />;
}
