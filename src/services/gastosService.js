import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from './firebase';

// Colección de Firestore compartida con la PWA.
// Usamos la misma colección en ambas apps para que los gastos
// se sincronicen entre ellas (US #5). Ver PERSISTENCIA.md, 11.3.
const COLECCION_GASTOS = 'expenses';
const gastosRef = collection(db, COLECCION_GASTOS);

// Solo se persiste una URL HTTPS, nunca una imagen local o base64.
function normalizarReceiptUrl(valor) {
  return typeof valor === 'string' && valor.trim().startsWith('https://')
    ? valor.trim()
    : null;
}

// Convertimos un documento de Firestore a los nombres
// que ya utilizan nuestras pantallas.
function convertirDocumento(documento) {
  const datos = documento.data({
    serverTimestamps: 'estimate',
  });

  const fechaFirestore = datos.createdAt?.toDate?.();

  return {
    id: documento.id,
    descripcion: datos.title ?? '',
    monto: datos.amount ?? 0,
    categoria: datos.category ?? 'Otros',
    notas: datos.notes ?? '',
    receiptUrl: normalizarReceiptUrl(datos.receiptUrl),
    fecha:
      fechaFirestore instanceof Date &&
      !Number.isNaN(fechaFirestore.getTime())
        ? fechaFirestore.toISOString()
        : '',
  };
}

// Escucha los gastos en tiempo real con onSnapshot, ordenados
// desde el más reciente. Devuelve la función para dejar de escuchar.
export function escucharGastos(alRecibirGastos, alFallar) {
  const consultaGastos = query(
    gastosRef,
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(
    consultaGastos,
    (snapshot) => alRecibirGastos(snapshot.docs.map(convertirDocumento)),
    alFallar
  );
}

// Firestore genera el ID automáticamente.
export function agregarGasto(data) {
  return addDoc(gastosRef, {
    title: data.descripcion,
    amount: data.monto,
    category: data.categoria,
    notes: data.notas ?? '',
    receiptUrl: normalizarReceiptUrl(data.receiptUrl),
    createdAt: serverTimestamp(),
  });
}

// Solo se modifican estos campos: createdAt y receiptUrl no cambian.
export function editarGasto(id, data) {
  return updateDoc(doc(db, COLECCION_GASTOS, id), {
    title: data.descripcion,
    amount: data.monto,
    category: data.categoria,
    notes: data.notas ?? '',
  });
}

export function eliminarGasto(id) {
  return deleteDoc(doc(db, COLECCION_GASTOS, id));
}

//Bonus US #6, actualizar solo el comprobante.
export function actualizarComprobante(id, receiptUrl) {
  if (
    receiptUrl !== null && (typeof receiptUrl !== 'string' || !receiptUrl.trim().startsWith('https://'))
  ) {
    throw new Error('La URL del comprobante debe ser HTTPS o null.');
  }

  return updateDoc(doc(db, COLECCION_GASTOS, id), {
    receiptUrl: normalizarReceiptUrl(receiptUrl),
  });
}
