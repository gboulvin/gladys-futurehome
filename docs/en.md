# Futurehome

Control your Futurehome hub from Gladys: lights, plugs, dimmers, sensors, meters and the house mode.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Futurehome** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

The integration talks to the hub **on your home network** (local API, FIMP over MQTT): Gladys and the hub must be on the same network.

1. In the Futurehome app, enable the local API of the hub.
2. In the **Configuration** tab, enter the **hub address** (IP or name), the **port** (1884 by default) and, if the app shows some, the **user name** and **password**.
3. Save, then click **Test the connection to the hub**: the number of devices found is shown.
4. Open the **Devices** discovery: the devices of the hub are listed, add the ones you want.

## Devices

| Futurehome service | Gladys device                 |
| ------------------ | ----------------------------- |
| Binary switch      | Switch (on/off)               |
| Level switch       | Light (on/off and brightness) |
| Temperature        | Temperature sensor            |
| Humidity           | Humidity sensor               |
| Luminance          | Light sensor                  |
| Presence           | Motion sensor                 |
| Contact            | Opening sensor                |
| Electricity meter  | Power (W) and energy (kWh)    |
| Battery            | Battery level                 |

States are pushed by the hub in real time: there is no polling. Devices whose services are not in the table are not offered.

## Scenes and dashboards

**Triggers**

- **Motion detected**: a presence sensor detects a movement (filter: sensor).
- **House mode changed**: the mode changes between home, away, sleep and vacation (filter: mode; variable `mode`).
- **Alarm triggered**: a device raises an alarm such as smoke or water (filter: device; variables `device`, `alarm`, `event`).

**Actions**

- **Set the house mode**: switches the Futurehome mode (output `mode`).
- **Refresh the hub devices**: reads the hub inventory again, after a pairing (output `devices`).

**Widget**: _Futurehome hub_ shows the connection, the house mode, the number of devices, and a button per mode to change it.

## Help

If the hub is unreachable, check that the local API is enabled, the address and the port, and that Gladys can reach the hub (same network, no firewall). A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-futurehome/issues).

This integration is not affiliated with Futurehome. It has been written from the public FIMP documentation and community projects: report any device that behaves differently.
