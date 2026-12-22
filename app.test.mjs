import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// A deliberately small DOM/event harness keeps these integration tests runnable
// with Node alone. It executes the production module, not a second calculator.
// Native number-input validation and layout still need a browser smoke check.
let instance = 0;
async function app(t) {
  const elements = new Map();
  class Element {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.attributes = new Map();
      this.listeners = new Map();
      this.dataset = {};
      this.hidden = this.disabled = this.checked = false;
      this.validity = {};
      this._value = this._text = this.className = '';
      this.classList = {
        contains: name => this.className.split(/\s+/).includes(name),
        add: name => {
          if (!this.classList.contains(name)) this.className += ` ${name}`;
        },
        remove: name => {
          this.className = this.className.split(/\s+/).filter(x => x !== name).join(' ');
        },
        toggle: (name, enabled) => {
          enabled ??= !this.classList.contains(name);
          this.classList[enabled ? 'add' : 'remove'](name);
          return enabled;
        },
      };
    }
    set id(value) { this._id = value; elements.set(value, this); }
    get id() { return this._id; }
    set value(value) { this._value = String(value); }
    get value() { return this._value; }
    set textContent(value) { this._text = String(value); this.children = []; }
    get textContent() { return this._text + this.children.map(x => x.textContent).join(''); }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this._text = ''; this.children = children; }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    removeAttribute(name) { this.attributes.delete(name); }
    addEventListener(name, handler) {
      if (!this.listeners.has(name)) this.listeners.set(name, []);
      this.listeners.get(name).push(handler);
    }
    async emit(name) {
      for (const handler of this.listeners.get(name) ?? []) {
        await handler({target: this, preventDefault() {}});
      }
    }
    focus() {}
    select() {}
  }

  const html = await readFile(new URL('./dist/index.html', import.meta.url), 'utf8');
  for (const [, tag, attributes] of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
    const id = attributes.match(/\bid="([^"]+)"/);
    if (!id) continue;
    const element = new Element(tag);
    element.id = id[1];
    for (const [, name, value] of attributes.matchAll(/([\w-]+)="([^"]*)"/g)) {
      element.setAttribute(name, value);
      if (['value', 'type', 'min', 'max', 'step'].includes(name)) element[name] = value;
      if (name === 'class') element.className = value;
    }
    for (const name of ['hidden', 'disabled', 'required']) {
      element[name] = new RegExp(`(?:^|\\s)${name}(?:\\s|$|=)`).test(attributes);
    }
  }

  const copied = [];
  let printCalls = 0;
  const clipboard = {writeText: async text => { copied.push(text); }};
  const globals = {
    document: {
      getElementById: id => {
        assert.ok(elements.has(id), `The application requested a missing element: ${id}`);
        return elements.get(id);
      },
      createElement: tag => new Element(tag),
    },
    navigator: {clipboard},
    window: {print() { printCalls++; }},
    confirm: () => true,
  };
  const descriptors = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, {value, writable: true, configurable: true});
  }
  t.after(() => {
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  await import(new URL(`./dist/app.mjs?test=${++instance}`, import.meta.url));
  const get = id => globals.document.getElementById(id);
  return {
    get, copied, clipboard,
    get printCalls() { return printCalls; },
    async input(values) {
      for (const [id, value] of Object.entries(values)) get(id).value = value;
      await get('quote').emit('input');
    },
    async toggle(id, checked) {
      get(id).checked = checked;
      await get('quote').emit('input');
    },
    click: id => get(id).emit('click'),
  };
}

const complete = {
  hours: '6', labor: '25', supplies: '0', travel: '0', overhead: '0',
  fee: '0', fixed: '0', target: '25', base: '300', tax: '',
  business: 'Example Cleaning', customer: 'Fictional apartment', scope: 'Clean floors.',
};
const metrics = ['cost', 'break-even', 'target-price', 'profit', 'margin'];
function unavailable(a, errorPattern) {
  for (const id of metrics) assert.equal(a.get(id).textContent, '—', `${id} must not display an incomplete calculation`);
  assert.doesNotMatch(a.get('verdict').textContent, /meets your target margin/i);
  assert.equal(a.get('verdict').classList.contains('warn'), true);
  assert.equal(a.get('total').textContent, '—');
  assert.equal(a.get('lines').children.length, 0);
  assert.equal(a.get('client-label').textContent, '');
  assert.equal(a.get('preview-scope').textContent, '');
  assert.equal(a.get('copy').disabled, true);
  assert.equal(a.get('print').disabled, true);
  assert.equal(a.get('copy-fallback').hidden, true);
  assert.equal(a.get('copy-fallback').value, '');
  if (errorPattern) {
    assert.equal(a.get('error').hidden, false);
    assert.match(a.get('error').textContent, errorPattern);
  }
}

test('a fresh form cannot display or export an uncosted estimate', async t => {
  const a = await app(t);
  unavailable(a);
});

test('$300 with six worker-hours and missing labor never reports 100% margin', async t => {
  const a = await app(t);
  await a.input({hours: '6', base: '300'});
  unavailable(a, /labor|required/i);
  await a.click('copy');
  await a.click('print');
  assert.deepEqual(a.copied, []);
  assert.equal(a.printCalls, 0);
});

test('complete costs allow intentional zero expenses and optional blank tax', async t => {
  const a = await app(t);
  await a.input(complete);
  assert.equal(a.get('error').hidden, true);
  assert.equal(a.get('cost').textContent, '$150.00');
  assert.equal(a.get('break-even').textContent, '$150.00');
  assert.equal(a.get('target-price').textContent, '$200.00');
  assert.equal(a.get('profit').textContent, '$150.00');
  assert.equal(a.get('margin').textContent, '50%');
  assert.equal(a.get('total').textContent, '$300.00');
  assert.equal(a.get('copy').disabled, false);
  assert.equal(a.get('print').disabled, false);
  await a.click('copy');
  await a.click('print');
  assert.equal(a.copied.length, 1);
  assert.match(a.copied[0], /Estimated total: \$300\.00/);
  assert.doesNotMatch(a.copied[0], /profit|margin|labor/i);
  assert.equal(a.printCalls, 1);
});

for (const id of ['hours', 'labor', 'supplies', 'travel', 'overhead', 'fee', 'fixed', 'target', 'base']) {
  test(`clearing ${id} invalidates an existing estimate and its exports`, async t => {
    const a = await app(t);
    await a.input(complete);
    a.clipboard.writeText = async () => { throw Error('Clipboard unavailable'); };
    await a.click('copy');
    assert.equal(a.get('copy-fallback').hidden, false);
    assert.match(a.get('copy-fallback').value, /Estimated total: \$300\.00/);
    await a.input({[id]: ''});
    unavailable(a, /required/i);
    assert.equal(a.get('action-msg').textContent, '');
    await a.click('copy');
    await a.click('print');
    assert.equal(a.get('copy-fallback').hidden, true);
    assert.equal(a.printCalls, 0);
    await a.input({[id]: complete[id]});
    assert.equal(a.get('error').hidden, true);
    assert.equal(a.get('margin').textContent, '50%');
    assert.equal(a.get('copy').disabled, false);
  });
}

test('whitespace labor is missing, not a zero-cost rate', async t => {
  const a = await app(t);
  await a.input({...complete, labor: '   '});
  unavailable(a, /required/i);
});

for (const outcome of ['resolve', 'reject']) {
  test(`a pending clipboard ${outcome} cannot restore output after labor is cleared`, async t => {
    const a = await app(t);
    await a.input(complete);
    let finish;
    a.clipboard.writeText = () => new Promise((resolve, reject) => {
      finish = outcome === 'resolve' ? resolve : () => reject(Error('Clipboard unavailable'));
    });
    const pending = a.click('copy');
    await a.input({labor: ''});
    finish();
    await pending;
    unavailable(a, /required/i);
    assert.equal(a.get('action-msg').textContent, '');
  });
}

test('explicit zero labor is allowed with a visible labor warning', async t => {
  const a = await app(t);
  await a.input({...complete, labor: '0'});
  assert.equal(a.get('error').hidden, true);
  assert.equal(a.get('profit').textContent, '$300.00');
  assert.equal(a.get('margin').textContent, '100%');
  assert.match(a.get('verdict').textContent, /labor|worker|time/i);
  assert.doesNotMatch(a.get('verdict').textContent, /meets your target margin/i);
  assert.equal(a.get('verdict').classList.contains('warn'), true);
});

test('the fictional example retains its amounts and can still be exported', async t => {
  const a = await app(t);
  await a.click('example');
  assert.equal(a.get('error').hidden, true);
  assert.equal(a.get('cost').textContent, '$203.00');
  assert.equal(a.get('break-even').textContent, '$209.59');
  assert.equal(a.get('target-price').textContent, '$282.37');
  assert.equal(a.get('profit').textContent, '$87.70');
  assert.equal(a.get('margin').textContent, '29.2%');
  assert.equal(a.get('total').textContent, '$300.00');
  assert.equal(a.get('copy').disabled, false);
  assert.match(a.get('lines').textContent, /Inside oven\$35\.00/);
});

test('a checked extra needs a price; an unchecked extra does not', async t => {
  const a = await app(t);
  await a.input(complete);
  await a.toggle('oven', true);
  assert.equal(a.get('oven-value').disabled, false);
  unavailable(a, /required/i);
  await a.input({'oven-value': '0'});
  assert.equal(a.get('error').hidden, true);
  assert.equal(a.get('total').textContent, '$300.00');
  assert.match(a.get('lines').textContent, /Inside oven\$0\.00/);
  await a.input({'oven-value': ''});
  unavailable(a, /required/i);
  await a.toggle('oven', false);
  assert.equal(a.get('oven-value').disabled, true);
  assert.equal(a.get('error').hidden, true);
  assert.equal(a.get('total').textContent, '$300.00');
  assert.doesNotMatch(a.get('lines').textContent, /Inside oven/);
});

test('extra price controls stay usable while the base quote is incomplete', async t => {
  const a = await app(t);
  await a.toggle('oven', true);
  assert.equal(a.get('oven-value').disabled, false);
  await a.toggle('oven', false);
  assert.equal(a.get('oven-value').disabled, true);
});

test('native invalid-number flags suppress a previously valid estimate', async t => {
  const a = await app(t);
  for (const flag of ['badInput', 'rangeOverflow', 'rangeUnderflow', 'stepMismatch']) {
    await a.input(complete);
    a.get('labor').validity = {[flag]: true};
    await a.input({});
    unavailable(a, /numbers|values|amount|decimal/i);
    a.get('labor').validity = {};
  }
});

test('a zero-price quote has no margin and cannot be copied or printed', async t => {
  const a = await app(t);
  await a.input({...complete, base: '0'});
  assert.equal(a.get('error').hidden, true);
  assert.equal(a.get('margin').textContent, '—');
  assert.equal(a.get('copy').disabled, true);
  assert.equal(a.get('print').disabled, true);
});
