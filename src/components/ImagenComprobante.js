import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// El componente se monta de nuevo al cambiar la URL (key en las pantallas).
// Si no se puede descargar la imagen, el gasto sigue siendo visible.
export default function ImagenComprobante({ uri, estilo, miniatura = false, completa = false }) {
  const [error, setError] = useState(false);
  if (error) {
    return (
      <View style={[estilo, styles.fallback]} accessibilityLabel="Comprobante no disponible">
        <Ionicons name="attach" size={miniatura ? 22 : 32} color="#6B7280" />
        {!miniatura && <Text style={styles.aviso}>No se pudo cargar la imagen. Revisá tu conexión.</Text>}
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={estilo}
      resizeMode={miniatura ? 'cover' : 'contain'}
      onError={() => setError(true)}
      accessibilityLabel={completa ? 'Comprobante completo' : miniatura ? 'Miniatura del comprobante' : 'Comprobante del gasto'}
    />
  );
}

const styles = StyleSheet.create({
  fallback: { backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center', gap: 8 },
  aviso: { color: '#4B5563', textAlign: 'center', paddingHorizontal: 12 },
});
