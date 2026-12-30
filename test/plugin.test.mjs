import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import { apply, visualTool } from '../lib/index.js'
import { ID, TOOL, LIMIT, readVisual, fromTurn, turnVisuals, findFences, fileName, withHTML, previewDocument } from '../src/core.mjs'

const sample = { title: '日照', html: '<h1>你好</h1><script>throw Error("never execute on host")</script>' }

test('host exposes a single tool and keeps HTML out of its reply', async () => {
  const tools = []
  apply({ tools: { register: tool => tools.push(tool) } })
  assert.deepEqual(tools, [visualTool])
  assert.equal(visualTool.name, TOOL)
  const text = await visualTool.execute(sample)
  assert.match(text, /日照/)
  assert.doesNotMatch(text, /<script>/)
  assert.deepEqual(visualTool.output.render(sample, text), [{ type: 'text', text }])
})

test('host rejects empty markup, fences, bad dimensions and large payloads', async () => {
  for (const override of [
    { title: '' }, { title: 'x'.repeat(81) }, { html: null }, { html: 'no tags' },
    { html: '```html\n<h1>hi</h1>\n```' }, { html: '<p>' + 'x'.repeat(LIMIT) },
    { height: 199 }, { height: 900.5 }, { height: '500' }
  ]) await assert.rejects(visualTool.execute({ ...sample, ...override }))
  await visualTool.execute({ ...sample, height: 900 })
})

test('replay pairs out-of-order results by call id and rejects failed or unmatched results', () => {
  const start = { type: 'turn/start', data: { turn: 7 } }
  assert.equal(turnVisuals.match(start).id, '7')
  let state = turnVisuals.start({}, { event: start })
  const push = event => {
    if (turnVisuals.match(event)) state = turnVisuals.update({ state }, { event })
  }
  for (const callId of ['x', 'y', 'z']) push({ type: 'tool/call', data: {
    turn: 7, name: TOOL, callId, arguments: JSON.stringify({ ...sample, title: callId })
  } })
  for (const [seq, callId, isError] of [[4, 'y', false], [5, 'x', true], [6, 'k', false], [7, 'z', false], [8, 'z', false]]) {
    push({ type: 'tool/result', surfaceOp: 'append', seq, data: { turn: 7, message: { isError, source: { callId } } } })
  }
  const location = turnVisuals.buildLocationData({ state }, 'turn')
  assert.equal(turnVisuals.buildLocationData({ state }, 'step'), null)
  assert.equal(turnVisuals.buildLocationData({ state }, 'turn', location), location)
  const turn = { data: new Map([[ID, location.value]]) }
  assert.deepEqual(fromTurn(turn).map(x => x.title), ['y', 'z'])
  assert.equal(readVisual('{'), null)
  assert.equal(readVisual({ ...sample, height: -10 }).height, 200)
})

test('only closed HTML and SVG fences in final assistant text are offered', () => {
  const text = '````md\n```html\n<p>nested</p>\n```\n````\n~~~SVG\n<svg/>\n~~~\n```html\n<title>X</title>\n```\n```html\n<i>'
  assert.deepEqual(findFences(text).map(x => x.title), ['SVG 图形', 'X'])
  const blocks = [{ kind: 'reasoning', text }, { kind: 'text', text }]
  const items = fromTurn({ data: new Map([['turn-tail', { closing: { blocks } }]]) })
  assert.equal(items.length, 2)
  assert.ok(items.every(item => item.folded))
})

test('preview has restrictive CSP before source and permits scripts only in interactive mode', () => {
  const off = previewDocument(sample.html, false, 'test')
  assert.ok(off.indexOf('Content-Security-Policy') < off.indexOf('<h1>'))
  assert.ok(off.includes("script-src 'none'"))
  const on = previewDocument(sample.html, true, 'test')
  for (const directive of ["connect-src 'none'", "base-uri 'none'", "frame-src 'none'", "form-action 'none'", "script-src 'unsafe-inline'"])
    assert.ok(on.includes(directive))
  assert.ok(!on.includes('unsafe-eval'))
})

test('standalone HTML exports keep UTF-8 and avoid reserved Windows names', () => {
  assert.equal(fileName('CON'), '_CON.html')
  assert.equal(fileName('x:/a?'), 'x--a-.html')
  assert.equal(fileName('日照.html'), '日照.html')
  assert.match(withHTML(sample.html), /charset="utf-8"/)
  const doc = '<!DOCTYPE html><title>Hello</title>'
  assert.equal(withHTML(doc), doc)
})

test('shipped DSH client registers the composer, turn footer and tool view', async () => {
  const registrations = []
  const code = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')
  const context = { window: { __ModuleLoader__: { load: row => registrations.push(row) } } }
  vm.runInNewContext(code, context)
  assert.equal(registrations.length, 1)
  assert.equal(registrations[0].id, ID)
  const client = registrations[0].factory(name => { assert.equal(name, 'react'); return {} })
  const slots = []
  client.apply({
    effect() {},
    uiConversation: { events: { register(value) { assert.equal(value.kind, ID) } } },
    slots: { inject: (_name, fn) => fn(), register: (params, component) => {
      assert.equal(typeof component, 'function')
      slots.push([params.name, params.id || params.key])
    } }
  })
  assert.deepEqual(slots, [['conversation.chat.turnTail', ID], ['conversation.input.left', ID], ['tool.call.toolview', TOOL]])
})
