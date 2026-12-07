import { Outlet } from 'react-router-dom';
import { puedeVerCostos, useOrgElegida } from '../../app/org-context';
import Pestanas from '../../components/Pestanas';
import type { Pestana } from '../../components/Pestanas';

/**
 * Ventas: todo lo que tiene que ver con vender, en un solo sitio.
 *
 * Antes eran tres secciones del menú —Comercial, Catálogos y Pipeline— y las
 * tres respondían a la misma pregunta desde distintos ángulos: qué vendo, a
 * cuánto, y qué hay en juego ahora mismo. Separarlas obligaba a saber de
 * antemano en cuál de las tres estaba lo que buscabas.
 *
 * «Costos» solo aparece para quien puede verlos. No es que la pestaña esconda
 * algo: para un rol comercial la base devuelve cero filas, y una pestaña vacía
 * se lee como «aquí falta algo» en vez de como «esto no es tuyo».
 */
export default function Comercial() {
  const { organizacion } = useOrgElegida();
  const conCostos = puedeVerCostos(organizacion.rol);

  const pestanas: Pestana[] = [
    { ruta: 'cotizaciones', nombre: 'Cotizaciones' },
    { ruta: 'en-juego', nombre: 'En juego' },
    { ruta: 'clientes', nombre: 'Clientes' },
    { ruta: 'precios', nombre: 'Tus precios' },
    ...(conCostos ? [{ ruta: 'costos', nombre: 'Costos' }] : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <Pestanas de="Ventas" pestanas={pestanas} />
      <Outlet />
    </div>
  );
}
