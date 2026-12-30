# Snek Arcade DX (iOS)

A retro-modern arcade snake game built with **TypeScript + Vite + Capacitor iOS**, ready to compile, sign, and upload to **TestFlight & the Apple App Store** from Windows using **Codemagic** (no Mac required).

- **App Name:** Snek Arcade DX
- **Bundle ID:** `com.bsbennett.snekarcadedx`
- **Features:** 5 looping arcade stages, warp portals, Dash turbo (+50% pts), wall-smashing Hyper Fever (3x pts), power-ups (Magnet, Slow-Mo, Trim), native iOS Haptics, XP/ranks, rotating missions, unlockable skins shop, trophies, and a 3-letter initials leaderboard.

---

## Ship to TestFlight & App Store from Windows (Step-by-Step)

### Step 1: Register the App in Apple Developer & App Store Connect
1. Go to [developer.apple.com/account/resources/identifiers/list](https://developer.apple.com/account/resources/identifiers/list), click **`+` → App IDs → App**, and register:
   - **Description:** `Snek Arcade DX`
   - **Bundle ID (Explicit):** `com.bsbennett.snekarcadedx`
2. Go to [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **Apps → `+` → New App**:
   - **Platform:** iOS
   - **Name:** `Snek Arcade DX`
   - **Bundle ID:** `com.bsbennett.snekarcadedx`
   - **SKU:** `snekarcadedx001`
3. In App Store Connect, go to **Users and Access → Integrations → App Store Connect API** and create an API key with **App Manager** (or **Admin**) access. Download the `.p8` file and note your **Issuer ID** and **Key ID**.

### Step 2: Connect Codemagic (Free Tier, Automatic Code Signing)
1. Sign in to [codemagic.io](https://codemagic.io) with your GitHub account and add the **`snek-arcade-dx`** repository.
2. In Codemagic, go to **Teams → Personal Account → Integrations → Developer Portal** (App Store Connect) and click **Connect**:
   - **App Store Connect API key name:** `snek_arcade_connect` *(must match `codemagic.yaml`)*
   - Upload your `.p8` key, and paste your **Issuer ID** and **Key ID**.
3. Open your `snek-arcade-dx` app in Codemagic and click **Start new build → `ios-testflight`**.
4. Codemagic automatically creates your iOS distribution certificate & provisioning profile, compiles the Xcode `.ipa` on an Apple Silicon Mac mini, and uploads it directly to **TestFlight**!

### Step 3: Play on Your iPhone via TestFlight
1. Install Apple's free **TestFlight** app on your iPhone.
2. In App Store Connect → **Snek Arcade DX → TestFlight → Internal Testing**, add yourself to a testing group.
3. Accept the invite on your iPhone and tap **Install**!

### Step 4: Turn on GitHub Pages for Privacy Policy & Support URLs
In GitHub, open **Settings → Pages**, set Source to **Deploy from a branch**, select **`main`** and folder **`/docs`**, and click **Save**. Your App Store Connect URLs will be:
- **Support URL:** `https://bsbennett-001.github.io/snek-arcade-dx/`
- **Privacy Policy URL:** `https://bsbennett-001.github.io/snek-arcade-dx/privacy.html`

---

## Local Development (Optional)

```bash
npm install
npm run dev       # Play & iterate in browser
npm run cap:sync  # Production build + sync into ios/
```
