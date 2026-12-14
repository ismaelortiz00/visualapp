import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { AuthService, mensajeDeError } from '../../core/auth.service';
import { hablar } from '../../core/voz';

// Acepta números como 0991234567, +593 99 123 4567 o 02-234-5678.
const TELEFONO = /^\+?[0-9\s-]{7,15}$/;

@Component({
  selector: 'app-registro',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatDividerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  templateUrl: './registro.html',
  styleUrl: './registro.css',
})
export class Registro {
  private auth = inject(AuthService);
  private router = inject(Router);
  private snack = inject(MatSnackBar);

  readonly verPassword = signal(false);
  readonly cargando = signal(false);

  readonly form = inject(FormBuilder).group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    apellidos: ['', Validators.maxLength(100)],
    edad: [null as number | null, [Validators.min(1), Validators.max(120)]],
    telefono: ['', Validators.pattern(TELEFONO)],
    correo: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    contacto_emergencia_nombre: ['', Validators.maxLength(150)],
    contacto_emergencia_telefono: ['', Validators.pattern(TELEFONO)],
  });

  crearCuenta(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      hablar('Hay datos por corregir en el formulario.');
      return;
    }
    this.cargando.set(true);
    const v = this.form.getRawValue();

    this.auth
      .registrar({
        nombre: v.nombre!.trim(),
        apellidos: v.apellidos || null,
        edad: v.edad ?? null,
        telefono: v.telefono || null,
        correo: v.correo!.trim(),
        password: v.password!,
        contacto_emergencia_nombre: v.contacto_emergencia_nombre || null,
        contacto_emergencia_telefono: v.contacto_emergencia_telefono || null,
      })
      .subscribe({
        next: (r) => {
          this.snack.open(`¡Cuenta creada! Bienvenido, ${r.usuario.nombre}.`, 'OK');
          hablar(`Cuenta creada. Bienvenido, ${r.usuario.nombre}.`);
          this.router.navigate(['/camara']);
        },
        error: (e) => {
          this.cargando.set(false);
          const mensaje = mensajeDeError(e);
          this.snack.open(mensaje, 'Cerrar', { panelClass: 'snack-error' });
          hablar(mensaje);
        },
      });
  }
}
