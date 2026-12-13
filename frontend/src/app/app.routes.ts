import { Routes } from '@angular/router';
import { inicioPorRol, requiereSesion } from './core/auth';
import { LayoutComponent } from './layout/layout.component';

export const routes: Routes = [
  { path: 'entrar', loadComponent: () => import('./features/entrar/entrar.component').then((m) => m.EntrarComponent) },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [requiereSesion],
    children: [
      // Servidor público
      { path: '', pathMatch: 'full', canActivate: [inicioPorRol], loadComponent: () => import('./features/inicio/inicio.component').then((m) => m.InicioComponent) },
      { path: 'perfil', loadComponent: () => import('./features/perfil/perfil.component').then((m) => m.PerfilComponent) },
      { path: 'diagnostico', loadComponent: () => import('./features/diagnostico/diagnostico.component').then((m) => m.DiagnosticoComponent) },
      { path: 'ruta', loadComponent: () => import('./features/ruta/ruta.component').then((m) => m.RutaComponent) },
      { path: 'ruta/aprendizaje', loadComponent: () => import('./features/ruta/aprendizaje-modalidades.component').then((m) => m.AprendizajeModalidadesComponent) },
      { path: 'ruta/aprendizaje/:id', loadComponent: () => import('./features/ruta/modulo-malla.component').then((m) => m.ModuloMallaComponent) },
      { path: 'retos', loadComponent: () => import('./features/retos/retos.component').then((m) => m.RetosComponent) },
      { path: 'cursos', loadComponent: () => import('./features/cursos/cursos.component').then((m) => m.CursosComponent) },
      { path: 'cursos/:id', loadComponent: () => import('./features/cursos/curso.component').then((m) => m.CursoComponent) },
      { path: 'logros', loadComponent: () => import('./features/logros/logros.component').then((m) => m.LogrosComponent) },
      { path: 'progreso', loadComponent: () => import('./features/progreso/progreso.component').then((m) => m.ProgresoComponent) },
      { path: 'practicar', loadComponent: () => import('./features/practicar/practicar.component').then((m) => m.PracticarComponent) },
      { path: 'simulador-voz', loadComponent: () => import('./features/simulador-voz/simulador-voz.component').then((m) => m.SimuladorVozComponent) },
      { path: 'resultado', loadComponent: () => import('./features/resultado/resultado.component').then((m) => m.ResultadoComponent) },
      { path: 'recordacion', loadComponent: () => import('./features/recordacion/recordacion.component').then((m) => m.RecordacionComponent) },
      { path: 'consultar', loadComponent: () => import('./features/consultar/consultar.component').then((m) => m.ConsultarComponent) },
      // Gestión (líder de entidad y Dirección)
      { path: 'gestion', loadComponent: () => import('./features/gestion/gestion.component').then((m) => m.GestionComponent) },
      { path: 'gestion/servidores', loadComponent: () => import('./features/gestion/servidores.component').then((m) => m.ServidoresComponent) },
      { path: 'gestion/seguimiento', loadComponent: () => import('./features/gestion/seguimiento.component').then((m) => m.SeguimientoComponent) },
      { path: 'distrital', loadComponent: () => import('./features/distrital/distrital.component').then((m) => m.DistritalComponent) },
      { path: 'admin', loadComponent: () => import('./features/admin/admin.component').then((m) => m.AdminComponent) },
      // Rutas anteriores
      { path: 'trayectoria', redirectTo: 'progreso' },
      { path: 'tablero', redirectTo: 'gestion' },
    ],
  },
  { path: '**', redirectTo: '' },
];
