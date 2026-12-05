import { NavLink, useLocation, useNavigate } from 'react-router-dom';

/**
 * La barra de pestañas de una sección.
 *
 * Existía cinco veces, copiada y pegada, una en cada sección. Eso no era solo
 * repetición: era cinco sitios donde tocar para cambiar una palabra.
 *
 * En un móvil no es una barra, es un desplegable. Con los nombres en
 * castellano llano las cinco pestañas de «Dinero» ocupaban tres filas y
 * ciento cincuenta píxeles antes de que empezara la pantalla; y desplazarlas
 * en horizontal, que era lo de antes, esconde la última —justo «cuadrar con
 * el banco», la que nadie encuentra—. Un desplegable nativo es un control, no
 * cinco, enseña dónde estás y abre la lista entera de una vez.
 */

export type Pestana = {
  /** Relativa a la sección, como la espera `NavLink`. */
  ruta: string;
  nombre: string;
};

export default function Pestanas({ de, pestanas }: { de: string; pestanas: readonly Pestana[] }) {
  const navegar = useNavigate();
  const { pathname } = useLocation();

  // El último tramo de la dirección es la pestaña abierta. Si no coincide con
  // ninguna —una ficha de detalle, por ejemplo— el desplegable no se inventa
  // una selección: se queda en la primera.
  const actual = pestanas.find((p) => pathname.endsWith(`/${p.ruta}`))?.ruta ?? '';

  return (
    <>
      <div className="sm:hidden">
        <label htmlFor="pestanas" className="mb-1 block text-sm text-subtle">
          {de}
        </label>
        <select
          id="pestanas"
          value={actual}
          onChange={(e) => navegar(e.target.value)}
          className="min-h-11 w-full rounded-control border border-border bg-surface px-3 text-text"
        >
          {actual === '' && <option value="">Elige una</option>}
          {pestanas.map(({ ruta, nombre }) => (
            <option key={ruta} value={ruta}>
              {nombre}
            </option>
          ))}
        </select>
      </div>

      <nav aria-label={de} className="hidden sm:block">
        <ul className="flex flex-wrap gap-1">
          {pestanas.map(({ ruta, nombre }) => (
            <li key={ruta}>
              <NavLink
                to={ruta}
                className={({ isActive }) =>
                  `inline-flex min-h-11 items-center rounded-control px-3 ${
                    isActive
                      ? 'bg-surface-2 font-medium text-text'
                      : 'text-muted hover:bg-surface-2 hover:text-text'
                  }`
                }
              >
                {nombre}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
