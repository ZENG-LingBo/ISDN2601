# Punch Pads (phone motion + laptop camera demo)

A tiny demo for the Freeze pitch: the laptop camera (MediaPipe Pose) finds where your fist is,
and the phone in your hand (DeviceMotion accelerometer) feels how hard you punch.
A pad only breaks when both agree. Touching a pad without punching does nothing,
and a punch away from the pad misses.

## Run (Windows, Android phone over USB)

1. Phone: Settings > About phone > tap Build number 7 times, then Developer options > USB debugging on.
   Plug in and tap **Allow** on the "Allow USB debugging?" popup.
2. Laptop, in this folder:
   ```powershell
   node server.js
   ```
3. Laptop, second terminal (sends the phone's localhost:8090 to the laptop over USB):
   ```powershell
   & "$env:USERPROFILE\Android\Sdk\platform-tools\adb.exe" reverse tcp:8090 tcp:8090
   ```
4. Phone: open Chrome at `http://localhost:8090/phone.html` and tap **Tap to start**.
   (Or from the laptop: `adb shell am start -a android.intent.action.VIEW -d http://localhost:8090/phone.html com.android.chrome`)
5. Laptop: open Chrome at `http://localhost:8090`, allow the camera, wait for "Ready", press **Start**.
   The top right dot turns green when the phone is connected.

It must be `localhost` on both sides: browsers only give camera and motion sensors to secure pages,
and `adb reverse` is what makes `localhost` on the phone reach the laptop.
Press `p` on the laptop to fake a punch without a phone. Body tracking loads from the internet.
Tune punch sensitivity with `THRESH` in `phone.html` (default 14 m/s²).
