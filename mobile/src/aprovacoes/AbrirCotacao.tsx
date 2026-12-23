import { useMutation, useQueryClient } from '@tanstack/react-query'

import { ErroDaApi } from '@/api/erros'
import { useApi } from '@/api/ProvedorDaApi'
import { abrirAnexo, SemVisualizador, vezDosAnexos } from '@/arquivos/anexos'
import { nomeLegivelDoAnexo } from '@/arquivos/nomeLegivel'
import { useConectado } from '@/rede/conexao'
import { mensagemDoErro, TEXTOS } from '@/textos'
import { Botao, Texto } from '@/ui'

import { aoRecusarAcesso, baixarCotacao } from './consultas'

function textoDaFalha(erro: unknown): string {
  if (erro instanceof SemVisualizador) return TEXTOS.semVisualizador
  if (erro instanceof ErroDaApi) return mensagemDoErro(erro)
  return TEXTOS.naoAbriuArquivo
}

// A cotação é baixada para o cache privado e aberta pelo visualizador do sistema (ADR-025).
export function AbrirCotacao({ id, nome }: { id: string; nome: string }) {
  const api = useApi()
  const cliente = useQueryClient()
  const conectado = useConectado()
  const abrir = useMutation({
    mutationFn: async () => {
      // Guardada antes do pedido: se a sessão acabar no meio, o arquivo não é aberto (ADR-025).
      const vez = vezDosAnexos()
      const { bytes, tipo } = await baixarCotacao(api, id)
      await abrirAnexo(bytes, tipo, vez)
    },
    onError: (erro) => aoRecusarAcesso(cliente, erro),
  })
  const visivel = nomeLegivelDoAnexo(nome)
  return (
    <>
      <Botao
        rotulo={visivel ? TEXTOS.abrirCotacaoComNome(visivel) : TEXTOS.abrirCotacao}
        variante="secundario"
        aoTocar={() => abrir.mutate()}
        desabilitado={!conectado || abrir.isPending}
        testID="abrir-cotacao"
      />
      {abrir.isPending && <Texto variante="suave">{TEXTOS.abrindoArquivo}</Texto>}
      {abrir.isError && <Texto variante="erro">{textoDaFalha(abrir.error)}</Texto>}
    </>
  )
}
