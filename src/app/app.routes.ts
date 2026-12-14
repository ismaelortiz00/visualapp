import { Routes } from '@angular/router';

import { authGuard, invitadoGuard } from './core/auth.guard';
import { Login } from './pages/login/login';
import { Registro } from './pages/registro/registro';
import { Camara } from './pages/camara/camara';
import { Mapa } from './pages/mapa/mapa';
import { Perfil } from './pages/perfil/perfil';

export const routes: Routes = [
  { path: '', component: Login, canActivate: [invitadoGuard], title: 'Iniciar sesión · AyudaVisión' },
  { path: 'registro', component: Registro, canActivate: [invitadoGuard], title: 'Crear cuenta · AyudaVisión' },
  { path: 'camara', component: Camara, canActivate: [authGuard], title: 'Cámara · AyudaVisión' },
  { path: 'mapa', component: Mapa, canActivate: [authGuard], title: 'Mapa · AyudaVisión' },
  { path: 'perfil', component: Perfil, canActivate: [authGuard], title: 'Mi perfil · AyudaVisión' },
  { path: '**', redirectTo: '' },
];
