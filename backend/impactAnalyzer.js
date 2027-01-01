import { parse } from '@babel/parser';
import babel from '@babel/traverse';
import { childPath, invalid } from './comparator.js';
const traverse = babel.default || babel;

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
  const relevant = changes.filter((c) => c.kind !== 'Added');
  function check({ node, parent }) {
    if (parent.object === node && reference(parent, variable)) return;
    const methodCall = parent.callee === node;
    const path = reference(methodCall ? node.object : node, variable);
    if (!path) return;
    const change = relevant.find(
      (c) => path === c.path || path.startsWith(c.path + '.') || path.startsWith(c.path + '[')
    );
    if (!change) return;
    if (impacts.length >= 200) throw invalid('Too many references. Paste a smaller snippet.');
    const operation = methodCall && !node.computed ? node.property.name + '()' : 'read';
    impacts.push({
      line: node.loc.start.line,
      field: change.path,
      path,
      operation,
      kind: change.kind,
    });
  }
  try {
    const tree = parse(code, {
      sourceType: 'unambiguous',
      plugins: ['jsx'],
      allowReturnOutsideFunction: true,
    });
    traverse(tree, { MemberExpression: check, OptionalMemberExpression: check });
  } catch (error) {
    if (error.status) throw error;
    throw invalid(
      'Invalid JavaScript or JSX' +
        (error.loc ? ' on line ' + error.loc.line : '') +
        '. Wrap adjacent JSX elements in <> and </>.'
    );
  }
  return impacts;
}
