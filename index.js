// -----------------------------------------------------------------------------
// Entry point of the Futurehome integration for Gladys.
//
// SDK wiring only: the handlers are registered BEFORE connect(); the hub logic
// lives in src/hub.js. The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR from the environment.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { Hub } from './src/hub.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';
import { ACTIONS } from './src/actions.js';

const gladys = new GladysIntegration();
const hub = new Hub(gladys);
// Keep the dashboard in step with the hub (connection, mode, device count).
hub.onChange = () => refreshWidgets(gladys);

// Discovery: Gladys asks for the devices (the hub inventory).
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await hub.publishDevices();
});

// Command: the user acts on a controllable feature.
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  hub.sendCommand(feature.external_id, value);
});

// Hub events are pushed: nothing to poll.

for (const [actionKey, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(actionKey, (fields) => handler(hub, { fields }));
}

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(hub, { fields }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, () => widget.get(hub));
  gladys.onWidgetAction(widgetKey, (actionKey, params) =>
    widget.action(hub, { actionKey, params }),
  );
}

// The user changed the address or the credentials: reconnect.
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> reconnecting to the hub');
  hub.start(normalizeConfig(newConfig));
});

gladys.on('connected', async () => {
  try {
    hub.start(normalizeConfig(await gladys.getConfig()));
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

gladys.on('disconnected', () => hub.stop());

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  hub.stop();
});

logger.info('Starting the Futurehome integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
