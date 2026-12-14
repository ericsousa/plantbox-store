/* ==========================================================================
   PlantBox Docs — Engine 100% Offline (roteamento, busca, TOC, highlight)
   ========================================================================== */
(function () {
  'use strict';

  const DOCS = window.PLANTBOX_DOCS;
  const STORAGE_THEME = 'plantbox_docs_theme';
  const STORAGE_FAST = 'plantbox_docs_fast';

  const els = {
    sidebar: document.getElementById('sidebar'),
    sidebarNav: document.getElementById('sidebarNav'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    menuToggle: document.getElementById('menuToggle'),
    docContent: document.getElementById('docContent'),
    pager: document.getElementById('pager'),
    tocList: document.getElementById('tocList'),
    themeToggle: document.getElementById('themeToggle'),
    fastModeToggle: document.getElementById('fastModeToggle'),
    fastModeLabel: document.getElementById('fastModeLabel'),
    fastModeBanner: document.getElementById('fastModeBanner'),
    fastModeDisable: document.getElementById('fastModeDisable'),
    searchTrigger: document.getElementById('searchTrigger'),
    searchModal: document.getElementById('searchModal'),
    searchInput: document.getElementById('searchInput'),
    searchResults: document.getElementById('searchResults'),
  };

  let currentPageId = null;
  let searchIndex = [];
  let selectedSearchIdx = 0;
  let currentSearchMatches = [];
  let tocObserver = null;

  /* ---------- Tema (Claro / Escuro) ---------- */
  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(STORAGE_THEME); } catch (_) {}
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = saved || (prefersDark ? 'dark' : 'light');
    applyTheme(theme);

    els.themeToggle.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem(STORAGE_THEME, next); } catch (_) {}
    });
  }

  function applyTheme(theme) {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }

  /* ---------- Modo Revisão Rápida ---------- */
  function initFastMode() {
    let enabled = false;
    try { enabled = localStorage.getItem(STORAGE_FAST) === '1'; } catch (_) {}
    setFastMode(enabled);

    els.fastModeToggle.addEventListener('click', () => {
      setFastMode(!document.body.classList.contains('fast-mode'));
    });

    els.fastModeDisable.addEventListener('click', () => {
      setFastMode(false);
    });
  }

  function setFastMode(enabled) {
    document.body.classList.toggle('fast-mode', enabled);
    els.fastModeToggle.classList.toggle('active', enabled);
    els.fastModeLabel.textContent = enabled ? 'Modo Rápido: ON' : 'Modo Rápido';
    els.fastModeBanner.hidden = !enabled;
    try { localStorage.setItem(STORAGE_FAST, enabled ? '1' : '0'); } catch (_) {}
    if (currentPageId) buildToc();
  }

  /* ---------- Utilitários ---------- */
  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function slugify(text) {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function stripHtml(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
  }

  /* ---------- Syntax Highlighter Offline (single-pass seguro) ---------- */
  function highlightCode(raw, lang) {
    const l = (lang || '').toLowerCase();
    if (l === 'ts' || l === 'typescript' || l === 'js' || l === 'javascript') {
      return highlightTS(raw);
    }
    if (l === 'html' || l === 'angular') {
      return highlightHTML(raw);
    }
    if (l === 'sql') {
      return highlightSQL(raw);
    }
    if (l === 'json') {
      return highlightJSON(raw);
    }
    if (l === 'bash' || l === 'sh' || l === 'powershell' || l === 'ps1') {
      return highlightShell(raw);
    }
    return escapeHtml(raw);
  }

  function highlightTS(code) {
    const kw = new Set([
      'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return', 'if', 'else',
      'for', 'of', 'in', 'while', 'try', 'catch', 'finally', 'throw', 'new', 'async', 'await',
      'class', 'extends', 'implements', 'interface', 'type', 'private', 'public', 'protected',
      'readonly', 'static', 'as', 'typeof', 'instanceof', 'void', 'null', 'undefined', 'true', 'false', 'this'
    ]);
    const types = new Set([
      'string', 'number', 'boolean', 'unknown', 'any', 'never', 'Observable', 'Promise', 'Signal',
      'Produto', 'ItemPedido', 'Usuario', 'PedidoHistorico', 'PedidoCriado', 'Routes', 'ServerRoute',
      'ApplicationConfig', 'CanActivateFn', 'HttpInterceptorFn', 'HttpClient', 'HttpErrorResponse',
      'Request', 'Response', 'NextFunction', 'Pool', 'NgForm', 'Router', 'ActivatedRoute', 'ProdutoAdmin'
    ]);
    const regex = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|`(?:\\[\s\S]|[^`])*`|'(?:\\.|[^'\n])*'|"(?:\\.|[^"\n])*"|@[A-Za-z_]\w*|\b\d+(?:[._]\d+)*\b|\b[A-Za-z_]\w*\b)/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = regex.exec(code)) !== null) {
      out += escapeHtml(code.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith('//') || tok.startsWith('/*')) {
        out += `<span class="tok-com">${escapeHtml(tok)}</span>`;
      } else if (tok[0] === "'" || tok[0] === '"' || tok[0] === '`') {
        out += `<span class="tok-str">${escapeHtml(tok)}</span>`;
      } else if (tok[0] === '@') {
        out += `<span class="tok-dec">${escapeHtml(tok)}</span>`;
      } else if (/^\d/.test(tok)) {
        out += `<span class="tok-num">${escapeHtml(tok)}</span>`;
      } else if (kw.has(tok)) {
        out += `<span class="tok-kw">${escapeHtml(tok)}</span>`;
      } else if (types.has(tok)) {
        out += `<span class="tok-type">${escapeHtml(tok)}</span>`;
      } else if (code[regex.lastIndex] === '(') {
        out += `<span class="tok-fn">${escapeHtml(tok)}</span>`;
      } else {
        out += escapeHtml(tok);
      }
      last = regex.lastIndex;
    }
    return out + escapeHtml(code.slice(last));
  }

  function highlightHTML(code) {
    const regex = /(<!--[\s\S]*?-->|@(?:if|else if|else|for|switch|case|default|empty)\b|\{\{[\s\S]*?\}\}|<\/?[A-Za-z][\w-]*|\/?>|(?:\[[\w.-]+\]|\([\w.-]+\)|\[\([\w.-]+\)\]|#[\w-]+|[a-zA-Z_:][\w:.-]*)(?==)|"[^"]*"|'[^']*')/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = regex.exec(code)) !== null) {
      out += escapeHtml(code.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith('<!--')) {
        out += `<span class="tok-com">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith('@')) {
        out += `<span class="tok-ctrl">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith('{{')) {
        out += `<span class="tok-fn">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith('<') || tok === '>' || tok === '/>') {
        out += `<span class="tok-tag">${escapeHtml(tok)}</span>`;
      } else if (tok[0] === '"' || tok[0] === "'") {
        out += `<span class="tok-str">${escapeHtml(tok)}</span>`;
      } else {
        out += `<span class="tok-attr">${escapeHtml(tok)}</span>`;
      }
      last = regex.lastIndex;
    }
    return out + escapeHtml(code.slice(last));
  }

  function highlightSQL(code) {
    const kw = new Set([
      'CREATE', 'TABLE', 'IF', 'NOT', 'EXISTS', 'PRIMARY', 'KEY', 'REFERENCES', 'ON', 'DELETE',
      'RESTRICT', 'CASCADE', 'DEFAULT', 'CHECK', 'UNIQUE', 'NULL', 'INDEX', 'SELECT', 'FROM',
      'WHERE', 'JOIN', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'RETURNING', 'ORDER', 'BY',
      'DESC', 'ASC', 'GROUP', 'AS', 'AND', 'OR', 'IN', 'BEGIN', 'COMMIT', 'ROLLBACK', 'FOR',
      'SERIAL', 'INTEGER', 'NUMERIC', 'VARCHAR', 'TEXT', 'TIMESTAMPTZ', 'ANY'
    ]);
    const regex = /(--[^\n]*|'(?:''|[^'])*'|\$\d+|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = regex.exec(code)) !== null) {
      out += escapeHtml(code.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith('--')) {
        out += `<span class="tok-com">${escapeHtml(tok)}</span>`;
      } else if (tok[0] === "'") {
        out += `<span class="tok-str">${escapeHtml(tok)}</span>`;
      } else if (tok[0] === '$' || /^\d/.test(tok)) {
        out += `<span class="tok-num">${escapeHtml(tok)}</span>`;
      } else if (kw.has(tok.toUpperCase())) {
        out += `<span class="tok-kw">${escapeHtml(tok)}</span>`;
      } else if (code[regex.lastIndex] === '(') {
        out += `<span class="tok-fn">${escapeHtml(tok)}</span>`;
      } else {
        out += escapeHtml(tok);
      }
      last = regex.lastIndex;
    }
    return out + escapeHtml(code.slice(last));
  }

  function highlightJSON(code) {
    const regex = /("(?:\\.|[^"])*")(\s*:)?|\b(true|false|null)\b|-?\b\d+(?:\.\d+)?\b/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = regex.exec(code)) !== null) {
      out += escapeHtml(code.slice(last, m.index));
      const tok = m[0];
      if (m[1] && m[2]) {
        out += `<span class="tok-attr">${escapeHtml(m[1])}</span>${escapeHtml(m[2])}`;
      } else if (m[1]) {
        out += `<span class="tok-str">${escapeHtml(m[1])}</span>`;
      } else if (m[3]) {
        out += `<span class="tok-kw">${escapeHtml(m[3])}</span>`;
      } else {
        out += `<span class="tok-num">${escapeHtml(tok)}</span>`;
      }
      last = regex.lastIndex;
    }
    return out + escapeHtml(code.slice(last));
  }

  function highlightShell(code) {
    const regex = /(#[^\n]*|'(?:[^']*)'|"(?:\\.|[^"])*"|\b(?:cd|npm|npx|git|psql|Copy-Item|node)\b)/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = regex.exec(code)) !== null) {
      out += escapeHtml(code.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith('#')) {
        out += `<span class="tok-com">${escapeHtml(tok)}</span>`;
      } else if (tok[0] === "'" || tok[0] === '"') {
        out += `<span class="tok-str">${escapeHtml(tok)}</span>`;
      } else {
        out += `<span class="tok-fn">${escapeHtml(tok)}</span>`;
      }
      last = regex.lastIndex;
    }
    return out + escapeHtml(code.slice(last));
  }

  /* ---------- Sidebar ---------- */
  function buildSidebar() {
    const html = DOCS.groups
      .map((group) => {
        const pages = DOCS.pages.filter((p) => p.group === group.id);
        const items = pages
          .map(
            (p) => `
          <li>
            <a class="nav-link" href="#${p.id}" data-page="${p.id}">
              <span>${p.shortTitle || p.title}</span>
              ${p.tag ? `<span class="nav-tag">${p.tag}</span>` : ''}
            </a>
          </li>`
          )
          .join('');
        return `
        <div class="nav-group">
          <p class="nav-group-title">${group.title}</p>
          <ul class="nav-list">${items}</ul>
        </div>`;
      })
      .join('');
    els.sidebarNav.innerHTML = html;
  }

  function closeMobileSidebar() {
    els.sidebar.classList.remove('open');
    els.sidebarBackdrop.classList.remove('open');
  }

  /* ---------- Renderização de Página ---------- */
  function renderPage(pageId, anchorId) {
    const page = DOCS.pages.find((p) => p.id === pageId) || DOCS.pages[0];
    if (!page) return;
    currentPageId = page.id;

    const group = DOCS.groups.find((g) => g.id === page.group);
    const eyebrow = group ? group.title : 'Documentação';

    els.docContent.innerHTML = `
      <div class="page-eyebrow">${eyebrow}${page.readTime ? ` · ${page.readTime}` : ''}</div>
      <h1>${page.title}</h1>
      <p class="page-lead">${page.lead}</p>
      ${page.html}
    `;

    // Aplica syntax highlighting e botão de copiar em todos os blocos de código
    enhanceCodeBlocks();
    enhanceTabs();
    enhanceFilters();
    assignHeadingIds();
    buildToc();
    renderPager(page.id);
    updateActiveNav(page.id);
    closeMobileSidebar();

    document.title = `${page.shortTitle || page.title} — PlantBox Docs`;

    if (anchorId) {
      requestAnimationFrame(() => {
        const target = document.getElementById(anchorId);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0 });
        }
      });
    } else {
      window.scrollTo({ top: 0 });
    }
  }

  function wrapWithLineNumbers(highlightedHtml) {
    const rawLines = highlightedHtml.split('\n');
    let openTag = '';
    return rawLines
      .map((line, idx) => {
        let content = openTag + line;
        // Rastreia se algum <span class="..."> ficou aberto nesta linha (ex.: comentário/template multilinha)
        const opens = content.match(/<span class="[^"]+">/g) || [];
        const closes = content.match(/<\/span>/g) || [];
        if (opens.length > closes.length) {
          openTag = opens[opens.length - 1];
          content += '</span>'.repeat(opens.length - closes.length);
        } else {
          openTag = '';
        }
        return `<span class="code-line"><span class="line-no">${idx + 1}</span>${content || ' '}</span>`;
      })
      .join('');
  }

  function enhanceCodeBlocks() {
    els.docContent.querySelectorAll('pre > code[data-lang]').forEach((codeEl) => {
      const raw = codeEl.textContent.replace(/^\n+|\n+$/g, '');
      const lang = codeEl.getAttribute('data-lang') || 'text';
      const file = codeEl.getAttribute('data-file') || '';
      const lineCount = raw.split('\n').length;
      const showLines = codeEl.getAttribute('data-lines') !== 'false' && lineCount >= 6;

      const highlighted = highlightCode(raw, lang);
      codeEl.innerHTML = showLines ? wrapWithLineNumbers(highlighted) : highlighted;

      const pre = codeEl.parentElement;
      if (pre.parentElement && pre.parentElement.classList.contains('code-block')) return;

      const wrapper = document.createElement('div');
      wrapper.className = showLines ? 'code-block with-lines' : 'code-block';

      const header = document.createElement('div');
      header.className = 'code-header';
      header.innerHTML = `
        <span class="code-file">
          <span class="code-lang">${escapeHtml(lang)}</span>
          ${file ? `<span>${escapeHtml(file)}</span>` : ''}
          ${showLines ? `<span style="opacity:.6">(${lineCount} linhas)</span>` : ''}
        </span>
      `;

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'copy-btn';
      copyBtn.textContent = 'Copiar';
      copyBtn.addEventListener('click', () => copyText(raw, copyBtn));
      header.appendChild(copyBtn);

      pre.parentNode.insertBefore(wrapper, pre);
      wrapper.appendChild(header);
      wrapper.appendChild(pre);
    });
  }

  function enhanceFilters() {
    els.docContent.querySelectorAll('[data-filter-group]').forEach((bar) => {
      const targetId = bar.getAttribute('data-filter-group');
      const table = document.getElementById(targetId);
      if (!table) return;
      const chips = bar.querySelectorAll('.filter-chip');
      const rows = table.querySelectorAll('tbody tr');
      chips.forEach((chip) => {
        chip.addEventListener('click', () => {
          const cat = chip.getAttribute('data-filter');
          chips.forEach((c) => c.classList.toggle('active', c === chip));
          rows.forEach((tr) => {
            const rowCat = tr.getAttribute('data-cat');
            tr.style.display = cat === 'all' || rowCat === cat ? '' : 'none';
          });
        });
      });
    });
  }

  function copyText(text, btn) {
    const done = () => {
      btn.textContent = 'Copiado!';
      setTimeout(() => { btn.textContent = 'Copiar'; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (_) {}
    document.body.removeChild(ta);
  }

  function enhanceTabs() {
    els.docContent.querySelectorAll('.tabs').forEach((tabsEl) => {
      const buttons = tabsEl.querySelectorAll('.tab-btn');
      const panels = tabsEl.querySelectorAll('.tab-panel');
      buttons.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          buttons.forEach((b, i) => b.classList.toggle('active', i === idx));
          panels.forEach((p, i) => p.classList.toggle('active', i === idx));
        });
      });
    });
  }

  function assignHeadingIds() {
    const used = new Set();
    els.docContent.querySelectorAll('h2, h3').forEach((h) => {
      if (!h.id) {
        let base = slugify(h.textContent);
        let id = base;
        let i = 2;
        while (used.has(id)) id = `${base}-${i++}`;
        h.id = id;
      }
      used.add(h.id);
    });
  }

  function buildToc() {
    if (tocObserver) tocObserver.disconnect();

    const isFast = document.body.classList.contains('fast-mode');
    const headings = Array.from(els.docContent.querySelectorAll('h2, h3')).filter((h) => {
      return !(isFast && h.closest('.deep-only'));
    });

    if (headings.length === 0) {
      els.tocList.innerHTML = '<li><span style="font-size:12.5px;color:var(--text-mute)">Sem subseções</span></li>';
      return;
    }

    els.tocList.innerHTML = headings
      .map((h) => {
        const cls = h.tagName === 'H3' ? 'toc-h3' : 'toc-h2';
        return `<li class="${cls}"><a href="#${currentPageId}/${h.id}" data-toc="${h.id}">${escapeHtml(h.textContent)}</a></li>`;
      })
      .join('');

    tocObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible) {
          els.tocList.querySelectorAll('a').forEach((a) => {
            a.classList.toggle('active', a.getAttribute('data-toc') === visible.target.id);
          });
        }
      },
      { rootMargin: '-80px 0px -70% 0px', threshold: 0 }
    );

    headings.forEach((h) => tocObserver.observe(h));
  }

  function renderPager(pageId) {
    const idx = DOCS.pages.findIndex((p) => p.id === pageId);
    const prev = idx > 0 ? DOCS.pages[idx - 1] : null;
    const next = idx < DOCS.pages.length - 1 ? DOCS.pages[idx + 1] : null;

    let html = '';
    if (prev) {
      html += `
        <a class="pager-link prev" href="#${prev.id}">
          <span class="pager-dir">← Anterior</span>
          <span class="pager-title">${prev.shortTitle || prev.title}</span>
        </a>`;
    }
    if (next) {
      html += `
        <a class="pager-link next" href="#${next.id}">
          <span class="pager-dir">Próximo →</span>
          <span class="pager-title">${next.shortTitle || next.title}</span>
        </a>`;
    }
    els.pager.innerHTML = html;
  }

  function updateActiveNav(pageId) {
    els.sidebarNav.querySelectorAll('.nav-link').forEach((a) => {
      a.classList.toggle('active', a.getAttribute('data-page') === pageId);
    });
  }

  /* ---------- Roteamento por Hash ---------- */
  function handleHash() {
    const raw = (window.location.hash || '').replace(/^#/, '');
    if (!raw) {
      renderPage(DOCS.pages[0].id);
      return;
    }
    const [pageId, anchorId] = raw.split('/');
    if (pageId === currentPageId && anchorId) {
      const target = document.getElementById(anchorId);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    renderPage(pageId, anchorId);
  }

  /* ---------- Busca Local Full-Text ---------- */
  function buildSearchIndex() {
    searchIndex = [];
    DOCS.pages.forEach((page) => {
      const group = DOCS.groups.find((g) => g.id === page.group);
      const groupName = group ? group.title : '';
      const plain = stripHtml(page.html);
      searchIndex.push({
        pageId: page.id,
        anchorId: '',
        title: page.title,
        group: groupName,
        keywords: (page.keywords || '').toLowerCase(),
        text: `${page.lead} ${plain}`,
      });

      // Indexa cada h2 da página para levar direto à seção exata
      const tmp = document.createElement('div');
      tmp.innerHTML = page.html;
      tmp.querySelectorAll('h2').forEach((h2) => {
        const id = h2.id || slugify(h2.textContent);
        let sectionText = '';
        let sib = h2.nextElementSibling;
        while (sib && sib.tagName !== 'H2') {
          sectionText += ' ' + (sib.textContent || '');
          sib = sib.nextElementSibling;
        }
        searchIndex.push({
          pageId: page.id,
          anchorId: id,
          title: `${page.shortTitle || page.title} › ${h2.textContent.trim()}`,
          group: groupName,
          keywords: '',
          text: sectionText.replace(/\s+/g, ' ').trim(),
        });
      });
    });
  }

  function openSearch() {
    els.searchModal.hidden = false;
    els.searchInput.value = '';
    els.searchInput.focus();
    runSearch('');
  }

  function closeSearch() {
    els.searchModal.hidden = true;
  }

  function runSearch(query) {
    const q = query.trim().toLowerCase();
    if (!q) {
      currentSearchMatches = DOCS.pages.map((p) => {
        const g = DOCS.groups.find((gr) => gr.id === p.group);
        return {
          pageId: p.id,
          anchorId: '',
          title: p.title,
          group: g ? g.title : '',
          snippet: p.lead,
        };
      });
    } else {
      const terms = q.split(/\s+/).filter(Boolean);
      const scored = [];
      for (const item of searchIndex) {
        const titleLow = item.title.toLowerCase();
        const textLow = item.text.toLowerCase();
        const haystack = `${titleLow} ${item.keywords} ${textLow}`;
        if (!terms.every((t) => haystack.includes(t))) continue;

        let score = 0;
        if (titleLow.includes(q)) score += 30;
        if (item.keywords.includes(q)) score += 20;
        terms.forEach((t) => {
          if (titleLow.includes(t)) score += 10;
          if (textLow.includes(t)) score += 3;
        });

        const firstPos = textLow.indexOf(terms[0]);
        let snippet = item.text.slice(0, 150);
        if (firstPos > 30) {
          snippet = '…' + item.text.slice(Math.max(0, firstPos - 45), firstPos + 115);
        }
        if (item.text.length > 150) snippet += '…';

        scored.push({ ...item, score, snippet });
      }
      scored.sort((a, b) => b.score - a.score);
      currentSearchMatches = scored.slice(0, 12);
    }

    selectedSearchIdx = 0;
    renderSearchResults(q);
  }

  function highlightMatch(text, query) {
    const safe = escapeHtml(text);
    if (!query) return safe;
    const terms = query.trim().split(/\s+/).filter((t) => t.length > 1);
    if (!terms.length) return safe;
    const pattern = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    return safe.replace(pattern, '<mark>$1</mark>');
  }

  function renderSearchResults(q) {
    if (!currentSearchMatches.length) {
      els.searchResults.innerHTML = `<div class="search-empty">Nenhum resultado para "<strong>${escapeHtml(q)}</strong>". Tente termos como <code>signal</code>, <code>guard</code>, <code>JWT</code> ou <code>FOR UPDATE</code>.</div>`;
      return;
    }
    els.searchResults.innerHTML = currentSearchMatches
      .map(
        (m, idx) => `
      <button type="button" class="search-item ${idx === selectedSearchIdx ? 'selected' : ''}" data-idx="${idx}">
        <div class="search-item-head">
          <span>${highlightMatch(m.title, q)}</span>
          <span class="search-item-group">${escapeHtml(m.group)}</span>
        </div>
        <div class="search-item-snippet">${highlightMatch(m.snippet, q)}</div>
      </button>`
      )
      .join('');

    els.searchResults.querySelectorAll('.search-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = currentSearchMatches[Number(btn.getAttribute('data-idx'))];
        navigateToResult(m);
      });
    });
  }

  function navigateToResult(match) {
    if (!match) return;
    closeSearch();
    const targetHash = match.anchorId ? `#${match.pageId}/${match.anchorId}` : `#${match.pageId}`;
    if (window.location.hash === targetHash) {
      handleHash();
    } else {
      window.location.hash = targetHash;
    }
  }

  function initSearch() {
    buildSearchIndex();
    els.searchTrigger.addEventListener('click', openSearch);
    els.searchModal.addEventListener('click', (e) => {
      if (e.target === els.searchModal) closeSearch();
    });
    els.searchInput.addEventListener('input', (e) => runSearch(e.target.value));

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (els.searchModal.hidden) openSearch();
        else closeSearch();
        return;
      }
      if (e.key === '/' && els.searchModal.hidden && document.activeElement.tagName !== 'INPUT') {
        e.preventDefault();
        openSearch();
        return;
      }
      if (!els.searchModal.hidden) {
        if (e.key === 'Escape') {
          closeSearch();
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          selectedSearchIdx = Math.min(currentSearchMatches.length - 1, selectedSearchIdx + 1);
          renderSearchResults(els.searchInput.value);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          selectedSearchIdx = Math.max(0, selectedSearchIdx - 1);
          renderSearchResults(els.searchInput.value);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          navigateToResult(currentSearchMatches[selectedSearchIdx]);
        }
      }
    });
  }

  /* ---------- Mobile Menu ---------- */
  function initMobileMenu() {
    els.menuToggle.addEventListener('click', () => {
      els.sidebar.classList.toggle('open');
      els.sidebarBackdrop.classList.toggle('open');
    });
    els.sidebarBackdrop.addEventListener('click', closeMobileSidebar);
  }

  /* ---------- Bootstrap ---------- */
  initTheme();
  initFastMode();
  buildSidebar();
  initSearch();
  initMobileMenu();
  window.addEventListener('hashchange', handleHash);
  handleHash();
})();
