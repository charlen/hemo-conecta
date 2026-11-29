# Acessibilidade — checklist WCAG 2.2 AA (Titan #811)

Escopo: a landing inteira (boas-vindas, triagem, interrupção, cadastro, erros, cadastro recebido e `#/sair`), em desktop (1440x900, Chromium) e celular (iPhone 13, WebKit).

**Status**: **passa** (já atendia), **corrigido** (corrigido nesta entrega), **pendente** (falta fazer ou precisa de teste manual), **n/a** (não se aplica).

**Como foi verificado**
- **axe**: `@axe-core/playwright` 4.14.1 em `e2e/acessibilidade.spec.ts`, tags `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa, best-practice`, 10 telas/estados x 2 projetos. Violações sérias ou críticas falham o teste; o relatório completo de cada tela fica em `test-results/a11y/<projeto>/<tela>.json`
- **teclado**: e2e "triagem completa até o cadastro só com teclado" (só Tab, Espaço e Enter; confere anel de foco visível a cada parada) e "pular para o conteúdo" (Chromium; o Safari só passa por botões com Option+Tab)
- **movimento**: e2e com `prefers-reduced-motion: reduce`
- **revisão**: leitura do código e das capturas `e2e/shots/`

**Resultado do axe**
| | Antes | Depois |
|---|---|---|
| Sérias/críticas | 1 tipo: `color-contrast` (rodapé "Versão MVP" na boas-vindas, slate-400 sobre branco), nos 2 projetos | 0 |
| Moderadas | `landmark-one-main` e `region` em todas as telas; `heading-order` nas perguntas e na interrupção | 0 |
| Outras (menor) | — | 0 |

**Titan #948 (heurísticas de Nielsen)**: telas novas auditadas pelo axe (ajuda, "Por que perguntamos isso?", confirmação de Recomeçar, resumo, alteração de resposta, erro de telefone, links de apresentação e o tour com índice) e o axe passou a falhar também com violação **moderada**: 0 em todas. Ver `docs/heuristicas-nielsen.md`.

## 1. Perceptível
| Critério | Status | Como / observação |
|---|---|---|
| 1.1.1 Conteúdo não textual | passa | Foto da boas-vindas com `alt`; foto do painel lateral e ícones (check, WhatsApp, pulso) decorativos (`alt=""`/`aria-hidden`). axe |
| 1.3.1 Informações e relações | corrigido | Rótulos visíveis ligados aos campos, grupos (`role="group"` + `aria-labelledby`), listas, `section` com título. Corrigido: landmarks (`header`/`aside` + `main`) e ordem dos títulos (pergunta h2 logo após o h1; painel lateral sem h2 duplicado). axe |
| 1.3.2 Sequência com significado | passa | Ordem do DOM = ordem de leitura; no celular os botões só invertem visualmente o que já é "Voltar → Continuar" |
| 1.3.3 Características sensoriais | passa | Instruções não dependem de cor/forma/posição |
| 1.3.4 Orientação | passa | Sem trava de orientação |
| 1.3.5 Identificar a finalidade da entrada | passa | `autocomplete="name"`, `tel-national`; `type="tel"` |
| 1.4.1 Uso de cor | passa | Opção marcada tem check e negrito além da cor; erros com texto; campo inválido com `aria-invalid` |
| 1.4.3 Contraste (mínimo) | corrigido | Rodapé da boas-vindas slate-400 (2,6:1) → slate-600 (7,6:1). Texto sobre a foto: degradê escuro, conferido nas capturas (o axe marca como "incompleto", não mede imagem) |
| 1.4.4 Redimensionar texto | passa | Unidades rem, sem altura fixa em texto; `viewport` sem `maximum-scale` |
| 1.4.5 Imagens de texto | passa | Nenhuma (a `og-image.png` só é usada em pré-visualizações de link) |
| 1.4.10 Reflow | passa | Layout de uma coluna a 390 px (capturas mobile), sem rolagem horizontal |
| 1.4.11 Contraste não textual | corrigido | Anel de foco era `blue-300` (≈1,9:1 sobre branco) → `#1d4ed8` com afastamento branco (≈6,7:1). Bordas de opções/campos ≥ 3:1 (slate-400/`#2563eb`) |
| 1.4.12 Espaçamento de texto | passa | Sem alturas fixas que cortem texto |
| 1.4.13 Conteúdo em hover/foco | n/a | Sem tooltips/popovers |

## 2. Operável
| Critério | Status | Como / observação |
|---|---|---|
| 2.1.1 Teclado | passa | e2e de teclado percorre toda a triagem e envia o cadastro |
| 2.1.2 Sem armadilha de teclado | passa | e2e de teclado; nenhum modal |
| 2.1.4 Atalhos de teclado | passa | Titan #948: teclas 1–9 e Enter só funcionam com o foco dentro da pergunta (o título recebe o foco a cada pergunta) e nunca em campos, botões ou links; `aria-keyshortcuts` nas opções |
| 2.2.1 / 2.2.2 Tempo / pausar | passa | Sem limite de tempo; único movimento (pulso) é decorativo e some com movimento reduzido |
| 2.3.1 Três flashes | passa | Nenhum flash |
| 2.3.3 Animação por interação (AAA, adotado) | corrigido | `prefers-reduced-motion: reduce` zera animações e transições (barra, botões, pulso). e2e |
| 2.4.1 Ignorar blocos | corrigido | Link "Pular para o conteúdo" (primeiro Tab) foca o `<main>` sem trocar a rota por hash. e2e |
| 2.4.2 Página com título | corrigido | `<title>` descritivo e título da aba por tela ("Triagem \| Hemo Conecta"...). e2e |
| 2.4.3 Ordem do foco | passa | Foco vai ao título de cada nova pergunta, da interrupção, do sucesso e (corrigido) da confirmação do `#/sair` |
| 2.4.4 Finalidade do link | passa | Links com texto próprio; "(abre em nova aba)" para leitores de tela |
| 2.4.5 Várias formas | n/a | Página única de fluxo (exceção de etapa de processo) |
| 2.4.6 Títulos e rótulos | passa | |
| 2.4.7 Foco visível | corrigido | Anel de foco em botões, opções, campos (antes só a cor da borda nos campos da triagem), links e skip link. e2e confere a cada Tab |
| 2.4.11 Foco não encoberto (mínimo) | passa | Sem cabeçalho/rodapé fixo sobre o conteúdo |
| 2.5.1 / 2.5.2 Gestos e cancelamento | passa | Só toques simples; ação no `click` (soltar) |
| 2.5.3 Rótulo no nome | passa | Nome acessível começa pelo texto visível ("AB+ (AB positivo)") |
| 2.5.4 Atuação por movimento | n/a | |
| 2.5.7 Movimentos de arrastar | n/a | Nada para arrastar |
| 2.5.8 Tamanho do alvo (mínimo) | passa | Botões ≥ 56 px, opções ≥ 64 px, checkbox 32 px; links em texto são exceção "em linha". axe `target-size` |

## 3. Compreensível
| Critério | Status | Como / observação |
|---|---|---|
| 3.1.1 Idioma da página | passa | `<html lang="pt-BR">` |
| 3.2.1 / 3.2.2 Foco e entrada | passa | Nada muda sozinho; avançar só com "Continuar" |
| 3.2.3 / 3.2.4 Navegação e identificação consistentes | passa | Mesmo template e mesmos botões em todas as telas |
| 3.2.6 Ajuda consistente | passa | "Como usamos seus dados" e o caminho para `#/sair` no mesmo lugar do cadastro e no sucesso |
| 3.3.1 Identificação do erro | passa | Erro em texto junto do campo, `aria-invalid`, `aria-describedby` e aviso geral `role="alert"` |
| 3.3.2 Rótulos ou instruções | corrigido | Rótulos visíveis; a dica "Para confirmar, preencha..." agora descreve o botão desabilitado (`aria-describedby`) |
| 3.3.3 Sugestão de erro | passa | Mensagens dizem o que aconteceu e como corrigir, com exemplo (reescritas no Titan #948) |
| 3.3.4 Prevenção de erros (dados) | passa | Envio só com autorização explícita; resumo "Suas respostas da triagem" com "Alterar" antes de enviar; telefone/CEP conferidos no aparelho (Titan #948) |
| 3.3.7 Entrada redundante | passa | Respostas e contato ficam no estado do fluxo ao voltar |
| 3.3.8 Autenticação acessível | n/a | Sem login |

## 4. Robusto
| Critério | Status | Como / observação |
|---|---|---|
| 4.1.2 Nome, função, valor | passa | Opções com `aria-pressed`, barra com `role="progressbar"` e `aria-valuenow`, checkbox nativo. axe |
| 4.1.3 Mensagens de status | corrigido | Erros `role="alert"`, avisos em `aria-live="polite"`, sucesso `role="status"` com foco no título; confirmação do `#/sair` agora recebe foco |

## Pendente (manual)
- Teste com leitores de tela reais (NVDA + Firefox/Chrome, VoiceOver no iPhone, TalkBack) — o e2e só cobre a árvore de acessibilidade
- Zoom de 200%/400% no navegador do desktop e texto grande do sistema no celular
- Navegação por teclado no Safari (Option+Tab) e no Firefox
- Contraste do texto sobre a foto do painel lateral com outras fotos, se a imagem mudar
