# Build Aegis AR APK Automatically on GitHub Actions

## راهنمای سریع فارسی (ساخت APK توسط گیت‌هاب)
این مخزن به **GitHub Actions** و **GameCI** مجهز شده تا بدون نیاز به نصب Unity روی کامپیوتر شما، فایل **APK** اندروید (IL2CPP / ARM64) را بسازد.

### مرحله ۱: انتشار روی GitHub
- **روش اول (مستقیم):** از دکمه GitHub در AI Studio همین پروژه را به یک مخزن جدید در GitHub بفرستید (سورس Unity داخل پوشه `unity-project/` قرار دارد و Workflow آماده است).
- **روش دوم (فایل فشرده):** دکمه **Export Unity Zip** را بزنید و محتویات zip را داخل ریشه یک مخزن GitHub آپلود/پوش کنید.

### مرحله ۲: فعال‌سازی لایسنس رایگان Unity (فقط یک‌بار)
1. در مخزن GitHub به تب **Actions** بروید.
2. روی **Activate Unity License (.alf)** کلیک کنید و **Run workflow** را بزنید.
3. پس از پایان، فایل `Unity_v6000.0.41f1.alf` را از بخش Artifacts دانلود کنید.
4. وارد [license.unity3d.com/manual](https://license.unity3d.com/manual) شوید، فایل `.alf` را آپلود کنید، گزینه **Unity Personal (Free)** را انتخاب کنید و فایل خروجی **`.ulf`** را دانلود کنید.

### مرحله ۳: افزودن Secrets در GitHub
در مخزن خود به مسیر **Settings → Secrets and variables → Actions → New repository secret** بروید و این ۳ مورد را اضافه کنید:
1. `UNITY_LICENSE`: تمام محتوای متنی فایل `.ulf` را کپی و اینجا قرار دهید.
2. `UNITY_EMAIL`: ایمیل اکانت Unity شما.
3. `UNITY_PASSWORD`: رمز عبور اکانت Unity شما.

### مرحله ۴: ساخت و دانلود APK
1. به تب **Actions** بروید و **Build Aegis AR Android APK** را انتخاب و **Run workflow** کنید (یا یک تغییر جدید روی شاخه `main` پوش کنید).
2. پس از اتمام بیلد (حدود ۱۰ تا ۲۵ دقیقه برای اولین بار)، از بخش **Artifacts** فایل `AegisAR-Android-APK` را دانلود کنید، اکسترکت کنید و فایل `.apk` را روی هر دو گوشی اندرویدی ARCore نصب کنید.

---

## Important Note About Starter Scenes vs. Complete UI
- `AndroidAutoBuild.cs` automatically creates starter scenes (`MainMenu`, `Lobby`, `ARCalibration`, `Game`) and `DefaultGameConfig.asset` if they do not yet exist, so **GitHub Actions can produce a valid APK build right away**.
- However, to connect the full ARCore `XRReferenceImageLibrary` (with your printed `AegisArenaMarker` PNG), custom 3D avatar/weapon prefabs, UI buttons/TMP references, and `NetworkObject` Inspector links for playable 1v1 combat, open the project in **Unity 6 LTS** and complete the **Unity Setup** checklist.
