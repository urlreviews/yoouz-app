import { useState, useEffect, useMemo } from 'react';
import { getProxiedImageUrl, KNOWN_LOADED_BANNERS } from '../utils/logoUtils';
import { isImagePreloaded } from '../utils/preloadUtils';

const areAllUrlsWarm = (urls: (string | undefined | null)[]): boolean => {
  const validUrls = urls.filter((url): url is string => typeof url === 'string' && url.trim().length > 0);
  if (validUrls.length === 0) return true;
  return validUrls.every((rawUrl) => {
    const proxied = getProxiedImageUrl(rawUrl);
    if (!proxied) return true;
    return KNOWN_LOADED_BANNERS.has(proxied) || isImagePreloaded(proxied) || isImagePreloaded(rawUrl);
  });
};

export function useCriticalImagesLoaded(urls: (string | undefined | null)[], timeoutMs = 450) {
  const cacheKey = useMemo(() => urls.join(','), [urls]);
  const [loaded, setLoaded] = useState(() => areAllUrlsWarm(urls));

  useEffect(() => {
    const validUrls = urls.filter((url): url is string => typeof url === 'string' && url.trim().length > 0);

    if (validUrls.length === 0 || areAllUrlsWarm(validUrls)) {
      setLoaded(true);
      return;
    }

    let loadedCount = 0;
    let hasTriggered = false;

    const trigger = () => {
      if (!hasTriggered) {
        hasTriggered = true;
        setLoaded(true);
      }
    };

    validUrls.forEach(rawUrl => {
      const proxied = getProxiedImageUrl(rawUrl);
      if (!proxied || KNOWN_LOADED_BANNERS.has(proxied) || isImagePreloaded(proxied) || isImagePreloaded(rawUrl)) {
        loadedCount++;
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        KNOWN_LOADED_BANNERS.add(proxied);
        loadedCount++;
        if (loadedCount === validUrls.length) trigger();
      };
      img.onerror = () => {
        loadedCount++;
        if (loadedCount === validUrls.length) trigger();
      };
      img.src = proxied;
    });

    if (loadedCount === validUrls.length) {
      setLoaded(true);
      return;
    }

    const timer = setTimeout(trigger, Math.min(timeoutMs, 500));

    return () => clearTimeout(timer);
  }, [cacheKey, timeoutMs]);

  return loaded;
}
