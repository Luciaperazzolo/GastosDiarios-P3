import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

// Pantalla que se muestra mientras se recuperan los datos (hidratación).
export default function PantallaCarga() {
  return (
    <SafeAreaView style={styles.estado}>
      <StatusBar style="dark" />

      <ActivityIndicator
        size="large"
        color="#2563EB"
      />

      <Text style={styles.mensaje}>
        Cargando datos...
      </Text>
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

  mensaje: {
    fontSize: 16,
    color: '#4B5563',
    textAlign: 'center',
  },
});
