# Publicador ML

App Android personal (Ionic + React + Capacitor, igual que Actas) para publicar y administrar artículos en
Mercado Libre México con la API oficial. Sin servidor: el inicio de sesión, los tokens y las llamadas van
directo del teléfono a Mercado Libre.

## Qué hace

- **Mis publicaciones:** activas, pausadas o todas; precio, disponibles y vendidos.
- **Nueva publicación:**
  1. Fotos con la cámara o desde la galería (la primera es la portada).
  2. Opcional: **Pedir a Claude** comparte las fotos con una petición a la app de Claude; copias el JSON que
     responde y tocas **Pegar respuesta** para llenar título, descripción, precio, condición, marca y modelo.
  3. Título → Mercado Libre sugiere la categoría (y a veces la marca).
  4. Condición y las características obligatorias de esa categoría (se pueden mostrar las opcionales).
  5. Precio, cantidad, tipo de publicación (clásica, premium…), garantía y descripción.
  6. **Revisar y publicar:** sube las fotos, valida con Mercado Libre (`/items/validate`) y pide confirmación.
- **Detalle:** cambiar precio, disponibles y descripción; pausar, reactivar, finalizar y abrir en Mercado Libre.

## Configuración (una vez)

1. Aplicación en developers.mercadolibre.com.mx (*Mis aplicaciones*), ya registrada como "Publicador personal":
   Redirect URI `https://github.com/dscabsa/publicador-ml`, flujos Authorization Code + Refresh Token, PKCE,
   permiso *Publicación y sincronización* de lectura y escritura.
2. En la app: **Ajustes** → App ID, Secret Key (y la Redirect URI si cambia) → **Iniciar sesión**.

La Secret Key y los tokens se guardan solo en el teléfono (Preferences); no van en el código ni en el repo.
Como la Secret Key queda en el dispositivo, el APK es para uso personal: no lo compartas ya configurado.

### Cómo funciona el inicio de sesión sin página

Se abre la autorización de Mercado Libre en un navegador interno (`cordova-plugin-inappbrowser`). Cuando
Mercado Libre redirige a la Redirect URI, la app toma el `code` de la URL y cierra el navegador antes de que
la página cargue. Luego canjea el código por el token (con PKCE) y lo renueva solo con el refresh token.

Todas las llamadas usan `CapacitorHttp` (`capacitor.config.ts`): la API de Mercado Libre responde 403/405 al
preflight CORS, así que desde el WebView normal no funcionarían. Por eso la app no sirve en el navegador
(`npm run dev` solo para ver pantallas).

## Conseguir el APK (GitHub Actions)

Sube el contenido de esta carpeta al repo `dscabsa/publicador-ml`. El workflow `.github/workflows/apk.yml`
compila en cada push; en *Actions* descarga **publicador-ml-apk** cuando termine en verde (5 a 10 minutos).

## Actualizaciones desde la app

Cada push a `main` compila el APK y lo publica como Release `v1.0.<n>` (n = número de corrida = versionCode).
La app revisa el último Release al abrir (aviso en Inicio) o en **Ajustes > Buscar actualización**, descarga
el APK y abre el instalador de Android (la primera vez pide permitir instalar apps desde Publicador ML).

Para que Android instale una versión encima de otra, todas van firmadas con la misma llave. El workflow la toma
de dos secretos del repo (*Settings > Secrets and variables > Actions*): `KEYSTORE_BASE64` (el .jks en base64)
y `KEYSTORE_PASSWORD`. Sin ellos compila con una llave temporal y no publica Release. La llave no está en el repo;
si se pierde, hay que desinstalar la app y empezar con una nueva.

## Compilar en tu computadora

Requisitos: Node.js 20+, Android Studio.

```bash
npm install
npm run build
npm run android:setup   # crea android/, agrega permisos de cámara y fotos y sincroniza
npx cap open android
```

Cada vez que cambies código: `npm run build && npx cap sync android`.

## Estructura

```
src/
  pages/      Inicio (mis publicaciones), Nueva, Detalle, Ajustes
  services/   ajustes.ts (Preferences), auth.ts (OAuth + PKCE), ml.ts (API), claude.ts (compartir / pegar),
              actualizar.ts (Release de GitHub → instalador)
scripts/      android-setup.sh, generar_iconos.py
resources/    íconos de Android generados de icono-negro.png
icono-negro.png  imagen de la app (fuente del ícono)
```

Para cambiar el ícono: reemplaza `icono-negro.png` (cuadrado, ideal 1024×1024) y corre
`python3 scripts/generar_iconos.py`.

## Pendiente / ideas

- Preguntas y ventas (requiere el permiso correspondiente en el DevCenter).
- Plantillas para artículos parecidos.
- Variaciones (tallas, colores) y envío por publicación (hoy usa la configuración de la cuenta).
- Algunas categorías nuevas piden `family_name` (modelo "User Products"); si Mercado Libre lo marca al
  validar, hay que agregarlo.
