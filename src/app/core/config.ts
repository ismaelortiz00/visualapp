// Dirección del backend (FastAPI). Usa el mismo equipo desde el que se abrió la
// app, así también funciona desde un celular conectado a la misma red.
const host = typeof location !== 'undefined' ? location.hostname : '127.0.0.1';
const seguro = typeof location !== 'undefined' && location.protocol === 'https:';

export const API_URL = `${seguro ? 'https' : 'http'}://${host}:8000`;
export const WS_URL = `${seguro ? 'wss' : 'ws'}://${host}:8000/api/v1/stream`;

// Número de emergencias de Ecuador (ECU 911).
export const NUMERO_EMERGENCIAS = '911';
