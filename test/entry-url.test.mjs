import assert from 'node:assert/strict'
import test from 'node:test'
import { browserLogin } from '../lib/access/entry-url.js'

const origin = 'https://dsh.example.com:1443'

test('DSH 0.3 login uses the web server event with a fresh list on every request', () => {
  const webServer = {}
  let calls = 0
  const login = browserLogin({
    connection: {}, webServer,
    emit(target, event, root, entries) {
      assert.equal(target, webServer)
      assert.equal(event, 'webserver/entry-url')
      assert.equal(root, origin)
      assert.deepEqual(entries, [])
      entries.push({ url: 'invalid' }, { url: 'https://other.example.com/?token=abc' },
        { url: root + '/?token=login-' + ++calls })
    },
  })
  assert.equal(login.authenticatedUrl(origin), origin + '/?token=login-1')
  assert.equal(login.authenticatedUrl(origin), origin + '/?token=login-2')
})

test('DSH 0.2 preserves the native connection method and its receiver', () => {
  const connection = { authenticatedUrl(root) { assert.equal(this, connection); return root + '/?token=legacy' } }
  assert.equal(browserLogin({ connection }).authenticatedUrl(origin), origin + '/?token=legacy')
})

test('absent, malformed, ambiguous or foreign login entries fail closed', () => {
  const urls = [null, 'bad', origin, origin + '/?token=', origin + '/?token=a&token=b',
    origin + '/?token=a&redirect=/other', origin + '/other?token=a', origin + '/?token=a#other',
    'https://dsh.example.com/?token=a', 'http://dsh.example.com:1443/?token=a',
    'https://user:password@dsh.example.com:1443/?token=a']
  const login = browserLogin({ connection: {}, emit(_server, _name, _root, entries) {
    for (const url of urls) entries.push({ url })
  } })
  assert.equal(login.authenticatedUrl(origin), undefined)
  assert.equal(browserLogin({ connection: {}, emit() {} }).authenticatedUrl(origin), undefined)
  assert.equal(browserLogin({ connection: {}, emit() { throw new Error('private') } }).authenticatedUrl(origin), undefined)
  const connection = { authenticatedUrl: () => 'https://other.example.com/?token=a' }
  assert.equal(browserLogin({ connection }).authenticatedUrl(origin), undefined)
})
