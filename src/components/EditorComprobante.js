
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNetInfo } from '@react-native-community/netinfo';
import { SafeAreaView } from 'react-native-safe-area-context';
import Boton from './Boton';
import { useExpenses } from '../context/ExpensesContext';
import { useBattery } from '../hooks/useBattery';
import { useComprobante } from '../hooks/useComprobante';
import { uploadReceipt } from '../services/cloudinary';

// Bonus US #6, agregar, reemplazar o desvincular el comprobante de un gasto existente.
// No toca otros campos del gasto ni elimina archivos de Cloudinary.
export default function EditorComprobante({ gasto }) {
  const { updateReceipt } = useExpenses();
  const { isConnected, isInternetReachable } = useNetInfo();
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [etapa, setEtapa] = useState('');
  const [error, setError] = useState('');
  const [urlPendiente, setUrlPendiente] = useState(null);
  const bloqueo = useRef(false);

  const { comprobarSubida, estado: bateria } = useBattery(abierto);

  const {
    comprobante,
    procesando,
    fotografiar,
    elegirDeGaleria,
    quitar,
  } = useComprobante();

  const sinInternet = () =>
    isConnected === false || isInternetReachable === false;

  const cerrar = () => {
    if (bloqueo.current || procesando) return;
    setAbierto(false);
    setError('');
    setUrlPendiente(null);
    quitar();
  };

  const seleccionar = (accion) => () => {
    if (bloqueo.current || procesando) return;
    setError('');
    setUrlPendiente(null);
    accion();
  };

  // Esperamos a Firestore antes de confirmar el cambio.
  // Si la conexión se pierde, una escritura puede quedar pendiente.
  const confirmarCambio = async (receiptUrl) => {
    if (sinInternet()) {
      throw new Error(
        'No hay conexión. Conectate a Internet para modificar el comprobante.'
      );
    }

    let temporizador;

    try {
      await Promise.race([
        updateReceipt(gasto.id, receiptUrl),
        new Promise((_, reject) => {
          temporizador = setTimeout(
            () =>
              reject(
                new Error(
                  'Firestore no confirmó el cambio. Puede estar pendiente de sincronización; revisá el gasto antes de volver a intentarlo.'
                )
              ),
            15000
          );
        }),
      ]);
    } finally {
      clearTimeout(temporizador);
    }
  };

  const guardarFoto = async () => {
    if (bloqueo.current || procesando || !comprobante) return;

    bloqueo.current = true;
    setOcupado(true);
    setError('');

    try {
      let url = urlPendiente;

      if (!url) {
        if (sinInternet()) {
          throw new Error('No hay conexión a Internet.');
        }

        setEtapa('Comprobando batería…');
        await comprobarSubida();

        setEtapa('Subiendo comprobante…');

        url = await uploadReceipt({
          uri: comprobante.uri,
          base64: comprobante.base64,
        });

        setUrlPendiente(url);
      }

      setEtapa('Actualizando gasto…');
      await confirmarCambio(url);

      setAbierto(false);
      setUrlPendiente(null);
      quitar();

      Alert.alert(
        'Comprobante actualizado',
        'La imagen ya está asociada al gasto.'
      );
    } catch (e) {
      setError(
        e?.message || 'No se pudo actualizar el comprobante.'
      );
    } finally {
      bloqueo.current = false;
      setOcupado(false);
      setEtapa('');
    }
  };

  const confirmarQuitar = () => {
    if (bloqueo.current || procesando) return;

    Alert.alert(
      'Quitar comprobante',
      'El gasto quedará sin comprobante. La imagen no se borrará de Cloudinary.',
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Quitar',
          style: 'destructive',
          onPress: async () => {
            if (bloqueo.current) return;

            bloqueo.current = true;
            setOcupado(true);
            setError('');
            setEtapa('Quitando comprobante…');

            try {
              await confirmarCambio(null);

              setAbierto(false);
              setUrlPendiente(null);
              quitar();

              Alert.alert(
                'Listo',
                'El gasto quedó sin comprobante.'
              );
            } catch (e) {
              setError(
                e?.message || 'No se pudo quitar el comprobante.'
              );
            } finally {
              bloqueo.current = false;
              setOcupado(false);
              setEtapa('');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.contenedor}>
      <Boton
        titulo={
          gasto.receiptUrl
            ? 'Cambiar o quitar comprobante'
            : 'Agregar comprobante'
        }
        variante="secundario"
        onPress={() => setAbierto(true)}
      />

      <Modal
        visible={abierto}
        animationType="slide"
        onRequestClose={cerrar}
      >
        <SafeAreaView style={styles.modal}>
          <ScrollView
            contentContainerStyle={styles.contenido}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.titulo}>
              Editar comprobante
            </Text>

            <Text style={styles.ayuda}>
              Elegí una foto nueva para reemplazar la anterior,
              o quitá el comprobante de este gasto.
            </Text>

            {bateria?.disponible && (
              <Text style={styles.bateria}>
                Batería: {bateria.porcentaje}%
                {bateria.baja
                  ? ' — subida bloqueada por batería baja'
                  : ''}
              </Text>
            )}

            {procesando ? (
              <View style={styles.procesando}>
                <ActivityIndicator color="#2563EB" />
                <Text>Optimizando imagen…</Text>
              </View>
            ) : comprobante ? (
              <>
                <Image
                  source={{ uri: comprobante.uri }}
                  style={styles.previa}
                  resizeMode="contain"
                />

                <Text style={styles.ayuda}>
                  Esta imagen se guardará cuando toques
                  «Guardar nueva foto».
                </Text>

                <Boton
                  titulo="Descartar foto seleccionada"
                  variante="enlace"
                  onPress={seleccionar(quitar)}
                  disabled={ocupado}
                />
              </>
            ) : null}

            <Boton
              titulo="📷 Fotografiar comprobante"
              variante="secundario"
              onPress={seleccionar(fotografiar)}
              disabled={ocupado || procesando}
            />

            <Boton
              titulo="Elegir de la galería"
              variante="secundario"
              onPress={seleccionar(elegirDeGaleria)}
              disabled={ocupado || procesando}
            />

            {error ? (
              <Text
                accessibilityRole="alert"
                style={styles.error}
              >
                {error}
              </Text>
            ) : null}

            {ocupado ? (
              <View style={styles.procesando}>
                <ActivityIndicator color="#2563EB" />
                <Text style={styles.etapa}>{etapa}</Text>
              </View>
            ) : (
              <Boton
                titulo="Guardar nueva foto"
                onPress={guardarFoto}
                disabled={!comprobante || procesando}
              />
            )}

            {gasto.receiptUrl ? (
              <Pressable
                style={[
                  styles.quitar,
                  (ocupado || procesando) &&
                    styles.deshabilitado,
                ]}
                onPress={confirmarQuitar}
                disabled={ocupado || procesando}
                accessibilityRole="button"
              >
                <Text style={styles.textoQuitar}>
                  Quitar comprobante actual
                </Text>
              </Pressable>
            ) : null}

            <Boton
              titulo="Cancelar y volver al detalle"
              variante="enlace"
              onPress={cerrar}
              disabled={ocupado || procesando}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    marginTop: 18,
  },

  modal: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },

  contenido: {
    padding: 24,
    paddingBottom: 48,
    gap: 12,
  },

  titulo: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    textAlign: 'center',
  },

  ayuda: {
    fontSize: 14,
    color: '#4B5563',
    lineHeight: 21,
    textAlign: 'center',
  },

  bateria: {
    color: '#374151',
    padding: 12,
    backgroundColor: '#E5E7EB',
    borderRadius: 10,
  },

  previa: {
    width: '100%',
    height: 230,
    backgroundColor: '#E5E7EB',
    borderRadius: 10,
  },

  procesando: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },

  etapa: {
    color: '#374151',
    fontWeight: '600',
  },

  error: {
    color: '#991B1B',
    backgroundColor: '#FEF2F2',
    padding: 12,
    borderRadius: 10,
  },

  quitar: {
    borderColor: '#DC2626',
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    padding: 14,
  },

  textoQuitar: {
    color: '#B91C1C',
    fontWeight: '600',
  },

  deshabilitado: {
    opacity: 0.5,
  },
});
