import { Navigate, Route, Routes } from 'react-router-dom';
import OrgProvider from './app/OrgProvider';
import SessionProvider from './app/SessionProvider';
import { useOrg } from './app/org-context';
import { useSesion } from './app/session-context';
import AppShell from './components/AppShell';
import { Aviso } from './components/ui';
import { isConfigured } from './lib/supabase';
import Home from './pages/Home';
import Onboarding from './pages/Onboarding';
import Analisis from './pages/analisis/Analisis';
import Resultados from './pages/analisis/Resultados';
import Trabajos from './pages/analisis/Trabajos';
import Metas from './pages/analisis/Metas';
import Pipeline from './pages/pipeline/Pipeline';
import Setup from './pages/Setup';
import SignIn from './pages/SignIn';
import Clientes from './pages/comercial/Clientes';
import Comercial from './pages/comercial/Comercial';
import Cotizacion from './pages/comercial/Cotizacion';
import Cotizaciones from './pages/comercial/Cotizaciones';
import Finanzas from './pages/finanzas/Finanzas';
import Caja from './pages/finanzas/Caja';
import Compras from './pages/finanzas/Compras';
import GastosFijos from './pages/finanzas/GastosFijos';
import Previstos from './pages/finanzas/Previstos';
import Conciliacion from './pages/finanzas/Conciliacion';
import Propuesta from './pages/comercial/Propuesta';
import PropuestaEmitida from './pages/comercial/PropuestaEmitida';
import PropuestaCompartida from './pages/comercial/PropuestaCompartida';
import CategoriasServicio from './pages/catalogo/CategoriasServicio';
import Costos from './pages/catalogo/Costos';
import Servicios from './pages/catalogo/Servicios';
import Categorias from './pages/settings/Categorias';
import Cuentas from './pages/settings/Cuentas';
import Entidades from './pages/settings/Entidades';
import Impuestos from './pages/settings/Impuestos';
import Marcas from './pages/settings/Marcas';
import Monedas from './pages/settings/Monedas';
import Settings from './pages/settings/Settings';
import TiposDeCambio from './pages/settings/TiposDeCambio';
import Agentes from './pages/settings/Agentes';

/** Pantalla de espera sobria: ni logotipo animado ni barra falsa de progreso. */
function Esperando({ que }: { que: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <p role="status" className="text-sm text-muted">
        Cargando {que}…
      </p>
    </main>
  );
}

export default function App() {
  // Sin .env no hay nada que hacer: la app lo explica en vez de romperse
  // con un error de consola que nadie va a leer.
  if (!isConfigured) return <Setup />;

  return (
    <Routes>
      {/*
        La propuesta compartida va ANTES de la sesión, y por eso está aquí y no
        abajo con las demás: quien abre este enlace es el cliente, que no tiene
        cuenta. Si cayera dentro del árbol con sesión, `ConSesion` lo mandaría a
        /entrar y vería una pantalla de acceso en vez de la propuesta que le
        acabamos de mandar.
      */}
      <Route path="/p/:token" element={<PropuestaCompartida />} />
      <Route
        path="*"
        element={
          <SessionProvider>
            <ConSesion />
          </SessionProvider>
        }
      />
    </Routes>
  );
}

/**
 * Mientras no sabemos si hay sesión no se decide nada. Si se tratara
 * «todavía no sé» como «no hay sesión», a quien vuelve con sesión válida se le
 * mandaría a la pantalla de acceso durante un parpadeo.
 */
function ConSesion() {
  const { cargando, usuario } = useSesion();

  if (cargando) return <Esperando que="tu sesión" />;

  if (!usuario) {
    return (
      <Routes>
        <Route path="/entrar" element={<SignIn />} />
        <Route path="*" element={<Navigate to="/entrar" replace />} />
      </Routes>
    );
  }

  return (
    <OrgProvider>
      <ConOrganizacion />
    </OrgProvider>
  );
}

function ConOrganizacion() {
  const { cargando, error, organizaciones } = useOrg();

  if (cargando) return <Esperando que="tu organización" />;

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
        <Aviso tipo="error">{error}</Aviso>
      </main>
    );
  }

  // Una cuenta sin organización no es un error: es alguien que acaba de entrar
  // por primera vez.
  if (organizaciones.length === 0) return <Onboarding />;

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />
        <Route path="ventas" element={<Comercial />}>
          <Route index element={<Navigate to="cotizaciones" replace />} />
          <Route path="cotizaciones" element={<Cotizaciones />} />
          <Route path="cotizaciones/:id" element={<Cotizacion />} />
          <Route path="en-juego" element={<Pipeline />} />
          <Route path="clientes" element={<Clientes />} />
          <Route path="precios" element={<Servicios />} />
          <Route path="costos" element={<Costos />} />
        </Route>
        <Route path="dinero" element={<Finanzas />}>
          <Route index element={<Navigate to="entra-y-sale" replace />} />
          <Route path="entra-y-sale" element={<Caja />} />
          <Route path="compras" element={<Compras />} />
          <Route path="todos-los-meses" element={<GastosFijos />} />
          <Route path="lo-que-viene" element={<Previstos />} />
          <Route path="cuadrar-con-el-banco" element={<Conciliacion />} />
        </Route>
        <Route path="como-voy" element={<Analisis />}>
          <Route index element={<Navigate to="el-mes" replace />} />
          <Route path="el-mes" element={<Resultados />} />
          <Route path="cada-trabajo" element={<Trabajos />} />
          <Route path="mis-metas" element={<Metas />} />
        </Route>
        <Route path="ajustes" element={<Settings />}>
          <Route index element={<Navigate to="empresas" replace />} />
          <Route path="empresas" element={<Entidades />} />
          <Route path="marcas" element={<Marcas />} />
          <Route path="monedas" element={<Monedas />} />
          <Route path="impuestos" element={<Impuestos />} />
          <Route path="cuentas" element={<Cuentas />} />
          <Route path="categorias-de-gasto" element={<Categorias />} />
          <Route path="categorias-de-servicio" element={<CategoriasServicio />} />
          <Route path="tipo-de-cambio" element={<TiposDeCambio />} />
          <Route path="agentes" element={<Agentes />} />
        </Route>
      </Route>
      {/*
        La propuesta va fuera del armazón: ocupa la pantalla entera y se
        imprime tal cual, sin menú lateral ni cabecera que estorben en el PDF.
      */}
      <Route path="ventas/cotizaciones/:id/propuesta" element={<Propuesta />} />
      <Route
        path="ventas/cotizaciones/:id/propuesta/v/:version"
        element={<PropuestaEmitida />}
      />
      {/*
        Las direcciones de antes siguen llevando a donde se fue cada sección.
        Sin esto, quien tuviera la app abierta en /finanzas/conciliacion y
        recargara caería en Inicio sin entender por qué, y lo mismo cualquier
        marcador guardado. Son seis líneas y evitan una pantalla equivocada.
      */}
      <Route path="comercial/*" element={<Navigate to="/ventas" replace />} />
      <Route path="catalogos/*" element={<Navigate to="/ventas/precios" replace />} />
      <Route path="pipeline" element={<Navigate to="/ventas/en-juego" replace />} />
      <Route path="finanzas/*" element={<Navigate to="/dinero" replace />} />
      <Route path="analisis/*" element={<Navigate to="/como-voy" replace />} />
      <Route path="configuracion/*" element={<Navigate to="/ajustes" replace />} />

      {/* Con sesión, /entrar no tiene sentido. */}
      <Route path="/entrar" element={<Navigate to="/" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
