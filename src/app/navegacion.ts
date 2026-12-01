import {
  IconoAnalisis,
  IconoComercial,
  IconoConfiguracion,
  IconoFinanzas,
  IconoInicio,
} from '../components/icons';

export type Destino = {
  ruta: string;
  nombre: string;
  icono: (props: { className?: string }) => React.ReactElement;
};

/**
 * Cinco destinos, no siete, y con los nombres que usa quien tiene el negocio.
 *
 * Los siete de antes eran «Inicio, Comercial, Catálogos, Finanzas, Pipeline,
 * Análisis, Configuración». De esas siete palabras la única que diría un
 * dueño de negocio hablando de su empresa es «Inicio»; «Pipeline» está
 * literalmente en inglés. Un menú así obliga a aprender un vocabulario antes
 * de poder usar el producto, y aprenderlo es trabajo que no pidió nadie.
 *
 * Catálogos se fue dentro de Ventas, que es donde se mira lo que vendes y a
 * cuánto. Pipeline también: es una pestaña de Ventas —las cotizaciones en
 * juego—, no una sección hermana. Con cinco caben los cinco en la barra de
 * abajo de un móvil, así que desapareció el botón «Más» y la hoja que abría:
 * ya no hay un cajón donde se escondían cuatro secciones.
 */
export const DESTINOS: readonly Destino[] = [
  { ruta: '/', nombre: 'Hoy', icono: IconoInicio },
  { ruta: '/ventas', nombre: 'Ventas', icono: IconoComercial },
  { ruta: '/dinero', nombre: 'Dinero', icono: IconoFinanzas },
  { ruta: '/como-voy', nombre: 'Cómo voy', icono: IconoAnalisis },
  { ruta: '/ajustes', nombre: 'Ajustes', icono: IconoConfiguracion },
];
