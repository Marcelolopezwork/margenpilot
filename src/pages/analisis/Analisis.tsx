import { Outlet } from 'react-router-dom';
import Pestanas from '../../components/Pestanas';

/**
 * Cómo voy, con dos lentes y no una.
 *
 * «El mes» mira un periodo: cuánto entró y cuánto salió entre dos fechas.
 * «Cada trabajo» mira una pieza de trabajo de punta a punta, sin importar en
 * qué mes cayó cada factura. Son preguntas distintas y las dos cifras pueden
 * no parecerse: un trabajo rentable que se cobra en enero y se paga en marzo
 * deja un enero magnífico y un marzo malo, y ninguno de los dos meses dice
 * nada sobre el trabajo.
 *
 * Y «Mis metas» es contra qué se miran las dos: sin una cifra que te
 * propusiste, un mes de S/ 9,600 no es bueno ni malo, es solo un número.
 */
const PESTANAS = [
  { ruta: 'el-mes', nombre: 'El mes' },
  { ruta: 'cada-trabajo', nombre: 'Cada trabajo' },
  { ruta: 'mis-metas', nombre: 'Mis metas' },
] as const;

export default function Analisis() {
  return (
    <div className="flex flex-col gap-6">
      <Pestanas de="Cómo voy" pestanas={PESTANAS} />
      <Outlet />
    </div>
  );
}
