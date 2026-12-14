import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { createRequire } from 'node:module'
import test from 'node:test'

test('browser bundle registers only its own factory and delegates Connection loading to DSH', () => {
  const registrations = []
  const script = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
  vm.runInNewContext(script, { window: { __ModuleLoader__: { load: entry => registrations.push(entry) } } })
  assert.deepEqual(registrations.map(entry => entry.id), [
    '@lemoncat7/dsh-remote-settings-compat',
  ])
  assert.ok(registrations.every(entry => typeof entry.factory === 'function'))
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.deepEqual(pkg.dsh.client.inject, ['@deepseek-ai/dsh-client-connection'])
})

test('gateway settings follow the installed host slot without adding a general settings page', () => {
  let definition
  const script = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
  vm.runInNewContext(script, { window: { __ModuleLoader__: { load: entry => { definition = entry } } } })
  const plugin = definition.factory(createRequire(import.meta.url))
  for (const slot of ['plugins.bundle.config', 'settings.plugins.tab']) {
    const entries = []
    const ctx = {
      inject(names, setup) { if (names.includes('slots')) setup(ctx) },
      configForms: { get: ns => ns },
      effect() {},
      slots: {
        inject(name, setup) {
          assert.notEqual(name, 'settings.section')
          if (name === slot) setup()
        },
        register(entry, render) { entries.push({ entry, props: render().props }) },
      },
    }
    plugin.apply(ctx)
    assert.equal(entries.length, 1)
    const [{ entry, props }] = entries
    assert.equal(entry.name, slot)
    if (slot === 'plugins.bundle.config') assert.equal(entry.key, definition.id)
    else assert.equal(entry.id, 'lemoncat7-remote-access')
    assert.equal(props.gateScope, 'remote-access-gate')
    assert.equal(props.remoteScope, 'remote-settings-compat')
  }
})
