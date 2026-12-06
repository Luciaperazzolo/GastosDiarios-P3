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

## Sensor — batería (React Native)

### Elección y uso

El equipo eligió la capacidad de consultar la batería del dispositivo para evitar
transferir comprobantes con poca carga. No se reduce la calidad de las imágenes:
se conserva exactamente la optimización anterior y la carga a Cloudinary.

Se considera batería baja un porcentaje entero mostrado de **20% o menos**
(nivel de 0 a 1 convertido a porcentaje y redondeado). Con 21% o más se permite
la subida si hay conexión. El umbral es una decisión de implementación, no un
valor impuesto por la consigna. Se aplica también cuando el dispositivo está
cargando hasta que supere el umbral; no se confunde con el modo ahorro de energía.

### Investigación y API utilizada

Se utiliza `expo-battery` (~57.0.3, versión recomendada por la documentación
para Expo SDK 57), incluida en Expo Go. Instalar en la raíz del proyecto:

```sh
npx expo install expo-battery
```

Se utiliza `Battery.isAvailableAsync()` para detectar disponibilidad y
`Battery.getBatteryLevelAsync()` para obtener el nivel (0–1; -1 si se desconoce).
No se necesita solicitar permisos de ejecución de Android o iOS para leer este
nivel. No se añade ningún permiso en `app.json` ni se muestra un diálogo de
permisos. Si el sistema rechaza la lectura o falla el módulo se aplica la misma
degradación que cuando el sensor no está disponible. La cámara conserva sus
permisos y explicaciones just-in-time previos.

Referencias oficiales consultadas:

- Expo SDK 57: https://docs.expo.dev/versions/v57.0.0/sdk/battery/

### Implementación y degradación elegante

`src/hooks/useBattery.js` encapsula el acceso a la API nativa, la consulta
inicial, la actualización al volver a la pantalla o al primer plano y la
actualización cada 30 segundos mientras la pantalla está enfocada y activa.
Android no garantiza notificaciones de todos los cambios de porcentaje. Por eso
se realiza una consulta nueva antes de cada intento de subida. El hook retira
la suscripción de AppState y el intervalo al salir de la pantalla.
`src/services/bateria.js` normaliza las lecturas, define el umbral y verifica si
se permite la subida. El formulario no usa directamente `expo-battery`.

- En Nuevo gasto, debajo de Comprobante (opcional), aparece el porcentaje y
  si la protección permite subir. Con batería baja se muestra un aviso ámbar.
- Guardar con foto comprueba nuevamente la batería antes de llamar a
  `uploadReceipt()`. Si está baja no se hace la petición a Cloudinary ni se
  crea el gasto; se mantienen los campos y la foto. El aviso ofrece Reintentar
  (volver a consultar el nivel) o Guardar sin comprobante (`receiptUrl: null`).
  También se puede quitar la imagen. No se guarda automáticamente sin foto.
- Guardar sin imagen y editar un gasto existente no dependen de la batería.
  No se cancela una subida ya iniciada si el nivel cambia durante ella.
- Cuando el sensor no está disponible, devuelve un valor inválido o falla,
  se informa que la protección está desactivada. La persona puede seguir
  guardando y subiendo comprobantes con conexión. La lectura tiene un límite
  de 3 segundos, independiente de los 25 segundos de la subida a Cloudinary.
- No se persiste el nivel de batería ni se envía a Firebase o Cloudinary.
  Se conserva el manejo offline y el modelo de gastos del Sprint 4.

### Compatibilidad

La compatibilidad de las plataformas se describe según las capacidades de
`expo-battery`. Las pruebas automatizadas verifican la lógica con lecturas
simuladas, sin depender del hardware.

| Dispositivo / entorno | Compatibilidad según la API |
| --- | --- |
| Android físico con Expo Go SDK 57 | Lectura del nivel de batería y bloqueo de subida |
| iOS físico con Expo Go SDK 57 | Lectura del nivel de batería y bloqueo de subida |
| Emulador Android | Lectura del nivel simulado por el emulador |
| Simulador iOS | Sensor no disponible; la aplicación mantiene su funcionamiento normal |

### Pruebas automatizadas

El comando `npm run test:bateria` ejecuta las nueve pruebas de la lógica del
sensor. Se comprueba la normalización del nivel de batería, el umbral del 20%,
la disponibilidad del sensor, los errores de lectura y el comportamiento al
consultar nuevamente el nivel antes de una subida.

| Conjunto de pruebas | Resultado en el entorno de desarrollo |
| --- | --- |
| Sensor de batería | 9 de 9 aprobadas |
| Servicio de Cloudinary | 13 de 13 aprobadas |
| Total | 22 de 22 aprobadas |

### Comportamiento del sensor

| Situación | Comportamiento implementado |
| --- | --- |
| Batería superior al 20% y conexión disponible | Permite subir el comprobante y guardar el gasto |
| Batería del 20% o menos | Bloquea la subida y muestra el aviso de batería baja |
| Reintento con batería baja | Conserva el bloqueo, los datos y la imagen seleccionada |
| Reintento con batería superior al 20% | Permite la subida si hay conexión |
| Guardar sin comprobante | Guarda el gasto con `receiptUrl: null`, independientemente de la batería |
| Edición de un gasto existente | Conserva el comprobante anterior y permite modificar los datos |
| Sensor no disponible o lectura rechazada | Desactiva la protección por batería e informa a la persona usuaria |
| Sin conexión a Internet | Mantiene el manejo de errores de conexión de Cloudinary |

## Bonus — User Story #6: Cambiar o quitar un comprobante

### Funcionalidad implementada

Implementamos la posibilidad de agregar, reemplazar o quitar el comprobante de un gasto que ya estaba guardado.

Desde la pantalla de detalle, la persona usuaria puede abrir el editor de comprobantes, seleccionar una nueva imagen desde la cámara o la galería y guardarla en Cloudinary.

La nueva URL se actualiza en Firestore mediante `updateReceipt()`, sin modificar el monto, la categoría, las notas ni la fecha del gasto.

También se puede quitar el comprobante, estableciendo `receiptUrl: null`, sin eliminar el gasto.

### Pruebas realizadas

Se realizaron tres pruebas en la aplicación:

1. **Reemplazar comprobante:** se seleccionó una imagen nueva y se comprobó que reemplazó a la anterior.
2. **Quitar comprobante:** se quitó la imagen y se comprobó que el gasto continuó existiendo.
3. **Agregar comprobante:** se agregó una imagen a un gasto que no tenía comprobante y se verificó que funcionó correctamente.

**Resultado:** las tres pruebas funcionaron correctamente.

### Limitación

Al reemplazar o quitar un comprobante, se actualiza su asociación en Firestore, pero la imagen anterior no se elimina automáticamente de Cloudinary.

### Evidencias
1. **Reemplazar comprobante:**
![alt text](<Gasto sin conexión resaltado en rojo.png>)
![alt text](<Comprobante resaltado en rojo.png>)
![alt text](<Editar comprobante con nueva foto.png>)
![alt text](<Confirmación de comprobante actualizado.png>)

2. **Quitar comprobante:** 
![alt text](<Inicio de prueba_ quitar comprobante.png>)
![alt text](<Quitar comprobante actual.png>)
![alt text](<Anotación para quitar comprobante.png>)
![alt text](<Confirmación de comprobante eliminado.png>)
![alt text](<Comprobante eliminado correctamente.png>)

3. **Agregar comprobante:**
![alt text](<Anotación del gasto seleccionado.png>)
![alt text](<Detalle del gasto_ agregar comprobante.png>)
![alt text](<Elegir de la galería.png>)
![alt text](<Editar comprobante con guía visual.png>)
![alt text](<Confirmación de comprobante actualizado..png>)
![alt text](<Listado de gastos con comprobante destacado.png>)