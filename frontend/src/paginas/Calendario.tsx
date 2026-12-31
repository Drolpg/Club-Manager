import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { eventos, type EventoNoCalendario } from '../api/eventos'
import { FalhaComNovaTentativa, Pagina } from '../componentes'
import { mensagemDosErros } from '../mensagens'
import { useErroDaLista } from '../useErroDaLista'
import { lerFiltros, useFiltroDaUrl } from '../useFiltroDaUrl'
import { Botao, EstadoVazio, IconeSetaDireita, IconeSetaEsquerda, SeloDeSituacao } from '../ui'

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]
const DIAS_DA_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

interface Mes {
  ano: number
  mes: number // 0 a 11
}

function chave({ ano, mes }: Mes): string {
  return `${ano}-${String(mes + 1).padStart(2, '0')}`
}

function deslocar({ ano, mes }: Mes, quanto: number): Mes {
  const data = new Date(ano, mes + quanto, 1)
  return { ano: data.getFullYear(), mes: data.getMonth() }
}

/** A data e a hora vêm da API no fuso do clube ("2026-12-12T19:30:00-03:00"): o site só recorta o texto. */
function diaDe(inicio: string): number {
  return Number(inicio.slice(8, 10))
}

function horaDe(inicio: string): string {
  return inicio.slice(11, 16)
}

/** A grade do mês com os eventos publicados e realizados; clicar no card abre o detalhe. */
export function Calendario() {
  const [hoje] = useState(() => new Date())
  // Sem mês no endereço, o corrente.
  const [filtro, definirFiltro] = useFiltroDaUrl((parametros) => lerFiltros(parametros).mes('mes'))
  const noMes = filtro.mes ?? chave({ ano: hoje.getFullYear(), mes: hoje.getMonth() })
  const mes: Mes = { ano: Number(noMes.slice(0, 4)), mes: Number(noMes.slice(5)) - 1 }
  const [lidos, definirLidos] = useState<{ mes: string; itens: EventoNoCalendario[] } | null>(null)
  // Os eventos do mês anterior não aparecem na grade do novo.
  const itens = lidos?.mes === noMes ? lidos.itens : null
  const { erro, definirErro, tentativa, tentarDeNovo } = useErroDaLista()

  useEffect(() => {
    let vivo = true
    eventos
      .calendario(noMes)
      .then((dados) => {
        if (!vivo) return
        definirLidos({ mes: noMes, itens: dados })
        definirErro(null)
      })
      .catch((e: unknown) => vivo && definirErro(e))
    return () => {
      vivo = false
      definirErro(null)
    }
  }, [noMes, tentativa, definirErro])

  function mudarMes(quanto: number) {
    definirFiltro({ mes: chave(deslocar(mes, quanto)) })
  }

  const diasNoMes = new Date(mes.ano, mes.mes + 1, 0).getDate()
  const primeiroDiaDaSemana = new Date(mes.ano, mes.mes, 1).getDay()
  const vazios = Array.from({ length: primeiroDiaDaSemana }, (_, i) => `vazio-${i}`)
  const dias = Array.from({ length: diasNoMes }, (_, i) => i + 1)

  return (
    <Pagina titulo="Calendário de eventos">
      <div className="navegacao-do-mes largura-do-calendario">
        <Botao type="button" tamanho="pequeno" onClick={() => mudarMes(-1)}>
          <IconeSetaEsquerda /> Mês anterior
        </Botao>
        <h2>
          {MESES[mes.mes]} de {mes.ano}
        </h2>
        <Botao type="button" tamanho="pequeno" onClick={() => mudarMes(1)}>
          Próximo mês <IconeSetaDireita />
        </Botao>
      </div>
      <FalhaComNovaTentativa aoTentar={tentarDeNovo}>{mensagemDosErros(erro)}</FalhaComNovaTentativa>
      {itens === null && !erro && <p>Carregando…</p>}
      {itens?.length === 0 && (
        <EstadoVazio>
          <p>Nenhum evento neste mês.</p>
          <p className="ajuda">Veja outro mês pelos botões acima. Só aparecem os eventos já publicados.</p>
        </EstadoVazio>
      )}
      {/* A grade aparece sempre, também vazia ou carregando: o tamanho e os botões não mudam de lugar. */}
      <div
        className="calendario largura-do-calendario"
        role="grid"
        aria-label={`${MESES[mes.mes]} de ${mes.ano}`}
      >
        {DIAS_DA_SEMANA.map((dia) => (
          <div key={dia} className="calendario-cabecalho" role="columnheader">
            {dia}
          </div>
        ))}
        {vazios.map((id) => (
          <div key={id} className="calendario-dia vazio" />
        ))}
        {dias.map((dia) => {
          const doDia = (itens ?? []).filter((item) => diaDe(item.inicio) === dia)
          const ehHoje =
            mes.ano === hoje.getFullYear() && mes.mes === hoje.getMonth() && dia === hoje.getDate()
          const diaDaSemana = new Date(mes.ano, mes.mes, dia).getDay()
          const classes = [
            'calendario-dia',
            ehHoje ? 'hoje' : '',
            doDia.length > 0 ? 'com-evento' : '',
          ]
            .filter(Boolean)
            .join(' ')
          const dataExtenso = `${DIAS_DA_SEMANA[diaDaSemana]}, ${String(dia).padStart(2, '0')}/${String(
            mes.mes + 1,
          ).padStart(2, '0')}/${mes.ano}`
          return (
            <div key={dia} className={classes} role="gridcell">
              <span className="calendario-numero">{dia}</span>
              <div className="calendario-dia-extenso">
                <span>{dataExtenso}</span>
                {ehHoje && <SeloDeSituacao tom="marca">Hoje</SeloDeSituacao>}
              </div>
              {doDia.map((item) => (
                <Link key={item.id} to={`/eventos/${item.id}`} className="cartao-de-evento">
                  <strong>{item.titulo}</strong>
                  <span>
                    {horaDe(item.inicio)}&nbsp;· {item.local}
                  </span>
                  <span>{item.categoria_nome}</span>
                  {item.situacao === 'REALIZADO' && (
                    <SeloDeSituacao tom="ok">Realizado</SeloDeSituacao>
                  )}
                </Link>
              ))}
            </div>
          )
        })}
      </div>
    </Pagina>
  )
}
