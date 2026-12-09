// -----------------------------------------------------------------------------
// Manifest actions: buttons of the Configuration screen, keyed by the manifest
// `actions` key. The resolved message is shown under the button.
// -----------------------------------------------------------------------------

export const ACTIONS = {
  async test_connection(hub) {
    if (!hub.config?.host) {
      return {
        en: 'Enter the address of the hub and save first.',
        fr: "Saisissez l'adresse du hub et enregistrez d'abord.",
        de: 'Zuerst die Adresse des Hubs eingeben und speichern.',
        es: 'Introduzca primero la dirección del hub y guarde.',
      };
    }
    try {
      const count = await hub.refresh();
      return {
        en: `Connected to the hub: ${count} device(s) found.`,
        fr: `Connecté au hub : ${count} appareil(s) trouvé(s).`,
        de: `Mit dem Hub verbunden: ${count} Gerät(e) gefunden.`,
        es: `Conectado al hub: ${count} dispositivo(s) encontrado(s).`,
      };
    } catch {
      return {
        en: 'Cannot reach the hub: check its address, port and the local API.',
        fr: "Hub injoignable : vérifiez son adresse, le port et l'API locale.",
        de: 'Hub nicht erreichbar: Adresse, Port und lokale API prüfen.',
        es: 'Hub inaccesible: revise su dirección, el puerto y la API local.',
      };
    }
  },
};
