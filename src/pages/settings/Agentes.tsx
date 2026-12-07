import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { puedeVerCostos, useOrgElegida } from '../../app/org-context';
import { mensajeDeError } from '../../lib/errors';
import { formatoFecha } from '../../lib/format';
import { requireSupabase } from '../../lib/supabase';
import { Alta, Fila, Lista, Seccion } from '../../components/piezas';
import { Aviso, Boton, Campo, Cargando, Etiqueta, Selector, Tarjeta } from '../../components/ui';
import { useRecargar } from '../../components/recargar';
import type { Enums } from '../../types/database';

/**
 * Agentes: las llaves con las que ChatGPT o Claude entran a leer y a anotar.
 *
 * Esta pantalla no es una lista de ajustes: es una cerradura, y se lee como
 * tal. Tres cosas que tienen que estar a la vista y no escondidas en un menú:
 *
 *  1. **El token se ve una sola vez.** En cuanto se recarga la pantalla ya no
 *     existe en ningún sitio: lo guardado es su hash. Por eso el aviso de
 *     «cópialo ahora» es grande y no una nota al pie.
 *  2. **Los dos interruptores están arriba y empiezan apagados.** El ámbito de
 *     un token dice lo que el agente trae; el interruptor es la llave de paso
 *     de la organización, y se cierra sin revocar nada.
 *  3. **El rastro se enseña.** Un agente con permiso de escritura hace cosas
 *     que hay que poder revisar al día siguiente, así que las últimas llamadas
 *     y los últimos correos van en la misma pantalla que las llaves.
 *
 * Y una advertencia que no es decorativa: un correo enviado no se recoge.
 */

const AMBITOS: { valor: Enums<'api_scope'>; nombre: string; explicacion: string }[] = [
  {
    valor: 'leer',
    nombre: 'Leer',
    explicacion: 'Cuánto hay, lo que te deben, lo que debes, las trece semanas, el resultado y los trabajos.',
  },
  {
    valor: 'escribir',
    nombre: 'Anotar',
    explicacion: 'Anotar movimientos y compras y registrar cobros, por las mismas puertas que la aplicación.',
  },
  {
    valor: 'enviar_correo',
    nombre: 'Escribir a clientes',
    explicacion: 'Mandar uno de los tres avisos fijos a una dirección que ya esté en la ficha del cliente.',
  },
];

const DIAS = [30, 60, 90, 180, 365] as const;

const COLUMNAS = 'id, name, prefix, scopes, expires_at, last_used_at, created_at, revoked_at, revoke_reason, is_revoked';

export default function Agentes() {
  const { organizacion } = useOrgElegida();
  const recargar = useRecargar(['api-tokens', 'ajustes-mcp']);
  const esDueno = organizacion.rol === 'owner' || organizacion.rol === 'admin';

  const [nombre, setNombre] = useState('');
  const [dias, setDias] = useState<number>(90);
  const [ambitos, setAmbitos] = useState<Enums<'api_scope'>[]>(['leer']);
  const [reciencreado, setRecienCreado] = useState<{ token: string; nombre: string } | null>(null);

  const tokens = useQuery({
    queryKey: ['api-tokens', organizacion.id],
    enabled: esDueno,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('api_tokens')
        .select(COLUMNAS)
        .eq('organization_id', organizacion.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const ajustes = useQuery({
    queryKey: ['ajustes-mcp', organizacion.id],
    enabled: esDueno,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('mcp_settings')
        .select(
          'escritura_habilitada, correo_habilitado, correos_por_dia, remitente, remitente_nombre, url_publica',
        )
        .eq('organization_id', organizacion.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const llamadas = useQuery({
    queryKey: ['api-tokens', 'llamadas', organizacion.id],
    enabled: esDueno,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('api_token_calls')
        .select('id, herramienta, resultado, error_code, created_at, api_token_id, argumentos')
        .eq('organization_id', organizacion.id)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });

  const correos = useQuery({
    queryKey: ['api-tokens', 'correos', organizacion.id],
    enabled: esDueno,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('email_sends')
        .select('id, destinatario, plantilla, estado, resend_id, error, asunto, created_at')
        .eq('organization_id', organizacion.id)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });

  const crear = useMutation({
    mutationFn: async () => {
      const { data, error } = await requireSupabase().rpc('crear_api_token', {
        p_org: organizacion.id,
        p_nombre: nombre,
        p_scopes: ambitos,
        p_dias: dias,
      });
      if (error) throw error;
      const fila = data?.[0];
      if (!fila) throw new Error('La base no devolvió el token.');
      return fila;
    },
    onSuccess: (fila) => {
      setRecienCreado({ token: fila.token, nombre });
      setNombre('');
      setAmbitos(['leer']);
      void tokens.refetch();
      recargar();
    },
  });

  const revocar = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await requireSupabase().rpc('revocar_api_token', {
        p_id: id,
        p_motivo: 'revocada desde Ajustes',
      });
      if (error) throw error;
    },
    onSuccess: () => {
      void tokens.refetch();
      recargar();
    },
  });

  const guardarAjustes = useMutation({
    mutationFn: async (cambio: {
      escritura?: boolean;
      correo?: boolean;
      porDia?: number;
      remitente?: string;
      remitenteNombre?: string;
      urlPublica?: string;
    }) => {
      const actual = ajustes.data;
      // Los dos textos solo se mandan si traen algo: la puerta hace
      // `coalesce(nuevo, viejo)`, así que mandar una cadena vacía conserva lo
      // que había en vez de borrarlo, y `exactOptionalPropertyTypes` no deja
      // mandar `undefined` por el hueco.
      const remitente = (cambio.remitente ?? actual?.remitente ?? '').trim();
      const firma = (cambio.remitenteNombre ?? actual?.remitente_nombre ?? '').trim();
      const direccion = (cambio.urlPublica ?? actual?.url_publica ?? '').trim();

      const { error } = await requireSupabase().rpc('guardar_ajustes_mcp', {
        p_org: organizacion.id,
        p_escritura: cambio.escritura ?? actual?.escritura_habilitada ?? false,
        p_correo: cambio.correo ?? actual?.correo_habilitado ?? false,
        p_correos_por_dia: cambio.porDia ?? actual?.correos_por_dia ?? 20,
        ...(remitente === '' ? {} : { p_remitente: remitente }),
        ...(firma === '' ? {} : { p_remitente_nombre: firma }),
        ...(direccion === '' ? {} : { p_url_publica: direccion }),
      });
      if (error) throw error;
    },
    // Se espera la relectura a propósito: en react-query el estado pasa a
    // «success» cuando esta función termina, así que al esperarla el aviso de
    // abajo enseña lo que contestó la base y no lo que había en pantalla
    // antes de guardar. Un aviso que repite el valor viejo es peor que
    // ninguno, porque confirma algo que no pasó.
    onSuccess: async () => {
      await ajustes.refetch();
      recargar();
    },
  });

  if (!esDueno) {
    return (
      <Seccion
        titulo="Agentes"
        regla="Las llaves de acceso de un agente las lleva el dueño o un administrador. Tu rol no las ve, y no es que la pantalla las esconda: la base de datos no te las enseña."
      >
        <Aviso tipo="info">Pídele al dueño de la organización que te cree una si la necesitas.</Aviso>
      </Seccion>
    );
  }

  const escritura = ajustes.data?.escritura_habilitada ?? false;
  const correo = ajustes.data?.correo_habilitado ?? false;
  const porDia = ajustes.data?.correos_por_dia ?? 20;

  const alternar = (valor: Enums<'api_scope'>) =>
    setAmbitos((antes) =>
      antes.includes(valor) ? antes.filter((a) => a !== valor) : [...antes, valor],
    );

  return (
    <Seccion
      titulo="Agentes"
      regla="Una llave deja que tu agente —ChatGPT, Claude, el que uses— lea tus cifras por MCP y, si tú lo enciendes, anote movimientos y le escriba a tus clientes. El token se enseña una sola vez: lo que se guarda es su huella. Revocar surte efecto en la llamada siguiente."
      alta={{ texto: 'Crear una llave', id: 'alta-de-token' }}
    >
      {reciencreado && (
        <Tarjeta className="border-accent p-5">
          <h2 className="font-medium">Copia este token ahora. No se vuelve a enseñar.</h2>
          <p className="mt-2 max-w-prose text-muted">
            Es la llave de «{reciencreado.nombre}». Lo que queda guardado aquí es su huella, así que
            esta es la única vez que se puede leer. Si se pierde, se revoca y se crea otra.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-control border border-border bg-surface-2 p-3 text-sm">
            {reciencreado.token}
          </pre>
          <div className="mt-3 flex flex-wrap gap-2">
            <Boton
              variante="primario"
              onClick={() => void navigator.clipboard?.writeText(reciencreado.token)}
            >
              Copiar
            </Boton>
            <Boton onClick={() => setRecienCreado(null)}>Ya lo guardé</Boton>
          </div>
        </Tarjeta>
      )}

      {/* ---------------------------------------------------- interruptores */}
      <Tarjeta className="p-5">
        <h2 className="font-medium">La llave de paso</h2>
        <p className="mt-2 max-w-prose text-muted">
          Un ámbito dice lo que trae el agente; esto dice lo que la organización deja pasar. Hacen
          falta los dos, y esto se puede cerrar de golpe sin revocar ninguna llave.
        </p>

        <div className="mt-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">
                Dejar que los agentes anoten{' '}
                {escritura ? (
                  <Etiqueta tono="atencion">encendido</Etiqueta>
                ) : (
                  <Etiqueta>apagado</Etiqueta>
                )}
              </p>
              <p className="mt-1 max-w-prose text-sm text-muted">
                Movimientos, compras y cobros. Pasan por las mismas puertas que la aplicación, así
                que una regla que te frena a ti lo frena a él. Lo anotado se anula y queda en la
                bitácora.
              </p>
            </div>
            <Boton
              variante={escritura ? 'peligro' : 'secundario'}
              disabled={guardarAjustes.isPending}
              onClick={() => guardarAjustes.mutate({ escritura: !escritura })}
            >
              {escritura ? 'Apagar' : 'Encender'}
            </Boton>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linea pt-4">
            <div className="min-w-0">
              <p className="font-medium">
                Dejar que los agentes escriban a tus clientes{' '}
                {correo ? (
                  <Etiqueta tono="atencion">encendido</Etiqueta>
                ) : (
                  <Etiqueta>apagado</Etiqueta>
                )}
              </p>
              <p className="mt-1 max-w-prose text-sm text-muted">
                Tres avisos fijos, solo a direcciones que ya estén en la ficha del cliente, con el
                texto escrito por el servidor. <strong>Un correo enviado no se recoge.</strong>
              </p>
            </div>
            <Boton
              variante={correo ? 'peligro' : 'secundario'}
              disabled={guardarAjustes.isPending}
              onClick={() => guardarAjustes.mutate({ correo: !correo })}
            >
              {correo ? 'Apagar' : 'Encender'}
            </Boton>
          </div>

          <form
            className="flex flex-col gap-4 border-t border-linea pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              const datos = new FormData(e.currentTarget);
              // Se borra el aviso anterior antes de volver a guardar. Sin
              // esto, guardar dos veces lo mismo no cambia un píxel de la
              // pantalla —los campos ya tenían esos valores— y el botón
              // parece muerto aunque haya funcionado.
              guardarAjustes.reset();
              guardarAjustes.mutate({
                remitente: String(datos.get('remitente') ?? ''),
                remitenteNombre: String(datos.get('remitenteNombre') ?? ''),
                porDia: Number(datos.get('porDia') ?? porDia),
                urlPublica: String(datos.get('urlPublica') ?? ''),
              });
            }}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Campo
                etiqueta="Remitente"
                name="remitente"
                type="email"
                defaultValue={ajustes.data?.remitente ?? ''}
                placeholder="facturacion@tudominio.com"
                ayuda="Tiene que ser de un dominio verificado en Resend."
              />
            </div>
            <div className="flex-1">
              <Campo
                etiqueta="Nombre que firma"
                name="remitenteNombre"
                defaultValue={ajustes.data?.remitente_nombre ?? ''}
                placeholder="Nlima"
              />
            </div>
            <div className="w-full sm:w-32">
              <Campo
                etiqueta="Tope al día"
                name="porDia"
                type="number"
                min={0}
                max={500}
                defaultValue={porDia}
                ayuda="Por 24 horas."
              />
            </div>
            </div>

            {/*
              En su propia fila porque no es cosa del remitente: es la
              dirección con la que un cliente abre la propuesta que le
              mandamos. Si está vacía, el agente no puede acuñar enlaces y lo
              dice con ese nombre, el de este campo.
            */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Campo
                  etiqueta="Dirección de la app"
                  name="urlPublica"
                  type="url"
                  defaultValue={ajustes.data?.url_publica ?? ''}
                  placeholder="https://crm.tudominio.com"
                  ayuda="Desde aquí abre el cliente la propuesta. Solo el dominio, sin barra al final."
                />
              </div>
              <Boton type="submit" disabled={guardarAjustes.isPending}>
                Guardar
              </Boton>
            </div>
          </form>
        </div>

        {/*
          Guardar algo y no decirlo es lo mismo que no guardarlo: quien pulsa
          no tiene forma de saber si pasó. Y aquí es peor que en otras
          pantallas, porque los campos ya enseñan lo que se acaba de guardar,
          así que la pantalla queda idéntica. El aviso repite el remitente que
          quedó puesto, que es el dato que de verdad hay que confirmar.

          Solo para el formulario: los dos interruptores usan esta misma
          mutación y ahí la etiqueta ya cambia de «apagado» a «encendido» a la
          vista, así que un aviso hablando del remitente sobraría. Se
          distinguen por los argumentos, que es lo que de verdad se mandó.
        */}
        {guardarAjustes.isSuccess && guardarAjustes.variables?.remitente !== undefined && (
          <Aviso tipo="exito">
            {ajustes.data?.remitente
              ? `Guardado. Los avisos saldrán de ${ajustes.data.remitente}${
                  ajustes.data.remitente_nombre
                    ? `, firmados como «${ajustes.data.remitente_nombre}»`
                    : ''
                }, con un tope de ${porDia} al día.`
              : 'Guardado, pero sin remitente: hasta que pongas uno aquí, el servidor no puede mandar ningún correo.'}
          </Aviso>
        )}
        {guardarAjustes.error && <Aviso tipo="error">{mensajeDeError(guardarAjustes.error)}</Aviso>}
      </Tarjeta>

      {/* ------------------------------------------------------- las llaves */}
      {tokens.isPending && <Cargando que="las llaves" />}
      {tokens.error && <Aviso tipo="error">{mensajeDeError(tokens.error)}</Aviso>}

      {tokens.data && tokens.data.length > 0 && (
        <Lista>
          {tokens.data.map((t) => {
            const caducada = !t.is_revoked && Date.parse(t.expires_at) <= Date.now();
            return (
              <Fila
                key={t.id}
                principal={
                  <>
                    <span className="font-medium">{t.name}</span>
                    <code className="text-sm text-muted">{t.prefix}…</code>
                    {t.is_revoked ? (
                      <Etiqueta>revocada</Etiqueta>
                    ) : caducada ? (
                      <Etiqueta tono="atencion">caducada</Etiqueta>
                    ) : (
                      <Etiqueta tono="positivo">activa</Etiqueta>
                    )}
                    {t.scopes.map((a) => (
                      <Etiqueta key={a}>{AMBITOS.find((x) => x.valor === a)?.nombre ?? a}</Etiqueta>
                    ))}
                  </>
                }
                secundario={
                  <>
                    Caduca el {formatoFecha(t.expires_at)} ·{' '}
                    {t.last_used_at
                      ? `último uso el ${formatoFecha(t.last_used_at)}`
                      : 'no se ha usado todavía'}
                    {t.revoked_at && ` · revocada el ${formatoFecha(t.revoked_at)}`}
                  </>
                }
                extremo={
                  t.is_revoked ? null : (
                    <Boton
                      variante="peligro"
                      disabled={revocar.isPending}
                      onClick={() => revocar.mutate(t.id)}
                    >
                      Revocar
                    </Boton>
                  )
                }
              />
            );
          })}
        </Lista>
      )}

      {revocar.error && <Aviso tipo="error">{mensajeDeError(revocar.error)}</Aviso>}

      {/* ---------------------------------------------------------- el alta */}
      <Alta
        titulo="Crear una llave"
        id="alta-de-token"
        onSubmit={() => crear.mutate()}
        exito={crear.isSuccess ? 'Llave creada. Copia el token de arriba: no se vuelve a enseñar.' : null}
      >
        <Campo
          etiqueta="Para quién es"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="ChatGPT de escritorio"
          ayuda="Es lo único que te dirá cuál revocar. Dos llaves vivas no pueden llamarse igual."
          required
        />

        <fieldset>
          <legend className="mb-1 text-muted">Qué puede hacer</legend>
          <div className="flex flex-col gap-3">
            {AMBITOS.map((a) => (
              <label key={a.valor} className="flex items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 size-5"
                  checked={ambitos.includes(a.valor)}
                  onChange={() => alternar(a.valor)}
                />
                <span className="min-w-0">
                  <span className="font-medium">{a.nombre}</span>
                  <span className="block text-sm text-muted">{a.explicacion}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <Selector
          etiqueta="Caduca en"
          value={String(dias)}
          onChange={(e) => setDias(Number(e.target.value))}
          ayuda="Obligatorio, y un año como máximo. Sin caducidad, el olvido es la configuración por defecto."
        >
          {DIAS.map((d) => (
            <option key={d} value={d}>
              {d} días
            </option>
          ))}
        </Selector>

        <div>
          <Boton type="submit" variante="primario" disabled={crear.isPending || ambitos.length === 0}>
            Crear la llave
          </Boton>
        </div>

        {crear.error && <Aviso tipo="error">{mensajeDeError(crear.error)}</Aviso>}
      </Alta>

      {/* ---------------------------------------------------------- el rastro */}
      <Tarjeta className="p-5">
        <h2 className="font-medium">Lo último que hicieron</h2>
        <p className="mt-2 max-w-prose text-muted">
          Cada llamada deja rastro, lea o escriba, y también la que falló. Una llave revocada que
          sigue intentándolo se ve aquí.
        </p>

        {llamadas.isPending && <Cargando que="las llamadas" />}
        {llamadas.data && llamadas.data.length === 0 && (
          <p className="mt-3 text-muted">Ningún agente ha llamado todavía.</p>
        )}
        {llamadas.data && llamadas.data.length > 0 && (
          <ul className="mt-3 flex flex-col gap-2">
            {llamadas.data.map((l) => {
              const llave = tokens.data?.find((t) => t.id === l.api_token_id);
              return (
                <li key={l.id} className="flex flex-wrap items-center gap-2 border-b border-linea pb-2">
                  <code className="text-sm">{l.herramienta}</code>
                  {l.resultado === 'ok' ? (
                    <Etiqueta tono="positivo">hecho</Etiqueta>
                  ) : (
                    <Etiqueta tono="atencion">{l.error_code}</Etiqueta>
                  )}
                  <span className="text-sm text-muted">
                    {llave?.name ?? 'llave borrada'} · {formatoFecha(l.created_at)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Tarjeta>

      {puedeVerCostos(organizacion.rol) && (
        <Tarjeta className="p-5">
          <h2 className="font-medium">Correos que salieron</h2>
          <p className="mt-2 max-w-prose text-muted">
            Con su destinatario, su plantilla y su id de Resend. Lo que está «preparado» se reservó y
            no llegó a salir.
          </p>

          {correos.isPending && <Cargando que="los correos" />}
          {correos.data && correos.data.length === 0 && (
            <p className="mt-3 text-muted">No ha salido ningún correo.</p>
          )}
          {correos.data && correos.data.length > 0 && (
            <ul className="mt-3 flex flex-col gap-2">
              {correos.data.map((c) => (
                <li key={c.id} className="border-b border-linea pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{c.destinatario}</span>
                    <Etiqueta tono={c.estado === 'enviado' ? 'positivo' : 'atencion'}>
                      {c.estado}
                    </Etiqueta>
                    <code className="text-sm text-muted">{c.plantilla}</code>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {c.asunto ?? 'sin asunto'} · {formatoFecha(c.created_at)}
                    {c.resend_id && ` · ${c.resend_id}`}
                    {c.error && ` · ${c.error}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      )}

      <Aviso tipo="info">
        Cómo se conecta un agente y qué puede hacer cada ámbito está en <code>docs/MCP.md</code>. La
        clave de Resend y el dominio verificado son tuyos y van en las variables de la función{' '}
        <code>mcp</code> de Supabase, nunca en el repositorio.
      </Aviso>
    </Seccion>
  );
}
