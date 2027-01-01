// Lê o histórico como ele aparece: a ação numa linha e, embaixo, quem fez.
import { screen, within } from '@testing-library/react-native'

/** "ação, quem" de cada registro à vista, na ordem da tela. */
export function historicoNaTela(testID: string): string[] {
  return within(screen.getByTestId(testID))
    .getAllByTestId('registro-do-historico')
    .map((registro) => {
      const [acao, quemEQuando] = within(registro)
        .getAllByText(/./)
        .map((texto) => String(texto.props.children))
      return `${acao}, ${quemEQuando?.split(/\s· /)[0]}`
    })
}
