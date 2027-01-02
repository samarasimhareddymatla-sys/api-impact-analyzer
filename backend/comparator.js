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
    let type = typeof value;
    if (value === null) type = 'null';
    if (Array.isArray(value)) type = 'array';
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

export function isChild(path, parent) {
  return path.startsWith(parent + '.') || path.startsWith(parent + '[');
}

// Only concrete types determine whether two values are incompatible.
function concreteTypes(types) {
  return types.split(' | ').filter(type => type !== 'empty' && type !== 'null').join(' | ');
}

function classify(from, to, optional) {
  if (!from) return { kind: 'Added', severity: 'Low' };
  if (!to) return { kind: 'Removed', severity: optional ? 'Review' : 'High' };

  const oldTypes = concreteTypes(from);
  const newTypes = concreteTypes(to);
  if (oldTypes && newTypes && oldTypes !== newTypes) {
    return { kind: 'Type changed', severity: 'High' };
  }
  if (from.includes('empty') || to.includes('empty')) {
    return { kind: 'Array evidence changed', severity: 'Review' };
  }
  return { kind: 'Nullable', severity: 'Review' };
}

export function compare(previous, current, optional = []) {
  const before = new Map(previous.map(field => [field.path, field.type]));
  const after = new Map(current.map(field => [field.path, field.type]));
  const paths = new Set([...before.keys(), ...after.keys()]);
  const changes = [];

  // Skip a lost subtree, but keep comparing children that can still be observed.
  function parentCovers(path, parent) {
    if (!isChild(path, parent.path)) return false;
    const items = parent.path + '[]';
    if (path.startsWith(items)) return !before.has(items) || !after.has(items);
    return !parent.from.includes('object') || !parent.to.includes('object');
  }

  for (const path of paths) {
    const from = before.get(path);
    const to = after.get(path);
    if (from === to) continue;
    if (changes.some(parent => parentCovers(path, parent))) continue;

    const { kind, severity } = classify(from, to, optional.includes(path));
    changes.push({ path, from: from || '—', to: to || '—', kind, severity });
  }
  return changes;
}

export function statusFor(changes) {
  if (changes.some((c) => c.severity === 'High')) return 'Potentially breaking';
  if (changes.some((c) => c.severity === 'Review')) return 'Review';
  return changes.length ? 'Additions only' : 'Unchanged';
}
