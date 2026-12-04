import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { leerBateria, verificarBateriaParaSubida } from '../services/bateria';

// Esta historia es para React Native. No interpretamos el 100% fijo de la
// implementación web de Expo SDK 57 como una medición real del dispositivo.
function obtenerApiBateria() {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return null;
  // La lectura captura también errores si el módulo nativo no está disponible.
  return require('expo-battery');
}

export function useBattery(habilitado = true) {
  const enfocada = useIsFocused();
  const [estado, setEstado] = useState(null); // null = consultando por primera vez
  const montado = useRef(false);
  const ultimaConsulta = useRef(0);

  const consultar = useCallback(async () => {
    const id = ++ultimaConsulta.current;
    const resultado = await leerBateria(obtenerApiBateria);
    // Una lectura anterior no puede sobrescribir una más reciente.
    if (montado.current && id === ultimaConsulta.current) setEstado(resultado);
    return resultado;
  }, []);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      ultimaConsulta.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!habilitado || !enfocada) return;
    // Android no emite un evento por cada cambio de porcentaje. Consultamos
    // al entrar, al volver a primer plano y cada 30 s mientras se usa la pantalla.
    consultar();
    const subscripcion = AppState.addEventListener('change', (estadoApp) => {
      if (estadoApp === 'active') consultar();
    });
    const intervalo = setInterval(() => {
      if (AppState.currentState === 'active') consultar();
    }, 30000);
    return () => {
      subscripcion.remove();
      clearInterval(intervalo);
      ultimaConsulta.current += 1;
    };
  }, [habilitado, enfocada, consultar]);

  const comprobarSubida = useCallback(
    () => verificarBateriaParaSubida(consultar),
    [consultar]
  );

  return { estado, comprobarSubida };
}
