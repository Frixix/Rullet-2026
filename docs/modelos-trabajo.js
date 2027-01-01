// Corre los modelos aparte para que la pantalla no se congele
import { MODELOS } from './modelos.js';

self.onmessage = ({ data: { filas, cilindro } }) => {
  try {
    MODELOS.forEach(([id, , entrenar]) => self.postMessage({ id, resultado: entrenar(filas, cilindro) }));
    self.postMessage({ listo: true });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
