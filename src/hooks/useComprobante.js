import { useState } from 'react';
import { Alert, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { optimizarImagen } from '../services/imagenes';

// Encapsula la cámara, la galería, los permisos y la optimización
// del comprobante, para que la pantalla no use expo-image-picker.
export function useComprobante() {
  // { uri, base64, width, height, pesoOriginal, pesoOptimizado, origen }
  // origen: 'camara' o 'galeria'. null si no hay comprobante.
  const [comprobante, setComprobante] = useState(null);
  const [procesando, setProcesando] = useState(false);

  // Si la persona canceló, se conserva el comprobante anterior.
  const procesarResultado = async (resultado, origen) => {
    if (resultado.canceled) return;

    setProcesando(true);
    try {
      const optimizada = await optimizarImagen(resultado.assets[0]);
      setComprobante({ ...optimizada, origen });
    } catch (error) {
      console.error('Error al optimizar el comprobante:', error);
      Alert.alert('Error', 'No se pudo procesar la imagen. Probá de nuevo.');
    } finally {
      setProcesando(false);
    }
  };

  const abrirCamara = async () => {
    try {
      const resultado = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] });
      await procesarResultado(resultado, 'camara');
    } catch (error) {
      console.error('Error al abrir la cámara:', error);
      Alert.alert('Cámara no disponible', 'No se pudo abrir la cámara. Podés elegir el comprobante desde la galería.');
    }
  };

  // No pide permiso: el selector del sistema solo devuelve la imagen elegida.
  const elegirDeGaleria = async () => {
    try {
      const resultado = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      await procesarResultado(resultado, 'galeria');
    } catch (error) {
      console.error('Error al abrir la galería:', error);
      Alert.alert('Error', 'No se pudo abrir la galería.');
    }
  };

  // Degradación elegante: sin cámara se puede seguir con la galería.
  const avisarPermisoRechazado = () => {
    Alert.alert(
      'Sin acceso a la cámara',
      'No diste permiso para usar la cámara. Podés elegir el comprobante desde la galería o habilitar la cámara en los ajustes del teléfono.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Abrir ajustes', onPress: () => Linking.openSettings() },
        { text: 'Elegir de la galería', onPress: elegirDeGaleria },
      ]
    );
  };

  // Permiso just-in-time, con un mensaje propio antes del diálogo del sistema.
  const fotografiar = async () => {
    const permiso = await ImagePicker.getCameraPermissionsAsync();

    if (permiso.granted) {
      await abrirCamara();
      return;
    }

    if (!permiso.canAskAgain) {
      avisarPermisoRechazado();
      return;
    }

    Alert.alert(
      'Fotografiar el comprobante',
      'ExpenseTracker necesita acceso a la cámara para sacarle una foto al ticket y guardarla junto al gasto. Solo se usa cuando tocás este botón.',
      [
        { text: 'Ahora no', style: 'cancel' },
        {
          text: 'Continuar',
          onPress: async () => {
            const respuesta = await ImagePicker.requestCameraPermissionsAsync();
            if (respuesta.granted) {
              await abrirCamara();
            } else {
              avisarPermisoRechazado();
            }
          },
        },
      ]
    );
  };

  const volverATomar = () =>
    comprobante?.origen === 'galeria' ? elegirDeGaleria() : fotografiar();

  const quitar = () => setComprobante(null);

  return { comprobante, procesando, fotografiar, elegirDeGaleria, volverATomar, quitar };
}
