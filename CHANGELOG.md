# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

### Added

- First version of the Futurehome integration, created from the Gladys JavaScript template.
- Connection to the hub's local API (FIMP over MQTT, built-in minimal MQTT client), with automatic reconnection.
- Devices read from the hub inventory: switches, dimmers, temperature, humidity, luminance, presence and contact sensors, electricity meters, batteries; real-time states and commands.
- Scene triggers: motion detected, house mode changed, alarm triggered.
- Scene actions: set the house mode, refresh the hub devices.
- Dashboard widget: hub connection, house mode, device count and mode buttons.
- Configuration test button; manifest texts and documentation in English, French, German and Spanish.
- Futurehome cover image.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The template demo code (demo devices, weather example, demo scene entries and widget).

[Unreleased]: https://github.com/gboulvin/gladys-futurehome/commits/main
