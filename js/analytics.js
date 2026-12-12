/**
 * TerraPDF.com — Analytics bootstrap (Google Analytics 4, cookieless).
 *
 * Consent Mode defaults deny every storage category, so gtag.js never sets
 * analytics or advertising cookies; Google receives anonymized, aggregate
 * pings only. Documented for visitors at /privacy/.
 *
 * The commands below are queued in dataLayer immediately (consent defaults
 * first, then config). The ~100 KB gtag.js library itself is a third-party
 * script, so it is injected only once the page has finished loading and the
 * browser is idle (or on the first interaction), keeping it off the critical
 * path. gtag.js replays the queue when it arrives.
 */
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }

gtag('consent', 'default', {
  'ad_storage': 'denied',
  'ad_user_data': 'denied',
  'ad_personalization': 'denied',
  'analytics_storage': 'denied'
});

gtag('js', new Date());
gtag('config', 'G-RZQ8PWHNLP', { 'anonymize_ip': true });

(function () {
  var loaded = false;

  function load() {
    if (loaded) return;
    loaded = true;
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=G-RZQ8PWHNLP';
    document.head.appendChild(script);
  }

  function whenIdle() {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(load, { timeout: 3000 });
    } else {
      setTimeout(load, 2000);
    }
  }

  if (document.readyState === 'complete') {
    whenIdle();
  } else {
    window.addEventListener('load', whenIdle);
  }

  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(function (type) {
    window.addEventListener(type, load, { once: true, passive: true });
  });
})();
