# Build Aegis AR APK Automatically on GitHub Actions

## راهنمای سریع فارسی (ساخت APK توسط گیت‌هاب)
این مخزن به **GitHub Actions** و **GameCI** مجهز شده تا بدون نیاز به نصب Unity Editor یا Android SDK روی کامپیوتر شما، فایل **APK** اندروید (IL2CPP / ARM64) را بسازد.

### مرحله ۱: انتشار روی GitHub
- **روش اول (مستقیم):** از دکمه GitHub در AI Studio همین پروژه را به یک مخزن جدید در GitHub بفرستید (سورس Unity داخل پوشه `unity-project/` قرار دارد و Workflow آماده است).
- **روش دوم (فایل فشرده):** دکمه **Export Unity Zip** را بزنید و محتویات zip را داخل ریشه یک مخزن GitHub آپلود/پوش کنید.

### مرحله ۲: دریافت فایل لایسنس رایگان Unity (`.ulf`) از Unity Hub
اکشن قدیمی `unity-request-activation-file` توسط GameCI منسوخ شده است. طبق مستندات جدید GameCI:
1. فقط **Unity Hub** (بدون نیاز به دانلود Unity Editor) را نصب کنید و با اکانت Unity وارد شوید.
2. به مسیر **Preferences → Licenses → Add → Get a free personal license** بروید تا لایسنس رایگان فعال شود.
3. فایل `Unity_lic.ulf` را از یکی از مسیرهای زیر بردارید:
   - **Windows:** `C:\ProgramData\Unity\Unity_lic.ulf`
   - **macOS:** `/Library/Application Support/Unity/Unity_lic.ulf`
   - **Linux:** `~/.local/share/unity3d/Unity/Unity_lic.ulf`

### مرحله ۳: افزودن Secrets در GitHub
در مخزن خود به مسیر **Settings → Secrets and variables → Actions → New repository secret** بروید و این ۳ مورد را اضافه کنید:
1. `UNITY_LICENSE`: تمام محتوای XML داخل فایل `Unity_lic.ulf` را کپی و اینجا قرار دهید.
2. `UNITY_EMAIL`: ایمیل اکانت Unity شما.
3. `UNITY_PASSWORD`: رمز عبور اکانت Unity شما.

### مرحله ۴: ساخت و دانلود APK
1. به تب **Actions** بروید و **Build Aegis AR Android APK** را انتخاب و **Run workflow** کنید (یا یک تغییر جدید روی `unity-project/` پوش کنید).
2. پس از اتمام بیلد (حدود ۱۰ تا ۲۵ دقیقه برای اولین بار)، از بخش **Artifacts** فایل `AegisAR-Android-APK` را دانلود کنید، اکسترکت کنید و فایل `.apk` را روی هر دو گوشی اندرویدی ARCore نصب کنید.

---

## Important Note About Starter Scenes vs. Complete UI
- `AndroidAutoBuild.cs` automatically creates starter scenes (`MainMenu`, `Lobby`, `ARCalibration`, `Game`) and `DefaultGameConfig.asset` if they do not yet exist, so **GitHub Actions can produce a valid APK build right away**.
- However, to connect the full ARCore `XRReferenceImageLibrary` (with your printed `AegisArenaMarker` PNG), custom 3D avatar/weapon prefabs, UI buttons/TMP references, and `NetworkObject` Inspector links for playable 1v1 combat, open the project in **Unity 6 LTS** and complete the **Unity Setup** checklist.
