# Margen Pilot · Handoff

**Para quien abra una sesión nueva: lee esto primero y no empieces por otro sitio.**
Dice qué es el proyecto, qué funciona ya y qué falta, para no rehacer lo hecho.
Se actualiza al final de cada sesión que cambie algo.

Última actualización: **26 de noviembre de 2026**.

---

## 1. Qué es y para quién

Marcelo López dirige dos negocios y hoy los lleva con dos aplicaciones sueltas
—un cotizador y un panel de finanzas— más hojas de cálculo. Sus palabras:

> «Lo que quiero es juntar el cotizador con el dashboard financiero en un solo
> software y agregar lo que es el tema de pipeline y seguimiento.»

Eso es el producto. Todo lo que no sirva a esas tres piezas no entra.

Margen Pilot es además un **SaaS**, no una herramienta interna: la organización
de Marcelo es el primer cliente, no el único. Por eso hay planes, límites y
aislamiento entre organizaciones desde el primer día.

**Lo que lo distingue:** dos contabilidades separadas de verdad, y el margen
real visible por línea. El cotizador anterior confundía margen con markup, y
ese error es el que este producto existe para no repetir.

### Las dos entidades de Marcelo

| Entidad legal | Marca | Moneda | Impuesto | País |
|---|---|---|---|---|
| 3 Brothers MKT SAC | Nlima | PEN | IGV 18 % | Perú |
| The Publisher Ventures LLC | The Publisher Lab | USD | sin impuesto | EE. UU. |

Son **dos libros contables**, no dos vistas del mismo. Ninguna cifra los mezcla.

---

## 2. Dónde vive cada cosa

| | |
|---|---|
| Código | `github.com/Marcelolopezwork/margenpilot`, rama `main`, **público** (ADR-28) |
| Carpeta local | `~/Desktop/trabajos claudio/margen TPL` |
| Base de datos | Supabase, proyecto `veocqvmywodeizuvnssn`, organización `margen pilot`, plan free, Postgres 17 |
| Producción | `https://crm.thepublisherlab.com`, SiteGround, carpeta `crm.thepublisherlab.com/public_html` |
| Desarrollo | `npm run dev` → `http://localhost:5173` |
| Entregas | `entregas/`, dentro del proyecto. Los zips se quedan fuera de git por `*.zip`; lo demás (como `PROMPT-DISENO-MARGEN.md`) se versiona |
| Acceso de Marcelo | `info@thepublisherlab.com` **con contraseña** (ADR-32) |

Mientras el despliegue automático no tenga sus secretos, cada cambio viaja
como un zip que Marcelo sube a mano. Ese zip se escribe en `entregas/` y no en
un directorio temporal: él trabaja con la carpeta del proyecto abierta, y un
archivo fuera de ella es un archivo que no vuelve a encontrar.

El `.env` local está en `.gitignore` y lleva la URL del proyecto y la clave
publicable. Esa clave es pública por diseño: lo que protege la base es RLS, no
que la clave sea secreta.

---

## 3. Qué funciona hoy

Todo esto está **en producción y verificado contra la base real**, no solo
compilado.

### Base de datos · cuarenta migraciones

Las treinta y siete primeras están aplicadas en producción. La de compras
(F3-6) la ejecutó Marcelo el 23/11 pegando `supabase/seed/demo.sql` en el
editor SQL de Supabase, porque el modo automático no deja escribir en
producción desde aquí. Ese mismo archivo creó la organización **Margen Demo**,
que es donde viven los datos de prueba: va aparte de «Margen Pilot» porque
nada financiero se borra (INV-7), así que dentro de la organización real los
datos de prueba no se podrían quitar nunca. Se borra con
`supabase/seed/borrar-demo.sql`, que es una sola fila y un `on delete
cascade`.

La de los trabajos (F5) la aplicó el 24/11 por el mismo camino, y quedó
comprobada contra la base: tres trabajos, dos compras y un gasto atribuidos.

La de lo previsto (F5-3) la aplicó el 24/11 por el mismo camino.

**Las dos últimas —el cierre de conciliación y las horas— están escritas y
verificadas en la CI pero todavía no aplicadas en producción.** Se aplican
igual: `armar.sh` ahora admite varias y ya regeneró `supabase/seed/demo.sql`
con las dos dentro, en una transacción, borrando y volviendo a crear Margen
Demo para que traiga los datos nuevos.

```
20261028120000 foundations      esquema, tablas, disparadores, auditoría
20261028120100 rls              aislamiento entre organizaciones
20261028120200 entitlements     límites de plan con lock
20261028120300 lockdown         revoca lo que Supabase concede solo (ADR-25)
20261028120400 hardening        search_path fijo, techo de organizaciones
20261028120500 indices          auth.uid() fuera del bucle, FK indexadas
20261103120000 catalogos        servicios, ítems de costo, composición
20261103130000 cotizaciones     clientes, cotizaciones, líneas, costos
20261103140000 quitar_lineas    desactivar líneas sin borrarlas
20261103150000 precio_derivado  precio = costo × (1 + fee/100)
20261103160000 linea_desde_servicio  copiar una ficha a una línea
20261104120000 igv_opcional     casilla de IGV y detalle para el cliente
20261104130000 datos_para_el_pdf  contacto de la entidad y bucket de logos
20261104140000 entregables     incluye / no incluye copiados a la línea
20261104150000 copiar_entregables  la ficha los lleva consigo al cotizar
20261104160000 entregables_desactivables  quitar uno sin borrarlo
20261104170000 catalogo_por_entidad  cada ficha y cada costo son de una empresa
20261104180000 ficha_de_la_misma_entidad  no se cotiza con la ficha de la otra
20261104190000 costos_compartidos  una herramienta puede ser de las dos
20261104200000 conversion_declarada  la tasa se escribe en la línea, no se supone
20261104210000 ficha_convierte_costos  la ficha convierte al copiar
20261104220000 segundo_color   el color de acento de la marca
20261105120000 propuesta_a_medida  biblioteca de fotos y diseño por cotización
20261105130000 disenio_sin_pisarse  el diseño se parchea; foto por ficha
20261105140000 estado_en_negociacion  el estado que faltaba en la máquina
20261105150000 estados_con_bitacora   transiciones válidas; `status` deja de ser escribible
20261105160000 emision_inmutable      emitir congela el documento en una versión
20261105170000 cronograma_de_cobro    al aprobar nacen las cuotas previstas
20261106120000 el_dinero_existe       caja, cartera, asignaciones, saldos (INV-1..4)
20261106123000 cast_del_estado_de_cuota
20261109120000 gastos_recurrentes     la regla de lo que sale cada mes
20261110090000 un_gasto_que_no_se_puede_pagar  la puerta explica lo que la clave impide
20261110100000 una_transferencia_no_es_un_gasto  cabecera y patas (INV-5)
20261110110000 el_hecho_economico     la vista economic_facts (INV-6)
20261110120000 lo_que_compras_tiene_proveedor   proveedores y compras (INV-12, INV-13)
20261123120000 cuanto_deja_cada_trabajo  trabajos, atribución y job_margins (INV-14)
20261124120000 lo_puntual_tambien_es_caja  cobros y pagos previstos de una vez (INV-15.4)
20261124140000 lo_que_el_banco_dice  extracto, líneas y emparejamiento (INV-8)
20261125120000 hasta_aqui_esta_cuadrado  cierre de periodo y alta desde la línea (INV-8.8)
20261125130000 cuanto_tiempo_se_fue  horas por trabajo (INV-16)
```

### Pantallas

- **Acceso** con contraseña (principal) o enlace por correo (secundario)
- **Inicio** · la caja por moneda, «Por cobrar» y «Por pagar» —aparte, sin
  restarse—, la proyección de trece semanas y las cosas que hacer hoy. La
  puesta en marcha baja al final y solo asoma lo que falte
- **Configuración** · entidades, marcas, monedas, impuestos, cuentas, categorías
- **Catálogo** · servicios, ítems de costo, categorías de servicio
- **Comercial** · clientes, cotizaciones, y el editor: líneas desde una ficha
  de servicio con sus costos y precio derivado del fee, costos por línea
  agrupados en personal y herramientas, casilla de IGV, marca que firma, y
  dos salidas: **la propuesta** (pantalla propia donde se elige la variante
  de portada, la pareja tipográfica, los colores y una foto por lámina, y se
  imprime a PDF desde el navegador) y **el documento A4** sobrio, que se
  descarga de una
- **Emisión** · dentro del editor: emitir congela la cotización en una versión
  inmutable con su huella, reemitir crea la siguiente sin tocar la anterior, el
  estado solo se mueve por transiciones que la base acepta, anular exige
  motivo, y cada hecho queda en la bitácora. Cada versión emitida se puede
  reimprimir —A4 y propuesta en láminas— **desde su copia**, no desde la
  cotización de hoy
- **Cronograma de cobro** · aparece en el editor cuando la cotización se
  aprueba. Reparte el total de la versión aceptada en cuotas con fecha y
  cuenta de destino, con botones para pago único, 50/50 o tres cuotas. Una
  cuota prevista entra en la proyección de caja y **no** en «Por cobrar»
  (revisión §4.5). Se manda entera: o suma el total o no se guarda nada
- **Listado de cotizaciones** · filtros por estado y por cliente, y el
  **margen agregado ponderado** de lo que se está viendo, una cifra por
  moneda. Σ utilidad / Σ precio, nunca el promedio de porcentajes (§2.3)
- **Finanzas** · tres pestañas. **Caja**: saldos por moneda, cartera, libro de
  caja y «Mover dinero entre cuentas». **Compras**: lo que debes a proveedores
  con su IGV señalado como crédito fiscal, el alta —que enseña el desglose
  mientras se teclea y dice si el proveedor es nuevo—, el pago parcial o
  entero y la anulación con motivo. **Gastos fijos**: las reglas de lo que sale
  cada mes
- **Análisis** · dos lentes. **Resultado**: ingresos, gastos y resultado del
  periodo por moneda, el gráfico de barras mes a mes con su tabla,
  de qué cliente vino, en qué se fue, a quién se le pagó,
  y lo no operativo aparte. El periodo son meses y años completos, y el rango
  viaja a la base como filtro de fechas: la pantalla no recorta nada que la
  vista no haya decidido. **Trabajos**: cuánto deja cada trabajo y cuánto deja
  cada servicio, el margen cotizado contra el real sobre el mismo precio
  acordado, los que se están comiendo el margen y los que ya cuestan sin tener
  una factura emitida
- **Pipeline** · el tablero de lo que está en juego: las cotizaciones por
  estado, el valor de las enviadas y en negociación por moneda, las que llevan
  días sin moverse —según la bitácora, no la fecha de creación— y las que
  pasaron su plazo sin que nadie lo marcara. Mover es un desplegable y un
  botón, no arrastrar

### Datos reales que ya existen en producción

Organización `Margen Pilot` (plan `internal`), las dos entidades con sus marcas
e impuestos, monedas PEN y USD, nueve categorías financieras, dos cuentas de
caja (BCP soles en PEN, Mercury en USD), un cliente y una cotización de prueba.

### Verificación

- **496 pruebas** de Vitest: dinero, errores, formato, armazón, altas, el A4,
  la propuesta, la aritmética de la cotización, el panel de emisión, la
  reimpresión de una versión emitida, el reparto en cuotas, el margen
  agregado, la cartera, la pantalla de finanzas, la proyección de caja con sus
  salidas, los gastos fijos, la tasa efectiva, los destinos de una
  transferencia, el resultado del periodo, el margen por trabajo y por
  servicio, la atribución de un costo a su trabajo y el panel de inicio
- **284 aserciones** SQL en `supabase/tests/invariants.sql`
- CI en GitHub Actions: tipos, lint, pruebas, build, y las migraciones
  reaplicadas desde cero en cada push. El Postgres de la CI es pelado y no
  trae lo que Supabase pone encima, así que `supabase/stubs/auth.sql` y
  `supabase/stubs/storage.sql` lo suplen. Una migración que toque un esquema
  de Supabase que no esté ahí deja la CI roja.

---

## 4. Qué falta, por orden

### Lo siguiente de F2

Hechos el 4/11: F2-10 (estados con bitácora), F2-11 (versiones inmutables),
F2-13 (reemisión) y F2-14 (anulación con motivo). Hechos el 5/11: F2-15
(cronograma de cobro al aprobar) y F2-17 (listado con filtros y margen
agregado ponderado).

Hecho el 6/11: **F2-16 (cuota → documento → cobro)**, que esperaba a las
tablas de F3. El wireframe H-2 del backlog («aprobación → cronograma →
documento») queda cubierto entero.

Queda uno:

1. **PDF en el servidor con su propia huella** (F2-12). Hoy la reproducibilidad
   la da `snapshot_sha256`: el documento sale de la copia, pero lo dibuja el
   navegador. Un servicio que imprima con Chrome headless lo cerraría, y no
   toca hasta que haya envío por correo.

### F3 · Finanzas

Hecho el 6/11, **F3-1**: el libro de caja existe. `cash_movements` como única
fuente del dinero (INV-1), `billing_documents` como cartera,
`payment_allocations` uniendo las dos, la vista `account_balances` con la única
fórmula de saldo que hay, y cuatro puertas de escritura: `emitir_documento`,
`registrar_cobro`, `registrar_movimiento` y `anular_movimiento`. Pantalla
`/finanzas` con saldos por moneda, por cobrar con vencimientos, el libro y el
alta manual.

Hecho el 6/11, **F3-2**: el lente **Caja**. `proyeccion.ts` reparte las cuotas
esperadas en las trece semanas que vienen, e Inicio deja de ser la lista de
puesta en marcha y pasa a ser lo que decía el wireframe §4.1: la caja arriba y
por moneda con sus cuentas dentro, el consolidado como línea subordinada (y
solo si hay tasa cargada), «Por cobrar» aparte, la proyección y las acciones
próximas. La configuración baja al final y solo asoma lo que falte.

Tres reglas de la proyección, que se pueden «arreglar» sin querer y están
fijadas con pruebas: lo previsto cuenta (si no, la proyección solo vería lo
facturado, que es lo que no sirve para decidir); lo cobrado no cuenta (ya está
en el saldo, contarlo dos veces); y lo atrasado cae en la primera semana y se
señala, porque dejarlo en su semana pasada lo esconde y descartarlo afirma que
no se va a cobrar.

Hecho el 9/11, **F3-3**: las salidas fijas. `recurring_expenses` guarda la
regla —cuánto sale y cada cuánto— y `proyeccion.ts` la expande en las fechas
que le tocan. La proyección de trece semanas ya tiene las dos direcciones, su
neto y el saldo acumulado, y avisa de la semana en que cruza el cero. Hay
pantalla propia en `/finanzas/gastos-fijos`, y el alta de un movimiento puede
decir qué gasto fijo salda.

Dos reglas de esta parte, las dos fijadas con pruebas:

- **Un gasto fijo no mueve dinero.** Es una regla de proyección. Si generara
  movimientos solo, el saldo diría que pagaste algo que el banco no ha
  cobrado, y eso rompe INV-1 por donde más duele. Se paga registrando un
  movimiento como cualquier otro, con `p_recurring` para decir qué saldaba.
- **No se inventa deuda hacia atrás.** `starts_on` es cuándo empezó la
  suscripción en la vida real y puede ser de hace años; `recorded_on` es
  cuándo se anotó aquí. Las ocurrencias no empiezan antes de lo segundo,
  porque de los meses anteriores el sistema no tiene ninguna prueba y
  presumir que no se pagaron sería inventar un impago. Después de anotarlo, la
  ausencia de un pago sí significa algo.

Corregido el 10/11, **F3-3b**: el gasto que no se podía pagar. Un gasto fijo se
paga desde una cuenta **de su empresa y en su moneda**, y eso lo garantiza la
clave compuesta; pero lo garantizaba *sin explicarlo*, así que un gasto en
dólares a nombre de la empresa que solo tiene cuenta en soles acababa en
«falta un dato relacionado». Ahora el gate comprueba antes y contesta con los
nombres dentro, la pantalla solo ofrece los gastos que esa cuenta puede pagar,
el alta avisa si la empresa no tiene cuentas en esa moneda, y la empresa y la
moneda de un gasto **se pueden cambiar mientras no tenga ningún pago**
registrado (trampas #15 y #16).

Hecho el 10/11, **F3-4**: mover dinero entre cuentas propias (INV-5). La
cabecera `transfers` ata las dos o tres patas —la salida, la entrada y la
comisión si la hubo— y es lo que impide que un traslado parezca un ingreso y un
gasto del mismo tamaño. Cuatro decisiones, cada una con su estructura detrás:

- **La tasa no se teclea.** `fx_rate` es columna generada, destino ÷ origen, así
  que es la que aplicó el banco y no puede estar mal. El margen que el banco se
  quedó entre su tasa publicada y esta queda dentro de la cifra, que es lo
  honesto: nadie sabe cómo lo repartió.
- **En la misma moneda, lo que sale es lo que llega** (`check
  misma_moneda_mismo_importe`). Si llegó menos, lo que falta es una comisión y
  se anota como comisión, que además es gasto de verdad (`bank_fee` →
  `operating`) y aparece en el resultado en vez de desaparecer dentro de una
  tasa falsa.
- **Entre dos empresas no hay traslado interno.** Las dos claves compuestas
  llevan la misma `legal_entity_id`, así que la fila no existe; y el gate lo
  explica nombrando las dos empresas y qué anotar en su lugar: un préstamo, un
  aporte o una venta con su factura, que son dos hechos, uno en cada libro.
- **Anular media transferencia crea dinero.** `anular_movimiento` anula la
  transferencia entera, y un disparador diferido comprueba al cerrar la
  transacción que o están todas las patas o no está ninguna. Además, un
  movimiento `kind='transfer'` sin cabecera no se puede insertar, y una pata no
  se puede asignar a un documento: ese dinero no vino de ningún cliente.

Hecho el 10/11, **F3-5**: el hecho económico (INV-6), y con él la pantalla de
Análisis. La regla de qué cuenta y qué no está escrita **una vez**, en la vista
`economic_facts`: los documentos emitidos más los movimientos que no saldan
ninguno. De ahí sale todo lo demás sin que ninguna pantalla vuelva a filtrar
nada.

Lo que esa vista resuelve, y que a mano se habría roto el primer martes:

- **Una venta y su cobro son un solo hecho.** Mientras el movimiento no esté
  asignado, es su propio hecho —no se sabe qué saldaba—; en cuanto se asigna,
  manda el documento y el movimiento solo es dinero. Es la diferencia entre
  1.100 de ingreso y 2.200.
- **Las patas de una transferencia y los saldos de apertura no están**, por
  definición de la vista y no por un `where` que alguien pueda olvidar.
- **Lo no operativo sí está, con su clase puesta.** Un retiro del dueño se ve
  —pasó— pero no se resta del resultado, porque llamarlo gasto haría que el
  resultado dejara de significar lo que significa.
- **El IGV cobrado y el pagado se enseñan aparte** y nunca dentro del
  resultado: es dinero de la SUNAT que pasa por la cuenta.
- **Sin desglose, el neto es el importe entero.** No se inventa un IGV que
  nadie declaró.

Hecho el 10/11, **F3-6**: proveedores y compras (INV-12, INV-13). Las ventas y
las compras viven en la misma tabla, distinguidas por `direction`; `suppliers`
es una lista propia y no `clients` con una marca, porque a un proveedor no se
le cotiza. Pantalla `/finanzas/compras` con «Por pagar», el alta, el pago
parcial o entero y la anulación; «Por pagar» también en Inicio, aparte de «Por
cobrar»; y «A quién se le pagó» en Análisis.

Lo que resuelve, y por qué cada cosa es estructura y no aviso:

- **Una factura es gasto el día que llega.** Antes un gasto solo existía al
  pagarlo, así que un mes con compras a treinta días parecía el mejor del año
  y el siguiente, el peor.
- **El IGV soportado no es gasto.** Es crédito fiscal. El total se parte una
  vez con la fórmula de la base, el lente resta solo el neto, y el formulario
  enseña el desglose **mientras se teclea** en vez de después de guardar.
  Sin tasa dicha se usa la de la empresa; nunca un 18 % supuesto, porque una
  factura exonerada existe y un IGV inventado es crédito que no se tiene.
- **Una compra no la hace un cliente.** `check la_contraparte_concuerda`: la
  dirección decide cuál de las dos columnas se rellena, y la otra tiene que
  estar vacía. La fila contraria no existe.
- **La misma factura no entra dos veces**, ni con otras mayúsculas: índice
  único parcial sobre `(organización, proveedor, número)` para las vivas. Las
  anuladas quedan fuera a propósito, para que un número mal teclado se pueda
  reutilizar.
- **«Movistar» y «movistar» son el mismo proveedor.** Índice único sobre el
  nombre normalizado; el nombre se escribe en el alta y el proveedor se crea
  si no existe, porque nadie da de alta al casero antes de anotar el recibo.
- **Cobrar y pagar comparten un cuerpo.** `app.saldar_documento` deriva signo,
  contraparte y verbo de la dirección del documento, y las dos puertas
  públicas se niegan a la dirección que no les toca. Dos copias se habrían
  separado en el primer arreglo hecho en una y no en la otra, y entonces
  existirían dos definiciones de «cuánto queda».
- **Un ingreso no paga una factura de proveedor.** `app.respeta_los_topes`
  rechaza la asignación cuyo movimiento va al revés que su documento.
- **`anular_documento`**, que hacía falta desde que el número es único: marca,
  deja el motivo, se niega si hay dinero asignado y devuelve la cuota a
  `planned` para poder volver a emitirla.

Lo que falta, por orden:

0. ~~La comprobación de cuadre del extracto~~ · hecha el 26/11 (F4-4).
1. **Repartir una factura entre dos trabajos.** Hoy una compra pertenece a un
   trabajo o a ninguno. Si una imprenta factura dos campañas juntas, hay que
   pedir dos facturas o anotarla en la que pese más. Hace falta una tabla de
   reparto con su propio tope, como `payment_allocations`.
2. **Recordar el mapeo de columnas de cada banco.** Hoy lo adivina igual de
   bien cada vez, pero no lo guarda. Desde el 26/11 ya no se confirma —vive
   dentro de un `<details>` que solo se abre si no se leyó ninguna línea—, así
   que lo que queda por ahorrar es menos de lo que era.
3. **El `+` de acciones rápidas en móvil**, que el plan de interfaz describe y
   nunca se hizo. Hay tres cosas que se hacen de pie —anotar un movimiento,
   emitir el documento de una cuota, registrar un cobro— y falta la hoja que
   las ofrezca.

### F4 · Pipeline

Hecho el 10/11: el tablero. Con él **se acaban las pantallas del plan**: no
queda ninguna que sea un marcador, y `Pendiente.tsx` ya no existe.

Lo que añade sobre el listado de Comercial no es información —ahí estaba
toda— sino verlas repartidas por estado y moverlas sin abrirlas. Y una tercera
cosa, que es la que justifica la pantalla: **señala lo que no se ha movido**,
porque saca el último movimiento de la bitácora y no de la fecha de creación.

Tres decisiones, fijadas con pruebas:

- **El tablero es lo que está en juego**: enviadas y en negociación. Un
  borrador no ha salido y una aprobada ya se ganó —lo que queda es cobrarla, y
  eso vive en Finanzas—, así que ninguna entra en la cifra de arriba.
- **La cifra es el neto de la última versión emitida**, la que el cliente tiene
  en la mano. Una sin emitir no aporta cero: aporta «sin emitir». Sumar
  «todavía no se sabe» como cero hace que el total parezca completo.
- **Mover no es arrastrar**: un desplegable y un botón, porque aprobar crea el
  cronograma de cobro y porque arrastrar no funciona con teclado ni con lector
  de pantalla.

«Vencida» sigue siendo una decisión de una persona, no un cálculo: el tablero
solo deja de disimular que el plazo pasó.

### F5 · Cuánto deja cada trabajo

Hecho el 23/11. Es la pregunta con la que empezó el producto. Las dos cifras
que ya existían no la contestaban: el margen de una cotización dice lo que
**prometía** la propuesta, y el resultado del mes dice lo que pasó con **todo
junto**. Un trabajo rentable que se cobra en enero y se paga en marzo deja un
enero magnífico y un marzo malo, y ninguno de los dos meses dice nada del
trabajo.

Un trabajo (`jobs`) es **una línea de una cotización aprobada**, y lo crea el
disparador de estados al aprobar, igual que el cronograma de cobro. No se
crean a mano a propósito: así el margen siempre tiene un precio acordado con
el que compararse, y no uno que alguien pudo teclear después.

Las cuatro decisiones que mandan, todas en INV-14 y todas con aserciones
detrás:

- **El ingreso se deriva; el costo se atribuye.** Una cotización de tres
  líneas se factura con un documento por cuota, y ese documento no es de una
  línea: es de la cotización. Pero el reparto entre líneas ya está decidido
  —cada línea tiene su neto en la versión—, así que la parte del trabajo es
  `price_net / quote_net` de lo facturado. El costo no se puede derivar de
  nada: ninguna factura de proveedor sabe para qué trabajo era, y por eso
  `job_id` está en las compras y en los gastos y **no** en las ventas.
- **Los dos márgenes comparten denominador.** Cotizado `(acordado −
  estimado) / acordado` y real `(acordado − costo real) / acordado`, así que
  restarlos da puntos que significan algo. Calcular el real sobre lo facturado
  sería medir el calendario: un trabajo de 6 000 con 2 000 de costo y la
  primera cuota emitida daría 0 % en enero y 66 % en marzo sin que nada
  hubiera cambiado. Lo facturado se enseña al lado y no se llama margen.
- **La foto del día de la aprobación no se edita.** `price_net` y
  `expected_cost` no tienen UPDATE para `authenticated`, y
  `actualizar_trabajo` solo cambia nombre, estado y notas. Si el precio
  acordado se pudiera tocar, «cotizaste 45 %» sería una cifra que se acomoda
  al resultado.
- **El margen de un servicio se pondera**, Σutilidad ÷ Σacordado, nunca el
  promedio de los porcentajes. Y los cancelados quedan fuera: su precio
  acordado no se va a facturar, así que meterlos hundiría el margen con dinero
  que nadie perdió.

La atribución **no** se hace en la pantalla de Trabajos, sino donde se anota
el gasto: `registrar_compra` y `registrar_movimiento` ganaron `p_job`, y hay
`atribuir_compra` / `atribuir_gasto` para corregir después. Es el único
momento en que alguien se acuerda de para qué era. Las dos puertas se volvieron
a declarar enteras y se tiró la firma anterior: añadir un parámetro con valor
por defecto no reemplaza una función en Postgres, crea una sobrecarga, y
quedarían dos puertas de las que una no sabe de trabajos.

Análisis pasó a tener dos lentes: `/analisis/resultado` (lo que había) y
`/analisis/trabajos`. `Analisis.tsx` es ahora el armazón con las dos pestañas
y la pantalla de antes se llama `Resultados.tsx`.

### F5-2 · La proyección cuenta lo que sale

Hecho el 24/11. Era la pieza más barata que quedaba y la que más mueve la
cifra: el sistema sabía que debías 1 180 el día 30 y la curva de trece semanas
no se enteraba, porque solo miraba cobros previstos y gastos fijos. Era
optimista **por construcción**, que es la peor forma de equivocarse en una
cifra que existe para decidir si llegas a fin de mes.

Las facturas de proveedor sin pagar se convierten en salidas esperadas en vez
de proyectarse por su cuenta, así que la aritmética de las semanas sigue
escrita una sola vez y una compra vencida cae en la primera semana por la
misma regla que ya tenía una suscripción atrasada. Lo demás está en INV-15: lo
que falta por pagar y no el total, con el IGV dentro porque esto es caja y no
resultado, y por el vencimiento o, si no hay, por el día de la factura.

La nota de la tarjeta cuenta cosas distintas y no vencimientos: una
suscripción mensual aporta seis ocurrencias en trece semanas, y decir «6
gastos fijos» haría buscar cinco que no existen.

### F5-3 · Lo puntual también es caja

Hecho el 24/11. Con esto la proyección ve **las cuatro cosas** que mueven la
caja: los cobros de las cotizaciones, los gastos fijos, las facturas de
proveedor y los cobros y pagos de una sola vez.

Lo importante de esta pieza es que **no hay tabla nueva**.
`payment_schedule_items` se escribió el 5/11 con este comentario dentro:

> Nulos cuando la cuota no venga de una cotización. Hoy siempre vienen de una;
> en F3 habrá pagos previstos a proveedores que no tienen detrás ninguna, y
> por eso `direction` ya distingue entrada de salida.

Es decir: la tabla ya tenía `quote_id` nulable y `direction`, y lo que faltaban
eran las puertas —`guardar_previsto`, `saldar_previsto`, `quitar_previsto`—.
Una tabla nueva habría dejado dos definiciones de «dinero previsto», dos
índices para la proyección y dos sitios donde arreglar el mismo error.

Las decisiones están en INV-15.4. Las dos que más cuesta ver:

- **El estado se deriva del dinero, no de un botón.** Saldar crea el
  movimiento y la asignación, y el estado lo pone un disparador. Un «marcar
  como pagado» sería un estado que puede discrepar del dinero, y entonces la
  proyección tendría dos verdades.
- **El tope no se vigila, y es a propósito.** Una cuota de cotización no
  admite más de lo que vale, porque es un derecho de cobro acordado (INV-3).
  Un previsto es una estimación: si la cámara pactada en 3 000 costó 3 200,
  negarse a registrar el pago sería obligar a editar el plan para poder anotar
  la realidad.

Y de paso se arregló lo que la misma revisión dejó a la vista: **una cuota con
su documento cobrado a medias proyectaba el importe entero**. Una cuota de
5 000 con 2 000 ya en el banco proyectaba 5 000, que es el mismo dinero
contado dos veces en la única cifra que existe para no equivocarse.

### F5-4 · El gráfico mes a mes

Hecho el 24/11, a petición de Marcelo: «puro texto y números es medio denso».
Dentro de la tarjeta de cada moneda en Análisis → Resultado, una columna por
mes con dos barras, lo que entró y lo que salió.

**Los colores no son el verde y el rojo del resto de la app, y no es un
capricho.** El validador de paletas dice que ese par da ΔE 5,2 en
deuteranopia: ocho de cada cien hombres verían dos barras del mismo color,
pegadas y sin signo que las distinga. El azul y el ocre que se usan dan 22,6,
y pasan además la banda de luminosidad, el suelo de croma y el contraste
contra la superficie, en los dos temas por separado. Viven en `index.css`
como `--serie-entra` y `--serie-sale`. Para un número suelto el verde sigue
bien: viene con su signo y su texto.

Lo demás que gobierna el gráfico:

- **Una sola escala** para las dos series, la del mayor de los dos lados. Dos
  escalas en un mismo gráfico inventan una correlación que no está en los
  datos.
- **Ninguna cifra depende del color ni del ratón**: hay leyenda, cada columna
  es un botón que dice sus tres cifras al enfocarlo, y debajo hay una tabla
  con todos los meses.
- **Se etiquetan dos meses, no doce.** El de más y el de menos, con una
  palabra y no con el importe: «S/ 11,756.00» mide noventa píxeles y la
  columna cincuenta y dos, así que el número se saldría y pisaría al vecino.
- **Un mes sin una sola operación no es «el peor»**: es un mes sin datos.
- **La serie sale de los mismos hechos que las cifras de arriba**, así que la
  suma de los meses es el total de la tarjeta por construcción.

La línea de base es una sola línea continua por debajo de las doce columnas.
Dibujada columna a columna se corta en cada hueco y lo que se ve es una línea
de puntos, que es justo lo que un eje no debe parecer. Por eso los meses van
en su propia fila, con el mismo ancho y el mismo hueco.

### F6-1 · Lo que el banco dice

Hecho el 24/11. Es la primera mitad de la conciliación: el extracto
importado, sus líneas y el emparejamiento. La segunda —cerrar un periodo— es
ahora lo primero de la lista de arriba.

**La regla manda sobre la forma de la pantalla.** Conciliar no crea dinero
(INV-8), así que desde ahí no se puede anotar, corregir ni borrar un
movimiento: ninguna de las tres tablas tiene una escritura hacia
`cash_movements`. De eso sale la pantalla de tres montones: lo que cuadra, lo
que sobra del banco y **lo que sobra del libro**, que es el que casi nadie
mira y el que más dice —un cobro que diste por hecho y no llegó—.

Leer el archivo pasa entero en el cliente (`extracto.ts`) y nada de eso toca
la base: se adivina el separador, el orden de la fecha, el separador decimal y
qué columna es cuál, se enseña el resultado y **lo confirma una persona**. Un
importador que se equivoca en silencio no da un error: da una contabilidad que
cuadra con un extracto que no es el tuyo. Detalles que costaron su prueba:
`03/11/2026` es 3 de noviembre o 11 de marzo y el orden se deduce del archivo
entero, no de una fila; `1,180.00` y `1.180,00` son el mismo importe; un
`(118.00)` es un negativo; y en un extracto de dos columnas el cargo es una
salida aunque venga sin signo.

La propuesta de emparejamiento tiene su propia regla, que es la que la hace
útil: **si hay dos candidatos igual de buenos, no se propone ninguno.** Dos
comisiones idénticas el mismo día aceptadas a ciegas dejan las dos listas
cuadradas con los pares cambiados, que es peor que no haber conciliado.

**El export real de Mercury (25/11).** Marcelo mandó el suyo y trajo dos
cosas que el importador no sabía:

- **Trae las nueve cuentas en el mismo CSV.** 68 filas repartidas entre
  OPERATING, Mercury Credit, BUSINESS TOOLS, CASH RESERVE y cinco más.
  Importarlo entero en una cuenta no daría un extracto: daría nueve
  mezclados, y además cada traspaso entre cuentas aparece dos veces, una por
  cada lado. Ahora el mapeo detecta la columna «Source Account», **no elige
  ninguna** —elegir por él sería importar ocho cuentas ajenas en silencio— y
  la pantalla no deja importar hasta que se elija.
- **Trae transacciones rechazadas.** Dos filas con «Failed» y su motivo. No
  ocurrieron: importarlas sería inventar un movimiento que el banco no hizo.
  El mapeo busca una columna de estado y descarta los valores que significan
  eso en cualquier banco (fail, rechaz, anulad, revers, declin, cancel…).

Las dos salen por un filtro genérico, no por un caso especial de Mercury:
«de esta columna, solo estos valores». Y cada fila que queda fuera se cuenta
y se dice, para que las cifras de abajo sumen las filas del archivo.

Su fecha es **mes-día-año** (`11-25-2026`), y eso lo deduce solo: no hay mes
veinticinco. Es justo el caso para el que se escribió `adivinarOrdenDeFecha`.

Un detalle de React que mordió y conviene no repetir: el paso de mapear
columnas estaba escrito como un componente declarado dentro del componente
padre y usado como `<Mapear />`. Su identidad cambia en cada render, así que
React lo desmontaba y lo volvía a montar entero, y el campo que estuvieras
escribiendo perdía el foco después de cada letra. Llamado como función
—`mapear()`— es JSX del mismo árbol y no pasa.

### F6-2 · Hasta aquí está cuadrado

Hecho el 25/11. Cerrar un periodo, con las condiciones en INV-8.8: no se
cierra lo que no está resuelto, ni contra un periodo sin extracto, ni hacia
el futuro; lo cerrado no se toca sin reabrir, y no se importa por debajo.

La fecha vive en `bank_reconciliations` y **no en una columna de
`cash_accounts`**, que es donde habría ido por costumbre. El motivo es que
`authenticated` tiene UPDATE sobre `cash_accounts`: una fecha ahí se podría
escribir sin pasar por una sola de las comprobaciones de arriba, y entonces
el cierre sería un adorno.

Con esto llega la excepción que INV-8 siempre admitió:
**`crear_movimiento_desde_linea`**, el gasto que el banco te cobró y nunca
apuntaste. Se pide línea por línea, copia fecha, importe y sentido, queda
marcado `source = 'bank_import'` y empareja en el mismo acto. No toca ningún
movimiento que ya existiera: solo añade el que faltaba.

Una decisión que conviene no deshacer: los **movimientos sin línea del banco
no bloquean el cierre**, pero no se esconden. El extracto es la autoridad
sobre lo que pasó en el banco y el cierre afirma que *ese* lado está
explicado; un cheque que nadie depositó sigue a la vista después de cerrar.

### F5-5 · Cuánto tiempo se fue

Hecho el 25/11. La otra mitad de «cuánto deja cada trabajo». Las reglas están
en INV-16 y la que lo gobierna todo es la primera: **una hora no es un
costo**. No se multiplica por ninguna tarifa ni se suma al costo del trabajo
—contaría dos veces el sueldo de quien ya cobra, o inventaría un gasto que
nunca salió del banco— y hay una aserción que comprueba que anotar horas no
mueve el costo ni un céntimo.

Lo que producen es una división: `utilidadPorHora`, en aritmética entera
sobre minutos. Y una lista nueva en Trabajos, **«Lo que deja la hora»**, con
el que menos deja primero. Es la que el porcentaje solo no puede dar: un
trabajo al 80 % que se comió ochenta horas deja menos por hora que uno al
30 % hecho en cinco, y el peligroso es el primero, porque su margen es
magnífico.

Los trabajos sin horas quedan **fuera** de esa lista, no al final: no es que
dejen poco por hora, es que no se sabe. Y con el costo real sin anotar
tampoco hay cifra por hora, por lo mismo que no hay margen real (INV-14.9).

### F6-3 · Que no haya que teclear veintitrés veces

Hecho el 26/11, y lo pidió el primer uso real: Marcelo importó su extracto de
Mercury —veinticinco líneas, veintitrés sin anotar— y la pantalla le pidió
una decisión por línea. Sus palabras: «me puso un montón de datos que tenía
que anotar yo. No entendí esa parte, sinceramente».

La pantalla ya no es una bandeja de líneas: es **una tarjeta que dice qué
falta y lo resuelve en dos botones**, y la frontera entre esos dos botones es
lo único delicado (INV-8.9).

- **Confirmar** las líneas que ya son un movimiento tuyo: mismo importe y el
  mismo día, o la misma referencia. Eso se empareja, nunca se anota. Anotarlo
  duplicaría el gasto, y un duplicado es peor que una línea sin explicar,
  porque la línea se ve y el duplicado no.
- **Traer al libro** las que no son ningún movimiento tuyo: comisiones,
  cargos, un cobro que entró sin apuntarse. Eso sí cambia el saldo, y es lo
  único de la pantalla que lo cambia.
- **Lo parecido pero de otra fecha no entra en ninguna tanda**: se mira una
  por una, y para eso sigue estando la lista detallada, ahora cerrada.
- Y un aviso antes del botón que su caso necesita: **un traspaso entre dos
  cuentas suyas no se trae desde aquí.** En el extracto es un gasto; traído
  así sería un gasto de la empresa que nunca ocurrió.

Las tandas van en bucle desde el cliente y no en una función nueva de la base,
así que **esta entrega no trae SQL**: cada línea pasa por el mismo gate, en su
propia transacción, y si una falla a la mitad el mensaje dice cuántas
quedaron hechas. Lo que se agrupa es la petición, no la comprobación.

Del importador desapareció la mitad de las preguntas: el nombre del extracto
se deduce del archivo —las fechas de sus líneas y el nombre de la cuenta— y
los seis desplegables de columnas viven dentro de un `<details>` que solo se
abre si no se leyó ninguna línea. Lo que sí se sigue enseñando son las
tres primeras líneas tal como quedaron: es la única pregunta que importa.

### F4-4 · Que no falte ninguna línea

Hecho el 26/11, y es la siguiente pieza del plan original (F4-4). Las reglas
están en INV-8.12 y la que importa es que hay **tres** estados y no dos:
cuadra, no cuadra, y no se pudo comprobar. Lo tercero es lo que evita el
engaño: `diferencia` nula significa que el archivo no traía saldos, no que
todo esté bien.

Lo que ataja: un extracto cortado. Veinte líneas de las treinta que hubo, las
veinte cuadrando una por una. Nada en la pantalla lo delataría —lo que falta
no protesta— salvo la aritmética del propio banco. Al importar hay dos campos
opcionales para el saldo inicial y el final; si están, la base comprueba que
entre los dos quepa exactamente la suma de las líneas, y si no cabe guarda la
diferencia y **bloquea el cierre del periodo**.

Esta migración sí trae SQL. Toca `bank_statements` (tres columnas) y rehace
`importar_extracto` y `cerrar_conciliacion`. La firma vieja de
`importar_extracto` se tira antes de crear la nueva: añadir parámetros con
valor por defecto crea una **sobrecarga**, y entonces quedarían dos funciones
y PostgREST elegiría por los argumentos que le manden —la pantalla nueva
comprobando y la vieja, ahí al lado, sin comprobar nada—.

### Las claves de caché, otra vez, y ahora con red

Encontrado el 26/11 desde el texto que mandó Marcelo: «Cannot read properties
of undefined (reading 'currency_code')» en `/finanzas/compras`. Es la trampa
que este documento ya tenía escrita para `['cotizacion', id]`, repetida en
**ocho sitios más**.

Inicio y Compras usaban la misma clave —`['compras', org, entidad]`— con
formas distintas: Inicio devuelve filas planas y Compras devuelve
`{ compra, pagado, pendiente }`. React Query guarda **una** entrada por clave,
así que entrar a Compras después de Inicio leía las filas de Inicio y
reventaba al pedirle `compra.currency_code` a algo que no lo tenía. Lo mismo
pasaba, sin reventar y por eso peor, con `saldos`, `cartera`, `gastos-fijos`,
`servicios`, `clientes`, `marcas`, `monedas` y —la más grave— con
`['cotizacion', id, 'lineas']`: el editor selecciona `fee_pct` y la propuesta
`service_id`, así que mirar una propuesta y volver al editor dejaba el margen
calculándose con un honorario que no estaba en la fila.

Arreglado de tres maneras, y la tercera es la que importa:

1. **Una clave, un dueño.** Las que piden cosas distintas se distinguen con un
   segundo elemento que dice para qué son: `['compras', 'inicio', …]` y
   `['compras', 'cartera', …]`. Invalidar por `['compras']` sigue alcanzando a
   las dos, que es lo que hacía útil compartir la clave.
2. **Las que piden lo mismo se escriben una vez.** `useMonedasCatalogo` y
   `useHechosDelPeriodo` viven en `src/app/consultas.ts`, y las usan las dos
   pantallas que las necesitan.
3. **`src/app/claves-de-cache.test.ts` recorre el código y falla si dos
   `useQuery` declaran la misma clave.** También falla si alguna `useQuery`
   deja de empezar por su clave, porque entonces la red dejaría de verla. Una
   trampa escrita en un documento se vuelve a pisar; una comprobada, no.

### La pantalla en blanco

Encontrado el 26/11, y era dos cosas con el mismo síntoma. Marcelo: «cuando
quiero darle a compras y tal, se queda como pegado en la pantalla en blanco.
Tengo que ir atrás o refrescar».

1. **No había ninguna red de error.** React desmonta el árbol entero cuando un
   fallo al dibujar sube sin que nadie lo recoja: la aplicación completa
   desaparece, sin mensaje, y solo se sale recargando. Ahora hay dos
   `Pantalla.tsx`: una dentro del armazón, rearmada al navegar con
   `key={pathname}`, que deja el menú en pie; y otra por encima, para el fallo
   que ocurre donde ya no hay menú. Enseña el texto técnico en un `<details>`
   para poder copiarlo: **un fallo que se puede mandar se arregla; uno que
   solo vio el usuario, se adivina.**
2. **Cambiar de pantalla conservaba la posición del desplazamiento.** Eso lo
   hace el navegador solo al cargar una página, y aquí no carga ninguna: quien
   venía de la mitad de una pantalla larga aterrizaba en la mitad de la
   siguiente, a veces en una zona sin nada. Arreglado, con `POP` exceptuado
   —volver atrás conserva su sitio a propósito— y con la barra lateral pegada
   arriba, que antes se desplazaba fuera de la vista y obligaba a subir hasta
   arriba para cambiar de sección.

No se pudo reproducir el caso exacto de Compras con sus datos: la base no
tiene ninguna fila con la forma que rompería esas pantallas —se comprobaron
las monedas desconocidas, los importes nulos y los cruces de moneda entre
movimiento y cuenta, y no hay ninguno—. Lo que hay ahora es la red que lo
convierte en un mensaje con nombre en vez de una página blanca. Si vuelve a
pasar, el texto del `<details>` dice dónde.

### Un día no es un instante

Encontrado el 25/11 escribiendo una prueba, y llevaba desde el principio:
`formatoFecha('2026-11-30')` daba **29 nov**. `new Date` de una fecha sin
hora es la medianoche UTC, y formatearla en Lima —o en cualquier zona detrás
de UTC— la corre un día. Todas las fechas que vienen de una columna `date`
se enseñaban un día antes: vencimientos de facturas, fechas de movimiento,
hasta cuándo vale una cotización.

Arreglado distinguiendo las dos cosas: una fecha sin hora se formatea en UTC,
porque así se escribió; un instante —`created_at`, `issued_at`— en la zona de
quien mira, que es lo que se quiere de una hora.

### Pendiente de Marcelo, no de código

- **SMTP propio (D-7).** El correo de Supabase **solo escribe a miembros de su
  organización**. Sin un proveedor propio, el producto no puede dar de alta a
  un solo cliente real. No es trabajo de lanzamiento: es la víspera del primer
  usuario que no sea él.
- **Despliegue automático.** `.github/workflows/deploy.yml` está escrito y
  activo, inerte hasta que existan los secretos `SG_HOST`, `SG_USER`,
  `SG_PASS`, `SG_REMOTE_DIR`, `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_PUBLISHABLE_KEY`. Mientras tanto cada cambio viaja en un zip
  a mano, que es exactamente como se sirve un build caducado. **Solo corre si
  la CI del mismo commit pasó**: con la CI roja, poner los secretos no
  despliega nada y no avisa de por qué.
- **URL de redirección en Supabase**, solo si se quiere el acceso por enlace.

### Deuda técnica anotada

- **`src/types/database.ts` tiene tres tablas escritas a mano.** El token del
  CLI de Supabase no tiene permiso para el endpoint de tipos:
  `npm run db:types` contesta `LegacyGenTypesUnexpectedStatusError` y, lo peor,
  **escribe ese error encima del archivo**. Si se ejecuta, hay que recuperarlo
  con `git checkout -- src/types/database.ts`. Lo de F3 se copió del esquema
  real y se verificó columna por columna, pero la regla «no editar a mano»
  sigue siendo la buena: en cuanto el CLI pueda, regenerar el archivo entero.
  Para arreglarlo hace falta un token de acceso personal con permiso sobre el
  proyecto (`supabase login`), que es algo de Marcelo, no de código.
- El bundle principal va por 780 kB en crudo (≈221 kB comprimidos). jsPDF y
  sus dependencias ya van en trozos aparte, cargados solo al descargar; falta
  dividir las rutas con `React.lazy` antes de que entre F3.
- La aritmética de la cotización está escrita dos veces: en
  `src/pages/comercial/totales.ts` y dentro de `emitir_cotizacion`. Tiene que
  ser así —una la usa la pantalla y la otra la base al congelar— y lo que las
  mantiene iguales es `totales.test.ts`, con las cifras comprobadas contra el
  proyecto real. Si alguna vez discrepan, el cliente vería las dos.
- El panel de emisión repite la máquina de estados en `estados.ts` para no
  ofrecer un botón que vaya a fallar. La que manda es
  `app.transicion_de_cotizacion`; si se separan, la base rechaza y la pantalla
  muestra el motivo, nunca al contrario.
- El margen agregado del listado se arma con dos consultas desde el navegador:
  todas las versiones de las cotizaciones que se ven, y sus costos. Con las
  decenas de cotizaciones de un piloto va sobrado; con miles habrá que
  bajarlo a una vista con `security_invoker`, para que el costo lo siga
  filtrando la política de `quote_version_costs` y no el cliente.
- La propuesta carga sus tipografías de Google Fonts. Sin red salen las del
  sistema, que es feo pero no roto. Si alguna vez molesta, se sirven los
  `.woff2` desde el propio dominio.
- El PDF de la propuesta sale de la ventana de impresión del navegador, no de
  un botón que lo genere solo. Es lo que permite que se vea bien; el precio es
  que hay que elegir «Guardar como PDF» y márgenes «Ninguno» una vez. Un
  servicio que imprima en el servidor (Chrome headless) lo automatizaría, y no
  toca hasta que haya envío por correo.

---

## 5. Las reglas que no se negocian

Están en `docs/FINANCIAL_RULES.md`, que es normativo. Lo esencial:

1. **Un importe nunca es un `number`.** En la base es `numeric`; en TypeScript
   entra por `money.fromDb` o `money.fromRow` y vive como `bigint` de unidades
   mínimas. Nunca coma flotante.
2. **Dos libros, uno por entidad.** `legal_entity_id` es obligatorio. Ningún
   informe mezcla Perú con Estados Unidos.
3. **Dos monedas no se suman** sin tasa, fecha y fuente a la vista. El
   consolidado es referencial y no se almacena.
4. **Margen y markup son campos distintos.** Margen sobre precio, markup sobre
   costo. Precio 100 y costo 60 → margen 40 %, markup 66,67 %.
5. **Nada financiero se borra.** `authenticated` no tiene `DELETE` en ninguna
   tabla. Lo que se deshace se anula o se desactiva.
6. **El costo no se esconde en la interfaz, se niega en la base.** Un rol
   `commercial` recibe cero filas de `cost_items`, `service_cost_lines` y
   `quote_line_costs` (ADR-34).
7. **Se redondea al cerrar cada línea**, y el total es la suma de líneas ya
   redondeadas. El impuesto va sobre el neto ya redondeado.
8. **El PDF no imprime costos.** `DatosPdf` ni siquiera tiene dónde meterlos:
   la garantía es estructural, no un `if` que alguien pueda quitar.

---

## 6. Cómo verificar antes de decir que algo funciona

```bash
npm run typecheck && npm run lint && npm test && npx vite build
```

Para la base, ejecutar consultas contra el proyecto real **envueltas en
`begin; … rollback;`**. Es lo que permite probar sobre datos y reglas de
verdad sin dejar una sola fila. Para probar RLS hay que suplantar al usuario:

```sql
set local role authenticated;
set local request.jwt.claim.sub = '<uuid del usuario>';
```

Para comprobar qué hay publicado en el dominio, **no basta un código 200**:

```bash
curl -sS -o /dev/null -w '%{http_code} %{content_type} %{size_download}\n' \
  https://crm.thepublisherlab.com/assets/index-XXXX.js
```

Solo que hoy **ese bloque no funciona**, y conviene saberlo antes de confiar
en él: SiteGround tiene antibot delante del dominio y le contesta a `curl`
un `202` de `text/html` apuntando a `/.well-known/sgcaptcha/`, en cualquier
ruta, también en los assets. Un navegador automatizado recibe el «Robot
Challenge Screen», y resolver eso no se hace. Así que, mientras el despliegue
siga siendo manual, **desde aquí no se puede comprobar qué hay publicado**: lo
sabe Marcelo mirando su propia pantalla. La señal que le sirve es si el
desplegable de estado está o no está. El despliegue automático tampoco lo
resuelve: su `curl` de confirmación sale de un runner de GitHub y se come el
mismo reto, así que avisa de que no pudo comprobarlo en vez de ponerse rojo.
Lo que sí es señal real es que `lftp` subió sin error, y que el paso se pone
rojo si el dominio llega a servir un bundle **distinto** del recién subido,
que es lo único que significa que `SG_REMOTE_DIR` apunta a otra carpeta.

---

## 7. Trampas en las que ya se cayó

Cada una costó tiempo. Están aquí para no repetirlas.

1. **Verificar contra Postgres no es verificar contra Supabase.** Un proyecto
   nuevo concede `DELETE` y `TRUNCATE` a `anon` y `authenticated` por su
   cuenta. La CI con un Postgres pelado no lo vio. Lo que caza eso son las
   invariantes genéricas: toda tabla con RLS, `authenticated` sin `DELETE`,
   `anon` sin nada (ADR-25).
2. **Los tipos generados por Supabase mienten con `numeric`.** Dicen `number`
   y en ejecución llega un `string`. No explota al mostrarlo; explota al hacer
   cuentas (ADR-33).
3. **Un 200 del dominio puede ser el `.htaccess` reescribiendo.** Cualquier
   ruta inexistente devuelve `index.html` con 200. Hay que mirar el
   `content-type` y el tamaño. Volvió a morder el 10/11: se comprobó que el
   bundle nuevo estaba en el servidor pidiéndolo con `HEAD` y mirando solo el
   código, que era 200; el archivo no existía y lo que llegaba era el
   `index.html` del `.htaccess`. Marcelo veía una página en blanco y la consola
   decía lo único cierto: «expected a JavaScript module but the server
   responded with a MIME type of text/html». La comprobación buena es el
   `content-type` de **cada** fragmento del build, y la definitiva es el
   despliegue automático, que compara el bundle servido con el compilado.
4. **Nunca dos paquetes con el mismo nombre.** Se mandaron dos
   `margen-pilot-web.zip` distintos y se subió el viejo. El nombre del zip
   lleva el hash del bundle por esto.
5. **Lo que la pantalla no ofrece, la base lo tiene que negar.** El estado de
   una cotización era un desplegable con los siete valores, y se podía aprobar
   un borrador que no había salido nunca. No se arregló quitando opciones del
   desplegable: se le revocó a `authenticated` el permiso de escribir la
   columna `status` y se dejaron dos funciones como única puerta. Las columnas
   editables ahora están enumeradas en el grant, así que una columna nueva no
   es escribible hasta que alguien la añada: falla en voz alta al desarrollar
   en vez de abrir un portillo en silencio.
6. **`alter type ... add value` no se puede usar en su propia transacción.**
   Añadir `negotiation` al enum y estrenarlo en la misma migración falla. Va
   sola en su archivo, y la máquina que lo usa en el siguiente.
7. **La suite de invariantes acumula estado.** Una prueba habilitaba USD en
   una organización y otra posterior daba por hecho que no lo estaba. Toda
   aserción nueva debe declarar su precondición como aserción propia.
8. **Una decisión técnica elegante que deja al usuario sin poder entrar es una
   mala decisión.** El acceso solo por enlace de correo lo dejó cinco días
   fuera de su propia aplicación (ADR-32).
9. **Construir cimientos en orden perfecto no es avance si el usuario no ve
   nada.** Conviene intercalar algo usable en cada tramo.
10. **Una migración que quita permisos rompe el sitio publicado hasta que se
    sube el build.** La base es una sola y la comparte lo que está en
    producción. El 4/11 se revocó `update(status)` sobre `quotes` mientras
    arriba seguía el build con el desplegable de estado: durante un día,
    cambiar el estado en el sitio devolvía `permission denied`. El orden es
    **primero sube el build, después aplica la migración**, y cuando el cambio
    no admite convivencia —como este, que era justamente cerrar una puerta—
    hay que decírselo a Marcelo antes de tocar la base, no después.
11. **Un módulo y un componente no pueden llamarse igual cambiando la
    mayúscula.** `cronograma.ts` junto a `Cronograma.tsx` compila en Linux y
    falla en el Mac, porque su sistema de archivos no distingue mayúsculas y
    TypeScript ve dos nombres para el mismo archivo. El ayudante se llama
    `cuotas.ts`. La convención del proyecto ya era esa —`totales.ts`,
    `estados.ts`, `snapshot.ts`— y conviene no romperla.
12. **Una CI roja no duele mientras se despliega a mano, y por eso se queda
    roja.** Desde el 4/11, la migración del bucket de marcas dejó el trabajo
    de base de datos en rojo en cada push: inserta en `storage.buckets`, que
    un Postgres pelado no tiene. Cuatro commits seguidos en rojo sin que se
    notara, porque el zip a mano no necesita la CI. Y como `deploy.yml` solo
    corre si la CI pasó, automatizar el despliegue habría consistido en
    activarlo y que no pasara nada. El arreglo es `supabase/stubs/storage.sql`;
    la lección es mirar `gh run list` antes de dar por bueno un commit.
    Y detrás del primer fallo había un segundo que tampoco se había ejecutado
    nunca: `invariants.sql` insertaba una ficha de servicio sin empresa, que
    `20261104170000` había vuelto obligatoria. Una CI roja no esconde un
    problema: esconde todos los que vienen después del primero.
13. **Una columna generada exige una expresión inmutable, y convertir texto a
    enum no lo es.** `flow_class` se escribió como
    `case kind when 'transfer' then 'internal_transfer' … end::flow_class` y
    Postgres lo rechazó con `generation expression is not immutable`: castear
    el `case` entero usa `enum_in`, que es `stable`. Con el cast en cada
    literal —`'internal_transfer'::flow_class`— los reduce a constantes y
    compila.
14. **Un `case` que devuelve texto no se asigna a una columna enum, y el sitio
    donde se nota es el peor posible.** El disparador que pasa una cuota a
    `settled` reventaba con `column "status" is of type schedule_status but
    expression is of type text` justo en el momento de registrar el cobro: la
    migración había aplicado sin problema y el fallo solo aparecía al mover
    dinero de verdad. Lo cazó la comprobación contra la base real, no la
    revisión del código. Un cast que falta no se ve leyendo; se ve
    ejecutando.
15. **Una restricción estructural impide; una puerta explica. No son lo
    mismo.** La clave compuesta de `cash_movements` hace imposible pagar un
    gasto en dólares desde la cuenta en soles, y eso está bien: es una fila que
    no existe (ADR-16). Pero si el que contesta al usuario es la restricción,
    lo que llega a la pantalla es `23503`, que se traduce a «falta un dato
    relacionado, o el que elegiste ya no existe»: verdad e inútil, porque no
    dice qué dato ni por qué. Marcelo cargó Claude Code en dólares a nombre de
    la empresa que solo tiene cuenta en soles y se quedó sin poder anotar el
    pago. **La restricción se queda como red; el gate comprueba antes y
    contesta con los nombres propios dentro** —qué gasto, de qué empresa, en
    qué moneda, cuántos pagos—, y la pantalla no ofrece la combinación que la
    base va a rechazar. Regla práctica: si una restricción compuesta puede
    saltar por algo que el usuario eligió, hay que escribir el error antes de
    que lo escriba Postgres.
16. **Una prohibición más ancha que su motivo es un callejón sin salida.** La
    empresa y la moneda de un gasto fijo no se podían cambiar nunca, y el
    motivo era bueno: un movimiento registrado lo señala por sus cuatro
    columnas. Pero el motivo solo existe **si hay movimientos**. Sin ninguno no
    había nada que romper, y la regla obligaba a archivar y recrear un gasto
    que nunca movió un céntimo —precisamente el que nunca se pudo pagar—.
    Ahora la regla se mide: se prohíbe cuando hay pagos, y el mensaje dice
    cuántos. Una invariante se enuncia sobre lo que de verdad protege, no sobre
    el caso más fácil de comprobar.
17. **Una restricción diferida que nada fuerza no está probada.** El
    disparador que impide media transferencia es `deferrable initially
    deferred`: no corre hasta que algo cierra la transacción. La primera
    tanda de comprobaciones creó tres transferencias, afirmó nueve cosas
    ciertas y **no ejecutó el disparador ni una vez**. Al forzarlo con `set
    constraints all immediate` se vio que estaba roto de raíz. Dentro de un
    `begin … rollback` —y dentro de un bloque `do` en psql— una prueba que no
    fuerza las restricciones está probando el camino sin red. Regla práctica:
    toda aserción sobre algo diferido termina en `set constraints all
    immediate`, y el camino bueno también.
18. **PL/pgSQL prepara la expresión entera, aunque la rama no se ejecute.**
    `case when tg_table_name = 'transfers' then new.id else new.transfer_id
    end` falla con «record "new" has no field "transfer_id"» cuando el
    disparador es el de `transfers`, y `case when v_com is null then null else
    v_cf.id end` falla con «record "v_cf" is not assigned yet» aunque la
    comisión sea nula. El plan se construye contra la fila real antes de elegir
    la rama. Se bifurca con `if`, que prepara cada sentencia solo al
    ejecutarla, o se saca el valor a una variable escalar aparte.

---

19. **Dos archivos que solo se diferencian en mayúsculas no pueden coexistir.**
    El disco de un Mac no distingue `Compras.tsx` de `compras.ts`, así que
    TypeScript aborta con TS1261 y, de paso, TS1192 («no tiene export por
    defecto», que es el error equivocado y manda a buscar donde no es). Ha
    pasado dos veces: con `Resultado.tsx`/`resultado.ts` y con
    `Compras.tsx`/`compras.ts`. La convención que lo evita: la pantalla en
    plural y mayúscula —`Compras.tsx`—, su lógica en singular y minúscula
    —`compra.ts`—. En CI, sobre Linux, el choque no aparece: compila y luego
    falla en el Mac de quien lo abra.
20. **Sin red de error, un fallo al dibujar no deja un fallo: deja una página
    blanca.** React desmonta el árbol entero cuando el error sube sin que nadie
    lo recoja, y entonces no hay mensaje, ni consola que nadie va a abrir, ni
    forma de contar qué pasó: solo «se queda pegado en blanco y hay que
    recargar», que es como llegó. Un producto que se usa sin la consola abierta
    necesita que el fallo sea visible y **copiable**. La red no arregla el
    fallo; sin ella no se puede ni diagnosticar.
21. **En una aplicación de una sola página, cambiar de pantalla no te lleva
    arriba.** Eso lo hace el navegador al cargar una página, y aquí no carga
    ninguna: se aterriza en la mitad de la pantalla siguiente, a veces en una
    zona vacía. El síntoma que describe quien lo sufre es idéntico al de la
    trampa anterior y la causa no tiene nada que ver, así que ante un «se queda
    en blanco» hay que mirar las dos. `POP` se exceptúa: volver atrás conserva
    su sitio a propósito.

### Dos pantallas no comparten clave de caché si no traen las mismas columnas

El editor y la propuesta usaban las dos `['cotizacion', id]`, pero el editor
no selecciona `design`. React Query guarda **una** entrada por clave, así que
la propuesta leía a veces una fila sin diseño, lo tomaba por «no hay diseño» y
al siguiente clic guardaba los valores de serie encima de lo que Marcelo
acababa de elegir. En pantalla parecía que los botones no hacían nada; en
`audit_log` se veía perfectamente: sus clics escribían y un segundo después
llegaba otra escritura con los valores por defecto.

Dos arreglos, y los dos hacen falta: clave propia (`['propuesta', id]`) y
guardar **solo el campo que cambió** con `set_quote_design`, que lo funde en
la base. Lo segundo es lo que hace que el fallo no pueda volver por otra
puerta.

Y la raíz de que costara verlo: un `update ... where id = ?` que no afecta a
ninguna fila **no es un error** en PostgREST. Por eso `set_quote_design` lanza
`quote_not_found` cuando no actualiza nada.

22. **Una prueba que afirma sobre la pantalla no la ha mirado.** Inicio tenía
    dieciséis pruebas en verde y era ilegible: el 94 % del texto de toda la
    plataforma estaba en los dos tamaños más pequeños —325 usos de 12 y 14 px
    contra 19 de todo lo demás junto— y ninguna aserción puede ver eso. Lo que
    lo destapó fue contar (`grep -ohE "text-(xs|sm|...)" | sort | uniq -c`) y
    **renderizar**: una prueba temporal que vuelca `document.body.innerHTML` a
    un HTML junto al CSS compilado, se sirve desde `public/` y se abre en el
    navegador. Solo mirándolo salieron dos defectos que ninguna prueba habría
    cazado: el importe grande partido en dos renglones por un píxel en un
    teléfono de 375 px, y una barra de valor cero que seguía ocupando su ancho
    y empujaba a la otra fuera del centro de su columna. Esa prueba de volcado
    **se borra al terminar**; no es parte de la suite.

23. **Un token de borde no sirve para dos cosas.** El `--border` del kit de
    marca está medido a 3:1 contra `--surface-2` porque es el borde de un
    **control**, que tiene que verse (WCAG 1.4.11). Usado además para el filo
    de cada tarjeta y cada regla de tabla, deja la pantalla llena de
    rectángulos grises. Hay dos: `--border` para lo que se pulsa o se escribe,
    `--linea` para lo que solo separa.

24. **Una palabra que el usuario no usa es una pantalla que no entiende.** El
    menú decía «Comercial · Catálogos · Finanzas · Pipeline · Análisis ·
    Configuración». De esas seis, la única que diría un dueño de negocio
    hablando de su empresa es ninguna; «Pipeline» está literalmente en inglés.
    Dentro de las pantallas había 612 «entidad», 219 «previsto», 98 «extracto»
    y 73 «cartera». El vocabulario venía del modelo de datos, que es donde
    tiene que quedarse: en la base siguen `legal_entities`, `entidad_id` y
    `cartera.ts`. Lo que cambió es lo que se lee. Al renombrar, la regla que
    evita romper nada es **sustituir frases y no palabras**: «la entidad» →
    «la empresa» nunca toca `entidadDe` ni `['entidades']`, y una palabra
    suelta sí.

25. **Una tira de pestañas que se desplaza esconde la última.** Con los
    nombres largos, las cinco pestañas de «Dinero» no caben en 375 px. Con
    `overflow-x-auto` la quinta —«cuadrar con el banco»— queda fuera de la
    vista y nadie la encuentra. Envolviéndolas ocupaban tres filas y 150 px
    antes de empezar la pantalla. En móvil son un `<select>`: un control en
    vez de cinco, dice dónde estás y abre la lista entera. Mídelo renderizando
    a 375 px, que es donde se ve; en escritorio las tres opciones se ven igual
    de bien y no se nota la diferencia.

26. **Cambiar una dirección sin dejar un reenvío manda a alguien a Inicio sin
    explicación.** Las siete secciones cambiaron de ruta. Quien tuviera la app
    abierta en `/finanzas/conciliacion` y recargara caía en el comodín `*` y
    aterrizaba en Inicio. Seis `<Navigate>` en `App.tsx` lo evitan, y React
    Router ordena por especificidad, así que `ventas/cotizaciones/:id/propuesta`
    sigue ganando a `comercial/*`.

27. **Un componente compartido cumple la regla y una clase suelta la
    deshace.** `Boton` lleva `min-h-11` porque UI_UX_PLAN §6 dice que un
    control táctil mide 44 px y que eso no se negocia. Diecinueve sitios le
    pasaban `className="min-h-0 px-2 py-1 text-sm"` y lo dejaban en 24 px.
    Ninguna prueba lo vio, porque las pruebas afirman sobre el árbol de
    accesibilidad y ahí un botón de 24 px es un botón. Se mide renderizando:
    `[...document.querySelectorAll('button')].map(b => b.getBoundingClientRect().height).filter(h => h < 44)`
    tiene que devolver una lista vacía.

28. **Letra pequeña y color tenue son dos defectos, y casi siempre vienen
    juntos.** De los 149 usos de 12 px, 76 eran `text-xs text-subtle`: el
    tamaño más pequeño en el token más claro. Contar solo los tamaños esconde
    la mitad del problema. Al subirlos hay que mover también el color
    (`text-subtle` → `text-muted`), o queda texto legible de tamaño y
    descolorido igual.

29. **Un campo de escribir por debajo de 16 px hace zoom en el iPhone.**
    Safari en iOS amplía la página al enfocar un `input` o un `select` con
    `font-size` menor de 16 px, y la pantalla se va de sitio sin que el
    usuario haya tocado nada. No es una preferencia de diseño: es una regla
    del navegador. Cualquier `min-h-11 … text-sm` en un control de entrada es
    un error, no una decisión.

30. **`metas.ts` y `Metas.tsx` son el mismo archivo en macOS.** El disco del
    Mac no distingue mayúsculas, pero TypeScript sí, y el error que sale
    (`differs from already included file name only in casing`) no dice que el
    problema es el nombre. La convención del proyecto ya lo evitaba sin
    decirlo: la lógica va en singular y en minúscula (`resultado.ts`,
    `trabajo.ts`, `cartera.ts`, `meta.ts`) y el componente en plural y con
    mayúscula (`Resultados.tsx`, `Trabajos.tsx`, `Metas.tsx`).

31. **Un objetivo se compara solo contra los periodos que tienen objetivo.**
    Si te pusiste meta de enero a marzo y en abril entró el triple, meter abril
    en el numerador del avance da un porcentaje que sube solo y con el que
    alguien va a tomar una decisión. `avanceDelAnio` en
    `src/pages/analisis/meta.ts` suma al real **únicamente** los meses con
    meta, y hay una prueba que lo afirma con un abril de S/ 30,000 que no
    mueve el porcentaje.

32. **Una meta por encima de la barra más alta tiene que subir el eje.** La
    escala salía del máximo de las series; con la raya de la meta encima, una
    meta más alta que todo lo facturado se dibujaba fuera del cuadro y el mes
    parecía no tenerla. `Barras.tsx` mete las metas en el techo antes de
    llamar a `escalaDeEje`. Vale para cualquier marca de referencia que se
    añada después.

30. **Un gráfico sin eje no es un gráfico.** Las barras de `analisis/` se
    dibujaron contra un «tope» que solo aparecía como una nota al pie: «tope
    S/ 11,756». Con eso, una barra a media altura no se podía traducir a
    ninguna cifra sin pasar el ratón por encima, una por una. La regla es que
    de un gráfico se tiene que poder **leer una magnitud sin tocarlo**: eje
    con marcas redondas, rejilla por detrás —nunca por delante, que parte la
    barra en dos—, y las barras medidas contra el tope **del eje** y no
    contra el máximo real, o la barra más alta toca el techo en vez de su
    línea y el eje dice una cifra mientras la barra dice otra.

31. **Elegir el tope con un número fijo de marcas desperdicia la caja.** Con
    cuatro intervalos siempre, un máximo de 10.100 estira el eje hasta 12.000
    y todas las barras se quedan en tres cuartos del alto. `escalaDeEje`
    prueba cuatro, cinco y seis y se queda con el tope más ajustado. En el eje
    que cruza el cero el efecto es peor, porque el paso tiene que servir para
    los dos lados: con 9.100 arriba y 2.400 abajo, partir el rango en cuatro
    daba un tope de 12.000 para un pico de 9.100.

32. **El volcado a HTML no tiene React: lo que depende del ratón no se ve.**
    La técnica de la trampa 22 escribe `container.innerHTML`, que es una foto
    estática. Pasar el ratón por encima en el navegador no hace nada, así que
    un globo o un menú abierto **no aparecen**. Se arregla dejando el estado
    puesto ANTES de volcar: `fireEvent.mouseEnter(...)` sobre el elemento que
    interesa, y entonces el volcado lo lleva dentro. Sin eso se mira media
    pantalla y se cree que se ha mirado entera.

---

## 8. Dónde seguir leyendo

| Documento | Para qué |
|---|---|
| `docs/DECISIONS.md` | **Empieza aquí.** Decisiones vigentes, ADR-25 a ADR-34, y lo que sigue abierto |
| `docs/FINANCIAL_RULES.md` | **Normativo.** Invariantes, fórmulas, redondeo, multimoneda |
| `docs/ARCHITECTURE.md` | Stack, ERD, RLS, límites de plan |
| `docs/BACKLOG.md` | Historias por fase con su criterio de aceptación |
| `docs/UI_UX_PLAN.md` | Tokens, pantallas, accesibilidad |
| `docs/PRD.md` | Qué es el producto y qué no es |
| `README.md` | Estado resumido y cómo arrancar |

---

## 9. Cómo trabajar con Marcelo

- Es el dueño del producto y sabe lo que tiene que hacer; el desarrollo lo
  delega. Explicar **por qué**, no solo qué.
- Prefiere que se avance y se le informe, no que se le pregunte a cada paso.
- Valora la prolijidad y no tiene prisa de calendario, pero necesita **ver
  algo funcionando** con regularidad. Un tramo largo sin nada visible es un
  problema aunque el trabajo sea bueno.
- Cuando dice que algo no funciona, suele tener razón: hay que comprobarlo
  desde fuera antes de explicar por qué debería funcionar.
- Escribe en español rioplatense-peruano y de forma breve. Responder igual:
  directo, sin relleno.
