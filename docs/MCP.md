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
| Preparar un correo y enviarlo son dos herramientas, y la que envía no recibe texto | Que el «sí» sea a un resumen y no a lo que va a salir |
| En el cuerpo que escribe el agente no se admiten direcciones web | Un «haz clic aquí» que lleva a otro sitio |
| El enlace de una propuesta caduca, se anula y se guarda hasheado | Que una propuesta quede abierta en internet para siempre |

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
| `mi_catalogo` | **Todos** los identificadores del negocio, en una llamada |
| `ver_cotizacion` | Una cotización entera: líneas, totales, margen y cronograma |
| `seguimiento` | El pipeline visto desde lo que hay que hacer, en cuatro listas |

`seguimiento` es el radar: cotizaciones emitidas que llevan días sin respuesta,
facturas de venta vencidas con saldo, cuotas que vienen y todavía no se han
facturado, y cotizaciones aprobadas que siguen sin cronograma. De cada
cotización viene **cuántas veces se abrió el enlace de su propuesta**, que es
el dato que convierte «tengo tres cotizaciones enviadas» en «a Nova Café se la
mandamos hace cuatro días y no la ha abierto». Cero vistas no prueba que no la
hayan visto: prueba que no la abrieron por un enlace de aquí.

Dos cosas que esta lista hace a propósito y conviene saber. Las facturas
vencidas son solo las de **venta**: una factura de proveedor vencida es algo
que debes tú, y no tiene sentido que aparezca en una lista desde la que se le
reclama a alguien. Y las cuotas salen aunque no tengan cotización detrás: las
que se anotan a mano en *Lo que viene* tienen `quote_id` nulo, y con un `join`
interno —como estuvo escrito durante una hora— desaparecían de la lista sin dar
ningún error. Una lista corta de más es el peor error posible en un radar.

`ver_cotizacion` existe por un motivo concreto. Un agente armó una cotización
completa por MCP y después, para decir cuánto sumaba, **rehízo la aritmética
por su cuenta**: no había herramienta que devolviera lo ya escrito. Le salió
bien de milagro. El impuesto se calcula línea a línea, sobre el neto de cada
línea ya redondeado, y recién entonces se suma; sumar primero y aplicar el
impuesto al total da otro céntimo, y ese céntimo es el que no cuadra delante
del cliente. Esta herramienta devuelve lo que guardó la base al emitir
—`quote_versions.totals` y `quote_version_costs`— y **no calcula nada**. Si
`totales` viene en nulo es que la cotización no tiene versión emitida: en este
CRM el total oficial nace al emitirla, igual que en la pantalla.

El margen no lo filtra la función: lo esconde la política
`quote_version_costs_select`, que es `app.can_see_costs`. A un rol comercial la
fila no le llega y `costos` vuelve en nulo sin que nadie lo compruebe aquí.

`mi_catalogo` es la que hace usables a las demás. Toda herramienta de escritura
pide identificadores, y antes de que existiera esta no había de dónde sacarlos:
un agente que quería anotar un gasto tenía que adivinar un uuid. Devuelve
empresas, cuentas, clientes, proveedores, servicios, las dos clases de
categoría, insumos, marcas, impuestos, las cotizaciones y los trabajos
abiertos, y las cuotas pendientes de documentar. Los costos de los insumos solo
salen si el dueño del token puede verlos: un token no amplía lo que su dueño ve.

Las cifras son las de tus pantallas, no una segunda versión: las trece semanas
las reparte el mismo código que dibuja la curva de Inicio, el resultado del
periodo el mismo que el lente «El mes», y los dos márgenes el mismo que
«Cada trabajo».

### Ámbito `escribir`

**Dinero**

| Herramienta | Qué hace |
|---|---|
| `anotar_movimiento` | Un movimiento en el libro de caja |
| `anotar_compra` | Una factura de proveedor |
| `registrar_cobro` | Un cobro, entero o parcial, atado a su documento |

**Fichas** — no mueven caja y se desactivan sin dejar agujero

| Herramienta | Qué hace |
|---|---|
| `crear_cliente` | Un cliente. Sin RUC no se le factura; sin correo no recibe avisos |
| `crear_proveedor` | Un proveedor, con su RUC, antes de la primera factura |
| `crear_insumo` | Un insumo de costo: lo que se consume al hacer un trabajo |
| `crear_servicio` | Un servicio del catálogo, que es lo que después se cotiza |
| `agregar_costo_a_servicio` | Una línea de la receta de un servicio |

**El ciclo comercial** — en este orden, y cada paso por su puerta

| Herramienta | Qué hace |
|---|---|
| `crear_cotizacion` | Abre una cotización en borrador. El número lo pone la base |
| `agregar_linea` | Una línea a partir de un servicio |
| `emitir_cotizacion` | La congela en una versión con su sha256 |
| `mover_cotizacion` | Enviada, en negociación, aprobada, rechazada, caducada |
| `poner_cronograma` | En cuántas cuotas se cobra. La suma tiene que dar el total |
| `emitir_documento` | La factura o boleta de una cuota |
| `enlace_de_propuesta` | Una dirección con la que el cliente abre la propuesta sin cuenta |

**Emitir no es enviar.** `emitir_cotizacion` congela la versión y deja el
estado en «enviada» sin que salga ningún correo. Confunde, y se sabe: a un
agente le pareció un error. No lo es, es el CRM: la pantalla llama a la misma
función `public.emitir_cotizacion`, que pone `status = 'sent'` ella sola. Si
por MCP se comportara distinto, la API y la pantalla contarían dos historias
del mismo documento, que es peor que el nombre del estado. Separar «emitida» de
«enviada» es una decisión de producto —su enum, su tablero, su pantalla—, no
algo que se cuele por la API.

**El cronograma va después de aprobar.** `guardar_cronograma` exige
`status = 'approved'` y una versión emitida, y además rol de finanzas: el
comercial aprueba, pero no arma el dinero previsto. El orden es emitir, mover a
aprobada, poner cronograma. Antes de eso el error es `cotizacion_no_aprobada`.

**Las condiciones de pago salen de la ficha de la empresa**
(`legal_entities.quote_terms`), y viajan dentro de la versión congelada. Si en
la propuesta no aparecen, es que ese campo está vacío.

**Trabajos**

| Herramienta | Qué hace |
|---|---|
| `anotar_horas` | Tiempo dedicado a un trabajo, en minutos |
| `actualizar_trabajo` | Su nombre, su estado o sus notas |

Nada de esto abre un camino nuevo a la base. Lo que ya tenía puerta se llama
por su puerta —`emitir_cotizacion`, `guardar_cronograma`, `emitir_documento`,
`add_quote_line_from_service`, `anotar_horas`— así que las validaciones de
negocio corren igual que cuando las dispara una persona: un cronograma que no
suma el total se le rechaza al agente por la misma razón y con el mismo
mensaje. Y lo que va por `insert` directo lo filtra la política de la tabla,
que exige rol dueño, administrador, finanzas o comercial; `mcp_llamar` ya se
hace pasar por el dueño del token antes de llegar ahí, así que **un token de
quien solo puede mirar no inserta, y el no lo dice la base.**

Lo que sigue cerrado a propósito: anular nada, borrar nada, pagarle a un
proveedor, mover dinero entre cuentas propias, tocar los interruptores del MCP
y crear o revocar llaves. Cambiar el precio o el costo esperado de un trabajo
tampoco: esos salen de la cotización que lo creó, y moverlos a mano rompería la
comparación entre lo cotizado y lo real.

Anotar **no mueve dinero de verdad**: registra que se movió. Y solo admite
movimientos operativos y comisiones bancarias; una apertura de saldo, un retiro
del dueño o un traslado entre cuentas propias se anotan a mano, porque cambian
lo que significa el resultado del mes.

Lo que un agente **no puede hacer** por aquí: pagar una factura de proveedor,
anular nada, borrar nada, emitir una nota de crédito, mover dinero entre
cuentas propias, cambiar el precio o el costo esperado de un trabajo, tocar los
interruptores del MCP, y crear o revocar llaves. Tampoco generar la propuesta
ni el PDF: la propuesta la dibuja la pantalla y el PDF sale de imprimirla, así
que un segundo dibujo por API acabaría enseñando otra cosa. Lo que sí da
`ver_cotizacion` es la ruta de la propuesta, para pasársela a una persona.

#### La propuesta que abre el cliente

`enlace_de_propuesta` devuelve una dirección del tipo
`https://tu-dominio/p/<64 hexadecimales>`. La abre cualquiera que la tenga, sin
cuenta y sin que se le pida nada, y enseña **la misma propuesta** que imprime el
CRM: es el mismo componente, no un segundo diseño dibujado aparte, porque dos
dibujos del mismo documento se desincronizan y nadie se entera.

Lo que sale por ahí son los precios que el cliente ya vio. **No salen costos ni
margen**, y no porque la pantalla los esconda: el retrato congelado no los
lleva, viven en `quote_version_costs`, que la función pública no mira.

La dirección se enseña **una sola vez**: lo guardado es su `sha256`, igual que
con los tokens de agente. Caduca —30 días por omisión, hasta 180—, se puede
anular, y cuenta las veces que se abrió. Acuñar una nueva no mata las
anteriores: eso rompería el correo que el cliente ya tiene en su bandeja.

El dominio sale de **Ajustes → Agentes → «Dirección de la app»**. Si está
vacío, la herramienta se niega y lo dice con ese nombre, en vez de inventarse
un dominio.

### Ámbito `enviar_correo`

#### Los tres avisos de cobranza

`escribirle_al_cliente` con un documento y una de tres plantillas:

- `factura_vencida` · solo si el plazo pasó y queda saldo
- `cuota_proxima` · solo si el plazo está por llegar y queda saldo
- `gracias_por_el_pago` · solo si de ese documento entró algo

Aquí el agente no escribe el cuerpo: lo redactan tres plantillas fijas y los
huecos los rellena la base. Es texto sin HTML, así que no puede llevar un
enlace disfrazado ni un píxel de seguimiento.

#### El correo de propuesta, que sí lo escribe el agente

Para el seguimiento comercial la regla de arriba no servía, y hay que decirlo
sin disimulo: **el cuerpo de este correo lo redacta el agente**. Un recordatorio
de pago y un «lo que conversamos el martes» no son el mismo género, y una
plantilla fija no puede recoger lo que se habló en una reunión. Es una decisión
del dueño del negocio, tomada a sabiendas.

Lo que **no** se movió es todo lo demás, y es donde está el diseño:

| Pieza | Quién la decide |
|---|---|
| El destinatario | La ficha del cliente. Nunca un argumento, en ninguna herramienta |
| El enlace a la propuesta | El servidor, al final del cuerpo |
| La firma | El servidor, con el nombre de Ajustes → Agentes |
| El texto | El agente — **esto es lo nuevo** |

Y son **dos** herramientas, no una:

1. `preparar_correo` recibe la cotización, un asunto y un mensaje, y devuelve el
   asunto y el cuerpo **exactos** que saldrían. No manda nada. Un mensaje que
   traiga `http://`, `https://` o `www.` se rechaza: si la prosa pudiera traer
   direcciones, el freno del destinatario no serviría de nada, porque bastaría
   un «haz clic aquí» apuntando a cualquier sitio.
2. `enviar_correo_preparado` recibe **solo el identificador del borrador**. No
   recibe texto.

Esa separación es el permiso. Entre las dos llamadas va el «sí» de una persona,
y como la segunda no puede tocar el texto, ese sí es un sí a algo que esa
persona leyó, no a un resumen que le contó el agente. El borrador caduca en un
día, y preparar otro de la misma cotización descarta el anterior: dos
borradores vivos del mismo documento es la receta para aprobar uno y mandar el
otro.

Los borradores no gastan cupo del tope diario. Viven en su propia tabla, y la
razón es sencilla: un borrador que nadie aprueba no es un correo.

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
