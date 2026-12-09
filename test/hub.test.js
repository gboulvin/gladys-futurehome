import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { Hub, TRIGGERS } from '../src/hub.js';
import { normalizeConfig } from '../src/config.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { ACTIONS } from '../src/actions.js';
import { ADDR, FakeClient, INVENTORY_RESPONSE, RESPONSE_TOPIC, eventTopic } from './helpers.js';

const flush = () => new Promise((resolve) => setImmediate(resolve));

// A hub connected to a fake broker that has answered the inventory request.
async function connectedHub() {
  const gladys = createFakeGladys();
  const client = new FakeClient();
  const hub = new Hub(gladys, { createClient: () => client });
  hub.start(normalizeConfig({ host: '192.168.1.50' }));
  await flush();
  client.receive(RESPONSE_TOPIC, INVENTORY_RESPONSE);
  await flush();
  return { gladys, client, hub };
}

const feature = (gladys, name) => {
  const found = gladys.fake.discoveredDevices
    .flatMap((device) => device.features)
    .find((f) => f.external_id.endsWith(name));
  assert.ok(found, `feature ${name} published`);
  return found;
};

test('on connection the hub subscribes to FIMP events and asks for the inventory', async () => {
  const gladys = createFakeGladys();
  const client = new FakeClient();
  const hub = new Hub(gladys, { createClient: () => client });
  hub.start(normalizeConfig({ host: 'hub.local' }));
  await flush();
  assert.ok(client.subscribed.includes('pt:j1/mt:evt/#'));
  assert.equal(client.published[0].topic, 'pt:j1/mt:cmd/rt:app/rn:vinculum/ad:1');
  assert.equal(client.published[0].message.type, 'cmd.pd7.request');
  hub.stop();
});

test('no connection is attempted before the hub address is configured', () => {
  let created = false;
  const hub = new Hub(createFakeGladys(), {
    createClient: () => {
      created = true;
      return new FakeClient();
    },
  });
  hub.start(normalizeConfig());
  assert.equal(created, false);
});

test('the inventory is published as devices with complete features', async () => {
  const { gladys, hub } = await connectedHub();
  const names = gladys.fake.discoveredDevices.map((d) => d.name).sort();
  // The smoke detector (alarm only) and the empty device have no feature.
  assert.deepEqual(names, ['Hall sensor', 'Kitchen plug', 'Sofa dimmer']);
  for (const device of gladys.fake.discoveredDevices) {
    for (const f of device.features) {
      assert.ok(f.name, 'name');
      assert.ok(Number.isFinite(f.min) && Number.isFinite(f.max) && f.min <= f.max, 'min/max');
      assert.equal(typeof f.read_only, 'boolean');
      assert.equal(typeof f.has_feedback, 'boolean');
    }
  }
  assert.equal(hub.deviceCount, 3);
  assert.equal(hub.mode, 'home');
  hub.stop();
});

test('a FIMP event becomes a Gladys state', async () => {
  const { gladys, client, hub } = await connectedHub();
  client.receive(eventTopic(ADDR.temp), {
    serv: 'sensor_temp',
    type: 'evt.sensor.report',
    val: 21.46,
    props: { unit: 'C' },
  });
  client.receive(eventTopic(ADDR.switch), { type: 'evt.binary.report', val: true });
  client.receive(eventTopic(ADDR.meter), {
    type: 'evt.meter.report',
    val: 120.5,
    props: { unit: 'W' },
  });
  client.receive(eventTopic(ADDR.dimmer), { type: 'evt.lvl.report', val: 40 });
  await flush();
  assert.equal(
    gladys.fake.lastState(feature(gladys, 'sensor_temp-7_0-temperature').external_id),
    21.5,
  );
  assert.equal(gladys.fake.lastState(feature(gladys, 'out_bin_switch-5_0-state').external_id), 1);
  assert.equal(gladys.fake.lastState(feature(gladys, 'meter_elec-8_0-power').external_id), 120.5);
  assert.equal(gladys.fake.lastState(feature(gladys, 'out_lvl_switch-6_0-level').external_id), 40);
  assert.equal(gladys.fake.lastState(feature(gladys, 'out_lvl_switch-6_0-state').external_id), 1);
  hub.stop();
});

test('a Fahrenheit report is converted to Celsius', async () => {
  const { gladys, client, hub } = await connectedHub();
  client.receive(eventTopic(ADDR.temp), {
    type: 'evt.sensor.report',
    val: 68,
    props: { unit: 'F' },
  });
  await flush();
  assert.equal(
    gladys.fake.lastState(feature(gladys, 'sensor_temp-7_0-temperature').external_id),
    20,
  );
  hub.stop();
});

test('a Gladys command is sent as a FIMP command', async () => {
  const { gladys, client, hub } = await connectedHub();
  const switchId = feature(gladys, 'out_bin_switch-5_0-state').external_id;
  hub.sendCommand(switchId, 1);
  const sent = client.published.at(-1);
  assert.equal(sent.topic, `pt:j1/mt:cmd${ADDR.switch}`);
  assert.equal(sent.message.type, 'cmd.binary.set');
  assert.equal(sent.message.val, true);

  hub.sendCommand(feature(gladys, 'out_lvl_switch-6_0-level').external_id, 55);
  assert.equal(client.published.at(-1).message.type, 'cmd.lvl.set');
  assert.equal(client.published.at(-1).message.val, 55);

  assert.throws(
    () => hub.sendCommand(feature(gladys, 'sensor_temp-7_0-temperature').external_id, 1),
    /No command/,
  );
  hub.stop();
});

test('motion fires one event per detection, not per repeated frame', async () => {
  const { gladys, client, hub } = await connectedHub();
  const report = (val) =>
    client.receive(eventTopic(ADDR.presence), { type: 'evt.presence.report', val });
  report(true);
  report(true);
  report(false);
  await flush();
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, TRIGGERS.MOTION_DETECTED);
  assert.equal(
    gladys.fake.sceneEvents[0].data.device,
    gladys.fake.discoveredDevices.find((d) => d.name === 'Hall sensor').external_id,
  );
  report(true);
  await flush();
  assert.equal(gladys.fake.sceneEvents.length, 2);
  hub.stop();
});

test('an active alarm fires alarm_triggered, a cleared one does not', async () => {
  const { gladys, client, hub } = await connectedHub();
  client.receive(eventTopic(ADDR.fire), {
    type: 'evt.alarm.report',
    val: { event: 'smoke', status: 'deactiv' },
  });
  client.receive(eventTopic(ADDR.fire), {
    type: 'evt.alarm.report',
    val: { event: 'smoke', status: 'activ' },
  });
  await flush();
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, TRIGGERS.ALARM_TRIGGERED);
  assert.equal(gladys.fake.sceneEvents[0].data.alarm, 'alarm_fire');
  assert.equal(gladys.fake.sceneEvents[0].data.event, 'smoke');
  hub.stop();
});

test('a house mode change fires house_mode_changed once', async () => {
  const { gladys, client, hub } = await connectedHub();
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read is not a change');
  const away = structuredClone(INVENTORY_RESPONSE);
  away.val.param.house.mode = 'away';
  client.receive(RESPONSE_TOPIC, away);
  client.receive(RESPONSE_TOPIC, away);
  await flush();
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, TRIGGERS.HOUSE_MODE_CHANGED);
  assert.equal(gladys.fake.sceneEvents[0].data.mode, 'away');
  hub.stop();
});

test('scene actions change the mode and refresh the devices', async () => {
  const { client, hub } = await connectedHub();
  const out = await SCENE_ACTIONS.set_house_mode(hub, { fields: { mode: 'sleep' } });
  assert.deepEqual(out, { mode: 'sleep' });
  assert.equal(client.published.at(-1).message.val.param.mode, 'sleep');
  await assert.rejects(SCENE_ACTIONS.set_house_mode(hub, { fields: { mode: 'party' } }), /Unknown/);

  const refreshed = SCENE_ACTIONS.refresh_devices(hub);
  await flush();
  client.receive(RESPONSE_TOPIC, INVENTORY_RESPONSE);
  assert.deepEqual(await refreshed, { devices: 3 });
  hub.stop();
});

test('the test_connection action reports the device count, or the failure', async () => {
  const { client, hub } = await connectedHub();
  const pending = ACTIONS.test_connection(hub);
  await flush();
  client.receive(RESPONSE_TOPIC, INVENTORY_RESPONSE);
  assert.match((await pending).en, /3 device/);

  hub.stop(); // disconnected: refresh rejects
  hub.config = normalizeConfig({ host: 'x' });
  assert.match((await ACTIONS.test_connection(hub)).en, /Cannot reach/);
});

test('the connection status follows the hub link and a lost link is retried', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const gladys = createFakeGladys();
  const clients = [];
  const hub = new Hub(gladys, {
    createClient: () => {
      const client = new FakeClient();
      clients.push(client);
      return client;
    },
  });
  hub.start(normalizeConfig({ host: 'hub' }));
  await flush();
  assert.equal(hub.connected, true);
  clients[0].emit('close');
  assert.equal(hub.connected, false);
  t.mock.timers.tick(2_000);
  assert.equal(clients.length, 2, 'reconnected');
  hub.stop();
  clients[1].emit('close');
  t.mock.timers.tick(120_000);
  assert.equal(clients.length, 2, 'no retry after stop');
});
