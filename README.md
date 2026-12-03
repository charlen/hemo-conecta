# hemo-conecta v0.0.1

Landing page de admissão de usuários possíveis doadores de sangue. Frontend seguindo Atomic Design e princípios do Titan Ecosystem.

Fluxo principal: WelcomePage → ScreeningPage → ResultPage (cadastro com autorização de contato pelo WhatsApp e envio ao backend); `#/sair` para não receber mais mensagens.
Questionário de elegibilidade com perguntas sobre idade, peso, última doação, condições de saúde, viagens, tatuagens e uso de medicamentos, com acessibilidade universal.

## Contribuindo
Mais pessoas vão começar a contribuir. Por favor, siga o `AGENTS.md` e mantenha o código alinhado com o padrão do projeto.

## Estrutura
- `src/components/atoms/`
- `src/components/molecules/`
- `src/components/organisms/`
- `src/components/templates/`
- `src/pages/`

## Tecnologias
TypeScript strict, TailwindCSS 4, tokens via `@theme`

## Rede
`hemo-conecta-network`

## Como subir
```bash
docker compose up -d
```

## Pular o deploy: `[skip deploy]`

O `.github/workflows/deploy.yml` (S3 + CloudFront, a cada push na `main`) começa por um gate com a
mesma regra do titan-pipelines (`internal/domain/skipdeploy`): com `[skip deploy]` na mensagem do
commit da ponta do push (num merge, a mensagem do commit de merge), o build e a publicação são
pulados só se **todos** os arquivos do push (`git diff --no-renames --name-status before after`)
casarem com `*.md`, `**/*.md`, `.gitbook/**`, `LICENSE` ou `docs/**/*.{png,jpg,jpeg,gif,svg,webp}`.
Na dúvida o deploy roda: branch novo (before zerado), force-push, erro do git ou diff vazio. O
motivo e os arquivos aparecem no resumo do run (Summary).

Neste repositório use `[skip deploy]`. `[skip ci]`/`[ci skip]` fazem o próprio GitHub nem iniciar o
workflow, sem passar pelo gate (nada é verificado).

## Backend (envio do cadastro)
Em produção (S3 + CloudFront) o cadastro vai para `https://titan.zoryuz.com/public/hemo-conecta/api/v1/donors`: a rota pública do gateway
(titan-api, sem login) encaminha para o `hemo-conecta-backend` na OCI. O build do `deploy.yml` define `VITE_API_BASE`.
O proxy `/api/` do nginx (`HEMO_API_UPSTREAM`) só vale para a imagem em contêiner. Detalhes em `FLOW.md` ("Backend e proxy").

| Variável | Onde | Padrão | Uso |
|---|---|---|---|
| `HEMO_API_UPSTREAM` | contêiner (início) | `http://192.168.0.15:8052` | destino do proxy `/api/` (`scheme://host:porta`, sem caminho) |
| `VITE_API_BASE` | build | vazio (relativo) | base das chamadas `/api/v1/...`; produção: `https://titan.zoryuz.com/public/hemo-conecta` (no `deploy.yml`); a origem precisa estar no CORS do gateway e no `ALLOWED_ORIGINS` do backend |
| `VITE_METRICS_ENABLED` | build | ligado | `false`/`0`/`off` desliga o contador de conversão (`POST /api/v1/metrics/events`, Titan #817) |

**`ALLOWED_ORIGINS` do backend precisa conter a origem pública da landing** (o backend recusa com 403 POST de
outra origem, mesmo pelo proxy). Hoje: `https://hemo-conecta.zoryuz.com,http://192.168.0.15:8051`.

`npm run check:nginx` builda a imagem e confere os cabeçalhos de cache e o proxy `/api/` (contra um upstream
de teste descartável, upstream fora do ar → 502 `no-store`, e o upstream padrão renderizado do template).

## Métricas de conversão (backend a implementar)
A landing envia eventos anônimos de funil para `POST /api/v1/metrics/events` com o corpo `{ "event", "step"?, "ts" }`
(sem cookies, ids nem dados pessoais) e ignora qualquer falha enquanto o endpoint não existe. Contrato completo,
lista de eventos e o que o backend não deve guardar: `FLOW.md`, "Métricas de conversão".

## SEO e acessibilidade
- Meta tags, Open Graph (`public/og-image.png`, gerada por `scripts/og/generate.mjs`), `robots.txt` e `sitemap.xml`: `FLOW.md`, "SEO e compartilhamento"
- Checklist WCAG 2.2 AA: `docs/acessibilidade-wcag22.md`; axe-core no e2e (`e2e/acessibilidade.spec.ts`)
