import "./mock-serialport"
import { afterEach, describe, it } from "node:test"
import assert from "node:assert"
import type { SerialPort } from "serialport"
import { createMockPort } from "./mock-serialport"
import { EnttecOpenDMXUSBDevice } from "../src"

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const waitForReady = (device: EnttecOpenDMXUSBDevice) => new Promise<void>(resolve => device.once("ready", resolve))
// The serial port is private
const portOf = (device: EnttecOpenDMXUSBDevice): SerialPort => device["port"]
const bytesWritten = (device: EnttecOpenDMXUSBDevice): number => (portOf(device).port as any)?.recording.length ?? 0

describe("close()", () => {
  const devices: EnttecOpenDMXUSBDevice[] = []
  const createDevice = (path = createMockPort()) => {
    const device = new EnttecOpenDMXUSBDevice(path)
    devices.push(device)
    return device
  }

  afterEach(async () => {
    for (const device of devices.splice(0)) await device.close()
  })

  it("stops sending and closes the port, without errors", async () => {
    const device = createDevice()
    const errors: Error[] = []
    device.on("error", error => errors.push(error))
    await waitForReady(device)
    await delay(20)

    await device.close()
    const written = bytesWritten(device)
    await delay(20)

    assert.ok(written > 0, "has sent before")
    assert.strictEqual(bytesWritten(device), written, "sends nothing after close()")
    assert.strictEqual(portOf(device).isOpen, false)
    assert.deepStrictEqual(errors, [])
  })

  it("allows opening the port again", async () => {
    const path = createMockPort()
    const device = createDevice(path)
    await waitForReady(device)
    await device.close()

    const device2 = createDevice(path)
    const errors: Error[] = []
    device2.on("error", error => errors.push(error))
    await delay(20)

    assert.deepStrictEqual(errors.map(e => e.message), [])
    assert.strictEqual(portOf(device2).isOpen, true)
  })

  it("can be called before the device is ready", async () => {
    const device = createDevice()
    let readyCount = 0
    device.on("ready", () => readyCount++)

    await device.close()
    await delay(20)

    assert.strictEqual(bytesWritten(device), 0, "sends nothing")
    assert.strictEqual(readyCount, 0, "no ready event")
    assert.strictEqual(portOf(device).isOpen, false)
  })

  it("returns the same Promise when called again", async () => {
    const device = createDevice()
    await waitForReady(device)

    const first = device.close()
    assert.strictEqual(device.close(), first)
    await first
  })

  it("prevents sending afterwards", async () => {
    const device = createDevice()
    await waitForReady(device)
    await device.close()

    assert.throws(() => device.startSending(), /closed/)
  })
})
