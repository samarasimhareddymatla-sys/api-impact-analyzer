import { parse } from '@babel/parser';
import babel from '@babel/traverse';
import { childPath, invalid, isChild } from './comparator.js';

const traverse = babel.default || babel;

// Translate a reference such as user.items[0].price to $.items[].price.
function reference(node, variable) {
  if (node.type === 'Identifier') return node.name === variable ? '$' : null;
  if (!['MemberExpression', 'OptionalMemberExpression'].includes(node.type)) return null;

  const base = reference(node.object, variable);
  if (!base) return null;
  if (!node.computed) return childPath(base, node.property.name);
  if (node.property.type === 'NumericLiteral') return base + '[]';
  if (node.property.type === 'StringLiteral') return childPath(base, node.property.value);
  return null;
}

export function analyzeCode(code, variable, changes) {
  if (!code.trim()) return [];
  const impacts = [];
  // Prefer the most specific change when a parent and a child both changed.
  const relevant = changes.filter(change => change.kind !== 'Added');
  relevant.sort((a, b) => b.path.length - a.path.length);

  function record(change, path, line, operation) {
    if (!change) return;
    if (impacts.length >= 200) throw invalid('Too many references. Paste a smaller snippet.');
    impacts.push({ line, field: change.path, path, operation, kind: change.kind });
  }

  function checkMember({ node, parent }) {
    // Only report the outermost part of a chain such as user.address.city.
    if (parent.object === node && reference(parent, variable)) return;
    const methodCall = parent.callee === node;
    const path = reference(methodCall ? node.object : node, variable);
    if (!path) return;

    const operation = methodCall && !node.computed ? node.property.name + '()' : 'read';
    const change = relevant.find(item => path === item.path || isChild(path, item.path));
    record(change, path, node.property.loc.start.line, operation);
  }

  function checkDestructuring({ node }) {
    if (node.id.type !== 'ObjectPattern' || !node.init) return;
    const base = reference(node.init, variable);
    if (!base) return;
    for (const property of node.id.properties) {
      if (property.type !== 'ObjectProperty' || property.computed) continue;
      const key = property.key.name ?? property.key.value;
      const path = childPath(base, key);
      // Access to the parent itself is already checked by checkMember.
      const change = relevant.find(item => item.path === path);
      record(change, path, property.key.loc.start.line, 'destructure');
    }
  }

  try {
    const tree = parse(code, {
      sourceType: 'unambiguous',
      plugins: ['jsx'],
      allowReturnOutsideFunction: true,
    });
    traverse(tree, {
      MemberExpression: checkMember,
      OptionalMemberExpression: checkMember,
      VariableDeclarator: checkDestructuring,
    });
  } catch (error) {
    if (error.status) throw error;
    const location = error.loc ? ' on line ' + error.loc.line : '';
    throw invalid('Invalid JavaScript or JSX' + location + '. Wrap adjacent JSX elements in <> and </>.');
  }
  return impacts;
}
