import { useLocation, useNavigate } from 'react-router'

/**
 * Se há uma tela do site antes desta. Quem abre o endereço direto, ou numa aba nova, não tem para onde
 * voltar. Vale a posição que o roteador guarda no histórico: trocar o endereço sem empilhar, como fazem os
 * filtros e o item do menu da própria tela, não a muda.
 */
export function useTemVolta(): boolean {
  // Refaz a conta a cada navegação.
  useLocation()
  return ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0
}

/**
 * Sai de um formulário para o item salvo sem deixar o formulário no histórico: "Voltar", no item, leva a
 * antes dele. A edição é aberta a partir do item, então basta voltar a ele.
 */
export function useSairDoFormulario() {
  const navegar = useNavigate()
  const temVolta = useTemVolta()
  return (item: string, editando = false) => {
    if (editando && temVolta) void navegar(-1)
    else void navegar(item, { replace: true })
  }
}
