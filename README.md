# رتّل · Rattil

> ﴿وَرَتِّلِ ٱلْقُرْآنَ تَرْتِيلًا﴾

**رتّل** تطبيق لتحسين تلاوة القرآن الكريم وحفظه، يعمل على iOS وAndroid. تستمع إلى القارئ، ثم تسجّل تلاوتك، فيظهر لك تقييم **كلمة بكلمة**. فيه أيضًا تدريب «الآية التالية» للحفّاظ، ومعاني الكلمات، والتلاوة الجماعية بالتناوب، ومتابعة للتقدّم.

**Rattil** is a cross-platform Quran recitation and memorisation coach: listen
to a reference reciter, record yourself, and get word-level feedback; drill
"next ayah" from memory; learn word meanings; recite in turns with family; and
track streaks and progress. Arabic-first, fully bilingual.

## المزايا · Features
| | |
|---|---|
| 📖 المصحف | 114 سورة، والاستماع آيةً آية من 6 قرّاء |
| 🎙 التلاوة مع التصحيح | تسجيل، ثم تفريغ صوتي، ثم مطابقة مع الرسم العثماني. لكل كلمة حالة: صحيحة أو قريبة أو خطأ أو فائتة أو زائدة، مع ملاحظة على السرعة |
| 🙈 الإخفاء التدريجي | إخفاء الكلمات على أربع مستويات لتثبيت الحفظ |
| ↪︎ الآية التالية | يسمعك التطبيق آية وتكمل التي بعدها من حفظك |
| ✦ المفردات | معاني الكلمات ونطقها، واختبار متعدد الخيارات مع مراجعة متباعدة (SM-2) |
| 👥 رتّلوا معًا | جلسة بالتناوب، ثم ترتيب المشاركين |
| ▲ التقدّم | سلسلة الأيام، والهدف اليومي، والآيات المتقنة، ونقاط الأسبوع، والدوريات |
| 🔔 تذكير يومي | إشعار محلي |
| ⭐ رتّل برو | 15 تصحيحًا مجانيًا يوميًا، واشتراك للتصحيح غير المحدود والقرّاء الإضافيين |

## التشغيل · Getting started
```bash
npm install
npx expo start            # Expo Go / dev build
npm test                  # unit tests (Vitest)
npm run typecheck && npm run lint
```
Recording needs a development build (`npx expo run:ios` / `run:android`, or `eas build --profile development`).

### تفعيل التصحيح الآلي · Enabling automatic feedback
Without an ASR service the app runs in **self-check mode** (you reveal the text and grade yourself). To get word-level feedback, run the bundled service:
```bash
cd server/asr && docker build -t rattil-asr . && docker run -p 8000:8000 rattil-asr
cp .env.example .env   # set EXPO_PUBLIC_ASR_URL=http://<your-ip>:8000
```

### الحسابات والمزامنة · Accounts & sync (optional)
```bash
supabase link --project-ref <ref> && supabase db push    # applies supabase/migrations
# .env → EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY
```
Enable **Anonymous sign-ins** in the Supabase dashboard (Auth → Providers).

## هيكل المشروع · Project layout
```
src/
  app/          screens (Expo Router)
  features/     RecitationPanel, feedback, audio hooks, pickers
  core/         pure domain: quran · text · scoring · memorization · progress · together · entitlements
  data/         repositories, HTTP, cache, DTO mappers
  services/     speech recognition, reminders, storage, entitlements
  state/        zustand stores (persisted)
  i18n/ ui/     strings (ar/en), theme & components
server/asr/     FastAPI + Quran-tuned Whisper
supabase/       migrations (RLS) + SQL tests
docs/           STUDY.md · ARCHITECTURE.md · DATA_SOURCES.md
```

## الوثائق · Docs
- [دراسة تطبيق NextAyah وخطة المنتج](docs/STUDY.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Data sources & licensing](docs/DATA_SOURCES.md)

## تنبيه · Disclaimer
التقييم الآلي وسيلة مساعدة على التدريب، ولا يغني عن التلقّي من معلم متقن.
Automatic feedback supports practice; it does not replace a qualified teacher.
