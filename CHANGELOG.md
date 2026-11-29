# Changelog

## [Unreleased]

### Added
- Módulo de domínio puro `src/domain/eligibility/` com perguntas, regras com fonte e avaliador `{ outcome: eligible | temporary | permanent, reason, returnDate?, notice? }` (Titan #852)
- Árvore de triagem completa conforme Portaria de Consolidação MS nº 5/2017 Anexo IV e orientação MS: 16–17 anos com aviso de autorização do responsável, primeira doação (61+ só quem já doou), intervalo 60/90 dias com data de retorno, perguntas separadas para tatuagem/piercing, cirurgia e transfusão com data de retorno, sintomas gripais/Covid, gravidez/parto/amamentação (só Feminino), dentista, álcool 12 h, sono, viagem a área de malária e impedimentos definitivos (Titan #851)
- Tela de interrupção indicando impedimento temporário (com data em pt-BR) ou definitivo (Titan #853)
- Testes unitários vitest para cada regra e limite (62 testes)
- Testes e2e Playwright (desktop 1440x900 e iPhone 13) com capturas em `e2e/shots/` e script `npm run e2e:shots` em Docker (Titan #855)
- Seção "A confirmar com o hemocentro" e gancho futuro de lembrete por WhatsApp em FLOW.md
- Documentação de fluxo de triagem com árvore de decisão, filtro biológico e coleta de dados apenas após aprovação
- src/mocks/eligibility.ts com perguntas, validadores e mensagens de interrupção
- Páginas ScreeningPage e ResultPage implementadas com funil de descarte rápido
- FlowContext reestruturado para TriagemState e updateTriagem
- App.tsx com roteamento Welcome → Screening → Result

### Changed
- `npm run build` executa `tsc --noEmit` antes do `vite build`; vitest restrito a `src/`
- FlowContext guarda respostas tipadas e avisos não bloqueantes
- AGENTS.md atualizado com regras de funil de descarte rápido, interrupção imediata e coleta de dados pós-triagem
- Remoção de todas as menções a 60+ e reposicionamento para público geral e humanidade
- ButtonRow responsivo: layout em coluna reversa no mobile com botões em largura total, continuar acima e voltar abaixo; desktop mantém linha com justify-between

### Removed
- Páginas, componentes, `src/mocks/data.ts` e `src/services/mockApi.ts` herdados do conecta-senior e não alcançáveis por App.tsx (Titan #854)
- `src/mocks/eligibility.ts` (substituído pelo módulo de domínio) e placeholder `src/utils/math.ts`/`math.test.ts`

### Fixed
- Peso de exatamente 50 kg passa a ser aceito (mínimo inclusivo) (Titan #850)
- Estado selecionado das opções da triagem não aparecia (classe `border-primary` não gerada no Tailwind 4)
- Correção de erro de tipagem em ScreeningPage.tsx: cast de contexto para RespostasTriagem e tipagem de sexo para SexoBiologico, resolvendo incompatibilidade de tipos no validador de triagem
