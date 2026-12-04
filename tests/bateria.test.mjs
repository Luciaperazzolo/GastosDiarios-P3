import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoBateria, leerBateria, verificarBateriaParaSubida } from '../src/services/bateria.js';

const apiConNivel = (nivel) => () => ({
  isAvailableAsync: async () => true,
  getBatteryLevelAsync: async () => nivel,
});
const consulta = (nivel) => () => leerBateria(apiConNivel(nivel));

test('21%, 75% y 100% permiten la subida', async () => {
  for (const nivel of [0.21, 0.75, 1]) {
    const estado = await verificarBateriaParaSubida(consulta(nivel));
    assert.equal(estado.baja, false);
    assert.equal(estado.porcentaje, Math.round(nivel * 100));
  }
});

test('20% inclusive, 19%, 5% y 0% bloquean la subida', async () => {
  for (const nivel of [0.20, 0.19, 0.05, 0]) {
    await assert.rejects(verificarBateriaParaSubida(consulta(nivel)), /Batería baja/);
  }
});

test('el porcentaje redondeado mostrado coincide con la política', () => {
  assert.deepEqual(estadoBateria(0.204), { disponible: true, porcentaje: 20, baja: true });
  assert.deepEqual(estadoBateria(0.206), { disponible: true, porcentaje: 21, baja: false });
});

test('niveles desconocidos o inválidos desactivan la protección', async () => {
  for (const nivel of [-1, NaN, Infinity, 1.1, null, undefined, '0.1']) {
    assert.deepEqual(await verificarBateriaParaSubida(consulta(nivel)), {
      disponible: false, porcentaje: null, baja: false,
    });
  }
});

test('sin API disponible, la app puede continuar', async () => {
  const estado = await verificarBateriaParaSubida(() => leerBateria(() => null));
  assert.equal(estado.disponible, false);
});

test('isAvailableAsync false evita intentar leer el sensor', async () => {
  let lecturas = 0;
  const estado = await leerBateria(() => ({
    isAvailableAsync: async () => false,
    getBatteryLevelAsync: async () => { lecturas++; return 0.05; },
  }));
  assert.equal(lecturas, 0);
  assert.equal(estado.disponible, false);
});

test('error de módulo nativo, disponibilidad o acceso no bloquea la aplicación', async () => {
  for (const obtenerApi of [
    () => { throw new Error('Módulo no disponible'); },
    () => ({ isAvailableAsync: async () => { throw new Error('Error de API'); } }),
    () => ({ isAvailableAsync: async () => true, getBatteryLevelAsync: async () => { throw new Error('Acceso rechazado'); } }),
  ]) {
    const estado = await verificarBateriaParaSubida(() => leerBateria(obtenerApi));
    assert.equal(estado.disponible, false);
  }
});

test('una lectura que no responde no bloquea el formulario', async () => {
  const estado = await leerBateria(() => ({
    isAvailableAsync: async () => true,
    getBatteryLevelAsync: () => new Promise(() => {}),
  }), 10);
  assert.equal(estado.disponible, false);
});

test('cada reintento consulta el nivel nuevamente', async () => {
  let nivel = 0.15;
  let lecturas = 0;
  const consultar = () => leerBateria(() => ({
    isAvailableAsync: async () => true,
    getBatteryLevelAsync: async () => { lecturas++; return nivel; },
  }));
  await assert.rejects(verificarBateriaParaSubida(consultar), /15%/);
  nivel = 0.21;
  assert.equal((await verificarBateriaParaSubida(consultar)).porcentaje, 21);
  nivel = 0.19;
  await assert.rejects(verificarBateriaParaSubida(consultar), /19%/);
  assert.equal(lecturas, 3);
});
