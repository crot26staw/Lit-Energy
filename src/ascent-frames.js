const sheets = import.meta.glob('./assets/history/{ascent,ascent-wide}/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
});
const columns = 2;
const maxDownloads = 4;

async function decodeSheet(blob) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob);
    } catch {
      // Some browsers can decode WebP images only through an image element.
    }
  }
  const image = new Image();
  image.decoding = 'async';
  const url = URL.createObjectURL(blob);
  try {
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function releaseImage(image) {
  if (image.close) image.close();
  else image.removeAttribute('src');
}

export function createAscentFrames(canvas, mobile, onReady, signal) {
  canvas.width = mobile ? 720 : 1920;
  canvas.height = mobile ? 1280 : 1080;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) return null;
  const folder = mobile ? './assets/history/ascent/' : './assets/history/ascent-wide/';
  const urls = Object.keys(sheets).filter(path => path.startsWith(folder)).sort().map(path => sheets[path]);
  // Two landscape frames or four portrait frames keep each decoded sheet around 14–16 MiB.
  const framesPerSheet = mobile ? 4 : 2;
  const cache = urls.map((url, index) => ({ url, index, failures: 0 }));
  const end = cache.length - 1;
  let center = -1;
  let downloads = 0;
  let displayed = 0;
  let order = [];

  function needsPixels(index) {
    return center >= 0 && (Math.abs(index - center) <= 1 || index === end);
  }

  // Keep compressed sheets for the return scroll. Only the current neighborhood
  // and the small field still need decoded pixels.
  async function load(sheet) {
    sheet.loading = true;
    const download = !sheet.blob;
    if (download) downloads++;
    try {
      if (download) {
        const response = await fetch(sheet.url, { signal });
        if (!response.ok) throw new Error(String(response.status));
        sheet.blob = await response.blob();
      }
      if (needsPixels(sheet.index)) {
        const image = await decodeSheet(sheet.blob);
        if (needsPixels(sheet.index)) {
          sheet.image = image;
          onReady();
        } else {
          releaseImage(image);
        }
      }
    } catch {
      sheet.blob = null;
      sheet.failures++;
      if (sheet.failures === 2 && needsPixels(sheet.index)) onReady();
    } finally {
      if (download) downloads--;
      sheet.loading = false;
      pump();
    }
  }

  function pump() {
    if (signal.aborted) return;
    for (const sheet of order) {
      if (sheet.loading || sheet.failures >= 2) continue;
      if (sheet.blob) {
        if (needsPixels(sheet.index) && !sheet.image) load(sheet);
      } else if (downloads < maxDownloads) {
        load(sheet);
      }
    }
  }

  function setCenter(index) {
    if (index === center) return;
    const direction = index > center ? 1 : -1;
    if (center < 0) cache.forEach(sheet => { sheet.failures = 0; });
    center = index;
    for (const sheet of cache) {
      if (sheet.image && !needsPixels(sheet.index)) {
        releaseImage(sheet.image);
        sheet.image = null;
      }
    }
    // Load the current sheet, its neighbors and the field before the rest of the film.
    const priority = i => Math.min(Math.abs(i - center), i === end ? 1.5 : Infinity);
    order = index < 0 ? [] : [...cache].sort((a, b) =>
      priority(a.index) - priority(b.index) || direction * (b.index - a.index));
    pump();
  }

  function draw(frame) {
    const index = Math.floor(frame / framesPerSheet);
    setCenter(index);
    const sheet = cache[index];
    const image = sheet.image;
    if (frame !== displayed && image) {
      const cell = frame % framesPerSheet;
      const { width, height } = canvas;
      context.drawImage(image, (cell % columns) * width, Math.floor(cell / columns) * height,
        width, height, 0, 0, width, height);
      displayed = frame;
    } else if (frame === 0 && !image) {
      displayed = 0;
    }
    return { shown: displayed, waiting: displayed !== frame && sheet.failures < 2 };
  }

  function suspend() {
    setCenter(-1);
  }

  signal.addEventListener('abort', () => {
    suspend();
    canvas.hidden = true;
  }, { once: true });

  // Both edits end with a single frame on the last sheet.
  return { draw, suspend, lastFrame: end * framesPerSheet };
}
