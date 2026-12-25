import { useLocation, useNavigate } from 'react-router'

const SEM_VOLTA = { semVolta: true }

/** Se há uma tela do site antes desta. Quem abre o endereço direto, ou numa aba nova, não tem para onde voltar. */
export function useTemVolta(): boolean {
  const { key, state } = useLocation()
  // "default" é a chave da primeira tela aberta.
  return key !== 'default' && !(state as Partial<typeof SEM_VOLTA> | null)?.semVolta
}

/**
 * Sai de um formulário para o item salvo sem deixar o formulário no histórico: "Voltar", no item, leva a antes dele.
 * A edição é aberta a partir do item, então basta voltar a ele.
 */
export function useSairDoFormulario() {
  const navegar = useNavigate()
  const temVolta = useTemVolta()
  return (item: string, editando = false) => {
    if (editando && temVolta) void navegar(-1)
    else void navegar(item, { replace: true, state: temVolta ? null : SEM_VOLTA })
  }
}
