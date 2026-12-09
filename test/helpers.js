// Shared helpers: a fake MQTT client standing for the hub broker, and a sample
// Vinculum inventory. No network.

import { EventEmitter } from 'node:events';

export class FakeClient extends EventEmitter {
  constructor() {
    super();
    this.published = [];
    this.subscribed = [];
    this.ended = false;
  }
  connect() {
    setImmediate(() => this.emit('connect'));
  }
  subscribe(topic) {
    this.subscribed.push(topic);
  }
  publish(topic, payload) {
    this.published.push({ topic, message: JSON.parse(payload) });
  }
  end() {
    this.ended = true;
  }
  /** The hub sends a message. */
  receive(topic, message) {
    this.emit('message', topic, Buffer.from(JSON.stringify(message)));
  }
}

const addr = (service, sub) => `/rt:dev/rn:zw/ad:1/sv:${service}/ad:${sub}`;
export const ADDR = {
  switch: addr('out_bin_switch', '5_0'),
  dimmer: addr('out_lvl_switch', '6_0'),
  temp: addr('sensor_temp', '7_0'),
  presence: addr('sensor_presence', '7_0'),
  meter: addr('meter_elec', '8_0'),
  fire: addr('alarm_fire', '9_0'),
};

const service = (name, a) => [name, { addr: a }];

export const INVENTORY_RESPONSE = {
  serv: 'vinculum',
  type: 'evt.pd7.response',
  val_t: 'object',
  val: {
    param: {
      house: { mode: 'home' },
      device: [
        {
          id: 1,
          fimp: { adapter: 'zw', address: '5' },
          client: { name: 'Kitchen plug' },
          services: Object.fromEntries([
            service('out_bin_switch', ADDR.switch),
            service('meter_elec', ADDR.meter),
          ]),
        },
        {
          id: 2,
          fimp: { adapter: 'zw', address: '6' },
          client: { name: 'Sofa dimmer' },
          services: Object.fromEntries([service('out_lvl_switch', ADDR.dimmer)]),
        },
        {
          id: 3,
          fimp: { adapter: 'zw', address: '7' },
          client: { name: 'Hall sensor' },
          services: Object.fromEntries([
            service('sensor_temp', ADDR.temp),
            service('sensor_presence', ADDR.presence),
          ]),
        },
        {
          id: 4,
          fimp: { adapter: 'zw', address: '9' },
          client: { name: 'Smoke detector' },
          services: Object.fromEntries([service('alarm_fire', ADDR.fire)]),
        },
        { id: 5, fimp: { adapter: 'zb', address: '1' }, client: { name: 'Unknown' }, services: {} },
      ],
    },
  },
};

export const RESPONSE_TOPIC = 'pt:j1/mt:rsp/rt:app/rn:gladys/ad:1';
export const eventTopic = (a) => `pt:j1/mt:evt${a}`;
