/**
 * Pure Vanilla JS + HTML5 Canvas Graphical Representation Engine.
 * No external charting libraries or frontend frameworks used.
 */

const CATEGORY_COLORS = {
  Academic: '#38bdf8',
  Personal: '#34d399',
  Professional: '#a78bfa'
};

function getThemeColors() {
  const styles = getComputedStyle(document.body);
  return {
    textPrimary: styles.getPropertyValue('--text-primary').trim() || '#f1f5f9',
    textSecondary: styles.getPropertyValue('--text-secondary').trim() || '#94a3b8',
    textMuted: styles.getPropertyValue('--text-muted').trim() || '#64748b',
    surface: styles.getPropertyValue('--bg-surface-2').trim() || '#182140',
    border: styles.getPropertyValue('--border').trim() || 'rgba(148,163,184,0.2)',
    accent: styles.getPropertyValue('--accent').trim() || '#6366f1'
  };
}

function setupHiDpiCanvas(canvas) {
  const rect = canvas.parentElement.getBoundingClientRect();
  const width = Math.max(160, Math.floor(rect.width));
  const height = Math.max(180, Math.floor(rect.height));
  const dpr = window.devicePixelRatio || 1;

  if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height };
}

class DashboardGraphics {
  constructor({
    donutCanvas,
    barCanvas,
    networkCanvas,
    donutLegend,
    tooltip,
    onCategoryClick,
    onContactClick
  }) {
    this.donutCanvas = donutCanvas;
    this.barCanvas = barCanvas;
    this.networkCanvas = networkCanvas;
    this.donutLegend = donutLegend;
    this.tooltip = tooltip;
    this.onCategoryClick = onCategoryClick;
    this.onContactClick = onContactClick;

    this.contacts = [];
    this.activeCategory = 'All';
    this.barMode = 'domains'; // 'domains' | 'timeline'

    this.donutSlices = [];
    this.hoveredSlice = null;

    this.barRects = [];
    this.hoveredBarIndex = -1;

    this.networkNodes = [];
    this.networkEdges = [];
    this.hoveredNode = null;

    this._bindEvents();
  }

  setBarMode(mode) {
    this.barMode = mode;
    this.renderBarChart();
  }

  update(contacts, activeCategory) {
    this.contacts = Array.isArray(contacts) ? contacts : [];
    this.activeCategory = activeCategory || 'All';
    this.renderAll();
  }

  renderAll() {
    this.renderDonutChart();
    this.renderBarChart();
    this.renderNetworkGraph();
  }

  _showTooltip(x, y, html) {
    this.tooltip.innerHTML = html;
    this.tooltip.style.display = 'block';
    const offset = 14;
    const maxLeft = window.innerWidth - this.tooltip.offsetWidth - 12;
    const maxTop = window.innerHeight - this.tooltip.offsetHeight - 12;
    this.tooltip.style.left = `${Math.min(x + offset, maxLeft)}px`;
    this.tooltip.style.top = `${Math.min(y + offset, maxTop)}px`;
  }

  _hideTooltip() {
    this.tooltip.style.display = 'none';
  }

  _bindEvents() {
    // Donut interactions
    this.donutCanvas.addEventListener('mousemove', (e) => {
      const rect = this.donutCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const dx = mx - cx;
      const dy = my - cy;
      const dist = Math.hypot(dx, dy);
      const outerR = Math.min(rect.width, rect.height) * 0.4;
      const innerR = outerR * 0.56;

      let found = null;
      if (dist >= innerR && dist <= outerR + 8) {
        let angle = Math.atan2(dy, dx);
        if (angle < -Math.PI / 2) angle += Math.PI * 2;
        for (const slice of this.donutSlices) {
          if (angle >= slice.start && angle <= slice.end) {
            found = slice;
            break;
          }
        }
      }

      this.hoveredSlice = found ? found.category : null;
      this.donutCanvas.style.cursor = found ? 'pointer' : 'default';
      if (found) {
        this._showTooltip(
          e.clientX,
          e.clientY,
          `<strong>${found.category}</strong><br>${found.count} contact${found.count === 1 ? '' : 's'} (${found.pct}%)<br><span style="color:#94a3b8">Click to filter</span>`
        );
      } else {
        this._hideTooltip();
      }
      this.renderDonutChart();
    });

    this.donutCanvas.addEventListener('mouseleave', () => {
      this.hoveredSlice = null;
      this._hideTooltip();
      this.renderDonutChart();
    });

    this.donutCanvas.addEventListener('click', () => {
      if (this.hoveredSlice && this.onCategoryClick) {
        this.onCategoryClick(this.hoveredSlice);
      }
    });

    // Bar chart interactions
    this.barCanvas.addEventListener('mousemove', (e) => {
      const rect = this.barCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      let hitIdx = -1;
      for (let i = 0; i < this.barRects.length; i += 1) {
        const b = this.barRects[i];
        if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
          hitIdx = i;
          break;
        }
      }

      this.hoveredBarIndex = hitIdx;
      this.barCanvas.style.cursor = hitIdx !== -1 ? 'pointer' : 'default';
      if (hitIdx !== -1) {
        const item = this.barRects[hitIdx];
        this._showTooltip(
          e.clientX,
          e.clientY,
          `<strong>${item.label}</strong><br>${item.value} contact${item.value === 1 ? '' : 's'}`
        );
      } else {
        this._hideTooltip();
      }
      this.renderBarChart();
    });

    this.barCanvas.addEventListener('mouseleave', () => {
      this.hoveredBarIndex = -1;
      this._hideTooltip();
      this.renderBarChart();
    });

    // Network graph interactions
    this.networkCanvas.addEventListener('mousemove', (e) => {
      const rect = this.networkCanvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;

      let hit = null;
      for (let i = this.networkNodes.length - 1; i >= 0; i -= 1) {
        const node = this.networkNodes[i];
        if (Math.hypot(mx - node.x, my - node.y) <= node.r + 4) {
          hit = node;
          break;
        }
      }

      this.hoveredNode = hit;
      this.networkCanvas.style.cursor = hit && hit.kind !== 'root' ? 'pointer' : 'default';

      if (hit) {
        if (hit.kind === 'contact') {
          this._showTooltip(
            e.clientX,
            e.clientY,
            `<strong>${hit.label}</strong><br>${hit.contact.id} • ${hit.contact.category}<br>${hit.contact.phone}<br><span style="color:#94a3b8">Click to open details</span>`
          );
        } else if (hit.kind === 'category') {
          this._showTooltip(
            e.clientX,
            e.clientY,
            `<strong>${hit.label} Hub</strong><br>${hit.count} linked contact${hit.count === 1 ? '' : 's'}<br><span style="color:#94a3b8">Click to filter</span>`
          );
        } else {
          this._showTooltip(
            e.clientX,
            e.clientY,
            `<strong>Student Network</strong><br>${this.contacts.length} total contacts`
          );
        }
      } else {
        this._hideTooltip();
      }
      this.renderNetworkGraph();
    });

    this.networkCanvas.addEventListener('mouseleave', () => {
      this.hoveredNode = null;
      this._hideTooltip();
      this.renderNetworkGraph();
    });

    this.networkCanvas.addEventListener('click', () => {
      if (!this.hoveredNode) return;
      if (this.hoveredNode.kind === 'contact' && this.onContactClick) {
        this.onContactClick(this.hoveredNode.contact.id);
      } else if (this.hoveredNode.kind === 'category' && this.onCategoryClick) {
        this.onCategoryClick(this.hoveredNode.label);
      }
    });

    window.addEventListener('resize', () => {
      this.renderAll();
    });

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => {
        this.renderAll();
      });
      [this.donutCanvas, this.barCanvas, this.networkCanvas].forEach((canvas) => {
        if (canvas && canvas.parentElement) ro.observe(canvas.parentElement);
      });
    }
  }

  renderDonutChart() {
    const { ctx, width, height } = setupHiDpiCanvas(this.donutCanvas);
    const theme = getThemeColors();
    ctx.clearRect(0, 0, width, height);

    const categories = ['Academic', 'Personal', 'Professional'];
    const counts = categories.map((cat) => ({
      category: cat,
      count: this.contacts.filter((c) => c.category === cat).length,
      color: CATEGORY_COLORS[cat]
    }));

    const total = this.contacts.length;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) * 0.39;
    const innerRadius = radius * 0.58;

    this.donutSlices = [];

    if (total === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2, true);
      ctx.fillStyle = theme.border;
      ctx.fill();

      ctx.fillStyle = theme.textMuted;
      ctx.font = '600 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No Data', cx, cy);
      this._renderDonutLegend(counts, total);
      return;
    }

    let startAngle = -Math.PI / 2;
    for (const item of counts) {
      if (item.count === 0) continue;
      const sweep = (item.count / total) * Math.PI * 2;
      const endAngle = startAngle + sweep;
      const isHovered = this.hoveredSlice === item.category;
      const isActive = this.activeCategory === item.category;
      const outerR = isHovered || isActive ? radius + 5 : radius;

      ctx.beginPath();
      ctx.arc(cx, cy, outerR, startAngle, endAngle);
      ctx.arc(cx, cy, innerRadius, endAngle, startAngle, true);
      ctx.closePath();

      ctx.globalAlpha =
        this.activeCategory !== 'All' && !isActive && !isHovered ? 0.35 : 1;
      ctx.fillStyle = item.color;
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.lineWidth = 2;
      ctx.strokeStyle = theme.surface;
      ctx.stroke();

      this.donutSlices.push({
        category: item.category,
        count: item.count,
        pct: Math.round((item.count / total) * 100),
        start: startAngle,
        end: endAngle
      });

      startAngle = endAngle;
    }

    // Center readout
    const centerCount =
      this.activeCategory === 'All'
        ? total
        : counts.find((c) => c.category === this.activeCategory)?.count ?? 0;
    const centerLabel = this.activeCategory === 'All' ? 'Contacts' : this.activeCategory;

    ctx.fillStyle = theme.textPrimary;
    ctx.font = '800 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(centerCount), cx, cy - 8);

    ctx.fillStyle = theme.textSecondary;
    ctx.font = '600 11px sans-serif';
    ctx.fillText(centerLabel, cx, cy + 12);

    this._renderDonutLegend(counts, total);
  }

  _renderDonutLegend(counts, total) {
    if (!this.donutLegend) return;
    this.donutLegend.innerHTML = counts
      .map((item) => {
        const pct = total ? Math.round((item.count / total) * 100) : 0;
        const activeStyle =
          this.activeCategory === item.category ? 'font-weight:700;text-decoration:underline;' : '';
        return `<span class="legend-item" data-cat="${item.category}" style="${activeStyle}">
          <span class="legend-dot" style="background:${item.color}"></span>
          ${item.category}: ${item.count} (${pct}%)
        </span>`;
      })
      .join('');

    this.donutLegend.querySelectorAll('.legend-item').forEach((el) => {
      el.addEventListener('click', () => {
        if (this.onCategoryClick) {
          this.onCategoryClick(el.getAttribute('data-cat'));
        }
      });
    });
  }

  renderBarChart() {
    const { ctx, width, height } = setupHiDpiCanvas(this.barCanvas);
    const theme = getThemeColors();
    ctx.clearRect(0, 0, width, height);

    const series =
      this.barMode === 'timeline'
        ? this._buildTimelineSeries()
        : this._buildDomainSeries();

    const padLeft = 34;
    const padRight = 14;
    const padTop = 18;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    this.barRects = [];

    if (series.length === 0) {
      ctx.fillStyle = theme.textMuted;
      ctx.font = '600 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No contacts to analyze', width / 2, height / 2);
      return;
    }

    const maxVal = Math.max(1, ...series.map((s) => s.value));
    const gridSteps = Math.min(4, maxVal);

    // Horizontal gridlines
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1;
    ctx.fillStyle = theme.textMuted;
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= gridSteps; i += 1) {
      const val = Math.round((maxVal / gridSteps) * i);
      const y = padTop + plotH - (val / maxVal) * plotH;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
      ctx.fillText(String(val), padLeft - 6, y);
    }

    const slotW = plotW / series.length;
    const barW = Math.min(38, Math.max(16, slotW * 0.56));

    series.forEach((item, idx) => {
      const barH = Math.max(4, (item.value / maxVal) * plotH);
      const x = padLeft + idx * slotW + (slotW - barW) / 2;
      const y = padTop + plotH - barH;
      const isHover = this.hoveredBarIndex === idx;

      ctx.save();
      ctx.fillStyle = item.color;
      ctx.globalAlpha = isHover ? 1 : 0.86;
      this._roundRect(ctx, x, y, barW, barH, 6);
      ctx.fill();
      ctx.restore();

      // Value label above bar
      ctx.fillStyle = theme.textPrimary;
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(item.value), x + barW / 2, y - 8);

      // X-axis label
      ctx.fillStyle = theme.textSecondary;
      ctx.font = '11px sans-serif';
      const shortLabel = item.label.length > 10 ? `${item.label.slice(0, 9)}…` : item.label;
      ctx.fillText(shortLabel, x + barW / 2, padTop + plotH + 16);

      this.barRects.push({
        x,
        y,
        w: barW,
        h: barH,
        label: item.label,
        value: item.value
      });
    });
  }

  _buildDomainSeries() {
    const counts = new Map();
    const palette = ['#38bdf8', '#34d399', '#a78bfa', '#f59e0b', '#fb7185'];

    for (const c of this.contacts) {
      const email = String(c.email || '').toLowerCase();
      const domain = email.includes('@') ? email.split('@')[1] : 'unknown';
      let bucket = domain;
      if (domain.endsWith('.edu') || domain.includes('university')) {
        bucket = '.edu / Uni';
      } else if (domain.includes('gmail')) {
        bucket = 'Gmail';
      } else if (domain.includes('outlook') || domain.includes('hotmail')) {
        bucket = 'Outlook';
      } else {
        bucket = 'Work / Org';
      }
      counts.set(bucket, (counts.get(bucket) || 0) + 1);
    }

    return Array.from(counts.entries()).map(([label, value], i) => ({
      label,
      value,
      color: palette[i % palette.length]
    }));
  }

  _buildTimelineSeries() {
    const map = new Map();
    const sorted = [...this.contacts].sort((a, b) =>
      String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
    );

    for (const c of sorted) {
      const dateStr = c.createdAt ? String(c.createdAt).slice(5, 10) : 'Today';
      map.set(dateStr, (map.get(dateStr) || 0) + 1);
    }

    const entries = Array.from(map.entries()).slice(-6);
    return entries.map(([label, value]) => ({
      label,
      value,
      color: '#6366f1'
    }));
  }

  renderNetworkGraph() {
    const { ctx, width, height } = setupHiDpiCanvas(this.networkCanvas);
    const theme = getThemeColors();
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;

    this.networkNodes = [];
    this.networkEdges = [];

    const rootNode = {
      id: 'root',
      kind: 'root',
      label: 'Hub',
      x: cx,
      y: cy,
      r: 18,
      color: theme.accent
    };
    this.networkNodes.push(rootNode);

    const categories = ['Academic', 'Personal', 'Professional'];
    const hubRadius = Math.min(width, height) * 0.25;
    const baseAngles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];

    categories.forEach((cat, idx) => {
      const angle = baseAngles[idx];
      const hx = cx + Math.cos(angle) * hubRadius;
      const hy = cy + Math.sin(angle) * hubRadius;
      const catContacts = this.contacts.filter((c) => c.category === cat).slice(0, 8);

      const hubNode = {
        id: `cat-${cat}`,
        kind: 'category',
        label: cat,
        count: this.contacts.filter((c) => c.category === cat).length,
        x: hx,
        y: hy,
        r: 14,
        color: CATEGORY_COLORS[cat]
      };
      this.networkNodes.push(hubNode);
      this.networkEdges.push({ from: rootNode, to: hubNode, color: CATEGORY_COLORS[cat] });

      const spread = Math.PI * 0.68;
      const leafDist = Math.min(width, height) * 0.2;
      catContacts.forEach((contact, cIdx) => {
        const step =
          catContacts.length === 1
            ? 0
            : -spread / 2 + (cIdx / (catContacts.length - 1)) * spread;
        const leafAngle = angle + step;
        const lx = Math.max(18, Math.min(width - 18, hx + Math.cos(leafAngle) * leafDist));
        const ly = Math.max(18, Math.min(height - 18, hy + Math.sin(leafAngle) * leafDist));

        const leafNode = {
          id: contact.id,
          kind: 'contact',
          label: contact.fullName,
          initials: contact.fullName
            .split(/\s+/)
            .map((p) => p[0])
            .join('')
            .slice(0, 2)
            .toUpperCase(),
          contact,
          x: lx,
          y: ly,
          r: 11,
          color: CATEGORY_COLORS[cat]
        };
        this.networkNodes.push(leafNode);
        this.networkEdges.push({ from: hubNode, to: leafNode, color: CATEGORY_COLORS[cat] });
      });
    });

    // Draw edges
    for (const edge of this.networkEdges) {
      const isHighlighted =
        this.hoveredNode &&
        (this.hoveredNode.id === edge.from.id || this.hoveredNode.id === edge.to.id);
      ctx.beginPath();
      ctx.moveTo(edge.from.x, edge.from.y);
      ctx.lineTo(edge.to.x, edge.to.y);
      ctx.strokeStyle = edge.color;
      ctx.globalAlpha = isHighlighted ? 0.95 : 0.28;
      ctx.lineWidth = isHighlighted ? 2.2 : 1.2;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Draw nodes
    for (const node of this.networkNodes) {
      const isHovered = this.hoveredNode && this.hoveredNode.id === node.id;
      const isFilteredOut =
        this.activeCategory !== 'All' &&
        node.kind === 'contact' &&
        node.contact.category !== this.activeCategory;

      ctx.save();
      ctx.globalAlpha = isFilteredOut ? 0.25 : 1;

      if (isHovered) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.r + 5, 0, Math.PI * 2);
        ctx.fillStyle = node.color;
        ctx.globalAlpha = 0.25;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
      ctx.fillStyle = node.kind === 'contact' ? theme.surface : node.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = node.color;
      ctx.stroke();

      ctx.fillStyle = node.kind === 'contact' ? theme.textPrimary : '#0b1020';
      ctx.font = node.kind === 'root' ? '700 9px sans-serif' : '700 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const text =
        node.kind === 'contact'
          ? node.initials
          : node.kind === 'category'
          ? node.label.slice(0, 4).toUpperCase()
          : 'HUB';
      ctx.fillText(text, node.x, node.y);
      ctx.restore();
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}

window.DashboardGraphics = DashboardGraphics;
