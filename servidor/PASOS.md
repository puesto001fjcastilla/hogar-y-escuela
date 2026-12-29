# Encender el cobro mensual

El cobro está programado pero apagado (`COBRO=false` en `nube.js`). Se enciende al final, cuando todo lo demás esté probado.

Las claves se escriben solo en el panel de Cloudflare. Nunca en este repositorio, que es público, ni en un chat.

## 1. Cloudflare

1. Crea una cuenta gratuita en https://dash.cloudflare.com.
2. En **Workers**, crea una aplicación importando este repositorio de GitHub. Comando de publicación: `npx wrangler deploy`.
3. Apunta la dirección que te dé, parecida a `https://hogar-y-escuela.TU-CUENTA.workers.dev`.

Desde entonces, cada cambio que se suba a GitHub se publica también ahí.

## 2. Stripe, primero en modo de prueba

1. Crea una cuenta en https://dashboard.stripe.com.
2. Crea un producto con un precio **recurrente mensual**. Apunta el identificador del precio, que empieza por `price_`.
3. En los ajustes de pagos, limita a **una suscripción por cliente**, y activa el **portal de clientes** permitiendo cancelar.
4. En los ajustes de suscripciones, elige **cancelar** cuando fallen todos los reintentos de cobro.
5. Crea un webhook hacia `https://TU-DIRECCION/api/stripe` con estos avisos: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated` y `customer.subscription.deleted`.

## 3. Firebase

En **Configuración del proyecto → Cuentas de servicio**, genera una clave privada. Se descarga un archivo JSON que da acceso a todos los datos: bórralo del ordenador después del paso 4.

## 4. Secretos en Cloudflare

En la aplicación, **Settings → Variables and Secrets**, añade cada uno como **Secret**:

| Nombre | Valor |
|---|---|
| `STRIPE_CLAVE` | Clave secreta de Stripe |
| `STRIPE_FIRMA` | Secreto de firma del webhook |
| `STRIPE_PRECIO` | Identificador del precio |
| `FIREBASE_CUENTA` | Contenido completo del archivo JSON |
| `ADMIN_CORREO` | Correo con el que administras la app |

## 5. Encender

1. En Firebase Authentication, añade la dirección nueva a los dominios autorizados.
2. Con el cobro encendido en pruebas, comprueba: pagar, cancelar, un cobro fallido y un código.
3. Da un código a las personas que ya usan la app, antes de cambiar las reglas.
4. Publica `servidor/firestore.cobro.rules` en Firestore y permite el registro de usuarios en Authentication.
5. Repite el paso 2 de Stripe en modo real y cambia sus tres secretos.
6. Pon `COBRO=true`, publica la versión y haz que la dirección antigua lleve a la nueva.

## Antes de cobrar de verdad

- Alta fiscal, IVA y facturas: consúltalo con una gestoría.
- Aviso legal, condiciones, privacidad y derecho de desistimiento, con los datos de quien vende.
- Revisar que ningún dibujo se parezca demasiado a personajes registrados.

## Comprobar el servidor

`node servidor/prueba.mjs` simula pagos, cancelaciones y códigos sin usar la red.
