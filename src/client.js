// Registered in the DSH loader by scripts/build.mjs. React is supplied by the host.
const { createElement: h, useState, useRef, useEffect, useLayoutEffect, useMemo } = require('react')

const paths = {
  spark: 'm10 4 2.4 6.6L19 13l-6.6 2.4L10 22l-2.4-6.6L1 13l6.6-2.4zM19 2v6m-3-3h6',
  layers: 'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  full: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  small: 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
  reset: 'M4 10a8 8 0 1 1 1.3 7M4 4v6h6',
  play: 'm7 4 12 8-12 8z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  copy: 'M9 9h11v12H9zM5 15H4V3h11v2',
  close: 'M6 6l12 12M18 6 6 18',
  lock: 'M6 10h12v11H6zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  phone: 'M7 2h10v20H7zM11 19h2',
  tablet: 'M4 3h16v18H4zM11 18h2',
  desktop: 'M2 4h20v13H2zm10 13v3m-4 0h8',
  check: 'm4 12 5 5L20 6',
  down: 'm7 10 5 5 5-5',
  arrow: 'm9 6 6 6-6 6',
  plus: 'M12 5v14M5 12h14'
}

function icon(name, size = 16) {
  return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true }, h('path', { d: paths[name] }))
}

function button(label, glyph, action, opts = {}) {
  const { text, kind = '', selected, ...props } = opts
  return h('button', {
    type: 'button', className: 'vc-btn ' + kind, title: label, 'aria-label': label,
    'aria-pressed': selected, onClick: action, ...props
  }, glyph && icon(glyph), text && h('span', null, text))
}

function download(item, html) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([withHTML(html)], { type: 'text/html;charset=utf-8' }))
  a.download = fileName(item.title)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

function Preview({ item, active, runId, html, onError, onEscape }) {
  const frame = useRef(null)
  const channel = useMemo(() => 'vc-' + Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-'), [runId])
  const srcDoc = useMemo(() => previewDocument(html, active, channel), [html, active, channel])
  useLayoutEffect(() => {
    function receive({ source, data }) {
      if (source !== frame.current?.contentWindow || data?.tag !== channel) return
      if (data.kind === 'escape') onEscape()
      if (data.kind === 'error' && typeof data.value === 'string') onError(data.value.slice(0, 200))
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [channel, onError, onEscape])
  return h('iframe', {
    key: runId, ref: frame, title: item.title, srcDoc, sandbox: active ? 'allow-scripts' : '',
    allow: "camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; fullscreen 'none'; payment 'none'",
    referrerPolicy: 'no-referrer', loading: active ? 'eager' : 'lazy'
  })
}

function paintCode(source) {
  // A small lexical overlay. Leave large documents as plain text to keep editing responsive.
  if (source.length > 80000) return null
  const pattern = /<!--[\s\S]*?-->|<\/?[\w:-]+|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|#[\da-fA-F]{3,8}\b|[\w-]+(?=\s*[:=])|\b(?:let|const|var|return|function|if|else|for|true|false|new|of|class|async|await)\b|\b\d+\.?\d*(?:px|em|vh|vw|%)?/g
  const segments = []
  let cursor = 0
  for (const match of source.matchAll(pattern)) {
    if (segments.length > 6500) return null
    const token = match[0]
    if (match.index > cursor) segments.push(source.slice(cursor, match.index))
    const color = token.startsWith('<!--') ? '#8697ab' : token[0] === '<' ? '#fa9e83' :
      /^['"]/.test(token) ? '#b2e4a6' : /^[#\d]/.test(token) ? '#ffca82' : '#83cedf'
    segments.push(h('span', { key: match.index, style: { color } }, token))
    cursor = match.index + token.length
  }
  segments.push(source.slice(cursor) + '\n')
  return segments
}

function Editor({ draft, edit, run }) {
  const lines = useRef(null)
  const paint = useRef(null)
  const field = useRef(null)
  const tokens = useMemo(() => paintCode(draft), [draft])
  const sync = () => {
    const { scrollTop, scrollLeft } = field.current
    lines.current.scrollTop = scrollTop
    if (paint.current) {
      paint.current.scrollTop = scrollTop
      paint.current.scrollLeft = scrollLeft
    }
  }
  useLayoutEffect(sync, [draft])
  return h('div', { className: 'vc-editor' },
    h('pre', { ref: lines, 'aria-hidden': true }, Array.from({ length: Math.min(draft.split('\n').length, 10000) }, (_, i) => i + 1).join('\n')),
    h('div', { className: 'vc-sheet' },
    tokens && h('pre', { ref: paint, 'aria-hidden': true }, tokens),
    h('textarea', {
      ref: field, className: tokens ? 'vc-painted' : '',
      value: draft, 'aria-label': 'HTML 源码', spellCheck: false, wrap: 'off',
      placeholder: '在这里粘贴 HTML 或 SVG，然后按 Ctrl + Enter 运行',
      onScroll: sync,
      onChange: e => edit(e.target.value),
      onKeyDown: e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault()
          run()
        }
        if (e.key !== 'Escape') e.stopPropagation()
      }
    })))
}

// Insert a draft through DSH's revision-checked editing API. Never submit a message.
function suggest(actions, text) {
  if (!actions?.captureInsertion || !actions?.insertText) return false
  const caret = actions.captureInsertion()
  return actions.insertText(text, { ...caret, start: 0, end: 0 })
}

function Canvas({ item, onDismiss, studio = false, children, saveDraft, inputActions }) {
  const dialog = useRef(null)
  const [large, setLarge] = useState(studio)
  const [width, setWidth] = useState(0)
  const [code, setCode] = useState(Boolean(item.blank || (item.draft != null && item.draft !== item.html)))
  const [draft, setDraft] = useState(item.draft ?? item.html)
  const [page, setPage] = useState({ html: item.html, active: studio && !item.blank, runId: 0 })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const dirty = draft !== page.html
  const valid = draft.length <= LIMIT && draft.trim().length > 0
  const canScript = /<script\b|\son\w+\s*=|javascript\s*:/i.test(page.html)
  const close = () => studio ? onDismiss() : setLarge(false)
  const edit = value => {
    setDraft(value)
    setConfirmReset(false)
    saveDraft?.(value)
  }
  const run = (html = draft, active = true, keepEditor = false) => {
    if (!html.trim() || html.length > LIMIT) return
    setError('')
    setConfirmReset(false)
    setPage(p => ({ html, active, runId: p.runId + 1 }))
    setCode(keepEditor && large && window.innerWidth > 920)
  }
  useLayoutEffect(() => {
    const el = dialog.current
    const cancel = e => { e.preventDefault(); close() }
    el.addEventListener('cancel', cancel)
    if (large) {
      el.removeAttribute('open')
      el.showModal()
    } else {
      if (el.matches(':modal')) el.close()
      // Setting open directly avoids stealing focus when history is loaded.
      el.setAttribute('open', '')
    }
    return () => {
      el.removeEventListener('cancel', cancel)
      if (el.matches(':modal')) el.close()
    }
  }, [large])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 2200)
    return () => clearTimeout(timer)
  }, [notice])
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft)
      setNotice('源码已复制')
    } catch {
      const field = dialog.current.querySelector('textarea')
      field?.select()
      setNotice('请按 Ctrl + C 复制')
    }
  }
  const reset = () => {
    if (draft !== item.html && !confirmReset) { setConfirmReset(true); return }
    edit(item.html)
    if (item.blank) {
      setPage({ html: '', active: false, runId: page.runId + 1 })
      setError('')
      setCode(true)
    } else run(item.html, studio)
  }
  function revise() {
    const ok = suggest(inputActions, `请再次调用 show_visual，基于「${item.title.replace(/\s+/g, ' ')}」的原始版本生成完整的新画布。我想修改的地方是`)
    if (ok) {
      if (large) close()
      setNotice('修改提示已插入输入框')
    } else setNotice('当前暂时无法插入草稿')
  }
  const runButton = button('运行代码', 'play', () => run(draft, true, true), {
    kind: 'vc-primary', text: '运行', disabled: !valid, title: '运行代码  Ctrl + Enter'
  })
  const switcher = h('div', { className: 'vc-tabs', role: 'group', 'aria-label': '查看方式' },
    button('预览', 'eye', () => { if (dirty && valid) run(draft, false); else setCode(false) }, {
      selected: !code, text: '预览', disabled: !valid
    }),
    button('源码', 'code', () => setCode(true), { selected: code, text: dirty ? '源码 •' : '源码' }))
  const devices = h('div', { className: 'vc-devices', role: 'group', 'aria-label': '画布宽度' },
    ...[['desktop', 0, '自适应'], ['tablet', 768, '平板 768px'], ['phone', 390, '手机 390px']]
      .map(([glyph, value, label]) => button(label, glyph, () => setWidth(value), { selected: width === value, key: glyph })))
  let status = page.active ? '交互运行中' : '静态预览'
  if (code) status = !valid ? draft.length > LIMIT ? '超过 256 Ki 字符上限' : '粘贴 HTML 或 SVG' : dirty ? '已修改 · Ctrl + Enter 运行' : 'Ctrl + Enter 运行'
  return h('dialog', {
    className: 'vc-card' + (large ? ' vc-large' : ''), ref: dialog,
    'aria-label': item.title, style: { '--vc-height': item.height + 'px' },
    onKeyDown: e => { if (e.key !== 'Escape') e.stopPropagation() }
  },
  children,
  h('div', { className: 'vc-head' },
    h('div', { className: 'vc-title', title: item.title }, icon('layers', 18), h('strong', null, item.title)),
    switcher,
    h('div', { className: 'vc-actions' },
      code && button('复制源码', 'copy', copy),
      !code && button('重新加载预览', 'reset', () => run(page.html, page.active)),
      button('下载 HTML', 'download', () => download(item, draft), { disabled: !valid, title: '下载 HTML 源文件，打开时会执行其中的脚本' }),
      studio ? button('关闭画布', 'close', close) : button(large ? '退出放大' : '放大画布', large ? 'small' : 'full', () => setLarge(!large)))),
  h('div', { className: 'vc-body' + (large && code && page.html ? ' vc-split' : '') },
    h('div', { className: 'vc-stage', hidden: code },
      h('div', { className: 'vc-frame', style: { width: large && width ? width + 'px' : '100%' } },
        page.html && h(Preview, { item, ...page, onError: setError, onEscape: close }))),
    code && h(Editor, { draft, edit, run: () => run(draft, true, true) })),
  error && (!code || large) && h('div', { role: 'alert', className: 'vc-error' },
    h('span', null, error), !code && button('查看源码', 'code', () => setCode(true), { text: '查看源码' })),
  h('div', { className: 'vc-foot' },
    h('span', { className: 'vc-status', role: 'status' },
      icon(notice ? 'check' : code ? 'code' : 'lock', 14),
      h('span', null, notice || status)),
    large && !code && devices,
    h('div', { className: 'vc-actions' },
      !code && inputActions?.insertText && button('让 AI 修改', 'spark', revise, {
        text: '让 AI 修改', kind: 'vc-revise', title: '插入基于原始画布的修改提示，不发送本地改动'
      }),
      code && draft !== item.html && button('恢复初始源码', 'reset', reset, { text: confirmReset ? '确认恢复' : '恢复', kind: 'vc-restore' }),
      code ? runButton : !page.active && canScript ? button('启用交互', 'play', () => run(page.html), { text: '启用交互', kind: 'vc-primary', title: '在沙箱中运行本页脚本，仅运行你信任的代码' }) :
        page.active && canScript ? button('停止交互', null, () => run(page.html, false), { text: '停止交互' }) :
        h('span', { className: 'vc-type' }, /<svg\b/i.test(page.html) && !/<html\b/i.test(page.html) ? 'SVG' : 'HTML'))))
}

function Inline({ item, inputActions }) {
  const [open, setOpen] = useState(!item.folded)
  return h('div', { className: 'vc-inline' },
    item.folded && button('预览 ' + item.title, open ? 'down' : 'arrow', () => setOpen(!open),
      { text: (open ? '收起 ' : '预览 ') + item.title, kind: 'vc-open', 'aria-expanded': open }),
    open && h(Canvas, { item, inputActions }))
}

function VisualTail({ turn, inputActions }) {
  const items = useMemo(() => fromTurn(turn), [turn])
  if (!items.length) return null
  return h('div', { className: 'vc-list' }, items.map(item => h(Inline, { key: item.key, item, inputActions })))
}

function ToolRow({ phase, block, inspect }) {
  const item = phase === 'result' && !block.isError && readVisual(block.call?.argsRaw)
  const status = phase !== 'result' ? '正在绘制…' : block.isError ? '画布生成失败' : item?.title || '已生成画布'
  return h('div', { className: 'vc-tool' },
    button(status, 'layers', inspect, { text: status, disabled: !inspect }),
    item && h(Inline, { item: { ...item, folded: true } }))
}

const blank = { id: 'blank', title: '空白画布', blank: true, height: 460, html: '' }
function Launcher({ inputActions }) {
  const [promptError, setPromptError] = useState(false)
  const create = () => {
    if (suggest(inputActions, '请调用 show_visual，用交互画布展示')) select(null)
    else setPromptError(true)
  }
  const [item, select] = useState(null)
  const drafts = useRef(new Map())
  return h('div', { className: 'vc-launch' },
    button('打开见微画布', 'layers', () => select(examples[0]), { text: '画布', kind: 'vc-launch-btn' }),
    item && h(Canvas, {
      key: item.id, item: { ...item, draft: drafts.current.get(item.id) }, studio: true,
      saveDraft: value => drafts.current.set(item.id, value), onDismiss: () => select(null)
    }, h('div', { className: 'vc-examples' },
      h('div', { className: 'vc-brand' }, icon('layers', 20), '见微画布'),
      h('div', { className: 'vc-choices' }, ...[...examples, blank].map(ex =>
        button(ex.title, ex.blank ? 'plus' : null, () => select(ex), { key: ex.id, text: ex.title, selected: ex === item }))),
      inputActions?.insertText
        ? button('让 AI 绘制', 'spark', create, { kind: 'vc-primary', text: promptError ? '重试插入' : '让 AI 绘制', title: '在输入框中插入画布提示，补充主题后再发送' })
        : h('span', { className: 'vc-hint' }, '在对话中说「用画布展示…」'))))
}

function apply(ctx) {
  ctx.effect(() => {
    const style = document.createElement('style')
    style.dataset.plugin = ID
    style.textContent = css
    document.head.appendChild(style)
    return () => style.remove()
  })
  ctx.uiConversation.events.register(turnVisuals)
  for (const [name, component] of [['conversation.chat.turnTail', VisualTail], ['conversation.input.left', Launcher]]) {
    ctx.slots.inject(name, () => ctx.slots.register({ name, id: ID, order: -10 }, component))
  }
  ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({ name: 'tool.call.toolview', key: TOOL }, ToolRow))
}
