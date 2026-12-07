import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Aviso, Boton, Cargando } from '../../components/ui';
import { mensajeDeError } from '../../lib/errors';
import { requireSupabase } from '../../lib/supabase';
import Laminas from '../../propuesta/Laminas';
import { PRIMARIO_DE_SERIE, SECUNDARIO_DE_SERIE, urlDeFuentes } from '../../propuesta/tipos';
import {
  datosPropuestaDeSnapshot,
  diseñoDeSnapshot,
  leerSnapshot,
  leerTotales,
} from './snapshot';

/**
 * La propuesta vista por el cliente, con un enlace y sin cuenta.
 *
 * Es la única pantalla del producto que se abre sin sesión, y está montada
 * antes de la sesión en `App` para que a quien llega con un enlace no se le
 * mande a la pantalla de acceso. No se le pide nada: ni correo, ni nombre, ni
 * aceptar nada. Un cliente al que se le pide una cuenta para leer una
 * propuesta no lee la propuesta.
 *
 * Reusa `Laminas`, el mismo componente que imprime la versión emitida dentro
 * del CRM. Eso no es ahorro de código: es que haya **un** diseño de propuesta.
 * Una segunda plantilla dibujada aparte se desincroniza —primero en una
 * tipografía, después en una cifra— y nadie se enteraría, porque los dos
 * dibujos no se miran nunca juntos.
 *
 * Lo que llega aquí es el retrato congelado que devuelve `propuesta_publica`,
 * y ese retrato no lleva costos ni margen: viven en otra tabla que esa función
 * no mira. Así que un enlace que acabe donde no debía enseña los precios que
 * el cliente ya tenía, y nada más.
 */
export default function PropuestaCompartida() {
  const { token = '' } = useParams();

  const fila = useQuery({
    queryKey: ['propuesta-compartida', token],
    // Un enlace malo no se reintenta: la respuesta no va a cambiar y cada
    // reintento es otra fila de vistas que no fue una visita.
    retry: false,
    queryFn: async () => {
      const { data, error } = await requireSupabase().rpc('propuesta_publica', {
        p_token: token,
      });
      if (error) throw error;
      return data as {
        numero: string | null;
        version_no: number;
        issued_at: string;
        snapshot: unknown;
        totals: unknown;
        snapshot_sha256: string;
        caduca: string;
      };
    },
  });

  const snap = leerSnapshot(fila.data?.snapshot);
  const diseño = snap ? diseñoDeSnapshot(snap) : null;

  const tipografia = diseño?.tipografia ?? null;
  useEffect(() => {
    if (!tipografia) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = urlDeFuentes(tipografia);
    document.head.appendChild(link);
    return () => link.remove();
  }, [tipografia]);

  if (fila.isPending) return <Cargando que="la propuesta" />;

  // El error se enseña tal cual lo escribió la base —«este enlace venció»,
  // «este enlace se anuló»— y centrado en una pantalla vacía, porque quien lo
  // lee no es Marcelo: es un cliente que no sabe qué es un CRM y al que hay
  // que decirle qué pasó y a quién preguntarle.
  if (fila.error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
        <Aviso tipo="error">{mensajeDeError(fila.error)}</Aviso>
      </main>
    );
  }

  if (!snap || !diseño) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
        <Aviso tipo="error">
          Esta propuesta no se puede mostrar. Pide una nueva a quien te mandó el enlace.
        </Aviso>
      </main>
    );
  }

  const urlDe = (ruta: string | null): string | null =>
    ruta ? requireSupabase().storage.from('marcas').getPublicUrl(ruta).data.publicUrl : null;

  const datos = datosPropuestaDeSnapshot(snap, fila.data.totals, urlDe);
  const sumas = leerTotales(fila.data.totals, snap.moneda);

  return (
    <div className="min-h-screen bg-[#e9e7e2]">
      {/*
        Una sola cosa flotando y con `no-imprime`: el botón de guardar en PDF.
        Sin menú, sin cabecera y sin la huella del snapshot, que aquí no le
        dice nada a nadie. Lo que se imprime es la propuesta y nada más.
      */}
      <div className="no-imprime fixed right-4 top-4 z-10">
        <Boton variante="primario" onClick={() => window.print()}>
          Guardar en PDF
        </Boton>
      </div>

      <div className="marco-propuesta">
        <Laminas
          datos={datos}
          diseño={diseño}
          urlDe={urlDe}
          colorPrimario={diseño.colorPrimario ?? snap.marca?.color ?? PRIMARIO_DE_SERIE}
          colorSecundario={
            diseño.colorSecundario ?? snap.marca?.colorSecundario ?? SECUNDARIO_DE_SERIE
          }
        />
      </div>

      <footer className="no-imprime px-6 pb-10 pt-2 text-center text-sm text-muted">
        Propuesta {fila.data.numero ?? ''} · versión {fila.data.version_no} · {sumas.totalConCodigo}
      </footer>
    </div>
  );
}
