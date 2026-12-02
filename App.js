import { StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { ExpensesProvider, useExpenses } from './src/context/ExpensesContext';
import NavegadorPrincipal from './src/navigation/NavegadorPrincipal';
import AvisoSinConexion from './src/components/AvisoSinConexion';
import PantallaCarga from './src/components/PantallaCarga';
import PantallaError from './src/components/PantallaError';

// Este componente está dentro del Provider,
// por eso puede consultar el estado de la carga.
function ContenidoApp() {
  const { isLoaded, errorCarga, reintentarCarga } = useExpenses();

  // Revisamos primero si hubo un error de lectura.
  if (errorCarga) {
    return <PantallaError onReintentar={reintentarCarga} />;
  }

  // Mientras se recuperan los datos, mostramos la carga.
  if (!isLoaded) {
    return <PantallaCarga />;
  }

  // Cuando terminó la carga, mostramos la navegación habitual.
  return (
    <View style={styles.raiz}>
      <NavigationContainer>
        <StatusBar style="dark" />
        <NavegadorPrincipal />
      </NavigationContainer>

      {/* Se muestra encima de todo solo cuando no hay conexión. */}
      <AvisoSinConexion />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ExpensesProvider>
        <ContenidoApp />
      </ExpensesProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
});
