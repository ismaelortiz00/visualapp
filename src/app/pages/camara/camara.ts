import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatRippleModule } from '@angular/material/core';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { Api, Deteccion, ObjetoDetectado } from '../../services/api';
import { AuthService } from '../../core/auth.service';
import { hablar } from '../../core/voz';
import { SosDialog } from '../../shared/sos-dialog/sos-dialog';

type EstadoConexion = 'conectando' | 'conectado' | 'desconectado' | 'error';

@Component({
  selector: 'app-camara',
  imports: [
    DecimalPipe,
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatChipsModule,
    MatDialogModule,
    MatIconModule,
    MatMenuModule,
    MatRippleModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  templateUrl: './camara.html',
  styleUrl: './camara.css',
})
export class Camara implements OnInit, OnDestroy {
  private api = inject(Api);
  private auth = inject(AuthService);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);
  readonly router = inject(Router);

  private video = viewChild<ElementRef<HTMLVideoElement>>('videoElement');
  private canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvasElement');

  readonly usuario = this.auth.usuario;

  // Estado de la pantalla (signals: la vista se actualiza sola al cambiar).
  readonly objetosDetectados = signal<ObjetoDetectado[]>([]);
  readonly descripcion = signal('');
  readonly urgencia = signal<'alta' | 'media' | 'baja'>('baja');
  readonly camaraActiva = signal(false);
  readonly estadoCamara = signal('Iniciando cámara...');
  readonly conexion = signal<EstadoConexion>('conectando');
  readonly vozActivada = signal(false);
  readonly modoReloj = signal(false);
  readonly servidorOk = signal<boolean | null>(null);

  readonly textoConexion = computed(() => {
    switch (this.conexion()) {
      case 'conectado': return 'Conectado a YOLO';
      case 'conectando': return 'Conectando...';
      case 'error': return 'Sin conexión con el servidor';
      default: return 'Desconectado';
    }
  });

  private stream: MediaStream | null = null;
  private socket: WebSocket | null = null;
  private intervalo: ReturnType<typeof setInterval> | null = null;
  private reconexion: ReturnType<typeof setTimeout> | null = null;
  private leerSiguienteCompleto = false;
  private destruido = false;

  ngOnInit(): void {
    this.api.verificarConexion().subscribe({
      next: () => this.servidorOk.set(true),
      error: () => {
        this.servidorOk.set(false);
        this.snack.open('No hay conexión con el backend (puerto 8000).', 'Cerrar', { panelClass: 'snack-error' });
      },
    });
    this.activarCamara();
  }

  // ---------- VOZ ----------

  alternarVoz(): void {
    if (this.vozActivada()) {
      this.vozActivada.set(false);
      window.speechSynthesis?.cancel();
      return;
    }
    if (!('speechSynthesis' in window)) {
      this.snack.open('Este navegador no permite la lectura en voz alta.', 'Cerrar');
      return;
    }
    this.vozActivada.set(true);
    hablar('Asistente de voz activado. Te avisaré de los objetos y peligros que encuentre.');
  }

  /** Vuelve a leer la descripción actual aunque ya se haya leído. */
  repetirAviso(): void {
    const texto = this.descripcion() || 'Todavía no se detectan objetos.';
    hablar(texto);
  }

  /** Pide al backend una descripción completa del entorno y la lee. */
  describirEntorno(): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.leerSiguienteCompleto = true;
      this.socket.send(JSON.stringify({ action: 'describir' }));
    } else {
      this.repetirAviso();
    }
  }

  /** Cambia entre «a la derecha» y «a las 3» (modo reloj). */
  alternarModoReloj(): void {
    this.modoReloj.update((v) => !v);
    const estilo = this.modoReloj() ? 'reloj' : 'direccion';
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ style: estilo }));
    }
    hablar(this.modoReloj() ? 'Modo reloj activado.' : 'Modo dirección activado.');
  }

  private procesarDeteccion(r: Deteccion): void {
    this.objetosDetectados.set(r.objects ?? []);
    this.descripcion.set(r.full_description ?? '');
    this.urgencia.set(r.urgency ?? 'baja');

    if (r.urgency === 'alta' && 'vibrate' in navigator) {
      navigator.vibrate?.([200, 100, 200]);
    }

    if (!this.vozActivada()) return;

    if (this.leerSiguienteCompleto) {
      this.leerSiguienteCompleto = false;
      hablar(r.message || r.full_description || 'No se detectan objetos.');
      return;
    }

    // El backend ya decide qué decir y evita repetir: si «message» viene vacío, no hay nada nuevo.
    if (!r.message) return;
    if (r.urgency === 'alta') {
      hablar(r.message, { tono: 1.1 }); // peligro: interrumpe lo que se esté leyendo
    } else if (!window.speechSynthesis.speaking) {
      hablar(r.message, { interrumpir: false });
    }
  }

  // ---------- CÁMARA ----------

  alternarCamara(): void {
    if (this.camaraActiva()) {
      this.detenerCamara();
      hablar('Cámara apagada.');
    } else {
      this.activarCamara();
    }
  }

  async activarCamara(): Promise<void> {
    if (this.camaraActiva()) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.estadoCamara.set('Este navegador no permite usar la cámara (usa https o localhost).');
      return;
    }
    try {
      this.estadoCamara.set('Iniciando cámara...');
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'environment' },
        audio: false,
      });
      this.camaraActiva.set(true);
      this.estadoCamara.set('Cámara activa');

      // Esperar a que Angular muestre el <video>.
      await new Promise((r) => setTimeout(r));
      const video = this.video()?.nativeElement;
      if (!video) return;
      video.srcObject = this.stream;
      // No esperar a play(): en algunos navegadores la promesa tarda o no se resuelve.
      video.play().catch(() => undefined);

      this.conectarWebSocket();
    } catch (error) {
      console.error('ERROR AL ACTIVAR CÁMARA:', error);
      this.camaraActiva.set(false);
      this.estadoCamara.set('No se pudo acceder a la cámara. Revisa el permiso del navegador.');
    }
  }

  detenerCamara(): void {
    this.cerrarConexion();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.camaraActiva.set(false);
    this.estadoCamara.set('Cámara apagada');
    this.objetosDetectados.set([]);
    this.descripcion.set('');
  }

  // ---------- CONEXIÓN CON EL BACKEND ----------

  private conectarWebSocket(): void {
    this.cerrarConexion();
    this.conexion.set('conectando');

    const socket = this.api.conectarStream();
    this.socket = socket;

    socket.onopen = () => {
      this.conexion.set('conectado');
      if (this.modoReloj()) socket.send(JSON.stringify({ style: 'reloj' }));
      this.iniciarEnvioImagenes();
    };

    socket.onmessage = (event) => {
      const respuesta = JSON.parse(event.data);
      if (respuesta.type === 'detection') this.procesarDeteccion(respuesta as Deteccion);
      if (respuesta.type === 'error') console.error('ERROR YOLO:', respuesta.message);
    };

    socket.onerror = () => this.conexion.set('error');

    socket.onclose = () => {
      if (this.socket !== socket) return; // conexión vieja ya reemplazada
      this.detenerEnvio();
      if (this.conexion() !== 'error') this.conexion.set('desconectado');
      // Reintentar solo si la cámara sigue encendida.
      if (this.camaraActiva() && !this.destruido) {
        this.reconexion = setTimeout(() => this.conectarWebSocket(), 3000);
      }
    };
  }

  private iniciarEnvioImagenes(): void {
    this.detenerEnvio();
    this.intervalo = setInterval(() => {
      const video = this.video()?.nativeElement;
      const canvas = this.canvas()?.nativeElement;
      if (!video || !canvas || this.socket?.readyState !== WebSocket.OPEN) return;
      if (video.videoWidth === 0) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(async (blob) => {
        if (blob && this.socket?.readyState === WebSocket.OPEN) {
          this.socket.send(await blob.arrayBuffer());
        }
      }, 'image/jpeg', 0.65);
    }, 500); // 2 imágenes por segundo
  }

  private detenerEnvio(): void {
    if (this.intervalo) clearInterval(this.intervalo);
    this.intervalo = null;
  }

  private cerrarConexion(): void {
    if (this.reconexion) clearTimeout(this.reconexion);
    this.reconexion = null;
    this.detenerEnvio();
    const s = this.socket;
    this.socket = null;
    s?.close();
    this.conexion.set('desconectado');
  }

  // ---------- OTROS ----------

  abrirSos(): void {
    this.dialog.open(SosDialog, { width: '420px', maxWidth: '94vw' });
  }

  cerrarSesion(): void {
    this.detenerCamara();
    this.auth.cerrarSesion();
  }

  ngOnDestroy(): void {
    this.destruido = true;
    this.detenerCamara();
    window.speechSynthesis?.cancel();
  }
}
