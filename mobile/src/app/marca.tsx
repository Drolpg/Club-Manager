import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { useEnvio } from '@/administracao/envio'
import { ErroDaApi } from '@/api/erros'
import { FalhaDaArea } from '@/financeiro/FalhaDaArea'
import { TopoComVoltar } from '@/financeiro/TopoComVoltar'
import { useAoRecusarDaMarca } from '@/marca/acoesGerais'
import { AvisosDeContraste } from '@/marca/AvisosDeContraste'
import { CampoDeCor } from '@/marca/CampoDeCor'
import { useConfiguracaoDaMarca, useSalvarMarca, type ConfiguracaoDaMarca } from '@/marca/gestao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Secao, Tela, Texto } from '@/ui'

const CAMPOS = ['nome_do_clube', 'cor_primaria', 'cor_secundaria', 'cor_acento', 'tema_padrao'] as const
type Rascunho = Partial<Record<(typeof CAMPOS)[number], string>>

const CORES = [
  ['cor_primaria', TEXTOS.marca.corPrimaria],
  ['cor_secundaria', TEXTOS.marca.corSecundaria],
  ['cor_acento', TEXTOS.marca.corAcento],
] as const
const TEMAS = ['claro', 'escuro', 'neutro'] as const

// Com campo destacado, o topo só aponta para ele; sem nenhum, mostra o que a API disse do que recusou.
function mensagemDaRecusa(erro: unknown): string {
  const campos = errosPorCampo(erro)
  const destacado = CAMPOS.some((campo) => campos[campo])
  const primeiro = Object.values(campos)[0]?.[0]
  if (erro instanceof ErroDaApi && !destacado && primeiro) return primeiro
  return mensagemDoErro(erro)
}

/** "Personalização da marca" (RF-169), sobre as abas, aberta de "Mais". */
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
            <FalhaDaArea erro={consulta.error} aoTentar={() => void consulta.refetch()} />
          ) : (
            <Texto variante="suave">{TEXTOS.carregando}</Texto>
          )}
        </View>
      )}
    </Tela>
  )
}

function Identidade({ vigente }: { vigente: ConfiguracaoDaMarca }) {
  const salvarMarca = useSalvarMarca()
  const aoRecusar = useAoRecusarDaMarca()
  const { enviar, erro, bloqueado } = useEnvio(aoRecusar)
  // Só o que o usuário mudou: o resto acompanha a marca vigente.
  const [rascunho, definirRascunho] = useState<Rascunho>({})
  const [salva, definirSalva] = useState(false)
  const erros = errosPorCampo(erro)
  const valor = (campo: keyof Rascunho) => rascunho[campo] ?? vigente[campo]

  const mudar = (campo: keyof Rascunho, novo: string) => {
    definirSalva(false)
    definirRascunho((atual) => ({ ...atual, [campo]: novo }))
  }

  const salvar = () => {
    definirSalva(false)
    void enviar(async () => {
      await salvarMarca({
        nome_do_clube: valor('nome_do_clube'),
        cor_primaria: valor('cor_primaria'),
        cor_secundaria: valor('cor_secundaria'),
        cor_acento: valor('cor_acento'),
        tema_padrao: valor('tema_padrao'),
      })
      definirRascunho({})
      definirSalva(true)
    }, [])
  }

  return (
    <>
      {/* Fora da rolagem: o resultado aparece mesmo com o botão no fim da tela. */}
      {erro !== null && (
        <Texto variante="erro" style={estilos.mensagem} accessibilityRole="alert">
          {mensagemDaRecusa(erro)}
        </Texto>
      )}
      {salva && (
        <Texto variante="forte" style={estilos.mensagem} accessibilityRole="alert">
          {TEXTOS.marca.salva}
        </Texto>
      )}
      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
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
            {erros.tema_padrao?.map((texto) => (
              <Texto key={texto} variante="erro">
                {texto}
              </Texto>
            ))}
          </View>
          <Botao
            rotulo={TEXTOS.marca.salvar}
            aoTocar={salvar}
            desabilitado={bloqueado}
            testID="marca-salvar"
          />
        </Secao>
        <AvisosDeContraste avisos={vigente.avisos_contraste} />
      </ScrollView>
    </>
  )
}

const estilos = StyleSheet.create({
  mensagem: { paddingHorizontal: 24, paddingTop: 12 },
  conteudo: { padding: 24, gap: 24 },
})
