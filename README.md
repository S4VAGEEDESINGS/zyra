# ZYRA 2.0

Suite de productividad de escritorio para Windows, **gratis y sin Steam**. Reescrita desde cero con Tauri 2 (Rust) + React + TypeScript, con almacenamiento local SQLite (offline-first) y sincronización con tu cuenta.

## Funciones

- **Panel** personalizable con widgets (saludo, resumen, tareas de hoy, calendario, clima, notas recientes, captura rápida, metas)
- **Tareas** con prioridades, fechas, etiquetas, proyectos, subtareas y **repetición** (diaria, semanal, mensual)
- **Captura rápida** global (Ctrl+Shift+Space / bandeja del sistema) y **centro de notificaciones** con snooze de recordatorios
- **Plantillas de notas**, **atajos configurables**, **fondos personalizados** y control de intensidad del cristal
- **Calendario** con vista mensual y **vista semanal**
- **Modo claro / oscuro**, fondos personalizados, intensidad de cristal y **copia de seguridad cifrada con contraseña (AES-256)**
- **PIN de bloqueo** local, **adjuntos de imagen en notas** y **presencia en vivo** en proyectos compartidos (Supabase Realtime)
- Traducciones completas: **EN · ES · FR · DE · PT** (815 claves)
- **Estudio de Personalización**: 16 paquetes de tema, 18 fondos con patrones, 10 fuentes, 6 estilos de tarjeta, 4 estilos de sidebar, temas propios con editor/exportar/importar, vista previa en vivo, radio de esquinas, escala de interfaz, modo claro/oscuro y accesibilidad (reducir movimiento, alto contraste)
- **Tareas**: vista Lista y **Kanban** con arrastrar y soltar, plantillas, hora límite, recurrencia y deshacer al eliminar
- **Notas rápidas**: fijar/favorito/urgente, checklists, colores, autoeliminación y filtros
- **Notas**: etiquetas y filtro por etiqueta, exportar Markdown/HTML, modo enfoque, zoom y contador de palabras
- **Metas**: metas con hitos + pestaña de **hábitos diarios** con rejilla semanal, rachas y porcentajes
- **Estadísticas**: nivel/XP, rachas, **heatmap de 90 días**, insights, comparativa semanal, logros y exportar informe
- **Calendario**: vistas Mes/Semana/Día, recurrencia (diaria/semanal/mensual/anual), agenda próxima y recordatorios de eventos
- **Enfoque**: modo zen sin distracciones, inicio automático de la siguiente sesión y **sonidos ambientales** generados sin internet (lluvia, cafetería, chimenea, bosque, olas)
- **Herramientas**: calculadora científica con memoria e historial, selector de color, vista previa Markdown, editor de imagen, conversor de unidades, reloj mundial, cronómetro, temporizador, generador de contraseñas, contador de texto e info del sistema
- **Sistema**: iniciar con Windows, formatos de fecha/hora y escala de interfaz
- **Proyectos** con tablero colaborativo tipo notas: arrastra notas y tarjetas entre columnas (Ideas · Por hacer · En curso · Hecho), arrastra tus notas reales desde el panel lateral al tablero y comparte proyectos invitando a otros usuarios como **Lector** (solo lectura) o **Colaborador** (editar el tablero)
- **Calendario** mensual + agenda diaria + próximos eventos
- **Notas** con editor enriquecido (formato, listas, citas, enlaces) y grupos
- **Notas rápidas** tipo post-it
- **Metas** con progreso e hitos
- **Recordatorios** con notificaciones nativas y repetición
- **Enfoque** (Pomodoro) con descansos y estadísticas diarias
- **Estadísticas** con gráficas de los últimos 7 días y logros
- **Herramientas**: calculadora, reloj mundial, cronómetro, temporizador, generador de contraseñas, conversor de unidades, contador de texto e info del sistema
- **Búsqueda global** (Ctrl+K), atajos (Ctrl+1..4, Ctrl+B), 5 idiomas, temas y fondos, export/import de copias
- **Importador** de los datos de la versión anterior (Electron) en Ajustes → Datos

## Cómo funciona la cuenta y la sincronización

- **Offline-first**: todo se guarda primero en SQLite local (`%APPDATA%\com.zyra.app\zyra.db`) con una cola `outbox`. Sin internet la app es 100% funcional.
- Al haber conexión se hace push/pull incremental contra la nube (last-write-wins por registro, con tombstones para borrados). Se dispara al cambiar (debounce), al reconectar, al arrancar, al volver a la ventana y cada 60 s.
- Si cierras sesión, inicio de sesión o reinstalas Windows y vuelves a entrar con la misma cuenta, todos los datos se descargan de nuevo.
- **Modo demo sin nube (actual)**: si no hay claves de Supabase, las cuentas funcionan en local (`LocalStubProvider`), guardando la "nube" simulada en la propia base de datos local. Sirve para probar registro/login/sync sin configurar nada. La colaboración en proyectos también funciona en demo: crea dos cuentas demo en este PC, invita a la segunda desde el tablero del proyecto y acepta la invitación iniciando sesión con esa cuenta.
- **Colaboración**: los proyectos compartidos se guardan como documento JSON por proyecto (`shared_projects` en Supabase / `stub:collab:docs` en demo). Invitaciones pendientes, aceptar/rechazar, roles (Lector/Colaborador) y permisos se gestionan en `src/sync/collab.ts` + `src/stores/collabStore.ts`, con tests en `src/sync/collab.test.ts`.
- **Modo nube real (gratis)** cuando añadas Supabase — ver abajo.

## Requisitos (desarrollo)

- Node.js 20+ (probado con 26)
- Rust (rustup) + Visual Studio Build Tools con "Desktop development with C++" (MSVC + Windows SDK)
- WebView2 (incluido en Windows 11; en Windows 10 se instala solo con el instalador de Edge/WebView2)

```bash
npm install
npm run dev            # solo UI en el navegador (usa LocalRepository/localStorage)
npm run tauri dev      # app completa (Tauri + SQLite)
npm run typecheck
npm test               # tests de repo, LWW y cuentas/sync offline
npm run build          # build del frontend
npm run tauri build    # instalador NSIS en src-tauri/target/release/bundle/nsis/
```

## Activar la nube real (Supabase, gratis)

1. Crea una cuenta y un proyecto en https://supabase.com (tier gratuito).
2. En **SQL Editor**, ejecuta el contenido de [`supabase/schema.sql`](supabase/schema.sql) (crea `items`, `profiles`, `shared_projects`, RLS y trigger de perfil).
3. En **Project Settings → API** copia `Project URL` y `anon public key`.
4. Créalos en `.env.local`:

   ```env
   VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

5. Reinicia `npm run tauri dev` (o reconstruye). La app detecta las claves y cambia automáticamente al proveedor Supabase; la insignia de la cuenta pasará de "Modo demo" a "Nube conectada". No hay que tocar código.
6. En **Authentication → Providers** deja Email activado. Para que el registro funcione al instante, desactiva "Confirm email" en Authentication → Settings (o configura SMTP).

> El tier gratuito de Supabase incluye auth, Postgres y pausa el proyecto tras ~1 semana sin actividad. Un ping periódico gratuito (p. ej. cron-job.org o GitHub Actions) lo mantiene despierto.

## Checklist para publicar a usuarios (de una vez)

1. **Repositorio de GitHub: PÚBLICO (recomendado)**. El auto-updater y la web descargan `latest.json` y el `.exe` desde `https://github.com/USUARIO/REPO/releases/latest/download/...` sin autenticación; en un repo privado esos enlaces no funcionan. Además, los repos públicos tienen minutos de Actions gratis ilimitados. Los secretos (clave de firma, claves de Supabase) van en GitHub Secrets, nunca en el código.
   - Si quieres el código en privado, publica los binarios en un repo público aparte (solo releases) o en Cloudflare R2 y apunta ahí `plugins.updater.endpoints` y la web.
2. **Instalador**: `npm run dist`/tag genera un `.exe` NSIS normal que instala por usuario (`currentUser`, sin permisos de administrador) en `%LOCALAPPDATA%\Programs\ZYRA` con acceso directo. Windows puede mostrar SmartScreen ("Más información → Ejecutar de todas formas") porque el `.exe` no tiene certificado Authenticode de pago; es normal en apps gratuitas.
3. **Supabase (cuentas + sync + colaboración)**:
   - Crea un proyecto gratuito en supabase.com.
   - SQL Editor → pega y ejecuta `supabase/schema.sql` (crea `items`, `profiles`, `shared_projects`, RLS y trigger).
   - Authentication → Providers → Email activado. Para registro instantáneo desactiva "Confirm email" en Authentication → Settings (o configura SMTP propio más adelante).
   - Project Settings → API → copia `Project URL` y `anon public key`.
   - GitHub → Settings → Secrets and variables → Actions: crea `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y `TAURI_SIGNING_PRIVATE_KEY` (contenido de `C:\Users\savagee\.tauri\zyra.key`).
   - El workflow compila con las claves y la app pasa sola de "Modo demo" a "Nube conectada". Para probar en local: crea `.env.local` con esas dos variables.
   - La `anon key` es pública por diseño: la seguridad la da RLS. Nunca uses la `service_role` en la app.
   - El tier gratuito pausa el proyecto tras ~1 semana sin actividad: un ping gratuito (cron-job.org) a `https://TU_PROYECTO.supabase.co/rest/v1/items?select=id&limit=1` con cabecera `apikey: TU_ANON_KEY` lo mantiene despierto.
4. **Web**: edita `../WebSite/site.config.js` → `githubRepo: "USUARIO/REPO"` (y `donations`), y súbela a Cloudflare Pages. El botón de descarga cogerá sola la última release.
5. **Publicar**: sube versión en `package.json` y `src-tauri/tauri.conf.json`, commit, `git tag v2.0.1 && git push --tags` → GitHub compila, firma y publica. Todos los usuarios con la app instalada reciben el aviso y se actualizan con un clic.

## Releases y actualizaciones automáticas (GitHub)

1. Crea un repo en GitHub y sube esta carpeta `App/`.
2. Añade los secrets `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (Settings → Secrets and variables → Actions) si quieres compilar con la nube activa.
3. Empuja un tag `v2.0.0` (`git tag v2.0.0 && git push --tags`): el workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) compila y publica el instalador en GitHub Releases (como draft para que lo revises).
4. En la web (`../WebSite/site.config.js`) pon `githubRepo: "tu-usuario/tu-repo"` para que el botón de descarga apunte siempre a la última release.

### Auto-updater (ya implementado — solo falta tu repo)

La app **ya incluye** la búsqueda e instalación de actualizaciones: al arrancar consulta en silencio si hay versión nueva, muestra un aviso con progreso y botón **Instalar actualización**; también puedes comprobarlo en **Ajustes → Acerca de → Buscar actualizaciones**.

Ya se generó y configuró un par de claves de firma:
- Clave pública: ya está en `src-tauri/tauri.conf.json` → `plugins.updater.pubkey`.
- Clave privada: `C:\Users\savagee\.tauri\zyra.key` (¡NO la subas al repo ni la pierdas! Sin ella no se pueden firmar actualizaciones).

Pasos para activarlo (solo se hace una vez):
1. Crea el repo en GitHub, sube `App/` y crea un tag de versión (`v2.0.0`) para publicar la primera release (el workflow `.github/workflows/release.yml` compila, firma y publica automáticamente con `createUpdaterArtifacts: true`).
2. Sustituye en `src-tauri/tauri.conf.json` → `plugins.updater.endpoints` el placeholder por tu repo: `https://github.com/TU_USUARIO/TU_REPO/releases/latest/download/latest.json`.
3. En GitHub → Settings → Secrets and variables → Actions, crea el secret `TAURI_SIGNING_PRIVATE_KEY` pegando el contenido completo de `C:\Users\savagee\.tauri\zyra.key` (la clave no tiene contraseña; el secret `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` puede quedar vacío o no crearse).
4. Para publicar una versión nueva: sube el cambio de versión en `package.json` y `src-tauri/tauri.conf.json` (p. ej. `2.0.1`), haz commit y crea el tag `v2.0.1` + push. GitHub Actions genera el instalador, la firma, `latest.json` y los sube a Releases.
5. Los usuarios con cualquier versión instalada que ya incluya el updater recibirán el aviso y se actualizarán con un clic. La primera instalación siempre se descarga desde la web.

## Estructura

```
src/
  components/    UI (ui.tsx, TitleBar, Sidebar, SearchModal, Toasts)
  views/         13 vistas (Dashboard, Tasks, Projects, Notes, ...)
  stores/        Zustand: settings, tasks, notes, goals, focus, stats, auth, sync...
  sync/          proveedores (LocalStubProvider, SupabaseProvider) + syncEngine
  lib/           repo.ts (SQLite/local), i18n.ts, themes.ts, date.ts, legacyImport.ts
  types/         modelos compartidos
src-tauri/       Rust: ventana frameless, plugin SQL (migraciones), notificaciones, updater
supabase/        schema.sql (tablas + RLS)
```
