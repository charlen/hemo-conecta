import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, type TestInfo } from '@playwright/test'

/** Shared helpers of heuristicas.spec.ts and apresentacao.spec.ts (Titan #948). */

export const TODAY = new Date('2026-12-01T10:00:00-03:00')
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']
const BLOCKING = new Set(['moderate', 'serious', 'critical'])

/** Gallery screenshot: e2e/shots/<project>/NN-name.png + .png.title. */
export async function shot(page: Page, testInfo: TestInfo, name: string, title: string, fullPage = true) {
  const dir = path.join(testInfo.project.testDir, 'shots', testInfo.project.name)
  await mkdir(dir, { recursive: true })
  const file = path.join(dir, `${name}.png`)
  await page.screenshot({ path: file, fullPage, animations: 'disabled' })
  await writeFile(`${file}.title`, `${title}\n`, 'utf8')
}

/** axe-core (WCAG 2.2 AA + best practices): moderate, serious and critical violations fail. */
export async function audit(page: Page, testInfo: TestInfo, screen: string) {
  await page.evaluate(() =>
    document.getAnimations().forEach((a) => {
      try {
        a.finish()
      } catch {
        a.cancel()
      }
    })
  )
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const summary = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 10)
  }))
  const dir = path.join(testInfo.project.testDir, '..', 'test-results', 'a11y', testInfo.project.name)
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, `${screen}.json`), JSON.stringify(summary, null, 2), 'utf8')
  const line = summary.map((v) => `${v.id}(${v.impact}, ${v.targets.length})`).join(' ') || 'nenhuma'
  console.log(`[axe] ${testInfo.project.name} ${screen}: ${line}`)
  expect(summary.filter((v) => BLOCKING.has(v.impact ?? '')), `violações em ${screen}`).toEqual([])
}

export async function start(page: Page) {
  await page.clock.setFixedTime(TODAY)
  await page.goto('/')
  await page.getByRole('button', { name: 'Iniciar triagem' }).click()
}

export async function choose(page: Page, question: string | RegExp, option: string) {
  await expect(page.getByRole('heading', { level: 2, name: question })).toBeVisible()
  await page.getByRole('button', { name: option, exact: true }).click()
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
}

export async function fill(page: Page, question: string | RegExp, label: string, value: string) {
  await expect(page.getByRole('heading', { level: 2, name: question })).toBeVisible()
  await page.getByLabel(label).fill(value)
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
}

/** Man, 30, first donation, nothing else: the registration form. */
export async function reachForm(page: Page) {
  await start(page)
  await choose(page, 'Qual é o seu sexo biológico?', 'Masculino')
  await fill(page, 'Qual é a sua idade?', 'Idade em anos', '30')
  await fill(page, 'Qual é o seu peso?', 'Peso em quilogramas', '80')
  await choose(page, 'Você já doou sangue alguma vez?', 'Não, nunca doei')
  await choose(page, /fez tatuagem/, 'Não fiz nenhum deles')
  await choose(page, /cirurgia com internação/, 'Não fiz cirurgia')
  await choose(page, /recebeu transfusão/, 'Não recebi')
  await choose(page, /região com malária/, 'Não estive')
  await choose(page, 'Alguma destas situações já aconteceu com você?', 'Não, nenhuma delas')
  await expect(page.getByRole('heading', { level: 1, name: 'Seu cadastro de doador' })).toBeVisible()
}

export async function fillContact(page: Page) {
  await page.getByLabel('Nome completo').fill('Maria da Silva')
  await page.getByLabel('CEP ou Bairro/Cidade').fill('Centro, Curitiba')
  await page.getByLabel('Telefone com DDD').fill('(41) 99999-0000')
}

/** Counts requests to a path (all answered with `status`). */
export async function countRequests(page: Page, glob: string, status = 201): Promise<{ count: number }> {
  const counter = { count: 0 }
  await page.route(glob, async (route) => {
    counter.count += 1
    await route.fulfill({ status, contentType: 'application/json', body: '{"id":"x","status":"registered"}' })
  })
  return counter
}

export const isMobile = (testInfo: TestInfo) => testInfo.project.name === 'mobile'
