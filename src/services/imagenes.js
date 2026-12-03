import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const ANCHO_MAXIMO = 1200;
const CALIDAD_JPEG = 0.6;

// Devuelve el peso en bytes de un archivo local, o null si no se puede leer.
async function obtenerPeso(uri) {
  try {
    const respuesta = await fetch(uri);
    const archivo = await respuesta.blob();
    return archivo.size;
  } catch {
    return null;
  }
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
  });

  const pesoOriginal = foto.fileSize ?? (await obtenerPeso(foto.uri));
  const pesoOptimizado = await obtenerPeso(resultado.uri);

  // Para documentar en DISPOSITIVOS.md el peso antes y después.
  console.log('Comprobante optimizado:', {
    original: `${foto.width}x${foto.height}, ${pesoOriginal} bytes`,
    optimizado: `${resultado.width}x${resultado.height}, ${pesoOptimizado} bytes`,
  });

  return {
    uri: resultado.uri,
    width: resultado.width,
    height: resultado.height,
    pesoOriginal,
    pesoOptimizado,
  };
}
