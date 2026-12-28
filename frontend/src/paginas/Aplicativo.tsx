import { useEffect, useState } from 'react'
import { aplicativo, type VersaoOferecida } from '../api/aplicativo'
import { CargaDoItem, Pagina } from '../componentes'
import { diaDoInstante, megabytes } from '../formatos'
import { Botao, Cartao, EstadoVazio } from '../ui'
import { useErroDaLista } from '../useErroDaLista'

type Aparelho = 'android' | 'iphone' | 'computador'

/** O que o navegador diz ser. No "modo computador", o celular se apresenta como computador. */
function aparelhoDoNavegador(): Aparelho {
  if (/Android/i.test(navigator.userAgent)) return 'android'
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'iphone' : 'computador'
}

const FORA_DO_ANDROID = {
  iphone: 'O aplicativo existe só para Android. No iPhone, use este site pelo navegador.',
  computador: 'Para instalar, abra esta página no navegador do celular Android.',
}

function Baixar({ versao }: { versao: VersaoOferecida }) {
  const [aparelho, definirAparelho] = useState(aparelhoDoNavegador)
  if (aparelho !== 'android') {
    return (
      <>
        <p>{FORA_DO_ANDROID[aparelho]}</p>
        <div className="grupo-botoes">
          <Botao onClick={() => definirAparelho('android')}>Estou em um celular Android</Botao>
        </div>
      </>
    )
  }
  return (
    <div className="grupo-botoes">
      {/* Um link comum: quem baixa é o navegador, que mostra o andamento e continua de onde parou. */}
      <a className="ds-botao ds-botao--primario" href={versao.arquivo_url} download>
        Baixar o aplicativo
      </a>
    </div>
  )
}

function ComoInstalar() {
  return (
    <>
      <Cartao titulo="Como instalar">
        <ol className="passos">
          <li>
            Toque em “Baixar o aplicativo” e espere terminar. Se o navegador perguntar, confirme que quer
            baixar.
          </li>
          <li>
            Toque no aviso de download concluído. Se ele sumiu, abra a pasta Downloads do celular e toque no
            arquivo.
          </li>
          <li>
            Se o celular disser que não pode instalar por ali, toque em “Configurações”, ligue “Permitir desta
            fonte” e volte.
          </li>
          <li>Toque em “Atualizar” ou “Instalar”. Se o celular oferecer verificar o aplicativo, aceite.</li>
          <li>Abra o aplicativo. Numa atualização, você continua na sua conta.</li>
          <li>Se quiser, desligue de novo a permissão do passo 3.</li>
        </ol>
        <p className="ajuda">Os nomes podem mudar um pouco de um celular para outro.</p>
      </Cartao>
      <Cartao titulo="Se o Android não instalar">
        <ul className="passos">
          <li>
            <strong>“App não instalado” ou “conflito”:</strong> o celular tem uma versão de teste, assinada de
            outro jeito. Desinstale o aplicativo do clube, volte a esta página e instale de novo. Você vai
            precisar entrar outra vez. O que já foi enviado está guardado no sistema.
          </li>
          <li>
            <strong>Falta de espaço:</strong> libere espaço e tente de novo.
          </li>
          <li>
            <strong>O celular bloqueou por segurança:</strong> pare e avise o administrador, dizendo o texto
            que apareceu.
          </li>
        </ul>
      </Cartao>
    </>
  )
}

/** A versão atual do app, o arquivo e como instalar. O aviso do app abre esta página (RF-199, RF-200). */
export function Aplicativo() {
  const [atual, definirAtual] = useState<{ versao: VersaoOferecida | null } | null>(null)
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()

  useEffect(() => {
    let vivo = true
    aplicativo
      .versaoAtual()
      .then((resposta) => vivo && definirAtual(resposta))
      .catch((falha: unknown) => vivo && definirErro(falha))
    return () => {
      vivo = false
    }
  }, [tentativa, definirErro])

  const versao = atual?.versao
  return (
    <Pagina titulo="Aplicativo">
      {!atual ? (
        <CargaDoItem falha={erro} aoTentar={tentarDeNovo} />
      ) : !versao ? (
        <EstadoVazio>Ainda não há aplicativo para baixar por aqui.</EstadoVazio>
      ) : (
        <>
          <Cartao aria-label="Versão atual">
            <p>
              {`Versão ${versao.versao}, publicada em ${diaDoInstante(versao.publicada_em)}. ` +
                `${megabytes(versao.tamanho)}.`}
            </p>
            <Baixar versao={versao} />
          </Cartao>
          <Cartao titulo="O que mudou">
            <p className="texto-livre">{versao.novidades}</p>
          </Cartao>
          <ComoInstalar />
        </>
      )}
    </Pagina>
  )
}
