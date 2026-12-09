# Futurehome

Steuern Sie Ihren Futurehome-Hub aus Gladys: Lampen, Steckdosen, Dimmer, Sensoren, Zähler und den Hausmodus.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Futurehome** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Die Integration spricht mit dem Hub **in Ihrem Heimnetz** (lokale API, FIMP über MQTT): Gladys und der Hub müssen im selben Netzwerk sein.

1. Aktivieren Sie in der Futurehome-App die lokale API des Hubs.
2. Geben Sie im Tab **Konfiguration** die **Hub-Adresse** (IP oder Name), den **Port** (standardmäßig 1884) und, falls die App sie anzeigt, **Benutzername** und **Passwort** ein.
3. Speichern Sie und klicken Sie auf **Verbindung zum Hub testen**: Die Zahl der gefundenen Geräte wird angezeigt.
4. Öffnen Sie die Geräte-Erkennung: Die Geräte des Hubs werden aufgelistet, fügen Sie die gewünschten hinzu.

## Geräte

| Futurehome-Dienst | Gladys-Gerät                   |
| ----------------- | ------------------------------ |
| Binärschalter     | Schalter (an/aus)              |
| Dimmer            | Lampe (an/aus und Helligkeit)  |
| Temperatur        | Temperatursensor               |
| Feuchtigkeit      | Feuchtigkeitssensor            |
| Helligkeit        | Lichtsensor                    |
| Präsenz           | Bewegungsmelder                |
| Kontakt           | Öffnungssensor                 |
| Stromzähler       | Leistung (W) und Energie (kWh) |
| Batterie          | Batteriestand                  |

Der Hub sendet die Zustände in Echtzeit: Es gibt keine regelmäßige Abfrage. Geräte, deren Dienste nicht in der Tabelle stehen, werden nicht angeboten.

## Szenen und Dashboards

**Auslöser**

- **Bewegung erkannt**: Ein Präsenzsensor erkennt eine Bewegung (Filter: Sensor).
- **Hausmodus geändert**: Der Modus wechselt zwischen Zuhause, Abwesend, Schlafen und Urlaub (Filter: Modus; Variable `mode`).
- **Alarm ausgelöst**: Ein Gerät löst einen Alarm aus, z. B. Rauch oder Wasser (Filter: Gerät; Variablen `device`, `alarm`, `event`).

**Aktionen**

- **Hausmodus ändern**: schaltet den Futurehome-Modus um (Ausgabe `mode`).
- **Hub-Geräte aktualisieren**: liest das Inventar des Hubs nach dem Koppeln erneut (Ausgabe `devices`).

**Widget**: _Futurehome-Hub_ zeigt die Verbindung, den Hausmodus, die Zahl der Geräte und je Modus eine Schaltfläche zum Wechseln.

## Hilfe

Ist der Hub nicht erreichbar, prüfen Sie, ob die lokale API aktiv ist, sowie Adresse und Port, und ob Gladys den Hub erreicht (gleiches Netzwerk, keine Firewall). Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-futurehome/issues).

Diese Integration ist nicht mit Futurehome verbunden. Sie basiert auf der öffentlichen FIMP-Dokumentation und Community-Projekten: Melden Sie Geräte, die sich anders verhalten.
