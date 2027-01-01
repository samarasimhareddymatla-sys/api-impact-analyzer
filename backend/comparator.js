export function invalid(message) {
  return Object.assign(new Error(message), { status: 400 });
}

export function childPath(parent, key) {
  if (/^[a-zA-Z_$][\w$]*$/.test(key)) return parent + '.' + key;
  return parent + '[' + JSON.stringify(key) + ']';
}

// Keep structure only. Items in an array contribute to a shared [] path.
export function schema(text, label) {
  let root;
  try {
    root = JSON.parse(text);
  } catch {
    throw invalid(label + ' contains invalid JSON. Check the quotes, brackets and commas.');
  }
  if (!root || typeof root !== 'object') throw invalid(label + ' must be a JSON object or array.');
  const paths = new Map();
  let visits = 0;
  function visit(value, path, depth) {
    if (++visits > 20000 || depth > 30 || path.length > 400)
      throw invalid('Sample too complex. Reduce its size or nesting.');
    const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
    if (!paths.has(path)) paths.set(path, new Set());
    paths.get(path).add(type);
    if (paths.size > 500) throw invalid('Use at most 500 distinct paths per sample.');
    if (type === 'array') {
      if (!value.length) paths.get(path).add('empty');
      for (const item of value) visit(item, path + '[]', depth + 1);
    } else if (type === 'object') {
      for (const [key, item] of Object.entries(value)) visit(item, childPath(path, key), depth + 1);
    }
  }
  visit(root, '$', 0);
  return Array.from(paths, ([path, types]) => ({ path, type: [...types].sort().join(' | ') }));
}

function isChild(path, parent) {
  return path.startsWith(parent + '.') || path.startsWith(parent + '[');
}

export function compare(previous, current, optional = []) {
  const before = new Map(previous.map((x) => [x.path, x.type]));
  const after = new Map(current.map((x) => [x.path, x.type]));
  const changes = [];
  const paths = new Set([...before.keys(), ...after.keys()]);
  for (const path of paths) {
    const from = before.get(path),
      to = after.get(path);
    if (from === to) continue;
    // Report a missing subtree once at its parent, avoiding cascading warnings.
    if (changes.some((c) => isChild(path, c.path))) continue;
    let kind = 'Type changed',
      severity = 'High';
    if (!from) {
      kind = 'Added';
      severity = 'Low';
    } else if (!to) {
      kind = 'Removed';
      if (optional.includes(path)) severity = 'Review';
    } 
    else {
  const getTypes = (value) =>
    value.split(' | ').filter(
      (type) => type !== 'empty' && type !== 'null'
    );

  const oldTypes = getTypes(from);
  const newTypes = getTypes(to);

  const typeChanged =
    oldTypes.length > 0 &&
    newTypes.length > 0 &&
    oldTypes.join('|') !== newTypes.join('|');

  if (typeChanged) {
    kind = 'Type changed';
    severity = 'High';
  } else if (from.includes('empty') || to.includes('empty')) {
    kind = 'Array evidence changed';
    severity = 'Review';
  } else {
    kind = 'Nullable';
    severity = 'Review';
  }
}
    changes.push({ path, from: from || '—', to: to || '—', kind, severity });
  }
  return changes;
}

export function statusFor(changes) {
  if (changes.some((c) => c.severity === 'High')) return 'Potentially breaking';
  if (changes.some((c) => c.severity === 'Review')) return 'Review';
  return changes.length ? 'Additions only' : 'Unchanged';
}
