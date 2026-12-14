import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { API_URL } from './config';

export interface Usuario {
  id: number;
  nombre: string;
  apellidos?: string | null;
  edad?: number | null;
  telefono?: string | null;
  correo: string;
  contacto_emergencia_nombre?: string | null;
  contacto_emergencia_telefono?: string | null;
}

export interface DatosRegistro {
  nombre: string;
  apellidos?: string | null;
  edad?: number | null;
  telefono?: string | null;
  correo: string;
  password: string;
  contacto_emergencia_nombre?: string | null;
  contacto_emergencia_telefono?: string | null;
}

interface TokenRespuesta {
  access_token: string;
  token_type: string;
  usuario: Usuario;
}

const CLAVE_TOKEN = 'ayudavision_token';
const CLAVE_USUARIO = 'ayudavision_usuario';

/** Maneja la sesión: registro, inicio y cierre de sesión. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private _usuario = signal<Usuario | null>(leer<Usuario>(CLAVE_USUARIO));
  readonly usuario = this._usuario.asReadonly();
  readonly logueado = computed(() => this._usuario() !== null && this.token !== null);

  get token(): string | null {
    return guardado()?.getItem(CLAVE_TOKEN) ?? null;
  }

  registrar(datos: DatosRegistro): Observable<TokenRespuesta> {
    return this.http
      .post<TokenRespuesta>(`${API_URL}/api/v1/auth/registro`, datos)
      .pipe(tap((r) => this.guardarSesion(r)));
  }

  iniciarSesion(correo: string, password: string): Observable<TokenRespuesta> {
    return this.http
      .post<TokenRespuesta>(`${API_URL}/api/v1/auth/login`, { correo, password })
      .pipe(tap((r) => this.guardarSesion(r)));
  }

  /** Vuelve a pedir los datos del usuario al servidor (por ejemplo, en el perfil). */
  actualizarPerfil(): Observable<Usuario> {
    return this.http.get<Usuario>(`${API_URL}/api/v1/auth/me`).pipe(
      tap((u) => {
        this._usuario.set(u);
        guardado()?.setItem(CLAVE_USUARIO, JSON.stringify(u));
      })
    );
  }

  cerrarSesion(): void {
    guardado()?.removeItem(CLAVE_TOKEN);
    guardado()?.removeItem(CLAVE_USUARIO);
    this._usuario.set(null);
    this.router.navigate(['/']);
  }

  private guardarSesion(r: TokenRespuesta): void {
    guardado()?.setItem(CLAVE_TOKEN, r.access_token);
    guardado()?.setItem(CLAVE_USUARIO, JSON.stringify(r.usuario));
    this._usuario.set(r.usuario);
  }
}

/** Convierte un error del servidor en un mensaje claro para el usuario. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'No hay conexión con el servidor. Revisa que el backend esté encendido.';
    }
    const detalle = error.error?.detail;
    if (typeof detalle === 'string') return detalle;
    if (Array.isArray(detalle) && detalle.length) {
      return 'Revisa los datos: ' + detalle.map((d: any) => d.loc?.at(-1)).join(', ');
    }
  }
  return 'Ocurrió un error inesperado. Inténtalo de nuevo.';
}

function guardado(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function leer<T>(clave: string): T | null {
  try {
    const texto = guardado()?.getItem(clave);
    return texto ? (JSON.parse(texto) as T) : null;
  } catch {
    return null;
  }
}
