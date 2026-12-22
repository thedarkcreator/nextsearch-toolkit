export interface JsonLdIssue {
  path: string;
  message: string;
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function validContext(value: unknown): boolean {
  return nonempty(value) || (object(value) && Object.keys(value).length > 0);
}

/** Check web structured-data shape without fetching remote contexts. */
export function validateJsonLd(input: unknown): JsonLdIssue[] {
  const issues: JsonLdIssue[] = [];
  const active = new WeakSet<object>();
  function add(path: string, message: string) {
    issues.push({ path, message });
  }

  function visit(value: unknown, path: string, inheritedContext = false) {
    if (!object(value)) {
      add(path, 'Expected a JSON-LD node object');
      return;
    }
    if (active.has(value)) {
      add(path, 'Circular graph reference');
      return;
    }
    active.add(value);
    const context = value['@context'];
    const hasContext = Array.isArray(context)
      ? context.length > 0 && context.every(validContext)
      : validContext(context);
    if (!hasContext && (context !== undefined || !inheritedContext)) {
      add(path + '.@context', 'Provide a context URI, object, or nonempty array of contexts');
    }
    const graph = value['@graph'];
    const type = value['@type'];
    const hasType = nonempty(type) || (Array.isArray(type) && type.length > 0 && type.every(nonempty));
    if ((graph === undefined || type !== undefined) && !hasType) {
      add(path + '.@type', 'Provide a type or nonempty array of types');
    }
    if (graph !== undefined) {
      if (!Array.isArray(graph) || graph.length === 0) {
        add(path + '.@graph', 'Provide a nonempty array of nodes');
      } else {
        for (const [index, node] of graph.entries()) {
          visit(node, path + '.@graph[' + index + ']', hasContext || inheritedContext);
        }
      }
    }
    active.delete(value);
  }

  if (Array.isArray(input)) {
    if (input.length === 0) add('$', 'Provide at least one JSON-LD node');
    for (const [index, node] of input.entries()) visit(node, '$[' + index + ']');
  } else {
    visit(input, '$');
  }
  return issues;
}

/** Serialize as script text for a <script type="application/ld+json"> element. */
export function serializeJsonLd(input: unknown): string {
  const json = JSON.stringify(input);
  if (json === undefined) throw new TypeError('Expected a JSON-serializable document');
  const issues = validateJsonLd(JSON.parse(json));
  if (issues.length) throw new TypeError(issues.map(({ path, message }) => path + ' ' + message).join(', '));
  return json.replaceAll('<', '\\u003c');
}
