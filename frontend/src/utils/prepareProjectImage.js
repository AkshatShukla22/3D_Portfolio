// Leave room for multipart overhead under Vercel's default request body limit.
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

const encodeWebp = (canvas, quality) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => {
    if (!blob || blob.type !== 'image/webp') {
      reject(new Error('This browser could not prepare the image for upload. Try a current browser or a smaller image.'));
      return;
    }
    resolve(blob);
  }, 'image/webp', quality);
});

export async function prepareProjectImage(file) {
  if (file.size <= MAX_UPLOAD_BYTES) return file;

  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new Error('This browser could not prepare the image for upload.');
  }

  try {
    let scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
    for (let attempt = 0; attempt < 8; attempt += 1) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await encodeWebp(canvas, Math.max(0.45, 0.82 - attempt * 0.07));
      if (blob.size <= MAX_UPLOAD_BYTES) {
        const name = file.name.replace(/\.[^.]+$/, '') || 'project-image';
        return new File([blob], `${name}.webp`, { type: 'image/webp' });
      }
      scale *= 0.8;
    }
  } finally {
    bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }

  throw new Error(`Could not reduce "${file.name}" below the upload limit. Please use a smaller image.`);
}
