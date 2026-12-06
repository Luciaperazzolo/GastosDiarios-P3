import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const ANCHO_MAXIMO = 1200;
const CALIDAD_JPEG = 0.6;

// Calcula el tamaño real de los bytes JPEG, sin leer file:// con fetch.
function pesoDesdeBase64(base64) {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor(base64.length * 3 / 4) - padding;
}

// Optimiza la imagen: ancho máximo de 1200 px (sin agrandar
// las más chicas) y JPEG con compresión 0.6.
export async function optimizarImagen(foto) {
  const contexto = ImageManipulator.manipulate(foto.uri);

  if (foto.width > ANCHO_MAXIMO) {
    // Con height en null se mantiene la proporción.
    contexto.resize({ width: ANCHO_MAXIMO, height: null });
  }

  const imagen = await contexto.renderAsync();
  const resultado = await imagen.saveAsync({
    format: SaveFormat.JPEG,
    compress: CALIDAD_JPEG,
    base64: true,
  });

  if (typeof resultado.base64 !== 'string' || !resultado.base64.length) {
    throw new Error('No se pudo obtener la imagen JPEG optimizada.');
  }
  const pesoOriginal = foto.fileSize ?? null;
  const pesoOptimizado = pesoDesdeBase64(resultado.base64);

  // Para documentar en DISPOSITIVOS.md el peso antes y después.
  console.log('Comprobante optimizado:', {
    original: `${foto.width}x${foto.height}, ${pesoOriginal} bytes`,
    optimizado: `${resultado.width}x${resultado.height}, ${pesoOptimizado} bytes`,
  });

  return {
    uri: resultado.uri,
    base64: resultado.base64,
    width: resultado.width,
    height: resultado.height,
    pesoOriginal,
    pesoOptimizado,
  };
}
