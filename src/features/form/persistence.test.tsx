import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import { mockApi } from '../../adapters/mock';
import { validateTutor } from './TutorStep';

const api = mockApi({ latencyMs: 0 });
const open = () => render(<App api={api} search="?c=demo-aberto" />);

describe('o formulário não se perde (review do #2)', () => {
  it('recarregar a página mantém o que foi digitado', async () => {
    const user = userEvent.setup();
    const first = open();
    await user.type(await screen.findByLabelText('Nome completo *'), 'Mariana Souza');
    first.unmount(); // "recarregar"

    open();
    expect(await screen.findByLabelText('Nome completo *')).toHaveValue('Mariana Souza');
  });

  it('o rascunho é por link: outro código começa vazio', async () => {
    const user = userEvent.setup();
    const first = open();
    await user.type(await screen.findByLabelText('Nome completo *'), 'Mariana Souza');
    first.unmount();

    render(<App api={api} search="?c=fixture-one-dog000000000" />);
    expect(await screen.findByLabelText('Nome completo *')).toHaveValue('');
  });

  it('o voltar do navegador volta uma etapa, e recarregar fica na mesma etapa', async () => {
    const user = userEvent.setup();
    const first = open();
    await user.type(await screen.findByLabelText('Nome completo *'), 'Mariana Souza');
    await user.type(screen.getByLabelText('Telefone (WhatsApp) *'), '61998765432');
    await user.click(screen.getByRole('button', { name: 'Continuar · cães' }));
    expect(screen.queryByLabelText('Nome completo *')).not.toBeInTheDocument();

    first.unmount(); // recarregar na etapa 2
    open();
    expect(await screen.findByRole('heading', { name: 'Seus cães' })).toBeInTheDocument();

    await act(async () => {
      window.history.back();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(await screen.findByLabelText('Nome completo *')).toHaveValue('Mariana Souza');
  });

  it('sair da página com dado preenchido pede confirmação; sem dado, não', async () => {
    const user = userEvent.setup();
    open();
    const leave = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    await screen.findByLabelText('Nome completo *');
    expect(leave()).toBe(false);
    await user.type(screen.getByLabelText('Nome completo *'), 'M');
    expect(leave()).toBe(true);
  });

  it('texto longo diz o limite', () => {
    const tutor = { name: 'x'.repeat(151), phone: '61998765432', cpf: '', address: 'y'.repeat(301), emergencyName: '', emergencyPhone: '' };
    expect(validateTutor(tutor)).toEqual({
      tutor_name: 'Texto muito longo. Use até 150 caracteres.',
      tutor_address: 'Texto muito longo. Use até 300 caracteres.',
    });
  });
});
