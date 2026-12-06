/* Shared DNA hover border for the Blog and Genomic Relativity lists. */
(() => {
  const selector = 'a.post-item, a.essay';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const ns = 'http://www.w3.org/2000/svg';
  const tau = Math.PI * 2;
  let active = null;
  let hovered = null;
  let focused = null;
  let svg;
  let strands;
  let mask;
  let reveal;
  let revealLayers;
  let outline;
  let paths;
  let motion = null;
  let spacing = 0;
  let width = 0;
  let height = 0;
  let route = [];
  let perimeter = 0;

  function makePath(color, opacity, strokeWidth) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-opacity', opacity);
    path.setAttribute('stroke-width', strokeWidth);
    path.setAttribute('stroke-linejoin', 'round');
    strands.append(path);
    return path;
  }

  function measure() {
    width = active.clientWidth + 28;
    height = active.clientHeight + 16;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const w = width - 12;
    const h = height - 16;
    const r = Math.min(14, w / 2, h / 2);
    const right = width - 6;
    const bottom = height - 8;
    const line = (x, y, dx, dy, length) => ({x, y, dx, dy, length});
    const arc = (x, y, angle) => ({x, y, angle, radius:r, length:Math.PI * r / 2});
    route = [
      line(6 + r, 8, 1, 0, w - 2 * r),
      arc(right - r, 8 + r, -Math.PI / 2),
      line(right, 8 + r, 0, 1, h - 2 * r),
      arc(right - r, bottom - r, 0),
      line(right - r, bottom, -1, 0, w - 2 * r),
      arc(6 + r, bottom - r, Math.PI / 2),
      line(6, bottom - r, 0, -1, h - 2 * r),
      arc(6 + r, 8 + r, Math.PI)
    ];
    perimeter = route.reduce((sum, section) => sum + section.length, 0);
    mask.setAttribute('x', 0);
    mask.setAttribute('y', 0);
    mask.setAttribute('width', width);
    mask.setAttribute('height', height);
    outline.setAttribute('d',
      `M${6 + r},8 H${right - r} A${r},${r} 0 0 1 ${right},${8 + r}` +
      ` V${bottom - r} A${r},${r} 0 0 1 ${right - r},${bottom}` +
      ` H${6 + r} A${r},${r} 0 0 1 6,${bottom - r}` +
      ` V${8 + r} A${r},${r} 0 0 1 ${6 + r},8 Z`);
    const windowCount = 3;
    spacing = perimeter / windowCount;
    const windowLength = Math.min(240, spacing * .45);
    const fadeLength = windowLength / 3;
    outline.setAttribute('pathLength', perimeter);
    revealLayers.forEach((layer, i) => {
      const inset = fadeLength * i / (revealLayers.length - 1);
      const length = windowLength - 2 * inset;
      // The initial empty dash shifts this layer's start along the route.
      // Every layer inherits the same single animated dash offset.
      layer.setAttribute('stroke-dasharray', `0 ${inset} ${length} ${spacing - inset - length}`);
    });
    drawHelix();
    startMotion();
  }

  // Clockwise axis with an inward normal. Depth is positive AWAY from the
  // viewer, so tangent × normal = depth, a right-handed orthonormal frame.
  function point(distance, offset) {
    distance = ((distance % perimeter) + perimeter) % perimeter;
    for (const section of route) {
      if (distance > section.length) {
        distance -= section.length;
        continue;
      }
      if (section.radius) {
        const angle = section.angle + distance / section.radius;
        return [section.x + (section.radius - offset) * Math.cos(angle),
          section.y + (section.radius - offset) * Math.sin(angle)];
      }
      return [section.x + section.dx * distance - section.dy * offset,
        section.y + section.dy * distance + section.dx * offset];
    }
  }

  const coords = p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;

  function drawHelix() {
    // Whole turns close the fixed helix seamlessly around the entire loop.
    const turns = Math.max(3, Math.round(perimeter / 32));
    const frequency = tau * turns / perimeter;
    const count = Math.ceil(perimeter / 1.2);
    const data = ['', '', '', '', ''];

    // Positive spatial phase in this frame gives the right-handed DNA twist.
    // Unequal backbone spacing suggests the major and minor grooves rather
    // than a symmetric ladder. Orthographic projection keeps both sides of
    // every turn equally curved; depth affects layering, never axial position.
    // The geometry never changes with time.
    function sample(distance, strand) {
      const angle = distance * frequency + strand * tau * .4;
      const radius = 5;
      const depth = radius * Math.sin(angle);
      const p = point(distance, radius * Math.cos(angle));
      const epsilon = .01;
      const before = point(distance - epsilon, radius * Math.cos(angle - frequency * epsilon));
      const after = point(distance + epsilon, radius * Math.cos(angle + frequency * epsilon));
      const tangent = [(after[0] - before[0]) / (2 * epsilon),
        (after[1] - before[1]) / (2 * epsilon)];
      return {p, depth, tangent};
    }

    const step = perimeter / count;
    for (let strand = 0; strand < 2; strand++) {
      let previous = null;
      let previousLayer = null;
      for (let i = 0; i <= count; i++) {
        const distance = i * perimeter / count;
        const {p, depth, tangent} = sample(distance, strand);
        if (previous) {
          const layer = (depth + previous.depth <= 0 ? 3 : 0) + strand;
          const control1 = previous.p.map((value, axis) => value + previous.tangent[axis] * step / 3);
          const control2 = p.map((value, axis) => value - tangent[axis] * step / 3);
          data[layer] += `${layer === previousLayer ? '' : `M${coords(previous.p)}`}` +
            `C${coords(control1)} ${coords(control2)} ${coords(p)}`;
          previousLayer = layer;
        }
        previous = {p, depth, tangent};
      }
    }

    const rungs = Math.round(turns * 10.5);
    for (let i = 0; i < rungs; i++) {
      const distance = (i + .5) * perimeter / rungs;
      data[2] += `M${coords(sample(distance, 0).p)}L${coords(sample(distance, 1).p)}`;
    }
    paths.forEach((path, i) => path.setAttribute('d', data[i]));
  }

  function startMotion() {
    const elapsed = motion ? motion.currentTime : 0;
    if (motion) motion.cancel();
    // The browser samples one mask animation at its native refresh rate.
    // There are no JavaScript callbacks or attribute changes on each frame.
    motion = reveal.animate([
      {strokeDashoffset:'0'},
      {strokeDashoffset:String(-spacing)}
    ], {duration:spacing / .072, iterations:Infinity, easing:'linear'});
    motion.currentTime = elapsed || 0;
    updateMotion();
  }

  const resize = new ResizeObserver(() => {
    if (!active) return;
    measure();
  });

  function activate(element) {
    if (element === active) return;
    if (motion) motion.cancel();
    motion = null;
    resize.disconnect();
    if (svg) svg.remove();
    active = element;
    if (!active) return;

    svg = document.createElementNS(ns, 'svg');
    svg.classList.add('hover-helix');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const defs = document.createElementNS(ns, 'defs');
    mask = document.createElementNS(ns, 'mask');
    mask.setAttribute('id', 'dna-hover-reveal');
    mask.setAttribute('maskUnits', 'userSpaceOnUse');
    outline = document.createElementNS(ns, 'path');
    outline.setAttribute('id', 'dna-hover-outline');
    defs.append(outline);
    // Fade along arc length, never across the corner. A narrow ribbon stays
    // inside the bend, while nested dashes build the soft brightness ramp.
    // One native animation moves the parent group's inherited dash offset.
    reveal = document.createElementNS(ns, 'g');
    reveal.setAttribute('fill', 'none');
    reveal.setAttribute('stroke', 'white');
    reveal.setAttribute('stroke-width', 18);
    reveal.setAttribute('stroke-linecap', 'butt');
    revealLayers = [];
    let previousBrightness = 0;
    const fadeSteps = 64;
    for (let i = 0; i < fadeSteps; i++) {
      const layer = document.createElementNS(ns, 'use');
      const t = (i + 1) / fadeSteps;
      const brightness = t * t * (3 - 2 * t);
      layer.setAttribute('href', '#dna-hover-outline');
      layer.setAttribute('stroke-opacity', (brightness - previousBrightness) / (1 - previousBrightness));
      reveal.append(layer);
      revealLayers.push(layer);
      previousBrightness = brightness;
    }
    mask.append(reveal);
    defs.append(mask);
    svg.append(defs);
    strands = document.createElementNS(ns, 'g');
    strands.setAttribute('mask', 'url(#dna-hover-reveal)');
    svg.append(strands);
    paths = [
      makePath('var(--brand)', .28, 1.25),
      makePath('var(--spark)', .28, 1.25),
      makePath('var(--brand)', .25, .8),
      makePath('var(--brand)', .85, 1.4),
      makePath('var(--spark)', .85, 1.4)
    ];
    active.append(svg);
    measure();
    resize.observe(active);
  }

  // Delegation also covers blog entries added by the asynchronous manifest fetch.
  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch') return;
    hovered = event.target.closest(selector);
    activate(hovered || focused);
  });
  document.addEventListener('pointerout', event => {
    if (hovered && !hovered.contains(event.relatedTarget)) {
      hovered = null;
      activate(focused);
    }
  });
  document.addEventListener('focusin', event => {
    focused = event.target.closest(selector);
    activate(hovered || focused);
  });
  document.addEventListener('focusout', event => {
    focused = event.relatedTarget instanceof Element ? event.relatedTarget.closest(selector) : null;
    activate(hovered || focused);
  });
  function updateMotion() {
    if (!motion) return;
    if (reducedMotion.matches) {
      motion.pause();
      motion.currentTime = 0;
    } else if (document.hidden) motion.pause();
    else motion.play();
  }
  reducedMotion.addEventListener('change', updateMotion);
  document.addEventListener('visibilitychange', updateMotion);
})();
