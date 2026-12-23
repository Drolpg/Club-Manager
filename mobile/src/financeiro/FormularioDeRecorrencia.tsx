import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { useTravaDeEnvio } from '@/envio/useTravaDeEnvio'
import { dataOpcionalParaApi } from '@/formatos/data'
import { valorParaApi, valorParaEdicao } from '@/formatos/dinheiro'
import { useConectado } from '@/rede/conexao'
import { errosPorCampo, mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Campo, ItemDeEscolha, Linha, Texto } from '@/ui'

import { useCriarRecorrencia, useEditarRecorrencia } from './comandos'
import {
  useCategoriasEntrada,
  useChavesPix,
  usePessoasEscolha,
  type ItemDeRecorrencia,
} from './consultas'
import { EstadoDaLista } from './EstadoDaLista'
import { textoDaPeriodicidade } from './rotulos'
import { SeletorDePessoas } from './SeletorDePessoas'

type Periodicidade = 'MENSAL' | 'SEMANAL' | 'ANUAL'

const PERIODICIDADES: Periodicidade[] = ['MENSAL', 'SEMANAL', 'ANUAL']

// Número inteiro digitado. Vazio usa o padrão; o que não for número vai como -1 e a API devolve o erro do
// campo, sem a regra repetida no app.
function inteiroDigitado(texto: string, padrao: number): number {
  const limpo = texto.trim()
  if (!limpo) return padrao
  return /^\d+$/.test(limpo) ? parseInt(limpo, 10) : -1
}

function ErrosDoCampo({ erros }: { erros: string[] | undefined }) {
  return (
    <>
      {(erros ?? []).map((erro) => (
        <Texto key={erro} variante="erro">
          {erro}
        </Texto>
      ))}
    </>
  )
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
  const [valores, definirValores] = useState<Valores>(() =>
    recorrencia ? valoresDa(recorrencia) : VALORES_INICIAIS,
  )
  const [aviso, definirAviso] = useState<string | null>(null)
  const [erroEnvio, definirErroEnvio] = useState<unknown>(null)
  const travar = useTravaDeEnvio()
  const campos = errosPorCampo(erroEnvio)
  const anual = (recorrencia?.periodicidade ?? periodicidade) === 'ANUAL'

  function mudar<Campo extends keyof Valores>(campo: Campo, valor: Valores[Campo]) {
    definirValores((atuais) => ({ ...atuais, [campo]: valor }))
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
    <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
      {aviso && <Texto variante="forte">{aviso}</Texto>}

      {recorrencia ? (
        <View style={estilos.grupo}>
          <Linha rotulo={TEXTOS.campoPessoa} valor={recorrencia.devedor.nome} />
          <Linha
            rotulo={TEXTOS.campoPeriodicidade}
            valor={textoDaPeriodicidade(recorrencia.periodicidade)}
          />
        </View>
      ) : (
        <SeletorDePessoas
          modo="unico"
          rotulo={TEXTOS.campoPessoa}
          consulta={pessoas}
          selecionado={pessoaId}
          aoMudar={definirPessoaId}
          erros={campos.devedor_id}
          testIDPrefixo="recorrencia-pessoa"
        />
      )}

      <View style={estilos.grupo}>
        <Texto variante="forte">{TEXTOS.campoCategoria}</Texto>
        {categorias.data && !valores.categoriaId && (
          <Texto variante="suave">{TEXTOS.escolhaACategoria}</Texto>
        )}
        <EstadoDaLista consulta={categorias} />
        {(categorias.data ?? []).map((categoria) => (
          <ItemDeEscolha
            key={categoria.id}
            rotulo={categoria.nome}
            escolhido={valores.categoriaId === categoria.id}
            aoEscolher={() => mudar('categoriaId', categoria.id)}
            testID={`recorrencia-categoria-${categoria.id}`}
          />
        ))}
        <ErrosDoCampo erros={campos.categoria_id} />
      </View>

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

      {!recorrencia && (
        <View style={estilos.grupo}>
          <Texto variante="forte">{TEXTOS.campoPeriodicidade}</Texto>
          {PERIODICIDADES.map((opcao) => (
            <ItemDeEscolha
              key={opcao}
              rotulo={textoDaPeriodicidade(opcao)}
              escolhido={periodicidade === opcao}
              aoEscolher={() => definirPeriodicidade(opcao)}
              testID={`recorrencia-periodicidade-${opcao}`}
            />
          ))}
          <ErrosDoCampo erros={campos.periodicidade} />
        </View>
      )}

      <Campo
        rotulo={TEXTOS.campoDiaDoVencimento}
        valor={valores.dia}
        aoMudar={(texto) => mudar('dia', texto)}
        keyboardType="number-pad"
        erros={campos.dia_vencimento}
        testID="recorrencia-dia"
      />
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
        valor={valores.antecedencia}
        aoMudar={(texto) => mudar('antecedencia', texto)}
        keyboardType="number-pad"
        erros={campos.antecedencia_dias}
        testID="recorrencia-antecedencia"
      />
      <Campo
        rotulo={TEXTOS.campoLimiteInadimplencia}
        valor={valores.limite}
        aoMudar={(texto) => mudar('limite', texto)}
        keyboardType="number-pad"
        erros={campos.limite_de_inadimplencia}
        testID="recorrencia-limite"
      />

      <View style={estilos.grupo}>
        <Texto variante="forte">{TEXTOS.campoChavePix}</Texto>
        <ItemDeEscolha
          rotulo={TEXTOS.chavePadraoDoClube}
          escolhido={valores.chavePixId === null}
          aoEscolher={() => mudar('chavePixId', null)}
          testID="recorrencia-chave-padrao"
        />
        <EstadoDaLista consulta={chavesPix} />
        {(chavesPix.data ?? []).map((chave) => (
          <ItemDeEscolha
            key={chave.id}
            rotulo={TEXTOS.chavePixResumo(chave.chave, chave.nome_recebedor, chave.cidade)}
            escolhido={valores.chavePixId === chave.id}
            aoEscolher={() => mudar('chavePixId', chave.id)}
            testID={`recorrencia-chave-${chave.id}`}
          />
        ))}
        <ErrosDoCampo erros={campos.chave_pix_id} />
      </View>

      {!recorrencia && (
        <Campo
          rotulo={TEXTOS.campoAPartirDe}
          valor={aPartirDe}
          aoMudar={definirAPartirDe}
          keyboardType="numbers-and-punctuation"
          placeholder={TEXTOS.dicaData}
          erros={campos.a_partir_de}
          testID="recorrencia-a-partir-de"
        />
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
  conteudo: { padding: 16, gap: 16, paddingBottom: 32 },
  grupo: { gap: 6 },
})
