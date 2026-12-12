// In-browser PDF reader built on pdf.js. Renders pages as they scroll in.
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

let loading = null;

function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = PDFJS;
    script.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER;
      resolve(window.pdfjsLib);
    };
    script.onerror = () => reject(new Error('pdfjs'));
    document.head.append(script);
  });
  return loading;
}

export async function openPdf(url, holder, statusEl, pageEl) {
  holder.replaceChildren();
  if (statusEl) statusEl.textContent = 'തുറക്കുന്നു…';
  try {
    const pdfjs = await loadPdfJs();
    const doc = await pdfjs.getDocument(url).promise;
    if (statusEl) statusEl.textContent = '';
    if (pageEl) pageEl.textContent = `1 / ${doc.numPages}`;

    const width = Math.min(holder.clientWidth || 640, 900);
    const holders = [];
    for (let n = 1; n <= doc.numPages; n += 1) {
      const div = document.createElement('div');
      div.className = 'pdf-page';
      div.dataset.page = String(n);
      holder.append(div);
      holders.push(div);
    }

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const div = entry.target;
        if (div.dataset.rendered) continue;
        div.dataset.rendered = '1';
        renderPage(doc, Number(div.dataset.page), div, width);
      }
    }, { rootMargin: '500px' });
    for (const div of holders) observer.observe(div);

    if (pageEl) {
      const onScroll = () => {
        const top = holder.getBoundingClientRect().top;
        let current = 1;
        for (const div of holders) {
          if (div.getBoundingClientRect().top - top <= 80) current = Number(div.dataset.page);
        }
        pageEl.textContent = `${current} / ${doc.numPages}`;
      };
      window.addEventListener('scroll', onScroll, { passive: true });
    }
  } catch (error) {
    if (statusEl) statusEl.textContent = 'ഫയൽ തുറക്കാനായില്ല. PDF ചേർത്തിട്ടുണ്ടോ എന്ന് പരിശോധിക്കുക.';
  }
}

async function renderPage(doc, number, div, cssWidth) {
  const page = await doc.getPage(number);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(cssWidth / base.width, 2.2);
  const viewport = page.getViewport({ scale });
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width * ratio);
  canvas.height = Math.floor(viewport.height * ratio);
  div.replaceChildren(canvas);
  await page.render({
    canvasContext: canvas.getContext('2d'),
    viewport,
    transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0]
  }).promise;
}
