import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { API_URL, WS_URL } from '../core/config';

/** Un objeto detectado por YOLO, tal como lo devuelve el backend. */
export interface ObjetoDetectado {
  label: string;
  nombre: string;
  confidence: number;
  box: [number, number, number, number];
  direction: string;
  clock: number;
  distance_m: number | null;
  proximity: 'muy cerca' | 'cerca' | 'lejos';
  hazard: boolean;
  obstacle: boolean;
  priority: number;
}

/** Respuesta del backend por cada imagen analizada. */
export interface Deteccion {
  message: string;
  full_description: string;
  urgency: 'alta' | 'media' | 'baja';
  objects: ObjetoDetectado[];
  image_size: [number, number];
  inference_ms: number;
}

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);

  verificarConexion() {
    return this.http.get<{ status: string; model: string | null; database: string }>(`${API_URL}/health`);
  }

  obtenerEtiquetas() {
    return this.http.get<Record<string, string>>(`${API_URL}/api/v1/labels`);
  }

  conectarStream(): WebSocket {
    return new WebSocket(WS_URL);
  }
}
