import { useState } from 'react'
import { acesso, type SessaoDoAplicativo } from '../api/acesso'
import { Alerta } from '../componentes'
import { dataCurta } from '../formatos'
import { mensagemDoErro } from '../mensagens'
import { Botao, Cartao, EstadoVazio, Modal } from '../ui'

const PLATAFORMA: Record<SessaoDoAplicativo['plataforma'], string> = { ANDROID: 'Android', IOS: 'iOS' }

/** O horário que a API manda já vem no fuso do clube: recorta o texto, sem converter pelo navegador. */
const quando = (valor: string) => `${dataCurta(valor.slice(0, 10))} às ${valor.slice(11, 16)}`

interface Confirmacao {
  rotulo: string
  texto: string
  encerrar: () => Promise<unknown>
}

/**
 * As sessões do aplicativo de um usuário: sem `outro`, as de quem está logado. A lista só é pedida quando a
 * pessoa pede para ver, e nada aqui encerra a sessão do site.
 */
export function AparelhosDoApp({ outro }: { outro?: { id: string; nome: string } }) {
  const [sessoes, definirSessoes] = useState<SessaoDoAplicativo[] | null>(null)
  const [erro, definirErro] = useState<unknown>(null)
  const [ocupado, definirOcupado] = useState(false)
  const [confirmacao, definirConfirmacao] = useState<Confirmacao | null>(null)
  const rotuloDeTodas = outro ? 'Encerrar todas' : 'Sair de todos os aparelhos'

  async function executar(acao?: () => Promise<unknown>) {
    definirErro(null)
    definirOcupado(true)
    try {
      await acao?.()
      definirSessoes(await acesso.sessoesDoAplicativo(outro?.id))
    } catch (falha) {
      definirErro(falha)
    } finally {
      definirOcupado(false)
    }
  }

  function confirmar() {
    const acao = confirmacao?.encerrar
    definirConfirmacao(null)
    void executar(acao)
  }

  return (
    <Cartao aria-label="Aparelhos" titulo="Aparelhos">
      <Alerta>{erro ? mensagemDoErro(erro) : null}</Alerta>
      {sessoes === null ? (
        <div>
          <Botao disabled={ocupado} onClick={() => void executar()}>
            Ver aparelhos
          </Botao>
        </div>
      ) : sessoes.length === 0 ? (
        <EstadoVazio>Nenhum aparelho com sessão ativa.</EstadoVazio>
      ) : (
        <>
          <ul className="lista-limpa">
            {sessoes.map((sessao) => (
              <li key={sessao.id} className="lista-item-linha">
                <span>
                  {sessao.modelo} · {PLATAFORMA[sessao.plataforma] ?? sessao.plataforma} · Entrou em{' '}
                  {quando(sessao.criada_em)} · Último uso em {quando(sessao.ultimo_uso_em)}
                </span>
                <Botao
                  tamanho="pequeno"
                  variante="perigo"
                  disabled={ocupado}
                  onClick={() =>
                    definirConfirmacao({
                      rotulo: 'Encerrar',
                      texto: 'O aparelho precisará entrar de novo.',
                      encerrar: () => acesso.encerrarSessaoDoAplicativo(sessao.id, outro?.id),
                    })
                  }
                >
                  Encerrar
                </Botao>
              </li>
            ))}
          </ul>
          <div>
            <Botao
              variante="perigo"
              disabled={ocupado}
              onClick={() =>
                definirConfirmacao({
                  rotulo: rotuloDeTodas,
                  texto: outro
                    ? `Todos os aparelhos de ${outro.nome} precisarão entrar de novo.`
                    : 'Todos os seus aparelhos com o app precisarão entrar de novo. O site continua aberto.',
                  encerrar: () => acesso.encerrarSessoesDoAplicativo(outro?.id),
                })
              }
            >
              {rotuloDeTodas}
            </Botao>
          </div>
        </>
      )}

      <Modal
        aberto={confirmacao !== null}
        titulo={confirmacao?.rotulo ?? ''}
        aoFechar={() => definirConfirmacao(null)}
      >
        <p>{confirmacao?.texto}</p>
        <div className="grupo-botoes">
          <Botao variante="perigo" onClick={confirmar}>
            {confirmacao?.rotulo}
          </Botao>
          <Botao onClick={() => definirConfirmacao(null)}>Cancelar</Botao>
        </div>
      </Modal>
    </Cartao>
  )
}
