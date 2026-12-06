import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ImagenComprobante from '../components/ImagenComprobante';
import { getReceiptThumbnail } from '../services/cloudinary';
import Encabezado from '../components/Encabezado';
import { useExpenses } from '../context/ExpensesContext';
import { RUTAS } from '../navigation/rutas';
import { formatearFecha, formatearMonto } from '../utils/formato';
import EditorComprobante from '../components/EditorComprobante';

// Muestra el detalle de un gasto: recibe solo el id y lo busca en el Context.
export default function PantallaDetalleGasto({ route, navigation }) {

  const { id } = route.params;
  const [verCompleto, setVerCompleto] = useState(false);
    const { expenses, removeExpense } = useExpenses();
    const gasto = expenses.find((item) => item.id === id);

    // Si el gasto no existe (por ejemplo, fue eliminado), se avisa.
    if (!gasto) {
      return (
        <View style={[styles.contenedor, styles.contenido]}>
          <Encabezado titulo="Gasto no encontrado" />
        </View>
      );
    }

  // Pide confirmación antes de borrar; si la persona acepta, vuelve al listado.
  const confirmarEliminacion = () => {
    Alert.alert(
      'Eliminar gasto',
      `¿Querés eliminar "${gasto.descripcion}"? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            navigation.goBack();
            removeExpense(gasto.id);
          },
        },
      ]
    );
  };

  const vistaDetalle = getReceiptThumbnail(gasto.receiptUrl, 800);

  return (
    <ScrollView style={styles.contenedor} contentContainerStyle={styles.contenido}>
      <Encabezado titulo={gasto.descripcion} />
      <Text style={styles.monto}>{formatearMonto(gasto.monto)}</Text>
      <Text style={styles.fecha}>{formatearFecha(gasto.fecha)}</Text>
      <Text style={styles.notas}>{gasto.notas || 'Sin notas adicionales.'}</Text>
      {vistaDetalle && (
        <View style={styles.seccionComprobante}>
          <Text style={styles.tituloComprobante}>Comprobante</Text>
          <Pressable onPress={() => setVerCompleto(true)} accessibilityRole="button" accessibilityLabel="Ver comprobante completo">
            <ImagenComprobante key={vistaDetalle} uri={vistaDetalle} estilo={styles.imagenDetalle} />
            <Text style={styles.enlaceComprobante}>Tocá para ver el comprobante completo</Text>
          </Pressable>
          <Modal visible={verCompleto} animationType="fade" onRequestClose={() => setVerCompleto(false)}>
            <SafeAreaView style={styles.visor}>
              <Pressable style={styles.cerrarVisor} onPress={() => setVerCompleto(false)} accessibilityRole="button">
                <Text style={styles.textoCerrar}>Cerrar ✕</Text>
              </Pressable>
              {verCompleto && (
                <ImagenComprobante key={gasto.receiptUrl} uri={gasto.receiptUrl} estilo={styles.imagenCompleta} completa />
              )}
            </SafeAreaView>
          </Modal>
        </View>
      )}
      {/* Bonus US #6: agregar, cambiar o quitar comprobante */}
      <EditorComprobante gasto={gasto} />
      <Pressable
        style={styles.botonEditar}
        onPress={() => navigation.navigate(RUTAS.FORMULARIO, { id: gasto.id })}
        accessibilityRole="button"
      >
        <Text style={styles.textoEditar}>Editar</Text>
      </Pressable>
      <Pressable
        style={styles.botonEliminar}
        onPress={confirmarEliminacion}
        accessibilityRole="button"
      >
      <Text style={styles.textoEliminar}>Eliminar</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: '#F3F4F6' },
  contenido: { padding: 24, paddingBottom: 40 },
  seccionComprobante: { marginTop: 24, gap: 10 },
  tituloComprobante: { fontSize: 17, fontWeight: '600', color: '#374151' },
  imagenDetalle: { width: '100%', height: 300, backgroundColor: '#E5E7EB', borderRadius: 10 },
  enlaceComprobante: { color: '#2563EB', textAlign: 'center', marginTop: 10, fontWeight: '600' },
  visor: { flex: 1, backgroundColor: '#111827' },
  cerrarVisor: { padding: 16, alignSelf: 'flex-end' },
  textoCerrar: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  imagenCompleta: { flex: 1, width: '100%' },
  monto: { fontSize: 32, fontWeight: 'bold', color: '#2563EB', textAlign: 'center' },
  fecha: { fontSize: 15, color: '#6B7280', textAlign: 'center', marginTop: 12 },
  notas: {
    fontSize: 16,
    color: '#4B5563',
    lineHeight: 24,
    textAlign: 'center',
    marginTop: 16,
  },
    botonEditar: {
    marginTop: 32,
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#2563EB',
  },
  textoEditar: { color: '#FFFFFF', fontSize: 17, fontWeight: 'bold' },
  botonEliminar: {
    marginTop: 12,
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DC2626',
    backgroundColor: '#FFFFFF',
  },
  textoEliminar: { color: '#DC2626', fontSize: 17, fontWeight: 'bold' },
});