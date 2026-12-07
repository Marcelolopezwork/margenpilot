# Conectar tus agentes a Margen Pilot (MCP)

Esto deja que ChatGPT, Claude o cualquier cliente que hable MCP **lea** tus
cifras, **anote** movimientos y **le escriba a tus clientes** con tres avisos
fijos. Es la misma base de datos y las mismas reglas que la aplicación: lo que
te frena a ti, frena al agente.

Antes de lo práctico, lo que hay que tener claro:

> Un agente con permiso de escritura sobre tus finanzas y con capacidad de
> mandar correos puede hacer daño real. Un apunte mal hecho se anula y queda en
> la bitácora; **un correo enviado no se recoge.** Por eso la escritura y el
> correo nacen apagados, hay que encenderlos a mano, y el agente no elige
> destinatarios ni redacta el texto.

---

## 1. Los frenos, y por qué cada uno está ahí

| Freno | Qué impide |
|---|---|
| El token no se guarda, solo su `sha256` | Que quien se lleve la base se lleve llaves |
| Se enseña **una vez** al crearlo | Un secreto que se puede volver a leer deja de ser uno |
| Un token es de **una** organización, y eso no viaja en la petición | Que un agente pida «lo mismo, pero de la otra empresa» |
| Cada identificador que manda se comprueba contra esa organización | Que un token de una empresa escriba en la otra |
| Caduca siempre, y como máximo en un año | Que el olvido sea la configuración por defecto |
| Tres ámbitos por separado: `leer`, `escribir`, `enviar_correo` | Que lo que no concediste haya que revocarlo |
| Dos interruptores de organización, apagados al nacer | Que un ámbito concedido hace meses siga abierto hoy |
| Escribe por las mismas puertas que la pantalla | Que el agente se salte una validación de negocio |
| Actúa como la persona que creó el token | Que una llave tenga permisos propios, y que sobreviva a su dueño |
| Toda llamada deja rastro: token, herramienta, argumentos y qué pasó | Que no se pueda saber qué hizo un agente |
| El correo no tiene parámetro de destinatario | Que un agente invente a quién escribirle |
| La plantilla tiene que cuadrar con lo que dice el documento | Un reclamo a quien ya pagó |
| Un tope de correos por 24 horas, y el mismo aviso no sale dos veces al día | Un agente que reintenta porque no entendió la respuesta |

---

## 2. Sacar un token

**Ajustes → Agentes.** Lo lleva el dueño o un administrador; los demás roles no
ven esa pantalla porque la base no les enseña la tabla.

1. Pon un nombre que diga de quién es («ChatGPT de escritorio»). Es lo único
   que te dirá cuál revocar.
2. Marca qué puede hacer. Si solo va a consultar, deja `Leer` y nada más.
3. Elige la caducidad. 90 días es un buen valor por omisión.
4. **Copia el token.** Empieza por `mp_live_` y es la única vez que se ve.

En la lista queda su prefijo (`mp_live_a1b2c3d4…`), que sirve para reconocerlo
sin revelarlo. Revocar marca la fila, no la borra: el rastro de lo que hizo
tiene que seguir ahí.

Si además quieres que anote o que escriba correos, enciende el interruptor que
corresponda en esa misma pantalla. Hacen falta las dos cosas: el ámbito del
token y el interruptor de la organización.

## 3. Conectar el cliente

La dirección es:

```
https://veocqvmywodeizuvnssn.supabase.co/functions/v1/mcp
```

El token va **en el encabezado**, nunca en la URL: una URL acaba en el
historial y en los registros del servidor.

En Claude Code o Claude de escritorio, en la configuración de servidores MCP:

```json
{
  "mcpServers": {
    "margen-pilot": {
      "type": "http",
      "url": "https://veocqvmywodeizuvnssn.supabase.co/functions/v1/mcp",
      "headers": { "Authorization": "Bearer mp_live_tu_token_aqui" }
    }
  }
}
```

Para comprobar desde la terminal que contesta:

```bash
curl -sS -X POST https://veocqvmywodeizuvnssn.supabase.co/functions/v1/mcp -H 'Authorization: Bearer mp_live_tu_token_aqui' -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

`tools/list` devuelve **solo** las herramientas que ese token puede usar de
verdad: si tiene `escribir` pero el interruptor está apagado, las de escritura
no aparecen, para que el agente no lo intente.

## 4. Las herramientas

### Ámbito `leer`

| Herramienta | Qué contesta |
|---|---|
| `cuanto_tengo` | El dinero de hoy, por moneda y por cuenta |
| `cuanto_me_deben` | Ventas sin cobrar, con su antigüedad por tramos |
| `cuanto_debo` | Facturas de proveedor sin pagar, con su antigüedad |
| `me_alcanza` | Las trece semanas que vienen y la semana en que la caja cruza a cero |
| `como_voy` | El resultado de un periodo por moneda, con el impuesto aparte |
| `cuanto_deja_cada_trabajo` | Margen cotizado contra real, y lo que deja la hora |
| `buscar_cliente` | El identificador de un cliente por nombre o RUC |

Las cifras son las de tus pantallas, no una segunda versión: las trece semanas
las reparte el mismo código que dibuja la curva de Inicio, el resultado del
periodo el mismo que el lente «El mes», y los dos márgenes el mismo que
«Cada trabajo».

### Ámbito `escribir`

| Herramienta | Qué hace |
|---|---|
| `anotar_movimiento` | Un movimiento en el libro de caja |
| `anotar_compra` | Una factura de proveedor |
| `registrar_cobro` | Un cobro, entero o parcial, atado a su documento |

Anotar **no mueve dinero de verdad**: registra que se movió. Y solo admite
movimientos operativos y comisiones bancarias; una apertura de saldo, un retiro
del dueño o un traslado entre cuentas propias se anotan a mano, porque cambian
lo que significa el resultado del mes.

Lo que un agente **no puede hacer** por aquí: pagar una factura de proveedor,
emitir un documento de venta, aprobar una cotización, anular nada, tocar el
catálogo, los precios o la configuración.

### Ámbito `enviar_correo`

`escribirle_al_cliente` con un documento y una de tres plantillas:

- `factura_vencida` · solo si el plazo pasó y queda saldo
- `cuota_proxima` · solo si el plazo está por llegar y queda saldo
- `gracias_por_el_pago` · solo si de ese documento entró algo

El agente no escribe el cuerpo y no elige el destinatario: la dirección sale de
`clients.email` de tu organización y los huecos los rellena la base. Es texto
sin HTML, así que no puede llevar un enlace disfrazado ni un píxel de
seguimiento.

## 5. Lo que tienes que poner tú (Resend)

La clave de Resend y el dominio verificado son tuyos y **no van en el
repositorio**: viven en las variables de la Edge Function.

1. En [resend.com](https://resend.com) verifica tu dominio y crea una API key.
2. En Supabase → *Edge Functions* → *Secrets* (o
   `supabase secrets set NOMBRE=valor`), añade:

```
RESEND_API_KEY=re_tu_clave
MCP_CORREO_REMITENTE=facturacion@tudominio.com
```

3. En **Ajustes → Agentes**, pon el remitente y el nombre que firma, el tope
   diario, y enciende el correo.

`SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` las pone Supabase sola; no hay que
tocarlas, y la `service_role` no se escribe en ningún archivo del proyecto.

## 6. Desplegar

Primero la migración, después la función.

```bash
supabase functions deploy mcp
```

`supabase/config.toml` lleva `verify_jwt = false` para la función `mcp`, y hace
falta: por omisión la pasarela exige un JWT de Supabase en `Authorization`, y
ahí va el token del agente, que no lo es. Eso no deja la función abierta: lo
primero que hace es resolver el token contra `api_tokens`, y sin token válido no
contesta nada.

## 7. Cuando algo no funciona

Los errores vienen con su código y su explicación. Los que vas a ver:

| Código | Qué pasa |
|---|---|
| `token_invalido` | Ese token no existe. Mira el prefijo en Ajustes → Agentes |
| `token_caducado` / `token_revocado` | Crea otra llave |
| `token_sin_dueno` | Quien creó la llave ya no es miembro activo |
| `ambito_insuficiente` | A la llave le falta ese ámbito |
| `escritura_apagada` / `correo_apagado` | El interruptor de la organización está cerrado |
| `no_es_de_tu_organizacion` | Un identificador de otra organización |
| `la_plantilla_no_cuadra` | El aviso no corresponde a lo que dice el documento |
| `ya_se_mando` | Ese aviso de ese documento ya salió hoy |
| `tope_de_correos` | Se alcanzó el tope de 24 horas |
| `demasiadas_llamadas` | Más de 120 llamadas en un minuto con la misma llave |

Todo queda en **Ajustes → Agentes**: las últimas llamadas con su resultado y los
correos que salieron con su id de Resend.

## 8. Por dentro

| Pieza | Dónde |
|---|---|
| Tablas, puertas y la única entrada | `supabase/migrations/20261205140000_los_agentes_entran_por_una_puerta.sql` |
| La Edge Function | `supabase/functions/mcp/index.ts` |
| Catálogo, protocolo, plantillas y resúmenes | `src/mcp/` |
| Copias para Deno (generadas) | `supabase/functions/mcp/vendor/`, con `npm run vendorizar` |
| Pantalla | `src/pages/settings/Agentes.tsx` |
| Aserciones de la base | `supabase/tests/invariants.sql`, sección F5-6 y F5-7 |

La función `mcp_llamar` es la única puerta y **solo** la puede ejecutar
`service_role`: dentro se hace pasar por el dueño del token, así que concederla
a un usuario con sesión sería regalar suplantación. No lanza excepciones nunca
—devuelve `{ok:false, error, mensaje}`—, porque una excepción se llevaría atrás
la fila del registro de llamadas, que es justo la que hay que conservar cuando
algo sale mal.
