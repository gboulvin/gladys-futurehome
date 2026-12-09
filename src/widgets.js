// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): the hub connection, the house mode
// and buttons to switch it. Declarative content, see the SDK README.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { HOUSE_MODES } from './fimp.js';

const logger = createLogger({ name: 'widgets' });

export const HUB_STATUS_WIDGET = 'hub_status';
// One action key per button (the core refuses duplicates): `mode_<mode>`.
const MODE_ACTION_PREFIX = 'mode_';

export const MODE_LABELS = {
  home: { en: 'Home', fr: 'Maison', de: 'Zuhause', es: 'En casa' },
  away: { en: 'Away', fr: 'Absent', de: 'Abwesend', es: 'Fuera' },
  sleep: { en: 'Sleep', fr: 'Nuit', de: 'Schlafen', es: 'Dormir' },
  vacation: { en: 'Vacation', fr: 'Vacances', de: 'Urlaub', es: 'Vacaciones' },
};

const MODE_ICONS = { home: 'home', away: 'log-out', sleep: 'moon', vacation: 'sun' };

export const WIDGETS = {
  [HUB_STATUS_WIDGET]: {
    async get(hub) {
      logger.debug(`onWidgetGet <- ${HUB_STATUS_WIDGET}`);
      return {
        // index.js nudges the widget whenever the hub state changes.
        ttl_seconds: 300,
        components: [
          {
            type: 'status',
            items: [
              {
                label: { en: 'Hub', fr: 'Hub', de: 'Hub', es: 'Hub' },
                icon: 'wifi',
                value: hub.connected
                  ? { en: 'Connected', fr: 'Connecté', de: 'Verbunden', es: 'Conectado' }
                  : {
                      en: 'Unreachable',
                      fr: 'Injoignable',
                      de: 'Nicht erreichbar',
                      es: 'Inaccesible',
                    },
                color: hub.connected ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
              },
              {
                label: { en: 'House mode', fr: 'Mode de la maison', de: 'Hausmodus', es: 'Modo' },
                icon: 'home',
                value: MODE_LABELS[hub.mode] ?? '-',
                color: WIDGET_COLORS.NEUTRAL,
              },
              {
                label: { en: 'Devices', fr: 'Appareils', de: 'Geräte', es: 'Dispositivos' },
                icon: 'cpu',
                value: String(hub.deviceCount),
                color: WIDGET_COLORS.NEUTRAL,
              },
            ],
          },
          // `params` are declared here and sent back as-is: the handler never
          // trusts user input.
          ...HOUSE_MODES.map((mode) => ({
            type: 'button',
            label: MODE_LABELS[mode],
            icon: MODE_ICONS[mode],
            style: mode === hub.mode ? 'primary' : 'secondary',
            action: { key: `${MODE_ACTION_PREFIX}${mode}`, params: { mode } },
          })),
        ],
      };
    },

    async action(hub, { actionKey, params }) {
      logger.info(`onWidgetAction <- ${HUB_STATUS_WIDGET}.${actionKey}`);
      if (
        actionKey === `${MODE_ACTION_PREFIX}${params.mode}` &&
        HOUSE_MODES.includes(params.mode)
      ) {
        hub.setMode(params.mode);
        return MODE_LABELS[params.mode];
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull the widgets now (rate-limited core-side). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
