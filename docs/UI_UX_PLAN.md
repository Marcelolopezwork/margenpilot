# Plan de diseño UI/UX

> **Actualizado el 28/10/2026.** En la navegación, **Bancos** se sustituye por **Pipeline** (ADR-18, ADR-19). La pantalla 5 de los wireframes (Cuadre) queda como referencia de una función que no entra ahora; su hueco lo ocupa el tablero de oportunidades. Todo lo demás —tokens, estados, accesibilidad, las otras cuatro pantallas— sigue vigente.


**Objetivo:** que se sienta producto comercial premium, no la suma de las dos interfaces actuales. Dirección: **editorial, clara, cifras legibles**. Panel compacto sin saturar.

---

## 1. Principios de interfaz

1. **La cifra es el protagonista.** Números tabulares, alineados a la derecha, con la moneda siempre visible. El resto de la interfaz se aparta.
2. **Cada cifra declara su lente.** El título de cada tarjeta y de cada gráfico dice "Caja" o "Resultado". Sin excepción (`FINANCIAL_RULES.md` §3).
3. **Nunca una moneda implícita.** Los saldos se agrupan por moneda en bloques separados. El consolidado aparece abajo, visualmente subordinado, con su etiqueta de TC.
4. **El estado se codifica tres veces:** texto, icono y color. Nadie depende del rojo/verde (§5 del plan).
5. **El vacío enseña.** Cada estado vacío dice qué es esa pantalla, por qué está vacía y cuál es la única acción siguiente.
6. **Destructivo = difícil.** Anular pide motivo escrito. No hay botón de borrar en nada financiero, porque no existe la operación.
7. **Mobile-first de verdad.** Se diseña a 375 px y se expande. Lo que no cabe en el móvil probablemente tampoco hacía falta en escritorio.

---

## 2. Tokens

### Color

Desde el 30/11/2026 los diecinueve tokens de producto son **los del kit de marca** (`Margen-Pilot-Dos-Trazos/03-Tokens/tokens.css`), tal cual vienen: papel `#F7F7F4` en claro, azul noche `#0C111B` en oscuro, acento `#2454C5`. No se reinventan aquí. El kit trae `contrastes-wcag.csv` con los diez pares que usa el producto medidos uno a uno, y los diez pasan AA en los dos temas; cambiar un valor sin volver a medir rompe esa garantía.

Antes era una paleta neutra cálida propia. Se cambió porque el kit se hizo **para este producto** y traía las mediciones hechas, y porque tener dos paletas —una en el manual y otra en la aplicación— garantiza que una de las dos esté mal.

El azul eléctrico de marca (`#075FFF`) **no entra en los tokens**: el propio manual dice que no se use para cobrado, vencido ni error. Vive solo en el logotipo.

```
--bg            superficie de página
--surface       tarjetas
--surface-2     filas alternas, cabeceras de tabla
--border        1px, borde de un CONTROL: campo, botón secundario. Medido a 3:1
                contra --surface-2 porque tiene que verse (WCAG 1.4.11)
--linea         1px decorativo: filo de tarjeta, regla de tabla, separador.
                Un contenedor no interactivo no tiene mínimo de contraste, y su
                filo solo debe separar. Usar --border para esto deja la pantalla
                llena de rectángulos grises
--text          primario
--text-muted    secundario
--text-subtle   terciario, metadatos
--accent        azul tinta: acción primaria y anillo de foco
--accent-fg     texto sobre acento

Semánticos (los cinco tienen variante -bg para fondos suaves):
--positive      entra dinero, cuadrado, aprobado
--negative      sale dinero, diferencia, perdido
--warning       vence pronto, revisar
--info          proyección, referencial
--neutral       borrador, anulado, ignorado

Series de gráfico (añadidas el 24/11/2026, F5-4):
--serie-entra   lo que entró, en las barras
--serie-sale    lo que salió, en las barras
```

**Las series del gráfico no son `--positive` y `--negative`, y la razón es
medible.** Ese par da ΔE 5,2 en deuteranopia: dos barras pegadas del mismo
color para ocho de cada cien hombres. El azul y el ocre de las series dan
22,6, y pasan además la banda de luminosidad (0,43–0,77 en claro, 0,48–0,67
en oscuro), el suelo de croma y el contraste contra la superficie, validados
en cada tema por separado y no invirtiendo el otro. Para un número suelto el
verde sigue valiendo, porque viene con su signo y su texto; dos barras una al
lado de otra no tienen signo. Regla general: **un color que distingue dos
cosas a la vez se valida contra daltonismo antes de usarse; uno que adorna
una cifra que ya se lee, no.**

Cada token se redefine en `@media (prefers-color-scheme: dark)` y bajo `[data-theme="dark"]`. **Todo par texto/fondo se verifica AA (4.5:1) en ambos modos antes de darse por bueno**; los colores semánticos sobre fondo suave suelen fallar en oscuro y hay que corregirlos ahí, no esperar que funcionen.

### Tipografía

| Uso | Fuente |
|---|---|
| Interfaz | Inter (o la del sistema), **16 px base**, 1.5 de interlínea |
| **Cifras** | la misma con `font-variant-numeric: tabular-nums` **siempre** |
| PDF de propuesta | serif de texto para el cuerpo + sans para datos: es un documento, no una pantalla |

Escala: **12 / 14 / 16 / 20 / 30 / 48**, y una regla por nivel:

| px | Para qué | Cuántas por pantalla |
|---|---|---|
| 48 | la cifra de la que trata la pantalla | una por tarjeta de cabecera |
| 30 | la cifra de la que trata una tarjeta | una por tarjeta |
| 20 | el título de la pantalla | uno |
| 16 | el título de una sección, y el texto normal | las que haga falta |
| 14 | lo que acompaña a una cifra | — |
| 12 | la nota al pie, el rótulo de un eje | nada que haya que leer para entender la pantalla |

**Esto corrige la regla anterior**, que decía «32 px como máximo, una cifra enorme no se lee mejor, solo grita». Estaba escrita antes de que hubiera producto, y lo que produjo medido el 30/11/2026 fue: **325 usos de 12 y 14 px contra 19 de todo lo demás junto**, el 94 % de la plataforma en los dos tamaños más pequeños. Una pantalla donde todo mide lo mismo no es sobria: es plana, no tiene dónde aterrizar la vista y obliga a **leerla** entera en vez de **mirarla**. Gritar es que todo esté en negrita; esto es lo contrario: **una** cifra grande por tarjeta y todo lo demás subordinado a ella. El Inicio de referencia del kit de marca (`05-Interfaz/inicio.html`) ya lo hacía así.

La cifra principal no lleva un tamaño fijo sino `clamp(1.75rem, 7.5vw, 3rem)` (clase `.cifra-grande`). A 48 px fijos «S/ 11,307.94» mide 294 px y el hueco dentro de la tarjeta en un teléfono de 375 px mide 293: por un píxel el importe se partía en dos renglones con el «S/» solo arriba, y un importe cortado por la mitad no es un importe.

#### Los gráficos, el 5/12/2026: un eje que se pueda leer

Marcelo mandó un panel de referencia y la comparación dejó el defecto a la
vista: **los gráficos de este producto no tenían eje**. Ni marcas, ni rejilla,
ni escala. La única referencia era una nota al pie que decía «tope
S/ 11,756», así que una barra a media altura no se podía traducir a ninguna
cifra sin pasar el ratón por encima.

Lo que se añadió, y las reglas que lo gobiernan:

- **El tope lo redondea `escalaDeEje`**, una función pura con pruebas: 11.756
  se convierte en 12.000 con marcas cada 3.000. El tope **nunca** queda por
  debajo del máximo real, porque una barra que se sale de su caja se dibuja
  recortada y miente sobre su valor.
- **Se prueban cuatro, cinco y seis intervalos y gana el tope más ajustado.**
  Con cuatro fijos, un máximo de 10.100 estiraba el eje hasta 12.000 y todas
  las barras se quedaban a tres cuartos del alto.
- **La rejilla va por detrás de las barras.** Una línea que cruza una barra la
  parte en dos y lo que se ve son dos barras cortas.
- **Las barras se miden contra el tope del eje**, no contra el máximo real. Si
  se midieran contra el máximo, la barra más alta tocaría el techo en vez de
  su línea de rejilla, y el eje diría una cifra mientras la barra dice otra.
- **El rótulo del eje va sin decimales** (`format(m, { sinDecimales: true })`,
  y solo cuando todas las marcas caen en unidades enteras). «S/ 12,000.00»
  cinco veces son quince caracteres de ceros. Las cifras de verdad —la tabla,
  la frase de estado, el globo— siguen llevando sus dos decimales.
- **El eje se queda quieto cuando el gráfico se desplaza.** Con doce meses en
  un teléfono las barras se van a la derecha; una escala que se va con ellas
  deja de poder leerse justo cuando hace falta.
- **El globo del ratón no sustituye a nada.** Va `aria-hidden`, porque lo que
  lee un lector de pantalla es la frase de estado de debajo, que sigue ahí y
  se actualiza igual con el tabulador. Si el globo no estuviera oculto, cada
  columna diría sus cifras dos veces.
- **En el eje de las trece semanas el cero está en medio**, con un solo paso
  para los dos lados (`escalaConCero`). Si cada mitad eligiera el suyo, un
  bache de cien soles se dibujaría tan hondo como un pico de diez mil y las
  líneas de rejilla no se encontrarían en el cero. La línea del cero va con el
  color de un borde de control y no con el de una línea decorativa: es la
  única que cambia el significado de lo que tiene encima y debajo.

**Lo que no se copió de la referencia: el verde y el rojo.** Allí los ingresos
van en verde y los gastos en rojo. Aquí siguen en azul (`--serie-entra`) y
ocre (`--serie-sale`), por dos razones. Verde contra rojo da ΔE 5,2 en
deuteranopia —ocho de cada cien hombres ven dos barras del mismo color
pegadas— mientras que este azul contra este ocre dan 22,6. Y en este producto
el rojo **ya significa otra cosa**: es la semana en que la caja cruza a cero.
Una pantalla llena de barras rojas que solo son gastos normales alarma sin que
pase nada. Cambiarlo es una línea en `tailwind.config.ts` si se decide que
pesa más la costumbre.

#### La pasada de tamaños del 1/12/2026, y lo que apareció debajo

Arreglar Inicio no arregló el resto. La medida el 1/12/2026, antes de tocar
nada fuera de Inicio: **149 usos de 12 px y 162 de 14 px** — 311 sitios por
debajo del texto normal. Después: **9 de 12 px y 187 de 14 px**.

Lo que no era evidente hasta contarlo es que **la letra pequeña venía
emparejada con el color más claro**: 76 de los 149 eran `text-xs text-subtle`,
12 px en el token más tenue de la paleta. Pequeño y pálido a la vez es lo que
se lee como letra de contrato. Al subirlos no solo cambió el tamaño: pasaron a
`text-muted`, que es el color del texto secundario de verdad.

Las reglas que salieron de ahí, y que valen para lo que venga:

- **La etiqueta de un campo es texto normal, no texto de apoyo.** Te dice qué
  escribir; sin ella el campo no se puede rellenar. 16 px. La ayuda de debajo
  sí apoya: 14.
- **Un párrafo con `max-w-prose` es prosa, y la prosa se lee a 16 px.** Eran 57.
- **Las cifras de una tabla son el contenido de la tabla.** Cuatro tablas
  estaban enteras a 14 px, la de las trece semanas incluida.
- **Un encabezado nunca baja de 16 px.** Había trece `<h2>`/`<h3>` a 14 y a 12.
- **Un campo donde se escribe nunca baja de 16 px**, y esta tiene además una
  razón mecánica: Safari en iPhone **hace zoom al enfocar** un campo con la
  letra por debajo de 16 px, y la pantalla se va de sitio. Eran 15.
- **12 px se queda solo donde 12 px es lo correcto**: los rótulos en
  versalitas (van en mayúsculas y con interletrado, así que se leen), la
  etiqueta bajo el icono de la barra inferior del móvil, el pie que dice el
  tope de la escala de un gráfico y la nota suelta de una fila.

Y una que no es de tipografía pero apareció con ella: **diecinueve controles
anulaban los 44 px** con `min-h-0`, el mínimo táctil que §6 dice que no se
negocia. `Boton` lo cumplía; diecinueve sitios lo deshacían al pasarle una
clase. Ahora son cero, y se comprueba renderizando: ningún `<button>` mide
menos de 44 px de alto en la pantalla del cronograma.

### Espaciado, radios, elevación

Escala de 4 px (4/8/12/16/24/32/48). Radios: 6 px controles, 10 px tarjetas, 999 px píldoras de estado. Elevación: casi nada — una sombra muy sutil en menús y diálogos, bordes para todo lo demás. Es un producto de datos, no una app de fotos.

### Formato local

`es-PE`. Miles con coma y decimales con punto, dos decimales siempre en montos (`S/ 1,250.00`, `US$ 500.00`). Fechas `dd/mm/aaaa` en lectura y `yyyy-mm-dd` en campos de entrada tipo fecha. Símbolo delante del número, separado por espacio fino. El formato sale de `currencies.minor_unit`, no de constantes.

---

## 3. Navegación

**Escritorio:** sidebar fija de 240 px, colapsable a iconos. Arriba, el selector de **organización → empresa** (dos niveles, porque la empresa filtra casi todo).

```
Hoy · Ventas · Dinero · Cómo voy · Ajustes
```

**Móvil:** la misma barra, abajo, con los cinco. Caben: en 375 px son 75 px por
destino y la etiqueta más larga («Cómo voy») mide menos de 50.

**Esto sustituye a los siete de antes** — «Inicio · Comercial · Catálogos ·
Finanzas · Pipeline · Análisis · Configuración» — por dos razones distintas:

1. **Las palabras.** De esas siete, ninguna es la que usaría un dueño de
   negocio hablando de su empresa, y «Pipeline» está en inglés. El producto es
   para quien no tiene un financiero al lado; si para usarlo hay que aprender
   primero el vocabulario de uno, el producto no sirve para eso.
2. **El cajón.** Con siete destinos solo caben tres abajo en un móvil, así que
   cuatro vivían dentro de un botón «Más». Una sección dentro de un cajón no
   la encuentra quien no sabe que existe. Con cinco no hay cajón.

Catálogos y Pipeline se fueron dentro de **Ventas**: qué vendes, a cuánto y qué
hay en juego son la misma pregunta. Las direcciones antiguas reenvían a las
nuevas, para que recargar con la app abierta en `/finanzas/conciliacion` no
deje a nadie en Inicio sin explicación.

**Las pestañas de cada sección son un desplegable en el móvil.** Con los
nombres en castellano llano, las cinco de «Dinero» ocupaban tres filas y 150 px
antes de empezar la pantalla; y desplazarlas en horizontal, que era lo de
antes, esconde la última — justo «cuadrar con el banco». Un `<select>` nativo
es un control en vez de cinco, dice en cuál estás y abre la lista entera.

El `+` central de acciones rápidas sigue pendiente.

**Dos reglas que no se ven hasta que faltan** (escritas el 26/11/2026, después de que las dos se notaran como «se queda pegado en una pantalla en blanco»):

- **Cambiar de pantalla te deja arriba de la nueva.** El navegador lo hace solo al cargar una página; dentro de una aplicación de una sola página no carga nada y la posición se queda donde estaba, así que quien venía de la mitad de una pantalla larga aterriza en la mitad de la siguiente, a veces en una zona sin nada. Volver atrás es la excepción: ahí la posición anterior es lo que se espera, y la restaura el navegador.
- **La barra lateral está pegada arriba**, de la altura de la ventana. Si se desplaza con el contenido, en una pantalla larga hay que subir hasta arriba para poder cambiar de sección.

---

## 4. Las cinco pantallas prioritarias (F0-5)

### 4.1 Inicio

```
┌─ Inicio ─────────────────── [Org ▾] [Entidad: todas ▾] ─┐
│                                                          │
│  CAJA DISPONIBLE HOY                                     │
│  ┌──────────────────────┐  ┌──────────────────────┐      │
│  │ PEN                  │  │ USD                  │      │
│  │ S/ 24,180.50         │  │ US$ 8,420.00         │      │
│  │ BCP Soles  18,900.50 │  │ Mercury     8,420.00 │      │
│  │ Caja chica  5,280.00 │  │                      │      │
│  └──────────────────────┘  └──────────────────────┘      │
│  Total referencial S/ 57,018  ·  TC 3.90 al 31/12 (SBS) ⓘ│
│                                                          │
│  ┌ POR COBRAR ──────────┐  ┌ POR PAGAR ───────────┐      │
│  │ S/ 12,400 · 4 docs   │  │ S/ 3,200 · 2 docs    │      │
│  │ ⚠ 1 vencido S/ 2,000 │  │ vence en 5 d         │      │
│  └──────────────────────┘  └──────────────────────┘      │
│                                                          │
│  ACCIONES PRÓXIMAS                                       │
│  ⚠  Factura 001-0042 venció hace 6 días      [Registrar]│
│  ○  Cuenta BCP Soles sin cuadrar: diciembre   [Cuadrar] │
│  ○  3 movimientos sin categoría               [Revisar] │
└──────────────────────────────────────────────────────────┘
```

Decisiones: la caja va **arriba y por moneda**; el consolidado es una línea de texto subordinada, no una tarjeta (si fuera tarjeta, competiría con las cifras reales). "Por cobrar" nunca se suma a la caja en el mismo bloque. Las acciones próximas son accionables, no informativas.

**Cómo quedó el 30/11/2026, y por qué cambió.** Marcelo lo dijo así: «visualmente no acompaña, me pierdo muchísimo con la información». Inicio tenía **siete secciones** —caja, centro de mando, por pagar, por cobrar, trece semanas, acciones, falta configurar—, todas abiertas a la vez, todas del mismo tamaño de letra, y la tabla de proyección aportaba ella sola trece filas por cuatro columnas. El orden nuevo responde a lo que se pregunta a las ocho de la mañana, en ese orden:

1. **Lo que tienes hoy** — una cifra grande por moneda, y el desglose por cuenta **plegado** («Repartido en 2 cuentas»).
2. **¿Me alcanza?** — *una frase*: «con lo que hay previsto, la semana del 12 de enero cierras en rojo: S/ −1,240.00», o su contraria si no cruza el cero. Es la conclusión que antes había que **deducir** leyendo la tabla de trece semanas. La aritmética ya existía y se calculaba dos veces en la misma pantalla; ahora se calcula una (`veredictos`) y de ahí leen la frase, el gráfico y la tabla.
3. **Lo que te deben y lo que debes** — dos tarjetas, una nota al pie en vez de dos diciendo lo mismo.
4. **Qué conviene hacer hoy** — las acciones, subidas por delante del gráfico: son lo urgente, el gráfico es lo estratégico.
5. **Cómo va el negocio** — las tres gráficas elegibles, con su pregunta escrita en 16 px delante, no en 12 px debajo de las pestañas.
6. **Semana por semana** — la tabla de trece filas, ahora detrás de «Ver las trece semanas». No se borra: una proyección que no se puede comprobar no sirve para decidir. Pero comprobar es un acto voluntario, no el estado por defecto de la pantalla.

Dos cosas que se arreglaron al mirarlo renderizado y no solo al afirmar sobre ello en una prueba: el importe grande se partía en dos renglones en un teléfono de 375 px (ver *Tipografía*), y en el gráfico mes a mes **una barra de valor cero seguía ocupando su ancho**, lo que empujaba a la otra fuera del centro de la columna; una barra que no cae debajo de su mes se lee como el mes de al lado.

### 4.2 Cotización (editor)

Dos columnas en escritorio, acordeón en móvil.

```
┌─ Cotización COT-2027-014 · Borrador ────── [Vista previa] [Emitir] ─┐
│ Cliente [Acme SAC ▾]   Entidad [3 Brothers MKT SAC ▾]               │
│ Marca   [Nlima ▾]  Moneda [PEN ▾]  IGV [18% ▾]  Vence [30d]         │
├──────────────────────────── LÍNEAS ─────────────────────────────────┤
│ 1 · Campaña de lanzamiento                           [▾ costos]     │
│     Cant 1   Precio neto  S/ 8,500.00     Neto   S/ 8,500.00        │
│     ┌ Costos (solo finanzas) ───────────────────────────────┐       │
│     │ Dirección creativa  12 h × S/ 120      S/ 1,440.00    │       │
│     │ Diseñador           40 h × S/  60      S/ 2,400.00    │       │
│     │ Licencia stock       1 ×   S/ 180      S/   180.00    │       │
│     │ Costo línea                            S/ 4,020.00    │       │
│     │ ⟳ Sugerir precio con fee [ 80 ]%  →    S/ 7,236.00    │       │
│     └───────────────────────────────────────────────────────┘       │
│ [+ línea]  [+ desde servicio ▾]                                     │
├─────────────────────────────────────────────────────────────────────┤
│ Neto  S/ 8,500.00   IGV  S/ 1,530.00   TOTAL  S/ 10,030.00          │
│ ─────────────────────────────────────────────────────────────       │
│ Costo S/ 4,020.00   Utilidad S/ 4,480.00                            │
│ MARGEN 52.7 %        markup 111.4 %                 (solo finanzas) │
└─────────────────────────────────────────────────────────────────────┘
```

Decisiones: **margen y markup están separados, con el margen en mayor jerarquía** — es la corrección directa del defecto del cotizador actual. El fee es un botón que *sugiere* un precio, no un campo que lo *determina*: el precio es editable y manda. El bloque de costos es colapsable y desaparece por completo para el rol comercial (no aparece bloqueado ni vacío: no existe). Emitir avisa de que congela la versión.

### 4.3 Ficha de servicio

```
┌─ Servicio · Campaña de lanzamiento ──────── [Activo ●] [Guardar] ─┐
│ Código [CAMP-001]  Categoría [Marketing ▾]  Tipo [Proyecto ▾]     │
│ Moneda sugerida [PEN ▾]                                           │
│ Descripción [......................................]              │
├─ INCLUYE ──────────────────┬─ NO INCLUYE ───────────────────────┤
│ ⠿ Estrategia y plan        │ ⠿ Pauta publicitaria                │
│ ⠿ 8 piezas gráficas        │ ⠿ Producción audiovisual            │
│ ⠿ 1 ronda de ajustes       │ [+ añadir]                          │
│ [+ añadir]                 │                                      │
├─ CONDICIONES ──────────────────────────────────────────────────── │
│ [50% de anticipo, 50% contra entrega. Validez 15 días.]           │
├─ COMPOSICIÓN DE COSTO ─────────────────────────── (solo finanzas) │
│ Rol/Personal   Dirección creativa   12 h × S/ 120 = S/ 1,440      │
│ Herramienta    Licencia stock        1 u × S/ 180 = S/   180      │
│ [+ costo ▾]                          Costo total    S/ 4,020      │
│ Fee por defecto [80]%  → precio sugerido  S/ 7,236                │
│ Precio de venta sugerido [S/ 8,500]  →  MARGEN REAL 52.7 %        │
└───────────────────────────────────────────────────────────────────┘
```

Decisiones: incluye/no incluye lado a lado y reordenables por arrastre (⠿), porque es lo que más se edita. **El margen real se muestra junto al precio sugerido**, no escondido: es la cifra que evita cotizar a pérdida. Nota al pie: "Cambiar esta ficha no modifica cotizaciones ya emitidas."

### 4.4 Nuevo movimiento

La pantalla más usada del sistema. Un formulario, una columna, sin pestañas.

```
┌─ Nuevo movimiento ───────────────────────────────────┐
│  ( ) Cobro    ( ) Pago    ( ) Transferencia    ( ) Otro│
│                                                       │
│  Cuenta        [BCP Soles · PEN ▾]                    │
│  Monto              [          1,200.00 ]  PEN        │
│  Fecha de valor  [05/01/2027]  ⓘ fecha del banco      │
│  Contraparte   [Acme SAC ▾]                           │
│  Categoría     [Servicios profesionales ▾]            │
│  Referencia    [Op. 884512]  ⓘ ayuda a conciliar      │
│  Descripción   [...........................]          │
│                                                       │
│  ┌ ¿Cubre un documento? ──────────────────────────┐   │
│  │ ☑ F001-0042 Acme SAC   S/ 1,000 de S/ 1,000    │   │
│  │ ☑ F001-0043 Acme SAC   S/   200 de S/   800    │   │
│  │ Asignado S/ 1,200 de S/ 1,200 ✓                │   │
│  └────────────────────────────────────────────────┘   │
│                                      [Cancelar][Guardar]│
└───────────────────────────────────────────────────────┘
```

Decisiones: la moneda **no se elige**, se hereda de la cuenta y se muestra como texto (INV-9: elegirla sería ofrecer un error). La fecha por defecto es hoy pero se etiqueta "fecha del banco" para enseñar la distinción que todo el modelo necesita. La asignación a documentos va **en el mismo formulario**, con el contador "asignado X de Y": es donde se enseña, sin una palabra de manual, que cobrar y deber son cosas distintas. Si el usuario elige un documento de otra moneda, la fila aparece inhabilitada con la razón (INV-4).

### 4.5 Cuadre / Conciliación

En v1 es cuadre manual; en F4 la misma pantalla gana una pestaña de importación. Mismo esqueleto para no rediseñar.

```
┌─ Cuadre · BCP Soles · Enero 2027 ──────────────────────────┐
│  Saldo según app   S/ 24,180.50                             │
│  Saldo declarado  [S/ 24,180.50]  ⓘ cópialo de tu banca     │
│  DIFERENCIA        S/ 0.00  ✓ cuadra                        │
│                                                             │
│  34 movimientos · 31 vistos en banco · 3 pendientes         │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ ☑ 05/01  Cobro Acme SAC        Op.884512  +1,200.00 │    │
│  │ ☑ 06/01  Pago alquiler         ─           -2,500.00│    │
│  │ ☐ 08/01  Comisión mantenim.    ─             -15.00 │    │
│  └─────────────────────────────────────────────────────┘    │
│                                    [Cerrar enero] (activo)  │
└─────────────────────────────────────────────────────────────┘
```

En F4 se añaden: pestaña "Importar", y la bandeja con los seis estados, cada sugerencia mostrando **sus razones** ("monto exacto · fecha +1 día · referencia coincide · 0.93") y nunca preconfirmada.

**Cómo quedó, y por qué cambió** (26/11/2026). La pantalla construida no es una bandeja de líneas con casillas: es **una tarjeta que dice qué falta y lo resuelve en dos botones**. La primera versión sí era la bandeja, y el primer extracto real la tumbó: veinticinco líneas de Mercury, veintitrés sin anotar, una decisión por línea. Nadie revisa veintitrés veces lo mismo; se abandona. El orden de lectura de ahora es: qué cuenta → **qué falta y qué hacer** (confirmar lo que ya tenías, traer lo que no, y el aviso de los traspasos entre cuentas propias) → el detalle línea por línea, cerrado → cerrar el periodo → importar. Las sugerencias siguen mostrando sus razones y ninguna se preconfirma: lo que se agrupa es la petición, no la comprobación (INV-8.9).

Y la mitad de las preguntas del importador desaparecieron: el nombre del extracto se deduce del propio archivo —fechas de las líneas y nombre de la cuenta— y los seis desplegables de columnas viven dentro de un `<details>` que solo se abre si no se leyó ninguna línea. Antes eran cinco preguntas antes de la única que importa, que es si las líneas de ejemplo son las del extracto de verdad.

---

### 4.6 Dos cosas que faltaban en todas las pantallas

Escritas el 26/11/2026, las dos después de que Marcelo las pidiera con sus palabras.

**El botón de alta, arriba.** «Para agregar compra no es nada intuitivo. Debería haber un botón de más.» El formulario de alta vive al final de la página, debajo de la lista, y nada arriba decía que existiera: si no bajas, no lo encuentras. `Seccion` acepta ahora un atajo —`alta={{ texto, id }}`— que dibuja un `+ Anotar una compra` en la cabecera, desplaza hasta el formulario y **deja el cursor dentro del primer campo**. Dieciséis pantallas lo llevan. No abre un diálogo a propósito: estos formularios enseñan cosas mientras los rellenas —el desglose del IGV, el saldo de la cuenta, lo que queda por asignar— y un diálogo que tapa la pantalla se lleva por delante justo eso.

**El centro de mando, en Inicio.** «Me gustaría que en el inicio haya una gráfica, que sea como el centro de comando, que pueda elegir gráficas… visualmente no acompaña, me pierdo con la información.» Debajo de la caja de hoy hay una tarjeta con tres vistas, en un grupo de radio de verdad —flechas del teclado, «uno de tres» para un lector de pantalla—: **mes a mes** (en qué mes vendiste más), **trece semanas** (con qué saldo cierras cada una, con su línea de cero y el rojo al otro lado) y **por cliente** (de quién viene el ingreso, con el aviso de concentración si uno pesa más de la mitad). Los datos salen de la misma consulta que Análisis, con la misma clave de caché: las dos pantallas no pueden discrepar porque leen lo mismo.

En Análisis → Resultado las tres listas de números —de dónde vino, en qué se fue, a quién se le pagó— son ahora barras horizontales, una serie por moneda y nunca dos monedas en la misma escala. Un solo color por gráfico: la identidad la lleva el nombre escrito al lado, no el tono, porque un color por cliente obliga a inventar un tono con cada cliente nuevo y a partir del quinto nadie distingue cuál es cuál.

---

## 5. Estados: un vocabulario único

| Estado | Texto | Icono | Color |
|---|---|---|---|
| Borrador | Borrador | ○ | neutral |
| Enviada | Enviada | → | info |
| Negociación | En negociación | ↔ | warning |
| Aprobada | Aprobada | ✓ | positive |
| Perdida | Perdida | ✕ | negative |
| Anulada | Anulada | ⊘ | neutral + tachado |
| Pendiente de cobro | Por cobrar | ◷ | info |
| Parcial | Parcial 40 % | ◐ | warning |
| Pagado | Pagado | ✓ | positive |
| Vencido | Vencido 6 d | ⚠ | negative |
| Cuadrado | Cuadra | ✓ | positive |
| Con diferencia | Diferencia S/ 15 | ⚠ | negative |
| Proyección | Previsto | ◌ | info, con borde discontinuo |

"Previsto" con borde discontinuo es la convención que separa visualmente proyección de hecho, en todas las pantallas.

**Y un estado más, el que no se diseña y hace falta igual: la pantalla rota.** Un fallo al dibujar una sección no puede dejar la aplicación en blanco —React desmonta el árbol entero si nadie recoge el error—, porque una página blanca no se puede ni leer ni contar. `src/components/Pantalla.tsx` la convierte en una tarjeta que dice que el fallo es del programa y no de los datos, deja el menú en pie, ofrece reintentar y recargar, y enseña el texto técnico dentro de un `<details>`: un fallo que el usuario puede copiar y mandar se arregla; uno que solo él vio, se adivina. Hay dos redes, una por pantalla —rearmada al navegar, con `key={pathname}`— y otra por encima del armazón, para el fallo que ocurre donde ya no hay menú al que volver.

---

## 6. Accesibilidad (requisito, no adorno)

- Todo operable con teclado; anillo de foco visible de 2 px con `--accent`, nunca `outline: none`.
- Diálogos con foco atrapado y retorno al disparador; `Esc` cierra, salvo en formularios con cambios sin guardar (que preguntan).
- Tablas con `<caption>`, encabezados `scope`, y en móvil se convierten en tarjetas, no en scroll horizontal.
- Objetivos táctiles de 44 × 44 px mínimo.
- Errores de formulario junto al campo, con `aria-describedby`, y un resumen al inicio del formulario al enviar.
- Contraste AA verificado en claro **y** oscuro. Los colores semánticos sobre fondo suave se revisan uno por uno.
- `prefers-reduced-motion` respetado: sin transiciones salvo la opacidad.
- Nada depende solo del color (regla de los tres códigos, §1.4).

---

## 7. Orden de trabajo de diseño

1. Tokens y verificación de contraste (F0-4).
2. Wireframes de estas cinco pantallas, móvil y escritorio, aprobados antes de maquetar (F0-5).
3. Componentes base: tabla de datos, campo monetario, selector de cuenta, píldora de estado, estado vacío, hoja de acción móvil.
4. Pantallas, en el orden de ejecución del roadmap (Finanzas antes que Cotizador).
5. El PDF de la propuesta se diseña aparte: es un documento impreso, con otra tipografía y otra retícula. No se deriva de la pantalla.

---

## 8. Wireframes publicados (F0-5)

**Lienzo:** https://claude.ai/artifact/WGvmH8gmBmycTGdK6noHEi — privado; nadie más puede abrirlo hasta que lo compartas desde el menú Share de la página.

Once artboards, mid-fidelity, con los tokens de §2 aplicados:

| Fila | Artboards |
|---|---|
| Portada | Leyenda de tokens con los dos temas lado a lado, los 13 estados de §5 y la escala tipográfica |
| Escritorio · 1360 px | Inicio · Cotización · Ficha de servicio · Nuevo movimiento · Cuadre |
| Móvil · 390 px | Las mismas cinco, rediseñadas: barra inferior de 5 destinos, `+` central, y las tablas convertidas en tarjetas |

**Son navegables, no estáticos:** la navegación lateral y la barra inferior enlazan entre pantallas, cada pantalla trae un conmutador claro/oscuro en su barra superior, y tres interacciones están vivas porque son las que enseñan una regla financiera:

- **Cotización:** desplegar el bloque de costos de cada línea, que es lo que el rol comercial no ve.
- **Nuevo movimiento:** marcar y desmarcar documentos, con el contador «asignado X de Y» recalculándose. La factura en USD aparece inhabilitada: es INV-4 hecho interfaz.
- **Cuadre:** marcar movimientos como vistos y escribir el saldo declarado; la diferencia se recalcula y el botón «Cerrar enero» solo se habilita con diferencia cero (criterio §8.12). El caso con diferencia deja S/ 15.00, que es exactamente la comisión sin marcar.

**Decisiones de diseño que conviene mirar con atención:**

1. En Inicio, la caja va arriba y por moneda; el consolidado referencial es **una línea de texto subordinada**, no una tarjeta. Si fuera tarjeta competiría con las cifras reales y acabaría leyéndose como si fuera dinero de una sola moneda.
2. En la cotización, **el margen tiene jerarquía tipográfica mayor que el markup** (32 px contra 18 px). Es la corrección directa del defecto del cotizador actual, que llama «margen» al markup.
3. El fee es un **botón que sugiere** un precio, no un campo que lo determina. Cada línea muestra si su precio se fijó a mano o se derivó del fee.
4. En «Nuevo movimiento» la moneda aparece como **texto, no como selector**: ofrecerla sería ofrecer un error (INV-9).

**Dos preguntas abiertas, anotadas en el lienzo:**

- En Inicio, ¿la caja va antes o después de «Por cobrar / Por pagar»? Está puesta antes, con el argumento de que lo primero que se pregunta por la mañana es cuánto hay.
- En la cotización, para el rol finanzas, ¿el bloque de costos abre desplegado o cerrado? Está cerrado salvo la primera línea.
