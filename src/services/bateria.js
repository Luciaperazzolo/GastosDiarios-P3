// Política de batería independiente de React Native: fácil de probar sin teléfono.
export const UMBRAL_BATERIA_BAJA = 90;

export function estadoBateria(nivel) {
  // -1 significa desconocido; 0 es un porcentaje válido, no un error.
  if (!Number.isFinite(nivel) || nivel < 0 || nivel > 1) {
    return { disponible: false, porcentaje: null, baja: false };
  }
  const porcentaje = Math.round(nivel * 100);
  return { disponible: true, porcentaje, baja: porcentaje <= UMBRAL_BATERIA_BAJA };
}

// La API se inyecta para no depender de módulos nativos en las pruebas Node.
// Si no hay sensor, falla la lectura o no responde, desactivamos solo esta protección.
export async function leerBateria(obtenerApi, esperaMs = 3000) {
  let temporizador;
  try {
    const consulta = async () => {
      const api = obtenerApi();
      if (!api || !(await api.isAvailableAsync())) return estadoBateria(-1);
      return estadoBateria(await api.getBatteryLevelAsync());
    };
    return await Promise.race([
      consulta(),
      new Promise((resolve) => {
        temporizador = setTimeout(() => resolve(estadoBateria(-1)), esperaMs);
      }),
    ]);
  } catch {
    return estadoBateria(-1);
  } finally {
    clearTimeout(temporizador);
  }
}

// Se consulta de nuevo justo antes de cada intento de subir, no solo al abrir la pantalla.
export async function verificarBateriaParaSubida(consultar) {
  const estado = await consultar();
  if (estado.disponible && estado.baja) {
    throw new Error(
      `Batería baja (${estado.porcentaje}%). No se puede subir el comprobante con ${UMBRAL_BATERIA_BAJA}% o menos. Cargá el dispositivo y reintentá, o guardá el gasto sin comprobante.`
    );
  }
  return estado;
}
