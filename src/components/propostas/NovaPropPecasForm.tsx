"use client";

// Assistente de nova proposta de peças: guarda o estado e as regras; cada passo tem o seu arquivo em ./pecas.
import { useState, useMemo, useTransition } from "react";
import { chaveItem, idsNavalhasEmJogos, type Jogo } from "@/lib/propostas/jogos-navalha";
import { ORGANIZACAO_PADRAO, validarOrganizacao, type OrganizacaoComercialValor } from "./OrganizacaoComercialCampos";
import { criarPropostaPecas, type CartItemInput } from "@/app/actions/propostas-pecas";
import type { MaquinaCliente, ProdutoComDetalhes, Categoriaproduto } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { precoComAjuste } from "@/lib/propostas/revisao";
import { moverParaPosicao } from "@/lib/propostas/ordem";
import { useArrastarLinhas } from "./useArrastarLinhas";
import { BarraPassos, EscolhaCliente, TituloPasso } from "./assistente/ui";
import { PassoMaquinaCliente } from "./pecas/PassoMaquinaCliente";
import { PassoCatalogo } from "./pecas/PassoCatalogo";
import { PassoRevisao } from "./pecas/PassoRevisao";
import { ResumoPecas } from "./pecas/ResumoPecas";

type Step = 1 | 2 | 3 | 4;

interface ClienteSimples {
  id: string;
  razao_social: string | null;
  nome_fantasia: string | null;
  cidade: string | null;
  estado: string | null;
}

interface Props {
  /** Propostas abertas e principais (para vincular uma complementar). */
  propostasPrincipais: Array<{ id: string; numero_completo: string; cliente_id: string | null }>;
  representantes: Array<{ id: string; nome: string }>;
  jogosNavalha: Jogo[];
  jogosDisponivel: boolean;
  clientes: ClienteSimples[];
  produtos: ProdutoComDetalhes[];
  taxaDolar: number;
}

const PASSOS_PECAS = [{ num: 1, rotulo: "Cliente" }, { num: 2, rotulo: "Máquina" }, { num: 3, rotulo: "Peças" }, { num: 4, rotulo: "Revisão" }];

// Textos padrão dos modelos de Word "PROPOSTA NAVALHAS 2026" e "PROPOSTA PENEIRAS/PEÇAS 2026".
const CONDICOES_MODELO = {
  navalhas: { condicao: "21 dias DDL.", prazo: "5 dias da confirmação do pedido", dias: 5 },
  pecas: { condicao: "A VISTA", prazo: "ATÉ 15 DIAS", dias: 15 },
} as const;

function dataDaquiA(dias: number): string {
  const d = new Date(); d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function NovaPropPecasForm({ clientes, produtos, taxaDolar, propostasPrincipais, representantes, jogosNavalha, jogosDisponivel }: Props) {
  const [organizacao, setOrganizacao] = useState<OrganizacaoComercialValor>(ORGANIZACAO_PADRAO);
  const [step, setStep] = useState<Step>(1);
  const [moeda, setMoeda] = useState<"BRL" | "USD">("BRL");
  const [clienteSearch, setClienteSearch] = useState("");
  const [clienteSel, setClienteSel] = useState<ClienteSimples | null>(null);
  const [maquinas, setMaquinas] = useState<MaquinaCliente[]>([]);
  const [maquinaSel, setMaquinaSel] = useState<MaquinaCliente | null>(null);
  const [showNovaMaquina, setShowNovaMaquina] = useState(false);
  const [novoModelo, setNovoModelo] = useState("");
  const [novoNumSerie, setNovoNumSerie] = useState("");
  const [novoAno, setNovoAno] = useState("");
  const [plaquetaFile, setPlaquetaFile] = useState<File | null>(null);
  const [catTab, setCatTab] = useState<Categoriaproduto | "todos">("todos");
  const [partSearch, setPartSearch] = useState("");
  const [cart, setCart] = useState<CartItemInput[]>([]);
  const [qtys, setQtys] = useState<Record<string, number>>({});
  // Condições começam com os textos do modelo de Word (peças); ao ir para a revisão,
  // se houver navalha no carrinho, trocam para os do modelo de navalhas — a menos
  // que o vendedor já tenha alterado alguma delas.
  const [condicao, setCondicao] = useState<string>(CONDICOES_MODELO.pecas.condicao);
  const [prazo, setPrazo] = useState<string>(CONDICOES_MODELO.pecas.prazo);
  // Coluna no banco é do tipo data — guarda a data-limite, não texto livre.
  const [validade, setValidade] = useState(() => dataDaquiA(CONDICOES_MODELO.pecas.dias));
  const [condicoesEditadas, setCondicoesEditadas] = useState(false);
  const [observacoes, setObservacoes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const supabase = createClient();

  async function selectCliente(c: ClienteSimples) {
    setClienteSel(c);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase as any).from("maquinas_cliente").select("*").eq("cliente_id", c.id).order("registrado_em", { ascending: false });
    setMaquinas(data ?? []);
    setStep(2);
  }

  const listaProdutos = useMemo(() => {
    let list = maquinaSel
      // Itens gerais (ex.: dutos e curvas, categoria "outro") não são de um modelo específico: aparecem sempre.
      ? produtos.filter((p) => p.categoria === "outro" || p.modelos_compat.some((m) => maquinaSel.modelo && m.includes(maquinaSel.modelo.split(" ")[0])))
      : produtos;
    if (catTab !== "todos") list = list.filter((p) => p.categoria === catTab);
    // Navalhas com jogo cadastrado entram só pelo jogo (formato do orçamento).
    if (jogosDisponivel) {
      const emJogo = idsNavalhasEmJogos(jogosNavalha);
      list = list.filter((p) => !(p.categoria === "navalha" && emJogo.has(p.id)));
    }
    if (partSearch.trim()) {
      const q = partSearch.toLowerCase();
      list = list.filter((p) => p.codigo.toLowerCase().includes(q) || p.descricao.toLowerCase().includes(q));
    }
    return list;
  }, [produtos, maquinaSel, catTab, jogosDisponivel, jogosNavalha, partSearch]);

  function getQty(prodId: string) { return qtys[prodId] ?? 1; }

  function addToCart(produto: ProdutoComDetalhes) {
    const qty = getQty(produto.id);
    const preco = moeda === "BRL" ? (produto.preco_brl ?? 0) : (produto.preco_usd ?? (produto.preco_brl ?? 0) / taxaDolar);
    setCart((prev) => {
      const existing = prev.find((i) => !i.chave && i.produto_id === produto.id);
      if (existing) {
        return prev.map((i) => !i.chave && i.produto_id === produto.id ? { ...i, quantidade: qty } : i);
      }
      return [...prev, {
        produto_id:    produto.id,
        variante_id:   null,
        codigo:        produto.codigo,
        descricao:     produto.descricao,
        preco_unitario: preco,
        ipi_pct:       produto.ipi_pct,
        quantidade:    qty,
      }];
    });
  }

  function removeFromCart(prodId: string) {
    setCart((prev) => prev.filter((i) => chaveItem(i) !== prodId));
  }

  function updateCartQty(prodId: string, delta: number) {
    setCart((prev) => prev.map((i) => {
      if (chaveItem(i) !== prodId) return i;
      const newQty = Math.max(1, i.quantidade + delta);
      return { ...i, quantidade: newQty };
    }));
  }

  const modeloWord: keyof typeof CONDICOES_MODELO = cart.some(
    (i) => produtos.find((p) => p.id === i.produto_id)?.categoria === "navalha"
  ) ? "navalhas" : "pecas";

  function irParaRevisao() {
    if (cart.length === 0) return;
    if (!condicoesEditadas) {
      const c = CONDICOES_MODELO[modeloWord];
      setCondicao(c.condicao);
      setPrazo(c.prazo);
      setValidade(dataDaquiA(c.dias));
    }
    setStep(4);
  }

  function updateCartDesconto(prodId: string, valor: number) {
    const v = Math.min(100, Math.max(0, valor));
    setCart((prev) => prev.map((i) => (chaveItem(i) === prodId ? { ...i, desconto_pct: v, acrescimo_pct: v > 0 ? 0 : i.acrescimo_pct } : i)));
  }

  // Acréscimo % (margem): usa-se desconto OU acréscimo em cada item.
  function updateCartAcrescimo(prodId: string, valor: number) {
    const v = Math.min(1000, Math.max(0, valor));
    setCart((prev) => prev.map((i) => (chaveItem(i) === prodId ? { ...i, acrescimo_pct: v, desconto_pct: v > 0 ? 0 : i.desconto_pct } : i)));
  }

  // Ordem em que os itens saem no Word: o carrinho é reordenado na revisão.
  const arrasto = useArrastarLinhas((de, para) =>
    setCart((prev) => moverParaPosicao(prev, prev.findIndex((i) => chaveItem(i) === de), prev.findIndex((i) => chaveItem(i) === para)))
  );
  const moverItemCarrinho = (idx: number, delta: number) =>
    setCart((prev) => moverParaPosicao(prev, idx, idx + delta));

  const precoItem = (i: CartItemInput) => precoComAjuste(i.preco_unitario, i.desconto_pct, i.acrescimo_pct);
  const subtotal = cart.reduce((s, i) => s + precoItem(i) * i.quantidade, 0);
  const ipiTotal = cart.reduce((s, i) => s + precoItem(i) * i.quantidade * (i.ipi_pct / 100), 0);

  async function registrarNovaMaquina() {
    if (!clienteSel || !novoModelo) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: { user } } = await (supabase as any).auth.getUser();
    if (!user) return;

    let plaquetaUrl: string | null = null;
    if (plaquetaFile) {
      const path = `${clienteSel.id}/${Date.now()}.${plaquetaFile.name.split(".").pop()}`;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const buf = await plaquetaFile.arrayBuffer();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: upErr } = await (supabase as any).storage.from("plaquetas").upload(path, buf, { contentType: plaquetaFile.type });
      if (!upErr) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data: urlData } = (supabase as any).storage.from("plaquetas").getPublicUrl(path);
        plaquetaUrl = urlData?.publicUrl ?? null;
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: maq } = await (supabase as any)
      .from("maquinas_cliente")
      .insert({
        cliente_id:      clienteSel.id,
        modelo:          novoModelo,
        numero_serie:    novoNumSerie || null,
        ano_fabricacao:  novoAno ? parseInt(novoAno) : null,
        plaqueta_foto_url: plaquetaUrl,
        registrado_por:  user.id,
      })
      .select()
      .single();

    if (maq) {
      setMaquinas((prev) => [maq, ...prev]);
      setMaquinaSel(maq);
      setShowNovaMaquina(false);
      setNovoModelo(""); setNovoNumSerie(""); setNovoAno(""); setPlaquetaFile(null);
    }
  }

  function handleConfirm() {
    if (!clienteSel) return;
    const erroOrganizacao = validarOrganizacao(organizacao);
    if (erroOrganizacao) { setError(erroOrganizacao); return; }
    setError(null);
    startTransition(async () => {
      const result = await criarPropostaPecas({
        cliente_id:        clienteSel.id,
        maquina_id:        maquinaSel?.id ?? null,
        moeda,
        itens:             cart,
        condicao_pagamento: condicao,
        prazo_entrega:     prazo,
        validade_proposta: validade,
        observacoes:       observacoes || undefined,
        taxa_cambio:       taxaDolar,
        organizacao:       { ...organizacao, proposta_principal_id: organizacao.proposta_principal_id || null },
      });
      if (result?.error) setError(result.error);
    });
  }

  const nomeCliente = clienteSel ? clienteSel.razao_social ?? clienteSel.nome_fantasia ?? "" : null;
  const avancar = step === 1 ? (clienteSel ? () => setStep(2) : undefined)
    : step === 2 ? (maquinaSel ? () => setStep(3) : undefined)
    : step === 3 ? (cart.length > 0 ? irParaRevisao : undefined) : undefined;

  return (
    <div className="flex min-w-0 flex-col">
      <BarraPassos passos={PASSOS_PECAS} atual={step} aoIr={(n) => setStep(n as Step)} aoVoltar={() => setStep((s) => (s - 1) as Step)} aoAvancar={avancar} />
      <div className="grid grid-cols-1 gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {step === 1 && (
            <div>
              <TituloPasso titulo="Cliente" texto="Busque o cliente para a proposta de peças." />
              <EscolhaCliente clientes={clientes} selecionado={clienteSel?.id ?? ""} busca={clienteSearch} aoBuscar={setClienteSearch}
                aoSelecionar={(id) => { const c = clientes.find((x) => x.id === id); if (c) selectCliente(c); }} />
            </div>
          )}
          {step === 2 && clienteSel && (
            <PassoMaquinaCliente cliente={clienteSel} maquinas={maquinas} selecionada={maquinaSel} aoSelecionar={setMaquinaSel}
              moeda={moeda} aoMoeda={setMoeda} taxaDolar={taxaDolar} novaAberta={showNovaMaquina} aoNovaAberta={setShowNovaMaquina}
              novoModelo={novoModelo} aoNovoModelo={setNovoModelo} novoNumSerie={novoNumSerie} aoNovoNumSerie={setNovoNumSerie}
              novoAno={novoAno} aoNovoAno={setNovoAno} plaqueta={plaquetaFile} aoPlaqueta={setPlaquetaFile} aoCadastrar={registrarNovaMaquina} />
          )}
          {step === 3 && (
            <PassoCatalogo modelo={maquinaSel?.modelo ?? null} produtos={listaProdutos} categoria={catTab} aoCategoria={setCatTab} busca={partSearch} aoBuscar={setPartSearch}
              jogos={jogosNavalha} jogosDisponivel={jogosDisponivel} cart={cart} setCart={setCart} moeda={moeda} taxaDolar={taxaDolar}
              qtd={getQty} aoQtd={(id, v) => setQtys((q) => ({ ...q, [id]: v }))} aoAdicionar={addToCart} aoRemover={removeFromCart} />
          )}
          {step === 4 && (
            <PassoRevisao cliente={nomeCliente ?? ""} maquina={maquinaSel?.modelo ?? null} moeda={moeda}
              cart={cart} arrasto={arrasto} aoMoverIndice={moverItemCarrinho} aoDesconto={updateCartDesconto} aoAcrescimo={updateCartAcrescimo}
              organizacao={organizacao} aoOrganizacao={setOrganizacao} clienteId={clienteSel?.id ?? null} propostasPrincipais={propostasPrincipais} representantes={representantes}
              modeloWord={modeloWord}
              condicao={condicao} aoCondicao={(v) => { setCondicao(v); setCondicoesEditadas(true); }}
              prazo={prazo} aoPrazo={(v) => { setPrazo(v); setCondicoesEditadas(true); }}
              validade={validade} aoValidade={(v) => { setValidade(v); setCondicoesEditadas(true); }}
              observacoes={observacoes} aoObservacoes={setObservacoes}
              erro={error} pendente={isPending} aoConfirmar={handleConfirm} />
          )}
        </div>
        <ResumoPecas cliente={nomeCliente} maquina={maquinaSel} cart={cart} subtotal={subtotal} ipiTotal={ipiTotal}
          aoQuantidade={updateCartQty} aoRemover={removeFromCart} podeRevisar={Boolean(maquinaSel) && cart.length > 0 && step >= 3} aoRevisar={irParaRevisao} />
      </div>
    </div>
  );
}
