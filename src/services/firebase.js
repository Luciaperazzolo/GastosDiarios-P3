import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, initializeFirestore } from 'firebase/firestore';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Obtenemos la configuración desde el archivo .env
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

// Inicializamos Firebase una sola vez
const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// Conectamos la aplicación con Cloud Firestore.
// En Android, la conexión por streaming de Firestore (WebChannel)
// fallaba con "transport errored" y la app no recibía los gastos.
// Forzamos long polling, una forma de conexión más compatible
// con React Native. La caché sigue siendo en memoria.
let dbInstancia;

try {
  dbInstancia = initializeFirestore(app, {
    experimentalForceLongPolling: true,
  });
} catch (error) {
  // initializeFirestore falla si ya se inicializó (por ejemplo, al
  // recargar la app en desarrollo): en ese caso se reutiliza.
  dbInstancia = getFirestore(app);
}

export const db = dbInstancia;

// Autenticación de Firebase. La sesión se guarda en AsyncStorage
// para que la misma persona anónima se recupere al reabrir la app.
let authInstancia;

try {
  authInstancia = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (error) {
  // initializeAuth falla si ya se inicializó (por ejemplo, al
  // recargar la app en desarrollo): en ese caso se reutiliza.
  authInstancia = getAuth(app);
}

export const auth = authInstancia;
