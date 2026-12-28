import { Fragment, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router'
import { CadastroPorConvite, Entrar, RecuperarSenha, RedefinirSenha, VerificarEmail } from './paginas/Acesso'
import { Moldura } from './Moldura'
import { Convites, Usuarios } from './paginas/Admin'
import { Aplicativo } from './paginas/Aplicativo'
import { DetalheDeSolicitacao, FilaDePendencias, ListaDeSolicitacoes } from './paginas/Aprovacoes'
import { MotivosDeDecisao } from './paginas/Motivos'
import { CargosESetores, Permissoes, UsuarioDetalhe } from './paginas/Permissoes'
import { Calendario } from './paginas/Calendario'
import { CategoriasDeEvento } from './paginas/CategoriasDeEvento'
import { Cobrancas } from './paginas/Cobrancas'
import { ConfiguracaoFinanceira } from './paginas/ConfiguracaoFinanceira'
import { ConfirmarEmail } from './paginas/ConfirmarEmail'
import { DetalheDaCobranca } from './paginas/DetalheDaCobranca'
import { DetalheDaSaida } from './paginas/DetalheDaSaida'
import { Dashboard } from './paginas/Dashboard'
import { DetalheDaEntrada } from './paginas/DetalheDaEntrada'
import { Lancamentos } from './paginas/Lancamentos'
import { CategoriasDeDocumento } from './paginas/CategoriasDeDocumento'
import { DetalheDoComunicado } from './paginas/DetalheDoComunicado'
import { DetalheDoDocumento } from './paginas/DetalheDoDocumento'
import { DetalheDoEvento } from './paginas/DetalheDoEvento'
import { Despublicados } from './paginas/Despublicados'
import { Entradas } from './paginas/Entradas'
import { EstilosDoClube } from './paginas/EstilosDoClube'
import { Documentos } from './paginas/Documentos'
import { Feed } from './paginas/Feed'
import { FormularioDeComunicado } from './paginas/FormularioDeComunicado'
import { FormularioDeEvento } from './paginas/FormularioDeEvento'
import { HistoricoDeEventos } from './paginas/HistoricoDeEventos'
import { Marca } from './paginas/Marca'
import { MinhasCobrancas } from './paginas/MinhasCobrancas'
import { NovaSolicitacaoDeGasto } from './paginas/NovaSolicitacaoDeGasto'
import { Perfil } from './paginas/Perfil'
import { Relatorios } from './paginas/Relatorios'
import { Preferencias } from './paginas/Preferencias'
import { Privacidade } from './paginas/Privacidade'
import { RecorrenciasESuspensoes } from './paginas/RecorrenciasESuspensoes'
import { Saidas } from './paginas/Saidas'
import { VersoesDoAplicativo } from './paginas/VersoesDoAplicativo'
import { FalhaComNovaTentativa, Pagina } from './componentes'
import { ProvedorDeMarca, useMarca } from './marca'
import { mensagemDoErro } from './mensagens'
import { ProvedorDeSessao, useSessao } from './sessao'
import { CONVITES_GERENCIAR, MARCA_GERENCIAR, temPermissao, useMinhas } from './useMinhas'

/** Quem não entrou vai à tela de entrar, que o traz de volta a este endereço. Quem saiu começa do Início. */
function ParaEntrar() {
  const { saiu } = useSessao()
  const { pathname, search, hash } = useLocation()
  return <Navigate to="/entrar" replace state={saiu ? null : { destino: pathname + search + hash }} />
}

/** A pergunta à API que ficou sem resposta. Não diz que a pessoa saiu, nem mostra dado de ninguém. */
function SemResposta({ falha, aoTentar }: { falha: unknown; aoTentar: () => void }) {
  const { lida, lerDeNovo } = useMarca()
  // A mesma queda pode ter levado a leitura da marca, que ninguém mais repetiria fora da tela dela.
  function tentar() {
    if (!lida) lerDeNovo()
    aoTentar()
  }
  return (
    <Pagina titulo="Não foi possível abrir esta página">
      <FalhaComNovaTentativa aoTentar={tentar}>{mensagemDoErro(falha)}</FalhaComNovaTentativa>
    </Pagina>
  )
}

/** Enquanto não se sabe quem está na página. */
function EsperaDaSessao() {
  const { falhaDaConsulta, consultarDeNovo } = useSessao()
  if (falhaDaConsulta) return <SemResposta falha={falhaDaConsulta} aoTentar={consultarDeNovo} />
  return <p className="pagina">Carregando…</p>
}

// O site só decide o que mostrar. Quem pode o quê é sempre conferido pela API (RNF-01).
function Protegida({ soAdmin = false, children }: { soAdmin?: boolean; children: ReactNode }) {
  const { usuario } = useSessao()
  if (usuario === undefined) return <EsperaDaSessao />
  if (usuario === null) return <ParaEntrar />
  if (soAdmin && !usuario.admin) return <Navigate to="/" replace />
  return children
}

// Do admin e de quem tem a permissão, como convites e identidade visual. A API confere de novo a cada chamada
// das telas.
function ProtegidaPorPermissao({ permissao, children }: { permissao: string; children: ReactNode }) {
  const { usuario } = useSessao()
  const { detalhe, carregando, erro, tentarDeNovo } = useMinhas(!!usuario && !usuario.admin)
  if (usuario === undefined) return <EsperaDaSessao />
  if (usuario === null) return <ParaEntrar />
  if (carregando) return <p className="pagina">Carregando…</p>
  // Sem a resposta, não se sabe se a pessoa pode: mandá-la ao Início diria que não.
  if (!detalhe && erro) return <SemResposta falha={erro} aoTentar={tentarDeNovo} />
  if (!usuario.admin && !temPermissao(detalhe, permissao)) return <Navigate to="/" replace />
  return children
}

// Solicitações são lidas pelo admin e por quem tem cargo (regra 18). A API confere de novo a cada chamada.
function ProtegidaDeGestao({ children }: { children: ReactNode }) {
  const { usuario } = useSessao()
  if (usuario === undefined) return <EsperaDaSessao />
  if (usuario === null) return <ParaEntrar />
  if (!usuario.admin && !usuario.tem_cargo) return <Navigate to="/" replace />
  return children
}

// Ir de um item a outro pela mesma rota (pelo sino, por exemplo) monta a tela de novo: sem isso, o formulário
// aberto no primeiro item passaria para o segundo.
function PorId({ children }: { children: ReactNode }) {
  const { id } = useParams()
  return <Fragment key={id}>{children}</Fragment>
}

/** Outra pessoa, outra moldura: filtro, lugar nas listas e formulário de quem estava antes não ficam. */
function MolduraDaPessoa() {
  const { usuario } = useSessao()
  return <Moldura key={usuario?.id} />
}

function App() {
  return (
    <ProvedorDeMarca>
      <ProvedorDeSessao>
        <Routes>
        <Route path="/entrar" element={<Entrar />} />
        <Route path="/convite/:token" element={<CadastroPorConvite />} />
        <Route path="/verificar/:token" element={<VerificarEmail />} />
        <Route path="/recuperar-senha" element={<RecuperarSenha />} />
        <Route path="/redefinir-senha/:token" element={<RedefinirSenha />} />
        {/* Com ou sem o token, é a mesma tela: ela o tira do endereço sem perder o resultado. */}
        <Route path="/confirmar-email/:token?" element={<ConfirmarEmail />} />
        <Route path="/privacidade" element={<Privacidade />} />
        <Route element={<MolduraDaPessoa />}>
          <Route
            path="/"
            element={
              <Protegida>
                <Dashboard />
              </Protegida>
            }
          />
          <Route
            path="/admin/convites"
            element={
              <ProtegidaPorPermissao permissao={CONVITES_GERENCIAR}>
                <Convites />
              </ProtegidaPorPermissao>
            }
          />
          <Route
            path="/admin/usuarios"
            element={
              <Protegida soAdmin>
                <Usuarios />
              </Protegida>
            }
          />
          <Route
            path="/admin/usuarios/:id"
            element={
              <Protegida soAdmin>
                <PorId>
                  <UsuarioDetalhe />
                </PorId>
              </Protegida>
            }
          />
          <Route
            path="/admin/cargos"
            element={
              <Protegida soAdmin>
                <CargosESetores key="cargos" tipo="cargos" />
              </Protegida>
            }
          />
          <Route
            path="/admin/setores"
            element={
              <Protegida soAdmin>
                <CargosESetores key="setores" tipo="setores" />
              </Protegida>
            }
          />
          <Route
            path="/admin/permissoes"
            element={
              <Protegida soAdmin>
                <Permissoes />
              </Protegida>
            }
          />
          <Route
            path="/solicitacoes"
            element={
              <ProtegidaDeGestao>
                <ListaDeSolicitacoes />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/solicitacoes/:id"
            element={
              <ProtegidaDeGestao>
                <PorId>
                  <DetalheDeSolicitacao />
                </PorId>
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/fila"
            element={
              <ProtegidaDeGestao>
                <FilaDePendencias />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/admin/motivos"
            element={
              <Protegida soAdmin>
                <MotivosDeDecisao />
              </Protegida>
            }
          />
          <Route
            path="/perfil"
            element={
              <Protegida>
                <Perfil />
              </Protegida>
            }
          />
          <Route
            path="/relatorios"
            element={
              <Protegida>
                <Relatorios />
              </Protegida>
            }
          />
          <Route
            path="/admin/usuarios/:id/perfil"
            element={
              <Protegida soAdmin>
                <PorId>
                  <Perfil />
                </PorId>
              </Protegida>
            }
          />
          <Route
            path="/preferencias"
            element={
              <Protegida>
                <Preferencias />
              </Protegida>
            }
          />
          <Route
            path="/minhas-cobrancas"
            element={
              <Protegida>
                <MinhasCobrancas />
              </Protegida>
            }
          />
          <Route
            path="/cobrancas"
            element={
              <ProtegidaDeGestao>
                <Cobrancas />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/cobrancas/:id"
            element={
              <Protegida>
                <PorId>
                  <DetalheDaCobranca />
                </PorId>
              </Protegida>
            }
          />
          <Route
            path="/recorrencias"
            element={
              <ProtegidaDeGestao>
                <RecorrenciasESuspensoes />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/entradas"
            element={
              <ProtegidaDeGestao>
                <Entradas />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/entradas/:id"
            element={
              <ProtegidaDeGestao>
                <PorId>
                  <DetalheDaEntrada />
                </PorId>
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/lancamentos"
            element={
              <ProtegidaDeGestao>
                <Lancamentos />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/gastos/novo"
            element={
              <ProtegidaDeGestao>
                <NovaSolicitacaoDeGasto />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/saidas"
            element={
              <ProtegidaDeGestao>
                <Saidas />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/saidas/:id"
            element={
              <ProtegidaDeGestao>
                <PorId>
                  <DetalheDaSaida />
                </PorId>
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/configuracao/financeiro"
            element={
              <Protegida soAdmin>
                <ConfiguracaoFinanceira />
              </Protegida>
            }
          />
          <Route
            path="/eventos"
            element={
              <ProtegidaDeGestao>
                <Calendario />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/eventos/historico"
            element={
              <ProtegidaDeGestao>
                <HistoricoDeEventos />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/eventos/novo"
            element={
              <ProtegidaDeGestao>
                <FormularioDeEvento />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/eventos/:id"
            element={
              <ProtegidaDeGestao>
                <PorId>
                  <DetalheDoEvento />
                </PorId>
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/eventos/:id/editar"
            element={
              <ProtegidaDeGestao>
                <PorId>
                  <FormularioDeEvento />
                </PorId>
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/feed"
            element={
              <ProtegidaDeGestao>
                <Feed />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/feed/novo"
            element={
              <ProtegidaDeGestao>
                <FormularioDeComunicado />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/feed/despublicados"
            element={
              <ProtegidaDeGestao>
                <Despublicados />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/feed/:id"
            element={
              <ProtegidaDeGestao>
                <PorId>
                  <DetalheDoComunicado />
                </PorId>
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/feed/:id/editar"
            element={
              <ProtegidaDeGestao>
                <PorId>
                  <FormularioDeComunicado />
                </PorId>
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/documentos"
            element={
              <ProtegidaDeGestao>
                <Documentos />
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/documentos/:id"
            element={
              <ProtegidaDeGestao>
                <PorId>
                  <DetalheDoDocumento />
                </PorId>
              </ProtegidaDeGestao>
            }
          />
          <Route
            path="/admin/categorias-de-documento"
            element={
              <Protegida soAdmin>
                <CategoriasDeDocumento />
              </Protegida>
            }
          />
          <Route
            path="/admin/categorias-de-evento"
            element={
              <Protegida soAdmin>
                <CategoriasDeEvento />
              </Protegida>
            }
          />
          <Route
            path="/admin/marca"
            element={
              <ProtegidaPorPermissao permissao={MARCA_GERENCIAR}>
                <Marca />
              </ProtegidaPorPermissao>
            }
          />
          <Route
            path="/admin/marca/estilos"
            element={
              <ProtegidaPorPermissao permissao={MARCA_GERENCIAR}>
                <EstilosDoClube />
              </ProtegidaPorPermissao>
            }
          />
          <Route
            path="/aplicativo"
            element={
              <Protegida>
                <Aplicativo />
              </Protegida>
            }
          />
          <Route
            path="/admin/aplicativo"
            element={
              <Protegida soAdmin>
                <VersoesDoAplicativo />
              </Protegida>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </ProvedorDeSessao>
    </ProvedorDeMarca>
  )
}

export default App
