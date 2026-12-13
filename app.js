/* IMDAD single-screen navigation */
(() => {
  const main = document.querySelector('main.page');
  if (!main) return;
  const nav = document.querySelector('.nav');
  const setActive = (path) => {
    if (!nav) return;
    nav.querySelectorAll('a').forEach(a => {
      const target = new URL(a.href, location.href).pathname;
      a.classList.toggle('is-on', target === path || (path === '/' && target === '/home'));
    });
  };
  async function show(url, push = true) {
    const target = new URL(url, location.href);
    if (target.origin !== location.origin || target.pathname === '/read') {
      location.href = target.href;
      return;
    }
    try {
      const response = await fetch(target.href, { headers: { 'X-Requested-With': 'fetch' } });
      if (!response.ok) throw new Error('Page could not be loaded');
      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const next = doc.querySelector('main.page');
      if (!next) throw new Error('Page content is missing');
      main.innerHTML = next.innerHTML;
      document.title = doc.title;
      if (push) history.pushState({}, '', target.pathname + target.search);
      setActive(target.pathname);
      main.scrollTop = 0;
    } catch (error) {
      location.href = target.href;
    }
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        link.target === '_blank' || link.hasAttribute('download')) return;
    const target = new URL(link.href, location.href);
    if (target.origin !== location.origin) return;
    if (target.pathname === '/read' || target.pathname === '/logout') return;
    if (link.closest('.nav') || link.closest('.cards') || link.closest('.gate-cards') ||
        link.closest('.books') || link.closest('main.page')) {
      event.preventDefault();
      show(target.href);
    }
  });
  window.addEventListener('popstate', () => show(location.href, false));
})();
