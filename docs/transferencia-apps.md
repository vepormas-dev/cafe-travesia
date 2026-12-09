# Transferencia de la app Café Travesía a las cuentas del cliente

App: **Café Travesía Academia** · bundle / paquete `co.cafetravesia.app`
Hoy vive en: Apple Developer de Grupo Ve Por Más (Team ID `8KLQR9X7ML`, app ASC `6820117851`), Google Play de Grupo Ve Por Más, Expo/EAS `@grupovepormas/cafe-travesia` (projectId `11e514a1-d4ef-4525-88bb-5e0dd3256002`) y Firebase `cafe-travesia-co`.

Una transferencia **no cambia** el nombre, el ícono, el paquete ni los usuarios: la misma app pasa de dueño, con sus calificaciones, descargas e historial. Nadie tiene que reinstalar nada.

## 1. Qué tiene que tener listo el cliente

| Cuenta | Requisito | Qué nos envía |
|---|---|---|
| **Apple Developer Program** como organización (Café La Montaña S.A.S.) | Inscripción aprobada con número D-U-N-S, y los acuerdos aceptados en App Store Connect › Acuerdos | **Team ID** (Membership) y el **Apple ID del Account Holder** |
| **Google Play Console** como organización | Cuenta verificada (identidad y D-U-N-S), pago de los USD 25 hecho | **ID de la cuenta de desarrollador** (Play Console › Configuración › Detalles de la cuenta) |
| **Expo** (expo.dev) | Una cuenta gratuita o una organización | El **nombre de usuario u organización** |
| **Google (Firebase)** | Un correo de Google de la empresa | El **correo** para darle rol de propietario |

Ninguna contraseña se comparte: cada paso se hace por invitación o por solicitud de transferencia.

## 2. Orden recomendado

1. **Firebase** y **Expo** primero (no afectan a la app publicada).
2. **Google Play**: se puede transferir en cuanto la cuenta del cliente esté verificada.
3. **App Store**: Apple solo permite transferir apps con **al menos una versión publicada**. La 1.0.1 está en revisión; en cuanto Apple la apruebe y esté a la venta, se puede transferir.

## 3. Pasos por plataforma

### Firebase (`cafe-travesia-co`)
1. Google Cloud › IAM › Conceder acceso: correo del cliente con el rol **Propietario**.
2. El cliente acepta la invitación. Desde ese momento puede quitarnos el acceso cuando quiera.
3. No cambia nada en la app: el inicio de sesión con Google y las notificaciones siguen funcionando igual.

### Expo / EAS
1. expo.dev › proyecto `cafe-travesia` › Settings › **Transfer project** a la cuenta del cliente.
2. En el repositorio, `apps/mobile/app.json` › `expo.owner` pasa de `grupovepormas` al usuario del cliente (el `projectId` no cambia).
3. La llave de firma de Android (upload key) viaja con el proyecto. Las credenciales de iOS se regeneran con el equipo nuevo en el primer build (`eas credentials`).

### Google Play
1. Play Console (cuenta actual) › **Transferir apps** › ID de la cuenta del cliente y la app `co.cafetravesia.app`.
2. El cliente acepta la solicitud en su Play Console.
3. Se conservan la ficha, las reseñas, los usuarios y la **firma de apps de Google Play**, así que las actualizaciones siguientes se instalan sin problema y los App Links (`/.well-known/assetlinks.json`) siguen válidos.
4. Después: el cliente crea su cuenta de servicio para publicar desde EAS (`eas submit`) si quiere seguir publicando con el mismo flujo.

### App Store
Requisitos de Apple antes de empezar: una versión publicada, ninguna versión en revisión ni pendiente de publicar, y los acuerdos aceptados en las dos cuentas.

1. **Antes de iniciar**, en Vercel agrega el Team ID del cliente a `APPLE_TEAM_ID` separado por coma (`8KLQR9X7ML,<TEAM_ID_CLIENTE>`) y despliega: así los enlaces universales funcionan antes y después del cambio.
2. App Store Connect (Account Holder actual) › Apps › Café Travesía Academia › Información de la app › **Transferir app**: Team ID y Apple ID del Account Holder del cliente.
3. El Account Holder del cliente acepta en su App Store Connect (tiene 60 días).
4. **Sign in with Apple**: hoy no hay usuarios registrados con Apple (3 con Google y 4 con correo), así que no hace falta migrar identificadores. Si llega a haberlos antes de transferir, hay que generar los identificadores de transferencia de Apple antes del paso 2.
5. **Notificaciones**: con el equipo nuevo hay que subir su llave APNs a EAS (`eas credentials`) y a Firebase. Las notificaciones de iOS dejan de llegar hasta que se suba.
6. Al terminar, deja en `APPLE_TEAM_ID` solo el Team ID del cliente.

## 4. Qué queda en el código

- `apps/web/src/app/.well-known/apple-app-site-association/route.ts` acepta varios Team ID (variable `APPLE_TEAM_ID`).
- `apps/web/src/app/.well-known/assetlinks.json/route.ts` usa `ANDROID_SHA256_FINGERPRINTS` (la huella de la firma de Google Play no cambia con la transferencia).
- El sitio web, la base de datos y los pagos (Wompi) **no** se mueven con la app: siguen en Vercel y en el hosting de cafetravesia.co.
