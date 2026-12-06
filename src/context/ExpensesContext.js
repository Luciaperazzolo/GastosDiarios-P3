import { createContext, useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { escucharSesion } from '../services/authService';
import {
  AJUSTES_INICIALES,
  guardarAjustes,
  leerAjustes,
} from '../services/ajustesStorage';
import {
  agregarGasto,
  editarGasto,
  eliminarGasto,
  escucharGastos,
  actualizarComprobante,
} from '../services/gastosService';

// Context que comparte los gastos y ajustes entre las pantallas.
// El Context no habla directamente con Firestore ni con AsyncStorage:
// lo hace a través de los servicios de src/services.
const ExpensesContext = createContext(null);

export function ExpensesProvider({ children }) {
  const [expenses, setExpenses] = useState([]);
  const [settings, setSettings] = useState(AJUSTES_INICIALES);

  // Controlamos por separado la carga de gastos y ajustes.
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [firestoreLoaded, setFirestoreLoaded] = useState(false);

  const [errorCarga, setErrorCarga] = useState(null);
  const [intentoCarga, setIntentoCarga] = useState(0);

  // Identificador del usuario anónimo de Firebase Authentication.
  const [uid, setUid] = useState(null);

  // La hidratación consiste en recuperar los datos guardados
  // al iniciar la aplicación.
  //
  // isLoaded indica que los ajustes de AsyncStorage y los
  // gastos de Firestore terminaron de cargarse sin errores.
  // Mientras sea false, la aplicación debe esperar a que
  // los datos estén disponibles antes de mostrarlos.
  const isLoaded =
    settingsLoaded && firestoreLoaded && !errorCarga;

  // --------------------------------------------------
  // AUTENTICACIÓN ANÓNIMA
  // --------------------------------------------------
  useEffect(() => {
    let activo = true;

    const cancelarSuscripcion = escucharSesion((uidUsuario) => {
      if (activo) setUid(uidUsuario);
    });

    return () => {
      activo = false;
      cancelarSuscripcion();
    };
  }, [intentoCarga]);

  // --------------------------------------------------
  // HIDRATACIÓN DE AJUSTES CON ASYNCSTORAGE
  // --------------------------------------------------
  useEffect(() => {
    let activo = true;

    async function cargarAjustes() {
      try {
        const ajustes = await leerAjustes();

        if (!activo) return;

        setSettings(ajustes);
        setSettingsLoaded(true);
      } catch (error) {
        console.error('Error al cargar ajustes:', error);

        if (activo) {
          setErrorCarga('No se pudieron recuperar los ajustes.');
        }
      }
    }

    cargarAjustes();

    return () => {
      activo = false;
    };
  }, [intentoCarga]);

  // --------------------------------------------------
  // ESCUCHAR LOS GASTOS DESDE FIRESTORE
  // --------------------------------------------------
  useEffect(() => {
    let activo = true;

    // onSnapshot escucha los cambios en tiempo real.
    const cancelarSuscripcion = escucharGastos(
      (gastosActualizados) => {
        if (!activo) return;

        // Actualizamos la lista compartida.
        setExpenses(gastosActualizados);

        // El primer snapshot indica que los gastos están disponibles.
        setFirestoreLoaded(true);
      },

      (error) => {
        console.error('Error al leer Firestore:', error);

        if (activo) {
          setErrorCarga(
            'No se pudieron cargar los gastos desde Firestore.'
          );
        }
      }
    );

    // Dejamos de escuchar cuando el Provider se desmonta.
    return () => {
      activo = false;
      cancelarSuscripcion();
    };
  }, [intentoCarga]);

  // --------------------------------------------------
  // GUARDAR LOS AJUSTES EN ASYNCSTORAGE
  // --------------------------------------------------
  useEffect(() => {
    // Esperamos a que termine la hidratación de los ajustes
    // para evitar sobrescribir los datos guardados en
    // AsyncStorage con los valores iniciales de la aplicación.
    if (!settingsLoaded) return;

    guardarAjustes(settings).catch((error) => {
      console.error('Error al guardar ajustes:', error);

      Alert.alert(
        'Error',
        'No se pudieron guardar los ajustes.'
      );
    });
  }, [settings, settingsLoaded]);

  // --------------------------------------------------
  // AGREGAR UN GASTO EN FIRESTORE
  // --------------------------------------------------
  const addExpense = (data) => {
    // No esperamos la respuesta del servidor para cerrar
    // el formulario, ya que puede no haber conexión.
    agregarGasto(data).catch((error) => {
      console.error('Error al agregar gasto:', error);

      Alert.alert(
        'Error',
        'No se pudo guardar el gasto en Firestore.'
      );
    });
  };

  // --------------------------------------------------
  // ELIMINAR UN GASTO DE FIRESTORE
  // --------------------------------------------------
  const removeExpense = (id) => {
    eliminarGasto(id).catch((error) => {
      console.error('Error al eliminar gasto:', error);

      Alert.alert(
        'Error',
        'No se pudo eliminar el gasto de Firestore.'
      );
    });
  };

  // --------------------------------------------------
  // EDITAR UN GASTO EN FIRESTORE
  // --------------------------------------------------
  const updateExpense = (id, data) => {
    // Igual que al agregar, no esperamos al servidor para
    // poder editar también sin conexión.
    editarGasto(id, data).catch((error) => {
      console.error('Error al editar gasto:', error);

      Alert.alert(
        'Error',
        'No se pudo editar el gasto en Firestore.'
      );
    });
  };

  // --------------------------------------------------
  // ACTUALIZAR LOS AJUSTES
  // --------------------------------------------------
  const updateSettings = (cambios) => {
    setSettings((actuales) => ({
      ...actuales,
      ...cambios,
    }));
  };

  // Permite reintentar si ocurre un error de carga.
  const reintentarCarga = () => {
    setErrorCarga(null);
    setUid(null);
    setSettingsLoaded(false);
    setFirestoreLoaded(false);
    setIntentoCarga((actual) => actual + 1);
  };

  // Bonus US #6, actualizar el comprobante de un gasto existente.
  const updateReceipt = (id, receiptUrl) => {
    return actualizarComprobante(id, receiptUrl);
  };

  // --------------------------------------------------
  // COMPARTIR LOS DATOS CON LAS PANTALLAS
  // --------------------------------------------------
  return (
    <ExpensesContext.Provider
      value={{
        expenses,
        isLoaded,
        addExpense,
        removeExpense,
        updateExpense,
        updateReceipt,
        settings,
        updateSettings,
        errorCarga,
        reintentarCarga,
      }}
    >
      {children}
    </ExpensesContext.Provider>
  );
}

// Hook que permite acceder al Context.
export function useExpenses() {
  const contexto = useContext(ExpensesContext);

  if (!contexto) {
    throw new Error(
      'useExpenses debe usarse dentro de ExpensesProvider'
    );
  }

  return contexto;
}
