import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import type { BasePlugin } from '../../src/contracts/BasePlugin.js'
import { AppContext } from '../../src/core/AppContext.js'
import { PluginManager } from '../../src/core/PluginManager.js'
import { runApplication } from '../../src/core/runApplication.js'

function fixture() {
  const app = new AppContext()
  const signals = new EventEmitter()
  const manager = new PluginManager(app, { single: {}, enabled: ['command:a', 'command:b'] })
  const run = vi.fn(async () => {})
  const a: BasePlugin = {
    type: 'command',
    name: 'a',
    version: '1',
    setup: () => {
      app.commands.register('check', { name: 'check', description: 'test', run })
    },
    stop: vi.fn(),
  }
  const b: BasePlugin = { type: 'command', name: 'b', version: '1', setup: vi.fn(), stop: vi.fn() }
  const execute = (...args: string[]) =>
    runApplication(app, manager, [a, b], ['node', 'aether', ...args], signals)
  return { app, manager, signals, run, a, b, execute }
}

describe('application shutdown', () => {
  it.each([
    { args: ['--version'], code: 0 },
    { args: ['check', '--help'], code: 0 },
    { args: ['check', '--bad-flag'], code: 1 },
  ])('cleans up after Commander handles $args', async ({ args, code }) => {
    const { signals, a, b, run, execute } = fixture()
    expect(await execute(...args)).toBe(code)
    expect(a.stop).toHaveBeenCalledOnce()
    expect(b.stop).toHaveBeenCalledOnce()
    expect(run).not.toHaveBeenCalled()
    expect(signals.eventNames()).toEqual([])
  })

  it.each([
    'setup',
    'start',
  ] as const)('cleans up initialized plugins on %s failure', async (step) => {
    const { a, b, run, execute } = fixture()
    b[step] = async () => {
      throw new Error(step)
    }
    await expect(execute('check')).rejects.toThrow(step)
    expect(run).not.toHaveBeenCalled()
    expect(a.stop).toHaveBeenCalledOnce()
    expect(b.stop).toHaveBeenCalledTimes(step === 'setup' ? 0 : 1)
  })

  it('preserves both run and stop errors and stops the remaining plugin once', async () => {
    const { manager, signals, a, b, run, execute } = fixture()
    const network = new Error('network')
    const stop = new Error('stop')
    run.mockRejectedValue(network)
    b.stop = vi.fn(async () => {
      throw stop
    })
    await expect(execute('check')).rejects.toMatchObject({ errors: [network, { errors: [stop] }] })
    await manager.stopAll()
    expect(a.stop).toHaveBeenCalledOnce()
    expect(b.stop).toHaveBeenCalledOnce()
    expect(signals.eventNames()).toEqual([])
  })

  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
  ] as const)('aborts on %s and lets the command unwind before stopping', async (signal, code) => {
    const { app, signals, a, b, run, execute } = fixture()
    run.mockImplementation(async () => {
      signals.emit(signal)
      signals.emit('SIGTERM')
      expect(app.signal.aborted).toBe(true)
      expect(a.stop).not.toHaveBeenCalled()
    })
    expect(await execute('check')).toBe(code)
    expect(a.stop).toHaveBeenCalledOnce()
    expect(b.stop).toHaveBeenCalledOnce()
    expect(signals.eventNames()).toEqual([])
  })

  it('never starts another plugin or command after interruption', async () => {
    const { signals, a, b, run, execute } = fixture()
    a.start = () => {
      signals.emit('SIGTERM')
    }
    b.start = vi.fn()
    expect(await execute('check')).toBe(143)
    expect(b.start).not.toHaveBeenCalled()
    expect(run).not.toHaveBeenCalled()
    expect(b.stop).toHaveBeenCalledOnce()
  })
})
