// O cadastro de quem ainda não verificou o e-mail (RF-206 e RF-207): até quando vale, o reenvio do link e a
// exclusão. Os botões são os que a API traz.
import type { QueryKey } from '@tanstack/react-query'

import { TEXTOS } from '@/textos'
import type { AcaoDaBarra } from '@/ui'

import { dataEHora } from './datas'
import { confirmar, confirmarSimples } from './envio'
import { chaveDoHistorico } from './Historico'
import { CHAVE_DOS_USUARIOS, useComandosDeUsuario, type Usuario } from './usuarios'

const REENVIAR = 'reenviar_verificacao'
const EXCLUIR = 'excluir_cadastro'

interface Opcoes {
  usuario: Usuario
  enviar: (comando: () => Promise<void>, recarregar: readonly QueryKey[]) => Promise<void>
  bloqueado: boolean
  /** Antes de cada envio, para o aviso da ação anterior sair da tela. */
  antes: () => void
  aoReenviar: (texto: string) => void
  aoExcluir: () => void
}

export function usePendente({ usuario, enviar, bloqueado, antes, aoReenviar, aoExcluir }: Opcoes) {
  const textos = TEXTOS.administracao.cadastroPendente
  const comandos = useComandosDeUsuario(usuario.id)
  const podeReenviar = usuario.acoes.includes(REENVIAR)
  const podeExcluir = usuario.acoes.includes(EXCLUIR)
  const ate = usuario.verificar_ate ? dataEHora(usuario.verificar_ate) : null

  function reenviar() {
    antes()
    void enviar(async () => {
      await comandos.reenviar_verificacao()
      aoReenviar(textos.reenviado(usuario.email))
    }, [CHAVE_DOS_USUARIOS, chaveDoHistorico(usuario.id)])
  }

  function excluir() {
    antes()
    void enviar(async () => {
      await comandos.excluir_cadastro()
      aoExcluir()
    }, [CHAVE_DOS_USUARIOS])
  }

  const botoes: AcaoDaBarra[] = []
  if (podeReenviar) {
    botoes.push({
      acao: REENVIAR,
      rotulo: textos.reenviar,
      variante: 'principal',
      // Só repete um e-mail que a própria pessoa pode pedir: não pede a confirmação do aparelho.
      aoTocar: () =>
        confirmarSimples(
          textos.reenviar,
          textos.confirmarReenvio(usuario.nome, usuario.email, ate ?? ''),
          reenviar,
        ),
      desabilitado: bloqueado,
      testID: `usuario-${REENVIAR}`,
    })
  }
  if (podeExcluir) {
    botoes.push({
      acao: EXCLUIR,
      rotulo: textos.excluir,
      variante: 'perigo',
      aoTocar: () => confirmar(textos.excluir, textos.confirmarExclusao(usuario.nome), excluir),
      desabilitado: bloqueado,
      testID: `usuario-${EXCLUIR}`,
    })
  }

  return {
    botoes,
    // Vencido o prazo, a API deixa de oferecer o reenvio.
    prazo: podeExcluir && !podeReenviar ? textos.prazoVencido : ate,
    recusas: {
      ...(podeReenviar && textos.recusasDoReenvio),
      ...(podeExcluir && { NOT_FOUND: textos.jaSaiu }),
    },
  }
}
