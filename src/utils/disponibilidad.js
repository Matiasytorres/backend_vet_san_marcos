const {
  ahoraEnChile, capacidadDelDia, horasDelDia, sumarDias,
} = require('./horario');

const DIAS_DISPONIBILIDAD = 7;

const NIVELES = {
  NORMAL: 'Normal',
  REDUCIDA: 'Reducida',
  CRITICA: 'Crítica',
  SIN_DISPONIBILIDAD: 'Sin disponibilidad',
};

// Umbrales sobre la proporción de bloques libres del día
const UMBRAL_NORMAL = 0.5; // desde la mitad de los bloques libres
const UMBRAL_REDUCIDA = 0.2; // desde el 20%; por debajo (pero con algún bloque libre) es Crítica

// Nivel según cuántos bloques libres quedan respecto de los que tiene el día.
// Capacidad 0 (día en que la clínica cierra) o ningún bloque libre -> Sin disponibilidad.
function nivelDeDisponibilidad(libres, capacidad) {
  if (!capacidad || libres <= 0) return NIVELES.SIN_DISPONIBILIDAD;
  const proporcion = libres / capacidad;
  if (proporcion >= UMBRAL_NORMAL) return NIVELES.NORMAL;
  if (proporcion >= UMBRAL_REDUCIDA) return NIVELES.REDUCIDA;
  return NIVELES.CRITICA;
}

// Disponibilidad de los próximos días, empezando por hoy.
// ocupadas: [{ fecha, hora }] (lo que devuelve listarOcupadas)
// ahora: { fecha, hora } en Chile (se puede inyectar para probar)
// Cuenta solo los bloques del horario normal; las urgencias (que se atienden a cualquier hora) no se reflejan aquí.
function calcularDisponibilidad(ocupadas, { dias = DIAS_DISPONIBILIDAD, ahora = ahoraEnChile() } = {}) {
  return Array.from({ length: dias }, (_, i) => {
    const fecha = sumarDias(ahora.fecha, i);
    const capacidad = capacidadDelDia(fecha);
    const libres = horasDelDia(fecha, ocupadas, ahora).filter((h) => !h.deshabilitada).length;
    return { fecha, nivel: nivelDeDisponibilidad(libres, capacidad), libres, capacidad };
  });
}

module.exports = {
  DIAS_DISPONIBILIDAD, NIVELES, nivelDeDisponibilidad, calcularDisponibilidad,
};
