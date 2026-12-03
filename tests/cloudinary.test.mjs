import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { uploadReceipt } from '../src/services/cloudinary.js';

const cloudKey = 'EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME';
const presetKey = 'EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET';
const originalCloud = process.env[cloudKey];
const originalPreset = process.env[presetKey];
const originalFetch = globalThis.fetch;
const originalFormData = globalThis.FormData;
const url = 'https://res.cloudinary.com/demo/image/upload/comprobante.png';
const image = () => new File(['imagen'], 'comprobante.png', { type: 'image/png' });

beforeEach(() => {
  process.env[cloudKey] = 'demo-equipo';
  process.env[presetKey] = 'expense-tracker';
  globalThis.fetch = async () => { throw new Error('No debe realizarse una petición real durante los tests'); };
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  globalThis.FormData = originalFormData;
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

test('adapta el asset de React Native a un descriptor multipart', async () => {
  globalThis.FormData = class {
    fields = new Map();
    append(key, value) { this.fields.set(key, value); }
  };
  globalThis.fetch = async (_, { body }) => {
    assert.deepEqual(body.fields.get('file'), {
      uri: 'file:///cache/a.png', name: 'a.png', type: 'image/png',
    });
    assert.equal(body.fields.get('upload_preset'), 'expense-tracker');
    return Response.json({ secure_url: url });
  };
  assert.equal(await uploadReceipt({ uri: 'file:///cache/a.png', type: 'image' }), url);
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
