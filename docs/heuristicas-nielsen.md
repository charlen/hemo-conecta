# Heurísticas de Nielsen — auditoria e melhorias (Titan #948)

Escopo: boas-vindas, cada tipo de pergunta da triagem (escolha, número, data), interrupção, cadastro, cadastro recebido, `#/sair` e a nova `#/ajuda`, em desktop (1440x900) e celular (iPhone 13).

**Status**: **já existia** (atendia antes desta entrega), **melhorado agora** (implementado no Titan #948), **lacuna** (fica para depois).

**Como foi verificado**: leitura do código; e2e `e2e/heuristicas.spec.ts` (ajuda, atalhos, erros, Recomeçar, resumo/Alterar, Voltar, máscaras, fechar aba) e `e2e/apresentacao.spec.ts` (tour); axe-core sem violação moderada, séria ou crítica em todas as telas novas; capturas em `e2e/shots/` (30–37 e 40–52).

**Tour de apresentação**: `#/apresentacao?t=<token>` liga o modo apresentação (ver "Modo apresentação" no FLOW.md). O tour tem 28 passos que percorrem as telas reais e cobrem as 10 heurísticas (dados em `src/presentation/tourSteps.ts`).

| Heurística | Passos no tour |
|---|---|
| 1 Visibilidade do status do sistema | 3 |
| 2 Correspondência entre o sistema e o mundo real | 3 |
| 3 Controle e liberdade do usuário | 3 |
| 4 Consistência e padrões | 3 |
| 5 Prevenção de erros | 4 |
| 6 Reconhecimento em vez de memorização | 2 |
| 7 Flexibilidade e eficiência de uso | 2 |
| 8 Estética e design minimalista | 2 |
| 9 Ajudar os usuários a reconhecer, diagnosticar e se recuperar de erros | 3 |
| 10 Ajuda e documentação | 3 |

## 1. Visibilidade do status do sistema
| Onde (tela · componente) | Como (técnica) | Status |
|---|---|---|
| Triagem e cadastro · `StepTemplate.tsx` | "Passo N de 3", barra `role="progressbar"` (`screeningProgress`, só avança) e "Pergunta N" sem total que muda | já existia |
| Pergunta · `ScreeningQuestion.tsx` | aviso imediato enquanto digita (16–17 anos, `aria-live="polite"`) | já existia |
| Cadastro · `ResultPage.tsx` | "Disponível para doar a partir de <data>" com o motivo de cada prazo antes de pedir dados | já existia |
| Envio do cadastro · `ResultPage.tsx` | "Enviando cadastro…", `aria-busy`, sem segundo clique; sucesso com `role="status"` e foco no título | já existia |
| `#/sair` · `OptOutPage.tsx` | "Enviando…" + `aria-busy` no botão | melhorado agora |
| Verificação do link de apresentação · `PresentationGatePage.tsx` | "Verificando o link de apresentação…" (`role="status"`), depois resultado | melhorado agora |
| Alterar resposta · `ScreeningPage.tsx` | aviso "Você está alterando uma resposta…" (`role="status"`) | melhorado agora |
| Modo apresentação · `ResultPage.tsx` | aviso "Modo apresentação: só simula o envio" e "Simulação… nada foi enviado" no sucesso | melhorado agora |

## 2. Correspondência entre o sistema e o mundo real
| Onde | Como | Status |
|---|---|---|
| Perguntas sim/não · `questions.ts` | opções descritivas ("Sim, fiz" / "Não fiz nenhum deles"), nunca "Sim" ambíguo | já existia |
| Peso e idade · `ScreeningQuestion.tsx` | unidade ao lado (kg, anos), vírgula decimal brasileira, teclado numérico | já existia (vírgula forçada: melhorado agora) |
| Datas · `formatDatePtBR` | "1 de setembro de 2027" em vez de ISO | já existia |
| Interrupção · `ScreeningInterruption.tsx` | linguagem acolhedora ("Você ainda pode salvar vidas"), sem "inapto" | já existia |
| Resumo · `summary.ts` | rótulos do dia a dia ("Última doação", "Bebê nos últimos 12 meses") | melhorado agora |
| Telefone e CEP · `utils/masks.ts` | formatos que a pessoa reconhece: "(81) 98888-7777", "50030-230" | melhorado agora |

## 3. Controle e liberdade do usuário
| Onde | Como | Status |
|---|---|---|
| Triagem · `ScreeningPage.tsx` | "Voltar" com a resposta anterior marcada | já existia |
| Cadastro → Voltar · `FlowContext.resume` | volta à **última** pergunta (antes ia à primeira) e os dados digitados ficam guardados | melhorado agora |
| Cadastro · `AnswerSummary.tsx` | "Alterar" em cada resposta: reabre a pergunta, mostra só perguntas novas e volta ao cadastro | melhorado agora |
| Triagem e cadastro · `ConfirmDialog.tsx` | "Recomeçar" com confirmação (foco em "Não, continuar daqui", Esc cancela) | melhorado agora |
| Interrupção · `ScreeningInterruption.tsx` | "Corrigir resposta" reabre a pergunta que interrompeu (também após "Alterar") | já existia (melhorado agora para o caso de edição) |
| Ajuda · `HelpPage.tsx` | "Voltar para onde eu estava" retoma a mesma pergunta | melhorado agora |
| Sucesso e `#/sair` | parar de receber mensagens a qualquer momento | já existia |
| Modo apresentação · `PresentationLayer.tsx` | "Sair do modo apresentação" sempre à vista; Esc fecha o tour | melhorado agora |

## 4. Consistência e padrões
| Onde | Como | Status |
|---|---|---|
| Opções · `OptionButton.tsx` | mesmo visual na triagem e no tipo sanguíneo (borda azul, fundo, check) | já existia |
| Botões · `Button.tsx`, `ButtonRow.tsx` | Voltar à esquerda, ação principal à direita; mesmo anel de foco | já existia |
| Topo da triagem e do cadastro · `HelpLink.tsx`, `LinkButton` | "Ajuda" e "Recomeçar" no mesmo lugar e estilo | melhorado agora |
| Campos · `TextField.tsx` | rótulo, dica de formato e erro na mesma ordem em todo formulário (`#/sair` também) | melhorado agora |
| Erros | mesmo padrão: problema + como corrigir, vermelho `#991b1b`, `aria-invalid` | melhorado agora |

## 5. Prevenção de erros
| Onde | Como | Status |
|---|---|---|
| Continuar · `ScreeningPage.tsx` | desabilitado sem resposta | já existia |
| Datas · `<input type="date" max={today}>` | sem datas futuras; datas inexistentes recusadas | já existia |
| Idade/peso · `sanitizeNumber` | só dígitos (e uma vírgula no peso), no máximo 3 dígitos | melhorado agora |
| Telefone/CEP · `utils/masks.ts` | máscaras sem separador no fim; `maxLength`; checagem ao sair do campo e antes do envio (nada é enviado com telefone incompleto) | melhorado agora |
| Autorização · `ResultPage.tsx` | obrigatória, desmarcada, "Confirmar" desabilitado com dica do que falta | já existia |
| Ações destrutivas · `ConfirmDialog.tsx` | Recomeçar pede confirmação | melhorado agora |
| Fechar a aba · `beforeunload` em `ResultPage.tsx` | com dados digitados, o navegador pede confirmação | melhorado agora |
| Saídas sem perda · `FlowContext` | Voltar, Alterar, Ajuda e `#/sair` guardam os dados digitados | melhorado agora |
| Modo apresentação | envio do cadastro e do `#/sair` só simulado; métricas desligadas | melhorado agora |

## 6. Reconhecimento em vez de memorização
| Onde | Como | Status |
|---|---|---|
| Cadastro · `AnswerSummary.tsx` | "Suas respostas da triagem (N)" com todas as respostas antes de enviar | melhorado agora |
| Voltar/Alterar · `toDraft` | a resposta anterior vem preenchida | já existia na triagem; melhorado agora a partir do cadastro |
| Atalhos · `OptionButton.tsx` | a tecla de cada opção aparece na própria opção | melhorado agora |
| Campos · placeholders e dicas | "Ex.: (81) 98888-7777", "Ex.: 50030-230 ou Boa Viagem, Recife" | já existia (dicas: melhorado agora) |

## 7. Flexibilidade e eficiência de uso
| Onde | Como | Status |
|---|---|---|
| Perguntas de escolha · `ScreeningPage.tsx` | teclas 1–9 escolhem, Enter continua; dica visível no desktop, `aria-keyshortcuts` | melhorado agora |
| Alterar · `nextUnansweredQuestion` | só as perguntas novas, depois direto ao cadastro | melhorado agora |
| Perguntas condicionais · `appliesTo` | 9 a 17 perguntas conforme as respostas | já existia |
| Campos opcionais | tipo sanguíneo "Não sei" já marcado | já existia |
| Teclado · Tab/Espaço/Enter, skip link | caminho completo só com teclado | já existia |

## 8. Estética e design minimalista
| Onde | Como | Status |
|---|---|---|
| Boas-vindas · `WelcomePage.tsx` | uma ação principal; expectativa em uma linha ("Cerca de 3 minutos…") | já existia (linha: melhorado agora) |
| Triagem | uma pergunta por tela; perguntas do dia da doação removidas | já existia |
| Ajuda contextual | "Por que perguntamos isso?" e o resumo ficam recolhidos (`<details>`) | melhorado agora |
| Celular | dica de atalhos e teclas escondidas onde não há teclado | melhorado agora |

## 9. Ajudar os usuários a reconhecer, diagnosticar e se recuperar de erros
| Onde | Como | Status |
|---|---|---|
| Perguntas · `validateInput` | mensagens com problema + correção: "O valor 200 está fora do esperado: informe um número entre 1 e 120 anos.", "A data está no futuro: informe uma data até hoje." (antes: "Informe um número.") | melhorado agora |
| Contato · `utils/masks.ts` | "Telefone incompleto: informe o DDD (2 números) e o número (8 ou 9 números), por exemplo (81) 98888-7777." | melhorado agora |
| Servidor · `MESSAGES` | 422 por campo; 429/rede dizem o que fazer e que os dados continuam preenchidos; erro de triagem aponta "Suas respostas da triagem" | melhorado agora |
| Foco | primeiro campo com erro recebe foco; `role="alert"`, `aria-describedby` | já existia |
| Interrupção | motivo em linguagem simples e o que muda isso ("Se o seu peso chegar a 50 kg…") | já existia |
| Link de apresentação | inválido: o que fazer (pedir novo link); falha de rede: "Tentar de novo" | melhorado agora |

## 10. Ajuda e documentação
| Onde | Como | Status |
|---|---|---|
| Cada pergunta · `Question.why` + `sourceLabel` | "Por que perguntamos isso?" curto, com a fonte (MS / Portaria de Consolidação nº 5/2017) | melhorado agora |
| `#/ajuda` · `HelpPage.tsx` | 7 dúvidas frequentes orientadas à tarefa (usa as constantes do domínio) | melhorado agora |
| Boas-vindas, triagem e cadastro · `HelpLink.tsx` | link "Dúvidas frequentes"/"Ajuda" | melhorado agora |
| Cadastro | "No dia da doação" e "Como usamos seus dados" | já existia |
| Sucesso | "O que acontece agora" | já existia |

## Lacunas (fica para depois)
- **Rascunho persistente**: respostas e dados ficam só na memória da aba; recarregar a página apaga (o `beforeunload` avisa no cadastro, mas não na triagem). Guardar em `sessionStorage` exigiria revisar a LGPD (dados de saúde).
- **"Voltar ao início" na interrupção** não pede confirmação (decisão: nada digitado de valor e a resposta interrompeu; evita mais um passo).
- **Validação de CEP** só confere 8 números; não consulta endereço (sem serviço externo).
- **Atalhos** só em perguntas de escolha; não há atalho para "Voltar" (Alt+← do navegador pode sair do site).
- **Ajuda** é estática; sem busca nem contato humano (telefone do hemocentro ainda não definido).
- **Botão desabilitado** (Continuar/Confirmar) não explica no clique; a dica do cadastro existe, a da triagem não (o erro aparece com Enter).
- **Validação ao sair do campo** desloca o conteúdo abaixo (mensagem aparece sob o campo).
- **Foco visível** no botão focado por programa ("Não, continuar daqui") depende de `:focus-visible` do navegador.
