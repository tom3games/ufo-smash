// 韓国語の通し検査（2026-12-02）: VPORT=番号 node verify-ko.mjs
import './mute-auto.mjs'
import { chromium, webkit } from 'playwright'
import { serve } from './server.mjs'
const PORT = Number(process.env.VPORT || 6940)
const srv = await serve(PORT)
const base = `http://localhost:${PORT}/play/ufo-smash/`
const SHOT = new URL('./shots/', import.meta.url).pathname; (await import('node:fs')).mkdirSync(SHOT, { recursive: true })
let ok = 0, ng = 0
const chk = (c, m) => { if (c) ok++; else { ng++; console.log('NG', m) } }
const JP = /[぀-ヿ一-鿿「」、-〿]/
async function open(B, o = {}, q = '') {
  const b = await B.launch()
  const ctx = await b.newContext({ locale: o.locale || 'ko-KR', viewport: o.vp || { width: 360, height: 640 }, hasTouch: true, ...(o.mobile ? { isMobile: true, deviceScaleFactor: 2 } : {}) })
  await ctx.route('https://apps.apple.com/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>store</title>' }))
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ResizeObserver|Failed to load resource/.test(m.text())) p.errs.push(m.text()) })
  await p.goto(base + q); await p.waitForFunction(() => window.__ufoReady, null, { timeout: 20000 }); await p.waitForTimeout(600); p.b = b; return p
}
const vis = p => p.evaluate(() => { const o = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; n = w.nextNode();) { const e = n.parentElement; if (!e || !n.textContent.trim() || ['SCRIPT', 'STYLE'].includes(e.tagName)) continue; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (e.closest('.hidden') || r.width === 0 || cs.visibility === 'hidden' || cs.display === 'none') continue; o.push(n.textContent.trim()) } return o.join(' | ') + ' ' + [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).join(' | ') })
const fit = q => q.evaluate(() => { const H = innerHeight, W = innerWidth, over = []; const top = !document.getElementById('menu').classList.contains('hidden') ? '#menu ' : ''; const SEL = s => s.split(',').map(x => top + x.trim()).join(','); for (const el of document.querySelectorAll(SEL('button,a,h1,h2,.panel,.home-inner,#tmSupport,#tmHome,#tmApp'))) { if (!el.offsetParent || el.closest('.hidden')) continue; const r = el.getBoundingClientRect(); if (r.width && (r.bottom > H + 1 || r.top < -1 || r.right > W + 1 || r.left < -1)) over.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + ',' + Math.round(r.top) + '-' + Math.round(r.right) + ',' + Math.round(r.bottom)) } const bs = [...document.querySelectorAll(SEL('button,a'))].filter(b => b.offsetParent && !b.closest('.hidden')).map(b => [b.id || b.className, b.getBoundingClientRect()]); for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i][1], b = bs[j][1]; if (a.width && b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) over.push('overlap ' + bs[i][0] + '/' + bs[j][0]) } return over })
async function pass(p, tag) {
  const shot = n => p.screenshot({ path: `${SHOT}ko-${tag}-${n}.png` })
  const text = async n => { const t = await vis(p); chk(!JP.test(t), `${tag} ${n} に日本語: ${(t.match(/.{0,14}[぀-ヿ一-鿿「」].{0,14}/) || [''])[0]}`); chk(/[가-힣]/.test(t), `${tag} ${n} に韓国語が無い`); const f = await fit(p); chk(!f.length, `${tag} ${n} はみ出し/重なり ${f}`) }
  chk(await p.evaluate(() => document.documentElement.lang) === 'ko', tag + ' lang=ko')
  await text('home'); await shot('home')
  await p.click('#langBtn'); chk(await p.evaluate(() => !document.getElementById('langMenu').hidden && document.querySelectorAll('#langMenu [data-l]').length === 3), tag + ' 一覧3つ'); await shot('menu')
  chk(await p.evaluate(() => document.querySelector('#langMenu [data-l=ko]').getAttribute('aria-checked')) === 'true', tag + ' ko に印')
  await p.mouse.click(5, 5); chk(await p.evaluate(() => document.getElementById('langMenu').hidden), tag + ' 外で閉じる'); await p.waitForTimeout(800)
  chk((await p.textContent('#langBtn')).includes('한국'), tag + ' ボタン 한국')
  await p.click('#qHow'); await p.waitForTimeout(300); await text('how'); await shot('how'); await p.click('#resumeBtn')
  await p.click('#startBtn'); await p.waitForTimeout(900)
  await p.click('#menuBtn'); await p.waitForTimeout(300); await text('menu-play'); await shot('menu-play'); await p.click('#resumeBtn')
  await p.evaluate(() => { __ufoDbg.setScore(1230); __ufoDbg.end() }); await p.waitForTimeout(900)
  await text('gameover'); await shot('gameover')
  chk(await p.evaluate(() => { const a = document.getElementById('tmSupport'); return !!a && /[가-힣]/.test(a.textContent) }), tag + ' 支援リンク韓国語')
  chk(await p.evaluate(() => { const a = document.getElementById('tmApp'); return !a || /[가-힣]/.test(a.textContent) }), tag + ' アプリ誘導韓国語')
  const href = await p.evaluate(() => decodeURIComponent(document.getElementById('shareBtn').href)); chk(/UFO 스매시!/.test(href) && /1230/.test(href), tag + ' 投稿文 ' + href)
  chk(p.errs.length === 0, tag + ' errors ' + p.errs.slice(0, 3))
}
{ const p = await open(chromium); await pass(p, 'c360')
  await p.reload(); await p.waitForFunction(() => window.__ufoReady)
  for (const [l, k] of [['en', 'en'], ['ja', 'ja'], ['ko', 'ko']]) { await p.click('#langBtn'); await p.click(`#langMenu [data-l=${l}]`); chk(await p.evaluate(() => document.documentElement.lang) === k && (await p.evaluate(() => document.getElementById('howtoTitle').textContent)) === ({ en: 'HOW TO PLAY', ja: 'あそびかた', ko: '게임 방법' })[l], '切替 ' + l) }
  await p.reload(); await p.waitForFunction(() => window.__ufoReady); chk(await p.evaluate(() => document.documentElement.lang) === 'ko', '保存値で韓国語'); await p.b.close() }
{ const p = await open(chromium, { locale: 'ja-JP' }, '?lang=ko'); chk(await p.evaluate(() => document.documentElement.lang) === 'ko', '?lang=ko'); await p.b.close() }
{ const p = await open(chromium, { locale: 'en-US' }); chk(await p.evaluate(() => document.documentElement.lang) === 'en', 'en-US は英語'); await p.b.close() }
{ const p = await open(chromium, { locale: 'ja-JP' }); chk(await p.evaluate(() => document.documentElement.lang) === 'ja', 'ja-JP は日本語'); await p.b.close() }
{ const p = await open(chromium, { vp: { width: 390, height: 844 } }); await pass(p, 'c390'); await p.b.close() }
{ const p = await open(webkit, { vp: { width: 390, height: 844 }, mobile: true }); await pass(p, 'w390'); await p.b.close() }
srv.close(); console.log(`ok ${ok} ng ${ng}`); process.exit(ng ? 1 : 0)
