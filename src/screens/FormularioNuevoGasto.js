import { useEffect, useRef, useState } from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { useNetInfo } from '@react-native-community/netinfo';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Boton from '../components/Boton';
import Encabezado from '../components/Encabezado';
import { useExpenses } from '../context/ExpensesContext';
import { CATEGORIES, DEFAULT_CATEGORY } from '../data/categories';
import { useComprobante } from '../hooks/useComprobante';
import { useBattery } from '../hooks/useBattery';
import { UMBRAL_BATERIA_BAJA } from '../services/bateria';
import { uploadReceipt } from '../services/cloudinary';

// El StackNavigator proporciona el objeto navigation directamente.
export default function FormularioNuevoGasto({ navigation, route }) {
  const { expenses, addExpense, updateExpense } = useExpenses();
  const { isConnected, isInternetReachable } = useNetInfo();
  const [subiendo, setSubiendo] = useState(false);
  const [verificandoBateria, setVerificandoBateria] = useState(false);
  const [errorSubida, setErrorSubida] = useState(null);
  const [guardado, setGuardado] = useState(false);
  const bloqueoGuardado = useRef(false);
  const activo = useRef(true);

  useEffect(() => {
    activo.current = true;
    return () => { activo.current = false; };
  }, []);

  // Evita cerrar el formulario con el gesto, el encabezado o el botón Atrás
  // mientras se espera a Cloudinary. Se libera antes de volver al listado.
  usePreventRemove(subiendo, () => {
    Alert.alert('Guardando gasto…', 'Esperá a que termine la operación.');
  });

  useEffect(() => {
    if (guardado && !subiendo) navigation.goBack();
  }, [guardado, subiendo, navigation]);

  // Si llega un id por parámetro, el formulario funciona en modo edición.
  const idEdicion = route.params?.id;
  const { estado: bateria, comprobarSubida } = useBattery(!idEdicion);
  const gastoEditado = idEdicion
    ? expenses.find((item) => item.id === idEdicion)
    : null;

  // En modo edición los campos arrancan con los datos del gasto.
  const [nombre, setNombre] = useState(gastoEditado?.descripcion ?? '');
  const [monto, setMonto] = useState(
    gastoEditado ? String(gastoEditado.monto) : ''
  );
  const [categoria, setCategoria] = useState(
    gastoEditado?.categoria ?? DEFAULT_CATEGORY
  );
  const [notas, setNotas] = useState(gastoEditado?.notas ?? '');

  // Foto del comprobante (US #3). La cámara, la galería y los
  // permisos se manejan en el hook, no en la pantalla.
  const {
    comprobante,
    procesando,
    fotografiar,
    elegirDeGaleria,
    volverATomar,
    quitar,
  } = useComprobante();

  // El bloqueo con ref evita dos envíos incluso antes del siguiente render.
  const guardarGasto = async (sinComprobante = false) => {
    if (bloqueoGuardado.current || procesando) return;
    if (!nombre.trim() || !monto.trim()) {
      Alert.alert('Campos incompletos', 'Ingresá el nombre y el monto del gasto.');
      return;
    }
    const montoNumerico = Number(monto.replace(',', '.'));
    if (!Number.isFinite(montoNumerico) || montoNumerico <= 0) {
      Alert.alert('Monto inválido', 'Ingresá un monto numérico mayor que cero.');
      return;
    }

    const datosGasto = {
      descripcion: nombre.trim(),
      monto: montoNumerico,
      categoria,
      notas: notas.trim(),
    };

    bloqueoGuardado.current = true;
    setErrorSubida(null);

    // La edición no cambia el comprobante ya guardado.
    if (idEdicion) {
      updateExpense(idEdicion, datosGasto);
      setGuardado(true);
      return;
    }

    let receiptUrl = null;
    if (comprobante && !sinComprobante) {
      setSubiendo(true);
      setVerificandoBateria(true);
      try {
        // Si la batería es baja, no se llama a Cloudinary ni se crea el gasto.
        // Reintentar pasa por esta misma comprobación; guardar sin foto la omite.
        await comprobarSubida();
        if (!activo.current) return;
        setVerificandoBateria(false);
        if (isConnected === false || isInternetReachable === false) {
          throw new Error('No hay conexión a Internet.');
        }
        // El optimizador entrega JPEG; base64 se usa solo para la subida.
        receiptUrl = await uploadReceipt({
          uri: comprobante.uri,
          base64: comprobante.base64,
        });
      } catch (error) {
        if (activo.current) {
          setErrorSubida(error?.message || 'No se pudo subir el comprobante.');
          setSubiendo(false);
          setVerificandoBateria(false);
          bloqueoGuardado.current = false;
        }
        return; // No se crea ningún gasto hasta que la persona decida.
      }
    }

    if (!activo.current) return;
    // Conservamos el comportamiento offline del Sprint 3: el Provider
    // encola addDoc sin esperar la confirmación remota de Firestore.
    addExpense({ ...datosGasto, receiptUrl });
    setGuardado(true);
    setSubiendo(false);
  };

  const ocupado = subiendo || guardado;
  const cambiarComprobante = (accion) => () => {
    setErrorSubida(null);
    accion();
  };

  return (
    <SafeAreaView edges={['bottom']} style={styles.contenedor}>
      <ScrollView
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled"
      >
       <Encabezado titulo={idEdicion ? 'Editar gasto' : 'Nuevo gasto'} />

      <Text style={styles.etiqueta}>Nombre del gasto</Text>
      <TextInput
        style={styles.campo}
        placeholder="Ej.: Compra en supermercado"
        value={nombre}
        onChangeText={setNombre}
        editable={!ocupado}
      />

      <Text style={styles.etiqueta}>Monto</Text>
      <TextInput
        style={styles.campo}
        placeholder="Ej.: 15000"
        value={monto}
        onChangeText={setMonto}
        editable={!ocupado}
        keyboardType="decimal-pad"
      />

      <Text style={styles.etiqueta}>Notas (opcional)</Text>
      <TextInput
        style={styles.campo}
        placeholder="Ej.: Compra semanal"
        value={notas}
        onChangeText={setNotas}
        editable={!ocupado}
      />

      <Text style={styles.etiqueta}>Categoría</Text>
      <View style={styles.categorias}>
        { CATEGORIES.map(({ nombre: opcion }) => (
          <Pressable
            key={opcion}
            style={[
              styles.botonCategoria,
              categoria === opcion && styles.categoriaSeleccionada,
            ]}
            onPress={() => setCategoria(opcion)}
            disabled={ocupado}
          >
            <Text
              style={[
                styles.textoCategoria,
                categoria === opcion && styles.textoCategoriaSeleccionada,
              ]}
            >
              {opcion}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* El comprobante solo se agrega al crear un gasto. */}
      {!idEdicion && (
        <View style={styles.seccionComprobante}>
          <Text style={styles.etiqueta}>Comprobante (opcional)</Text>

          <View style={[styles.avisoBateria, bateria?.baja && styles.avisoBateriaBaja]} accessibilityLiveRegion="polite">
            <Text style={[styles.tituloBateria, bateria?.baja && styles.textoBateriaBaja]}>
              {bateria === null
                ? 'Batería: comprobando…'
                : bateria.disponible ? `Batería: ${bateria.porcentaje}%` : 'Sensor de batería no disponible'}
            </Text>
            <Text style={[styles.textoBateria, bateria?.baja && styles.textoBateriaBaja]}>
              {bateria === null
                ? 'Se comprobará antes de subir el comprobante.'
                : !bateria.disponible
                  ? 'La protección por batería está desactivada. Podés guardar y subir comprobantes normalmente.'
                  : bateria.baja
                    ? `Batería baja. No se subirán comprobantes con ${UMBRAL_BATERIA_BAJA}% o menos. Podés guardar sin foto o cargar el dispositivo.`
                    : `Subida habilitada por batería (más de ${UMBRAL_BATERIA_BAJA}%).`}
            </Text>
          </View>

          {procesando ? (
            <View style={styles.procesando}>
              <ActivityIndicator color="#2563EB" />
              <Text style={styles.textoProcesando}>Optimizando imagen…</Text>
            </View>
          ) : comprobante ? (
            <>
              <Image
                source={{ uri: comprobante.uri }}
                style={styles.vistaPrevia}
                resizeMode="contain"
                accessibilityLabel="Vista previa del comprobante"
              />
              <View style={styles.filaBotones}>
                <Boton
                  titulo={comprobante.origen === 'galeria' ? 'Elegir otra' : 'Volver a tomar'}
                  variante="secundario"
                  onPress={cambiarComprobante(volverATomar)}
                  disabled={ocupado}
                  estilo={styles.botonMitad}
                />
                <Boton
                  titulo="Quitar"
                  variante="secundario"
                  onPress={cambiarComprobante(quitar)}
                  disabled={ocupado}
                  estilo={styles.botonMitad}
                />
              </View>
            </>
          ) : (
            <>
              <Boton
                titulo="📷 Fotografiar comprobante"
                variante="secundario"
                onPress={cambiarComprobante(fotografiar)}
                disabled={ocupado}
              />
              <Boton
                titulo="Elegir de la galería"
                variante="enlace"
                onPress={cambiarComprobante(elegirDeGaleria)}
                disabled={ocupado}
              />
            </>
          )}
        </View>
      )}

      {errorSubida && !ocupado && (
        <View style={styles.avisoError} accessibilityRole="alert">
          <Text style={styles.tituloError}>No se pudo subir el comprobante</Text>
          <Text style={styles.textoError}>{errorSubida}</Text>
          <Text style={styles.textoError}>Podés reintentar o guardar el gasto sin comprobante.</Text>
          <Boton titulo="Reintentar" variante="secundario" onPress={() => guardarGasto()} disabled={procesando} />
          <Boton titulo="Guardar sin comprobante" variante="enlace" onPress={() => guardarGasto(true)} disabled={procesando} />
        </View>
      )}
      <Pressable
        style={[styles.botonGuardar, (ocupado || procesando) && styles.deshabilitado]}
        onPress={() => guardarGasto()}
        disabled={ocupado || procesando}
        accessibilityRole="button"
        accessibilityState={{ disabled: ocupado || procesando, busy: subiendo }}
      >
        {subiendo ? (
          <View style={styles.filaSubida}>
            <ActivityIndicator color="#FFFFFF" />
            <Text style={styles.textoBoton}>{verificandoBateria ? 'Comprobando batería…' : 'Subiendo comprobante…'}</Text>
          </View>
        ) : (
          <Text style={styles.textoBoton}>{idEdicion ? 'Guardar cambios' : 'Guardar'}</Text>
        )}
      </Pressable>

      <Pressable
        style={[styles.botonVolver, ocupado && styles.deshabilitado]}
        disabled={ocupado}
        onPress={() => navigation.goBack()}
        accessibilityRole="button"
      >
        <Text style={styles.textoBotonVolver}>Volver</Text>
      </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  // El padding y el centrado pasan al contenido del ScrollView.
  contenido: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
  },
  etiqueta: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  campo: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    marginBottom: 20,
  },
  categorias: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 28 },
  botonCategoria: {
    borderWidth: 1,
    borderColor: '#9CA3AF',
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
  },
  categoriaSeleccionada: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  textoCategoria: { color: '#374151', fontSize: 14 },
  textoCategoriaSeleccionada: { color: '#FFFFFF', fontWeight: '600' },
  seccionComprobante: { marginBottom: 28 },
  avisoBateria: { backgroundColor: '#E5E7EB', borderRadius: 10, padding: 12, gap: 4, marginBottom: 12 },
  avisoBateriaBaja: { backgroundColor: '#FEF3C7' },
  tituloBateria: { color: '#374151', fontSize: 14, fontWeight: 'bold' },
  textoBateria: { color: '#374151', fontSize: 13 },
  textoBateriaBaja: { color: '#92400E' },
  procesando: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 16,
  },
  textoProcesando: { color: '#374151', fontSize: 15 },
  vistaPrevia: {
    width: '100%',
    height: 220,
    borderRadius: 10,
    backgroundColor: '#E5E7EB',
    marginBottom: 12,
  },
  filaBotones: { flexDirection: 'row', gap: 12 },
  botonMitad: { flex: 1, width: 'auto' },
  botonGuardar: {
    backgroundColor: '#2563EB',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  deshabilitado: { opacity: 0.6 },
  filaSubida: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avisoError: { backgroundColor: '#FEF2F2', borderRadius: 10, padding: 14, gap: 10, marginBottom: 16 },
  tituloError: { color: '#991B1B', fontSize: 16, fontWeight: 'bold' },
  textoError: { color: '#991B1B', fontSize: 14 },
  textoBoton: { color: '#FFFFFF', fontSize: 17, fontWeight: 'bold' },
  botonVolver: { marginTop: 12, padding: 14, alignItems: 'center' },
  textoBotonVolver: { color: '#2563EB', fontSize: 16, fontWeight: '600' },
});
