function initializeSiteAds() {
  const ads = [...document.querySelectorAll('.site-ad .adsbygoogle')];
  if (!ads.length) return;

  const requested = new WeakSet();
  function requestAd(ad) {
    if (requested.has(ad) || ad.closest('[hidden]') || ad.getBoundingClientRect().width === 0) return;
    requested.add(ad);
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (error) {
      console.warn('광고를 불러오지 못했습니다.', error);
    }
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          requestAd(entry.target);
          observer.unobserve(entry.target);
        }
      });
    });
    ads.forEach(ad => observer.observe(ad));
  } else {
    ads.forEach(requestAd);
  }
}

if (document.readyState !== 'complete') {
  document.addEventListener('DOMContentLoaded', initializeSiteAds, { once: true });
} else {
  initializeSiteAds();
}
