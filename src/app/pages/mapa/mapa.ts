import { Component, OnDestroy, OnInit, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { DomSanitizer } from '@angular/platform-browser';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { UbicacionService } from '../../core/ubicacion.service';
import { hablar } from '../../core/voz';
import { SosDialog } from '../../shared/sos-dialog/sos-dialog';

@Component({
  selector: 'app-mapa',
  imports: [
    DecimalPipe,
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    MatProgressBarModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  templateUrl: './mapa.html',
  styleUrl: './mapa.css',
})
export class Mapa implements OnInit, OnDestroy {
  private ubicacion = inject(UbicacionService);
  private sanitizer = inject(DomSanitizer);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);

  readonly posicion = this.ubicacion.posicion;
  readonly direccion = this.ubicacion.direccion;
  readonly error = this.ubicacion.error;
  readonly buscando = this.ubicacion.buscando;

  /** Mapa real de OpenStreetMap centrado en la ubicación (no necesita clave). */
  readonly urlMapa = computed(() => {
    const p = this.posicion();
    if (!p) return null;
    const d = 0.004; // tamaño del área visible (~400 m)
    const url =
      `https://www.openstreetmap.org/export/embed.html?layer=mapnik` +
      `&bbox=${p.lon - d},${p.lat - d},${p.lon + d},${p.lat + d}&marker=${p.lat},${p.lon}`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  });

  readonly enlaceMapa = computed(() => {
    const p = this.posicion();
    return p ? this.ubicacion.enlaceMapa(p) : null;
  });

  ngOnInit(): void {
    this.ubicacion.iniciar();
  }

  async centrar(): Promise<void> {
    const p = await this.ubicacion.actualizar();
    if (p) this.snack.open('Ubicación actualizada', 'OK', { duration: 2000 });
  }

  /** Lee en voz alta dónde está el usuario. */
  leerUbicacion(): void {
    const p = this.posicion();
    if (!p) {
      hablar(this.error() || 'Todavía estoy buscando tu ubicación.');
      return;
    }
    const dir = this.direccion();
    hablar(dir ? `Estás en ${dir}.` : `Tu ubicación es latitud ${p.lat.toFixed(4)}, longitud ${p.lon.toFixed(4)}.`);
  }

  async compartir(): Promise<void> {
    const enlace = this.enlaceMapa();
    if (!enlace) return;
    const texto = `Esta es mi ubicación actual (AyudaVisión): ${enlace}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Mi ubicación', text: texto });
      } else {
        await navigator.clipboard.writeText(texto);
        this.snack.open('Enlace de ubicación copiado', 'OK');
      }
    } catch {
      // El usuario canceló el menú de compartir.
    }
  }

  abrirSos(): void {
    this.dialog.open(SosDialog, { width: '420px', maxWidth: '94vw' });
  }

  ngOnDestroy(): void {
    this.ubicacion.detener();
  }
}
