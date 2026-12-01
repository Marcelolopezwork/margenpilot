import { useOrg } from '../app/org-context';

/**
 * Organización → empresa, en dos niveles, porque la empresa filtra casi todo
 * el producto: son dos contabilidades distintas (ADR-16).
 *
 * Dice «empresa» y no «empresa», que es como se llamaba. Nadie habla de
 * sus empresas: habla de sus empresas, o de «la peruana» y «la de fuera». La
 * palabra de antes venía del modelo de datos, que es donde se queda.
 *
 * «Todas las empresas» es un estado legítimo para configurar y para mirar,
 * pero las pantallas que registren dinero tendrán que exigir una concreta. El
 * texto de la opción lo dice en vez de dejarlo implícito.
 */
export default function OrgEntityPicker() {
  const { organizaciones, organizacion, elegirOrganizacion, entidades, entidad, elegirEntidad } =
    useOrg();

  if (!organizacion) return null;

  const base =
    'min-h-11 max-w-[8.5rem] truncate rounded-control border border-linea bg-surface px-2 text-sm text-text sm:max-w-[10rem]';

  return (
    <div className="flex items-center gap-2">
      {organizaciones.length > 1 ? (
        <>
          <label htmlFor="sel-org" className="sr-only">
            Organización
          </label>
          <select
            id="sel-org"
            value={organizacion.id}
            onChange={(e) => elegirOrganizacion(e.target.value)}
            className={base}
          >
            {organizaciones.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </>
      ) : (
        // Con una sola organización, un desplegable de un elemento es ruido.
        <span className="max-w-[7rem] truncate text-sm font-medium sm:max-w-[10rem]" title={organizacion.name}>
          {organizacion.name}
        </span>
      )}

      <span aria-hidden="true" className="text-subtle">
        ·
      </span>

      <label htmlFor="sel-entidad" className="sr-only">
        Empresa
      </label>
      <select
        id="sel-entidad"
        value={entidad?.id ?? ''}
        onChange={(e) => elegirEntidad(e.target.value || null)}
        className={base}
      >
        <option value="">Todas las empresas</option>
        {entidades.map((e) => (
          <option key={e.id} value={e.id}>
            {e.legal_name}
          </option>
        ))}
      </select>
    </div>
  );
}
