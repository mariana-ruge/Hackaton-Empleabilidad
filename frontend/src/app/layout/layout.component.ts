import { puntaje } from '../core/busqueda';
import { Component, computed, effect, HostListener, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService, rutaInicio } from '../core/auth';
import { CuidaStore, iniciales } from '../core/cuida.store';
import { Capsula, Rol, UsuarioDemo, WikiDoc } from '../core/models';
import { ConsejeroComponent } from '../shared/ui/consejero.component';
import { IconoComponent } from '../shared/ui/icono.component';

interface ItemMenu { ruta: string; texto: string; icono: string; ia?: boolean; exacto?: boolean }

const MENU: Record<Rol, Array<{ seccion?: string; items: ItemMenu[] }>> = {
  cuidador: [
    {
      items: [
        { ruta: '/', texto: 'Inicio', icono: 'inicio', exacto: true },
        { ruta: '/retos', texto: 'Retos', icono: 'rayo' },
        { ruta: '/simulador-voz', texto: 'Simulador por voz', icono: 'chat', ia: true },
        { ruta: '/diagnostico', texto: 'Mi diagnóstico', icono: 'diana' },
        { ruta: '/cursos', texto: 'Cursos e insignias', icono: 'birrete' },
      ],
    },
    {
      seccion: 'Tu progreso',
      items: [
        { ruta: '/ruta', texto: 'Mi ruta', icono: 'ruta' },
        { ruta: '/progreso', texto: 'Mi progreso', icono: 'tendencia' },
        { ruta: '/logros', texto: 'Mis logros', icono: 'medalla' },
        { ruta: '/perfil', texto: 'Mi perfil', icono: 'usuario' },
      ],
    },
    { seccion: 'Ayuda', items: [{ ruta: '/consultar', texto: 'Consultar protocolos', icono: 'libro' }] },
  ],
  lider_entidad: [
    {
      items: [
        { ruta: '/gestion', texto: 'Dashboard', icono: 'tablero', exacto: true },
        { ruta: '/gestion/servidores', texto: 'Servidores', icono: 'usuarios' },
        { ruta: '/gestion/seguimiento', texto: 'Asignación de retos', icono: 'portapapeles' },
        { ruta: '/admin', texto: 'Contenidos y carga', icono: 'documento' },
        { ruta: '/consultar', texto: 'Consultar protocolos', icono: 'libro' },
      ],
    },
  ],
  direccion_calidad: [
    {
      items: [
        { ruta: '/distrital', texto: 'Centro distrital', icono: 'grafica' },
        { ruta: '/gestion', texto: 'Dashboard de entidad', icono: 'tablero', exacto: true },
        { ruta: '/gestion/servidores', texto: 'Servidores', icono: 'usuarios' },
        { ruta: '/gestion/seguimiento', texto: 'Asignación de retos', icono: 'portapapeles' },
        { ruta: '/admin', texto: 'Contenidos y carga', icono: 'documento' },
        { ruta: '/consultar', texto: 'Consultar protocolos', icono: 'libro' },
      ],
    },
  ],
};

const NOMBRE_ROL: Record<Rol, string> = { cuidador: 'Servidor Público', lider_entidad: 'Admin. de Entidad', direccion_calidad: 'Admin. Distrital' };
const MARCA: Record<Rol, string> = { cuidador: 'SAVIA', lider_entidad: 'SAVIA', direccion_calidad: 'SAVIA' };

interface Resultado { titulo: string; tipo: string; ruta: string; params?: Record<string, string> }

/** Marco de SAVIA: barra lateral por rol, barra superior, pie y navegación móvil (mockups de Figma). */
@Component({
  selector: 'pc-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, IconoComponent, ConsejeroComponent],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css',
})
export class LayoutComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly store = inject(CuidaStore);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly rol = computed<Rol>(() => this.auth.usuario()?.rol ?? 'cuidador');
  readonly menu = computed(() => MENU[this.rol()]);
  readonly marca = computed(() => MARCA[this.rol()]);
  readonly nombreRol = NOMBRE_ROL;
  readonly iniciales = computed(() => iniciales(this.auth.usuario()?.alias));
  readonly menuAbierto = signal(false);
  readonly rachaAbierta = signal(false);
  readonly avisosAbierto = signal(false);
  readonly usuarioAbierto = signal(false);
  readonly temaOscuro = signal(this.leerTemaInicial());
  readonly demos = signal<UsuarioDemo[]>([]);

  readonly diasActivosTexto = computed(() => {
    const dias = this.store.resumen()?.logros.rachaDiasSemana ?? [];
    const activos = dias.filter((d) => d.activo).map((d) => d.dia);
    return activos.length ? activos.join(', ') : '';
  });

  readonly busqueda = signal('');
  readonly fuentesBusqueda = signal<{ wiki: WikiDoc[]; capsulas: Capsula[] } | null>(null);
  readonly resultados = computed<Resultado[]>(() => {
    const q = this.busqueda();
    const f = this.fuentesBusqueda();
    if (q.trim().length < 2 || !f) return [];
    // Por palabras clave: "qué hago si llega una persona en silla de ruedas" encuentra el protocolo de discapacidad.
    return [
      ...f.capsulas.map((c) => ({ p: puntaje(q, c.titulo, c.puntos.join(' ')), r: { titulo: c.titulo, tipo: c.tipo, ruta: '/retos', params: { capsula: c.id } } })),
      ...f.wiki.map((d) => ({ p: puntaje(q, d.titulo + ' ' + d.etiquetas.join(' '), d.contenido), r: { titulo: d.titulo, tipo: 'Protocolo', ruta: '/consultar', params: { doc: d.id } } })),
    ].filter((x) => x.p > 0).sort((a, b) => b.p - a.p).slice(0, 6).map((x) => x.r);
  });

  /** Avisos del servidor: retos asignados por su líder que aún no cumple. */
  readonly avisos = computed(() => this.store.resumen()?.asignaciones ?? []);

  constructor() {
    // El resumen del servidor alimenta la barra superior (racha, retos, avisos).
    effect(() => {
      const u = this.auth.usuario();
      if (u?.rol === 'cuidador' && u.consentimiento && !this.store.resumen()) this.store.cargar();
    });
    effect(() => {
      const oscuro = this.temaOscuro();
      document.documentElement.setAttribute('data-tema', oscuro ? 'oscuro' : 'claro');
    });
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.menuAbierto.set(false);
      this.rachaAbierta.set(false);
      this.avisosAbierto.set(false);
      this.usuarioAbierto.set(false);
    });
  }

  ngOnInit() {
    this.api.yo().subscribe({ next: (u) => this.auth.usuario.set(u), error: () => this.salir() });
    this.api.usuariosDemo().subscribe({ next: (d) => this.demos.set(d) });
  }

  @HostListener('document:keydown.escape')
  cerrarTodo() {
    this.menuAbierto.set(false);
    this.rachaAbierta.set(false);
    this.avisosAbierto.set(false);
    this.usuarioAbierto.set(false);
    this.busqueda.set('');
  }

  cargarBusqueda() {
    if (this.fuentesBusqueda()) return;
    this.api.wiki().subscribe((wiki) => {
      const conCapsulas = (capsulas: Capsula[]) => this.fuentesBusqueda.set({ wiki, capsulas });
      if (this.rol() === 'cuidador') this.api.capsulas().subscribe({ next: conCapsulas, error: () => conCapsulas([]) });
      else conCapsulas([]);
    });
  }

  /** Enter en el buscador: la IA responde en Consultar protocolos con los documentos aprobados. */
  preguntarIA() {
    const q = this.busqueda().trim();
    if (q.length < 3) return;
    this.busqueda.set('');
    (document.activeElement as HTMLElement | null)?.blur();
    this.router.navigate(['/consultar'], { queryParams: { q } });
  }

  ir(r: Resultado) {
    this.busqueda.set('');
    this.router.navigate([r.ruta], { queryParams: r.params });
  }

  rutaAviso(a: { tipo: string; refId: string }) {
    return a.tipo === 'caso' ? { ruta: '/practicar', params: { caso: a.refId } } : { ruta: '/retos', params: { capsula: a.refId } };
  }

  /** Cambia de experiencia de rol (usuarios demo). */
  cambiarRol(d: UsuarioDemo) {
    if (d.rol === this.rol()) return;
    this.store.limpiar();
    this.auth.usuario.set(null);
    this.auth.entrar(d.header);
    this.api.yo().subscribe({
      next: (u) => {
        this.auth.usuario.set(u);
        this.router.navigateByUrl(rutaInicio(u.rol));
      },
      error: () => this.salir(),
    });
  }

  salir() {
    this.store.limpiar();
    this.auth.salir();
    this.router.navigate(['/entrar']);
  }

  alternarTema() {
    const siguiente = !this.temaOscuro();
    this.temaOscuro.set(siguiente);
    try {
      localStorage.setItem('savia-tema', siguiente ? 'oscuro' : 'claro');
    } catch {
      // Sin almacenamiento local disponible.
    }
  }

  private leerTemaInicial(): boolean {
    try {
      const guardado = localStorage.getItem('savia-tema');
      if (guardado === 'oscuro') return true;
      if (guardado === 'claro') return false;
    } catch {
      // Ignora error de storage.
    }
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  }

  private normalizar(t: string) {
    return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  }
}
