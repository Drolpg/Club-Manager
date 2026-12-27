import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { confirmar, useEnvio } from '@/administracao/envio'
import { ErroDaApi } from '@/api/erros'
import { escolherImagemDaMarca } from '@/arquivos/ativosDaMarca'
import { apagarArquivo } from '@/arquivos/comprovantes'
import { useMontado } from '@/arquivos/montado'
import { usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useAoRecusarDaMarca } from '@/marca/acoesGerais'
import { AvisosDeContraste } from '@/marca/AvisosDeContraste'
import { CampoDeCor } from '@/marca/CampoDeCor'
import {
  CHAVE_DO_HISTORICO_DA_MARCA,
  useComandosDaMarca,
  useConfiguracaoDaMarca,
  vinculos,
  type ConfiguracaoDaMarca,
  type Pendentes,
  type SlotDeMarca,
} from '@/marca/gestao'
import { SecaoDeAtivos } from '@/marca/SecaoDeAtivos'
import { SecaoDeHistorico } from '@/marca/SecaoDeHistorico'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import {
  Botao,
  Campo,
  Confirmacao,
  ErrosDoCampo,
  FalhaDaLista,
  ItemDeEscolha,
  ListaCarregando,
  Secao,
  Tela,
  Texto,
} from '@/ui'

const CAMPOS = ['nome_do_clube', 'cor_primaria', 'cor_secundaria', 'cor_acento', 'tema_padrao'] as const
type Rascunho = Partial<Record<(typeof CAMPOS)[number], string>>
const DESTACAVEIS: readonly string[] = [...CAMPOS, 'justificativa']

const CORES = [
  ['cor_primaria', TEXTOS.marca.corPrimaria],
  ['cor_secundaria', TEXTOS.marca.corSecundaria],
  ['cor_acento', TEXTOS.marca.corAcento],
] as const
const TEMAS = ['claro', 'escuro', 'neutro'] as const

// Com campo destacado, o topo só aponta para ele; sem nenhum, mostra o que a API disse do que recusou.
function mensagemDaRecusa(erro: unknown): string {
  const campos = errosPorCampo(erro)
  const destacado = DESTACAVEIS.some((campo) => campos[campo])
  const primeiro = Object.values(campos)[0]?.[0]
  if (erro instanceof ErroDaApi && !destacado && primeiro) return primeiro
  return mensagemDoErro(erro)
}

/** "Personalização da marca" (RF-169), aberta de "Mais". */
export default function Marca() {
  const consulta = useConfiguracaoDaMarca()

  return (
    <Tela>
      <TopoComVoltar titulo={TEXTOS.marca.titulo} testID="marca-voltar" semHistorico="/mais" />
      {consulta.data ? (
        <Identidade vigente={consulta.data} />
      ) : (
        <View style={estilos.conteudo}>
          {consulta.error !== null ? (
            <FalhaDaLista
              mensagem={mensagemDoErro(consulta.error)}
              aoTentar={() => void consulta.refetch()}
            />
          ) : (
            <ListaCarregando />
          )}
        </View>
      )}
    </Tela>
  )
}

function Identidade({ vigente }: { vigente: ConfiguracaoDaMarca }) {
  const comandos = useComandosDaMarca()
  const aoRecusar = useAoRecusarDaMarca()
  const { enviar, erro, ocupado, bloqueado } = useEnvio(aoRecusar)
  const montado = useMontado()
  // Só o que o usuário mudou: o resto acompanha a marca vigente.
  const [rascunho, definirRascunho] = useState<Rascunho>({})
  const [pendentes, definirPendentes] = useState<Pendentes>({})
  const [justificativa, definirJustificativa] = useState('')
  // O resultado do último comando: o sucesso, ou a falha que não veio da API.
  const [aviso, definirAviso] = useState<{ texto: string; falha?: boolean } | null>(null)
  // Remover um slot não faz pedido: a recusa anterior deixa de ser o último resultado.
  const [superado, definirSuperado] = useState<unknown>(null)
  const erros = errosPorCampo(erro)
  const mudado = CAMPOS.some((campo) => rascunho[campo] !== undefined && rascunho[campo] !== vigente[campo])
  const comImagem = Object.keys(pendentes).length > 0
  usePerguntarAntesDeDescartar((mudado || comImagem || justificativa !== '') && !ocupado)
  const valor = (campo: keyof Rascunho) => rascunho[campo] ?? vigente[campo]

  const limpar = () => {
    definirRascunho({})
    definirPendentes({})
    definirJustificativa('')
  }

  // Um pedido por vez nesta tela; o histórico aberto é consultado de novo depois de cada escrita.
  const executar = (comando: () => Promise<void>) => {
    definirAviso(null)
    void enviar(comando, [CHAVE_DO_HISTORICO_DA_MARCA])
  }

  const mudar = (campo: keyof Rascunho, novo: string) => {
    definirAviso(null)
    definirRascunho((atual) => ({ ...atual, [campo]: novo }))
  }

  const salvar = () =>
    executar(async () => {
      await comandos.salvar({
        nome_do_clube: valor('nome_do_clube'),
        cor_primaria: valor('cor_primaria'),
        cor_secundaria: valor('cor_secundaria'),
        cor_acento: valor('cor_acento'),
        tema_padrao: valor('tema_padrao'),
        ...vinculos(pendentes),
      })
      definirRascunho({})
      definirPendentes({})
      definirAviso({ texto: TEXTOS.marca.salva })
    })

  const enviarImagem = ({ chave, tipo, rotulo }: SlotDeMarca) =>
    executar(async () => {
      const escolha = await escolherImagemDaMarca()
      if (escolha.tipo === 'erro') {
        definirAviso({ texto: TEXTOS.marca.falhaAoPreparar, falha: true })
      }
      if (escolha.tipo !== 'ok') return
      try {
        // A tela saiu enquanto a imagem era preparada: nada é enviado (o arquivo é apagado abaixo).
        if (!montado.current) return
        const { id, largura, altura } = await comandos.enviarAtivo(tipo, escolha.arquivo)
        definirPendentes((atual) => ({ ...atual, [chave]: { id, largura, altura } }))
        definirAviso({ texto: TEXTOS.marca.enviado(rotulo) })
      } catch (falha) {
        // O arquivo é apagado abaixo: tentar de novo é escolher outro, e esse seria outro envio.
        if (falha instanceof ErroDaApi && falha.codigo === 'ENVIO_SEM_RESPOSTA') {
          throw new ErroDaApi(0, 'IMAGEM_SEM_RESPOSTA', TEXTOS.marca.imagemSemResposta)
        }
        throw falha
      } finally {
        apagarArquivo(escolha.arquivo.uri)
      }
    })

  const remover = ({ chave, rotulo }: SlotDeMarca) => {
    definirSuperado(erro)
    definirPendentes((atual) => ({ ...atual, [chave]: null }))
    definirAviso({ texto: TEXTOS.marca.marcadoParaRemocao(rotulo) })
  }

  const restaurar = () =>
    confirmar(TEXTOS.marca.botaoRestaurar, TEXTOS.marca.confirmarRestaurar, () =>
      executar(async () => {
        await comandos.restaurar(justificativa)
        limpar()
        definirAviso({ texto: TEXTOS.marca.restaurada })
      }),
    )

  return (
    <>
      {/* Fora da rolagem: o resultado aparece mesmo com o botão no fim da tela. */}
      {erro !== null && erro !== superado && (
        <Texto variante="erro" style={estilos.mensagem} accessibilityRole="alert">
          {mensagemDaRecusa(erro)}
        </Texto>
      )}
      {aviso?.falha && (
        <Texto variante="erro" style={estilos.mensagem} accessibilityRole="alert">
          {aviso.texto}
        </Texto>
      )}
      {aviso && !aviso.falha && (
        <Confirmacao texto={aviso.texto} style={estilos.mensagem} accessibilityRole="alert" />
      )}
      <ScrollView
        testID="marca-conteudo"
        contentContainerStyle={estilos.conteudo}
        keyboardShouldPersistTaps="handled"
      >
        <Secao titulo={TEXTOS.marca.identidade}>
          <Texto variante="suave">{TEXTOS.marca.identidadeExplicacao}</Texto>
          <Campo
            rotulo={TEXTOS.marca.nomeDoClube}
            valor={valor('nome_do_clube')}
            aoMudar={(novo) => mudar('nome_do_clube', novo)}
            maxLength={80}
            erros={erros.nome_do_clube}
          />
          {CORES.map(([campo, rotulo]) => (
            <CampoDeCor
              key={campo}
              rotulo={rotulo}
              valor={valor(campo)}
              vigente={vigente[campo]}
              aoMudar={(novo) => mudar(campo, novo)}
              erros={erros[campo]}
              testID={`amostra-${campo}`}
            />
          ))}
          <View accessibilityRole="radiogroup">
            <Texto variante="forte">{TEXTOS.marca.temaPadrao}</Texto>
            {TEMAS.map((nome) => (
              <ItemDeEscolha
                key={nome}
                rotulo={TEXTOS.temas[nome]}
                escolhido={valor('tema_padrao') === nome}
                aoEscolher={() => mudar('tema_padrao', nome)}
                testID={`marca-tema-${nome}`}
              />
            ))}
            <ErrosDoCampo erros={erros.tema_padrao} />
          </View>
          <Botao
            rotulo={TEXTOS.marca.salvar}
            aoTocar={salvar}
            desabilitado={bloqueado}
            testID="marca-salvar"
          />
        </Secao>
        <AvisosDeContraste avisos={vigente.avisos_contraste} />
        <Secao titulo={TEXTOS.estilos.titulo}>
          <Texto variante="suave">{TEXTOS.estilos.explicacao}</Texto>
          <Botao
            rotulo={TEXTOS.estilos.abrir}
            variante="secundario"
            aoTocar={() => router.push('/estilos')}
            testID="marca-estilos"
          />
        </Secao>
        <SecaoDeAtivos
          vigente={vigente}
          pendentes={pendentes}
          bloqueado={bloqueado}
          aoEnviar={enviarImagem}
          aoRemover={remover}
        />
        <Secao titulo={TEXTOS.marca.restaurar}>
          <Texto variante="suave">{TEXTOS.marca.restaurarExplicacao}</Texto>
          <Texto variante="suave">{TEXTOS.estilos.naoMudamAoRestaurar}</Texto>
          <Campo
            rotulo={TEXTOS.marca.justificativa}
            valor={justificativa}
            aoMudar={definirJustificativa}
            maxLength={500}
            multiline
            erros={erros.justificativa}
          />
          <Botao
            rotulo={TEXTOS.marca.botaoRestaurar}
            variante="perigo"
            aoTocar={restaurar}
            desabilitado={bloqueado}
            testID="marca-restaurar"
          />
        </Secao>
        <SecaoDeHistorico />
      </ScrollView>
    </>
  )
}

const estilos = StyleSheet.create({
  mensagem: { paddingHorizontal: 16, paddingBottom: 10 },
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
