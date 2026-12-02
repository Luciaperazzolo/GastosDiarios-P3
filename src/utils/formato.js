// Funciones de formato compartidas por las pantallas.

// Muestra un monto en pesos con separador de miles. Ej.: 1500 -> "$1.500".
export function formatearMonto(monto) {
  return `$${monto.toLocaleString('es-AR')}`;
}

// Suma los montos de una lista de gastos.
export function calcularTotal(gastos) {
  return gastos.reduce((total, gasto) => total + gasto.monto, 0);
}

// Convierte la fecha ISO del gasto a un texto legible en español.
export function formatearFecha(fecha) {
  if (!fecha) return 'Sin fecha';
  const valor = new Date(fecha);
  return Number.isNaN(valor.getTime())
    ? fecha
    : valor.toLocaleDateString('es-AR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
}
