// -----------------------------------------------------------------------------
// Device mapping: Futurehome FIMP services -> Gladys features.
//
// Unlike a fixed catalog, the devices come from the hub inventory. Each FIMP
// service of a device that Gladys can represent becomes one feature (or two,
// for a dimmer and an electricity meter), described by a SERVICES entry:
//   - features(): the feature blueprints of the service;
//   - each blueprint has `read(message)` (FIMP event -> Gladys value, or
//     undefined when the message is not for it) and, for a controllable one,
//     `command(value)` (Gladys value -> FIMP command).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORY,
  DEVICE_FEATURE_TYPES as TYPE,
  DEVICE_FEATURE_UNITS as UNIT,
} from '@gladysassistant/integration-sdk';

const isBoolean = (message) => (typeof message.val === 'boolean' ? message.val : undefined);
const toBinary = (message) => {
  const value = isBoolean(message);
  return value === undefined ? undefined : value ? 1 : 0;
};
const toNumber = (message) => {
  const value = Number(message.val);
  return message.val === null || !Number.isFinite(value) ? undefined : value;
};

// Futurehome reports °C by default; convert the rare °F report.
const toCelsius = (message) => {
  const value = toNumber(message);
  if (value === undefined) return undefined;
  const converted = message.props?.unit === 'F' ? ((value - 32) * 5) / 9 : value;
  return Math.round(converted * 10) / 10;
};

const sensor = (key, name, category, type, unit, min, max) => ({
  key,
  name,
  category,
  type,
  unit,
  min,
  max,
  read_only: true,
  has_feedback: false,
});

const binarySensor = (name, category, eventType) => ({
  features: () => [
    {
      ...sensor('state', name, category, TYPE.SENSOR.BINARY, undefined, 0, 1),
      read: (message) => (message.type === eventType ? toBinary(message) : undefined),
    },
  ],
});

export const SERVICES = {
  out_bin_switch: {
    features: () => [
      {
        key: 'state',
        name: 'On/Off',
        category: CATEGORY.SWITCH,
        type: TYPE.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        read: (message) => (message.type === 'evt.binary.report' ? toBinary(message) : undefined),
        command: (value) => ({ type: 'cmd.binary.set', valType: 'bool', val: value === 1 }),
      },
    ],
  },
  out_lvl_switch: {
    features: () => [
      {
        key: 'state',
        name: 'On/Off',
        category: CATEGORY.LIGHT,
        type: TYPE.LIGHT.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        // A dimmer reports its level: any level above zero means "on".
        read: (message) => {
          if (message.type === 'evt.binary.report') return toBinary(message);
          if (message.type === 'evt.lvl.report') {
            const level = toNumber(message);
            return level === undefined ? undefined : level > 0 ? 1 : 0;
          }
          return undefined;
        },
        command: (value) => ({ type: 'cmd.binary.set', valType: 'bool', val: value === 1 }),
      },
      {
        key: 'level',
        name: 'Brightness',
        category: CATEGORY.LIGHT,
        type: TYPE.LIGHT.BRIGHTNESS,
        unit: UNIT.PERCENT,
        min: 0,
        max: 100,
        read_only: false,
        has_feedback: true,
        read: (message) => (message.type === 'evt.lvl.report' ? toNumber(message) : undefined),
        command: (value) => ({
          type: 'cmd.lvl.set',
          valType: 'int',
          val: Math.max(0, Math.min(100, Math.round(value))),
        }),
      },
    ],
  },
  sensor_temp: {
    features: () => [
      {
        ...sensor(
          'temperature',
          'Temperature',
          CATEGORY.TEMPERATURE_SENSOR,
          TYPE.SENSOR.DECIMAL,
          UNIT.CELSIUS,
          -50,
          100,
        ),
        read: (message) => (message.type === 'evt.sensor.report' ? toCelsius(message) : undefined),
      },
    ],
  },
  sensor_humid: {
    features: () => [
      {
        ...sensor(
          'humidity',
          'Humidity',
          CATEGORY.HUMIDITY_SENSOR,
          TYPE.SENSOR.DECIMAL,
          UNIT.PERCENT,
          0,
          100,
        ),
        read: (message) => (message.type === 'evt.sensor.report' ? toNumber(message) : undefined),
      },
    ],
  },
  sensor_lumin: {
    features: () => [
      {
        ...sensor(
          'luminance',
          'Luminance',
          CATEGORY.LIGHT_SENSOR,
          TYPE.SENSOR.DECIMAL,
          UNIT.LUX,
          0,
          100000,
        ),
        read: (message) => (message.type === 'evt.sensor.report' ? toNumber(message) : undefined),
      },
    ],
  },
  sensor_presence: binarySensor('Motion', CATEGORY.MOTION_SENSOR, 'evt.presence.report'),
  sensor_contact: binarySensor('Opening', CATEGORY.OPENING_SENSOR, 'evt.open.report'),
  meter_elec: {
    features: () => [
      {
        ...sensor(
          'power',
          'Power',
          CATEGORY.ENERGY_SENSOR,
          TYPE.ENERGY_SENSOR.POWER,
          UNIT.WATT,
          0,
          100000,
        ),
        read: (message) =>
          message.type === 'evt.meter.report' && message.props?.unit === 'W'
            ? toNumber(message)
            : undefined,
      },
      {
        ...sensor(
          'energy',
          'Energy',
          CATEGORY.ENERGY_SENSOR,
          TYPE.ENERGY_SENSOR.ENERGY,
          UNIT.KILOWATT_HOUR,
          0,
          100000000,
        ),
        read: (message) =>
          message.type === 'evt.meter.report' && message.props?.unit === 'kWh'
            ? toNumber(message)
            : undefined,
      },
    ],
  },
  battery: {
    features: () => [
      {
        ...sensor(
          'battery',
          'Battery',
          CATEGORY.BATTERY,
          TYPE.BATTERY.INTEGER,
          UNIT.PERCENT,
          0,
          100,
        ),
        read: (message) => (message.type === 'evt.lvl.report' ? toNumber(message) : undefined),
      },
    ],
  },
};

/** Services that raise alarms (smoke, water leak, burglar...): `alarm_*`. */
export const isAlarmService = (name) => name.startsWith('alarm_');

/**
 * Turn the inventory devices into the Gladys discovery payload and a routing
 * table (service address -> the features it feeds).
 * @returns {{ devices: object[], routes: Map<string, object[]>, features: Map<string, object> }}
 */
export function mapInventory(gladys, inventoryDevices) {
  const devices = [];
  const routes = new Map(); // service address -> [{ externalId, blueprint, device }]
  const features = new Map(); // feature external_id -> { serviceAddr, blueprint }
  const alarms = new Map(); // service address -> { deviceExternalId, alarm }

  for (const inventoryDevice of inventoryDevices) {
    const ids = gladys.externalIds('device', inventoryDevice.platformId);
    const deviceFeatures = [];
    for (const service of inventoryDevice.services) {
      if (isAlarmService(service.name)) {
        alarms.set(service.addr, { deviceExternalId: ids.device, alarm: service.name });
        continue;
      }
      const mapper = SERVICES[service.name];
      if (!mapper) continue;
      for (const blueprint of mapper.features()) {
        const externalId = ids.feature(`${service.name}-${service.sub}-${blueprint.key}`);
        const published = Object.fromEntries(
          Object.entries(blueprint).filter(([name]) => !['read', 'command', 'key'].includes(name)),
        );
        deviceFeatures.push({
          ...published,
          external_id: externalId,
          keep_history: true,
        });
        features.set(externalId, {
          serviceAddr: service.addr,
          serviceName: service.name,
          blueprint,
        });
        if (!routes.has(service.addr)) routes.set(service.addr, []);
        routes.get(service.addr).push({
          externalId,
          blueprint,
          deviceExternalId: ids.device,
          serviceName: service.name,
        });
      }
    }
    // A device with nothing Gladys can represent is not published.
    if (deviceFeatures.length > 0) {
      devices.push({
        name: inventoryDevice.name,
        external_id: ids.device,
        features: deviceFeatures,
      });
    }
  }
  return { devices, routes, features, alarms };
}
