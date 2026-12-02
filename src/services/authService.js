import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { auth } from './firebase';

// Si hay una sesión guardada, se recupera; si no, se crea una anónima.
// Devuelve la función para dejar de escuchar.
export function escucharSesion(alObtenerUid) {
  return onAuthStateChanged(auth, (usuario) => {
    if (usuario) {
      alObtenerUid(usuario.uid);
      return;
    }

    // Los gastos no dependen del usuario, por eso un error
    // de sesión no bloquea la aplicación.
    signInAnonymously(auth).catch((error) => {
      console.error('Error al iniciar sesión anónima:', error);
    });
  });
}
