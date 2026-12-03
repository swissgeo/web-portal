import { joinURL } from "ufo";

declare global {
  interface Window {
    // An array until the Matomo script loads, then the Matomo tracker
    _paq?: { push: (...commands: unknown[][]) => unknown };
  }
}

/**
 * Tracks the page view and the outlinks of the page with Matomo, and gives `trackEvent` for
 * clicks that are not outlinks. The Matomo script reads the `_paq` command queue.
 * Tracking is off when the Matomo URL or the site ID is empty.
 */
export function useMatomo() {
  const { url, siteId } = useRuntimeConfig().public.matomo;
  const isEnabled = Boolean(url && siteId);
  let isCached = false;

  function push(...commands: unknown[][]) {
    if (isEnabled) {
      const paq = (window._paq ??= new Array<unknown[]>());
      paq.push(...commands);
    }
  }

  function trackEvent(category: string, action: string) {
    push(["trackEvent", category, action]);
  }

  // Matomo reads the URL when it sends. The script can load after a jump to the map,
  // so the URL of the page is set with the page view.
  function trackPageView() {
    push(["setCustomUrl", window.location.href], ["trackPageView"]);
  }

  // Matomo reads the tracker configuration only when its script loads,
  // so the script is added after the configuration is in the queue
  onMounted(() => {
    push(
      ["setTrackerUrl", joinURL(url, "matomo.php")],
      ["setSiteId", siteId],
      ["enableLinkTracking"],
    );
    trackPageView();
    const src = joinURL(url, "matomo.js");
    if (isEnabled && !document.querySelector(`script[src="${src}"]`)) {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      document.head.append(script);
    }
  });

  // The page stays in the keep-alive cache, so a return to the page does not mount it again.
  // Matomo link tracking stays on after the page is left, so outlinks get the URL of the new page.
  onDeactivated(() => {
    isCached = true;
    push(["setCustomUrl", window.location.href]);
  });
  onActivated(() => {
    if (isCached) {
      trackPageView();
    }
  });

  return { trackEvent };
}
