# Identidad: de `x-demo-user` a Microsoft Entra ID

En el hackatón el `AuthGuard` lee el header `x-demo-user`. En producción:

1. **Registro de aplicaciones** en Entra ID: una SPA (frontend) y una API (backend) con el alcance `api://practica-confianza/acceso`.
2. **Frontend:** `@azure/msal-angular` con `MsalGuard` y `MsalInterceptor`, que agrega `Authorization: Bearer <token>` a `/api`. Reemplaza `AuthService.entrar()` y el `authInterceptor`.
3. **Backend:** el `AuthGuard` valida el JWT (firma con las JWKS del tenant, `aud`, `iss`, expiración) con `jose` o `passport-azure-ad`, y busca al cuidador por el `oid` del token.
4. **Roles:** *App roles* de Entra (`Cuidador`, `LiderEntidad`, `DireccionCalidad`) asignados a grupos; el claim `roles` se traduce a `cuidador`, `lider_entidad`, `direccion_calidad`.
5. **Entidad:** atributo del directorio (`department` o una extensión) o la tabla `cuidador.entidad_id` alimentada por la carga de nómina.
6. **Alta automática:** en el primer ingreso se crea el registro del cuidador con `consentimiento = false`; el consentimiento se pide en la app.

Solo cambian `shared/infrastructure/auth/auth.ts` y `frontend/src/app/core/auth.ts`; los casos de uso reciben el mismo `Usuario`.
