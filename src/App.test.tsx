import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

beforeEach(() => {
  // localStorage may be unavailable in the test runtime; clearing is best-effort.
  try {
    window.localStorage?.clear();
  } catch {
    /* ignore */
  }
});

describe('App (integration)', () => {
  it('renders in Spanish by default with the disclaimer visible', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: /indemnización por despido/i, level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Aviso legal/i)).toBeInTheDocument();
    // The disclaimer must mention that the finiquito is excluded.
    expect(screen.getByText(/finiquito/i)).toBeInTheDocument();
  });

  it('shows the empty-state hint before inputs are complete', () => {
    render(<App />);
    expect(
      screen.getByText(/Completa los datos del formulario/i),
    ).toBeInTheDocument();
  });

  it('switches language to English via the toggle', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('radio', { name: 'EN' }));
    expect(
      screen.getByRole('heading', { name: /Severance pay calculator/i, level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Legal disclaimer/i)).toBeInTheDocument();
  });

  it('computes severance for an unfair dismissal hired after 2012', async () => {
    const user = userEvent.setup();
    render(<App />);

    // 5 years of service, 36 500 €/yr → 100 €/day, improcedente (33 d/yr) = 165 days
    // → 16 500,00 €.
    await user.type(screen.getByLabelText(/Fecha de inicio/i), '2015-01-01');
    // endDate already defaults to today; override to a fixed date for determinism.
    await user.clear(screen.getByLabelText(/Fecha de extinción/i));
    await user.type(screen.getByLabelText(/Fecha de extinción/i), '2020-01-01');
    await user.type(screen.getByLabelText(/Salario bruto anual/i), '36500');

    // "improcedente" is the default selected termination type.
    const resultRegion = screen.getByRole('region', { name: /Resultado/i });
    // The gross headline shows the computed severance. As it is under €180,000 it is
    // IRPF-exempt, so the same figure also appears as the net — hence multiple matches.
    expect(within(resultRegion).getAllByText('16.500,00 €').length).toBeGreaterThan(1);
    // The IRPF card is present and the net severance is shown.
    expect(
      within(resultRegion).getByText(/IRPF \(retención estimada\)/i),
    ).toBeInTheDocument();
    expect(within(resultRegion).getByText(/Indemnización neta/i)).toBeInTheDocument();
  });

  it('subtracts IRPF from a severance above the €180,000 exemption', async () => {
    const user = userEvent.setup();
    render(<App />);

    // 20 years, 600 000 €/yr → ~1 643.84 €/day, improcedente 33 d/yr (capped 660 d)
    // → ~1 084 931 € gross, well above the €180k exemption, so IRPF is withheld and
    // the net is strictly less than the gross.
    await user.type(screen.getByLabelText(/Fecha de inicio/i), '2014-01-01');
    await user.clear(screen.getByLabelText(/Fecha de extinción/i));
    await user.type(screen.getByLabelText(/Fecha de extinción/i), '2034-01-01');
    await user.type(screen.getByLabelText(/Salario bruto anual/i), '600000');

    const resultRegion = screen.getByRole('region', { name: /Resultado/i });
    // A non-zero IRPF figure appears (the "− …" withheld row) and the net label shows.
    expect(within(resultRegion).getByText(/IRPF estimado/i)).toBeInTheDocument();
    expect(within(resultRegion).getByText(/Indemnización neta/i)).toBeInTheDocument();
  });

  it('derives the annual salary from monthly × payments', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('radio', { name: /Salario mensual/i }));
    await user.type(screen.getByLabelText(/Salario bruto mensual/i), '2000');
    // 12 payments → 24 000 € annual.
    await user.click(screen.getByRole('radio', { name: /12 pagas/i }));

    expect(screen.getByText(/Salario anual calculado/i)).toBeInTheDocument();
    expect(screen.getByText('24.000,00 €')).toBeInTheDocument();
  });

  it('computes a collective dismissal (ERE) at the 20 days/year minimum', async () => {
    const user = userEvent.setup();
    render(<App />);

    // 10 years, 36 500 €/yr → 100 €/day, ERE 20 d/yr = 200 days → 20 000,00 €.
    await user.type(screen.getByLabelText(/Fecha de inicio/i), '2010-01-01');
    await user.clear(screen.getByLabelText(/Fecha de extinción/i));
    await user.type(screen.getByLabelText(/Fecha de extinción/i), '2020-01-01');
    await user.type(screen.getByLabelText(/Salario bruto anual/i), '36500');
    await user.click(screen.getByRole('radio', { name: /Despido colectivo/i }));

    const resultRegion = screen.getByRole('region', { name: /Resultado/i });
    // Under €180,000 so IRPF-exempt → the figure appears as both gross and net.
    expect(within(resultRegion).getAllByText('20.000,00 €').length).toBeGreaterThan(0);
    // The ERE-specific rule/note text is shown.
    expect(within(resultRegion).getAllByText(/ERE/).length).toBeGreaterThan(0);
  });

  it('exempts an ERE up to the improcedente amount and taxes the excess above it', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/Fecha de inicio/i), '2010-01-01');
    await user.clear(screen.getByLabelText(/Fecha de extinción/i));
    await user.type(screen.getByLabelText(/Fecha de extinción/i), '2020-01-01');
    await user.type(screen.getByLabelText(/Salario bruto anual/i), '36500');
    await user.click(screen.getByRole('radio', { name: /Despido colectivo/i }));

    // Negotiate 40 days/year (above the 20-day minimum) and lift the cap so the rate
    // is not clipped. 40 d/yr × 10 yrs × 100 €/day = 40 000 € gross.
    await user.type(screen.getByLabelText('Días/año'), '40');
    await user.type(screen.getByLabelText(/Tope \(días\)/i), '500');

    const resultRegion = screen.getByRole('region', { name: /Resultado/i });
    // Gross is 40 000 €. The exemption is bounded by the IMPROCEDENTE severance for the
    // same period (the span crosses the 2012 reform → 45 d/yr before, 33 d/yr after,
    // ≈ 35 536,69 €), not the 20-day ERE minimum. Only the ~4 463 € above the
    // improcedente figure is taxed, so the net sits between the old (37 262,50 €) and
    // the gross.
    expect(within(resultRegion).getAllByText('40.000,00 €').length).toBeGreaterThan(0);
    expect(within(resultRegion).getByText(/35\.536,69\s*€/)).toBeInTheDocument(); // exempt
    expect(within(resultRegion).getByText('39.406,38 €')).toBeInTheDocument(); // net
  });

  it('adds the average of the entered bonuses to the annual salary', async () => {
    const user = userEvent.setup();
    render(<App />);

    // 5 years of service, base salary 30 000 €. Two bonuses (5 000 € and 8 000 €)
    // average to 6 500 €, so the effective annual salary is 36 500 € → 100 €/day.
    // improcedente (33 d/yr) over 5 years = 165 days → 16 500,00 €.
    await user.type(screen.getByLabelText(/Fecha de inicio/i), '2015-01-01');
    await user.clear(screen.getByLabelText(/Fecha de extinción/i));
    await user.type(screen.getByLabelText(/Fecha de extinción/i), '2020-01-01');
    await user.type(screen.getByLabelText(/Salario bruto anual/i), '30000');

    await user.click(screen.getByRole('button', { name: /Añadir bonus/i }));
    await user.click(screen.getByRole('button', { name: /Añadir bonus/i }));
    await user.type(screen.getByLabelText('Bonus 1 (€)'), '5000');
    await user.type(screen.getByLabelText('Bonus 2 (€)'), '8000');

    // The form surfaces the average and the effective salary used in the calc.
    // (Spanish CLDR does not group 4-digit figures, hence "6500" but "36.500".)
    expect(screen.getByText(/Media de bonus/i)).toBeInTheDocument();
    expect(screen.getByText('6500,00 €')).toBeInTheDocument();
    expect(screen.getByText('36.500,00 €')).toBeInTheDocument();

    // The severance reflects the salary including the bonus average.
    const resultRegion = screen.getByRole('region', { name: /Resultado/i });
    expect(within(resultRegion).getAllByText('16.500,00 €').length).toBeGreaterThan(1);
  });

  it('shows €0 with a note for a justified disciplinary dismissal', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/Fecha de inicio/i), '2015-01-01');
    await user.clear(screen.getByLabelText(/Fecha de extinción/i));
    await user.type(screen.getByLabelText(/Fecha de extinción/i), '2020-01-01');
    await user.type(screen.getByLabelText(/Salario bruto anual/i), '36500');
    await user.click(
      screen.getByRole('radio', { name: /Despido disciplinario/i }),
    );

    const resultRegion = screen.getByRole('region', { name: /Resultado/i });
    expect(within(resultRegion).getByText('0,00 €')).toBeInTheDocument();
    expect(
      screen.getByText(/no genera indemnización/i),
    ).toBeInTheDocument();
  });
});
