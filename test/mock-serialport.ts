// Replaces serialport's SerialPort with SerialPortMock, so no real device is needed.
// Import this before the library: the library then gets the mock when it loads serialport.
import * as serialport from "serialport"
import { SerialPortMock } from "serialport"

const serialportPath = require.resolve("serialport")
require.cache[serialportPath]!.exports = { ...serialport, SerialPort: SerialPortMock }

let portNumber = 0

/** Creates a mock serial port, and returns its path. */
export function createMockPort(): string {
  const path = `/dev/mock-dmx-${portNumber++}`
  SerialPortMock.binding.createPort(path, { record: true })
  return path
}
