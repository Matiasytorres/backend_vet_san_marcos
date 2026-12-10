const test = require('node:test');
const assert = require('node:assert/strict');
const { diasEntre, estadoVacuna, estadosDeVacunas, resumenVacunas } = require('./vacunas');

const HOY = '2026-12-10';

test('diasEntre cuenta días de calendario, incluso cruzando de año', () => {
  assert.equal(diasEntre('2026-12-10', '2026-12-10'), 0);
  assert.equal(diasEntre('2026-12-10', '2027-01-09'), 30);
  assert.equal(diasEntre('2026-12-10', '2026-12-01'), -9);
});

test('estadoVacuna: Vencida, Próxima a vencer y Al día', () => {
  assert.equal(estadoVacuna('2026-12-09', HOY), 'Vencida');
  assert.equal(estadoVacuna('2026-12-10', HOY), 'Próxima a vencer'); // vence hoy
  assert.equal(estadoVacuna('2027-01-09', HOY), 'Próxima a vencer'); // justo 30 días
  assert.equal(estadoVacuna('2027-01-10', HOY), 'Al día'); // 31 días
});

test('estadoVacuna: sin próxima dosis se considera Al día', () => {
  assert.equal(estadoVacuna(null, HOY), 'Al día');
});

test('estadosDeVacunas: una vacuna sola calcula su propio estado', () => {
  const estados = estadosDeVacunas(
    [{ id: 1, nombre: 'Antirrábica', fecha_aplicacion: '2025-09-20', proxima_dosis: '2026-09-20' }],
    HOY
  );
  assert.equal(estados.get(1), 'Vencida');
});

test('estadosDeVacunas: la aplicación anterior queda Reemplazada', () => {
  const estados = estadosDeVacunas(
    [
      { id: 1, nombre: 'Séxtuple canina', fecha_aplicacion: '2025-09-20', proxima_dosis: '2026-09-20' },
      { id: 2, nombre: 'Séxtuple canina', fecha_aplicacion: '2026-11-01', proxima_dosis: '2027-11-01' },
    ],
    HOY
  );
  assert.equal(estados.get(1), 'Reemplazada');
  assert.equal(estados.get(2), 'Al día');
});

test('estadosDeVacunas: ignora mayúsculas, tildes y espacios al comparar nombres', () => {
  const estados = estadosDeVacunas(
    [
      { id: 1, nombre: 'Séxtuple canina', fecha_aplicacion: '2025-09-20', proxima_dosis: '2026-09-20' },
      { id: 2, nombre: '  sextuple CANINA ', fecha_aplicacion: '2026-11-01', proxima_dosis: null },
    ],
    HOY
  );
  assert.equal(estados.get(1), 'Reemplazada');
  assert.equal(estados.get(2), 'Al día');
});

test('estadosDeVacunas: vacunas con distinto nombre no se reemplazan entre sí', () => {
  const estados = estadosDeVacunas(
    [
      { id: 1, nombre: 'Antirrábica', fecha_aplicacion: '2025-09-20', proxima_dosis: '2026-09-20' },
      { id: 2, nombre: 'Bordetella', fecha_aplicacion: '2026-11-01', proxima_dosis: '2026-12-25' },
    ],
    HOY
  );
  assert.equal(estados.get(1), 'Vencida');
  assert.equal(estados.get(2), 'Próxima a vencer');
});

test('estadosDeVacunas: con la misma fecha de aplicación gana la de mayor id', () => {
  const estados = estadosDeVacunas(
    [
      { id: 1, nombre: 'Triple felina', fecha_aplicacion: '2026-11-01', proxima_dosis: '2027-11-01' },
      { id: 2, nombre: 'Triple felina', fecha_aplicacion: '2026-11-01', proxima_dosis: '2027-11-01' },
    ],
    HOY
  );
  assert.equal(estados.get(1), 'Reemplazada');
  assert.equal(estados.get(2), 'Al día');
});

test('resumenVacunas cuenta vencidas y por vencer, y no las Reemplazadas', () => {
  const resumen = resumenVacunas([
    { estado: 'Vencida' },
    { estado: 'Próxima a vencer' },
    { estado: 'Reemplazada' },
    { estado: 'Al día' },
  ]);
  assert.deepEqual(resumen, { vencidas: 1, por_vencer: 1 });
});