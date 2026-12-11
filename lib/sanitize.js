import sanitizeHtml from 'sanitize-html';

// What the letterhead editor may store. Everything else is stripped on save.
export function cleanBody(html) {
  return sanitizeHtml(String(html || ''), {
    allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span', 'mark', 'sup', 'sub', 'colgroup', 'col'],
    allowedAttributes: {
      '*': ['dir', 'style'],
      td: ['colspan', 'rowspan', 'colwidth', 'dir', 'style'],
      th: ['colspan', 'rowspan', 'colwidth', 'dir', 'style'],
      col: ['style'],
    },
    allowedStyles: {
      '*': {
        color: [/^#[0-9a-f]{3,8}$/i, /^rgb\([\d,\s]+\)$/i],
        'text-align': [/^(left|right|center|justify)$/],
        'font-family': [/^[\w\s,'"-]+$/],
        'font-size': [/^\d+(\.\d+)?(px|pt|em|rem|%)$/],
        'min-width': [/^\d+px$/],
        width: [/^\d+px$/],
      },
    },
    disallowedTagsMode: 'discard',
  });
}

export function plain(text, max = 2000) {
  return String(text ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}
