/* SP JSON Studio — pure JSON logic (no DOM). Works in the browser and in Node. */
(function (root) {
  'use strict';

  function lineColFromOffset(text, offset) {
    var clamped = Math.max(0, Math.min(offset, text.length));
    var before = text.slice(0, clamped);
    var lines = before.split('\n');
    var line = lines.length;
    var column = lines[lines.length - 1].length + 1;
    return { line: line, column: column };
  }

  /* Parse JSON and, on failure, report the exact line/column.
     V8 (Chrome/Node) error messages carry "at position N"; other engines may
     not, in which case position stays null and we say so honestly. */
  function parseWithPosition(text) {
    try {
      return { ok: true, value: JSON.parse(text) };
    } catch (e) {
      var message = e && e.message ? String(e.message) : 'Invalid JSON';
      var m = message.match(/position\s+(\d+)/i);
      var pos = null;
      if (m) {
        var lc = lineColFromOffset(text, parseInt(m[1], 10));
        pos = { offset: parseInt(m[1], 10), line: lc.line, column: lc.column };
      }
      return { ok: false, message: message, position: pos };
    }
  }

  function formatJson(value, indent) {
    return JSON.stringify(value, null, indent == null ? 2 : indent);
  }

  function minifyJson(value) {
    return JSON.stringify(value);
  }

  function sortKeysDeep(value, recursive) {
    if (Array.isArray(value)) {
      return recursive ? value.map(function (v) { return sortKeysDeep(v, true); }) : value.slice();
    }
    if (value !== null && typeof value === 'object') {
      var out = {};
      Object.keys(value).sort().forEach(function (k) {
        out[k] = recursive ? sortKeysDeep(value[k], true) : value[k];
      });
      return out;
    }
    return value;
  }

  function typeOf(value) {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    return typeof value;
  }

  function countNodes(value) {
    if (Array.isArray(value)) {
      var n = 1;
      value.forEach(function (v) { n += countNodes(v); });
      return n;
    }
    if (value !== null && typeof value === 'object') {
      var m = 1;
      Object.keys(value).forEach(function (k) { m += countNodes(value[k]); });
      return m;
    }
    return 1;
  }

  /* Convert an array of objects into {columns, rows} for a table view.
     Returns null with a reason when the value is not a table-shaped array. */
  function toTable(value) {
    if (!Array.isArray(value)) return { ok: false, reason: 'The JSON is not an array, so it cannot be shown as a table.' };
    if (value.length === 0) return { ok: false, reason: 'The array is empty — there are no rows to show.' };
    var columns = [];
    var seen = {};
    var allObjects = true;
    value.forEach(function (row) {
      if (row === null || typeof row !== 'object' || Array.isArray(row)) { allObjects = false; return; }
      Object.keys(row).forEach(function (k) {
        if (!seen[k]) { seen[k] = true; columns.push(k); }
      });
    });
    if (!allObjects) return { ok: false, reason: 'Table view needs an array of objects — this array contains values that are not objects.' };
    var rows = value.map(function (row) {
      return columns.map(function (c) {
        var v = row[c];
        if (v === undefined) return '';
        if (v === null) return 'null';
        if (typeof v === 'object') return JSON.stringify(v);
        return String(v);
      });
    });
    return { ok: true, columns: columns, rows: rows };
  }

  /* Simple dot-path query: user.name, users[0].name, a.b[2].c, ["weird key"].
     Deliberately NOT full JSONPath — only dot paths and bracket indexes/keys. */
  function queryPath(value, path) {
    var segments = [];
    var i = 0;
    var s = String(path).trim();
    if (s === '') return { found: false, reason: 'Enter a path, for example user.name or users[0].name.' };
    if (s === '$') return { found: true, value: value };
    if (s.charAt(0) === '$') s = s.slice(1);
    if (s.charAt(0) === '.') s = s.slice(1);
    while (i < s.length) {
      var ch = s.charAt(i);
      if (ch === '.') { i++; continue; }
      if (ch === '[') {
        var close = s.indexOf(']', i);
        if (close === -1) return { found: false, reason: 'Missing closing bracket ] in the path.' };
        var inside = s.slice(i + 1, close).trim();
        var key;
        if (/^["'].*["']$/.test(inside)) {
          key = inside.slice(1, -1);
        } else if (/^\d+$/.test(inside)) {
          key = parseInt(inside, 10);
        } else if (inside === '') {
          return { found: false, reason: 'Empty brackets [] in the path.' };
        } else {
          key = inside;
        }
        segments.push(key);
        i = close + 1;
        continue;
      }
      var m = s.slice(i).match(/^[A-Za-z0-9_$]+/);
      if (!m) return { found: false, reason: 'Could not read the path at character ' + (i + 1) + ' ("' + ch + '"). Use letters, digits, _ or $, dots and [index].' };
      segments.push(m[0]);
      i += m[0].length;
    }
    var current = value;
    var walked = [];
    for (var j = 0; j < segments.length; j++) {
      var seg = segments[j];
      walked.push(typeof seg === 'number' ? '[' + seg + ']' : (walked.length ? '.' : '') + seg);
      if (current === null || typeof current !== 'object' || !(seg in current)) {
        return { found: false, reason: 'Not found: no key "' + seg + '" at "' + walked.join('').replace(/^\./, '') + '".' };
      }
      current = current[seg];
    }
    return { found: true, value: current };
  }

  /* Simple structural diff (recursive). Added / removed / changed keys only —
     not a line diff. Arrays are compared index by index. */
  function diffJson(a, b, basePath, out) {
    out = out || [];
    basePath = basePath || '';
    function pathFor(parent, key) {
      if (/^\d+$/.test(String(key))) return parent === '' ? '[' + key + ']' : parent + '[' + key + ']';
      if (parent === '') return String(key);
      return parent + '.' + key;
    }
    if (a === b) return out;
    var ta = typeOf(a), tb = typeOf(b);
    if (ta !== tb) {
      out.push({ type: 'changed', path: basePath || '(root)', oldValue: a, newValue: b });
      return out;
    }
    if (ta === 'object') {
      var keys = {};
      Object.keys(a).forEach(function (k) { keys[k] = true; });
      Object.keys(b).forEach(function (k) { keys[k] = true; });
      Object.keys(keys).sort().forEach(function (k) {
        var p = pathFor(basePath, k);
        if (!(k in a)) out.push({ type: 'added', path: p, oldValue: undefined, newValue: b[k] });
        else if (!(k in b)) out.push({ type: 'removed', path: p, oldValue: a[k], newValue: undefined });
        else diffJson(a[k], b[k], p, out);
      });
      return out;
    }
    if (ta === 'array') {
      var len = Math.max(a.length, b.length);
      for (var i = 0; i < len; i++) {
        var p2 = pathFor(basePath, i);
        if (i >= a.length) out.push({ type: 'added', path: p2, oldValue: undefined, newValue: b[i] });
        else if (i >= b.length) out.push({ type: 'removed', path: p2, oldValue: a[i], newValue: undefined });
        else diffJson(a[i], b[i], p2, out);
      }
      return out;
    }
    out.push({ type: 'changed', path: basePath || '(root)', oldValue: a, newValue: b });
    return out;
  }

  function shortValue(value) {
    if (value === null) return 'null';
    if (typeof value === 'string') return JSON.stringify(value.length > 60 ? value.slice(0, 60) + '…' : value);
    if (typeof value === 'object') return typeOf(value) === 'array' ? 'Array(' + value.length + ')' : 'Object{' + Object.keys(value).length + '}';
    return String(value);
  }

  root.JSONCore = {
    parseWithPosition: parseWithPosition,
    lineColFromOffset: lineColFromOffset,
    formatJson: formatJson,
    minifyJson: minifyJson,
    sortKeysDeep: sortKeysDeep,
    typeOf: typeOf,
    countNodes: countNodes,
    toTable: toTable,
    queryPath: queryPath,
    diffJson: diffJson,
    shortValue: shortValue
  };
})(typeof window !== 'undefined' ? window : globalThis);
