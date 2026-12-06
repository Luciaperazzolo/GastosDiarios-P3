// Servicio de carga de comprobantes compartido por las pantallas.
// Expo reemplaza estas variables al generar el bundle de la aplicación.

export async function uploadReceipt(file) {
  const cloudName = (process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME || '').trim();
  const uploadPreset = (process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET || '').trim();

  if (!cloudName || !uploadPreset) {
    throw new Error('Falta configurar el Cloud Name o el Upload Preset de Cloudinary en .env.');
  }

  if (!file) {
    throw new Error('Seleccioná una imagen para subir el comprobante.');
  }

  const formData = new FormData();

  if (typeof file.base64 === 'string' && file.base64.length > 0) {
    // El optimizador de Expo entrega los bytes JPEG directamente. No se lee
    // file:// con fetch ni se adjunta un descriptor nativo incompatible.
    formData.append('file', `data:image/jpeg;base64,${file.base64}`);
  } else if (typeof file.uri === 'string') {
    throw new Error('No se pudo preparar el comprobante. Volvé a elegir la imagen.');
  } else {
    // Web y prueba desde Node.js: un File o Blob real.
    formData.append('file', file);
  }

  formData.append('upload_preset', uploadPreset);

  // Cloudinary no tiene una cola offline. Limitamos la espera incluso si
  // el servidor deja de responder durante la carga o la lectura del JSON.
  const controller = new AbortController();
  let temporizador;
  const limite = new Promise((_, reject) => {
    temporizador = setTimeout(() => {
      reject(new Error('La subida tardó demasiado. Revisá tu conexión e intentá de nuevo.'));
      controller.abort();
    }, 25000);
  });

  try {
    return await Promise.race([
      limite,
      (async () => {
        const response = await fetch(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
          {
            method: 'POST',
            body: formData,
            signal: controller.signal,
            // No fijar Content-Type: fetch agrega el boundary multipart.
          }
        );
        const data = await response.json().catch(() => null);

        if (!response.ok) {
          const detalle = data?.error?.message || `HTTP ${response.status}`;
          throw new Error(`No se pudo subir el comprobante: ${detalle}`);
        }

        if (typeof data?.secure_url !== 'string' || !data.secure_url.startsWith('https://')) {
          throw new Error('Cloudinary no devolvió una URL segura para el comprobante.');
        }

        return data.secure_url;
      })(),
    ]);
  } finally {
    clearTimeout(temporizador);
  }
}

// La URL original se guarda en Firestore; las variantes se generan al mostrarla.
// Solo transformamos URLs de entrega de imágenes de Cloudinary.
export function getReceiptThumbnail(url, width) {
  if (typeof url !== 'string' || !url.trim()) return null;
  if (!Number.isSafeInteger(width) || width <= 0) return url;
  const prefijo = /^https:\/\/res\.cloudinary\.com\/[^/?#]+\/image\/upload\//;
  return url.replace(prefijo, (base) => `${base}w_${width},q_auto/`);
}
