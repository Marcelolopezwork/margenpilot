// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import Pestanas from './Pestanas';

/**
 * El desplegable de móvil es navegación, no decoración: si no dice dónde
 * estás, o si elegir no te lleva, es peor que la tira de pestañas que vino a
 * sustituir. Las dos cosas se afirman aquí.
 *
 * Se busca por `combobox` y no por etiqueta porque la sección se llama igual
 * en los dos sitios —la etiqueta del desplegable y el `aria-label` de la
 * barra—. En el navegador solo existe uno de los dos: el otro está en
 * `display:none`, que lo saca del árbol de accesibilidad. Aquí no hay CSS, así
 * que están los dos y hay que decir cuál.
 */

const PESTANAS = [
  { ruta: 'entra-y-sale', nombre: 'Entra y sale' },
  { ruta: 'compras', nombre: 'Compras' },
  { ruta: 'cuadrar-con-el-banco', nombre: 'Cuadrar con el banco' },
] as const;

function Donde() {
  return <p>estás en {useLocation().pathname}</p>;
}

function montar(desde: string) {
  render(
    <MemoryRouter initialEntries={[desde]}>
      <Routes>
        <Route
          path="dinero"
          element={
            <>
              <Pestanas de="Dinero" pestanas={PESTANAS} />
              <Outlet />
            </>
          }
        >
          {PESTANAS.map((p) => (
            <Route key={p.ruta} path={p.ruta} element={<Donde />} />
          ))}
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

const selector = () => screen.getByRole('combobox', { name: 'Dinero' });

afterEach(cleanup);

describe('las pestañas de una sección', () => {
  it('el desplegable viene abierto por la pestaña en la que estás', () => {
    montar('/dinero/cuadrar-con-el-banco');
    expect((selector() as HTMLSelectElement).value).toBe(
      'cuadrar-con-el-banco',
    );
  });

  it('elegir en el desplegable navega de verdad', async () => {
    const usuario = userEvent.setup();
    montar('/dinero/entra-y-sale');
    await usuario.selectOptions(selector(), 'compras');
    expect(screen.getByText('estás en /dinero/compras')).toBeDefined();
  });

  it('en escritorio están las tres, y la actual lleva aria-current', () => {
    montar('/dinero/compras');
    const barra = within(screen.getByRole('navigation', { name: 'Dinero' }));
    expect(barra.getAllByRole('link')).toHaveLength(3);
    expect(barra.getByRole('link', { name: 'Compras' }).getAttribute('aria-current')).toBe('page');
    expect(
      barra.getByRole('link', { name: 'Entra y sale' }).getAttribute('aria-current'),
    ).toBeNull();
  });
});
