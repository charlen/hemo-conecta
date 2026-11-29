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

/** Same-day conditions that must never be asked in the screening (Titan #936). */
const SAME_DAY = /dormiu|dormir|sono|alcoólica|gripe|resfriado|febre|covid|dentista|odontol/i

async function expectQuestion(page: Page, text: string | RegExp) {
  const heading = page.getByRole('heading', { level: 2, name: text })
  await expect(heading).toBeVisible()
  expect(await heading.textContent()).not.toMatch(SAME_DAY)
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

async function expectShareLinksOnly(page: Page) {
  for (const name of [/Compartilhar no WhatsApp/, /Indicar alguém/]) {
    const link = page.getByRole('link', { name })
    await expect(link).toBeVisible()
    expect((await link.getAttribute('href')) ?? '').toMatch(/^https:\/\/wa\.me\/\?text=/)
  }
}

async function expectRegistrationForm(page: Page) {
  await expect(page.getByRole('heading', { level: 1, name: 'Seu cadastro de doador' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'No dia da doação' })).toBeVisible()
  const tips = page.getByTestId('donation-day-tips')
  await expect(tips).toContainText('Durma pelo menos 6 horas na noite anterior.')
  await expect(tips).toContainText('Não tome bebida alcoólica nas 12 horas antes da doação.')
  await expect(tips).toContainText('Esteja alimentado e evite comida gordurosa nas 3 horas antes.')
  await expect(tips).toContainText('Esteja sem sintomas de gripe, resfriado ou febre.')
  await expect(tips).toContainText('Leve um documento oficial com foto.')
  await expect(tips).toContainText('avise na triagem do hemocentro')
  await expect(page.getByLabel('Nome completo')).toBeVisible()
}

async function fillContact(page: Page) {
  await page.getByLabel('Nome completo').fill('Maria da Silva')
  await page.getByLabel('CEP ou Bairro/Cidade').fill('Centro, Curitiba')
  await page.getByLabel('Telefone com DDD').fill('(41) 99999-0000')
}

/** Common tail of the screening for someone with no further impediment. */
async function answerRemainingNo(page: Page) {
  await choose(page, /fez tatuagem/, 'Não fiz nenhum deles')
  await choose(page, /cirurgia com internação/, 'Não fiz cirurgia')
  await choose(page, /recebeu transfusão/, 'Não recebi')
  await choose(page, /região com malária/, 'Não estive')
  await choose(page, 'Alguma destas situações já aconteceu com você?', 'Não, nenhuma delas')
}

type Body = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Mocks POST /api/v1/donors (no real backend) and collects the parsed request bodies.
 * `delayMs` keeps the request pending to observe the sending state.
 */
async function mockRegister(page: Page, status: number, body: unknown = { id: 'e2e-id', status: 'registered' }, headers: Record<string, string> = {}, delayMs = 0) {
  const requests: Body[] = []
  await page.route('**/api/v1/donors', async (route) => {
    requests.push(route.request().postDataJSON())
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs))
    await route.fulfill({ status, contentType: 'application/json', headers, body: JSON.stringify(body) })
  })
  return requests
}

/** Shortest path to the registration form: man, 30, first donation, nothing else. */
async function reachForm(page: Page) {
  await start(page)
  await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
  await fill(page, 'Qual é a sua idade?', 'Idade em anos', '30')
  await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '80')
  await choose(page, 'Você já doou sangue alguma vez?', 'Não, nunca doei')
  await answerRemainingNo(page)
  await expectRegistrationForm(page)
}

test.describe('Triagem de doadores', () => {
  test('caminho elegível até o formulário de cadastro, sem perguntas do dia da doação', async ({ page }, testInfo) => {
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
    await choose(page, 'Você já doou sangue alguma vez?', 'Sim, já doei')

    await expectQuestion(page, 'Quando foi a sua última doação de sangue?')
    await page.getByLabel('Data da última doação').fill('2026-08-01')
    await shot(page, testInfo, '04-pergunta-ultima-doacao', 'Data da última doação')
    await page.getByRole('button', { name: 'Continuar' }).click()

    // Straight from the last donation to pregnancy: no sleep, alcohol, flu or dentist (Titan #936).
    await choose(page, 'Você está grávida?', 'Não estou grávida')
    await choose(page, /teve bebê/, 'Não tive bebê nesse período')

    // Descriptive options instead of a bare Sim/Não (Titan #937).
    await expectQuestion(page, /fez tatuagem/)
    await expect(page.getByRole('button', { name: 'Sim', exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Não fiz nenhum deles', exact: true }).click()
    await shot(page, testInfo, '05-pergunta-tatuagem', 'Tatuagem ou piercing: opções descritivas, "Não fiz nenhum deles" selecionada')
    await page.getByRole('button', { name: 'Continuar' }).click()

    await choose(page, /cirurgia com internação/, 'Não fiz cirurgia')
    await choose(page, /recebeu transfusão/, 'Não recebi')
    await choose(page, /região com malária/, 'Não estive')

    await expectQuestion(page, 'Alguma destas situações já aconteceu com você?')
    // Step 2 of 3 spans 33% → 66%; the last question is close to the end of the step.
    expect(await progress(page)).toBeGreaterThanOrEqual(63)
    await shot(page, testInfo, '06-pergunta-impedimentos-definitivos', 'Pergunta sobre impedimentos definitivos')
    await page.getByRole('button', { name: 'Não, nenhuma delas', exact: true }).click()
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expectRegistrationForm(page)
    await expect(page.getByTestId('availability')).toHaveCount(0)
    await expect(page.getByText('Parabéns, você pode doar').first()).toBeAttached()
    await fillContact(page)
    // Consent (Titan #816) starts unchecked and is required: submit stays disabled.
    await expect(page.getByRole('checkbox', { name: /Autorizo o hemocentro/ })).not.toBeChecked()
    await expect(page.getByRole('button', { name: 'Confirmar cadastro' })).toBeDisabled()
    await shot(page, testInfo, '07-formulario-cadastro', 'Elegível: formulário de cadastro com dicas, autorização de contato desmarcada e "Como usamos seus dados"')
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

  test('última doação há 30 dias: segue para o cadastro com a data de disponibilidade', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '30')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '80')
    await choose(page, 'Você já doou sangue alguma vez?', 'Sim, já doei')
    await fill(page, 'Quando foi a sua última doação de sangue?', 'Data da última doação', '2026-11-01')
    // No interruption: the screening goes on.
    await answerRemainingNo(page)

    await expectRegistrationForm(page)
    const availability = page.getByTestId('availability')
    await expect(availability.getByRole('heading', { name: 'Disponível para doar a partir de' })).toBeVisible()
    await expect(page.getByTestId('available-from')).toHaveText('31 de dezembro de 2026')
    await expect(availability).toHaveAttribute('data-available-from', '2026-12-31')
    await expect(page.getByTestId('deferral-reasons')).toContainText('Intervalo entre doações')
    await expect(page.getByTestId('deferral-reasons')).toContainText('60 dias')
    await expect(page.getByText('Pausa temporária')).toHaveCount(0)
    await fillContact(page)
    await shot(page, testInfo, '09-cadastro-disponivel-a-partir', 'Última doação há 30 dias: cadastro com "Disponível para doar a partir de 31 de dezembro de 2026"')

    const requests = await mockRegister(page, 201)
    await page.getByRole('checkbox', { name: /Autorizo o hemocentro/ }).check()
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastro recebido!' })).toBeVisible()
    await expect(page.getByTestId('success-available-from')).toContainText('31 de dezembro de 2026')
    const body = requests[0]
    expect(body.available_from).toBe('2026-12-31')
    expect(body.triage).toEqual({
      sex: 'Masculino',
      age: 30,
      donated_before: true,
      deferrals: [{ reason_code: 'lastDonationDate', until: '2026-12-31' }]
    })
    await shot(page, testInfo, '20-cadastro-recebido-com-data', 'Cadastro recebido: o hemocentro chama pelo WhatsApp a partir de 31 de dezembro de 2026')
  })

  test('vários prazos: vale a data mais distante', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '34')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '62')
    await choose(page, 'Você já doou sangue alguma vez?', 'Sim, já doei')
    await fill(page, 'Quando foi a sua última doação de sangue?', 'Data da última doação', '2026-11-01') // → 30/01/2027
    await choose(page, 'Você está grávida?', 'Não estou grávida')
    await choose(page, /teve bebê/, 'Não tive bebê nesse período')
    await choose(page, /fez tatuagem/, 'Sim, fiz')
    await fill(page, /Quando foi a tatuagem/, 'Data da tatuagem ou piercing', '2026-03-10') // → 10/03/2027
    await choose(page, /cirurgia com internação/, 'Não fiz cirurgia')
    await choose(page, /recebeu transfusão/, 'Não recebi')
    await choose(page, /região com malária/, 'Sim, estive') // → 31/12/2026
    await choose(page, 'Alguma destas situações já aconteceu com você?', 'Não, nenhuma delas')

    await expectRegistrationForm(page)
    await expect(page.getByTestId('available-from')).toHaveText('10 de março de 2027')
    const reasons = page.getByTestId('deferral-reasons').getByRole('listitem')
    await expect(reasons).toHaveCount(3)
    await expect(reasons.nth(0)).toContainText('Intervalo entre doações')
    await expect(reasons.nth(0)).toContainText('A partir de 30 de janeiro de 2027')
    await expect(reasons.nth(1)).toContainText('Tatuagem, micropigmentação ou piercing')
    await expect(reasons.nth(2)).toContainText('Viagem a região com malária')
    await shot(page, testInfo, '10-cadastro-varios-prazos', 'Vários prazos: disponível a partir da data mais distante (10 de março de 2027)')
  })

  test('gestação: cadastro sem data, com orientação do hemocentro', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '28')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '64')
    await choose(page, 'Você já doou sangue alguma vez?', 'Não, nunca doei')
    await choose(page, 'Você está grávida?', 'Sim, estou grávida')
    // Birth questions are skipped for pregnant women.
    await answerRemainingNo(page)

    await expectRegistrationForm(page)
    await expect(page.getByTestId('available-from')).toHaveCount(0)
    await expect(page.getByTestId('availability-note')).toHaveText(
      'Disponível para doar após a gestação e o período de amamentação — o hemocentro vai orientar.'
    )
    await expect(page.getByTestId('availability')).toHaveAttribute('data-available-from', '')
    await shot(page, testInfo, '11-cadastro-gestacao', 'Gestação: cadastro sem data, disponível após a gestação e a amamentação')
  })

  test('interrupção definitiva com convite para ajudar', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '40')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '75')
    await choose(page, 'Você já doou sangue alguma vez?', 'Não, nunca doei')
    await choose(page, /fez tatuagem/, 'Não fiz nenhum deles')
    await choose(page, /cirurgia com internação/, 'Não fiz cirurgia')
    await choose(page, /recebeu transfusão/, 'Não recebi')
    await choose(page, /região com malária/, 'Não estive')
    await choose(page, 'Alguma destas situações já aconteceu com você?', 'Sim, pelo menos uma')

    await expect(page.getByRole('heading', { level: 1, name: 'Você ainda pode salvar vidas' })).toBeVisible()
    await expect(page.getByText('Outra forma de ajudar')).toBeVisible()
    await expect(page.getByLabel('Nome completo')).toHaveCount(0)
    // The sensitive answer is never restated on screen.
    await expect(page.getByText(/hepatite|HIV|HTLV|Chagas|drogas/i)).toHaveCount(0)
    await expectShareLinks(page)
    await shot(page, testInfo, '12-interrupcao-definitiva', 'Impedimento definitivo: convite para ajudar de outro jeito')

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
    await expectShareLinks(page)
    await shot(page, testInfo, '13-interrupcao-peso', 'Peso abaixo de 50 kg interrompe a triagem, com convite para ajudar')

    await page.getByRole('button', { name: 'Corrigir resposta' }).click()
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '50')
    await expectQuestion(page, 'Você já doou sangue alguma vez?')
    await shot(page, testInfo, '14-peso-50kg-aceito', 'Peso de exatamente 50 kg é aceito')
  })

  test('menor de 16 anos: pausa temporária com convite', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '15')

    await expect(page.getByText('Pausa temporária')).toBeVisible()
    await expect(page.getByTestId('reason')).toContainText('permitida a partir dos 16 anos')
    await expect(page.getByLabel('Nome completo')).toHaveCount(0)
    await expectShareLinks(page)
    await shot(page, testInfo, '15-interrupcao-menor-16', 'Menor de 16 anos: pausa temporária, sem cadastro, com convite para ajudar')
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
    await shot(page, testInfo, '16-continuar-desabilitado', 'Sem resposta: botão Continuar desabilitado em cinza')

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
    await shot(page, testInfo, '17-opcao-selecionada', 'Opção Masculino selecionada: borda azul, fundo azul-claro e check')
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
    await choose(page, 'Você já doou sangue alguma vez?', 'Não, nunca doei')
    await expectQuestion(page, /fez tatuagem/)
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
    await choose(page, 'Você já doou sangue alguma vez?', 'Não, nunca doei')

    await expect(page.getByRole('heading', { level: 1, name: 'Você ainda pode salvar vidas' })).toBeVisible()
    await expect(page.getByTestId('reason')).toContainText('primeira doação de sangue precisa acontecer até os 60 anos')
    await expect(page.getByTestId('invitation')).toContainText('Familiares e amigos de 16 a 60 anos podem fazer a primeira doação')
    await expectShareLinks(page)
    await shot(page, testInfo, '18-convite-65-anos-primeira-doacao', '65 anos, nunca doou: convite para familiares e amigos de 16 a 60 anos')

    await page.getByRole('button', { name: 'Corrigir resposta' }).click()
    await expectQuestion(page, 'Você já doou sangue alguma vez?')
  })
})

test.describe('Envio do cadastro (API simulada)', () => {
  test('sucesso: envia o payload exato e mostra "Cadastro recebido!"', async ({ page }, testInfo) => {
    await reachForm(page)
    const requests = await mockRegister(page, 201, { id: 'e2e-id', status: 'registered' }, {}, 600)
    await fillContact(page)
    const submit = page.getByRole('button', { name: 'Confirmar cadastro' })
    const consent = page.getByRole('checkbox', { name: /Autorizo o hemocentro/ })
    await expect(consent).not.toBeChecked()
    await expect(submit).toBeDisabled()
    await expect(page.getByTestId('data-use')).toContainText('responda SAIR no WhatsApp')
    await expect(page.getByTestId('data-use')).toContainText('tipo sanguíneo (se você informar)')
    // Blood type is optional (Titan #815): "Não sei" starts selected and is not sent.
    await expect(page.getByRole('button', { name: 'Não sei', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await consent.check()
    await expect(submit).toBeEnabled()
    await page.mouse.move(0, 0)
    await shot(page, testInfo, '19-formulario-com-autorizacao', 'Formulário preenchido com a autorização de contato pelo WhatsApp marcada')

    await submit.click()
    // Sending state: no double submit.
    const sending = page.getByRole('button', { name: 'Enviando cadastro…' })
    await expect(sending).toBeDisabled()
    await sending.click({ force: true }).catch(() => {})
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastro recebido!' })).toBeVisible()
    expect(requests).toHaveLength(1)

    expect(requests[0]).toEqual({
      name: 'Maria da Silva',
      phone: '(41) 99999-0000',
      location: 'Centro, Curitiba',
      triage: { sex: 'Masculino', age: 30, donated_before: false, deferrals: [] },
      consent: { whatsapp_contact: true, text_version: '2026-11-29-v2', accepted_at: TODAY.toISOString() },
      website: ''
    })
    expect(JSON.stringify(requests[0])).not.toMatch(/permanent|weight/i)
    expect(requests[0]).not.toHaveProperty('blood_type')

    const success = page.getByTestId('registration-success')
    await expect(success).toContainText('vai chamar você pelo WhatsApp')
    await expect(success).toContainText('(41) 99999-0000')
    await expect(page.getByTestId('success-available-from')).toHaveCount(0)
    await expect(page.getByLabel('Nome completo')).toHaveCount(0)
    await expectShareLinksOnly(page)
    await shot(page, testInfo, '21-cadastro-recebido', 'Cadastro recebido: próximos passos, dicas do dia da doação e convite para compartilhar')
  })

  test('tipo sanguíneo: o tipo escolhido vai como blood_type; "Não sei" omite o campo', async ({ page }, testInfo) => {
    await reachForm(page)
    const requests = await mockRegister(page, 422, {
      error: 'validation_failed',
      fields: { blood_type: 'tipo sanguíneo inválido' }
    })
    await fillContact(page)
    const group = page.getByRole('group', { name: 'Tipo sanguíneo (se souber)' })
    await expect(group).toHaveAccessibleDescription(/chamar você quando seu tipo estiver em falta/)
    const buttons = group.getByRole('button')
    await expect(buttons).toHaveText(['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+', 'Não sei'].map((t) => new RegExp(`^${t.replace('+', '\\+')}`)))
    const naoSei = group.getByRole('button', { name: 'Não sei', exact: true })
    const abPos = group.getByRole('button', { name: 'AB+ (AB positivo)', exact: true })
    await expect(naoSei).toHaveAttribute('aria-pressed', 'true')

    // Same selected style as the screening options.
    await abPos.click()
    await expect(abPos).toHaveAttribute('aria-pressed', 'true')
    await expect(abPos).toHaveCSS('border-top-color', 'rgb(37, 99, 235)')
    await expect(abPos).toHaveCSS('background-color', 'rgb(219, 234, 254)')
    await expect(naoSei).toHaveAttribute('aria-pressed', 'false')
    await page.getByRole('checkbox', { name: /Autorizo o hemocentro/ }).check()
    await page.mouse.move(0, 0)
    await shot(page, testInfo, '26-tipo-sanguineo-selecionado', 'Cadastro com o tipo sanguíneo AB+ selecionado (campo opcional)')

    // 422 on blood_type: inline error on the field, focus on the group.
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByTestId('form-error')).toHaveText('Alguns dados precisam de correção: veja a mensagem embaixo de cada campo destacado em vermelho.')
    await expect(group).toHaveAccessibleDescription(/Tipo sanguíneo inválido/)
    await expect(group).toBeFocused()
    expect(requests[0].blood_type).toBe('AB+')
    await shot(page, testInfo, '27-erro-tipo-sanguineo', 'Erro do servidor (422) no tipo sanguíneo mostrado no próprio campo')

    // Choosing again clears the error; "Não sei" omits the field.
    await naoSei.click()
    await expect(group).not.toHaveAccessibleDescription(/inválido/)
    await page.unroute('**/api/v1/donors')
    const accepted = await mockRegister(page, 201)
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastro recebido!' })).toBeVisible()
    expect(accepted).toHaveLength(1)
    expect(accepted[0]).not.toHaveProperty('blood_type')
  })

  test('tipo sanguíneo O- é enviado exatamente como "O-"', async ({ page }) => {
    await reachForm(page)
    const requests = await mockRegister(page, 201)
    await fillContact(page)
    await page.getByRole('button', { name: 'O- (O negativo)', exact: true }).click()
    await page.getByRole('checkbox', { name: /Autorizo o hemocentro/ }).check()
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Cadastro recebido!' })).toBeVisible()
    expect(requests[0]).toMatchObject({ name: 'Maria da Silva', location: 'Centro, Curitiba', blood_type: 'O-' })
  })

  test('422: mensagens do servidor aparecem em cada campo', async ({ page }, testInfo) => {
    await reachForm(page)
    await mockRegister(page, 422, {
      error: 'validation_failed',
      fields: {
        name: 'deve ter entre 3 e 120 caracteres',
        phone: 'telefone brasileiro inválido: informe DDD + número (10 ou 11 dígitos)'
      }
    })
    // Values that pass the client checks (Titan #948) but the (mocked) server refuses.
    await page.getByLabel('Nome completo').fill('Ana')
    await page.getByLabel('CEP ou Bairro/Cidade').fill('Centro, Curitiba')
    await page.getByLabel('Telefone com DDD').fill('(41) 1234-5678')
    await page.getByRole('checkbox', { name: /Autorizo o hemocentro/ }).check()
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()

    const nome = page.getByLabel('Nome completo')
    const telefone = page.getByLabel('Telefone com DDD')
    await expect(nome).toHaveAttribute('aria-invalid', 'true')
    await expect(nome).toHaveAccessibleDescription('Deve ter entre 3 e 120 caracteres')
    await expect(telefone).toHaveAccessibleDescription(/Telefone brasileiro inválido/)
    await expect(page.getByLabel('CEP ou Bairro/Cidade')).not.toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByTestId('form-error')).toHaveText('Alguns dados precisam de correção: veja a mensagem embaixo de cada campo destacado em vermelho.')
    await expect(nome).toBeFocused()
    await shot(page, testInfo, '22-erros-no-formulario', 'Erros do servidor (422) mostrados ao lado de cada campo')

    // Editing a field clears its error.
    await nome.fill('Alice Souza')
    await expect(nome).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('429: pede para tentar em instantes', async ({ page }, testInfo) => {
    await reachForm(page)
    await mockRegister(page, 429, { error: 'rate_limited' }, { 'Retry-After': '60' })
    await fillContact(page)
    await page.getByRole('checkbox', { name: /Autorizo o hemocentro/ }).check()
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByRole('alert')).toHaveText(/^Muitas tentativas seguidas em pouco tempo. Aguarde um minuto/)
    await expect(page.getByRole('button', { name: 'Confirmar cadastro' })).toBeEnabled()
    await shot(page, testInfo, '23-muitas-tentativas', 'Limite de tentativas (429): mensagem amigável para tentar em instantes')
  })

  test('falha de rede ou 5xx: mensagem para tentar de novo', async ({ page }) => {
    await reachForm(page)
    await page.route('**/api/v1/donors', (route) => route.abort('failed'))
    await fillContact(page)
    await page.getByRole('checkbox', { name: /Autorizo o hemocentro/ }).check()
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByRole('alert')).toContainText('Não conseguimos enviar agora')
  })

  test('página "Não quero mais receber mensagens" com confirmação neutra', async ({ page }, testInfo) => {
    await reachForm(page)
    const link = page.getByTestId('data-use').getByRole('link', { name: /Não quero mais receber mensagens/ })
    await expect(link).toHaveAttribute('href', '#/sair')

    const bodies: Body[] = []
    await page.route('**/api/v1/donors/opt-out', async (route) => {
      bodies.push(route.request().postDataJSON())
      await route.fulfill({ status: 202, contentType: 'application/json', body: '{"status":"accepted"}' })
    })
    await page.goto('/#/sair')
    await expect(page.getByRole('heading', { level: 1, name: 'Não quero mais receber mensagens' })).toBeVisible()
    await expect(page.getByRole('progressbar')).toHaveCount(0)
    const submit = page.getByRole('button', { name: 'Parar de receber mensagens' })
    await expect(submit).toBeDisabled()
    await page.getByLabel('Telefone com DDD').fill('(41) 99999-0000')
    await page.mouse.move(0, 0)
    await shot(page, testInfo, '24-sair-formulario', 'Página "Não quero mais receber mensagens" com o telefone preenchido')
    await submit.click()
    await expect(page.getByTestId('opt-out-done')).toContainText('Se este número estiver cadastrado')
    expect(bodies).toEqual([{ phone: '(41) 99999-0000' }])
    await shot(page, testInfo, '25-sair-confirmacao', 'Pedido para não receber mensagens: confirmação neutra')

    // Same tab: the flow state is kept, so the person is back on the form.
    await page.getByRole('link', { name: 'Voltar ao site' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Seu cadastro de doador' })).toBeVisible()
  })
})
