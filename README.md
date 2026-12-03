# BigBirdScrcpy

Portable Web UI launcher for [scrcpy](https://github.com/Genymobile/scrcpy) on Windows.

## Repository Contents

- `web/` — Web control UI (`index.html`, `css/style.css`, `js/app.js`) for USB & wireless ADB connection, device selection, and launch options.

## Portable Windows Bundle

Download `BigBirdScrcpy-win64-portable.zip` from [Releases](https://github.com/zhang3c3c33c/BigBirdScrcpy/releases), extract it, and run `运行我.exe` to launch the local web UI.

The portable archive bundles `运行我.exe`, `web/`, and `core/` (`scrcpy`, `adb`, FFmpeg, SDL2, and libusb Windows binaries).

## Third-Party Notices

The portable bundle includes third-party open-source binaries (`scrcpy` under Apache-2.0, Android Platform Tools `adb`, FFmpeg, SDL2, and libusb), each governed by its respective license.

## License

The BigBirdScrcpy wrapper and `web/` UI are licensed under the [MIT License](LICENSE).