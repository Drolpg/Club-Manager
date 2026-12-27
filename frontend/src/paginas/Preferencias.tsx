import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { notificacoes, type Preferencias as DadosDePreferencias } from '../api/notificacoes'
import { Alerta, CargaDoItem, Pagina } from '../componentes'
import { mensagemDoErro } from '../mensagens'
import { useProtecao } from '../saidaProtegida'
import { Botao, Cartao } from '../ui'
import { useErroDaLista } from '../useErroDaLista'

/** Como o usuário quer ser alertado (RF-030). Nenhuma chave desliga o registro da notificação. */
export function Preferencias() {
  const [preferencias, definirPreferencias] = useState<DadosDePreferencias | null>(null)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()
  const [salvo, definirSalvo] = useState(false)
  const [salvando, definirSalvando] = useState(false)
  const protecao = useProtecao(salvando)

  useEffect(() => {
    let ativo = true
    notificacoes
      .preferencias()
      .then((resposta) => ativo && definirPreferencias(resposta))
      .catch((falha) => ativo && definirErro(falha))
    return () => {
      ativo = false
    }
  }, [tentativa, definirErro])

  function alterar(campo: keyof DadosDePreferencias, valor: boolean) {
    if (!preferencias) return
    definirSalvo(false)
    definirPreferencias({ ...preferencias, [campo]: valor })
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    if (!preferencias) return
    definirErro(null)
    definirSalvo(false)
    definirSalvando(true)
    try {
      definirPreferencias(await notificacoes.salvarPreferencias(preferencias))
      definirSalvo(true)
      protecao.terminou()
    } catch (falha) {
      definirErro(falha)
    } finally {
      definirSalvando(false)
    }
  }

  return (
    <Pagina titulo="Preferências de alerta" voltar={{ para: '/', texto: 'Voltar' }}>
      {preferencias ? (
        <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      ) : (
        <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
      )}
      {preferencias && (
        <Cartao titulo="Como avisar você">
          <form onSubmit={(evento) => void salvar(evento)} onChange={protecao.aoPreencher}>
            <label className="opcao">
              <input
                type="checkbox"
                checked={preferencias.aviso_na_tela}
                onChange={(evento) => alterar('aviso_na_tela', evento.target.checked)}
              />
              Aviso na tela
            </label>
            <label className="opcao">
              <input
                type="checkbox"
                checked={preferencias.email_informativos}
                onChange={(evento) => alterar('email_informativos', evento.target.checked)}
              />
              E-mail dos avisos informativos
            </label>
            <p className="ajuda">
              As notificações que pedem uma ação sua sempre ficam na caixa e sempre chegam por e-mail.
              Nenhuma preferência desliga o registro, a caixa nem o indicador de não lidas.
            </p>
            <div>
              <Botao type="submit" variante="primario" disabled={salvando}>
                Salvar
              </Botao>
            </div>
            <Alerta variante="ok">{salvo ? 'Preferências salvas.' : null}</Alerta>
          </form>
        </Cartao>
      )}
      <p className="ajuda">
        <Link to="/privacidade">Privacidade</Link>
      </p>
    </Pagina>
  )
}
