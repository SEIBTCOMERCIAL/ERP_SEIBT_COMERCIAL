"use client";

// Assistente de nova proposta de máquina: guarda o estado e as regras; cada passo tem o seu arquivo em ./maquina.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { tituloComSeparador } from "@/lib/produto-titulo";
import { montarDescritivoMaquina } from "@/lib/propostas/descritivo-maquina";
import { precoComAjuste } from "@/lib/propostas/revisao";
import { aplicarOrdem, moverParaPosicao } from "@/lib/propostas/ordem";
import { chaveItem, type Jogo } from "@/lib/propostas/jogos-navalha";
import { criarPropostaPecas, type CartItemInput } from "@/app/actions/propostas-pecas";
import type { ProdutoComDetalhes } from "@/types/database";
import { Aviso } from "@/components/ui/aviso";
import { useArrastarLinhas } from "./useArrastarLinhas";
import { ORGANIZACAO_PADRAO, validarOrganizacao, type OrganizacaoComercialValor } from "./OrganizacaoComercialCampos";
import { BarraPassos, EscolhaCliente, TituloPasso } from "./assistente/ui";
import { CHECKLIST_CAMPOS, CHECKLIST_INICIAL, CONDICAO_PADRAO, PASSOS_MAQUINA, PRAZO_PADRAO, precoPainel, temPainel, tipoPainelDe, type MaquinaEscolhida, type OpcaoPainel } from "./maquina/regras";
import { PassoChecklist } from "./maquina/PassoChecklist";
import { PassoEquipamentos } from "./maquina/PassoEquipamentos";
import { PassoPecas } from "./maquina/PassoPecas";
import { PassoCondicoes } from "./maquina/PassoCondicoes";
import { ResumoLateral } from "./maquina/ResumoLateral";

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
  maquinas: ProdutoComDetalhes[];
  pecas: ProdutoComDetalhes[];
}

export function NovaPropMaquinaForm({ clientes, maquinas, pecas, propostasPrincipais, representantes, jogosNavalha, jogosDisponivel }: Props) {
  const router = useRouter();
  const [organizacao, setOrganizacao] = useState<OrganizacaoComercialValor>(ORGANIZACAO_PADRAO);
  const [step, setStep] = useState(1);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Passo 1 — cliente
  const [clienteId, setClienteId] = useState("");
  const [clienteSearch, setClienteSearch] = useState("");
  // Passo 2 — checklist
  const [checklist, setChecklist] = useState<Record<string, string>>(CHECKLIST_INICIAL);
  // Passo 3 — equipamentos (vários), cada um com sua quantidade e seu painel
  const [escolhidas, setEscolhidas] = useState<MaquinaEscolhida[]>([]);
  const [maquinaSearch, setMaquinaSearch] = useState("");
  const [linhaFiltro, setLinhaFiltro] = useState("");
  const [maquinasVisiveis, setMaquinasVisiveis] = useState(60);
  // Passo 4 — itens adicionais
  const [cart, setCart] = useState<CartItemInput[]>([]);
  const [descontos, setDescontos] = useState<Record<string, number>>({});
  // Acréscimo % (margem) por item: usa-se desconto OU acréscimo em cada item.
  const [acrescimos, setAcrescimos] = useState<Record<string, number>>({});
  // Ordem dos itens no Word (chaves dos itens). Vazia = ordem natural: equipamentos, jogos e peças.
  const [ordemItens, setOrdemItens] = useState<string[]>([]);
  const [pecaSearch, setPecaSearch] = useState("");
  const [pecaTipo, setPecaTipo] = useState("");
  const [pecasVisiveis, setPecasVisiveis] = useState(40);
  // Passo 5 — condições (padrões do modelo "PROPOSTA MÁQUINA 2026"; o vendedor pode alterar)
  const [condicao, setCondicao] = useState(CONDICAO_PADRAO);
  const [prazo, setPrazo] = useState(PRAZO_PADRAO);
  // Coluna no banco é do tipo data — guarda a data-limite (padrão do modelo: 15 dias).
  const [validade, setValidade] = useState(() => { const d = new Date(); d.setDate(d.getDate() + 15); return d.toISOString().slice(0, 10); });
  const [obs, setObs] = useState("");

  // Marcar/desmarcar equipamento. Item sem preço de painel cadastrado só pode ir "sem painel".
  const alternarMaquina = (m: ProdutoComDetalhes) => {
    setEscolhidas((prev) => prev.some((e) => e.id === m.id) ? prev.filter((e) => e.id !== m.id) : [...prev, { id: m.id, painel: temPainel(m) ? null : "sem", quantidade: 1 }]);
    setError(null);
  };
  const removerMaquina = (id: string) => setEscolhidas((prev) => prev.filter((e) => e.id !== id));
  const definirPainelMaquina = (id: string, painel: OpcaoPainel) => { setEscolhidas((prev) => prev.map((e) => (e.id === id ? { ...e, painel } : e))); setError(null); };
  const alterarQtdMaquina = (id: string, delta: number) => setEscolhidas((prev) => prev.map((e) => (e.id === id ? { ...e, quantidade: Math.max(1, e.quantidade + delta) } : e)));

  // Algum equipamento com preço de painel ainda sem a escolha do painel?
  const maquinaSemPainelEscolhido = escolhidas.find((e) => { const m = maquinas.find((x) => x.id === e.id); return m && temPainel(m) && e.painel === null; });

  const addToCart = (prod: ProdutoComDetalhes) => {
    setCart((prev) => {
      const existing = prev.find((i) => !i.chave && i.produto_id === prod.id);
      if (existing) return prev.map((i) => !i.chave && i.produto_id === prod.id ? { ...i, quantidade: i.quantidade + 1 } : i);
      return [...prev, { produto_id: prod.id, variante_id: null, codigo: prod.codigo, descricao: prod.descricao, preco_unitario: prod.preco_brl ?? 0, ipi_pct: prod.ipi_pct, quantidade: 1 }];
    });
  };
  const updateQty = (prodId: string, delta: number) => {
    setCart((prev) => prev.map((i) => !i.chave && i.produto_id === prodId ? { ...i, quantidade: Math.max(0, i.quantidade + delta) } : i).filter((i) => i.quantidade > 0));
  };

  const checklistCompleto = Boolean(CHECKLIST_CAMPOS.every((f) => checklist[f.name]?.trim()) && checklist.producao_horaria_kgh?.trim() && checklist.moagem_tipo && checklist.forma_abastecimento && checklist.voltagem);

  // Cada equipamento vira um item da proposta. O painel escolhido fica DENTRO do item (como no modelo
  // do Word): o preço do painel soma no valor do equipamento e o descritivo ganha o bloco do painel.
  const itensMaquina: CartItemInput[] = escolhidas.flatMap((e): CartItemInput[] => {
    const m = maquinas.find((x) => x.id === e.id);
    if (!m) return [];
    const volt = e.painel === "220" || e.painel === "380" ? e.painel : null;
    const precoPnl = volt ? precoPainel(m, volt) : null;
    const tipoPnl = tipoPainelDe(m, e.painel);
    const incluso = volt && precoPnl != null ? { voltagem: volt, preco: precoPnl, tipo: tipoPnl } : null;
    return [{
      produto_id: m.id, variante_id: null, codigo: m.codigo,
      descricao: tituloComSeparador(m.codigo) + (incluso ? (incluso.tipo ? ` + painel ${incluso.tipo}` : ` + painel NR-12 ${incluso.voltagem}V`) : ""),
      observacao: montarDescritivoMaquina(m, incluso),
      preco_unitario: (m.preco_brl ?? 0) + (incluso?.preco ?? 0),
      ipi_pct: m.ipi_pct, quantidade: e.quantidade,
    }];
  });

  // Proposta completa: equipamentos + peças, com o desconto % de cada item
  const allCartItems: CartItemInput[] = aplicarOrdem([...itensMaquina, ...cart], ordemItens, chaveItem)
    .map((i) => ({ ...i, desconto_pct: descontos[chaveItem(i)] ?? 0, acrescimo_pct: acrescimos[chaveItem(i)] ?? 0 }));
  const chavesNaOrdem = allCartItems.map(chaveItem);
  const moverItem = (de: string, para: string) => setOrdemItens(moverParaPosicao(chavesNaOrdem, chavesNaOrdem.indexOf(de), chavesNaOrdem.indexOf(para)));
  const arrasto = useArrastarLinhas(moverItem);

  const precoFinal = (i: CartItemInput) => precoComAjuste(i.preco_unitario, i.desconto_pct, i.acrescimo_pct);
  const subtotal = allCartItems.reduce((a, i) => a + precoFinal(i) * i.quantidade, 0);
  const ipiTotal = allCartItems.reduce((a, i) => a + precoFinal(i) * i.quantidade * (i.ipi_pct / 100), 0);

  const avancar = () => {
    if (step === 1 && !clienteId) { setError("Selecione um cliente."); return; }
    if (step === 2 && !checklistCompleto) { setError("Preencha todos os campos do checklist."); return; }
    if (step === 3 && escolhidas.length === 0) { setError("Selecione ao menos um equipamento."); return; }
    if (step === 3 && maquinaSemPainelEscolhido) { setError("Escolha o painel (220V, 380V ou sem painel) de cada equipamento que tem painel."); return; }
    setError(null); setStep((s) => s + 1);
  };

  const handleFinalizar = () => {
    if (!clienteId || escolhidas.length === 0 || allCartItems.length === 0) { setError("Selecione o cliente e ao menos um equipamento."); return; }
    if (maquinaSemPainelEscolhido) { setError("Escolha o painel (220V, 380V ou sem painel) de cada equipamento que tem painel."); return; }
    const erroOrganizacao = validarOrganizacao(organizacao);
    if (erroOrganizacao) { setError(erroOrganizacao); return; }
    setError(null);
    startTransition(async () => {
      const res = await criarPropostaPecas({
        cliente_id: clienteId, maquina_id: null, tipo: "maquina", moeda: "BRL", itens: allCartItems,
        condicao_pagamento: condicao, prazo_entrega: prazo, validade_proposta: validade, observacoes: obs, taxa_cambio: 5.70,
        organizacao: { ...organizacao, proposta_principal_id: organizacao.proposta_principal_id || null },
        checklist: {
          segmento_aplicacao: checklist.segmento_aplicacao, produto_final: checklist.produto_final, material: checklist.material,
          dimensoes: checklist.dimensoes, granulometria: checklist.granulometria, moagem_tipo: checklist.moagem_tipo,
          forma_abastecimento: checklist.forma_abastecimento, producao_horaria_kgh: Number(checklist.producao_horaria_kgh), voltagem: checklist.voltagem,
        },
      });
      if (res.error) { setError(res.error); return; }
      router.push("/propostas");
    });
  };

  const clienteEscolhido = clientes.find((c) => c.id === clienteId);

  return (
    <div className="flex min-w-0 flex-col">
      <BarraPassos passos={PASSOS_MAQUINA} atual={step} aoIr={setStep} aoVoltar={() => setStep((s) => s - 1)} aoAvancar={step < 5 ? avancar : undefined} />
      <div className="grid grid-cols-1 gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {error && <div className="mb-4"><Aviso tipo="erro">{error}</Aviso></div>}

          {step === 1 && (
            <div>
              <TituloPasso titulo="Cliente" texto="Escolha o cliente para esta proposta de máquina." />
              <EscolhaCliente clientes={clientes} selecionado={clienteId} aoSelecionar={setClienteId} busca={clienteSearch} aoBuscar={setClienteSearch} />
            </div>
          )}
          {step === 2 && <PassoChecklist checklist={checklist} aoMudar={(campo, valor) => setChecklist((p) => ({ ...p, [campo]: valor }))} />}
          {step === 3 && (
            <PassoEquipamentos maquinas={maquinas} escolhidas={escolhidas} voltagemChecklist={checklist.voltagem}
              busca={maquinaSearch} aoBuscar={(t) => { setMaquinaSearch(t); setMaquinasVisiveis(60); }}
              linha={linhaFiltro} aoLinha={(l) => { setLinhaFiltro(l); setMaquinasVisiveis(60); }}
              visiveis={maquinasVisiveis} aoMostrarMais={() => setMaquinasVisiveis((n) => n + 60)}
              aoAlternar={alternarMaquina} aoRemover={removerMaquina} aoPainel={definirPainelMaquina} aoQuantidade={alterarQtdMaquina} />
          )}
          {step === 4 && (
            <PassoPecas pecas={pecas} jogos={jogosNavalha} jogosDisponivel={jogosDisponivel} cart={cart} setCart={setCart} equipamentoIds={escolhidas.map((e) => e.id)}
              busca={pecaSearch} aoBuscar={(t) => { setPecaSearch(t); setPecasVisiveis(40); }}
              tipo={pecaTipo} aoTipo={(t) => { setPecaTipo(t); setPecasVisiveis(40); }}
              visiveis={pecasVisiveis} aoMostrarMais={() => setPecasVisiveis((n) => n + 40)}
              aoAdicionar={addToCart} aoQuantidade={updateQty} />
          )}
          {step === 5 && (
            <PassoCondicoes organizacao={organizacao} aoOrganizacao={setOrganizacao} clienteId={clienteId} propostasPrincipais={propostasPrincipais} representantes={representantes}
              condicao={condicao} aoCondicao={setCondicao} prazo={prazo} aoPrazo={setPrazo} validade={validade} aoValidade={setValidade} obs={obs} aoObs={setObs}
              itens={allCartItems} chavesNaOrdem={chavesNaOrdem} arrasto={arrasto} aoMover={moverItem}
              aoDesconto={(chave, v) => { setDescontos((p) => ({ ...p, [chave]: v })); if (v > 0) setAcrescimos((p) => ({ ...p, [chave]: 0 })); }}
              aoAcrescimo={(chave, v) => { setAcrescimos((p) => ({ ...p, [chave]: v })); if (v > 0) setDescontos((p) => ({ ...p, [chave]: 0 })); }}
              subtotal={subtotal} ipiTotal={ipiTotal} pendente={isPending} aoFinalizar={handleFinalizar} rotuloFinalizar="Criar proposta de máquina" />
          )}
        </div>
        <ResumoLateral cliente={clienteEscolhido ? clienteEscolhido.razao_social ?? clienteEscolhido.nome_fantasia : null} checklistCompleto={checklistCompleto}
          escolhidas={escolhidas} maquinas={maquinas} itensMaquina={itensMaquina} cart={cart} descontos={descontos} acrescimos={acrescimos}
          total={subtotal + ipiTotal} temItens={allCartItems.length > 0} />
      </div>
    </div>
  );
}
