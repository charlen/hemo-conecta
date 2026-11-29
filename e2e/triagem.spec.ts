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
  await page.screenshot({ path: file, fullPage: true })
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

async function fill(page: Page, question: string | RegExp, label: string, value: string) {
  await expectQuestion(page, question)
  await page.getByLabel(label).fill(value)
  await page.getByRole('button', { name: 'Continuar' }).click()
}

test.describe('Triagem de doadores', () => {
  test('caminho elegível até o formulário de cadastro', async ({ page }, testInfo) => {
    await page.clock.setFixedTime(TODAY)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Hemo Conecta' })).toBeVisible()
    await shot(page, testInfo, '01-boas-vindas', 'Página inicial de boas-vindas')
    await page.getByRole('button', { name: 'Iniciar triagem' }).click()

    await expectQuestion(page, 'Qual é o seu sexo biológico?')
    await page.getByRole('button', { name: 'Feminino', exact: true }).click()
    await shot(page, testInfo, '02-pergunta-sexo', 'Primeira pergunta: sexo biológico')
    await page.getByRole('button', { name: 'Continuar' }).click()

    await expectQuestion(page, 'Qual é a sua idade?')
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

    await expect(page.getByText('Impedimento temporário')).toBeVisible()
    await expect(page.getByTestId('return-date')).toHaveText('31 de dezembro de 2026')
    await expect(page.getByText(/intervalo mínimo entre doações é de 60 dias/)).toBeVisible()
    await shot(page, testInfo, '09-interrupcao-temporaria', 'Impedimento temporário com data de retorno')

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

    await expect(page.getByText('Impedimento definitivo')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Neste caso, a doação de sangue não é possível' })).toBeVisible()
    await expect(page.getByTestId('return-date')).toHaveCount(0)
    await shot(page, testInfo, '10-interrupcao-definitiva', 'Impedimento definitivo')

    await page.getByRole('button', { name: 'Voltar ao início' }).click()
    await expect(page.getByRole('button', { name: 'Iniciar triagem' })).toBeVisible()
  })

  test('limite de peso: 49 kg interrompe, 50 kg segue', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '22')
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '49,9')

    await expect(page.getByText('Impedimento temporário')).toBeVisible()
    await expect(page.getByText(/peso mínimo para doar é 50 kg/)).toBeVisible()
    await shot(page, testInfo, '11-interrupcao-peso', 'Peso abaixo de 50 kg interrompe a triagem')

    await page.getByRole('button', { name: 'Corrigir resposta' }).click()
    await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '50')
    await expectQuestion(page, 'Você já doou sangue alguma vez?')
    await shot(page, testInfo, '12-peso-50kg-aceito', 'Peso de exatamente 50 kg é aceito')
  })
})
