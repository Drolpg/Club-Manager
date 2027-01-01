import { router } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import { ScrollView, StyleSheet } from 'react-native'

import { mudou, usePerguntarAntesDeDescartar } from '@/envio/descarte'
import { EnvioConfirmado } from '@/envio/EnvioConfirmado'
import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { dataOpcionalParaApi } from '@/formatos/data'
import { valorParaApi, valorParaEdicao } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, CampoDeData, CampoDeEscolha, Cartao, Linha, Secao, Texto } from '@/ui'

import { useCriarRecorrencia, useEditarRecorrencia } from './comandos'
import {
  useCategoriasEntrada,
  useChavesPix,
  usePessoasEscolha,
  type ItemDeRecorrencia,
} from './consultas'
import { EstadoDaLista } from './EstadoDaLista'
import { nomeDoDiaDaSemana, textoDaPeriodicidade } from './rotulos'
import { SeletorDePessoas } from './SeletorDePessoas'

type Periodicidade = 'MENSAL' | 'SEMANAL' | 'ANUAL'

const PERIODICIDADES: Periodicidade[] = ['MENSAL', 'SEMANAL', 'ANUAL']

// De segunda-feira a domingo, com o número que a API espera.
const DIAS_DA_SEMANA = [1, 2, 3, 4, 5, 6, 7].map((dia) => ({ id: String(dia), nome: nomeDoDiaDaSemana(dia) }))

// Número inteiro digitado. Vazio usa o padrão; o que não for número vai como -1 e a API devolve o erro do
// campo, sem a regra repetida no app.
function inteiroDigitado(texto: string, padrao: number): number {
  const limpo = texto.trim()
  if (!limpo) return padrao
  return /^\d+$/.test(limpo) ? parseInt(limpo, 10) : -1
}

interface Valores {
  categoriaId: string | null
  descricao: string
  valor: string
  dia: string
  mes: string
  antecedencia: string
  limite: string
  chavePixId: string | null
}

const VALORES_INICIAIS: Valores = {
  categoriaId: null,
  descricao: '',
  valor: '',
  dia: '',
  mes: '',
  antecedencia: '5',
  limite: '30',
  chavePixId: null,
}

function valoresDa(recorrencia: ItemDeRecorrencia): Valores {
  return {
    categoriaId: recorrencia.categoria_id,
    descricao: recorrencia.descricao,
    valor: valorParaEdicao(recorrencia.valor),
    dia: String(recorrencia.dia_vencimento),
    mes: recorrencia.mes_vencimento === null ? '' : String(recorrencia.mes_vencimento),
    antecedencia: String(recorrencia.antecedencia_dias),
    limite: String(recorrencia.limite_de_inadimplencia),
    chavePixId: recorrencia.chave_pix_id,
  }
}

// Criar e editar recorrência (RF-050). Na edição, pessoa e periodicidade ficam só em leitura, porque a API
// não as muda; o valor vem da API como texto e é editado sem ponto flutuante (RNF-16).
export function FormularioDeRecorrencia({ recorrencia }: { recorrencia?: ItemDeRecorrencia }) {
  const editando = recorrencia !== undefined
  const conectado = useConectado()
  const pessoas = usePessoasEscolha('devedor', !editando)
  const categorias = useCategoriasEntrada()
  const chavesPix = useChavesPix()
  const criar = useCriarRecorrencia()
  const editar = useEditarRecorrencia(recorrencia?.id ?? '')
  const enviando = criar.isPending || editar.isPending

  const [pessoaId, definirPessoaId] = useState<string | null>(null)
  const [periodicidade, definirPeriodicidade] = useState<Periodicidade>('MENSAL')
  const [aPartirDe, definirAPartirDe] = useState('')
  // Na edição, o que foi salvo passa a ser o ponto de partida.
  const [iniciais, definirIniciais] = useState<Valores>(() =>
    recorrencia ? valoresDa(recorrencia) : VALORES_INICIAIS,
  )
  const [valores, definirValores] = useState(iniciais)
  const [aviso, definirAviso] = useState<string | null>(null)
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null)
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const campos = errosPorCampo(erroEnvio)
  const preenchido =
    mudou(valores, iniciais) || Boolean(pessoaId || aPartirDe) || periodicidade !== 'MENSAL'
  usePerguntarAntesDeDescartar(preenchido && !enviando)
  const anual = (recorrencia?.periodicidade ?? periodicidade) === 'ANUAL'
  const semanal = (recorrencia?.periodicidade ?? periodicidade) === 'SEMANAL'

  function mudar<Campo extends keyof Valores>(campo: Campo, valor: Valores[Campo]) {
    definirValores((atuais) => ({ ...atuais, [campo]: valor }))
  }

  // O dia da semana e o do mês são o mesmo número para a API: de um para o outro, a escolha recomeça.
  function mudarPeriodicidade(nova: Periodicidade) {
    if ((nova === 'SEMANAL') !== semanal) mudar('dia', '')
    definirPeriodicidade(nova)
  }

  function comuns() {
    return {
      categoria_id: valores.categoriaId ?? '',
      descricao: valores.descricao,
      valor: valorParaApi(valores.valor) ?? '',
      dia_vencimento: inteiroDigitado(valores.dia, 0),
      mes_vencimento: anual ? inteiroDigitado(valores.mes, 0) : null,
      antecedencia_dias: inteiroDigitado(valores.antecedencia, 5),
      limite_de_inadimplencia: inteiroDigitado(valores.limite, 30),
      chave_pix_id: valores.chavePixId,
    }
  }

  async function enviar() {
    definirAviso(null)
    definirErroEnvio(null)
    try {
      if (recorrencia) {
        await editar.mutateAsync(comuns())
        definirIniciais(valores)
        definirAviso(TEXTOS.recorrenciaAtualizada)
        return
      }
      if (!pessoaId) return
      await criar.mutateAsync({
        ...comuns(),
        devedor_id: pessoaId,
        periodicidade,
        a_partir_de: dataOpcionalParaApi(aPartirDe) ?? null,
      })
      definirAviso(TEXTOS.recorrenciaCriada)
      definirPessoaId(null)
      definirPeriodicidade('MENSAL')
      definirAPartirDe('')
      definirValores(VALORES_INICIAIS)
    } catch (erro) {
      definirErroEnvio(erro)
    }
  }

  const completo = Boolean(valores.categoriaId) && (editando || Boolean(pessoaId))

  return (
    <ScrollView
      ref={rolagem}
      testID="formulario-de-recorrencia"
      contentContainerStyle={estilos.conteudo}
      keyboardShouldPersistTaps="handled"
    >
      {aviso && (
        <EnvioConfirmado
          texto={aviso}
          rolagem={rolagem}
          {...(!recorrencia && {
            ver: {
              rotulo: TEXTOS.verRecorrencias,
              aoTocar: () => router.dismissTo({ pathname: '/financeiro', params: { opcao: 'recorrencias' } }),
            },
            outra: { rotulo: TEXTOS.criarOutra, aoTocar: () => definirAviso(null) },
          })}
        />
      )}

      {recorrencia ? (
        <Cartao>
          <Linha rotulo={TEXTOS.campoPessoa} valor={recorrencia.devedor.nome} />
          <Linha
            rotulo={TEXTOS.campoPeriodicidade}
            valor={textoDaPeriodicidade(recorrencia.periodicidade)}
          />
        </Cartao>
      ) : (
        <SeletorDePessoas
          modo="unico"
          rotulo={TEXTOS.campoPessoa}
          consulta={pessoas}
          selecionado={pessoaId}
          aoMudar={definirPessoaId}
          erros={campos.devedor_id}
          testIDPrefixo="recorrencia-pessoa"
          emCartao
        />
      )}

      <CampoDeEscolha
        titulo={TEXTOS.campoCategoria}
        opcoes={categorias.data ?? []}
        escolhido={valores.categoriaId}
        aoEscolher={(id) => mudar('categoriaId', id)}
        dica={TEXTOS.escolhaACategoria}
        erros={campos.categoria_id}
        prefixo="recorrencia-categoria"
        emCartao
      >
        <EstadoDaLista consulta={categorias} />
      </CampoDeEscolha>

      <Secao titulo={TEXTOS.dadosDaCobranca}>
        <Campo
          rotulo={TEXTOS.campoDescricao}
          valor={valores.descricao}
          aoMudar={(texto) => mudar('descricao', texto)}
          maxLength={200}
          erros={campos.descricao}
          testID="recorrencia-descricao"
        />
        <Campo
          rotulo={TEXTOS.campoValorReais}
          valor={valores.valor}
          aoMudar={(texto) => mudar('valor', texto)}
          keyboardType="decimal-pad"
          erros={campos.valor}
          testID="recorrencia-valor"
        />
      </Secao>

      {!recorrencia && (
        <CampoDeEscolha
          titulo={TEXTOS.campoPeriodicidade}
          opcoes={PERIODICIDADES.map((opcao) => ({ id: opcao, nome: textoDaPeriodicidade(opcao) }))}
          escolhido={periodicidade}
          aoEscolher={mudarPeriodicidade}
          erros={campos.periodicidade}
          prefixo="recorrencia-periodicidade"
          emCartao
        />
      )}

      <Secao titulo={TEXTOS.campoVencimento}>
        {semanal ? (
          <CampoDeEscolha
            titulo={TEXTOS.campoDiaDoVencimento}
            informacao={TEXTOS.explicacoes.campos.diaDoVencimento}
            opcoes={DIAS_DA_SEMANA}
            escolhido={valores.dia}
            aoEscolher={(dia) => mudar('dia', dia)}
            dica={TEXTOS.escolhaODiaDaSemana}
            erros={campos.dia_vencimento}
            prefixo="recorrencia-dia"
          />
        ) : (
          <Campo
            rotulo={TEXTOS.campoDiaDoVencimento}
            informacao={TEXTOS.explicacoes.campos.diaDoVencimento}
            valor={valores.dia}
            aoMudar={(texto) => mudar('dia', texto)}
            keyboardType="number-pad"
            erros={campos.dia_vencimento}
            testID="recorrencia-dia"
          />
        )}
        {anual && (
          <Campo
            rotulo={TEXTOS.campoMesDoVencimento}
            valor={valores.mes}
            aoMudar={(texto) => mudar('mes', texto)}
            keyboardType="number-pad"
            erros={campos.mes_vencimento}
            testID="recorrencia-mes"
          />
        )}
        <Campo
          rotulo={TEXTOS.campoAntecedencia}
          informacao={TEXTOS.explicacoes.campos.antecedencia}
          valor={valores.antecedencia}
          aoMudar={(texto) => mudar('antecedencia', texto)}
          keyboardType="number-pad"
          erros={campos.antecedencia_dias}
          testID="recorrencia-antecedencia"
        />
        <Campo
          rotulo={TEXTOS.campoLimiteInadimplencia}
          informacao={TEXTOS.explicacoes.campos.limiteDeInadimplencia}
          valor={valores.limite}
          aoMudar={(texto) => mudar('limite', texto)}
          keyboardType="number-pad"
          erros={campos.limite_de_inadimplencia}
          testID="recorrencia-limite"
        />
      </Secao>

      <CampoDeEscolha
        titulo={TEXTOS.campoChavePix}
        opcoes={[
          { id: null, nome: TEXTOS.chavePadraoDoClube, testID: 'recorrencia-chave-padrao' },
          ...(chavesPix.data ?? []).map(({ id, chave, nome_recebedor, cidade }) => ({
            id,
            nome: TEXTOS.chavePixResumo(chave, nome_recebedor, cidade),
          })),
        ]}
        escolhido={valores.chavePixId}
        aoEscolher={(id) => mudar('chavePixId', id)}
        erros={campos.chave_pix_id}
        prefixo="recorrencia-chave"
        emCartao
      >
        <EstadoDaLista consulta={chavesPix} />
      </CampoDeEscolha>

      {!recorrencia && (
        <Cartao>
          <CampoDeData
            rotulo={TEXTOS.campoAPartirDe}
            informacao={TEXTOS.explicacoes.campos.aPartirDe}
            valor={aPartirDe}
            aoMudar={definirAPartirDe}
            erros={campos.a_partir_de}
            opcional
            testID="recorrencia-a-partir-de"
          />
        </Cartao>
      )}

      {erroEnvio !== null && <Texto variante="erro">{mensagemDoErro(erroEnvio)}</Texto>}

      <Botao
        rotulo={recorrencia ? TEXTOS.salvarAlteracoes : TEXTOS.criarRecorrencia}
        aoTocar={() => void travar(enviar)}
        desabilitado={!conectado || enviando || !completo}
        testID="recorrencia-enviar"
      />
    </ScrollView>
  )
}

const estilos = StyleSheet.create({
  conteudo: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 14 },
})
