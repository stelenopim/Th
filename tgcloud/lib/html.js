const entities = {
  amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’',
  ldquo: '“', rdquo: '”', middot: '·', times: '×', eacute: 'é'
}

const voidElements = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '))

function decode(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z][\da-z]+);/gi, (raw, name) => {
    if (name[0] !== '#') return Object.hasOwn(entities, name) ? entities[name] : raw
    const hex = name[1].toLowerCase() === 'x'
    const n = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10)
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : raw
  })
}

export function parseHTML(html) {
  const root = { tag: '', attrs: {}, children: [] }
  const stack = [root]
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style|textarea|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
  const tokens = markup.matchAll(/<(?:[^<>"']|"[^"]*"|'[^']*')+>|[^<]+|</g)
  for (const [token] of tokens) {
    const parent = stack[stack.length - 1]
    if (token[0] !== '<' || token === '<') {
      parent.children.push(decode(token))
      continue
    }
    const match = /^<(\/?)([\w:-]+)\b/.exec(token)
    if (!match) continue
    const tag = match[2].toLowerCase()
    if (match[1]) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag !== tag) continue
        stack.length = i
        break
      }
      continue
    }
    const attrs = Object.create(null)
    for (const attr of token.slice(match[0].length, -1).matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      attrs[attr[1].toLowerCase()] = decode(attr[2] ?? attr[3] ?? attr[4] ?? '')
    }
    const node = { tag, attrs, children: [] }
    parent.children.push(node)
    if (!voidElements.has(tag) && !token.endsWith('/>')) stack.push(node)
  }
  return root
}

export function* elements(root) {
  if (!root || typeof root === 'string') return
  yield root
  for (const child of root.children) yield* elements(child)
}

export function first(root, predicate) {
  for (const node of elements(root)) if (predicate(node)) return node
  return null
}

export function hasClass(node, name) {
  return (node.attrs.class || '').split(/\s+/).includes(name)
}

export function byClass(root, name) {
  return first(root, node => hasClass(node, name))
}

function content(node) {
  if (typeof node === 'string') return node
  return node ? node.children.map(content).join('') : ''
}

export function textContent(node) {
  return content(node).replace(/\s+/gu, ' ').trim()
}
