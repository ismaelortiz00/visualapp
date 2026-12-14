import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { AuthService, mensajeDeError } from '../../core/auth.service';
import { hablar } from '../../core/voz';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);
  private snack = inject(MatSnackBar);

  readonly verPassword = signal(false);
  readonly cargando = signal(false);

  readonly form = inject(FormBuilder).nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  entrar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.cargando.set(true);
    const { correo, password } = this.form.getRawValue();

    this.auth.iniciarSesion(correo.trim(), password).subscribe({
      next: (r) => {
        hablar(`Bienvenido, ${r.usuario.nombre}.`);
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
