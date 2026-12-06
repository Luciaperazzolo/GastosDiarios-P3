import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { uploadReceipt } from '../src/services/cloudinary.js';

const ruta = process.argv[2] || 'assets/icon.png';
const tipos = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.heic': 'image/heic', '.heif': 'image/heif',
};

try {
  const tipo = tipos[extname(ruta).toLowerCase()];
  if (!tipo) throw new Error('Elegí una imagen PNG, JPG, WEBP, GIF, HEIC o HEIF.');
  const archivo = new File([await readFile(ruta)], basename(ruta), { type: tipo });
  const url = await uploadReceipt(archivo);
  console.log('Imagen subida correctamente.');
  console.log('secure_url:', url);
  console.log('Verificá la imagen en Media Library de Cloudinary.');
} catch (error) {
  console.error('Error:', error.message);
  process.exitCode = 1;
}
