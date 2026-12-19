let adsenseLoad: Promise<void> | undefined;

type AdsByGoogleQueue = Array<Record<string, never>> & { loaded?: boolean };

declare global {
  interface Window {
    adsbygoogle?: AdsByGoogleQueue;
  }
}

function loadAdsense(documentRef: Document, scriptUrl: string): Promise<void> {
  if (!adsenseLoad) {
    const view = documentRef.defaultView;
    if (!view) return Promise.reject(new Error('AdSense requires a browser window'));
    view.adsbygoogle ??= [];
    const existing = typeof documentRef.head.querySelector === 'function'
      ? documentRef.head.querySelector<HTMLScriptElement>(`script[src="${scriptUrl}"]`)
      : null;
    if (existing) {
      if (view.adsbygoogle?.loaded) {
        adsenseLoad = Promise.resolve();
        return adsenseLoad;
      }
      if (documentRef.readyState === 'complete') {
        adsenseLoad = Promise.reject(new Error('AdSense script failed to load'));
        return adsenseLoad;
      }
      adsenseLoad = new Promise((resolve, reject) => {
        if (typeof existing.addEventListener !== 'function') {
          resolve();
          return;
        }
        const onLoad = () => {
          cleanup();
          resolve();
        };
        const onError = () => {
          cleanup();
          reject(new Error('AdSense script failed to load'));
        };
        const onWindowLoad = () => {
          cleanup();
          if (view.adsbygoogle?.loaded) resolve();
          else reject(new Error('AdSense script failed to load'));
        };
        const cleanup = () => {
          existing.removeEventListener('load', onLoad);
          existing.removeEventListener('error', onError);
          if (typeof view.removeEventListener === 'function') {
            view.removeEventListener('load', onWindowLoad);
          }
        };
        existing.addEventListener('load', onLoad, { once: true });
        existing.addEventListener('error', onError, { once: true });
        if (typeof view.addEventListener === 'function') {
          view.addEventListener('load', onWindowLoad, { once: true });
        }
      });
      return adsenseLoad;
    }
    adsenseLoad = new Promise((resolve, reject) => {
      const script = documentRef.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = scriptUrl;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('AdSense script failed to load'));
      documentRef.head.append(script);
    });
  }
  return adsenseLoad;
}

export function bindAdSlots(documentRef: Document): void {
  for (const slot of documentRef.querySelectorAll<HTMLElement>('[data-ad-provider="adsense"]')) {
    if (slot.dataset.adAttempted === 'true') continue;
    const scriptUrl = slot.dataset.adScript;
    const template = slot.querySelector<HTMLTemplateElement>('[data-adsense-template]');
    if (!scriptUrl || !template) continue;
    slot.dataset.adAttempted = 'true';
    slot.append(template.content.cloneNode(true));
    void loadAdsense(documentRef, scriptUrl).then(() => {
      documentRef.defaultView?.adsbygoogle?.push({});
    }).catch(() => {
      slot.dataset.adFailed = 'true';
    });
  }
}
