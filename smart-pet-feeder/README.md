# Smart Pet Feeder

Explore how a rotating cup dispenses kibble into a bowl. The 3D model offers cutaway and exploded views, step-by-step inspection, and manual playback. You can also start a feeding cycle with a micro:bit V2 and a Jacdac keypad.

## Getting started

1. Connect the Jacdac keypad, RGB ring, and Jacdac Servo module to the micro:bit V2 Jacdac adapter. Use a positional servo.
2. Copy the [micro:bit firmware](firmware/smart-pet-feeder.hex) to the `MICROBIT` drive. You can also import the HEX file into MakeCode to view and edit the program.
3. Open the [3D feeder](https://raymond2z.github.io/Ryan.github.io/smart-pet-feeder/) in desktop Chrome or Edge with Web Bluetooth and WebGL support.
4. Click **Connect via Bluetooth**. Select the device whose five-letter name matches the one scrolling on the micro:bit display. Wait for **Bluetooth UART ready**.
5. Press the Jacdac keypad or the micro:bit A button. The website plays one feeding cycle while the servo follows the cup and returns to its starting position. Once the animated kibble has landed in the bowl, a green light travels once around the RGB ring.

If the computer's USB port is restricted, open the [MakeCode project](https://makecode.microbit.org/S51236-52060-40132-79787) on a phone or tablet and use the official micro:bit app to transfer the program over Bluetooth. Follow the [official transfer guide](https://www.microbit.org/get-started/user-guide/transfer-code-to-the-microbit/).

## Bluetooth messages

| Direction | UART message | Behavior |
| --- | --- | --- |
| micro:bit → browser | `FEED\r\n` | Starts a feeding cycle from the beginning when the model is ready. |
| Browser → micro:bit | `SERVO <angle>\n` | Tracks the animated cup angle. The firmware maps 0°–180° in the animation to 15°–165° on the servo. |
| Browser → micro:bit | `LANDED\n` | Triggers one RGB ring animation when the kibble lands in the bowl in the 3D model. |

To trigger a feeding cycle from the hardware, switch from the exploded view to **Cutaway** or **Shell**. The Bluetooth panel shows the connected board's name and the latest message received.

The MakeCode project uses Jacdac, Jacdac Button, Jacdac LED, Jacdac Servo, and the official Bluetooth extension. Its `pxt.json` sets `yotta.config.microbit-dal.bluetooth.enabled` to `1` and enables `yotta.ignoreConflicts`. Test the servo with the linkage detached. Adjust `servoHome` and `servoTip` in MakeCode to fit the mechanism's range before attaching the linkage.
