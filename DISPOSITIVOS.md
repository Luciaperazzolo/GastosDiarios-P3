# Dispositivos — Sprint 4: comprobantes asociados a gastos (React Native)

## Flujo de guardado

La pantalla `FormularioNuevoGasto` usa el hook `useComprobante` existente para obtener y optimizar la foto (JPEG, hasta 1200 px de ancho). Al tocar Guardar valida los campos. Si hay una foto, espera `uploadReceipt()` de `src/services/cloudinary.js`, que usa el preset unsigned configurado en `.env`. Durante la subida muestra «Subiendo comprobante…» y bloquea el guardado y la navegación hacia atrás para evitar envíos duplicados. Tras recibir `secure_url`, llama a `addExpense()` del `ExpensesProvider` con `receiptUrl`. El Provider delega la escritura en `gastosService.js`; no sube archivos. Sin imagen se envía `receiptUrl: null`.

Firestore conserva `title`, `amount`, `category`, `notes` y `createdAt` y añade únicamente `receiptUrl` (string HTTPS o null). No se guardan imágenes, base64, rutas locales ni metadatos de la foto. Los documentos anteriores sin ese campo se leen como null; no hay migración destructiva. La edición existente conserva la URL del comprobante (adjuntar/reemplazar durante la edición no pertenece a esta historia). El listado solicita `w_200,q_auto`, el detalle `w_800,q_auto` y al tocar el detalle se abre un visor con la URL original de Cloudinary (la foto optimizada antes de subirla). Las transformaciones no se persisten en Firestore.

## Compatibilidad con Expo Go

El optimizador solicita `base64: true` a `ImageManipulator.saveAsync()` junto con el JPEG comprimido. El hook conserva esos bytes temporalmente en memoria y el servicio envía una data URI JPEG como campo `file` de `FormData`, evitando el descriptor `{ uri, name, type }` que falló en Expo Go y la lectura de `file://` mediante fetch. Cloudinary admite este formato; Firestore sigue recibiendo solamente `receiptUrl`. El tamaño optimizado se calcula a partir de los bytes codificados (sin contar el relleno Base64); si el selector no informa el tamaño original, se registra null. Base64 aumenta el tamaño de la transferencia aproximadamente un tercio respecto del binario; se mantiene la compresión y no se persiste esta representación.

## Conexión y degradación elegante

A diferencia de Firestore, Cloudinary necesita Internet para subir una imagen y no cuenta con una cola offline en esta implementación. Se espera la respuesta de Cloudinary **antes** de crear el gasto. Si NetInfo detecta que no hay conexión, no se intenta la subida; si la conexión se corta o el servidor falla, se captura el error. La petición tiene un límite de 25 segundos, tras el que se cancela y se muestra el aviso. El formulario y la foto permanecen disponibles. La persona puede:

- **Reintentar**: vuelve a intentar la subida con la misma foto y guarda solo tras recibir la URL.
- **Guardar sin comprobante**: registra el gasto con `receiptUrl: null`, sin otra petición a Cloudinary.
- Cambiar o quitar la foto y continuar en el formulario.

Firestore conserva el comportamiento del Sprint 3: `addDoc()` se encola y el formulario se cierra sin esperar la confirmación remota; `onSnapshot()` actualiza la lista. La caché de Firestore de esta versión RN es en memoria, por lo que no se garantiza conservar escrituras pendientes si la app se cierra antes de sincronizar. Para verificar persistencia al reiniciar, primero esperar la sincronización online. Tampoco se garantiza poder visualizar una imagen remota sin Internet: se muestra un indicador alternativo si la imagen no carga.

Si Cloudinary recibe la foto pero se pierde la respuesta, o Firestore rechaza el gasto después de la subida, puede quedar un archivo sin asociar. No se incluye eliminación remota ni limpieza automática (requieren un backend autorizado; no se deben usar secretos en el cliente).

## Validación manual y evidencias (pendiente en dispositivo real)

1. Configurar las variables de Firebase y Cloudinary del equipo en `.env`, sin API Secret ni API Key de Cloudinary. Ejecutar `npm run test:cloudinary` y `npx expo start --clear`.
2. Crear gasto con foto ficticia de cámara/galería. Comprobar vista previa, indicador de subida, botón desactivado, un solo gasto, miniatura, detalle y visor completo. Confirmar imagen en Media Library y documento en Firestore con URL original.
3. Crear gasto sin foto: `receiptUrl: null`. Abrir también uno del Sprint 3 sin ese campo. Editar un gasto con foto y confirmar que la URL no cambió.
4. Con Internet, esperar que el documento aparezca en Firestore, cerrar y reabrir la app. Verificar miniatura y detalle.
5. Con la app abierta y cargada, activar modo avión, elegir una foto y Guardar. Verificar aviso, que no hay gasto nuevo antes de decidir y que se conserva la foto. Recuperar conexión y reintentar; verificar un solo gasto. Repetir offline y elegir Guardar sin comprobante; recuperar conexión sin cerrar la app y confirmar `receiptUrl: null` en Firestore.
6. En el navegador, abrir la URL original y sus variantes insertando `w_200,q_auto/` y `w_800,q_auto/` después de `/upload/`. Verificar que se sirven versiones de distinto ancho y que Firestore solo contiene la URL original.
7. Grabar un video corto o GIF del flujo foto → Guardar → listado → detalle → visor completo. Usar un ticket ficticio porque las URLs son públicas. Guardar evidencia en `capturas/` según el acuerdo del equipo.

No se declara realizada ninguna prueba física ni se incluye evidencia simulada. El equipo debe completar las validaciones con sus cuentas y dispositivo.
