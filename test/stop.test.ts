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

describe("stopSending()", () => {
  const devices: EnttecOpenDMXUSBDevice[] = []
  const createDevice = (path = createMockPort()) => {
    const device = new EnttecOpenDMXUSBDevice(path)
    devices.push(device)
    return device
  }

  // The library cannot release the port yet; close it directly so the test process can exit
  afterEach(async () => {
    for (const device of devices.splice(0)) {
      device.stopSending()
      const port = portOf(device)
      if (port.opening) await new Promise(resolve => port.once("open", resolve))
      if (port.isOpen) await new Promise(resolve => port.close(resolve))
    }
  })

  it("stops sending, without errors", async () => {
    const device = createDevice()
    const errors: Error[] = []
    device.on("error", error => errors.push(error))
    await waitForReady(device)
    await delay(20)

    device.stopSending()
    await delay(10) // a universe being sent completes
    const written = bytesWritten(device)
    await delay(20)

    assert.ok(written > 0, "has sent before")
    assert.strictEqual(bytesWritten(device), written, "sends nothing after stopSending()")
    assert.deepStrictEqual(errors, [])
  })

  it("allows opening the port again", async () => {
    const path = createMockPort()
    const device = createDevice(path)
    await waitForReady(device)
    device.stopSending()

    const device2 = createDevice(path)
    const errors: Error[] = []
    device2.on("error", error => errors.push(error))
    await delay(20)

    assert.deepStrictEqual(errors.map(e => e.message), [])
    assert.strictEqual(portOf(device2).isOpen, true)
  })

  it("can be called before the device is ready", async () => {
    const device = createDevice()

    device.stopSending()
    await delay(20)

    assert.strictEqual(bytesWritten(device), 0, "sends nothing")
  })
})
