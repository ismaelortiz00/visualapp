import { Component, OnInit, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';

import { AuthService } from '../../core/auth.service';
import { SosDialog } from '../../shared/sos-dialog/sos-dialog';

@Component({
  selector: 'app-perfil',
  imports: [
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatCardModule,
    MatDialogModule,
    MatDividerModule,
    MatIconModule,
    MatListModule,
  ],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css',
})
export class Perfil implements OnInit {
  private auth = inject(AuthService);
  private dialog = inject(MatDialog);

  readonly usuario = this.auth.usuario;

  readonly iniciales = computed(() => {
    const u = this.usuario();
    if (!u) return '?';
    return ((u.nombre?.[0] ?? '') + (u.apellidos?.[0] ?? '')).toUpperCase();
  });

  ngOnInit(): void {
    // Trae los datos actualizados desde la base de datos.
    this.auth.actualizarPerfil().subscribe({ error: () => undefined });
  }

  abrirSos(): void {
    this.dialog.open(SosDialog, { width: '420px', maxWidth: '94vw' });
  }

  cerrarSesion(): void {
    this.auth.cerrarSesion();
  }
}
