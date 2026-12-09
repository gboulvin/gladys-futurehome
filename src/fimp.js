// -----------------------------------------------------------------------------
// FIMP (Futurehome IoT Messaging Protocol) helpers: topics, messages, and the
// reading of the hub inventory (Vinculum). Pure functions, no I/O.
//
// FIMP topics look like `pt:j1/mt:<evt|cmd|rsp>/rt:<dev|app|ad>/rn:<name>/ad:<n>`
// and a device service address is `/rt:dev/rn:zw/ad:1/sv:out_bin_switch/ad:5_1`.
// Messages are JSON: `{ serv, type, val_t, val, props, tags, ver, ... }`.
// -----------------------------------------------------------------------------

import { randomUUID } from 'node:crypto';

export const CLIENT_NAME = 'gladys';
export const RESPONSE_TOPIC = `pt:j1/mt:rsp/rt:app/rn:${CLIENT_NAME}/ad:1`;
export const VINCULUM_TOPIC = 'pt:j1/mt:cmd/rt:app/rn:vinculum/ad:1';
export const EVENT_TOPICS = ['pt:j1/mt:evt/#', RESPONSE_TOPIC];

export const HOUSE_MODES = ['home', 'away', 'sleep', 'vacation'];

/** Build a FIMP message. */
export function buildMessage({ serv, type, valType, val, props = {}, respTo }) {
  return JSON.stringify({
    ctime: new Date().toISOString(),
    props,
    serv,
    tags: [],
    type,
    uid: randomUUID(),
    val,
    val_t: valType,
    ver: '1',
    src: CLIENT_NAME,
    ...(respTo ? { resp_to: respTo } : {}),
  });
}

/** `[topic, payload]` asking Vinculum for the devices and the house. */
export function inventoryRequest() {
  return [
    VINCULUM_TOPIC,
    buildMessage({
      serv: 'vinculum',
      type: 'cmd.pd7.request',
      valType: 'object',
      val: { cmd: 'get', component: null, param: { components: ['device', 'house'] } },
      respTo: RESPONSE_TOPIC,
    }),
  ];
}

/** `[topic, payload]` changing the house mode (home, away, sleep, vacation). */
export function setModeRequest(mode) {
  return [
    VINCULUM_TOPIC,
    buildMessage({
      serv: 'vinculum',
      type: 'cmd.pd7.request',
      valType: 'object',
      val: { cmd: 'set', component: 'house', param: { mode } },
      respTo: RESPONSE_TOPIC,
    }),
  ];
}

/** The command topic of a service: its event address with `mt:cmd`. */
export function commandTopic(serviceAddr) {
  return `pt:j1/mt:cmd${serviceAddr}`;
}

/** The service address an event topic comes from, or null (not a device). */
export function serviceAddrOfEvent(topic) {
  const prefix = 'pt:j1/mt:evt';
  return topic.startsWith(prefix) && topic.includes('/rt:dev/') ? topic.slice(prefix.length) : null;
}

export function parseMessage(payload) {
  try {
    const message = JSON.parse(payload.toString('utf8'));
    return message && typeof message === 'object' ? message : null;
  } catch {
    return null;
  }
}

/**
 * Read a Vinculum inventory response. Returns `null` when the message is not
 * one, otherwise `{ devices, mode }`: devices are
 * `{ platformId, name, services: [{ name, addr, sub }] }`.
 */
export function parseInventory(message) {
  const param = message?.val?.param;
  if (message?.serv !== 'vinculum' || !param || !Array.isArray(param.device)) return null;
  const devices = [];
  for (const raw of param.device) {
    const platformId = raw.fimp?.adapter
      ? `${raw.fimp.adapter}-${raw.fimp.address}`
      : raw.id === undefined
        ? undefined
        : `vinculum-${raw.id}`;
    if (!platformId) continue;
    const services = Object.entries(raw.services ?? {})
      .filter(([, service]) => typeof service?.addr === 'string')
      .map(([name, service]) => ({
        name,
        addr: service.addr,
        sub: service.addr.split('/ad:').pop(),
      }));
    devices.push({
      platformId,
      name: raw.client?.name || raw.type?.type || `Futurehome ${platformId}`,
      services,
    });
  }
  const mode = typeof param.house?.mode === 'string' ? param.house.mode : undefined;
  return { devices, mode };
}
