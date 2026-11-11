// Seam extractor: derives the GraphQL contract ids a repo CALLS from its
// operation documents. Nothing is stored; it is recomputed on every check.

const ROOT = { query: 'Query', mutation: 'Mutation', subscription: 'Subscription' };
const GENERATED_PATH = /(^|\/)(node_modules|__generated__|generated)\/|\.generated\.|\.d\.ts$/;
const DOC_EXT = /\.(graphql|gql)$/;
const CODE_EXT = /\.(m?[jt]sx?)$/;

// Generated clients repeat every operation, so counting them would hide `seam-gone`.
export const isGenerated = (path, text = '') =>
  GENERATED_PATH.test(path) || /@generated|DO NOT EDIT/i.test(text.slice(0, 300));

export const isOperationFile = (path) => DOC_EXT.test(path) || CODE_EXT.test(path);

// One pass so a `#` inside a string and a quote inside a comment cannot confuse each other.
const strip = (src) =>
  src.replace(/"""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|#[^\n]*/g, (m) => (m[0] === '#' ? '' : '""'));

// Top-level `{...}` blocks. Braces inside (...) are argument objects, not selection sets.
function* blocks(text) {
  let depth = 0, paren = 0, start = 0, bodyStart = 0, head = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '(') paren++;
    else if (c === ')') paren--;
    else if (paren === 0 && c === '{') {
      if (depth++ === 0) { head = text.slice(start, i); bodyStart = i + 1; }
    } else if (paren === 0 && c === '}' && --depth === 0) {
      yield { head, body: text.slice(bodyStart, i) };
      start = i + 1;
    }
  }
}

// Keep only depth-0 characters of a selection set: drops arguments and sub-selections.
function topLevel(body) {
  let depth = 0, out = '';
  for (const c of body) {
    if (c === '{' || c === '(') depth++;
    else if (c === '}' || c === ')') depth--;
    else if (depth === 0) out += c;
  }
  return out;
}

function rootFields(body) {
  const flat = topLevel(body).replace(/@\w+/g, ' ').replace(/\.\.\.\s*(on\s+)?\w*/g, ' ');
  // `alias: field` must yield `field`: the alias is a client choice, the field is the contract.
  return [...flat.matchAll(/(?:[_A-Za-z]\w*\s*:\s*)?([_A-Za-z]\w*)/g)].map((m) => m[1]);
}

export function seamsOfDocument(text) {
  const seams = new Set();
  for (const { head, body } of blocks(strip(text))) {
    const kind = head.trim().match(/^(query|mutation|subscription)\b/)?.[1];
    // An empty head is the anonymous `{ field }` query shorthand.
    const root = kind ? ROOT[kind] : head.trim() === '' ? 'Query' : null;
    if (!root) continue; // fragments, SDL types
    for (const f of rootFields(body)) if (!f.startsWith('__')) seams.add(`gql:${root}.${f}`);
  }
  return seams;
}

// Accepts a whole .graphql/.gql file, or a js/ts file with gql`...` / graphql`...` tags.
export function seamsOfFile(path, text) {
  if (isGenerated(path, text)) return new Set();
  if (DOC_EXT.test(path)) return seamsOfDocument(text);
  const seams = new Set();
  for (const m of text.matchAll(/\b(?:gql|graphql)\s*`([^`]*)`/g)) {
    for (const s of seamsOfDocument(m[1].replace(/\$\{[^}]*\}/g, ''))) seams.add(s);
  }
  return seams;
}
