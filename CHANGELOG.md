# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.2.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.2.0] - 2026-12-21

### Changed

- Declared for Norway only (`countries: ["NO"]`): the Gladys catalog of an
  instance located elsewhere no longer lists it in its browse views (the search
  still finds it). Requires Gladys 5.3.0 or later.

## [1.1.0] - 2026-12-09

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

[Unreleased]: https://github.com/gboulvin/gladys-futurehome/compare/v1.2.1...HEAD
[1.2.1]: https://github.com/gboulvin/gladys-futurehome/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/gboulvin/gladys-futurehome/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/gboulvin/gladys-futurehome/releases/tag/v1.1.0
