/* ---------------------------------------------------------------
   sections.js — the section library behind "More pages".

   A page is a list of sections. Each section is stored as:
     { id, type, template, layout, tone, accent, slots }
       type      headline | subsection | footer
       template  an id from TEMPLATES below
       layout    one of that template's layouts (photo left/right, columns…)
       tone      section colour, from TONES
       accent    highlight colour for labels, numbers and buttons, from ACCENTS
       slots     the words, photos and links: kicker, title, body, image,
                 image_alt, button_label, button_url, items[{title, body, image, url}]

   Used in two places:
     - page.html renders saved sections for visitors
     - the league office editor (admin.js) builds and previews them
   The look lives in assets/css/sections.css. Rendered markup carries
   data-tone / data-accent on each section and data-slot on each filled
   element, so the styles can change without touching stored pages.
--------------------------------------------------------------- */
(function () {
  const CFG = window.IVY_CONFIG || {};

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Links and photos: only web, email, phone and on-site addresses.
     Anything else (javascript:, data:) is dropped. */
  function safeUrl(u, { image = false } = {}) {
    const v = String(u ?? '').trim();
    if (!v) return '';
    if (/^https?:\/\//i.test(v)) return v;
    if (!image && /^(mailto:|tel:)/i.test(v)) return v;
    if (/^(\/|#|\.\/)/.test(v) && !v.startsWith('//')) return v;
    if (/^[\w\-./]+(\?[\w\-=&.%]*)?(#[\w-]*)?$/.test(v) && !/^[\w-]+:/.test(v)) return v;   // page.html?slug=x, assets/img/…
    return '';
  }

  /* Blank line = new paragraph, single line break kept. */
  const paras = (t, cls = '') => String(t ?? '').split(/\n\s*\n/).filter(p => p.trim())
    .map(p => `<p${cls ? ` class="${cls}"` : ''}>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');

  /* ---------- colours ---------------------------------------------
     Section colours are a fixed set that sits with the site theme;
     each one lists the highlight colours that read well on it, so a
     designer can't pick a clashing or low-contrast pair. */
  const TONES = {
    charcoal: { label: 'Charcoal', swatch: '#141618', accents: ['default', 'ivy', 'brass'] },
    graphite: { label: 'Graphite', swatch: '#1D2023', accents: ['default', 'ivy', 'brass'] },
    ivy:      { label: 'Deep green', swatch: '#0B3A22', accents: ['default', 'brass'] },
    chalk:    { label: 'Chalk', swatch: '#F3F4F1', accents: ['default', 'ivy', 'brass'] },
    photo:    { label: 'Photo', swatch: 'linear-gradient(135deg,#3a4047,#0d0f11)', accents: ['default', 'ivy', 'brass'], needsImage: true }
  };
  const ACCENTS = {
    default: { label: 'Plain', swatch: { dark: '#F6F7F8', light: '#121614' } },
    ivy:     { label: 'Green', swatch: { dark: '#6FCF9A', light: '#09522B' } },
    brass:   { label: 'Brass', swatch: { dark: '#E7C888', light: '#8A5F12' } }
  };
  const isLight = tone => tone === 'chalk';
  const accentFor = (tone, accent) => (TONES[tone]?.accents || []).includes(accent) ? accent : 'default';

  /* ---------- shared bits ---------- */
  const kicker = s => s.slots.kicker ? `<p class="sec-kicker" data-slot="kicker">${esc(s.slots.kicker)}</p>` : '';
  const title = (s, tag = 'h2', cls = 'sec-title') => s.slots.title ? `<${tag} class="${cls} display" data-slot="title">${esc(s.slots.title)}</${tag}>` : '';
  const body = (s, cls = 'sec-body') => s.slots.body ? `<div class="${cls}" data-slot="body">${paras(s.slots.body)}</div>` : '';
  const button = s => {
    const href = safeUrl(s.slots.button_url);
    return s.slots.button_label && href
      ? `<a class="sec-btn" data-slot="button" href="${esc(href)}">${esc(s.slots.button_label)}</a>` : '';
  };
  const img = (s, cls = 'sec-img') => {
    const src = safeUrl(s.slots.image, { image: true });
    return src ? `<img class="${cls}" data-slot="image" src="${esc(src)}" alt="${esc(s.slots.image_alt)}" loading="lazy" decoding="async">` : '';
  };
  const items = s => (s.slots.items || []).filter(i => i && (i.title || i.body || i.image));

  const SITE_LINKS = [
    ['Home', 'index.html'], ['Schedule', 'schedule.html'], ['Standings', 'standings.html'],
    ['Teams', 'teams.html'], ['Register', 'register.html']
  ];
  const smallPrint = () => `<p class="sec-fine">© ${new Date().getFullYear()} ${esc(CFG.LEAGUE_NAME || 'Milton Ivy League')} · <a href="terms.html">Terms and Conditions</a></p>`;

  /* ---------- the templates ------------------------------------
     slots: which fields the editor shows, in order.
     itemFields: fields for each repeating item (cards, photos, rows).
     layouts: layout choices; the first is the default. */
  const S = (key, label, kind = 'text', hint = '') => ({ key, label, kind, hint });
  const BTN = [S('button_label', 'Button text'), S('button_url', 'Button link', 'url', 'e.g. register.html or https://…')];

  const TEMPLATES = {
    /* ===== Headlines: the top of the page ===== */
    'h-photo': {
      type: 'headline', name: 'Big photo', blurb: 'Full-width photo, darkened, with the title over it.',
      tones: ['photo'], layouts: [['left', 'Text bottom left'], ['center', 'Text centred']],
      slots: [S('image', 'Background photo', 'image'), S('kicker', 'Small line above'), S('title', 'Headline'), S('body', 'Intro', 'longtext'), ...BTN],
      render: s => `
        <div class="sec-photo-bg">${img(s, 'sec-bg-img')}</div>
        <div class="shell sec-inner sec-hero-photo sec-align-${s.layout}">
          ${kicker(s)}${title(s, 'h1', 'sec-title sec-title-xl')}${body(s, 'sec-body sec-lede')}${button(s)}
        </div>`
    },
    'h-split': {
      type: 'headline', name: 'Split', blurb: 'Headline on one side, photo on the other.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['photo-right', 'Photo right'], ['photo-left', 'Photo left']],
      slots: [S('kicker', 'Small line above'), S('title', 'Headline'), S('body', 'Intro', 'longtext'), ...BTN, S('image', 'Photo', 'image'), S('image_alt', 'Photo description')],
      render: s => `
        <div class="shell sec-inner sec-split ${s.layout === 'photo-left' ? 'is-flipped' : ''}">
          <div>${kicker(s)}${title(s, 'h1', 'sec-title sec-title-xl')}${body(s, 'sec-body sec-lede')}${button(s)}</div>
          <div class="sec-media">${img(s)}</div>
        </div>`
    },
    'h-plain': {
      type: 'headline', name: 'Plain', blurb: 'Big headline and intro, no photo.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['left', 'Left aligned'], ['center', 'Centred']],
      slots: [S('kicker', 'Small line above'), S('title', 'Headline'), S('body', 'Intro', 'longtext'), ...BTN],
      render: s => `
        <div class="shell sec-inner sec-narrow sec-align-${s.layout}">
          ${kicker(s)}${title(s, 'h1', 'sec-title sec-title-xl')}${body(s, 'sec-body sec-lede')}${button(s)}
        </div>`
    },
    'h-banner': {
      type: 'headline', name: 'Slim banner', blurb: 'A short strip with the page title. Good for rules or info pages.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['left', 'Left aligned'], ['center', 'Centred']],
      slots: [S('kicker', 'Small line above'), S('title', 'Title')],
      render: s => `<div class="shell sec-inner sec-banner sec-align-${s.layout}">${kicker(s)}${title(s, 'h1', 'sec-title sec-title-lg')}</div>`
    },

    /* ===== Subsections: the body of the page ===== */
    's-text': {
      type: 'subsection', name: 'Text', blurb: 'A heading and paragraphs.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['narrow', 'Reading width'], ['two-col', 'Heading beside text']],
      slots: [S('kicker', 'Small line above'), S('title', 'Heading'), S('body', 'Text', 'longtext', 'Leave a blank line between paragraphs'), ...BTN],
      render: s => s.layout === 'two-col'
        ? `<div class="shell sec-inner sec-two-col"><div>${kicker(s)}${title(s)}</div><div>${body(s)}${button(s)}</div></div>`
        : `<div class="shell sec-inner sec-narrow">${kicker(s)}${title(s)}${body(s)}${button(s)}</div>`
    },
    's-text-photo': {
      type: 'subsection', name: 'Text and photo', blurb: 'Paragraphs beside a photo.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['photo-right', 'Photo right'], ['photo-left', 'Photo left'], ['photo-top', 'Photo above']],
      slots: [S('kicker', 'Small line above'), S('title', 'Heading'), S('body', 'Text', 'longtext'), ...BTN, S('image', 'Photo', 'image'), S('image_alt', 'Photo description')],
      render: s => s.layout === 'photo-top'
        ? `<div class="shell sec-inner sec-narrow"><div class="sec-media sec-media-wide">${img(s)}</div>${kicker(s)}${title(s)}${body(s)}${button(s)}</div>`
        : `<div class="shell sec-inner sec-split ${s.layout === 'photo-left' ? 'is-flipped' : ''}">
             <div>${kicker(s)}${title(s)}${body(s)}${button(s)}</div><div class="sec-media">${img(s)}</div>
           </div>`
    },
    's-cards': {
      type: 'subsection', name: 'Cards', blurb: 'A row of cards: prizes, divisions, sponsors, anything in a set.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['3', '3 across'], ['2', '2 across'], ['4', '4 across']],
      slots: [S('kicker', 'Small line above'), S('title', 'Heading'), S('body', 'Intro', 'longtext'), S('items', 'Cards', 'items')],
      itemFields: [S('image', 'Photo (optional)', 'image'), S('title', 'Card title'), S('body', 'Card text', 'longtext'), S('url', 'Link (optional)', 'url')],
      itemLabel: 'card', sampleItems: [{ title: 'First', body: 'A line about it.' }, { title: 'Second', body: 'A line about it.' }, { title: 'Third', body: 'A line about it.' }],
      render: s => `
        <div class="shell sec-inner">
          <div class="sec-head">${kicker(s)}${title(s)}${body(s)}</div>
          <div class="sec-cards cols-${s.layout}">
            ${items(s).map(i => {
              const href = safeUrl(i.url), src = safeUrl(i.image, { image: true });
              const inner = `${src ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">` : ''}
                <div class="sec-card-text">${i.title ? `<h3 class="display">${esc(i.title)}</h3>` : ''}${paras(i.body)}</div>`;
              return href ? `<a class="sec-card" data-slot="item" href="${esc(href)}">${inner}</a>` : `<div class="sec-card" data-slot="item">${inner}</div>`;
            }).join('')}
          </div>
        </div>`
    },
    's-stats': {
      type: 'subsection', name: 'Numbers', blurb: 'Big numbers with a label under each, like 14 weeks · 16 teams · 1 cup.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['row', 'In a row'], ['ruled', 'Split by lines']],
      slots: [S('kicker', 'Small line above'), S('title', 'Heading (optional)'), S('items', 'Numbers', 'items')],
      itemFields: [S('title', 'Number'), S('body', 'Label')],
      itemLabel: 'number', sampleItems: [{ title: '16', body: 'Teams' }, { title: '14', body: 'Weeks' }, { title: '1', body: 'Ivy Cup' }],
      render: s => `
        <div class="shell sec-inner">
          ${s.slots.kicker || s.slots.title ? `<div class="sec-head">${kicker(s)}${title(s)}</div>` : ''}
          <dl class="sec-stats ${s.layout === 'ruled' ? 'is-ruled' : ''}">
            ${items(s).map(i => `<div data-slot="item"><dt class="display">${esc(i.title)}</dt><dd>${esc(i.body)}</dd></div>`).join('')}
          </dl>
        </div>`
    },
    's-photos': {
      type: 'subsection', name: 'Photo grid', blurb: 'A set of photos. Click one to see it full size.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['masonry', 'Uncropped (masonry)'], ['grid', 'Even squares'], ['strip', 'One row']],
      slots: [S('kicker', 'Small line above'), S('title', 'Heading (optional)'), S('items', 'Photos', 'items')],
      itemFields: [S('image', 'Photo', 'image'), S('title', 'Description')],
      itemLabel: 'photo',
      render: s => `
        <div class="shell sec-inner">
          ${s.slots.kicker || s.slots.title ? `<div class="sec-head">${kicker(s)}${title(s)}</div>` : ''}
          <div class="sec-photos is-${s.layout}">
            ${items(s).map(i => { const src = safeUrl(i.image, { image: true }); return src
              ? `<a href="${esc(src)}" data-lightbox data-slot="item"><img src="${esc(src)}" alt="${esc(i.title)}" loading="lazy" decoding="async"></a>` : ''; }).join('')}
          </div>
        </div>`
    },
    's-list': {
      type: 'subsection', name: 'List', blurb: 'Rows with a label and detail: an event schedule, prices, contacts.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['rows', 'Rows'], ['two-col', 'Heading beside list']],
      slots: [S('kicker', 'Small line above'), S('title', 'Heading'), S('body', 'Intro (optional)', 'longtext'), S('items', 'Rows', 'items')],
      itemFields: [S('title', 'Left (e.g. 6:00 PM)'), S('body', 'Right (e.g. Shotgun start)')],
      itemLabel: 'row', sampleItems: [{ title: '6:00 PM', body: 'Doors open' }, { title: '7:00 PM', body: 'Puck drop' }],
      render: s => {
        const list = `<dl class="sec-list">${items(s).map(i => `<div data-slot="item"><dt>${esc(i.title)}</dt><dd>${esc(i.body)}</dd></div>`).join('')}</dl>`;
        return s.layout === 'two-col'
          ? `<div class="shell sec-inner sec-two-col"><div>${kicker(s)}${title(s)}${body(s)}</div><div>${list}</div></div>`
          : `<div class="shell sec-inner sec-narrow">${kicker(s)}${title(s)}${body(s)}${list}</div>`;
      }
    },
    's-quote': {
      type: 'subsection', name: 'Quote', blurb: 'One big quote with who said it.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['center', 'Centred'], ['left', 'Left aligned']],
      slots: [S('body', 'Quote', 'longtext'), S('kicker', 'Who said it')],
      render: s => `
        <figure class="shell sec-inner sec-narrow sec-quote sec-align-${s.layout}">
          ${s.slots.body ? `<blockquote class="serif" data-slot="body">${paras(s.slots.body)}</blockquote>` : ''}
          ${s.slots.kicker ? `<figcaption class="sec-kicker" data-slot="kicker">${esc(s.slots.kicker)}</figcaption>` : ''}
        </figure>`
    },
    's-cta': {
      type: 'subsection', name: 'Call to action', blurb: 'A band with one message and one button.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk', 'photo'], layouts: [['split', 'Button on the right'], ['center', 'Centred']],
      slots: [S('title', 'Heading'), S('body', 'Text', 'longtext'), ...BTN, S('image', 'Background photo (for the Photo colour)', 'image')],
      render: s => `
        ${s.tone === 'photo' ? `<div class="sec-photo-bg">${img(s, 'sec-bg-img')}</div>` : ''}
        <div class="shell sec-inner sec-cta is-${s.layout}">
          <div>${title(s)}${body(s)}</div><div>${button(s)}</div>
        </div>`
    },

    /* ===== Footers: the bottom of the page ===== */
    'f-simple': {
      type: 'footer', name: 'Simple', blurb: 'One quiet line with the site links.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['split', 'Links on the right'], ['center', 'Centred']],
      slots: [S('body', 'Line of text (optional)')],
      render: s => `
        <div class="shell sec-inner sec-foot-simple is-${s.layout}">
          <div>${s.slots.body ? `<p data-slot="body">${esc(s.slots.body)}</p>` : ''}${smallPrint()}</div>
          <nav class="sec-foot-links">${SITE_LINKS.map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}</nav>
        </div>`
    },
    'f-columns': {
      type: 'footer', name: 'Columns', blurb: 'Crest and tagline, site links, and contact details.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['3', '3 columns']],
      slots: [S('body', 'Tagline'), S('kicker', 'Contact line', 'text', 'e.g. Milton Sports Centre'), S('button_label', 'Email or link text'), S('button_url', 'Email or link', 'url', 'mailto:… or https://…')],
      render: s => {
        const href = safeUrl(s.slots.button_url);
        return `
        <div class="shell sec-inner sec-foot-cols">
          <div><img src="assets/img/logo.png" alt="" class="sec-crest"><p class="serif sec-tagline" data-slot="body">${esc(s.slots.body || CFG.TAGLINE || '')}</p></div>
          <div><h3 class="sec-foot-h">Around the league</h3><nav class="sec-foot-stack">${SITE_LINKS.map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}</nav></div>
          <div><h3 class="sec-foot-h">Get in touch</h3>
            <p data-slot="kicker">${esc(s.slots.kicker || CFG.VENUE || '')}</p>
            ${href ? `<p><a href="${esc(href)}" data-slot="button">${esc(s.slots.button_label || s.slots.button_url)}</a></p>` : ''}
            ${smallPrint()}
          </div>
        </div>`;
      }
    },
    'f-cta': {
      type: 'footer', name: 'Sign-up footer', blurb: 'A big closing line and button, then the small print.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk', 'photo'], layouts: [['left', 'Left aligned'], ['center', 'Centred']],
      slots: [S('title', 'Closing line'), S('body', 'Text (optional)', 'longtext'), ...BTN, S('image', 'Background photo (for the Photo colour)', 'image')],
      render: s => `
        ${s.tone === 'photo' ? `<div class="sec-photo-bg">${img(s, 'sec-bg-img')}</div>` : ''}
        <div class="shell sec-inner sec-foot-cta sec-align-${s.layout}">
          ${title(s, 'h2', 'sec-title sec-title-lg')}${body(s)}${button(s)}
          <div class="sec-foot-bottom"><nav class="sec-foot-links">${SITE_LINKS.map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}</nav>${smallPrint()}</div>
        </div>`
    },
    'f-sponsors': {
      type: 'footer', name: 'Sponsors', blurb: 'A row of sponsor logos above the small print.',
      tones: ['charcoal', 'graphite', 'ivy', 'chalk'], layouts: [['row', 'Logos in a row']],
      slots: [S('kicker', 'Heading', 'text', 'e.g. Thanks to our sponsors'), S('items', 'Sponsors', 'items')],
      itemFields: [S('image', 'Logo', 'image'), S('title', 'Sponsor name'), S('url', 'Website (optional)', 'url')],
      itemLabel: 'sponsor',
      render: s => `
        <div class="shell sec-inner sec-foot-sponsors">
          ${kicker(s)}
          <div class="sec-logos">${items(s).map(i => {
            const src = safeUrl(i.image, { image: true }), href = safeUrl(i.url);
            const inner = src ? `<img src="${esc(src)}" alt="${esc(i.title)}" loading="lazy">` : `<span>${esc(i.title)}</span>`;
            return href ? `<a href="${esc(href)}" data-slot="item" rel="noopener">${inner}</a>` : `<div data-slot="item">${inner}</div>`;
          }).join('')}</div>
          <div class="sec-foot-bottom"><nav class="sec-foot-links">${SITE_LINKS.map(([l, h]) => `<a href="${h}">${l}</a>`).join('')}</nav>${smallPrint()}</div>
        </div>`
    }
  };

  const TYPES = [
    ['headline', 'Headline', 'The top of the page'],
    ['subsection', 'Subsection', 'The body of the page'],
    ['footer', 'Footer', 'The bottom of the page']
  ];
  const templatesOf = type => Object.entries(TEMPLATES).filter(([, t]) => t.type === type);

  const uid = () => Math.random().toString(36).slice(2, 10);

  /* A fresh section with sample words, so the preview shows the shape. */
  function make(templateId, slots = {}, opts = {}) {
    const t = TEMPLATES[templateId];
    const tone = opts.tone && t.tones.includes(opts.tone) ? opts.tone : t.tones[0];
    return {
      id: uid(), type: t.type, template: templateId,
      layout: opts.layout || t.layouts[0][0],
      tone, accent: accentFor(tone, opts.accent || 'default'),
      slots: { items: t.itemFields ? structuredClone(t.sampleItems || []) : undefined, ...slots }
    };
  }

  /* Swap a section to another template of the same kind, keeping its words. */
  function retemplate(sec, templateId) {
    const t = TEMPLATES[templateId];
    const tone = t.tones.includes(sec.tone) ? sec.tone : t.tones[0];
    return { ...sec, template: templateId, layout: t.layouts.some(([id]) => id === sec.layout) ? sec.layout : t.layouts[0][0],
      tone, accent: accentFor(tone, sec.accent), slots: { ...sec.slots, items: sec.slots.items || (t.itemFields ? [] : undefined) } };
  }

  /* Starting points for a new page. */
  const STARTERS = {
    event: { name: 'Event page', blurb: 'Golf day, banquet, tournament', build: title => [
      make('h-photo', { kicker: 'Milton Ivy League presents', title, body: 'One line on what it is and who it is for.', button_label: 'Sign up', button_url: 'register.html' }),
      make('s-text-photo', { title: 'What to expect', body: 'Describe the day here.' }, { tone: 'charcoal' }),
      make('s-list', { title: 'The day', items: [{ title: '12:00 PM', body: 'Check-in' }, { title: '1:00 PM', body: 'Shotgun start' }, { title: '6:00 PM', body: 'Dinner and prizes' }] }, { tone: 'graphite', layout: 'two-col' }),
      make('s-cta', { title: 'Spots are limited', body: 'Grab yours before they go.', button_label: 'Sign up', button_url: 'register.html' }, { tone: 'ivy' }),
      make('f-simple', {}, { tone: 'charcoal' })
    ] },
    sponsor: { name: 'Sponsor page', blurb: 'Thank or pitch sponsors', build: title => [
      make('h-split', { kicker: 'Partners', title, body: 'Why local businesses back the league.' }, { tone: 'charcoal' }),
      make('s-stats', { items: [{ title: '16', body: 'Teams' }, { title: '250+', body: 'Players' }, { title: '14', body: 'Weeks' }] }, { tone: 'graphite', layout: 'ruled' }),
      make('s-cards', { title: 'Sponsorship levels', items: [{ title: 'Jersey', body: 'Your logo on a team’s sweaters.' }, { title: 'Game night', body: 'Named game of the week.' }, { title: 'Ivy Cup', body: 'Presenting sponsor of the playoffs.' }] }, { tone: 'charcoal' }),
      make('f-sponsors', { kicker: 'Thanks to our sponsors' }, { tone: 'graphite' })
    ] },
    info: { name: 'Info page', blurb: 'Rules, FAQ, policies', build: title => [
      make('h-banner', { kicker: 'League info', title }, { tone: 'graphite' }),
      make('s-text', { title: 'First heading', body: 'Write the details here.\n\nLeave a blank line between paragraphs.' }, { tone: 'charcoal' }),
      make('s-text', { title: 'Second heading', body: 'More details.' }, { tone: 'charcoal', layout: 'two-col' }),
      make('f-columns', {}, { tone: 'graphite' })
    ] },
    blank: { name: 'Blank', blurb: 'Just a headline and footer', build: title => [
      make('h-plain', { title }, { tone: 'charcoal' }),
      make('f-simple', {}, { tone: 'charcoal' })
    ] }
  };

  /* Pages made before sections existed (title, kicker, body, image). */
  function fromLegacy(p) {
    const out = [make('h-banner', { kicker: p.kicker || '', title: p.title || '' }, { tone: 'graphite' })];
    if (p.body || p.image_url) out.push(p.image_url
      ? make('s-text-photo', { body: p.body || '', image: p.image_url }, { tone: 'charcoal', layout: 'photo-top' })
      : make('s-text', { body: p.body || '' }, { tone: 'charcoal' }));
    return out;
  }

  /* One section → HTML. Unknown templates (e.g. from a newer version) are skipped. */
  function renderSection(sec) {
    const t = TEMPLATES[sec?.template];
    if (!t) return '';
    const s = { ...sec, slots: sec.slots || {} };
    s.layout = t.layouts.some(([id]) => id === s.layout) ? s.layout : t.layouts[0][0];
    s.tone = t.tones.includes(s.tone) ? s.tone : t.tones[0];
    if (TONES[s.tone].needsImage && !safeUrl(s.slots.image, { image: true })) s.tone = 'charcoal';
    s.accent = accentFor(s.tone, s.accent);
    const tag = t.type === 'footer' ? 'footer' : t.type === 'headline' ? 'header' : 'section';
    return `<${tag} class="sec sec-${t.type} sec-${s.template}" data-tone="${s.tone}" data-accent="${s.accent}" data-section="${esc(s.id || '')}">${t.render(s)}</${tag}>`;
  }

  /* Whole page: { main, footer } so the page can swap its footer. */
  function renderPage(sections) {
    const list = Array.isArray(sections) ? sections : [];
    const foot = list.filter(s => TEMPLATES[s?.template]?.type === 'footer');
    return {
      main: list.filter(s => TEMPLATES[s?.template]?.type !== 'footer').map(renderSection).join(''),
      footer: foot.map(renderSection).join('')
    };
  }

  window.IvySections = { TONES, ACCENTS, TEMPLATES, TYPES, STARTERS, templatesOf, make, retemplate, fromLegacy, renderSection, renderPage, accentFor, isLight, safeUrl };
})();
