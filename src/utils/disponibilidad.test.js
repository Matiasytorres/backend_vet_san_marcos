const test = require('node:test');
const assert = require('node:assert/strict');
const { nivelDeDisponibilidad, calcularDisponibilidad, NIVELES } = require('./disponibilidad');
const { capacidadDelDia, sumarDias } = require('./horario');

// Lunes 2030-03-04, 08:00 (Chile)
const AHORA = { fecha: '2030-03-04', hora: '08:00' };

test('capacidadDelDia: 20 bloques de lunes a viernes, 10 el sábado y 0 el domingo', () => {
  assert.equal(capacidadDelDia('2030-03-04'), 20); // lunes
  assert.equal(capacidadDelDia('2030-03-09'), 10); // sábado
  assert.equal(capacidadDelDia('2030-03-10'), 0); // domingo
});

test('sumarDias cruza fin de mes y año', () => {
  assert.equal(sumarDias('2030-02-27', 3), '2030-03-02');
  assert.equal(sumarDias('2030-12-30', 3), '2031-01-02');
});

test('nivelDeDisponibilidad según la proporción de bloques libres', () => {
  assert.equal(nivelDeDisponibilidad(20, 20), NIVELES.NORMAL);
  assert.equal(nivelDeDisponibilidad(10, 20), NIVELES.NORMAL); // justo la mitad
  assert.equal(nivelDeDisponibilidad(9, 20), NIVELES.REDUCIDA);
  assert.equal(nivelDeDisponibilidad(4, 20), NIVELES.REDUCIDA); // justo el 20%
  assert.equal(nivelDeDisponibilidad(3, 20), NIVELES.CRITICA);
  assert.equal(nivelDeDisponibilidad(1, 20), NIVELES.CRITICA);
  assert.equal(nivelDeDisponibilidad(0, 20), NIVELES.SIN_DISPONIBILIDAD);
});

test('nivelDeDisponibilidad: un día cerrado no tiene disponibilidad', () => {
  assert.equal(nivelDeDisponibilidad(0, 0), NIVELES.SIN_DISPONIBILIDAD);
});

test('calcularDisponibilidad devuelve 7 días consecutivos desde hoy', () => {
  const dias = calcularDisponibilidad([], { ahora: AHORA });
  assert.equal(dias.length, 7);
  assert.deepEqual(dias.map((d) => d.fecha), [
    '2030-03-04', '2030-03-05', '2030-03-06', '2030-03-07', '2030-03-08', '2030-03-09', '2030-03-10',
  ]);
  assert.equal(dias[0].nivel, NIVELES.NORMAL);
  assert.equal(dias[5].capacidad, 10); // sábado
  assert.equal(dias[6].nivel, NIVELES.SIN_DISPONIBILIDAD); // domingo cerrado
});

test('calcularDisponibilidad: la agenda llena de un día lo deja Sin disponibilidad', () => {
  const ocupadas = [];
  for (let h = 9; h < 19; h++) {
    for (const m of ['00', '30']) ocupadas.push({ fecha: '2030-03-05', hora: `${String(h).padStart(2, '0')}:${m}:00` });
  }
  const dias = calcularDisponibilidad(ocupadas, { ahora: AHORA });
  assert.equal(dias[1].libres, 0);
  assert.equal(dias[1].nivel, NIVELES.SIN_DISPONIBILIDAD);
  assert.equal(dias[2].nivel, NIVELES.NORMAL); // el día siguiente no se afecta
});

test('calcularDisponibilidad: pocas horas libres dejan el día en Crítica', () => {
  const ocupadas = [];
  for (let h = 9; h < 19; h++) {
    for (const m of ['00', '30']) {
      if (h === 9) continue; // quedan libres 09:00 y 09:30 (2 de 20 = 10%)
      ocupadas.push({ fecha: '2030-03-06', hora: `${String(h).padStart(2, '0')}:${m}` });
    }
  }
  const dias = calcularDisponibilidad(ocupadas, { ahora: AHORA });
  assert.equal(dias[2].libres, 2);
  assert.equal(dias[2].nivel, NIVELES.CRITICA);
});

test('calcularDisponibilidad: hoy no cuenta las horas que ya pasaron', () => {
  // A las 15:00 de un lunes quedan 7 bloques libres (15:30 a 18:30) de 20 = 35%
  const dias = calcularDisponibilidad([], { ahora: { fecha: '2030-03-04', hora: '15:00' } });
  assert.equal(dias[0].libres, 7);
  assert.equal(dias[0].nivel, NIVELES.REDUCIDA);
});

test('calcularDisponibilidad: una hora ocupada por una propuesta también resta', () => {
  const dias = calcularDisponibilidad([{ fecha: '2030-03-05', hora: '10:00:00' }], { ahora: AHORA });
  assert.equal(dias[1].libres, 19);
});
