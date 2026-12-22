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

function readContext(value: unknown, inherited: boolean): boolean | undefined {
  if (value === undefined) return inherited;
  let available = inherited;
  for (const entry of Array.isArray(value) ? value : [value]) {
    if (entry === null) available = false;
    else if (object(entry) || nonempty(entry)) available = true;
    else return undefined;
  }
  return available;
}

/** Check common web structured-data shapes without expanding or fetching contexts. */
export function validateJsonLd(input: unknown): JsonLdIssue[] {
  const issues: JsonLdIssue[] = [];
  const active = new WeakSet<object>();
  function add(path: string, message: string) {
    issues.push({ path, message });
  }

  function visit(value: unknown, path: string, inheritedContext: boolean, depth: number) {
    if (!object(value)) {
      add(path, 'Expected a JSON-LD node object');
      return;
    }
    if (active.has(value)) {
      add(path, 'Circular graph reference');
      return;
    }
    if (depth > 128) {
      add(path, 'JSON-LD graph nesting exceeds 128 levels');
      return;
    }
    active.add(value);
    const context = readContext(value['@context'], inheritedContext);
    if (context === undefined) {
      add(path + '.@context', 'Expected a context IRI, object, null, or array of contexts');
    } else if (depth === 0 && !context) {
      add(path + '.@context', 'Provide a context for the document');
    }

    const id = value['@id'];
    if (id !== undefined && !nonempty(id)) add(path + '.@id', 'Expected a nonempty identifier string');

    const graph = value['@graph'];
    const type = value['@type'];
    const hasType = nonempty(type) ||
      (Array.isArray(type) && type.length > 0 && Array.from(type).every(nonempty));
    if ((type !== undefined || (graph === undefined && id === undefined)) && !hasType) {
      add(path + '.@type', 'Provide a type or nonempty array of types');
    }

    if (Array.isArray(graph)) {
      for (const [index, node] of graph.entries()) {
        visit(node, path + '.@graph[' + index + ']', context ?? false, depth + 1);
      }
    } else if (graph !== undefined) {
      visit(graph, path + '.@graph', context ?? false, depth + 1);
    }
    active.delete(value);
  }

  if (Array.isArray(input)) {
    if (input.length === 0) add('$', 'Provide at least one JSON-LD node');
    for (const [index, node] of input.entries()) visit(node, '$[' + index + ']', false, 0);
  } else {
    visit(input, '$', false, 0);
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
