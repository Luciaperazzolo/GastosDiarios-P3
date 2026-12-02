import AsyncStorage from '@react-native-async-storage/async-storage';
import { SETTINGS_STORAGE_KEY } from '../data/storageKeys';

// Valores iniciales de los ajustes.
export const AJUSTES_INICIALES = {
  notificaciones: false,
  modoOscuro: false,
};

// Lee los ajustes guardados en AsyncStorage.
// Conservamos los ajustes válidos y recuperamos los valores
// iniciales cuando faltan, son inválidos o el JSON está dañado.
export async function leerAjustes() {
  const ajustesJSON = await AsyncStorage.getItem(
    SETTINGS_STORAGE_KEY
  );

  let ajustesGuardados = {};

  if (ajustesJSON) {
    try {
      ajustesGuardados = JSON.parse(ajustesJSON) ?? {};
    } catch {
      ajustesGuardados = {};
    }
  }

  return {
    notificaciones:
      typeof ajustesGuardados.notificaciones === 'boolean'
        ? ajustesGuardados.notificaciones
        : AJUSTES_INICIALES.notificaciones,

    modoOscuro:
      typeof ajustesGuardados.modoOscuro === 'boolean'
        ? ajustesGuardados.modoOscuro
        : AJUSTES_INICIALES.modoOscuro,
  };
}

export function guardarAjustes(ajustes) {
  return AsyncStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify(ajustes)
  );
}
