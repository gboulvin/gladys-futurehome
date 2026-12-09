// -----------------------------------------------------------------------------
// Minimal MQTT 3.1.1 client over plain TCP (node:net).
//
// The Futurehome hub talks FIMP over MQTT, and the SDK is the only runtime
// dependency allowed here: this covers what FIMP needs (CONNECT, SUBSCRIBE,
// QoS 0 PUBLISH, keep-alive) and nothing else. Incoming QoS 1 messages are
// acknowledged; QoS 2 is not supported (the hub does not use it).
// -----------------------------------------------------------------------------

import net from 'node:net';
import { EventEmitter } from 'node:events';

const KEEP_ALIVE_SECONDS = 30;

const PACKET = {
  CONNECT: 1,
  CONNACK: 2,
  PUBLISH: 3,
  PUBACK: 4,
  SUBSCRIBE: 8,
  SUBACK: 9,
  PINGREQ: 12,
  PINGRESP: 13,
};

function encodeLength(length) {
  const bytes = [];
  let rest = length;
  do {
    let digit = rest % 128;
    rest = Math.floor(rest / 128);
    if (rest > 0) digit |= 0x80;
    bytes.push(digit);
  } while (rest > 0);
  return Buffer.from(bytes);
}

function encodeString(text) {
  const body = Buffer.from(text, 'utf8');
  const length = Buffer.alloc(2);
  length.writeUInt16BE(body.length);
  return Buffer.concat([length, body]);
}

/** Frame a packet: fixed header byte, remaining length, body. */
export function encodePacket(type, flags, body = Buffer.alloc(0)) {
  return Buffer.concat([Buffer.from([(type << 4) | flags]), encodeLength(body.length), body]);
}

/**
 * Cut the complete packets out of a buffer.
 * @returns {{ packets: { type: number, flags: number, body: Buffer }[], rest: Buffer }}
 */
export function decodePackets(buffer) {
  const packets = [];
  let offset = 0;
  while (offset < buffer.length) {
    let multiplier = 1;
    let length = 0;
    let cursor = offset + 1;
    let complete = false;
    while (cursor < buffer.length) {
      const digit = buffer[cursor];
      cursor += 1;
      length += (digit & 0x7f) * multiplier;
      multiplier *= 128;
      if ((digit & 0x80) === 0) {
        complete = true;
        break;
      }
    }
    if (!complete || cursor + length > buffer.length) break;
    packets.push({
      type: buffer[offset] >> 4,
      flags: buffer[offset] & 0x0f,
      body: buffer.subarray(cursor, cursor + length),
    });
    offset = cursor + length;
  }
  return { packets, rest: buffer.subarray(offset) };
}

export const MQTT_PACKET = PACKET;

/**
 * Events: `connect`, `message` (topic, payload Buffer), `close`, `error`.
 * No automatic reconnection: the owner decides (see src/hub.js).
 */
export class MqttClient extends EventEmitter {
  constructor({ host, port, username, password, clientId }) {
    super();
    this.options = { host, port, username, password, clientId };
    this.socket = null;
    this.buffer = Buffer.alloc(0);
    this.nextId = 1;
    this.pingTimer = null;
  }

  connect() {
    const { host, port } = this.options;
    this.socket = net.connect({ host, port });
    this.socket.setNoDelay(true);
    this.socket.on('connect', () => this.sendConnect());
    this.socket.on('data', (chunk) => this.onData(chunk));
    this.socket.on('error', (err) => this.emit('error', err));
    this.socket.on('close', () => {
      clearInterval(this.pingTimer);
      this.emit('close');
    });
  }

  sendConnect() {
    const { username, password, clientId } = this.options;
    let flags = 0x02; // clean session
    const payload = [encodeString(clientId)];
    if (username) {
      flags |= 0x80;
      payload.push(encodeString(username));
      if (password) {
        flags |= 0x40;
        payload.push(encodeString(password));
      }
    }
    const header = Buffer.concat([
      encodeString('MQTT'),
      Buffer.from([4, flags, 0, KEEP_ALIVE_SECONDS]),
    ]);
    this.write(encodePacket(PACKET.CONNECT, 0, Buffer.concat([header, ...payload])));
  }

  write(packet) {
    if (this.socket && !this.socket.destroyed) this.socket.write(packet);
  }

  onData(chunk) {
    const { packets, rest } = decodePackets(Buffer.concat([this.buffer, chunk]));
    this.buffer = rest;
    for (const packet of packets) this.onPacket(packet);
  }

  onPacket({ type, flags, body }) {
    if (type === PACKET.CONNACK) {
      if (body[1] !== 0) {
        this.emit('error', new Error(`MQTT connection refused (code ${body[1]})`));
        this.end();
        return;
      }
      this.pingTimer = setInterval(
        () => this.write(encodePacket(PACKET.PINGREQ, 0)),
        (KEEP_ALIVE_SECONDS * 1000) / 2,
      );
      this.pingTimer.unref?.();
      this.emit('connect');
    } else if (type === PACKET.PUBLISH) {
      const topicLength = body.readUInt16BE(0);
      const topic = body.toString('utf8', 2, 2 + topicLength);
      let cursor = 2 + topicLength;
      const qos = (flags >> 1) & 0x03;
      if (qos > 0) {
        const id = body.subarray(cursor, cursor + 2);
        cursor += 2;
        if (qos === 1) this.write(encodePacket(PACKET.PUBACK, 0, id));
      }
      this.emit('message', topic, body.subarray(cursor));
    }
  }

  subscribe(topic) {
    const id = Buffer.alloc(2);
    id.writeUInt16BE(this.nextId);
    this.nextId = (this.nextId % 65535) + 1;
    this.write(
      encodePacket(PACKET.SUBSCRIBE, 2, Buffer.concat([id, encodeString(topic), Buffer.from([0])])),
    );
  }

  publish(topic, payload) {
    const body = Buffer.concat([encodeString(topic), Buffer.from(payload, 'utf8')]);
    this.write(encodePacket(PACKET.PUBLISH, 0, body));
  }

  end() {
    clearInterval(this.pingTimer);
    this.socket?.destroy();
  }
}
