/* SP JSON Studio — app wiring (DOM). All JSON work is local, in the browser. */
(function () {
  'use strict';
  var C = window.JSONCore;
  var LS_KEY = 'sp-json-studio-current';

  var $ = function (id) { return document.getElementById(id); };
  var input = $('jsonInput'), gutter = $('gutter'), statusEl = $('statusLine'),
    errBox = $('errorBox'), errText = $('errorText'), errLine = $('errorLine'),
    treeEl = $('treeView'), treeCount = $('treeCount'),
    tableWrap = $('tableWrap'), tableNote = $('tableNote'),
    notice = $('notice');

  var SAMPLE = {
    library: 'Katiadi Public Library',
    established: 1998,
    open: true,
    books: [
      { title: 'Behave', author: 'Robert M. Sapolsky', year: 2017, available: true, tags: ['psychology', 'biology'] },
      { title: 'Thinking, Fast and Slow', author: 'Daniel Kahneman', year: 2011, available: false, tags: ['psychology', 'decision making'] },
      { title: 'A Brief History of Time', author: 'Stephen Hawking', year: 1988, available: true, tags: ['physics', 'cosmology'] }
    ],
    address: { street: 'College Road', city: 'Katiadi', district: 'Kishoreganj' },
    members: 1240,
    rating: null
  };

  function showNotice(msg) {
    notice.textContent = msg;
    notice.hidden = false;
  }
  function hideNotice() { notice.hidden = true; }

  function currentParsed() {
    var text = input.value;
    if (text.trim() === '') return { empty: true };
    var r = C.parseWithPosition(text);
    if (!r.ok) return { empty: false, ok: false, error: r };
    return { empty: false, ok: true, value: r.value };
  }

  function updateGutter(errPos) {
    var lines = input.value.split('\n');
    var html = '';
    for (var i = 0; i < lines.length; i++) {
      var cls = '';
      if (errPos && errPos.line === i + 1) cls = ' class="err"';
      html += '<div' + cls + '>' + (i + 1) + '</div>';
    }
    gutter.innerHTML = html;
  }

  function validate(showTree) {
    var text = input.value;
    var size = new Blob([text]).size;
    var lines = text === '' ? 0 : text.split('\n').length;
    if (text.trim() === '') {
      statusEl.innerHTML = '<span>Empty — paste or type some JSON to begin.</span><span>' + lines + ' lines · ' + size + ' B</span>';
      errBox.hidden = true;
      updateGutter(null);
      if (showTree) { treeEl.innerHTML = '<p class="empty-note">Nothing to show yet — paste some JSON above.</p>'; treeCount.textContent = ''; tableWrap.innerHTML = ''; tableNote.textContent = ''; }
      return null;
    }
    var r = C.parseWithPosition(text);
    if (!r.ok) {
      var posText = '';
      if (r.position) {
        posText = ' Line ' + r.position.line + ', column ' + r.position.column + ' (character ' + r.position.offset + ').';
        errLine.textContent = 'Error at line ' + r.position.line + ', column ' + r.position.column + '.';
      } else {
        errLine.textContent = 'Error — this browser did not report a character position, so only the message is shown.';
      }
      errText.textContent = r.message + '.' + posText;
      errBox.hidden = false;
      statusEl.innerHTML = '<span class="bad">Invalid JSON</span><span>' + lines + ' lines · ' + size + ' B</span>';
      updateGutter(r.position);
      if (showTree) { treeEl.innerHTML = '<p class="empty-note">Fix the error above and the tree will appear here.</p>'; treeCount.textContent = ''; tableWrap.innerHTML = ''; tableNote.textContent = ''; }
      return null;
    }
    errBox.hidden = true;
    var nodes = C.countNodes(r.value);
    statusEl.innerHTML = '<span class="ok">Valid JSON</span><span>' + C.typeOf(r.value) + ' · ' + nodes + ' nodes · ' + lines + ' lines · ' + size + ' B</span>';
    updateGutter(null);
    if (showTree) renderTree(r.value);
    return r.value;
  }

  /* ---- Tree view ---- */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function renderTree(value) {
    treeCount.textContent = C.countNodes(value) + ' nodes';
    treeEl.innerHTML = '';
    var ul = document.createElement('ul');
    ul.appendChild(treeNode('(root)', value, true));
    treeEl.appendChild(ul);
  }
  function treeNode(key, value, isRoot) {
    var li = document.createElement('li');
    var t = C.typeOf(value);
    if (t === 'object' || t === 'array') {
      var kids = t === 'array' ? value.length : Object.keys(value).length;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toggle';
      btn.textContent = '▾';
      btn.setAttribute('aria-label', 'Collapse ' + key);
      var label = document.createElement('span');
      label.innerHTML = (isRoot ? '' : '<span class="key">' + esc(key) + '</span>: ') +
        '<span class="t-type">' + t + '</span> <span class="count">(' + kids + ' ' + (kids === 1 ? (t === 'array' ? 'item' : 'key') : (t === 'array' ? 'items' : 'keys')) + ')</span>';
      var childUl = document.createElement('ul');
      var entries = t === 'array' ? value.map(function (v, i) { return [i, v]; }) : Object.keys(value).map(function (k) { return [k, value[k]]; });
      entries.forEach(function (e) { childUl.appendChild(treeNode(e[0], e[1], false)); });
      btn.addEventListener('click', function () {
        var hidden = childUl.style.display === 'none';
        childUl.style.display = hidden ? '' : 'none';
        btn.textContent = hidden ? '▾' : '▸';
        btn.setAttribute('aria-label', (hidden ? 'Collapse ' : 'Expand ') + key);
      });
      li.appendChild(btn);
      li.appendChild(label);
      li.appendChild(childUl);
    } else {
      var span = document.createElement('span');
      var cls = t === 'string' ? 't-string' : (t === 'number' ? 't-number' : (t === 'boolean' ? 't-bool' : 't-null'));
      var shown = t === 'string' ? '"' + esc(value) + '"' : esc(String(value));
      span.innerHTML = (isRoot ? '' : '<span class="key">' + esc(key) + '</span>: ') +
        '<span class="' + cls + '">' + shown + '</span><span class="t-type">' + t + '</span>';
      li.appendChild(span);
    }
    return li;
  }
  function setAllTree(collapse) {
    treeEl.querySelectorAll('ul ul').forEach(function (ul) { ul.style.display = collapse ? 'none' : ''; });
    treeEl.querySelectorAll('.toggle').forEach(function (b) { b.textContent = collapse ? '▸' : '▾'; });
  }

  /* ---- Table view ---- */
  function renderTable(value) {
    var t = C.toTable(value);
    if (!t.ok) {
      tableWrap.innerHTML = '';
      tableNote.textContent = t.reason;
      return;
    }
    tableNote.textContent = 'Showing ' + t.rows.length + ' rows and ' + t.columns.length + ' columns.';
    var html = '<table class="data"><thead><tr>' + t.columns.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
    t.rows.forEach(function (row) {
      html += '<tr>' + row.map(function (cell) { return '<td>' + esc(cell) + '</td>'; }).join('') + '</tr>';
    });
    html += '</tbody></table>';
    tableWrap.innerHTML = html;
  }

  /* ---- Actions ---- */
  function flashSaved() {
    var el = $('savedNote');
    el.textContent = 'Saved to this browser just now.';
    el.classList.add('saved');
    setTimeout(function () { el.textContent = ''; el.classList.remove('saved'); }, 4000);
  }

  $('formatBtn').addEventListener('click', function () {
    var v = validate(false);
    if (v === null) { showNotice('Cannot format — fix the JSON error first.'); return; }
    hideNotice();
    input.value = C.formatJson(v, 2);
    validate(true);
  });
  $('minifyBtn').addEventListener('click', function () {
    var v = validate(false);
    if (v === null) { showNotice('Cannot minify — fix the JSON error first.'); return; }
    hideNotice();
    input.value = C.minifyJson(v);
    validate(true);
  });
  $('sortBtn').addEventListener('click', function () {
    var v = validate(false);
    if (v === null) { showNotice('Cannot sort keys — fix the JSON error first.'); return; }
    hideNotice();
    var sorted = C.sortKeysDeep(v, $('recursiveSort').checked);
    input.value = C.formatJson(sorted, 2);
    validate(true);
  });
  $('validateBtn').addEventListener('click', function () {
    var v = validate(true);
    if (v !== null) { hideNotice(); renderTable(v); }
  });
  $('copyBtn').addEventListener('click', function () {
    if (input.value.trim() === '') { showNotice('Nothing to copy — the editor is empty.'); return; }
    var done = function () { showNotice('Copied to the clipboard.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(input.value).then(done, function () { fallbackCopy(); done(); });
    } else { fallbackCopy(); done(); }
    function fallbackCopy() {
      input.focus(); input.select();
      try { document.execCommand('copy'); } catch (e) { /* clipboard unavailable */ }
    }
  });
  $('downloadBtn').addEventListener('click', function () {
    if (input.value.trim() === '') { showNotice('Nothing to download — the editor is empty.'); return; }
    var blob = new Blob([input.value], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sp-json-studio.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });
  $('clearBtn').addEventListener('click', function () {
    if (input.value !== '' && !window.confirm('Clear the editor? Unsaved changes will be lost.')) return;
    input.value = '';
    hideNotice();
    validate(true);
    tableWrap.innerHTML = '';
    tableNote.textContent = '';
  });
  $('sampleBtn').addEventListener('click', function () {
    input.value = C.formatJson(SAMPLE, 2);
    hideNotice();
    validate(true);
    renderTable(SAMPLE);
    showNotice('Sample data loaded — a small library catalogue. Replace it with your own JSON any time.');
  });
  $('saveBtn').addEventListener('click', function () {
    try {
      localStorage.setItem(LS_KEY, input.value);
      flashSaved();
    } catch (e) {
      showNotice('Could not save — this browser blocked localStorage.');
    }
  });
  $('uploadInput').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      input.value = String(reader.result || '');
      hideNotice();
      validate(true);
      var v = currentParsed();
      if (v.ok) renderTable(v.value);
      showNotice('Loaded "' + file.name + '" (' + file.size + ' bytes).');
    };
    reader.onerror = function () { showNotice('Could not read that file.'); };
    reader.readAsText(file);
    e.target.value = '';
  });

  $('expandAllBtn').addEventListener('click', function () { setAllTree(false); });
  $('collapseAllBtn').addEventListener('click', function () { setAllTree(true); });

  $('runQueryBtn').addEventListener('click', function () {
    var v = validate(false);
    var out = $('queryResult');
    if (v === null) { out.hidden = false; out.innerHTML = '<span class="missing">Fix the JSON error first, then run the query.</span>'; return; }
    var q = $('queryInput').value;
    var r = C.queryPath(v, q);
    out.hidden = false;
    if (!r.found) {
      out.innerHTML = '<span class="missing">Not found.</span>\n' + esc(r.reason);
    } else {
      out.innerHTML = '<span class="found">Found.</span>\n' + esc(C.formatJson(r.value, 2));
    }
  });
  $('queryInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); $('runQueryBtn').click(); }
  });

  $('runDiffBtn').addEventListener('click', function () {
    var v = validate(false);
    var list = $('diffList'), summary = $('diffSummary');
    list.innerHTML = '';
    summary.textContent = '';
    if (v === null) { summary.textContent = 'Fix the JSON error in the main editor first.'; return; }
    var second = $('compareInput').value;
    if (second.trim() === '') { summary.textContent = 'Paste the second JSON into the box above first.'; return; }
    var r2 = C.parseWithPosition(second);
    if (!r2.ok) {
      summary.textContent = 'The second JSON is invalid: ' + r2.message + (r2.position ? ' (line ' + r2.position.line + ', column ' + r2.position.column + ')' : ' — no character position reported by this browser.');
      return;
    }
    var diffs = C.diffJson(v, r2.value);
    var counts = { added: 0, removed: 0, changed: 0 };
    diffs.forEach(function (d) { counts[d.type]++; });
    summary.textContent = diffs.length === 0
      ? 'The two JSON values are identical.'
      : diffs.length + ' difference' + (diffs.length === 1 ? '' : 's') + ' — ' + counts.added + ' added, ' + counts.removed + ' removed, ' + counts.changed + ' changed. (Simple structural diff, not a line diff.)';
    diffs.forEach(function (d) {
      var li = document.createElement('li');
      li.className = d.type;
      var body = '<span class="tag">' + d.type + '</span>  ' + esc(d.path);
      if (d.type === 'added') body += '\n-> ' + esc(C.formatJson(d.newValue, 2));
      else if (d.type === 'removed') body += '\n-> ' + esc(C.formatJson(d.oldValue, 2));
      else body += '\n- ' + esc(C.shortValue(d.oldValue)) + '\n+ ' + esc(C.shortValue(d.newValue));
      li.textContent = '';
      li.innerHTML = body;
      list.appendChild(li);
    });
  });

  /* ---- Editor live behaviour ---- */
  var debounce = null;
  input.addEventListener('input', function () {
    clearTimeout(debounce);
    debounce = setTimeout(function () {
      var v = validate(false);
      if (v !== null) { renderTree(v); renderTable(v); }
    }, 350);
  });
  input.addEventListener('scroll', function () { gutter.scrollTop = input.scrollTop; });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Tab') {
      e.preventDefault();
      var start = input.selectionStart, end = input.selectionEnd;
      input.value = input.value.slice(0, start) + '  ' + input.value.slice(end);
      input.selectionStart = input.selectionEnd = start + 2;
      validate(false);
    }
  });

  /* Restore saved work */
  try {
    var saved = localStorage.getItem(LS_KEY);
    if (saved) {
      input.value = saved;
      showNotice('Restored the JSON you saved in this browser earlier.');
    }
  } catch (e) { /* localStorage unavailable */ }

  validate(true);
  var restored = currentParsed();
  if (restored.ok) renderTable(restored.value);
})();
