import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, test, type Page, type TestInfo } from '@playwright/test'

/** Fixed "today" so return dates are deterministic. */
const TODAY = new Date('2026-12-01T10:00:00-03:00')

/**
 * Saves a screenshot to e2e/shots/<project>/NN-name.png plus a NN-name.png.title
 * file with a human pt-BR title (gallery publishing format).
 */
async function shot(page: Page, testInfo: TestInfo, name: string, title: string) {
  const dir = path.join(testInfo.project.testDir, 'shots', testInfo.project.name)
  await mkdir(dir, { recursive: true })
  const file = path.join(dir, `${name}.png`)
  // animations: 'disabled' fast-forwards CSS transitions so the shot shows the final state.
  await page.screenshot({ path: file, fullPage: true, animations: 'disabled' })
  await writeFile(`${file}.title`, `${title}\n`, 'utf8')
}

async function start(page: Page) {
  await page.clock.setFixedTime(TODAY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Iniciar triagem' }).click()
}

async function expectQuestion(page: Page, text: string | RegExp) {
  await expect(page.getByRole('heading', { level: 3, name: text })).toBeVisible()
}

async function choose(page: Page, question: string | RegExp, option: string) {
  await expectQuestion(page, question)
  await page.getByRole('button', { name: option, exact: true }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
}

/** Current value of the progress bar (0–100). */
async function progress(page: Page): Promise<number> {
  return Number(await page.getByRole('progressbar').getAttribute('aria-valuenow'))
}

async function fill(page: Page, question: string | RegExp, label: string, value: string) {
  await expectQuestion(page, question)
  await page.getByLabel(label).fill(value)
  await page.getByRole('button', { name: 'Continuar' }).click()
}

async function expectShareLinks(page: Page) {
  const share = page.getByRole('link', { name: /Compartilhar no WhatsApp/ })
  const refer = page.getByRole('link', { name: /Indicar alguém/ })
  for (const link of [share, refer]) {
    await expect(link).toBeVisible()
    const href = (await link.getAttribute('href')) ?? ''
    expect(href.startsWith('https://wa.me/?text=')).toBe(true)
    const text = decodeURIComponent(href.slice('https://wa.me/?text='.length))
    expect(text).toContain('Hemo Conecta')
    expect(text).toContain(new URL(page.url()).origin)
    await expect(link).toHaveAttribute('target', '_blank')
  }
  await expect(page.getByRole('button', { name: 'Corrigir resposta' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Voltar ao início' })).toBeVisible()
}

test.describe('Triagem de doadores', () => {
  test('caminho elegível até o formulário de cadastro', async ({ page }, testInfo) => {
    await page.clock.setFixedTime(TODAY)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Hemo Conecta' })).toBeVisible()
    await shot(page, testInfo, '01-boas-vindas', 'Página inicial de boas-vindas')
    await page.getByRole('button', { name: 'Iniciar triagem' }).click()

    await expectQuestion(page, 'Qual é o seu sexo biológico?')
    await expect(page.getByText('Pergunta 1', { exact: true })).toBeVisible()
    const firstProgress = await progress(page)
    expect(firstProgress).toBe(33)
    await page.getByRole('button', { name: 'Feminino', exact: true }).click()
    // Button colors fade (transition-all); wait for the enabled blue before the screenshot.
    await expect(page.getByRole('button', { name: 'Continuar' })).toHaveCSS('background-color', 'rgb(37, 99, 235)')
    await shot(page, testInfo, '02-pergunta-sexo', 'Primeira pergunta: sexo biológico com a opção Feminino selecionada')
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expectQuestion(page, 'Qual é a sua idade?')
    // No jumping total (Titan #931): just the question number.
    await expect(page.getByText('Pergunta 2', { exact: true })).toBeVisible()
    await expect(page.getByText(/Pergunta \d+ de \d+/)).toHaveCount(0)
    expect(await progress(page)).toBeGreaterThan(firstProgress)
    await page.getByLabel('Idade em anos').fill('25')
    await shot(page, testInfo, '03-pergunta-idade', 'Pergunta de idade')
    await page.getByRole('button', { name: 'Continuar' }).click()

    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '60')
    await choose(page, 'Você já doou sangue alguma vez?', 'Sim')

    await expectQuestion(page, 'Quando foi a sua última doação de sangue?')
    await page.getByLabel('Data da última doação').fill('2026-08-01')
    await shot(page, testInfo, '04-pergunta-ultima-doacao', 'Data da última doação')
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expectQuestion(page, /gripe, resfriado, febre ou sintomas de Covid-19/)
    await shot(page, testInfo, '05-pergunta-sintomas', 'Sintomas de gripe, febre ou Covid-19')
    await page.getByRole('button', { name: 'Não', exact: true }).click()
    await page.getByRole('button', { name: 'Continuar' }).click()

    await choose(page, /bebida alcoólica/, 'Não')
    await choose(page, /menos de 6 horas/, 'Não')
    await choose(page, /procedimento no dentista/, 'Não')
    await choose(page, 'Você está grávida?', 'Não')
    await choose(page, /teve bebê/, 'Não')
    await choose(page, /tatuagem/, 'Não')
    await choose(page, /cirurgia com internação/, 'Não')
    await choose(page, /transfusão de sangue/, 'Não')
    await choose(page, /região com malária/, 'Não')

    await expectQuestion(page, 'Alguma destas situações se aplica a você?')
    // Step 2 of 3 spans 33% → 66%; the last question is close to the end of the step.
    expect(await progress(page)).toBeGreaterThanOrEqual(64)
    await shot(page, testInfo, '06-pergunta-impedimentos-definitivos', 'Pergunta sobre impedimentos definitivos')
    await page.getByRole('button', { name: 'Não', exact: true }).click()
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Resultado da triagem' })).toBeVisible()
    await page.getByLabel('Nome completo').fill('Maria da Silva')
    await page.getByLabel('CEP ou Bairro/Cidade').fill('Centro, Curitiba')
    await page.getByLabel('Telefone com DDD').fill('(41) 99999-0000')
    await shot(page, testInfo, '07-formulario-cadastro', 'Elegível: formulário de cadastro')

    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
  })

  test('menor de 18 anos é informado sobre autorização do responsável', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    await expectQuestion(page, 'Qual é a sua idade?')
    await page.getByLabel('Idade em anos').fill('17')
    await expect(page.getByText(/autorização formal do seu responsável legal/)).toBeVisible()
    await shot(page, testInfo, '08-aviso-responsavel-legal', 'Aviso para doadores de 16 e 17 anos')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expectQuestion(page, 'Qual é o seu peso?')
  })

  test('interrupção temporária mostra a data de retorno', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '30')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '80')
    await choose(page, 'Você já doou sangue alguma vez?', 'Sim')
    await fill(page, 'Quando foi a sua última doação de sangue?', 'Data da última doação', '2026-11-01')

    await expect(page.getByRole('heading', { level: 1, name: 'Você ainda pode salvar vidas' })).toBeVisible()
    await expect(page.getByText('Pausa temporária')).toBeVisible()
    await expect(page.getByTestId('return-date')).toHaveText('31 de dezembro de 2026')
    await expect(page.getByText(/lembrete para quando chegar o dia/)).toBeVisible()
    await expect(page.getByText(/intervalo mínimo entre doações é de 60 dias/)).toBeVisible()
    await expectShareLinks(page)
    await shot(page, testInfo, '09-interrupcao-temporaria', 'Impedimento temporário: data de retorno e convite para ajudar')

    await page.getByRole('button', { name: 'Corrigir resposta' }).click()
    await expectQuestion(page, 'Quando foi a sua última doação de sangue?')
  })

  test('interrupção definitiva', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '40')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '75')
    await choose(page, 'Você já doou sangue alguma vez?', 'Não')
    await choose(page, /gripe, resfriado, febre/, 'Não')
    await choose(page, /bebida alcoólica/, 'Não')
    await choose(page, /menos de 6 horas/, 'Não')
    await choose(page, /procedimento no dentista/, 'Não')
    await choose(page, /tatuagem/, 'Não')
    await choose(page, /cirurgia com internação/, 'Não')
    await choose(page, /transfusão de sangue/, 'Não')
    await choose(page, /região com malária/, 'Não')
    await choose(page, 'Alguma destas situações se aplica a você?', 'Sim')

    await expect(page.getByRole('heading', { level: 1, name: 'Você ainda pode salvar vidas' })).toBeVisible()
    await expect(page.getByText('Outra forma de ajudar')).toBeVisible()
    await expect(page.getByTestId('return-date')).toHaveCount(0)
    // The sensitive answer is never restated on screen.
    await expect(page.getByText(/hepatite|HIV|HTLV|Chagas|drogas/i)).toHaveCount(0)
    await expectShareLinks(page)
    await shot(page, testInfo, '10-interrupcao-definitiva', 'Impedimento definitivo: convite para ajudar de outro jeito')

    await page.getByRole('button', { name: 'Voltar ao início' }).click()
    await expect(page.getByRole('button', { name: 'Iniciar triagem' })).toBeVisible()
  })

  test('limite de peso: 49 kg interrompe, 50 kg segue', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '22')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '49,9')

    await expect(page.getByText('Pausa temporária')).toBeVisible()
    await expect(page.getByText(/peso mínimo para doar é 50 kg/)).toBeVisible()
    await shot(page, testInfo, '11-interrupcao-peso', 'Peso abaixo de 50 kg interrompe a triagem')

    await page.getByRole('button', { name: 'Corrigir resposta' }).click()
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '50')
    await expectQuestion(page, 'Você já doou sangue alguma vez?')
    await shot(page, testInfo, '12-peso-50kg-aceito', 'Peso de exatamente 50 kg é aceito')
  })

  test('opção selecionada é visualmente distinta e Continuar desabilitado é cinza', async ({ page }, testInfo) => {
    await start(page)
    await expectQuestion(page, 'Qual é o seu sexo biológico?')
    const continuar = page.getByRole('button', { name: 'Continuar' })
    const masculino = page.getByRole('button', { name: 'Masculino', exact: true })
    const feminino = page.getByRole('button', { name: 'Feminino', exact: true })

    // Disabled "Continuar" (Titan #933): neutral gray, not the primary blue.
    await expect(continuar).toBeDisabled()
    await expect(continuar).not.toHaveCSS('background-color', 'rgb(37, 99, 235)')
    await expect(continuar).toHaveCSS('cursor', 'not-allowed')
    await shot(page, testInfo, '13-continuar-desabilitado', 'Sem resposta: botão Continuar desabilitado em cinza')

    // Selected option (Titan #930): thick primary border, tinted background, bold text.
    await masculino.click()
    await expect(masculino).toHaveAttribute('aria-pressed', 'true')
    await expect(masculino).toHaveCSS('border-top-color', 'rgb(37, 99, 235)')
    await expect(masculino).toHaveCSS('border-top-width', '3px')
    await expect(masculino).toHaveCSS('background-color', 'rgb(219, 234, 254)')
    await expect(masculino).toHaveCSS('font-weight', '700')
    await expect(feminino).toHaveAttribute('aria-pressed', 'false')
    await expect(feminino).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(continuar).toBeEnabled()
    await expect(continuar).toHaveCSS('background-color', 'rgb(37, 99, 235)')
    await page.mouse.move(0, 0)
    await shot(page, testInfo, '14-opcao-selecionada', 'Opção Masculino selecionada: borda azul, fundo azul-claro e check')
  })

  test('a barra de progresso avança a cada resposta e só volta com Voltar', async ({ page }) => {
    await start(page)
    const seen: number[] = [await progress(page)]
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    seen.push(await progress(page))
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '30')
    seen.push(await progress(page))
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '80')
    seen.push(await progress(page))
    await choose(page, 'Você já doou sangue alguma vez?', 'Não')
    await expectQuestion(page, /gripe, resfriado, febre/)
    await expect(page.getByText('Pergunta 5', { exact: true })).toBeVisible()
    seen.push(await progress(page))
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1])

    await page.getByRole('button', { name: 'Voltar' }).click()
    await expectQuestion(page, 'Você já doou sangue alguma vez?')
    expect(await progress(page)).toBe(seen[3])
  })

  test('65 anos sem doação anterior recebe convite para ajudar', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '65')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '68')
    await choose(page, 'Você já doou sangue alguma vez?', 'Não')

    await expect(page.getByRole('heading', { level: 1, name: 'Você ainda pode salvar vidas' })).toBeVisible()
    await expect(page.getByTestId('reason')).toContainText('primeira doação de sangue precisa acontecer até os 60 anos')
    await expect(page.getByTestId('invitation')).toContainText('Familiares e amigos de 16 a 60 anos podem fazer a primeira doação')
    await expectShareLinks(page)
    await shot(page, testInfo, '15-convite-65-anos-primeira-doacao', '65 anos, nunca doou: convite para familiares e amigos de 16 a 60 anos')

    await page.getByRole('button', { name: 'Corrigir resposta' }).click()
    await expectQuestion(page, 'Você já doou sangue alguma vez?')
  })
})
