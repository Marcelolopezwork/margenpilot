import { Outlet } from 'react-router-dom';
import { useSesion } from '../../app/session-context';
import Pestanas from '../../components/Pestanas';
import { Boton, Tarjeta } from '../../components/ui';

/**
 * Ajustes: lo que se configura una vez y no se vuelve a mirar.
 *
 * El orden no es alfabético: es el orden en que hay que configurarlo, porque
 * cada paso depende del anterior. Una marca necesita una empresa; una cuenta
 * necesita una empresa y una moneda habilitada.
 *
 * Aquí abajo está también la cuenta de quien ha entrado y el botón de salir.
 * En móvil vivían dentro de la hoja de «Más», que ya no existe; y buscar
 * «cerrar sesión» en ajustes es lo que hace cualquiera.
 */
const PESTANAS = [
  { ruta: 'empresas', nombre: 'Tus empresas' },
  { ruta: 'marcas', nombre: 'Marcas' },
  { ruta: 'monedas', nombre: 'Monedas' },
  { ruta: 'impuestos', nombre: 'Impuestos' },
  { ruta: 'cuentas', nombre: 'Cuentas de banco' },
  { ruta: 'categorias-de-gasto', nombre: 'Categorías de gasto' },
  { ruta: 'categorias-de-servicio', nombre: 'Categorías de servicio' },
  { ruta: 'tipo-de-cambio', nombre: 'Tipo de cambio' },
  { ruta: 'agentes', nombre: 'Agentes' },
] as const;

export default function Settings() {
  const { usuario, salir } = useSesion();

  return (
    <div className="flex flex-col gap-6">
      <Pestanas de="Ajustes" pestanas={PESTANAS} />

      <Outlet />

      <Tarjeta className="p-5 sm:p-6">
        <h2 className="font-medium">Tu cuenta</h2>
        <p className="mt-1 text-sm text-muted">{usuario?.email}</p>
        <Boton variante="secundario" onClick={() => void salir()} className="mt-3">
          Salir
        </Boton>
      </Tarjeta>
    </div>
  );
}
