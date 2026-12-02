import { Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

// Pantalla que se muestra si falla la carga de los datos.
// onReintentar vuelve a intentar la carga desde el Context.
export default function PantallaError({ onReintentar }) {
  return (
    <SafeAreaView style={styles.estado}>
      <StatusBar style="dark" />

      <Text style={styles.titulo}>
        No pudimos cargar tus datos
      </Text>

      <Text style={styles.mensaje}>
        Tocá Reintentar para volver a intentarlo.
      </Text>

      <Pressable
        style={styles.boton}
        onPress={onReintentar}
        accessibilityRole="button"
      >
        <Text style={styles.textoBoton}>
          Reintentar
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  estado: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },

  titulo: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#1F2937',
    textAlign: 'center',
  },

  mensaje: {
    fontSize: 16,
    color: '#4B5563',
    textAlign: 'center',
  },

  boton: {
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 10,
  },

  textoBoton: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
