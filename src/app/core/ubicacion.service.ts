import { Injectable, signal } from '@angular/core';

export interface Posicion {
  lat: number;
  lon: number;
  precision: number; // metros
}

/** Ubicación real del dispositivo (GPS del celular o ubicación del navegador). */
@Injectable({ providedIn: 'root' })
export class UbicacionService {
  readonly posicion = signal<Posicion | null>(null);
  readonly direccion = signal<string>('');
  readonly error = signal<string>('');
  readonly buscando = signal(false);

  private watchId: number | null = null;
  private ultimaConsulta = 0;

  iniciar(): void {
    if (this.watchId !== null) return;
    if (!('geolocation' in navigator)) {
      this.error.set('Este navegador no permite obtener la ubicación.');
      return;
    }
    this.buscando.set(true);
    this.watchId = navigator.geolocation.watchPosition(
      (p) => this.recibir(p),
      (e) => this.fallo(e),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    );
  }

  /** Pide la ubicación una vez más (botón «centrar»). */
  actualizar(): Promise<Posicion | null> {
    if (!('geolocation' in navigator)) return Promise.resolve(null);
    this.buscando.set(true);
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (p) => resolve(this.recibir(p, true)),
        (e) => {
          this.fallo(e);
          resolve(null);
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
      );
    });
  }

  detener(): void {
    if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
  }

  enlaceMapa(p: Posicion): string {
    return `https://www.google.com/maps?q=${p.lat},${p.lon}`;
  }

  private recibir(p: GeolocationPosition, forzar = false): Posicion {
    const pos = { lat: p.coords.latitude, lon: p.coords.longitude, precision: p.coords.accuracy };
    this.posicion.set(pos);
    this.error.set('');
    this.buscando.set(false);
    this.buscarDireccion(pos, forzar);
    return pos;
  }

  private fallo(e: GeolocationPositionError): void {
    this.buscando.set(false);
    this.error.set(
      e.code === e.PERMISSION_DENIED
        ? 'Permiso de ubicación denegado. Actívalo en el navegador.'
        : 'No se pudo obtener la ubicación. Inténtalo de nuevo.'
    );
  }

  /** Convierte coordenadas en una dirección (OpenStreetMap, máx. 1 consulta cada 15 s). */
  private async buscarDireccion(p: Posicion, forzar: boolean): Promise<void> {
    const ahora = Date.now();
    if (!forzar && ahora - this.ultimaConsulta < 15000) return;
    this.ultimaConsulta = ahora;
    try {
      const url =
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=es` +
        `&lat=${p.lat}&lon=${p.lon}`;
      const r = await fetch(url);
      const datos = await r.json();
      const a = datos.address ?? {};
      const calle = [a.road, a.house_number].filter(Boolean).join(' ');
      const zona = a.suburb || a.neighbourhood || a.city_district || '';
      const ciudad = a.city || a.town || a.village || '';
      this.direccion.set([calle, zona, ciudad].filter(Boolean).join(', ') || datos.display_name || '');
    } catch {
      // Sin internet o servicio caído: se muestran solo las coordenadas.
    }
  }
}
