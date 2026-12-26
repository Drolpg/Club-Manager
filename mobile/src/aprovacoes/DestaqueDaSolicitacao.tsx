import { reais } from '@/formatos/dinheiro'
import { diaCurto } from '@/notificacoes/caixa'
import { TEXTOS } from '@/textos'
import { DestaqueDoDetalhe } from '@/ui'

import type { Detalhe, Versao } from './consultas'
import { textoDaSituacao, tomDaSituacao } from './rotulos'

// O que se decide, num olhar: a situação, o pedido, o valor da versão atual e quem pediu.
export function DestaqueDaSolicitacao({ dados, versao }: { dados: Detalhe; versao: Versao | undefined }) {
  return (
    <DestaqueDoDetalhe
      testID="cabecalho-da-solicitacao"
      selos={[
        {
          texto: textoDaSituacao(dados.situacao),
          tom: tomDaSituacao(dados.situacao),
          testID: 'situacao-da-solicitacao',
        },
      ]}
      titulo={versao?.resumo ?? TEXTOS.solicitacaoTitulo}
      valor={dados.tem_valor && versao && versao.valor !== null ? reais(versao.valor) : undefined}
      detalhes={[
        TEXTOS.pedidoPor(dados.tipo_nome, dados.solicitante.nome, diaCurto(dados.criada_em)),
        ...(dados.aprovador_indicado ? [TEXTOS.aprovadorIndicado(dados.aprovador_indicado.nome)] : []),
      ]}
    />
  )
}
