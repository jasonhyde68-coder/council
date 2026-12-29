/** Just enough of a page to run the page's own code in a test: elements, their children, and simple ways to find them. */
export function smallPage() {
  const matches = (el, part) => {
    const [, tag, rest] = part.match(/^([a-z0-9]*)(.*)$/i);
    if (tag && el.tag !== tag) return false;
    return [...rest.matchAll(/\.([\w-]+)|#([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, cls, id, attr, value]) =>
      cls ? el.classList.contains(cls) : id ? el.id === id : attr in el.attrs && (value === undefined || el.attrs[attr] === value));
  };
  const all = (el) => el.children.flatMap((c) => [c, ...all(c)]);
  const found = (el, selector) => {
    const parts = selector.replaceAll(' > ', ' ').split(' ');
    return all(el).filter((c) => {
      if (!matches(c, parts.at(-1))) return false;
      let up = c.parentElement;
      for (const part of parts.slice(0, -1).reverse()) {
        while (up && !matches(up, part)) up = up.parentElement;
        if (!up) return false;
        up = up.parentElement;
      }
      return true;
    });
  };
  const page = { focused: null, dialogs: [] };
  class El {
    constructor(tag) {
      Object.assign(this, { tag, children: [], attrs: {}, words: '', className: '', style: { setProperty() {} }, parentElement: null, open: false });
      this.dataset = new Proxy({}, { set: (_, key, value) => { this.attrs['data-' + key] = String(value); return true; }, get: (_, key) => this.attrs['data-' + key], deleteProperty: (_, key) => delete this.attrs['data-' + key] });
      this.classList = {
        contains: (name) => this.className.split(' ').includes(name),
        add: (name) => this.classList.toggle(name, true),
        remove: (name) => this.classList.toggle(name, false),
        toggle: (name, want) => { this.className = [...this.className.split(' ').filter((n) => n && n !== name), ...(want ? [name] : [])].join(' '); },
      };
    }
    get textContent() { return this.words + this.children.map((c) => c.textContent).join(''); }
    set textContent(words) { this.children = []; this.words = String(words); }
    set innerHTML(html) {
      this.children = [];
      this.words = '';
      let at = this;
      for (const [, end, tag, attrs, words] of html.matchAll(/<(\/?)([a-z0-9]+)([^>]*)>|([^<]+)/g)) {
        if (words) at.words += words;
        else if (end) at = at.parentElement;
        else {
          const child = new El(tag);
          child.className = attrs.match(/class="([^"]*)"/)?.[1] || '';
          at.append(child);
          at = child;
        }
      }
    }
    get firstChild() { return this.children[0]; }
    get lastChild() { return this.children.at(-1); }
    get childElementCount() { return this.children.length; }
    get isConnected() { return true; }
    closest(selector) { let at = this; while (at && !matches(at, selector)) at = at.parentElement; return at; }
    getClientRects() { return []; }
    getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; }
    addEventListener() {}
    contains(el) { return el === this || all(this).includes(el); }
    append(...more) { for (let c of more) { if (typeof c === 'string') c = Object.assign(new El('#text'), { words: c }); c.parentElement = this; this.children.push(c); } }
    appendChild(c) { this.append(c); return c; }
    prepend(c) { c.parentElement = this; this.children.unshift(c); }
    replaceChildren(...more) { this.children = []; this.words = ''; this.append(...more); }
    remove() { this.parentElement?.children.splice(this.parentElement.children.indexOf(this), 1); }
    setAttribute(key, value) { this.attrs[key] = String(value); }
    removeAttribute(key) { delete this.attrs[key]; }
    querySelector(selector) { return found(this, selector)[0] || null; }
    querySelectorAll(selector) { return found(this, selector); }
    focus() { page.focused = this; }
    showModal() { this.open = true; page.dialogs.push(this); }
    close() { this.open = false; this.onclose?.(); }
    press(words) {
      const button = found(this, 'button').find((b) => b.textContent === words || b.textContent.startsWith(words));
      if (!button) throw new Error(`no button "${words}" in: ${found(this, 'button').map((b) => b.textContent).join(' | ')}`);
      return button.onclick();
    }
    pressed() { return found(this, 'button').filter((b) => b.attrs['aria-pressed'] === 'true').map((b) => b.textContent); }
  }
  const body = new El('body');
  const byId = {};
  page.document = {
    body,
    get activeElement() { return page.focused || body; },
    createElement: (tag) => new El(tag),
    getElementById: (id) => (byId[id] ??= Object.assign(new El('div'), { id })),
    querySelector: (selector) => body.querySelector(selector),
    querySelectorAll: (selector) => body.querySelectorAll(selector),
    addEventListener() {},
  };
  return page;
}
