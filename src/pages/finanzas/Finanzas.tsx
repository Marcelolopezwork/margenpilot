import { Outlet } from 'react-router-dom';
import Pestanas from '../../components/Pestanas';

/**
 * Dinero: lo que entra, lo que sale y lo que todavía no ha pasado.
 *
 * Las pestañas se llaman como lo diría quien tiene el negocio. «Conciliación»
 * era la peor de todas: nadie que no venga de contabilidad sabe que ahí se
 * cuadra el archivo del banco con lo que tú anotaste, y era además la última
 * de una tira que se desplazaba, o sea invisible dos veces.
 */
const PESTANAS = [
  { ruta: 'entra-y-sale', nombre: 'Entra y sale' },
  { ruta: 'compras', nombre: 'Compras' },
  { ruta: 'todos-los-meses', nombre: 'Todos los meses' },
  { ruta: 'lo-que-viene', nombre: 'Lo que viene' },
  { ruta: 'cuadrar-con-el-banco', nombre: 'Cuadrar con el banco' },
] as const;

export default function Finanzas() {
  return (
    <div className="flex flex-col gap-6">
      <Pestanas de="Dinero" pestanas={PESTANAS} />
      <Outlet />
    </div>
  );
}
