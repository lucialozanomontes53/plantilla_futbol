# Unión Partidos (Android + iPhone)

**App en vivo (PWA):** https://lucialozanomontes53.github.io/plantilla_futbol/  
Ábrela en el móvil y elige "Instalar aplicación" (Android) o "Añadir a pantalla de inicio" (iPhone).

App de control de partido de **Union Santa Coloma**, portada desde la plantilla HTML original
con la misma funcionalidad. Angular 22 (standalone, zoneless, signals) + Capacitor 9.

## Requisitos
- Node.js 24 o superior
- Android: Android Studio (incluye el SDK y Java)
- iPhone: un Mac con Xcode 26+

## Arrancar
```bash
npm install
npm start          # versión web en http://localhost:4200 para probar rápido
npm test           # tests con Vitest
```

## PWA (recomendado: sin tiendas ni Android Studio)
La app es también una PWA: funciona sin conexión, se instala en la pantalla de inicio y
se actualiza sola (aparece un aviso "Hay una versión nueva").

1. `npm run build` → la web queda en `dist/partidos-union/browser/`
2. Súbela a cualquier hosting estático con HTTPS (obligatorio para PWA):
   - **Netlify Drop** (app.netlify.com/drop): arrastra la carpeta y listo.
   - **GitHub Pages**: sube el proyecto a GitHub y el workflow publica en la rama `gh-pages`;
     `pwa-pages.yml` la actualiza en cada cambio.
   - Vercel, Firebase Hosting, Cloudflare Pages… también sirven.
3. Instalar en el móvil:
   - **Android (Chrome)**: abre la URL → menú ⋮ → "Instalar aplicación".
   - **iPhone (Safari)**: abre la URL → botón Compartir → "Añadir a pantalla de inicio".

Notas: en la PWA el Excel/PDF se comparten con la hoja nativa del móvil. Los datos se guardan en
el propio móvil (en iPhone, la app instalada tiene su propio almacenamiento, distinto de Safari).

## Generar las apps nativas (opcional)
```bash
npm run android    # compila, sincroniza y abre Android Studio → ▶ Run (móvil por USB) o Build > Build APK
npm run ios        # compila, sincroniza y abre Xcode → elige tu iPhone → ▶ (requiere Mac)
```
Sin Android Studio: sube el proyecto a GitHub y ejecuta la acción **Android APK** (pestaña Actions);
el APK aparece como artefacto descargable.

Para publicar en Google Play / App Store hacen falta las cuentas de desarrollador
(Google 25 $ pago único, Apple 99 $/año) y firmar la app desde Android Studio / Xcode.

## Estructura
```
src/app/core/        lógica y estado
  constants.ts       plantilla inicial, rivales, opciones tácticas
  match-logic.ts     funciones puras (crono, incidencias, tiempos muertos…) + tests
  match-store.ts     estado con signals, persistencia con effect en localStorage
  dialog.service.ts  diálogos y avisos propios (sustituyen prompt/alert/confirm)
  export.service.ts  Excel (write-excel-file) y PDF (jsPDF); en móvil abre "Compartir"
src/app/features/    top-bar, match-panel, scoreboard, live-panel, roster-editor, summary-card
```

## Cambiar datos fijos
- Jugadores iniciales y rivales: `src/app/core/constants.ts`
- Duración de cada parte: `TOTAL_PERIOD_SECONDS` en el mismo archivo
- Nombre/ID de la app: `capacitor.config.ts`
