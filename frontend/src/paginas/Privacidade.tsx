import { useEffect } from 'react'
import { AvisoDePrivacidade, Pagina } from '../componentes'
import { useMarca } from '../marca'
import { Cartao } from '../ui'

/** Pública: o Google pede este endereço para liberar a entrada com a conta dele. Não depende da sessão. */
export function Privacidade() {
  const { nome_do_clube: clube } = useMarca().marca

  // Depois da marca, que põe só o nome do clube na aba.
  useEffect(() => {
    document.title = `Privacidade · ${clube}`
    return () => {
      document.title = clube
    }
  }, [clube])

  return (
    <Pagina titulo="Privacidade" subtitulo={clube} voltar={{ para: '/', texto: 'Voltar' }}>
      <Cartao className="cartao-acesso">
        <AvisoDePrivacidade />
        <p className="ajuda">
          Se você usar a entrada com o Google, o sistema recebe dele o e-mail, o nome e o identificador da sua conta
          Google. No cadastro, o e-mail passa a ser o da sua conta no sistema, e o nome só preenche o formulário. O
          identificador fica guardado para reconhecer você ao entrar. Se a foto vier junto, ela não é usada nem
          guardada. O sistema não acessa mais nada da sua conta Google.
        </p>
      </Cartao>
    </Pagina>
  )
}
