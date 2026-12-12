import { Routes } from '@angular/router';
import { InicioComponent } from './features/inicio/inicio.component';
import { PracticarComponent } from './features/practicar/practicar.component';
import { TrayectoriaComponent } from './features/trayectoria/trayectoria.component';
import { ConsultarComponent } from './features/consultar/consultar.component';
import { TableroComponent } from './features/tablero/tablero.component';

export const routes: Routes = [
  { path: '', component: InicioComponent },
  { path: 'practicar', component: PracticarComponent },
  { path: 'trayectoria', component: TrayectoriaComponent },
  { path: 'consultar', component: ConsultarComponent },
  { path: 'tablero', component: TableroComponent },
  { path: '**', redirectTo: '' },
];
