// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest key and
// registered by index.js with `gladys.onSceneAction`. The scene TRIGGERS are
// fired by src/hub.js (motion, house mode, alarms).
//
// Never fire a scene event as a consequence of an action: a scene bound to
// that event would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Change the house mode: the hub then applies its own modes (alarms,
  // heating, away simulation...).
  async set_house_mode(hub, { fields }) {
    logger.info(`Scene action set_house_mode <- ${fields.mode}`);
    hub.setMode(fields.mode);
    return { mode: fields.mode };
  },

  // Re-read the devices of the hub (after pairing a new one, for instance).
  async refresh_devices(hub) {
    logger.info('Scene action refresh_devices');
    return { devices: await hub.refresh() };
  },
};
