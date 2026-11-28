export interface ImageQualityReport {
  width: number;
  height: number;
  brightness: number; // 0..255
  sharpness: number; // Laplacian variance proxy
  passed: boolean;
  nudges: string[];
}

/**
 * Fast client-side brightness & sharpness check before running inference.
 */
export async function inspectLeafPhoto(fileOrUrl: File | string): Promise<ImageQualityReport> {
  const src = typeof fileOrUrl === 'string' ? fileOrUrl : URL.createObjectURL(fileOrUrl);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = src;
    });

    const targetW = 192;
    const targetH = Math.max(1, Math.round((img.height / Math.max(img.width, 1)) * targetW));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { width: img.width, height: img.height, brightness: 128, sharpness: 50, passed: true, nudges: [] };
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);
    const { data } = ctx.getImageData(0, 0, targetW, targetH);

    const gray = new Float32Array(targetW * targetH);
    let sumBright = 0;
    for (let i = 0; i < gray.length; i++) {
      const g = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
      gray[i] = g;
      sumBright += g;
    }
    const brightness = sumBright / gray.length;

    let lapSum = 0;
    let lapSq = 0;
    let count = 0;
    for (let y = 1; y < targetH - 1; y++) {
      for (let x = 1; x < targetW - 1; x++) {
        const idx = y * targetW + x;
        const lap =
          gray[idx - targetW] +
          gray[idx + targetW] +
          gray[idx - 1] +
          gray[idx + 1] -
          4 * gray[idx];
        lapSum += lap;
        lapSq += lap * lap;
        count++;
      }
    }
    const meanLap = lapSum / Math.max(count, 1);
    const sharpness = lapSq / Math.max(count, 1) - meanLap * meanLap;

    const nudges: string[] = [];
    if (img.width < 220 || img.height < 220) {
      nudges.push('Resolution is low — use a closer, sharper leaf photo if available.');
    }
    if (brightness < 48) {
      nudges.push('Photo looks quite dark — daylight against a neutral sheet helps clarity.');
    } else if (brightness > 228) {
      nudges.push('Photo appears overexposed — avoid harsh direct glare.');
    }
    if (sharpness < 18) {
      nudges.push('Slight motion blur detected — make sure the leaf veins are crisp.');
    }

    return {
      width: img.width,
      height: img.height,
      brightness: Math.round(brightness),
      sharpness: Math.round(sharpness),
      passed: nudges.length === 0,
      nudges,
    };
  } finally {
    if (typeof fileOrUrl !== 'string') {
      URL.revokeObjectURL(src);
    }
  }
}
