# Futurehome

Pilotez votre hub Futurehome depuis Gladys : lampes, prises, variateurs, capteurs, compteurs et mode de la maison.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le magasin des intégrations externes.
2. Cherchez **Futurehome** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

L'intégration parle au hub **sur votre réseau local** (API locale, FIMP sur MQTT) : Gladys et le hub doivent être sur le même réseau.

1. Dans l'application Futurehome, activez l'API locale du hub.
2. Dans l'onglet **Configuration**, saisissez l'**adresse du hub** (IP ou nom), le **port** (1884 par défaut) et, si l'application en affiche, le **nom d'utilisateur** et le **mot de passe**.
3. Enregistrez, puis cliquez sur **Tester la connexion au hub** : le nombre d'appareils trouvés s'affiche.
4. Ouvrez la découverte des **appareils** : ceux du hub sont listés, ajoutez ceux que vous voulez.

## Appareils

| Service Futurehome   | Appareil Gladys                    |
| -------------------- | ---------------------------------- |
| Interrupteur binaire | Interrupteur (marche/arrêt)        |
| Variateur            | Lampe (marche/arrêt et luminosité) |
| Température          | Capteur de température             |
| Humidité             | Capteur d'humidité                 |
| Luminance            | Capteur de luminosité              |
| Présence             | Détecteur de mouvement             |
| Contact              | Capteur d'ouverture                |
| Compteur électrique  | Puissance (W) et énergie (kWh)     |
| Batterie             | Niveau de batterie                 |

Les états sont poussés par le hub en temps réel : il n'y a pas d'interrogation périodique. Les appareils dont les services ne figurent pas dans le tableau ne sont pas proposés.

## Scènes et tableaux de bord

**Déclencheurs**

- **Mouvement détecté** : un détecteur de présence voit un mouvement (filtre : détecteur).
- **Mode de la maison modifié** : le mode passe entre maison, absent, nuit et vacances (filtre : mode ; variable `mode`).
- **Alarme déclenchée** : un appareil lève une alarme (fumée, eau...) (filtre : appareil ; variables `device`, `alarm`, `event`).

**Actions**

- **Changer le mode de la maison** : change le mode Futurehome (sortie `mode`).
- **Rafraîchir les appareils du hub** : relit l'inventaire du hub, après un appairage (sortie `devices`).

**Widget** : _Hub Futurehome_ affiche la connexion, le mode de la maison, le nombre d'appareils, et un bouton par mode pour le changer.

## Aide

Si le hub est injoignable, vérifiez que l'API locale est activée, l'adresse et le port, et que Gladys atteint le hub (même réseau, pas de pare-feu). Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-futurehome/issues).

Cette intégration n'est pas affiliée à Futurehome. Elle est écrite d'après la documentation publique de FIMP et des projets communautaires : signalez tout appareil qui se comporte autrement.
