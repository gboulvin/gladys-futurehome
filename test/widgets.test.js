import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { Hub } from '../src/hub.js';
import { normalizeConfig } from '../src/config.js';
import { HUB_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { FakeClient, INVENTORY_RESPONSE, RESPONSE_TOPIC } from './helpers.js';

const flush = () => new Promise((resolve) => setImmediate(resolve));
const widget = WIDGETS[HUB_STATUS_WIDGET];

test('the widget content is valid, connected or not', async () => {
  const gladys = createFakeGladys();
  const client = new FakeClient();
  const hub = new Hub(gladys, { createClient: () => client });
  assert.deepEqual(validateWidgetContent(await widget.get(hub)), []);

  hub.start(normalizeConfig({ host: 'hub' }));
  await flush();
  client.receive(RESPONSE_TOPIC, INVENTORY_RESPONSE);
  await flush();
  const content = await widget.get(hub);
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items.find((i) => i.icon === 'cpu').value, '3');
  const buttons = content.components.filter((c) => c.type === 'button');
  assert.equal(buttons.length, 4);
  assert.equal(buttons.find((b) => b.action.params.mode === 'home').style, 'primary');
  hub.stop();
});

test('a mode button changes the house mode, an unknown one is refused', async () => {
  const gladys = createFakeGladys();
  const client = new FakeClient();
  const hub = new Hub(gladys, { createClient: () => client });
  hub.start(normalizeConfig({ host: 'hub' }));
  await flush();
  const toast = await widget.action(hub, { actionKey: 'mode_away', params: { mode: 'away' } });
  assert.equal(toast.en, 'Away');
  assert.equal(client.published.at(-1).message.val.param.mode, 'away');
  await assert.rejects(widget.action(hub, { actionKey: 'nope', params: {} }), /Unknown/);
  await assert.rejects(
    widget.action(hub, { actionKey: 'mode_party', params: { mode: 'party' } }),
    /Unknown/,
  );
  hub.stop();
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  assert.doesNotThrow(() => refreshWidgets(gladys));
});
