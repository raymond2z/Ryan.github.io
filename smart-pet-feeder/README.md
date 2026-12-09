# P5 Smart Pet Feeder

用 3D 模型觀察旋轉杯如何把飼料送進碗。網頁支援剖面、拆解、逐階段檢視和手動播放，也可以用 micro:bit V2 和 Jacdac 按鍵觸發餵食。

## 開始使用

1. 將 Jacdac keypad、RGB ring 和 Jacdac Servo 模組接到 micro:bit V2 的 Jacdac 轉接板。舵機使用可定位的角度型號。
2. 將 [micro:bit 韌體](firmware/smart-pet-feeder.hex) 複製到 `MICROBIT` 磁碟。這份 HEX 也可以匯入 MakeCode 以檢視和編輯程式。
3. 以支援 Web Bluetooth 和 WebGL 的桌面版 Chrome 或 Edge 開啟 [3D 餵食器](./)。網站部署環境使用 HTTPS。
4. 按 **Connect via Bluetooth**。根據 micro:bit LED 上捲動的五字母名稱選擇裝置，然後等待 **Bluetooth UART ready**。
5. 按 keypad 或 micro:bit 的 A 鍵。網頁播放一輪餵食，舵機跟著旋轉杯轉動及回位。動畫中的飼料全部落入碗後，RGB ring 會亮綠燈轉一圈。

如果電腦的 USB 連接埠受限，可在手機或平板開啟 [MakeCode 專案](https://makecode.microbit.org/S51236-52060-40132-79787)，並用官方 micro:bit App 透過藍牙傳送程式。請參考[官方傳送教學](https://www.microbit.org/get-started/user-guide/transfer-code-to-the-microbit/)。

## 通訊流程

| 方向 | UART 訊息 | 作用 |
| --- | --- | --- |
| micro:bit → 網頁 | `FEED\r\n` | 在可以播放時從頭啟動一輪餵食 |
| 網頁 → micro:bit | `SERVO <角度>\n` | 根據播放中的旋轉杯角度追蹤位置，將網頁的 0°–180° 映射到舵機的 15°–165° |
| 網頁 → micro:bit | `LANDED\n` | 動畫完成落料後觸發一次燈環 |

落料時點由 3D 動畫判定。拆解模式需要先切回剖面或外觀才能接受硬體餵食指令。網頁的藍牙面板會顯示目前連線的板名和最近收到的訊息。

MakeCode 專案同時使用 Jacdac、Jacdac Button、Jacdac LED、Jacdac Servo 和官方 Bluetooth 擴展。專案的 `pxt.json` 將 `yotta.config.microbit-dal.bluetooth.enabled` 設為 `1`，並啟用 `yotta.ignoreConflicts`。先空載測試，按機構行程在 MakeCode 調整 `servoHome` 和 `servoTip`，再裝上連桿。
