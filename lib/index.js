// DSH accepts the registry's JSON Schema directly. No runtime imports are needed.
export const name = 'dsh-visual-canvas'
export const inject = ['tools']

export const visualTool = {
  name: 'show_visual',
  description: [
    'Show a working, interactive visual directly in this DSH conversation.',
    'Use for charts, diagrams, simulations, calculators and UI prototypes when an interactive view helps.',
    'Write a self-contained responsive HTML document or inline SVG in the user’s language.',
    'Use only inline CSS and vanilla JS. No external assets, imports, network, navigation or storage.',
    'Include useful initial HTML or SVG before scripts run. Label axes, controls and example data.',
    'The user can enable scripts, edit and export the result. Briefly describe what to try afterwards.',
    'Do not repeat the HTML in your reply. To revise a visual, call again with the full updated source.'
  ].join(' '),
  parameters: {
    type: 'object',
    additionalProperties: false,
    required: ['title', 'html'],
    properties: {
      title: { type: 'string', description: 'Short descriptive title, up to 80 characters.' },
      html: { type: 'string', description: 'Complete standalone HTML or SVG source without Markdown fences, up to 256 Ki characters.' },
      height: { type: 'integer', description: 'Preferred preview height in pixels, from 200 to 900. Default 460.' }
    }
  },
  output: {
    schema: { type: 'string' },
    render: (_args, text) => [{ type: 'text', text }]
  },
  async execute(args) {
    if (!args || typeof args.title !== 'string' || !args.title.trim() || args.title.length > 80)
      throw new Error('Provide a short title (1–80 characters).')
    if (typeof args.html !== 'string' || !args.html.trim() || args.html.length > 262144 ||
        !/<[a-z][^>]*>/i.test(args.html) || /^\s*```/.test(args.html))
      throw new Error('Provide raw HTML or SVG (1–262144 characters), without Markdown fences.')
    if (args.height !== undefined && (!Number.isInteger(args.height) || args.height < 200 || args.height > 900))
      throw new Error('height must be an integer between 200 and 900.')
    // Only the call arguments carry the source. Never run it on the host or echo it into model context.
    return `Visual ready: ${args.title.trim()}. It appears with this turn. The user can enable interaction in the preview.`
  }
}

export function apply(ctx) {
  ctx.tools.register(visualTool)
}
