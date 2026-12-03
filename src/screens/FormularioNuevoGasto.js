import { useState } from 'react';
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

// El StackNavigator proporciona el objeto navigation directamente.
export default function FormularioNuevoGasto({ navigation, route }) {
const { expenses, addExpense, updateExpense } = useExpenses();

  // Si llega un id por parámetro, el formulario funciona en modo edición.
  const idEdicion = route.params?.id;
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

  const guardarGasto = () => {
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
      categoria: categoria,
      notas: notas.trim(),
    };

    if (idEdicion) {
      updateExpense(idEdicion, datosGasto);
    } else {
      addExpense(datosGasto);
    }
    navigation.goBack();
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
      />

      <Text style={styles.etiqueta}>Monto</Text>
      <TextInput
        style={styles.campo}
        placeholder="Ej.: 15000"
        value={monto}
        onChangeText={setMonto}
        keyboardType="decimal-pad"
      />

      <Text style={styles.etiqueta}>Notas (opcional)</Text>
      <TextInput
        style={styles.campo}
        placeholder="Ej.: Compra semanal"
        value={notas}
        onChangeText={setNotas}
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
                  onPress={volverATomar}
                  estilo={styles.botonMitad}
                />
                <Boton
                  titulo="Quitar"
                  variante="secundario"
                  onPress={quitar}
                  estilo={styles.botonMitad}
                />
              </View>
            </>
          ) : (
            <>
              <Boton
                titulo="📷 Fotografiar comprobante"
                variante="secundario"
                onPress={fotografiar}
              />
              <Boton
                titulo="Elegir de la galería"
                variante="enlace"
                onPress={elegirDeGaleria}
              />
            </>
          )}
        </View>
      )}

      <Pressable style={styles.botonGuardar} onPress={guardarGasto} accessibilityRole="button">
        <Text style={styles.textoBoton}>
          {idEdicion ? 'Guardar cambios' : 'Guardar'}
        </Text>
      </Pressable>

      <Pressable
        style={styles.botonVolver}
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
  textoBoton: { color: '#FFFFFF', fontSize: 17, fontWeight: 'bold' },
  botonVolver: { marginTop: 12, padding: 14, alignItems: 'center' },
  textoBotonVolver: { color: '#2563EB', fontSize: 16, fontWeight: '600' },
});
