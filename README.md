# Horizon — Android TV home screen with prayer times & athan

A calm, lightweight home screen (launcher) for **Android TV / Google TV**. It replaces your TV's
home with a live wallpaper that follows the real sun and moon, your apps in a clean row, the
five daily prayer times, and a **full athan that plays at every prayer**, even while you're
watching something else.

![Horizon at night](docs/screenshots/home-night.jpg)

**[⬇ Download the latest APK](https://github.com/youssefenafour123-art/horizon-tv-launcher/releases/latest/download/Horizon.apk)** · 10 MB · Android 7.0+ · no ads, no tracking, no account

---

## What you get

| | |
|---|---|
| **Horizon Places** | Seven places in Morocco made for Horizon in Blender: Sahara, Aït Benhaddou, the Koutoubia, Fès, Chefchaouen, Essaouira and an Atlas lake. Each is lit for morning, day, sunset, dusk and night under the live sky, with drifting clouds, a little smoke and birds. Settings → Wallpaper → Category also has simple live scenes, and your own AI paintings if you add some with the prompts in [wallpapers/ai/PROMPTS.md](wallpapers/ai/PROMPTS.md). |
| **Live wallpaper that follows the sky** | Painted scenes (Sahara, Atlas lake, Essaouira coast, rolling hills, medina) whose sky is calculated from the real position of the sun and moon where you live: before dawn, sunrise, midday, afternoon, golden hour, sunset, dusk and night, with stars, the Milky Way, the moon in its real phase, clouds and birds. |
| **Prayer times, offline** | Calculated on the TV itself (no internet needed after your city is known). Methods: Morocco (Habous), Muslim World League, Umm al-Qura, Egyptian, Gulf, Karachi, ISNA, Algeria, Tunisia, Turkey (Diyanet), France (UOIF). Standard or Hanafi Asr. Picked automatically from your country. |
| **Your mosque's timetable** | Optional: use the exact times of your mosque from [Mawaqit](https://mawaqit.net) instead of calculating them. Set it once with `adb shell am start -n com.horizon.tvlauncher/com.horizon.launcher.MainActivity --es mosque <slug>` (the slug is the end of the mosque's Mawaqit address, e.g. `bischheim` for mawaqit.net/fr/m/bischheim). The yearly timetable is saved on the TV and refreshed daily; switch between the mosque and calculated times in Settings → Prayer times → Timetable. Mawaqit changed its page around the end of 2026, so new downloads may not work; the calculated "Mosque timetable (16°)" method plus the Isha "not before" setting is the alternative. |
| **Full athan at each prayer** | Uses Android's alarm system, so it plays even inside Netflix or YouTube, survives reboots, pauses what's playing, and shows a full-screen athan card. Any remote button stops it. It only plays while the TV is on: a TV in standby stays off and silent. Each prayer can be switched on or off separately, and the volume is adjustable. |
| **Your real apps** | Every installed app, redrawn as one matching set: its own logo on a deep card in its own color, so no more glaring white banners. On TCL TVs the maker's own apps share one **TV tools** card. The selected app gets a glowing edge in its own color. **Hold OK on an app to move it**: ◀ ▶ to move, ▲ to put it first. |
| **Make it yours** | 7 font styles, clock size and weight, an accent color that can follow the sky, 12/24-hour clock, five scenes, live or still wallpaper, dim level, and a Quran verse that changes through the day. |
| **Matches of the day** | Today's football on the home screen: LaLiga, Premier League, Serie A, Ligue 1, Botola Pro, Champions League, Europa League, Conference League, and national teams (World Cup, EURO, Nations League, AFCON, Copa América, their qualifiers and friendlies). Short club codes with crests, live minute and score. Real Madrid and Morocco come first on days they play. Select the card for the full list, day by day. |
| **Formula 1 on race weekends** | An F1 tab appears on the matches card from the day before practice until the race is over: every session (practice, sprint, qualifying, race) in your local time, the live lap, and each session's top three. ◀ ▶ switches tabs. |
| **Hijri date** | Umm al-Qura calendar, with a ±2-day adjustment for local moon sighting. |
| **Ambient mode** | After a quiet minute the interface fades and only the sky and the clock remain. After a while in ambient mode (30 min by default; Settings → Home screen → TV off after ambient mode) the TV goes to standby by itself. |

## Screenshots

All screenshots come from a real TCL Google TV (1080p). The apps shown are simply the ones installed on that TV; Horizon shows whatever *you* have installed.

**The same screen through the day** (the wallpaper follows the real sun):

| Before dawn | Sunrise |
|---|---|
| ![Before dawn](docs/screenshots/before-dawn.jpg) | ![Sunrise](docs/screenshots/sunrise.jpg) |
| **Midday** | **Afternoon** |
| ![Midday](docs/screenshots/midday.jpg) | ![Afternoon](docs/screenshots/afternoon.jpg) |
| **Sunset** | **Night** |
| ![Sunset](docs/screenshots/sunset.jpg) | ![Night](docs/screenshots/home-night.jpg) |

**Matches of the day**, with live scores (select the card for every game, day by day):

![Matches of the day](docs/screenshots/matches.jpg)

**Your apps**, with their own banners. The selected app glows in its own color, and you can hold OK to reorder:

![Apps row](docs/screenshots/apps-focus.jpg)

**Athan screen**, shown at prayer time over whatever is playing:

![Athan](docs/screenshots/athan.jpg)

**Settings**, with every change previewed live behind the panel:

![Settings](docs/screenshots/settings.jpg)

> The "Time-lapse" pill at the top of some screenshots is the built-in preview that plays a whole day in one minute. It isn't shown normally.

---

## Install

You need a computer on the same Wi-Fi as the TV, plus Google's free **adb** tool ([platform-tools](https://developer.android.com/tools/releases/platform-tools)).

1. **On the TV**: Settings → System → About → click **Android TV OS build** 7 times. Then in Settings → System → **Developer options**, turn on **USB debugging** (and **Wireless/Network debugging** if listed). Note the TV's IP address (Settings → Network).
2. **On the computer**:
   ```bash
   adb connect 192.168.1.40:5555        # your TV's IP; accept the prompt on the TV
   adb install Horizon.apk
   ```
3. Open **Horizon** from the TV's app list. On first launch, allow location if asked (used only to pick your city; you can also choose a city by hand).

You can also sideload it with a USB stick or the *Downloader* app. This link always gives the newest version:

```
https://github.com/youssefenafour123-art/horizon-tv-launcher/releases/latest/download/Horizon.apk
```

**Updates (from 1.12 on):** Horizon checks for a new version when it starts and when the TV comes back on. When there is one, an **Update** button appears at the top of the home screen: select it, then *Update* and *Open* on Android's screens. The first time, Android asks you to allow Horizon to install apps (find Horizon in the list and switch it on). Settings → Home screen → **Horizon version** shows your version and checks again. Your settings are kept.

### Coming from 1.12 or earlier

Version 1.13 has a new signing key, so Android installs it as a **separate app** next to the old one. Do this once; later updates are normal again:

1. Install 1.13 and open it. Set your city, app order and other settings again: they don't carry over.
2. Make the new Horizon your home screen (next section) and press Home to check.
3. Only then uninstall the old Horizon (1.12), or both will play the athan. If Google TV's own home is switched off, never uninstall the old one first: the TV would have no home screen.

```bash
adb uninstall com.horizon.launcher     # the old one; the new one is com.horizon.tvlauncher
```

### Make Horizon your home screen

Press **Home** on the remote. If the TV asks which home app to use, choose **Horizon → Always**. Done.

**Google TV doesn't ask**: it keeps its own home on the Home button. To switch it off *for your user only* (nothing is deleted, and it's fully reversible):

```bash
adb shell cmd package set-home-activity --user 0 com.horizon.tvlauncher/com.horizon.launcher.MainActivity
adb shell pm disable-user --user 0 com.google.android.apps.tv.launcherx
adb shell pm disable-user --user 0 com.google.android.tungsten.setupwraith
```

`setupwraith` is Google's setup/recovery screen; if it stays on, it takes over the Home button.

**To go back** to the original Google TV home at any time:

```bash
adb shell pm enable com.google.android.apps.tv.launcherx
adb shell pm enable com.google.android.tungsten.setupwraith
```

A factory reset also restores everything.

### Optional: show the athan over other apps

Sound always plays. To also see the athan card while another app is open, go to Horizon → Settings → Home screen → **Athan over other apps** and allow it (or run `adb shell appops set com.horizon.tvlauncher SYSTEM_ALERT_WINDOW allow`).

---

## Using it

| Remote | What it does |
|---|---|
| ◀ ▶ ▲ ▼ | Move around |
| OK | Open the app |
| Hold OK on an app | Move mode: ◀ ▶ moves it, ▲ puts it first, OK or Back drops it |
| Back | Close a panel; on the home screen, go straight to ambient mode (any key wakes it) |
| Home | Return to Horizon and jump to the first app |
| ⚙ (top right) or the **Settings** card | Settings |
| **TV settings** (top right) | Android TV's own settings: picture, sound, network, accounts |
| **Update** (top right, only when there is one) | Download and install the newest Horizon |
| Cast icon (top right) | Screen mirroring: how to cast from a phone or PC, and the TV's receivers |

**Settings sections**

- **Appearance**: font style (Modern, Elegant, Editorial, Rounded, Minimal, Tech, Bold), clock size and weight, accent color, 12/24-hour, seconds
- **Wallpaper**: scene, mode (Live · Still · My photos), dim, parallax, "Preview a full day"
- **Home screen**: greeting, verse, how often the verse changes, TV tools in one card, prayer timeline, ambient mode delay, TV off after ambient mode, reset app order, athan over other apps, Android TV settings, Horizon version
- **Screen mirroring**: this TV's name and network, Google Cast / AirPlay / Miracast status and settings, and how to cast from Windows, Android, iPhone or Mac
- **Matches**: show the card, each league, national teams, Formula 1, and Real Madrid / Morocco on or off
- **Prayer times**: location (automatic or a list of cities), calculation method, Asr, Hijri date ±days
- **Athan**: on/off, volume, on/off per prayer, test

**Your own photo wallpapers**: put `dawn.jpg`, `sunrise.jpg`, `morning.jpg`, `noon.jpg`, `afternoon.jpg`, `golden.jpg`, `sunset.jpg`, `dusk.jpg`, `night.jpg` in `wallpapers/` before building, then choose *Wallpaper → Mode → My photos*. Ready-made AI prompts are in [wallpapers/PROMPTS.md](wallpapers/PROMPTS.md).

---

## Privacy & permissions

Horizon has **no analytics, no ads, no account and no server of its own**. The only network requests it makes:

- **Your approximate location**, once, to find your city: from the TV's location if available, otherwise from your IP address via [ipwho.is](https://ipwho.is) (fallback [ipapi.co](https://ipapi.co)). It's stored only on the TV. Choosing a city by hand stops this.
- **Fonts** from Google Fonts (cached after the first load).
- **Mosque timetable** (only if you chose a mosque): the mosque's public Mawaqit page, about twice a day.
- **Football scores**: [ESPN](https://www.espn.com)'s public scoreboard and [TheSportsDB](https://www.thesportsdb.com) (Botola Pro). Only competition and date are sent; nothing about you. Turn the card off in Settings → Matches and these stop.

| Permission | Why |
|---|---|
| Internet, network state | Location lookup, fonts and football scores above |
| Approximate location | Prayer times for where you are |
| Query all packages | A launcher must list your installed apps |
| Exact alarms, boot completed, wake lock | Play the athan on time, even after a restart |
| Foreground service (media), notifications, full-screen intent | Play the athan over other apps and show its card |
| Foreground service (special use) | Keeps the home screen loaded while the TV is in standby, so it appears instantly at power-on (a silent "Home screen ready" notification) |
| Display over other apps (optional) | Show the athan card while another app is open |

---

## Debloat tool (optional, Windows)

[`tools/debloat.ps1`](tools/debloat.ps1) connects to your TV over Wi-Fi and lists preinstalled bloat it recognizes (Google extras, Xiaomi, TCL, Sony, Hisense, Philips…) so **you** choose what to remove. Details:

- It only removes apps *for the TV user* (`pm uninstall --user 0`), never from the system, and logs everything. Running it again and choosing **Restore** brings it all back.
- Core parts (settings, Play Services, Bluetooth, keyboard, Chromecast, voice) are protected and never touched.
- It keeps the stock home screen until Horizon is installed.

```powershell
powershell -ExecutionPolicy Bypass -File tools\debloat.ps1
```

Use it at your own risk and only remove things you recognize.

---

## Build from source

Requirements: JDK 17+ and the Android SDK (API 36). Android Studio includes both.

```bash
cd android
./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```

The release build is signed with the local debug key so it can be sideloaded straight away. For distribution, sign it with your own key.

**Try the interface in a browser**, with no TV needed (keyboard arrows act as the remote; `T` time-lapses a day, `A` tests the athan, `S` opens settings):

```bash
python -m http.server 5180
# open http://localhost:5180/horizon/
```

In the browser the app row shows sample apps (logos from [Simple Icons](https://simpleicons.org)); on a TV it shows your real installed apps.

### How it's built

```
horizon/index.html     the home screen (layout and styles)
shared/
  sky.js               live wallpaper: real sun/moon position, palettes, scenes, clouds, stars
  prayer.js            prayer time engine (PrayTimes algorithm, runs offline)
  launcher.js          clock, location, Hijri, apps, verses, scheduling bridge
  look.js              fonts, accent, clock size, appearance toggles
  remote.js            D-pad focus engine (spatial navigation, hold-OK, ambient mode)
  settings.js          the settings panel
  matches.js           matches of the day (ESPN + TheSportsDB)
  athan.js             athan overlay for the browser preview
android/               tiny native shell (no libraries, ~25 KB of code)
  MainActivity         home screen WebView, serves the UI from inside the APK
  Apps                 installed apps, real banners/icons, brand colors, launching
  Banner               redraws every app's banner as one matching set of cards
  AthanScheduler       arms the next athan as an exact system alarm
  AthanService/Activity  plays the athan (pauses other media) and shows the athan card
  BootReceiver         re-arms alarms after reboot / time change
tools/debloat.ps1      optional TV debloat helper
```

The interface is HTML/CSS/JS, bundled inside the APK and served locally (it works offline). The native side handles everything a web page can't do: being the Home screen, listing and launching apps, and athan alarms.

**Debugging on a TV**: `adb logcat -s Horizon` shows the page's console. Pressing **P** on a keyboard runs a 5-second smoothness probe and logs the frame rate.

---

## Credits

- **Athan recording**: *Omar Hisham Al Arabi*, included as `assets/athan.mp3`. All rights to the recording belong to its owner; it isn't covered by this project's license. If you're the rights holder and want it removed, please open an issue.
- Prayer time calculation based on the [PrayTimes.org](http://praytimes.org) algorithm.
- Fonts from [Google Fonts](https://fonts.google.com) (Outfit, Plus Jakarta Sans, Instrument Serif, Fraunces, Figtree, Readex Pro, Geist, Space Grotesk, Bricolage Grotesque, Noto Kufi Arabic, Amiri, Noto Naskh Arabic, IBM Plex Sans Arabic, Cairo).

App names and logos belong to their respective owners. Horizon isn't affiliated with Google, TCL or any app shown.

### Painting credits

Earlier versions of Horizon showed the paintings in `wallpapers/paintings/`; they are no longer part of the app. They are in the public domain. The images come from [Wikimedia Commons](https://commons.wikimedia.org) (and the museums credited there), cropped to 16:9 and resized to 2560×1440.

**Morning light**

- *Morning Prayer in the Desert*, Henrik Ankarcrona, 1892: [Morning Prayer in the Desert by Henric Ankarcrona (1892).jpg](https://commons.wikimedia.org/wiki/File:Morning_Prayer_in_the_Desert_by_Henric_Ankarcrona_(1892).jpg)
- *View of Tangier from the Shore*, Eugène Delacroix: [Eugène Delacroix - Vue de Tanger à partir du bord de la mer.jpg](https://commons.wikimedia.org/wiki/File:Eug%C3%A8ne_Delacroix_-_Vue_de_Tanger_%C3%A0_partir_du_bord_de_la_mer.jpg)
- *Market in Fez*, Félix Ziem: [Félix Ziem - Marché à Fez - PPP204 - Musée des Beaux-Arts de la ville de Paris.jpg](https://commons.wikimedia.org/wiki/File:F%C3%A9lix_Ziem_-_March%C3%A9_%C3%A0_Fez_-_PPP204_-_Mus%C3%A9e_des_Beaux-Arts_de_la_ville_de_Paris.jpg)
- *Morocco*, Elizabeth Murray, 1849: [Elizabeth Murray, Marruecos (1849).jpg](https://commons.wikimedia.org/wiki/File:Elizabeth_Murray,_Marruecos_(1849).jpg)
- *Camp near Marrakech*, Théo van Rysselberghe: [Théo van Rysselberghe - Tent camp or horse market near Marrakech.jpg](https://commons.wikimedia.org/wiki/File:Th%C3%A9o_van_Rysselberghe_-_Tent_camp_or_horse_market_near_Marrakech.jpg)

**Midday**

- *The Red Gate, Rabat*, Edwin Lord Weeks: [Rabat (The Red Gate) by Edwin Lord Weeks.jpg](https://commons.wikimedia.org/wiki/File:Rabat_(The_Red_Gate)_by_Edwin_Lord_Weeks.jpg)
- *Moorish Buildings in Sunlight*, John Singer Sargent: [Moorish Buildings in Sunlight MET ap50.130.9.jpg](https://commons.wikimedia.org/wiki/File:Moorish_Buildings_in_Sunlight_MET_ap50.130.9.jpg)
- *Moorish Buildings on a Cloudy Day*, John Singer Sargent: [Moorish Buildings on a Cloudy Day MET ap50.130.7.jpg](https://commons.wikimedia.org/wiki/File:Moorish_Buildings_on_a_Cloudy_Day_MET_ap50.130.7.jpg)
- *Courtyard, Tetuan*, John Singer Sargent: [Courtyard, Tetuan, Morocco MET ap50.130.6.jpg](https://commons.wikimedia.org/wiki/File:Courtyard,_Tetuan,_Morocco_MET_ap50.130.6.jpg)
- *White Walls in Sunlight*, John Singer Sargent: [White Walls in Sunlight, Morocco MET ap50.130.4.jpg](https://commons.wikimedia.org/wiki/File:White_Walls_in_Sunlight,_Morocco_MET_ap50.130.4.jpg)
- *Beach Scene, Tangier*, James Wilson Morrice: [James Wilson Morrice - Beach Scene, Tangier - Google Art Project.jpg](https://commons.wikimedia.org/wiki/File:James_Wilson_Morrice_-_Beach_Scene,_Tangier_-_Google_Art_Project.jpg)
- *The Port of Rabat*, Albert Marquet: [Albert Marquet, Le port de Rabat.jpg](https://commons.wikimedia.org/wiki/File:Albert_Marquet,_Le_port_de_Rabat.jpg)
- *The Kasbah of Tangier*, unknown painter: [Une vue de la Kasbah de Tanger, Maroc.jpg](https://commons.wikimedia.org/wiki/File:Une_vue_de_la_Kasbah_de_Tanger,_Maroc.jpg)
- *Market in Tangier*, Enrique Simonet, 1913: [Enrique Simonet - Mercado de Tanger 1913.jpg](https://commons.wikimedia.org/wiki/File:Enrique_Simonet_-_Mercado_de_Tanger_1913.jpg)
- *Moroccan Scene*, Louis Comfort Tiffany: [Louis Comfort Tiffany - Moroccan Scene - 2013.23 - Cleveland Museum of Art.jpg](https://commons.wikimedia.org/wiki/File:Louis_Comfort_Tiffany_-_Moroccan_Scene_-_2013.23_-_Cleveland_Museum_of_Art.jpg)
- *Landing Stage, Morocco*, Lucien Simon: [501 Lucien Simon Embarcadère au Maroc.jpg](https://commons.wikimedia.org/wiki/File:501_Lucien_Simon_Embarcad%C3%A8re_au_Maroc.jpg)
- *Camp in Morocco*, Théo van Rysselberghe: [Théo van Rysselberghe, Campement au Maroc, sd.jpg](https://commons.wikimedia.org/wiki/File:Th%C3%A9o_van_Rysselberghe,_Campement_au_Maroc,_sd.jpg)

**Evening (also shown moonlit at night)**

- *The Casbah, Tangier*, Marcus Waterman: [Marcus Waterman The Casbah, Tangier.jpg](https://commons.wikimedia.org/wiki/File:Marcus_Waterman_The_Casbah,_Tangier.jpg)
- *Camels beside a Cistern*, Edwin Lord Weeks: [Edwin Lord Weeks - Camels beside a cistern.jpg](https://commons.wikimedia.org/wiki/File:Edwin_Lord_Weeks_-_Camels_beside_a_cistern.jpg)
- *View of Tangier*, Eugène Delacroix: [Eugène Delacroix - Vue de Tanger.jpg](https://commons.wikimedia.org/wiki/File:Eug%C3%A8ne_Delacroix_-_Vue_de_Tanger.jpg)
- *Market of Tangier*, Frank Buchser, 1880: [Frank Buchser Markt von Tanger 1880.jpg](https://commons.wikimedia.org/wiki/File:Frank_Buchser_Markt_von_Tanger_1880.jpg)

## License

Source code: [MIT](LICENSE). The athan recording is excluded (see Credits).
