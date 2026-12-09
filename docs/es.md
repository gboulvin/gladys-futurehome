# Futurehome

Controle su hub Futurehome desde Gladys: luces, enchufes, reguladores, sensores, contadores y el modo de la casa.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Futurehome** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

La integración habla con el hub **en su red doméstica** (API local, FIMP sobre MQTT): Gladys y el hub deben estar en la misma red.

1. En la app Futurehome, active la API local del hub.
2. En la pestaña **Configuración**, introduzca la **dirección del hub** (IP o nombre), el **puerto** (1884 por defecto) y, si la app los muestra, el **usuario** y la **contraseña**.
3. Guarde y haga clic en **Probar la conexión con el hub**: se muestra el número de dispositivos encontrados.
4. Abra el descubrimiento de **dispositivos**: se listan los del hub, añada los que quiera.

## Dispositivos

| Servicio Futurehome | Dispositivo Gladys               |
| ------------------- | -------------------------------- |
| Interruptor binario | Interruptor (encendido/apagado)  |
| Regulador           | Luz (encendido/apagado y brillo) |
| Temperatura         | Sensor de temperatura            |
| Humedad             | Sensor de humedad                |
| Luminancia          | Sensor de luz                    |
| Presencia           | Sensor de movimiento             |
| Contacto            | Sensor de apertura               |
| Contador eléctrico  | Potencia (W) y energía (kWh)     |
| Batería             | Nivel de batería                 |

El hub envía los estados en tiempo real: no hay consultas periódicas. Los dispositivos cuyos servicios no figuran en la tabla no se ofrecen.

## Escenas y paneles

**Disparadores**

- **Movimiento detectado**: un sensor de presencia detecta un movimiento (filtro: sensor).
- **Modo de la casa cambiado**: el modo cambia entre en casa, fuera, dormir y vacaciones (filtro: modo; variable `mode`).
- **Alarma activada**: un dispositivo activa una alarma, como humo o agua (filtro: dispositivo; variables `device`, `alarm`, `event`).

**Acciones**

- **Cambiar el modo de la casa**: cambia el modo Futurehome (salida `mode`).
- **Actualizar los dispositivos del hub**: vuelve a leer el inventario del hub tras un emparejamiento (salida `devices`).

**Widget**: _Hub Futurehome_ muestra la conexión, el modo de la casa, el número de dispositivos y un botón por modo para cambiarlo.

## Ayuda

Si el hub no responde, compruebe que la API local está activada, la dirección y el puerto, y que Gladys llega al hub (misma red, sin cortafuegos). ¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-futurehome/issues).

Esta integración no está afiliada a Futurehome. Se ha escrito a partir de la documentación pública de FIMP y de proyectos de la comunidad: avise de cualquier dispositivo que se comporte de otra forma.
