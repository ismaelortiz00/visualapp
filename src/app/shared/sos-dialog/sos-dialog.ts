import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { AuthService } from '../../core/auth.service';
import { NUMERO_EMERGENCIAS } from '../../core/config';
import { UbicacionService } from '../../core/ubicacion.service';
import { hablar } from '../../core/voz';

/**
 * Ventana de emergencia: llamar al contacto de emergencia, enviarle la
 * ubicación por WhatsApp o SMS, o llamar al 911.
 */
@Component({
  selector: 'app-sos-dialog',
  imports: [RouterLink, MatDialogModule, MatButtonModule, MatIconModule, MatListModule, MatProgressBarModule],
  templateUrl: './sos-dialog.html',
  styleUrl: './sos-dialog.css',
})
export class SosDialog implements OnInit {
  private auth = inject(AuthService);
  private ubicacion = inject(UbicacionService);
  readonly ref = inject(MatDialogRef<SosDialog>);

  readonly emergencias = NUMERO_EMERGENCIAS;
  readonly usuario = this.auth.usuario;
  readonly buscando = this.ubicacion.buscando;

  readonly contacto = computed(() => {
    const u = this.usuario();
    const tel = u?.contacto_emergencia_telefono?.trim();
    return tel ? { nombre: u?.contacto_emergencia_nombre || 'tu contacto', telefono: tel } : null;
  });

  readonly mensaje = computed(() => {
    const u = this.usuario();
    const p = this.ubicacion.posicion();
    const quien = u ? `${u.nombre} ${u.apellidos ?? ''}`.trim() : 'Una persona';
    let texto = `🆘 ${quien} necesita ayuda (enviado desde AyudaVisión).`;
    if (p) texto += ` Ubicación: ${this.ubicacion.enlaceMapa(p)}`;
    const dir = this.ubicacion.direccion();
    if (dir) texto += ` (${dir})`;
    return texto;
  });

  readonly enlaceWhatsapp = computed(() => {
    const c = this.contacto();
    return c ? `https://wa.me/${numeroInternacional(c.telefono)}?text=${encodeURIComponent(this.mensaje())}` : '';
  });

  readonly enlaceSms = computed(() => {
    const c = this.contacto();
    return c ? `sms:${c.telefono}?body=${encodeURIComponent(this.mensaje())}` : '';
  });

  ngOnInit(): void {
    hablar('Emergencia. Elige una opción: llamar a tu contacto, enviar tu ubicación, o llamar al 911.');
    this.ubicacion.iniciar();
  }
}

/** 0991234567 → 593991234567 (formato que pide WhatsApp para Ecuador). */
export function numeroInternacional(telefono: string): string {
  const soloNumeros = telefono.replace(/\D/g, '');
  if (telefono.trim().startsWith('+')) return soloNumeros;
  if (soloNumeros.startsWith('0') && soloNumeros.length === 10) return '593' + soloNumeros.slice(1);
  return soloNumeros;
}
