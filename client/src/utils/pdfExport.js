import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

const colorCache = new Map();
let colorCtx = null;

const getColorContext = () => {
  if (!colorCtx) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    colorCtx = canvas.getContext('2d', { willReadFrequently: true });
  }
  return colorCtx;
};

/**
 * Resolve any CSS color (including oklab, oklch, lab, lch, color-mix) to rgba()
 * using the browser's Canvas 2D engine so html2canvas never sees unsupported color functions.
 */
const resolveColorToRgba = (colorStr, fallback = 'rgba(30, 41, 59, 0.85)') => {
  const key = colorStr.trim();
  if (colorCache.has(key)) return colorCache.get(key);

  try {
    const ctx = getColorContext();
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#010203';
    ctx.fillStyle = key;
    if (ctx.fillStyle === '#010203') {
      colorCache.set(key, fallback);
      return fallback;
    }
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    const alpha = +(a / 255).toFixed(3);
    const resolved = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    colorCache.set(key, resolved);
    return resolved;
  } catch {
    colorCache.set(key, fallback);
    return fallback;
  }
};

/**
 * Replace modern CSS color functions (with arbitrary nested parentheses) and
 * gradient color-space keywords ("in oklab", "in oklch") that html2canvas cannot parse.
 */
const sanitizeCssColors = (input) => {
  if (!input || typeof input !== 'string') return input;

  // Strip gradient interpolation spaces like "in oklab", "in oklch longer hue"
  let text = input
    .replace(/\s+in\s+(oklab|oklch|lab|lch|srgb|srgb-linear|display-p3|a98-rgb|prophoto-rgb|rec2020|hsl|hwb)(\s+(shorter|longer|increasing|decreasing)\s+hue)?/gi, '');

  const fnRegex = /(oklab|oklch|lab|lch|color-mix|color)\s*\(/gi;
  let result = '';
  let lastIndex = 0;
  let match;

  while ((match = fnRegex.exec(text)) !== null) {
    const start = match.index;
    const openParenIndex = text.indexOf('(', start);
    if (openParenIndex === -1) break;

    let depth = 1;
    let i = openParenIndex + 1;
    while (i < text.length && depth > 0) {
      if (text[i] === '(') depth++;
      else if (text[i] === ')') depth--;
      i++;
    }

    if (depth === 0) {
      result += text.slice(lastIndex, start);
      const fullExpr = text.slice(start, i);
      result += resolveColorToRgba(fullExpr);
      lastIndex = i;
      fnRegex.lastIndex = i;
    }
  }

  result += text.slice(lastIndex);
  return result;
};

const COLOR_PROPS = [
  ['color', 'color'],
  ['backgroundColor', 'background-color'],
  ['borderTopColor', 'border-top-color'],
  ['borderRightColor', 'border-right-color'],
  ['borderBottomColor', 'border-bottom-color'],
  ['borderLeftColor', 'border-left-color'],
  ['outlineColor', 'outline-color'],
  ['textDecorationColor', 'text-decoration-color'],
  ['caretColor', 'caret-color'],
  ['fill', 'fill'],
  ['stroke', 'stroke'],
  ['boxShadow', 'box-shadow'],
  ['textShadow', 'text-shadow'],
  ['backgroundImage', 'background-image'],
];

const UNSUPPORTED_COLOR_RE = /(oklab|oklch|color-mix|\blab\(|\blch\(|\bcolor\()/i;

/**
 * Robust, high-quality PDF exporter for resumes.
 * Clones target element into a 1:1 scale A4 offscreen container and resolves
 * Tailwind v4 oklab/oklch/color-mix styles to rgba() for html2canvas compatibility.
 */
export const exportToPDF = async (element, filename = 'resume') => {
  if (!element) {
    throw new Error('Preview element not found');
  }

  let container = null;
  try {
    // 1. Create a dedicated offscreen A4 wrapper on document.body
    container = document.createElement('div');
    container.id = 'pdf-export-container';
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '794px';
    container.style.minHeight = '1123px';
    container.style.backgroundColor = '#ffffff';
    container.style.zIndex = '99999';
    container.style.opacity = '1';
    container.style.pointerEvents = 'none';

    // 2. Clone the element and remove height & overflow restrictions
    const clone = element.cloneNode(true);
    clone.style.transform = 'none';
    clone.style.display = 'block';
    clone.style.width = '794px';
    clone.style.height = 'auto';
    clone.style.minHeight = '1123px';
    clone.style.maxHeight = 'none';
    clone.style.overflow = 'visible';
    clone.style.margin = '0';
    clone.style.boxShadow = 'none';

    const fixOverflow = (node) => {
      if (node.nodeType === Node.ELEMENT_NODE) {
        node.style.overflow = 'visible';
        node.style.maxHeight = 'none';
        node.classList.remove('hidden', 'scale-75', 'scale-90', 'lg:scale-75', 'xl:scale-90', 'overflow-hidden');
        for (const child of node.children) {
          fixOverflow(child);
        }
      }
    };
    fixOverflow(clone);

    container.appendChild(clone);
    document.body.appendChild(container);

    // 3. Wait briefly for layout & fonts to render
    await new Promise(resolve => setTimeout(resolve, 200));

    // Calculate full natural height of all resume sections
    const fullHeight = Math.max(container.scrollHeight, clone.scrollHeight, 1123);

    // 4. Capture canvas with comprehensive oklab/oklch/color-mix sanitization
    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      logging: false,
      backgroundColor: '#ffffff',
      windowWidth: 794,
      windowHeight: fullHeight,
      height: fullHeight,
      onclone: (clonedDoc) => {
        // Ensure html/body in cloned document don't carry oklab/radial-gradient backgrounds
        clonedDoc.documentElement.style.background = '#ffffff';
        clonedDoc.body.style.background = '#ffffff';
        clonedDoc.body.style.backgroundImage = 'none';
        clonedDoc.body.style.color = '#0f172a';

        // Sanitize all inline <style> tags
        clonedDoc.querySelectorAll('style').forEach((style) => {
          if (style.textContent && UNSUPPORTED_COLOR_RE.test(style.textContent)) {
            style.textContent = sanitizeCssColors(style.textContent);
          }
        });

        // Inline and sanitize external <link rel="stylesheet"> rules (used in production builds)
        const links = Array.from(clonedDoc.querySelectorAll('link[rel="stylesheet"]'));
        if (links.length > 0) {
          let combinedCss = '';
          Array.from(document.styleSheets).forEach((sheet) => {
            if (sheet.ownerNode?.tagName !== 'LINK') return;
            try {
              const rules = sheet.cssRules || sheet.rules;
              if (rules) {
                for (let i = 0; i < rules.length; i++) {
                  combinedCss += `${rules[i].cssText}\n`;
                }
              }
            } catch {
              // Ignore cross-origin sheets like Google Fonts
            }
          });
          if (combinedCss) {
            const sanitizedStyle = clonedDoc.createElement('style');
            sanitizedStyle.textContent = sanitizeCssColors(combinedCss);
            clonedDoc.head.appendChild(sanitizedStyle);
            links.forEach((link) => {
              if (!link.href || !link.href.includes('fonts.googleapis.com')) {
                link.remove();
              }
            });
          }
        }

        // Bake computed modern colors into standard rgba() inline styles on target nodes
        const view = clonedDoc.defaultView;
        const targetRoot = clonedDoc.getElementById('pdf-export-container');
        if (view && targetRoot) {
          const nodes = [targetRoot, ...targetRoot.querySelectorAll('*')];
          nodes.forEach((el) => {
            el.style.overflow = 'visible';
            el.style.maxHeight = 'none';

            const attrStyle = el.getAttribute('style');
            if (attrStyle && UNSUPPORTED_COLOR_RE.test(attrStyle)) {
              el.setAttribute('style', sanitizeCssColors(attrStyle));
            }

            const computed = view.getComputedStyle(el);
            COLOR_PROPS.forEach(([camelProp, cssProp]) => {
              const val = computed.getPropertyValue(cssProp);
              if (val && UNSUPPORTED_COLOR_RE.test(val)) {
                el.style[camelProp] = sanitizeCssColors(val);
              }
            });
          });
        }
      }
    });

    if (!canvas || canvas.width === 0 || canvas.height === 0) {
      throw new Error('Failed to generate render canvas');
    }

    // 5. Generate PDF with multi-page support
    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pdfWidth = 210; // A4 width in mm
    const pdfPageHeight = 297; // A4 height in mm
    const imgHeight = (canvas.height * pdfWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, imgHeight);
    heightLeft -= pdfPageHeight;

    while (heightLeft > 5) {
      position -= pdfPageHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, imgHeight);
      heightLeft -= pdfPageHeight;
    }

    const cleanFilename = (filename || 'resume').replace(/[^a-zA-Z0-9_-]/g, '_');
    pdf.save(`${cleanFilename}.pdf`);

    return true;
  } finally {
    // 6. Clean up temporary DOM container
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
};
