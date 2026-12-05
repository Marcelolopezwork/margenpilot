# Margen Pilot — todo lo que hay que saber para llenarlo de datos

> **Para qué es este documento.** Describe un producto llamado **Margen Pilot** y,
> sobre todo, **qué datos comerciales hace falta cargarle para que funcione**:
> empresas, monedas, impuestos, cuentas, categorías, costos, precios, clientes y
> gastos fijos.
>
> **Lo que te pido** está al final, en la **Parte 4**. Lee antes las partes 1 a 3,
> porque hay tres o cuatro reglas que, si se ignoran, producen números que
> parecen razonables y están mal.

---

## Antes de mandar esto: rellena estos huecos

Esto es lo único que el documento no sabe. Complétalo tú antes de pegarlo.

```
MIS EMPRESAS (una línea por cada una):
  Nombre: ______________  País: ____  Moneda: ____  Impuesto: ____%
  Nombre: ______________  País: ____  Moneda: ____  Impuesto: ____%

A QUÉ ME DEDICO, en dos frases:
  ______________________________________________________________

LO QUE VENDO (los servicios, aunque sea en sucio):
  ______________________________________________________________

QUÉ FACTURO AL MES, más o menos: ______________

CUÁNTA GENTE TRABAJA CONMIGO y cómo le pago (sueldo / por hora / por proyecto):
  ______________________________________________________________

QUÉ HERRAMIENTAS PAGO AL MES (software, suscripciones):
  ______________________________________________________________
```

---

# Parte 1 · Qué es Margen Pilot

Es una herramienta de finanzas para **dueños de negocio de servicios que no son
financieros**. Agencias, estudios, consultoras. La premisa de todo el producto
es ésta: si para usarlo hace falta contratar a un contador que te lo traduzca,
el producto no sirve.

Responde cuatro preguntas, y nada más:

1. **¿Cuánto tengo hoy?** — el dinero real, por moneda y por cuenta.
2. **¿Me alcanza?** — una proyección de trece semanas que dice si en algún
   momento la caja cruza a negativo, y qué semana.
3. **¿Cuánto me deben y cuánto debo?** — por separado, nunca restado lo uno de
   lo otro.
4. **¿Cuánto deja cada trabajo?** — el margen real de cada pieza de trabajo,
   comparado con el margen que prometía la cotización.

Lo que **no** es: no es un contabilizador, no emite facturas ante la SUNAT, no
reemplaza al contador. Es el tablero del dueño.

## Cómo está organizado por dentro

Cinco secciones:

| Sección | Qué hay dentro |
|---|---|
| **Hoy** | La caja de hoy, si alcanza, lo que te deben, lo que debes, y qué conviene hacer |
| **Ventas** | Cotizaciones · En juego · Clientes · Tus precios · Costos |
| **Dinero** | Entra y sale · Compras · Todos los meses · Lo que viene · Cuadrar con el banco |
| **Cómo voy** | El mes (resultado del periodo) · Cada trabajo (margen por trabajo) |
| **Ajustes** | Empresas · Marcas · Monedas · Impuestos · Cuentas · Categorías · Tipo de cambio |

## El flujo completo, de principio a fin

```
Servicio del catálogo  →  Cotización  →  Se aprueba  →  Nace un «trabajo»
  (precio y costo             (versión        (queda        (con el precio y el
   esperado)                   congelada)      la foto)      costo esperados)
                                   ↓
                            Cronograma de cobro
                            (el total repartido en cuotas con fecha)
                                   ↓
                     Se emite el documento de cada cuota
                                   ↓
                        Entra el dinero → cuenta de banco
                                   ↓
          Los costos reales se van anotando contra ese trabajo
                                   ↓
                   Margen real  vs.  margen que prometiste
```

---

# Parte 2 · Las reglas que no se negocian

Son las que hacen que los números signifiquen algo. Si generas datos ignorando
alguna, los datos van a entrar en el sistema y van a dar cifras equivocadas.

### R1 — El fee es **markup sobre costo**, no margen sobre precio

Esto es lo que más se equivoca, y está escrito en el código del proyecto como
«el error exacto que tenía el cotizador anterior».

```
precio = costo × (1 + fee/100)
```

Un fee de **80** significa: costo 1,000 → precio **1,800**.

Eso NO es un margen del 80 %. El margen sobre precio de ese caso es
**44,4 %** ((1800−1000)/1800). Si lo que quieres es un margen del 50 % sobre
precio, el fee que hay que poner es **100**. La tabla de equivalencias:

| Margen que quieres (sobre precio) | Fee que hay que poner |
|---|---|
| 30 % | 42,9 |
| 40 % | 66,7 |
| **50 %** | **100** |
| 60 % | 150 |
| 70 % | 233,3 |

### R2 — El dinero se guarda en enteros, nunca en decimales

Internamente todo son céntimos (`minor units`). Nunca hay un `float` tocando
dinero. Para los datos que vas a generar **escribe decimales normales**
(`1250.00`); el sistema los convierte. Pero no inventes importes con tres
decimales: el sol y el dólar tienen dos.

### R3 — Cada empresa es una contabilidad aparte

Si opero con una SAC peruana y una LLC americana, son **dos libros**. Ninguna
cifra mezcla las dos. No existe «el total del grupo» salvo que haya un tipo de
cambio cargado y se diga explícitamente. Esto no es una preferencia de informe:
la base de datos lo impide.

### R4 — Una cuenta, una moneda

Si un banco real tiene cuenta en soles y en dólares, **son dos cuentas** en el
sistema, no una con dos monedas.

### R5 — Lo que te deben y lo que debes no se restan

Una factura que te deben y otra que debes no se compensan: no vencen el mismo
día ni las paga la misma persona.

### R6 — Una cuota prevista no es una factura

Pactar en un cronograma que te pagan en marzo entra en la **proyección**. No
entra en «lo que te deben» hasta que se **emite el documento**.

### R7 — El gasto es el día que llega la factura, no el día que se paga

Una factura de proveedor con 30 días de plazo es gasto el día que se emite. Y
el IGV que lleva dentro **no es tu gasto**: es crédito fiscal.

### R8 — Un gasto de todos los meses es una regla, no un movimiento

«Netflix, S/45, todos los días 3» no toca el saldo de ninguna cuenta. Alimenta
la proyección. El saldo cambia el día que lo pagas de verdad y lo registras.

### R9 — Nunca se guarda un número de cuenta completo

Solo los **últimos 4 dígitos**. No lo pongas entero en ningún dato que generes.

---

# Parte 3 · Qué hay que llenar, en orden

**El orden importa**: cada pieza depende de la anterior. Una marca necesita una
empresa; una cuenta necesita una empresa y una moneda habilitada; un servicio
necesita costos.

---

## 1 · Empresas

La empresa que factura. Si opero en dos países, son dos empresas.

| Campo | Qué es | Obligatorio |
|---|---|---|
| Razón social | El nombre que se imprime en las cotizaciones | sí |
| País | Código de dos letras: `PE`, `US` | sí |
| Moneda habitual | `PEN`, `USD` | sí |
| Identificación fiscal | RUC, EIN… | no |
| Dirección, teléfono, correo | Se imprimen al pie de la cotización | no |
| Condiciones por defecto | Texto legal que sale en toda cotización | no |

---

## 2 · Monedas

El sistema trae `PEN` (Sol peruano, `S/`, 2 decimales) y `USD` (Dólar, `US$`, 2
decimales). Hay que **habilitar** las que se usan.

---

## 3 · Impuestos — uno por empresa

| Campo | Qué es |
|---|---|
| Empresa | A cuál pertenece la tasa |
| Nombre | «IGV», «Exento», «Sales tax» |
| Porcentaje | `18.0000` para el IGV peruano, `0.0000` para una LLC |
| Por defecto | Solo una por empresa. Es la que propone el cotizador |

Una empresa al 0 % no muestra bloque de impuesto en la cotización.

---

## 4 · Marcas

El nombre comercial con el que sale la cotización. Pertenece a una empresa.
Puedo tener todas las que quiera. Una marca **no tiene caja ni documentos
propios**: el dinero y los impuestos son de la empresa.

| Campo | Qué es |
|---|---|
| Nombre | El nombre comercial |
| Empresa que factura | De cuál cuelga |
| Logo | Imagen |
| Color de acento | Hex, para la propuesta en PDF |

---

## 5 · Cuentas de banco

| Campo | Qué es |
|---|---|
| Nombre | «BCP soles», «Caja chica», «Wise USD» |
| Empresa | Obligatorio: una cuenta pertenece a un libro y solo a uno |
| Tipo | `bank` · `cash` · `wallet` · `card` |
| Moneda | Una sola (ver R4) |
| Banco | Nombre del banco |
| Últimos 4 dígitos | **Solo cuatro** (ver R9) |

---

## 6 · Categorías de gasto

Son de la organización entera, no de una empresa, para que los informes
comparen los dos libros con el mismo criterio.

| Campo | Qué es |
|---|---|
| Nombre | «Equipo y colaboradores», «Publicidad digital», «Software» |
| Dirección | `in` (solo entradas) · `out` (solo salidas) · `both` |
| Categoría padre | Opcional, permite jerarquía |

**Importante**: «Movimientos del dueño» existe aparte a propósito. Un aporte o
un retiro mueve la caja **pero no es ingreso ni gasto**, y no debe ensuciar el
resultado del negocio.

Un punto de partida razonable para una agencia:

```
Equipo y colaboradores · Publicidad digital · Software y suscripciones
Producción creativa · Operación · Oficina y servicios · Impuestos y tasas
Comisiones bancarias · Movimientos del dueño
```

---

## 7 · Categorías de servicio

Para agrupar el catálogo. Ejemplo: `Estrategia · Contenido · Pauta · Diseño ·
Web · Consultoría`.

---

## 8 · Ítems de costo — **esto es lo que de verdad falta**

Es el catálogo de **lo que me cuesta producir**. Sin esto no hay margen: el
sistema no puede saber cuánto deja un trabajo si no sabe cuánto cuesta.

| Campo | Qué es |
|---|---|
| Nombre | «Diseñador senior», «Figma», «Fotógrafo externo» |
| Tipo | `role` (persona) · `tool` (herramienta) · `external` (tercero) · `other` |
| Unidad | Texto libre: «hora», «mes», «palabra», «proyecto», «pieza» |
| Costo unitario | Cuánto cuesta **una** unidad |
| Moneda | `PEN` o `USD` |
| Notas | Lo que haga falta recordar |

**Cómo calcular el costo por hora de alguien en planilla**, que es lo que casi
nadie hace bien:

```
costo por hora = (sueldo bruto mensual × factor de carga) ÷ horas productivas al mes
```

- **Factor de carga** en Perú: ≈ 1,45 (gratificaciones, CTS, EsSalud, vacaciones).
- **Horas productivas**: no son 160. Entre 120 y 130 reales, descontando
  reuniones internas, administración y tiempo muerto.

Ejemplo: sueldo S/3,000 × 1,45 ÷ 125 = **S/34,80 la hora**.

---

## 9 · Servicios (fichas de precio) — el corazón del catálogo

Una ficha dice **qué vendo, qué lleva por dentro y a cuánto**.

| Campo | Qué es |
|---|---|
| Código | Único. Ej. `SOC-MGMT-01` |
| Nombre | «Gestión de redes sociales» |
| Categoría | De las de arriba |
| Descripción | Para la propuesta |
| Tipo | `one_off` (una vez) · `recurring` (se repite) · `retainer` (fee mensual) |
| Periodicidad | Solo si no es `one_off`: «mensual», «trimestral»… |
| Moneda sugerida | `PEN` o `USD` |
| **Fee por defecto** | El markup **sobre costo**. Ver **R1** |

Y por dentro, **las líneas de costo**: qué ítems del catálogo lleva y cuántas
unidades de cada uno.

```
Ficha: «Gestión de redes sociales» · recurrente mensual · fee 80 %

  Community manager      20 horas × S/ 28,00  =  S/ 560,00
  Diseñador               8 horas × S/ 34,80  =  S/ 278,40
  Herramienta de agenda    1 mes  × S/  45,00 =  S/  45,00
  ─────────────────────────────────────────────────────────
  Costo                                          S/ 883,40
  Precio (costo × 1,80)                          S/ 1.590,12
  Margen sobre precio                                 44,4 %
```

También acepta **condiciones** por ficha, de cuatro tipos: `include` (qué
incluye), `exclude` (qué no), `condition` (condiciones) y `note`.

---

## 10 · Clientes y proveedores

Los dos tienen la misma forma: **nombre** (obligatorio), identificación fiscal,
correo y notas.

---

## 11 · Gastos de todos los meses

| Campo | Qué es |
|---|---|
| Empresa que lo paga | Obligatorio. Si lo pagan dos a medias, son dos gastos |
| Concepto | Como lo vas a reconocer en el archivo del banco |
| Importe y moneda | |
| Cada cuánto | `weekly` · `monthly` · `quarterly` · `yearly` |
| Día del mes | Opcional. Un 31 se recorta al último día del mes que no lo tenga |
| Desde / hasta | La primera vez que se cobra, y hasta cuándo |
| Categoría | De las de gasto |
| Sale de | Cuenta. Opcional |
| Ficha de costo | Si ya está en la lista de costos, se enlaza y no se teclea dos veces |

---

## 12 · Tipo de cambio

Solo hace falta si se quiere ver un total consolidado de dos empresas en
monedas distintas. Se carga a mano con su fecha y su fuente. **El sistema nunca
se lo inventa**: si no hay tasa, no hay total consolidado, y lo dice.

---

# Parte 4 · Lo que te pido

Con todo lo anterior, y con los huecos que rellené arriba, **genera el juego
completo de datos comerciales para cargar en Margen Pilot**.

### Qué quiero de vuelta

Una sección por cada punto, en este orden, en tablas Markdown listas para
copiar:

1. **Empresas** — con país, moneda e identificación fiscal
2. **Impuestos** — uno por empresa, marcando el de por defecto
3. **Marcas**
4. **Cuentas de banco** — con tipo y moneda (solo últimos 4 dígitos, o déjalos
   en blanco)
5. **Categorías de gasto** — entre 8 y 12, con su dirección
6. **Categorías de servicio** — entre 4 y 8
7. **Ítems de costo** — **esta es la sección más importante**: entre 15 y 25
   ítems, con tipo, unidad, costo unitario y moneda. Para los roles, **enseña
   el cálculo** (sueldo × factor ÷ horas productivas), no solo el resultado
8. **Servicios** — entre 8 y 15 fichas. De cada una: código, nombre, categoría,
   tipo, fee, y **su composición de costos línea por línea** con el costo
   total, el precio resultante y el margen sobre precio ya calculado
9. **Gastos de todos los meses** — lo que se paga sí o sí cada mes
10. **Clientes y proveedores** — unos cuantos de ejemplo para arrancar

### Reglas de la respuesta

- **Usa la fórmula de markup de R1.** En cada ficha pon las dos cifras: el fee
  que se carga en el sistema **y** el margen sobre precio que resulta. Si las
  confundes, todo el catálogo queda mal.
- **Precios realistas para el mercado peruano**, en soles, salvo lo que
  claramente se cobre en dólares.
- **Nada de números redondos de relleno.** Un costo por hora de «S/50,00
  exactos» para tres roles distintos delata que te lo inventaste.
- **Marca con 🔸 todo lo que estés suponiendo** y que yo deba confirmar.
- Si algo que pedí **no se puede deducir** de lo que te di, **pregúntamelo en
  una lista corta al final** en vez de rellenarlo a ojo.

### Lo primero que quiero ver

Antes de las tablas, dime en **cinco líneas** qué me falta saber de mi propio
negocio para que esto tenga sentido. Si hay algo que no me he preguntado nunca
y debería, dímelo ahí.
