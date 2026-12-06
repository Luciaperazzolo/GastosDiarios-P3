import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { uploadReceipt, getReceiptThumbnail } from '../src/services/cloudinary.js';

const cloudKey = 'EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME';
const presetKey = 'EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET';
const originalCloud = process.env[cloudKey];
const originalPreset = process.env[presetKey];
const originalFetch = globalThis.fetch;
const url = 'https://res.cloudinary.com/demo/image/upload/comprobante.png';
const image = () => new File(['imagen'], 'comprobante.png', { type: 'image/png' });

beforeEach(() => {
  process.env[cloudKey] = 'demo-equipo';
  process.env[presetKey] = 'expense-tracker';
  globalThis.fetch = async () => { throw new Error('No debe realizarse una petición real durante los tests'); };
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const [key, value] of [[cloudKey, originalCloud], [presetKey, originalPreset]]) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('envía POST multipart con archivo y preset y devuelve secure_url', async () => {
  const file = image();
  globalThis.fetch = async (endpoint, options) => {
    assert.equal(endpoint, 'https://api.cloudinary.com/v1_1/demo-equipo/image/upload');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers, undefined);
    assert.ok(options.body instanceof FormData);
    assert.deepEqual([...options.body.keys()], ['file', 'upload_preset']);
    assert.equal(options.body.get('file').name, file.name);
    assert.equal(options.body.get('upload_preset'), 'expense-tracker');
    return Response.json({ secure_url: url });
  };
  assert.equal(await uploadReceipt(file), url);
});

test('envía JPEG optimizado como data URI sin leer file:// ni usar descriptores nativos', async () => {
  let llamadas = 0;
  const base64 = '/9j/2Q==';
  globalThis.fetch = async (endpoint, options) => {
    llamadas++;
    assert.equal(endpoint, 'https://api.cloudinary.com/v1_1/demo-equipo/image/upload');
    assert.equal(options.method, 'POST');
    assert.ok(options.body instanceof FormData);
    assert.equal(options.body.get('file'), `data:image/jpeg;base64,${base64}`);
    assert.equal(options.body.get('upload_preset'), 'expense-tracker');
    return Response.json({ secure_url: url });
  };
  assert.equal(await uploadReceipt({ uri: 'file:///cache/a.jpg', base64 }), url);
  assert.equal(llamadas, 1);
});

test('rechaza una imagen local sin bytes preparados antes de enviar', async () => {
  await assert.rejects(uploadReceipt({ uri: 'file:///cache/a.jpg' }), /Volvé a elegir/);
  await assert.rejects(uploadReceipt({ uri: 'file:///cache/a.jpg', base64: '' }), /Volvé a elegir/);
});

test('rechaza configuración incompleta antes de hacer una petición', async () => {
  delete process.env[cloudKey];
  await assert.rejects(uploadReceipt(image()), /Falta configurar/);
  process.env[cloudKey] = 'demo-equipo';
  process.env[presetKey] = ' ';
  await assert.rejects(uploadReceipt(image()), /Falta configurar/);
});

test('rechaza archivo faltante', async () => {
  await assert.rejects(uploadReceipt(null), /Seleccioná una imagen/);
});

test('lanza error si Cloudinary responde con response.ok false', async () => {
  globalThis.fetch = async () => Response.json({ error: { message: 'Upload preset not found' } }, { status: 400 });
  await assert.rejects(uploadReceipt(image()), /Upload preset not found/);
});

test('maneja una respuesta de error que no es JSON', async () => {
  globalThis.fetch = async () => new Response('Bad Gateway', { status: 502 });
  await assert.rejects(uploadReceipt(image()), /HTTP 502/);
});

test('rechaza respuestas exitosas sin secure_url válida', async () => {
  for (const data of [{}, { secure_url: 'http://example.com/test.png' }]) {
    globalThis.fetch = async () => Response.json(data);
    await assert.rejects(uploadReceipt(image()), /URL segura/);
  }
});

test('propaga un error de red', async () => {
  globalThis.fetch = async () => { throw new Error('Sin conexión'); };
  await assert.rejects(uploadReceipt(image()), /Sin conexión/);
});

test('genera miniatura 200 y detalle 800 sin modificar la URL original', () => {
  const original = 'https://res.cloudinary.com/demo/image/upload/v123/expense-tracker/receipts/a.jpg';
  assert.equal(getReceiptThumbnail(original, 200), 'https://res.cloudinary.com/demo/image/upload/w_200,q_auto/v123/expense-tracker/receipts/a.jpg');
  assert.equal(getReceiptThumbnail(original, 800), 'https://res.cloudinary.com/demo/image/upload/w_800,q_auto/v123/expense-tracker/receipts/a.jpg');
  assert.equal(original, 'https://res.cloudinary.com/demo/image/upload/v123/expense-tracker/receipts/a.jpg');
});

test('no modifica URLs ajenas y tolera gastos antiguos sin comprobante', () => {
  assert.equal(getReceiptThumbnail(undefined, 200), null);
  assert.equal(getReceiptThumbnail(null, 800), null);
  assert.equal(getReceiptThumbnail('', 200), null);
  assert.equal(getReceiptThumbnail('https://example.com/image/upload/a.jpg', 200), 'https://example.com/image/upload/a.jpg');
  assert.equal(getReceiptThumbnail(url, -1), url);
});

test('cancela la petición y rechaza una carga bloqueada a los 25 segundos', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let signal;
  globalThis.fetch = (_, options) => {
    signal = options.signal;
    return new Promise(() => {});
  };
  const pendiente = uploadReceipt(image());
  const rechazo = assert.rejects(pendiente, /tardó demasiado/);
  t.mock.timers.tick(25000);
  await rechazo;
  assert.equal(signal.aborted, true);
});

test('limita también una respuesta cuyo JSON no termina de llegar', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.fetch = async () => ({ ok: true, json: () => new Promise(() => {}) });
  const pendiente = uploadReceipt(image());
  const rechazo = assert.rejects(pendiente, /tardó demasiado/);
  await Promise.resolve();
  t.mock.timers.tick(25000);
  await rechazo;
});
