// Servicio de carga de comprobantes compartido por las pantallas.
// Expo reemplaza estas variables al generar el bundle de la aplicación.
export async function uploadReceipt(file) {
  const cloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  const uploadPreset = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET?.trim();

  if (!cloudName || !uploadPreset) {
    throw new Error('Falta configurar el Cloud Name o el Upload Preset de Cloudinary en .env.');
  }

  if (!file) {
    throw new Error('Seleccioná una imagen para subir el comprobante.');
  }

  const formData = new FormData();

  if (typeof file.uri === 'string') {
    // React Native: acepta { uri, name, type } o un asset de Expo ImagePicker.
    const name = file.fileName || file.name || file.uri.split(/[?#]/)[0].split('/').pop() || 'comprobante';
    const extension = name.split('.').pop().toLowerCase();
    const tipos = {
      jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
      webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', gif: 'image/gif',
    };
    const type = file.mimeType || (file.type?.includes('/') ? file.type : tipos[extension]) || 'application/octet-stream';
    formData.append('file', { uri: file.uri, name, type });
  } else {
    // Web y prueba desde Node.js: un File o Blob real.
    formData.append('file', file);
  }

  formData.append('upload_preset', uploadPreset);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    {
      method: 'POST',
      body: formData,
      // No fijar Content-Type: fetch agrega el boundary de multipart/form-data.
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
}
