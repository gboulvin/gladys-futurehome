import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { MQTT_PACKET, MqttClient, decodePackets, encodePacket } from '../src/mqtt.js';

// A tiny in-process broker: accepts the connection, records the packets,
// then publishes what the test asks for.
async function startBroker() {
  const received = [];
  let socket;
  let buffer = Buffer.alloc(0);
  const server = net.createServer((s) => {
    socket = s;
    s.on('data', (chunk) => {
      const { packets, rest } = decodePackets(Buffer.concat([buffer, chunk]));
      buffer = rest;
      for (const packet of packets) {
        received.push(packet);
        if (packet.type === MQTT_PACKET.CONNECT) {
          s.write(encodePacket(MQTT_PACKET.CONNACK, 0, Buffer.from([0, 0])));
        }
      }
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    port: server.address().port,
    received,
    send: (packet) => socket.write(packet),
    close: () => {
      socket?.destroy();
      server.close();
    },
  };
}

const waitFor = (emitter, event) =>
  new Promise((resolve) => emitter.once(event, (...args) => resolve(args)));

test('packets are framed and cut back, including a long remaining length', () => {
  const body = Buffer.alloc(300, 1);
  const framed = encodePacket(MQTT_PACKET.PUBLISH, 0, body);
  const { packets, rest } = decodePackets(Buffer.concat([framed, framed.subarray(0, 5)]));
  assert.equal(packets.length, 1);
  assert.equal(packets[0].body.length, 300);
  assert.equal(rest.length, 5, 'the partial packet is kept for later');
});

test('the client connects with credentials, subscribes, publishes and receives', async () => {
  const broker = await startBroker();
  const client = new MqttClient({
    host: '127.0.0.1',
    port: broker.port,
    username: 'user',
    password: 'secret',
    clientId: 'test',
  });
  try {
    const connected = waitFor(client, 'connect');
    client.connect();
    await connected;

    const connect = broker.received.find((p) => p.type === MQTT_PACKET.CONNECT);
    assert.ok(connect.body.includes(Buffer.from('user')));
    assert.ok(connect.body.includes(Buffer.from('secret')));
    assert.equal(connect.body[7] & 0xc0, 0xc0, 'username and password flags');

    client.subscribe('pt:j1/mt:evt/#');
    client.publish('a/b', '{"x":1}');
    await new Promise((resolve) => setTimeout(resolve, 50));
    const subscribe = broker.received.find((p) => p.type === MQTT_PACKET.SUBSCRIBE);
    assert.ok(subscribe.body.includes(Buffer.from('pt:j1/mt:evt/#')));
    const publish = broker.received.find((p) => p.type === MQTT_PACKET.PUBLISH);
    assert.ok(publish.body.includes(Buffer.from('{"x":1}')));

    const message = waitFor(client, 'message');
    const topic = Buffer.from('t/1');
    const lengthPrefix = Buffer.from([0, topic.length]);
    broker.send(
      encodePacket(MQTT_PACKET.PUBLISH, 0, Buffer.concat([lengthPrefix, topic, Buffer.from('hi')])),
    );
    const [receivedTopic, payload] = await message;
    assert.equal(receivedTopic, 't/1');
    assert.equal(payload.toString(), 'hi');
  } finally {
    client.end();
    broker.close();
  }
});

test('a refused connection is reported as an error', async () => {
  const server = net.createServer((s) => {
    s.on('data', () => s.write(encodePacket(MQTT_PACKET.CONNACK, 0, Buffer.from([0, 5]))));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const client = new MqttClient({
    host: '127.0.0.1',
    port: server.address().port,
    clientId: 'test',
  });
  try {
    const failed = waitFor(client, 'error');
    client.connect();
    const [err] = await failed;
    assert.match(err.message, /refused/);
  } finally {
    client.end();
    server.close();
  }
});
