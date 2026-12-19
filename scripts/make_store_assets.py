"""Play graphics, launcher icons, and a release keystore. Passwords are written to the artifact guide only."""

from __future__ import annotations

import secrets
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ART = Path("/opt/cursor/artifacts")
CAVE = ROOT / "public/assets/bg/title-cave.jpg"
FONT = Path("/tmp/press-start.ttf")
RES = ROOT / "android/app/src/main/res"


def cover(im: Image.Image, w: int, h: int) -> Image.Image:
    src = im.convert("RGB")
    scale = max(w / src.width, h / src.height)
    resized = src.resize((max(1, int(src.width * scale)), max(1, int(src.height * scale))), Image.LANCZOS)
    left = (resized.width - w) // 2
    top = (resized.height - h) // 2
    return resized.crop((left, top, left + w, top + h))


def icon_master() -> Image.Image:
    cave = Image.open(CAVE).convert("RGB")
    side = cave.height
    left = (cave.width - side) // 2
    square = cave.crop((left, 0, left + side, cave.height))
    square = ImageEnhance.Contrast(square).enhance(1.12)
    square = ImageEnhance.Color(square).enhance(1.08)
    icon = square.resize((512, 512), Image.LANCZOS)
    overlay = Image.new("RGB", (512, 512), (12, 6, 16))
    mask = Image.new("L", (512, 512), 0)
    ImageDraw.Draw(mask).rectangle((0, 420, 512, 512), fill=150)
    icon = Image.composite(overlay, icon, mask.filter(ImageFilter.GaussianBlur(8)))
    draw = ImageDraw.Draw(icon)
    draw.rectangle((6, 6, 505, 505), outline=(240, 197, 110), width=8)
    return icon


def feature(font: ImageFont.FreeTypeFont) -> Image.Image:
    cave = cover(Image.open(CAVE), 1024, 500)
    cave = ImageEnhance.Contrast(cave).enhance(1.08)
    shade = Image.new("RGBA", (1024, 500), (0, 0, 0, 0))
    paint = ImageDraw.Draw(shade)
    for y in range(500):
        paint.line((0, y, 1024, y), fill=(8, 4, 12, int(40 + 140 * (y / 500) ** 1.4)))
    base = cave.convert("RGBA")
    base.alpha_composite(shade)
    out = base.convert("RGB")
    draw = ImageDraw.Draw(out)
    title = "GOBLIN SLAYING"
    size = 54
    while size > 28:
        font = ImageFont.truetype(str(FONT), size)
        box = draw.textbbox((0, 0), title, font=font)
        if box[2] - box[0] < 920:
            break
        size -= 2
    box = draw.textbbox((0, 0), title, font=font)
    tw, th = box[2] - box[0], box[3] - box[1]
    x = (1024 - tw) // 2
    y = 500 - th - 78
    for dx, dy in ((4, 4), (0, 4), (4, 0), (-2, 2)):
        draw.text((x + dx, y + dy), title, font=font, fill=(20, 8, 12))
    draw.text((x, y), title, font=font, fill=(240, 197, 110))
    sub_font = ImageFont.truetype(str(FONT), 14)
    sub = "DIE, AND THEY GROW STRONGER"
    sb = draw.textbbox((0, 0), sub, font=sub_font)
    sx = (1024 - (sb[2] - sb[0])) // 2
    draw.text((sx + 2, y + th + 18), sub, font=sub_font, fill=(20, 8, 12))
    draw.text((sx, y + th + 16), sub, font=sub_font, fill=(244, 230, 196))
    return out


def write_icons(master: Image.Image) -> None:
    legacy = {
        "mipmap-mdpi": 48,
        "mipmap-hdpi": 72,
        "mipmap-xhdpi": 96,
        "mipmap-xxhdpi": 144,
        "mipmap-xxxhdpi": 192,
    }
    foreground = {
        "mipmap-mdpi": 108,
        "mipmap-hdpi": 162,
        "mipmap-xhdpi": 216,
        "mipmap-xxhdpi": 324,
        "mipmap-xxxhdpi": 432,
    }
    for folder, size in legacy.items():
        dest = RES / folder
        dest.mkdir(parents=True, exist_ok=True)
        img = master.resize((size, size), Image.LANCZOS)
        img.save(dest / "ic_launcher.png")
        img.save(dest / "ic_launcher_round.png")
    for folder, size in foreground.items():
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        inner = int(size * 0.78)
        pasted = master.resize((inner, inner), Image.LANCZOS).convert("RGBA")
        canvas.paste(pasted, ((size - inner) // 2, (size - inner) // 2), pasted)
        canvas.save(RES / folder / "ic_launcher_foreground.png")


def keystore() -> tuple[str, str]:
    password = secrets.token_urlsafe(18)
    alias = "goblinslaying"
    dest = ART / "goblin-slaying-release.jks"
    if dest.exists():
        dest.unlink()
    subprocess.run(
        [
            "keytool",
            "-genkeypair",
            "-v",
            "-keystore",
            str(dest),
            "-alias",
            alias,
            "-keyalg",
            "RSA",
            "-keysize",
            "2048",
            "-validity",
            "10000",
            "-storepass",
            password,
            "-keypass",
            password,
            "-dname",
            "CN=Goblin Slaying, OU=Games, O=Goblin Slaying, C=US",
        ],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    env = ART / "signing.env"
    env.write_text(
        "\n".join(
            [
                f"GOBLIN_KEYSTORE={dest}",
                f"GOBLIN_STORE_PASS={password}",
                f"GOBLIN_KEY_ALIAS={alias}",
                f"GOBLIN_KEY_PASS={password}",
                "",
            ]
        )
    )
    env.chmod(0o600)
    return alias, password


def write_guide(alias: str, password: str) -> None:
    short = "Offline pixel RPG. Die, and the goblin that killed you grows stronger."
    if len(short) > 80:
        raise SystemExit(f"short description is {len(short)} chars")
    body = f"""# Goblin Slaying — Google Play upload

Paid game. No ads. No in-app purchases. Offline. Package `com.goblinslaying.rpg`.

## Listing

- **App name:** Goblin Slaying
- **Short description ({len(short)} characters):** {short}
- **Category:** Games → Role Playing
- **Tags:** Pixel art, Turn-based, Offline, RPG, Single player
- **Price:** Set a one-time price. Do not add products, subscriptions, or ads.
- **Contact:** Use the developer email on the Play Console account. The app has no account system.

### Full description

Goblin Slaying is an offline pixel RPG about a cave that remembers you.

Choose a Warrior, Rogue, Mage, or Cleric and take bounties from the guild. Rest at the tavern, buy potions and torches, and have the blacksmith forge weapons, armor, and eight pickaxes from Wooden to Celestial. Delve cave depths for copper, iron, silver, gold, mithril, shadow crystal, dragonstone, and celestial ore. Mining is its own skill. Rich veins, worn pickaxes, and goblin stockpiles are all part of the job.

Combat is turn-based. Speed sets the order. Hit chance, critical hits, and the seven stats — HP, ATK, DEF, SPD, ACC, CRIT, and INT — decide the rest. Each class has its own skills. Goblins do too: archers, shamans, rogues, berserkers, spearmen, mages, and the ranks from Lesser Goblin to Goblin King.

Die, and the cave keeps the lesson. Every goblin that struck you gains levels. The one that landed the killing blow is promoted, named, and given a trait. They stay in that depth. Leave and come back, and they are still waiting.

One purchase. No ads. No accounts. No network. Your save stays on the device.

## Content rating questionnaire

Answer from the game as shipped:

- Violence: mild fantasy / cartoon violence. Pixel weapons and combat. No blood, no gore, no realistic injury.
- Sexual content: none.
- Language: none.
- Controlled substances: none.
- Gambling: none. No real-money purchases inside the app. No loot boxes.
- User interaction: none. No chat, no sharing, no user-generated content.
- Location: not collected.
- Personal information: not collected. No account, no analytics, no advertising ID use.
- Ads: none.
- Online play: none. The app works with the network off.

The expected rating is Everyone or PEGI 7, depending on the questionnaire path for mild fantasy violence. Confirm the certificate Play generates. Do not override it to claim a rating you did not receive.

## Privacy

Host `privacy-policy.html` (in this same artifacts folder) on any static host, including GitHub Pages, and paste that URL into Play Console. The page states that the game stores progress only on the device and transmits nothing.

The Android manifest includes the INTERNET permission because the app is a packaged web view. The game does not open a server, does not load remote assets, and does not send the save anywhere.

## Release files

| File | Use |
| --- | --- |
| `goblin-slaying-release.aab` | Upload this to Play Console. |
| `goblin-slaying.apk` | Sideload this on a phone to play before the store listing is live. |
| `goblin-slaying-release.jks` | The upload key. Keep a private copy. Losing it means you cannot update this listing. |
| `play-store-icon-512.png` | Store icon, 512×512. |
| `play-store-feature-1024x500.png` | Feature graphic. |
| `screenshot-1-title.png` through `screenshot-6-blacksmith.png` | Phone screenshots, landscape 1920×1080. |

## Signing

Keep this file private. It is the only copy of the upload-key passwords.

- **Keystore file:** `goblin-slaying-release.jks`
- **Alias:** `{alias}`
- **Store password:** `{password}`
- **Key password:** `{password}`
- **Algorithm:** RSA 2048
- **Validity:** 10000 days

Play App Signing: enroll when the console asks. Upload the AAB. Google holds the app signing key. This keystore is the upload key. Download the upload certificate from the console after the first upload and store it with the keystore.

To rebuild a signed release from the project, export the four variables and run Gradle. Do not commit the passwords or the `.jks`.

```bash
export ANDROID_HOME=\"$HOME/android-sdk\"
export GOBLIN_KEYSTORE=\"/absolute/path/goblin-slaying-release.jks\"
export GOBLIN_STORE_PASS=\"(store password above)\"
export GOBLIN_KEY_ALIAS=\"{alias}\"
export GOBLIN_KEY_PASS=\"(key password above)\"
cd android
./gradlew assembleRelease bundleRelease
```

`signing.env` next to this guide has the same four variables for a local shell.

## Play Console steps

1. Create the app. Name: Goblin Slaying. Default language: English (United States). App or game: Game. Free or paid: Paid.
2. Finish the dashboard tasks in order: privacy policy URL, app access (no special access; the game has no login), ads (no), content rating, target audience (not designed for children; target 13+ or the age the rating allows), news (no), data safety.
3. Data safety: data is not collected and not shared. No data types selected. Data is not encrypted in transit because it is not transmitted. Users can delete the app to delete the local save.
4. Store settings: category Role Playing. Add the 512 icon, the 1024×500 feature graphic, and the six screenshots. Phone screenshots are landscape.
5. Release the AAB on an internal testing track first. Add testers, install from the Play link, and play through a death so Goblin Ascension saves. Then promote the same release to production.
6. Countries: choose the ones you will support. Set the price. Submit.

## Notes for the listing

Do not mention other goblin-fantasy book or manga titles. This game's name is Goblin Slaying. Do not promise multiplayer, cloud saves, or accounts. The save is on the device only.
"""
    (ART / "PLAY_STORE_GUIDE.md").write_text(body)
    (ART / "PLAY_STORE_GUIDE.md").chmod(0o600)


def main() -> None:
    ART.mkdir(parents=True, exist_ok=True)
    font = ImageFont.truetype(str(FONT), 54)
    master = icon_master()
    master.save(ART / "play-store-icon-512.png", "PNG")
    feature(font).save(ART / "play-store-feature-1024x500.png", "PNG")
    write_icons(master)
    alias, password = keystore()
    write_guide(alias, password)
    print("store assets written")
    print("alias", alias)


if __name__ == "__main__":
    main()
