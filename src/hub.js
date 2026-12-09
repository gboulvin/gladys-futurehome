// -----------------------------------------------------------------------------
// The link to the Futurehome hub: FIMP over the hub's MQTT broker.
//
// The hub is the source of truth. On every (re)connection we ask Vinculum for
// the inventory, publish the devices to Gladys, then translate the FIMP events
// into Gladys states and scene events. No polling: the hub pushes.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { MqttClient } from './mqtt.js';
import {
  CLIENT_NAME,
  EVENT_TOPICS,
  HOUSE_MODES,
  RESPONSE_TOPIC,
  buildMessage,
  commandTopic,
  inventoryRequest,
  parseInventory,
  parseMessage,
  serviceAddrOfEvent,
  setModeRequest,
} from './fimp.js';
import { mapInventory } from './devices/index.js';

const logger = createLogger({ name: 'hub' });

export const TRIGGERS = {
  MOTION_DETECTED: 'motion_detected',
  HOUSE_MODE_CHANGED: 'house_mode_changed',
  ALARM_TRIGGERED: 'alarm_triggered',
};

const RECONNECT_MIN_MS = 2_000;
const RECONNECT_MAX_MS = 60_000;
// How long a command waiting for an inventory answer can take.
const REFRESH_TIMEOUT_MS = 10_000;

export class Hub {
  /**
   * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
   * @param {{ createClient?: Function }} [options] `createClient` lets the tests
   *   point the hub to a fake broker.
   */
  constructor(gladys, options = {}) {
    this.gladys = gladys;
    this.createClient = options.createClient ?? ((opts) => new MqttClient(opts));
    this.client = null;
    this.config = null;
    this.stopped = true;
    this.connected = false;
    this.reconnectDelay = RECONNECT_MIN_MS;
    this.reconnectTimer = null;
    this.mapping = { devices: [], routes: new Map(), features: new Map(), alarms: new Map() };
    this.mode = undefined;
    this.lastValues = new Map();
    this.waiters = [];
    this.onChange = () => {};
  }

  /** Number of devices published to Gladys. */
  get deviceCount() {
    return this.mapping.devices.length;
  }

  get devices() {
    return this.mapping.devices;
  }

  /** Start (or restart with a new config) the connection to the hub. */
  start(config) {
    this.stop();
    this.config = config;
    this.stopped = false;
    if (!config.host) {
      logger.warn('No hub address configured yet');
      return;
    }
    this.open();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.reconnectTimer);
    this.setConnected(false);
    if (this.client) {
      this.client.removeAllListeners();
      this.client.on('error', () => {});
      this.client.end();
      this.client = null;
    }
  }

  open() {
    const { host, port, username, password } = this.config;
    logger.info(`Connecting to the hub at ${host}:${port}`);
    const client = this.createClient({
      host,
      port,
      username,
      password,
      clientId: `${CLIENT_NAME}-${Math.random().toString(16).slice(2, 10)}`,
    });
    this.client = client;
    client.on('connect', () => {
      this.reconnectDelay = RECONNECT_MIN_MS;
      for (const topic of EVENT_TOPICS) client.subscribe(topic);
      this.setConnected(true);
      this.refresh().catch((err) => logger.error('Inventory request failed', err));
    });
    client.on('message', (topic, payload) => {
      this.onMessage(topic, payload).catch((err) => logger.error('FIMP message failed', err));
    });
    // Never log the config: it holds the hub credentials.
    client.on('error', (err) => logger.warn(`Hub connection error: ${err.message}`));
    client.on('close', () => {
      if (this.client !== client) return;
      this.setConnected(false);
      if (this.stopped) return;
      logger.warn(`Hub connection lost, retrying in ${this.reconnectDelay / 1000}s`);
      this.reconnectTimer = setTimeout(() => this.open(), this.reconnectDelay);
      this.reconnectTimer.unref?.();
      this.reconnectDelay = Math.min(this.reconnectDelay * 2, RECONNECT_MAX_MS);
    });
    client.connect();
  }

  setConnected(connected) {
    if (this.connected === connected) return;
    this.connected = connected;
    this.gladys
      .setConnectionStatus(
        connected,
        connected
          ? undefined
          : {
              en: 'Cannot reach the Futurehome hub, check its address and the local API.',
              fr: "Le hub Futurehome est injoignable, vérifiez son adresse et l'API locale.",
              de: 'Der Futurehome-Hub ist nicht erreichbar. Adresse und lokale API prüfen.',
              es: 'No se puede acceder al hub Futurehome: revise su dirección y la API local.',
            },
      )
      .catch(() => {});
    this.onChange();
  }

  /** Ask the hub for its inventory; resolves with the device count. */
  refresh() {
    if (!this.connected) return Promise.reject(new Error('The Futurehome hub is not connected'));
    return new Promise((resolve, reject) => {
      const waiter = { resolve, reject };
      waiter.timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== waiter);
        reject(new Error('The Futurehome hub did not answer'));
      }, REFRESH_TIMEOUT_MS);
      waiter.timer.unref?.();
      this.waiters.push(waiter);
      this.client.publish(...inventoryRequest());
    });
  }

  /** Change the house mode (home, away, sleep, vacation). */
  setMode(mode) {
    if (!HOUSE_MODES.includes(mode)) throw new Error(`Unknown house mode: ${mode}`);
    if (!this.connected) throw new Error('The Futurehome hub is not connected');
    this.client.publish(...setModeRequest(mode));
  }

  /** Run a Gladys command on a feature (see `onSetValue`). */
  sendCommand(featureExternalId, value) {
    const target = this.mapping.features.get(featureExternalId);
    if (!target?.blueprint.command) {
      throw new Error(`No command for ${featureExternalId}`);
    }
    if (!this.connected) throw new Error('The Futurehome hub is not connected');
    const { serviceName, serviceAddr } = target;
    const command = target.blueprint.command(value);
    this.client.publish(commandTopic(serviceAddr), buildMessage({ serv: serviceName, ...command }));
  }

  async onMessage(topic, payload) {
    const message = parseMessage(payload);
    if (!message) return;

    if (topic === RESPONSE_TOPIC) {
      const inventory = parseInventory(message);
      if (inventory) await this.onInventory(inventory);
      return;
    }
    // Vinculum announces changes of the house or of the devices: re-read.
    if (topic.includes('/rn:vinculum/') && message.type === 'evt.pd7.notify') {
      this.refresh().catch((err) => logger.warn(`Refresh failed: ${err.message}`));
      return;
    }
    const addr = serviceAddrOfEvent(topic);
    if (addr) await this.onDeviceEvent(addr, message);
  }

  async onInventory({ devices, mode }) {
    this.mapping = mapInventory(this.gladys, devices);
    await this.publishDevices();
    if (mode !== undefined) {
      const previous = this.mode;
      this.mode = mode;
      if (previous !== undefined && previous !== mode) {
        await this.fire(TRIGGERS.HOUSE_MODE_CHANGED, { mode });
      }
    }
    this.onChange();
    for (const waiter of this.waiters.splice(0)) {
      clearTimeout(waiter.timer);
      waiter.resolve(this.deviceCount);
    }
  }

  publishDevices() {
    return this.gladys.publishDiscoveredDevices(this.mapping.devices);
  }

  async onDeviceEvent(addr, message) {
    const alarm = this.mapping.alarms.get(addr);
    if (alarm && message.type === 'evt.alarm.report') {
      const event = message.val?.event;
      const status = message.val?.status;
      if (status === 'activ' || status === 'active') {
        await this.fire(TRIGGERS.ALARM_TRIGGERED, {
          device: alarm.deviceExternalId,
          alarm: alarm.alarm,
          event: typeof event === 'string' ? event : alarm.alarm,
        });
      }
      return;
    }
    for (const route of this.mapping.routes.get(addr) ?? []) {
      const value = route.blueprint.read(message);
      if (value === undefined) continue;
      const before = this.lastValues.get(route.externalId);
      this.lastValues.set(route.externalId, value);
      await this.gladys.publishState(route.externalId, value);
      // One event per detection (0 -> 1), never per repeated frame.
      if (route.serviceName === 'sensor_presence' && value === 1 && before !== 1) {
        await this.fire(TRIGGERS.MOTION_DETECTED, { device: route.deviceExternalId });
      }
    }
  }

  async fire(key, data) {
    try {
      await this.gladys.publishSceneEvent(key, data);
    } catch (err) {
      logger.error(`Scene event ${key} failed`, err);
    }
  }
}
