import { expect, test } from '@playwright/test'
import { audit, choose, countRequests, fill, fillContact, isMobile, reachForm, shot, start } from './helpers'

/** Nielsen heuristics improvements (Titan #948): help, shortcuts, errors, summary, masks, restart. */

test.describe('Heurísticas de Nielsen (Titan #948)', () => {
  test('"Por que perguntamos isso?" com fonte e atalhos 1/2 + Enter', async ({ page }, testInfo) => {
    await start(page)
    const heading = page.getByRole('heading', { level: 2, name: 'Qual é o seu sexo biológico?' })
    await expect(heading).toBeVisible()

    const why = page.getByText('Por que perguntamos isso?')
    await why.click()
    await expect(page.getByText(/repõe o sangue em tempos diferentes/)).toBeVisible()
    await expect(page.getByText(/Fonte: Portaria de Consolidação MS nº 5\/2017, Anexo IV; Ministério da Saúde\./)).toBeVisible()
    await audit(page, testInfo, 'pergunta-por-que')
    await shot(page, testInfo, '30-por-que-perguntamos', '"Por que perguntamos isso?" aberto com o motivo e a fonte (heurística 10)')

    // Shortcuts: digits pick the option, Enter continues (focus outside inputs/buttons).
    const hint = page.getByTestId('shortcuts-hint')
    if (isMobile(testInfo)) await expect(hint).toBeHidden()
    else await expect(hint).toHaveText('Atalho: tecle 1 a 2 para escolher e Enter para continuar.')
    await heading.focus()
    await page.keyboard.press('2')
    await expect(page.getByRole('button', { name: 'Feminino', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('button', { name: 'Feminino', exact: true })).toHaveAttribute('aria-keyshortcuts', '2')
    await page.keyboard.press('1')
    await expect(page.getByRole('button', { name: 'Masculino', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await page.mouse.move(0, 0)
    if (!isMobile(testInfo)) await shot(page, testInfo, '31-atalhos-teclado', 'Atalhos: cada opção mostra a tecla e a dica "tecle 1 a 2… Enter" (heurística 7)')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 2, name: 'Qual é a sua idade?' })).toBeVisible()
    // Typing digits in a field never triggers the shortcuts.
    await page.getByLabel('Idade em anos').pressSequentially('3')
    await expect(page.getByLabel('Idade em anos')).toHaveValue('3')
  })

  test('erros dizem o que aconteceu e como corrigir; letras não entram em números', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    const idade = page.getByLabel('Idade em anos')
    await idade.pressSequentially('a1b2')
    await expect(idade).toHaveValue('12')
    await idade.fill('200')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    const alert = page.getByRole('alert')
    await expect(alert).toHaveText('O valor 200 está fora do esperado: informe um número entre 1 e 120 anos.')
    await expect(idade).toHaveAttribute('aria-invalid', 'true')
    await expect(idade).toHaveAccessibleDescription(/fora do esperado/)
    await shot(page, testInfo, '32-erro-com-correcao', 'Erro específico: o que aconteceu e como corrigir (heurística 9)')
    await idade.fill('34')
    await expect(alert).toHaveCount(0)
  })

  test('Recomeçar pede confirmação; cancelar mantém as respostas', async ({ page }, testInfo) => {
    await start(page)
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    await fill(page, 'Qual é a sua idade?', 'Idade em anos', '34')
    await expect(page.getByRole('heading', { level: 2, name: 'Qual é o seu peso?' })).toBeVisible()

    await page.getByRole('button', { name: 'Recomeçar', exact: true }).click()
    const dialog = page.getByRole('alertdialog', { name: 'Recomeçar a triagem?' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Não, continuar daqui' })).toBeFocused()
    await audit(page, testInfo, 'confirmar-recomecar')
    await shot(page, testInfo, '33-confirmar-recomecar', 'Recomeçar pede confirmação, com foco em "Não, continuar daqui" (heurísticas 3 e 5)', false)

    // Esc cancels: same question, answers kept.
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await page.getByRole('button', { name: 'Voltar', exact: true }).click()
    await expect(page.getByLabel('Idade em anos')).toHaveValue('34')

    await page.getByRole('button', { name: 'Recomeçar', exact: true }).click()
    await dialog.getByRole('button', { name: 'Sim, recomeçar' }).click()
    await expect(page.getByRole('button', { name: 'Iniciar triagem' })).toBeVisible()
    await page.getByRole('button', { name: 'Iniciar triagem' }).click()
    await expect(page.getByRole('button', { name: 'Feminino', exact: true })).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByText('Pergunta 1', { exact: true })).toBeVisible()
  })

  test('resumo das respostas com "Alterar": volta direto ao cadastro e mantém os dados digitados', async ({ page }, testInfo) => {
    await reachForm(page)
    await fillContact(page)
    const summary = page.getByTestId('answers-summary')
    await summary.getByText(/Suas respostas da triagem \(9\)/).click()
    await expect(summary.getByText('30 anos')).toBeVisible()
    await expect(summary.getByText('Não, nunca doei')).toBeVisible()
    await audit(page, testInfo, 'cadastro-resumo')
    await summary.scrollIntoViewIfNeeded()
    await shot(page, testInfo, '34-resumo-respostas', 'Cadastro: "Suas respostas da triagem" com "Alterar" em cada resposta (heurísticas 3 e 6)')

    // Alterar idade: the field comes filled, Continuar goes straight back to the form.
    await summary.getByRole('button', { name: 'Alterar resposta: Idade' }).click()
    await expect(page.getByTestId('editing-notice')).toBeVisible()
    await expect(page.getByLabel('Idade em anos')).toHaveValue('30')
    await audit(page, testInfo, 'alterando-resposta')
    await shot(page, testInfo, '35-alterando-resposta', 'Alterando uma resposta: o valor anterior já vem preenchido (heurísticas 6 e 7)')
    await page.getByLabel('Idade em anos').fill('31')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Seu cadastro de doador' })).toBeVisible()
    await expect(page.getByLabel('Nome completo')).toHaveValue('Maria da Silva')
    await expect(page.getByLabel('Telefone com DDD')).toHaveValue('(41) 99999-0000')

    // A new "yes" opens only its follow-up question, then back to the form with the deferral.
    await page.getByTestId('answers-summary').getByText(/Suas respostas da triagem/).click()
    await page.getByRole('button', { name: 'Alterar resposta: Tatuagem ou piercing' }).click()
    await choose(page, /fez tatuagem/, 'Sim, fiz')
    await fill(page, /tatuagem, micropigmentação ou piercing mais recente/, 'Data da tatuagem ou piercing', '2026-09-01')
    await expect(page.getByTestId('available-from')).toHaveText('1 de setembro de 2027')
    await page.getByTestId('answers-summary').getByText(/Suas respostas da triagem \(10\)/).click()
    await expect(page.getByTestId('answers-summary').getByText('31 anos')).toBeVisible()

    // An answer that now interrupts is caught after editing (age 65, first donation).
    await page.getByRole('button', { name: 'Alterar resposta: Idade' }).click()
    await page.getByLabel('Idade em anos').fill('65')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(page.getByTestId('reason')).toContainText('primeira doação de sangue precisa acontecer até os 60 anos')
  })

  test('Voltar do cadastro abre a última pergunta, com a resposta lembrada', async ({ page }) => {
    await reachForm(page)
    await page.getByLabel('Nome completo').fill('Maria da Silva')
    await page.getByRole('button', { name: 'Voltar', exact: true }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Alguma destas situações já aconteceu com você?' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Não, nenhuma delas', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Voltar', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Não estive', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await page.getByRole('button', { name: 'Continuar', exact: true }).click()
    await expect(page.getByLabel('Nome completo')).toHaveValue('Maria da Silva')
  })

  test('máscaras de telefone e CEP; erro de telefone bloqueia o envio no próprio aparelho', async ({ page }, testInfo) => {
    await reachForm(page)
    const requests = await countRequests(page, '**/api/v1/donors')
    const telefone = page.getByLabel('Telefone com DDD')
    const local = page.getByLabel('CEP ou Bairro/Cidade')
    await page.getByLabel('Nome completo').fill('Maria da Silva')
    await local.pressSequentially('50030230')
    await expect(local).toHaveValue('50030-230')
    await telefone.pressSequentially('81988887777')
    await expect(telefone).toHaveValue('(81) 98888-7777')
    await telefone.fill('8198')
    await expect(telefone).toHaveValue('(81) 98')
    // Leaving the field checks it (the message appears under the field).
    await telefone.press('Tab')
    await page.getByRole('checkbox', { name: /Autorizo o hemocentro/ }).check()
    await expect(telefone).toHaveAttribute('aria-invalid', 'true')
    await expect(telefone).toHaveAccessibleDescription(/Telefone incompleto: informe o DDD .*por exemplo \(81\) 98888-7777/)
    await page.getByRole('button', { name: 'Confirmar cadastro' }).click()
    await expect(page.getByTestId('form-error')).toHaveText(/^Alguns dados precisam de correção/)
    await expect(telefone).toBeFocused()
    expect(requests.count).toBe(0)
    await audit(page, testInfo, 'cadastro-erro-telefone')
    await telefone.scrollIntoViewIfNeeded()
    await shot(page, testInfo, '36-mascara-e-erro-telefone', 'Máscara de CEP e telefone; telefone incompleto explicado no campo (heurísticas 5 e 9)')
  })

  test('ajuda: dúvidas frequentes e volta para onde estava', async ({ page }, testInfo) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Dúvidas frequentes' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Ajuda e dúvidas frequentes' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'Errei uma resposta. E agora?' })).toBeVisible()
    await expect(page.getByTestId('faq')).toContainText('de 16 a 69 anos, com pelo menos 50 kg')
    await audit(page, testInfo, 'ajuda')
    await shot(page, testInfo, '37-ajuda', 'Ajuda: dúvidas frequentes curtas (heurística 10)')

    // From the middle of the screening and back to the same question.
    await page.getByRole('link', { name: 'Voltar para onde eu estava' }).click()
    await page.getByRole('button', { name: 'Iniciar triagem' }).click()
    await choose(page, 'Qual é o seu sexo biológico?', 'Feminino')
    await expect(page.getByRole('heading', { level: 2, name: 'Qual é a sua idade?' })).toBeVisible()
    await page.getByRole('link', { name: 'Ajuda' }).click()
    await page.getByRole('link', { name: 'Voltar para onde eu estava' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Qual é a sua idade?' })).toBeVisible()
    await page.getByRole('button', { name: 'Voltar', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Feminino', exact: true })).toHaveAttribute('aria-pressed', 'true')
  })

  test('fechar a aba com dados digitados pede confirmação', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Playwright não expõe beforeunload no WebKit')
    await reachForm(page)
    await page.getByLabel('Nome completo').fill('Maria da Silva')
    const dialog = new Promise<string>((resolve) => page.once('dialog', (d) => { resolve(d.type()); void d.dismiss() }))
    await page.close({ runBeforeUnload: true })
    expect(await dialog).toBe('beforeunload')
  })
})
