# Margen Pilot · hoja de conexión para un agente

Esto es todo lo que necesita un bot para conectarse. No hace falta nada más,
y no hay que cambiar nada en ningún servidor web.

---

## Lo primero: la API **no** está en el dominio del CRM

`crm.thepublisherlab.com` sirve **solo la aplicación web** (HTML, JavaScript y
hojas de estilo) desde un alojamiento compartido de SiteGround. **Ahí no hay
ninguna API.** Cualquier ruta que se pida en ese dominio —`/api/...`,
`/api/mcp`, lo que sea— devuelve la misma página de la aplicación, porque el
servidor tiene un «catch-all» que manda todo a `index.html`. Eso no es un
endpoint caído ni un filtro anti-bot: es que esa ruta nunca existió.

Por lo mismo, **no hay que pedirle a SiteGround que desactive su verificación
anti-bot.** Ese filtro protege el sitio web y no tiene nada que ver con esta
conexión. Desactivarlo no arreglaría nada y dejaría el sitio más expuesto.

La API vive en otro sitio, en Supabase, detrás de su propia puerta:

```
https://veocqvmywodeizuvnssn.supabase.co/functions/v1/mcp
```

Ese endpoint está activo, no tiene captcha ni verificación de navegador, y
acepta peticiones automáticas. Comprobado: contesta `HTTP 401` con un JSON en
castellano a quien llega sin llave.

---

## Protocolo

**MCP sobre HTTP, JSON-RPC 2.0.** Un solo endpoint, método `POST`, siempre.

| | |
|---|---|
| URL | `https://veocqvmywodeizuvnssn.supabase.co/functions/v1/mcp` |
| Método HTTP | `POST` (también responde `OPTIONS` para CORS) |
| `Content-Type` | `application/json` |
| Autenticación | `Authorization: Bearer mp_live_…` |
| Versión de protocolo | `2024-11-05` |

**El token va en el encabezado, nunca en la URL.** Una URL acaba en el
historial del navegador y en los registros del servidor; un encabezado, no.

**El token hace falta desde la primera llamada, `initialize` incluida.** No hay
fase de descubrimiento anónima: sin encabezado `Authorization` el endpoint
contesta `401` y no mira nada más. Si el cliente MCP intenta `initialize` sin
credenciales y se rinde al ver el `401`, hay que configurarle el encabezado
antes de que arranque, no después.

### Métodos aceptados

- `initialize`
- `ping`
- `tools/list`
- `tools/call`
- cualquier `notifications/*` (se acepta y no devuelve nada, como manda MCP)

Cualquier otro método devuelve error de método desconocido.

---

## Las tres llamadas, tal cual

### 1. Saludo

```bash
curl -sS -X POST https://veocqvmywodeizuvnssn.supabase.co/functions/v1/mcp \
  -H 'Authorization: Bearer mp_live_TU_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05"}}'
```

### 2. Qué puede hacer esta llave

```bash
curl -sS -X POST https://veocqvmywodeizuvnssn.supabase.co/functions/v1/mcp \
  -H 'Authorization: Bearer mp_live_TU_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
```

`tools/list` devuelve **solo** las herramientas que esa llave puede usar de
verdad, con su esquema de argumentos completo. Si el token tiene el ámbito
`escribir` pero el interruptor de la organización está apagado, las de
escritura **no aparecen** —para que el agente no las intente y no haya que
explicarle un rechazo. Es decir: esa respuesta es la lista real, no un catálogo
teórico. Conviene fiarse de ella antes que de cualquier documentación.

### 3. Usar una herramienta

```bash
curl -sS -X POST https://veocqvmywodeizuvnssn.supabase.co/functions/v1/mcp \
  -H 'Authorization: Bearer mp_live_TU_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"cuanto_tengo","arguments":{}}}'
```

### Para un cliente MCP con archivo de configuración

```json
{
  "mcpServers": {
    "margen-pilot": {
      "type": "http",
      "url": "https://veocqvmywodeizuvnssn.supabase.co/functions/v1/mcp",
      "headers": { "Authorization": "Bearer mp_live_TU_TOKEN" }
    }
  }
}
```

---

## Las herramientas

### Ámbito `leer`

| Herramienta | Qué contesta | Argumentos |
|---|---|---|
| `cuanto_tengo` | El dinero de hoy, por moneda y por cuenta | ninguno |
| `cuanto_me_deben` | Ventas sin cobrar, con antigüedad por tramos | ninguno |
| `cuanto_debo` | Facturas de proveedor sin pagar, con antigüedad | ninguno |
| `me_alcanza` | Las trece semanas que vienen y la semana en que la caja cruza a cero | ninguno |
| `como_voy` | El resultado de un periodo, por moneda, con el impuesto aparte | `desde`, `hasta` (AAAA-MM-DD) |
| `cuanto_deja_cada_trabajo` | Margen cotizado contra real, y lo que deja la hora | ninguno |
| `buscar_cliente` | El identificador de un cliente por nombre o RUC | `texto` |

Las de «ninguno» aceptan opcionalmente `empresa` si hay más de una. Sin ese
argumento responden de todas las que alcanza la llave.

### Ámbito `escribir` (apagado por omisión)

| Herramienta | Argumentos obligatorios |
|---|---|
| `anotar_movimiento` | `cuenta`, `direccion` (`in`/`out`), `importe`, `concepto` |
| `anotar_compra` | `empresa`, `proveedor`, `importe`, `moneda` (`PEN`/`USD`) |
| `registrar_cobro` | `documento`, `cuenta`, `importe` |

Cada una acepta bastantes argumentos opcionales más. El esquema exacto lo
devuelve `tools/list`; no hay que adivinarlo.

### Ámbito `enviar_correo` (apagado por omisión)

| Herramienta | Argumentos |
|---|---|
| `escribirle_al_cliente` | `documento`, `plantilla` |

`plantilla` es una de tres: `factura_vencida`, `cuota_proxima`,
`gracias_por_el_pago`. **El agente no elige el destinatario y no escribe el
cuerpo**: la dirección sale de la ficha del cliente y el texto lo rellena la
base de datos. Y la plantilla tiene que cuadrar con lo que dice el documento,
o se rechaza: no se le puede reclamar a quien ya pagó.

---

## Errores: todos vienen explicados

Un rechazo llega como JSON con código y frase en castellano. Los que se ven:

| Código | Qué pasa |
|---|---|
| `token_invalido` | Esa llave no existe |
| `token_caducado` · `token_revocado` | Hay que crear otra |
| `ambito_insuficiente` | A la llave le falta ese ámbito |
| `escritura_apagada` · `correo_apagado` | El interruptor de la organización está cerrado |
| `no_es_de_tu_organizacion` | Un identificador que no pertenece a esta empresa |
| `la_plantilla_no_cuadra` | El aviso no corresponde a lo que dice el documento |
| `ya_se_mando` | Ese aviso de ese documento ya salió hoy |
| `tope_de_correos` | Se alcanzó el tope de 24 horas |
| `demasiadas_llamadas` | Más de 120 llamadas por minuto con la misma llave |

**Un error no se reintenta sin leerlo.** `ya_se_mando` y `tope_de_correos`
están ahí precisamente porque un agente que reintenta a ciegas manda el mismo
correo varias veces.

---

## De dónde sale el token

**Ajustes → Agentes**, dentro de la aplicación. Lo saca el dueño o un
administrador. Empieza por `mp_live_` y **se enseña una sola vez**: en la base
solo queda su `sha256`, así que nadie —ni el soporte, ni quien administre la
base— puede volver a leerlo. Si se pierde, se revoca y se crea otro.

Cada llave vale para **una** organización, y eso no viaja en la petición: no se
puede pedir «lo mismo, pero de la otra empresa».
