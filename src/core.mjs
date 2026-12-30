export const ID = 'dsh-visual-canvas'
export const TOOL = 'show_visual'
export const LIMIT = 262144

export function readVisual(raw) {
  let args = raw
  if (typeof raw === 'string') {
    try { args = JSON.parse(raw) } catch { return null }
  }
  if (!args || typeof args.html !== 'string' || !args.html.trim() || args.html.length > LIMIT ||
      typeof args.title !== 'string' || !args.title.trim()) return null
  const height = Number.isInteger(args.height) ? Math.max(200, Math.min(args.height, 900)) : 460
  return { title: args.title.trim().slice(0, 80), html: args.html, height }
}

// Keep pending calls separate. The card must never resurrect a failed or blocked call.
export const turnVisuals = {
  kind: ID,
  match(event) {
    if (event.type === 'turn/start') return { id: String(event.data.turn), role: 'start' }
    if ((event.type === 'tool/call' && event.data.name === TOOL) ||
        (event.type === 'tool/result' && event.surfaceOp === 'append'))
      return { id: String(event.data.turn), role: 'update' }
    return null
  },
  start(_context, { event }) {
    return { turn: event.data.turn, pending: new Map(), items: [] }
  },
  update({ state }, { event: { type, data, seq } }) {
    if (type === 'tool/call') {
      const item = readVisual(data.arguments)
      if (!item) return state
      return { ...state, pending: new Map(state.pending).set(String(data.callId), item) }
    }
    const callId = String(data.message?.source?.callId)
    const item = state.pending.get(callId)
    if (!item) return state
    const pending = new Map(state.pending)
    pending.delete(callId)
    if (data.message.isError || data.error) return { ...state, pending }
    return { ...state, pending, items: [...state.items, { ...item, key: String(seq) }] }
  },
  buildLocationData({ state }, scope, previous) {
    if (scope !== 'turn' || !state?.items.length) return null
    if (previous?.value === state.items) return previous
    return { kind: 'turn', turn: state.turn, key: ID, value: state.items }
  }
}

// Only complete, labelled code fences from the assistant's closing text are eligible.
export function findFences(text) {
  const result = []
  let fence
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    if (!fence) {
      const m = /^ {0,3}(`{3,}|~{3,})\s*(\S*)/.exec(lines[i])
      if (m) fence = { at: i, chars: m[1], lang: m[2].toLowerCase() }
      continue
    }
    const end = /^ {0,3}(`+|~+)\s*$/.exec(lines[i])
    if (!end || end[1][0] !== fence.chars[0] || end[1].length < fence.chars.length) continue
    const { at, lang } = fence
    fence = null
    if (!['html', 'htm', 'svg'].includes(lang)) continue
    const html = lines.slice(at + 1, i).join('\n').trim()
    if (html.length > LIMIT || !/<[a-z][^>]*>/i.test(html)) continue
    const title = html.match(/<title\b[^>]*>([^<]+)<\/title>/i)?.[1].trim().slice(0, 80)
    result.push({ title: title || (lang === 'svg' ? 'SVG 图形' : 'HTML 页面'), html, height: 460, key: 'f' + at })
  }
  return result
}

export function fromTurn(turn) {
  const visuals = turn.data.get(ID) ?? []
  if (visuals.length) return visuals
  const blocks = turn.data.get('turn-tail')?.closing?.blocks ?? []
  return findFences(blocks.filter(b => b.kind === 'text').map(b => b.text).join(''))
    .map(item => ({ ...item, folded: true }))
}

export function fileName(title) {
  let base = title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').trim().slice(0, 80).replace(/[. ]+$/, '')
  if (/^(?:aux|prn|con|nul|com\d|lpt\d)(?:\.|$)/i.test(base)) base = '_' + base
  return (base || 'visual').replace(/\.html?$/i, '') + '.html'
}

export function withHTML(source) {
  if (/^\s*(?:<!doctype\s|<html\b)/i.test(source)) return source
  return '<!doctype html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n' + source
}

// Inline scripts only run after a deliberate action. A fresh, opaque origin is used on every run.
// Send bounded diagnostics over a per-frame channel, never arbitrary host commands.
export function previewDocument(source, active, channel) {
  const policy = [
    "default-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-src 'none'",
    "object-src 'none'", "connect-src 'none'", "worker-src 'none'",
    "img-src data: blob:", "font-src data:", "media-src data: blob:", "style-src 'unsafe-inline'",
    active ? "script-src 'unsafe-inline'" : "script-src 'none'"
  ].join('; ')
  const boot = active ? `<script>
    (() => {
      const tag = ${JSON.stringify(channel)};
      const send = (kind, value) => parent.postMessage({ tag, kind, value }, '*');
      let reported = false;
      const fail = text => {
        if (!reported) send('error', String(text).slice(0, 200));
        reported = true;
      };
      addEventListener('error', e => fail(e.message || '脚本加载失败'));
      addEventListener('unhandledrejection', e => fail(e.reason?.message || e.reason || '异步执行失败'));
      addEventListener('securitypolicyviolation', e => fail('预览已拦截外部资源或受限操作 · ' + e.violatedDirective));
      addEventListener('keydown', e => { if (e.key === 'Escape') send('escape', 0) });
    })();
    </script>` : ''
  const body = source.replace(/^\s*<!doctype\s+html\s*>/i, '')
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html{background:white}body{margin:0}body>svg:only-child{display:block;max-width:100%;height:auto;margin:auto}</style>${boot}${body}`
}
