# TashDrive

Butun Toshkent bo'ylab brauzerda mashina haydash o'yini. Do'stingizga havola yuborib, birga haydaysiz.

## Tuzilishi

- `public/`: o'yinning o'zi (statik fayllar, Three.js).
- `src/worker.js`: do'stlar serveri. `/xona/<kod>` manzilida WebSocket ochadi va xonadagilarning xabarlarini bir-biriga uzatadi. Hech narsa saqlamaydi.
- `data/`, `city/`: xarita, mashina va daraxtlarni tayyorlaydigan skriptlar.

## Kompyuterda ishga tushirish

```
npm install
npm run dev     # http://localhost:8787
npm test        # do'stlar serverini tekshiradi
```

## Cloudflare'ga joylash (bepul)

1. [Cloudflare](https://dash.cloudflare.com) hisobini oching.
2. Workers & Pages bo'limida **Create application**, keyin **GitHub**'ni tanlang va shu repozitoriyni ulang.
3. Worker nomi `tashdrive` bo'lsin, qolganini o'zgartirmasdan **Save and Deploy**'ni bosing.

Shundan keyin `main`ga tushgan har bir o'zgarish saytga o'zi chiqadi.

Bepul tarif chegarasi: do'stlar serveriga kuniga 100 000 so'rov (kelgan 20 ta xabar bitta so'rov hisoblanadi) va 13 000 GB-s. Bir kishi haydaganda server umuman ishlatilmaydi. Chegara tugasa, birga haydash ertasi kungacha ishlamaydi, o'yinning o'zi ochilaveradi.

## Ma'lumotlarni qayta tayyorlash

Skriptlardagi yo'llar `site/` papkasiga yozadi, bu yerda u `public/`.

1. `python3 data/fetch.py` Overture Maps (OpenStreetMap) ma'lumotini oladi
2. `python3 data/build_map.py` -> `site/map.json`
3. `node data/car.mjs` -> `site/car.glb`, keyin base64 qilib `site/car.json` (manba: Khronos glTF-Sample-Assets, CarConcept.glb, `dl/` ichida)
   Chevrolet, Kia, BYD modellari: `cd data/cars && node view.mjs bake cobalt malibu k5 han song damas` -> `site/cars/` (shakl `shape.js`, o'lcham va chizmalar `specs.js`)
4. `node data/tree.mjs` -> `data/tree_*.glb`, keyin base64 qilib `site/tex/tree_*.json`
5. `cp site/js/car.js data/_car.mjs && node data/specs.mjs` har bir mashinaning fizika sinovi, `node data/shot.mjs <jobs>` brauzer sinovi

### Butun shahar (2026-12-26)
`python3 city/fetch.py` (Overture Maps), keyin `python3 data/city.py prep`, `tiles`, `index`. Natija: `site/city.json` va `site/city/*.json` (2 km fayl, ichida 500 m bo'laklar). Brauzerda `js/tiles.js` o'qiydi, `js/world.js` yurish davomida quradi.

### Sketchfab modellari
`node data/import.mjs malibu gentra han song seal damas cobalt k5` yuklab olingan glTF fayllarni (`up/`, repozitoriyda yo'q) `site/cars/<id>.json` va faqat o'yinchining mashinasi uchun `<id>_hi.json` ga aylantiradi. Materiallar ro'yxati `data/cars/imports.mjs` da.

### Mashhur joylar, ko'rinish va tezlik

`python3 data/landmarks.py`, so'ng `data/stairs.py` (metro zinalarini yo'l va uylardan chetga suradi) xaritadan binolar konturi, metro bekatlari, estakada va ustunlarni `public/landmarks.json` ga chiqaradi. `public/js/landmarks.js` shu konturlar ustiga binolarni kod bilan quradi va yaqinlashganda ko'rsatadi. `public/js/look.js` tuman, rang va devor soyasi, `public/js/pace.js` esa kadr vaqtini o'lchab tasvirni qurilma kuchiga moslaydi.

### Avariya, piyoda yurish, 585 joy, fotosurat teksturalar (2026-12-26)
- `public/js/crash.js`: ag'darilish, kuzov pachoqlanishi, oyna sinishi, uchqun va tutun.
- `public/js/people.js`, `public/js/walk.js`: piyodalar va mashinadan tushib yurish. `data/people.py`, `data/people_lo.mjs` -> `public/people.json`, `public/people/`. Odam modellari: MakeHuman ma'lumotlari, `ara3d-data` 1.4.0 npm paketi, CC0.
- `public/js/places.js`, `public/js/citymap.js`: `data/places.py` -> `public/places.json` (585 joy, 50 metro bekati). Manba: Overture Maps places (CDLA Permissive 2.0) va OpenStreetMap (ODbL).
- `public/js/landmarks.js`: Chorsu, Sirk, Navoiy teatri, Hazrati Imom, Minor, Islom sivilizatsiyasi markazi, Ko'kaldosh, Anjumanlar saroyi, Temuriylar muzeyi, Humo Arena va stadionlar.
- `public/tex/*.webp`, `public/sky/*.webp`: Poly Haven fotosuratlari (asphalt_01, aerial_asphalt_01, asphalt_04, concrete_pavement, grass_ground, painted_plaster_wall, brick_4, concrete_wall_008, kloofendal_48d_partly_cloudy_puresky, industrial_sunset_02_puresky), CC0. Skriptlar: `data/photo.py`, `data/sky.py`.
- `public/js/net.js`: ixtiyoriy `w` maydoni qo'shildi, do'st piyoda yurganda uning joyi.

### Shikastlanish bosqichlari (2026-12-27)
- `public/js/car.js`: `harm` 0..1. Har zarba (`hurt`) uni oshiradi, tortish kuchi va eng katta tezlik kamayadi. 0,3 dan tutaydi, 0,6 dan quyuq tutun, 1 da yonadi va 4,5 soniyadan keyin portlaydi.
- `public/js/crash.js` `Fire`: tutun, alanga, portlash zarralari. `public/js/main.js` `harmFx`, `explode`, `shock`, `mend`.
- `public/js/net.js`: ixtiyoriy `h` maydoni `[shikast 0..100, 1=portlagan, old, orqa, chap, o'ng 0..9]` yoki null. `w` endi piyoda bo'lmaganda null yuboriladi.

### Svetoforlar, Shota Rustaveli va poyga (2026-12-27)
- `data/signals.py` -> `public/signals.json`: Overture/OSM svetofor nuqtalari chorrahalarga yig'iladi, har kirish yo'liga bitta ustun. `public/js/transit.js` chizadi: 44 soniyalik aylana (`lamp()`), sanoq, `W.time` soatida, shuning uchun do'stlarda bir xil. `public/js/traffic.js` to'xtash chizig'ida to'xtaydi, sekin yoki turgan mashinani yon qatordan aylanib o'tadi (`pass`).
- Shota Rustaveli: `data/city.py bus` o'rtadagi ikki qatorli avtobus yo'lagi (yon toshlar bilan ajratilgan), har tomonda uch qator mashina va 17 ta platformani chiqaradi; yo'l bo'yidagi 20 ta kvadratni qayta yig'adi va `public/bus.json` yozadi. Avtobuslar `traffic.cars` ning 44-49 raqamlari, do'stga ham shu ro'yxatda boradi.
- Poyga: `data/races.py` -> `public/races.json` (uchta yo'nalish, 5 metrlik nuqtalar), `public/js/race.js`. Yolg'iz: 5 ta bot. Do'st bilan: presence maydoni `r: [poyga, yo'nalish, boshlovchi, start (boshlovchining performance.now), kim, metr, marra ms yoki -1]`; qolganlar startni `f.off` bilan o'z soatiga o'tkazadi.
- Manbalar: gazeta.uz va spot.uz dagi Shota Rustaveli loyihasi (har tomonda 3 mashina qatori, o'rtada 2 avtobus qatori).

### Chiroqlar, qo'sh chiziq, yangi binolar
- `public/js/lamps.js`: chiroqlar kaliti (yaqin, uzoq, chap, o'ng, avariya) va barcha mashinalardagi sariq miltillash. Klavishlar: L, G, Q, X, Z.
- `public/js/net.js`, `f` maydoni: 1 tormoz, 2 chiroq, 4 signal, 8 o'yinda, 16 uzoq chiroq, 32 chap, 64 o'ng (avariya: ikkalasi).
- `python3 data/divide.py`: yonma-yon ketgan ikki bir tomonlama yo'l orasidagi chiziqlar, `public/divide.json`.
- `python3 data/signals.py`: ustunlar chizilgan asfaltdan tashqarida turadi.
- `public/js/landmarks2.js`: Tashkent City, teleminora, Amir Temur maydoni, Hotel Uzbekistan, muzey, Magic City qasri, Anhor yulduzi charxpalagi, IT Park, Raqamli texnologiyalar vazirligi.
- `public/js/i18n.js`: o'yin tillari (UZ, RU, EN); kalit o'zbekcha gapning o'zi, yangi matnlar shu ro'yxatga qo'shiladi.
- `python3 data/city.py changed 0/1`, keyin `index`: yo'l ustidagi uylarni olib tashlaydi (`clearways`) va shu katakchalarni qayta yasaydi.
- `public/js/buses.js`: ikki Yutong modeli (elektr va gaz), kod bilan chizilgan; `public/js/traffic.js` da `city` avtobuslari katta ko'chalarning o'ng qatorida yuradi va bekatda to'xtaydi.
- `data/city.py` dagi `halves()`: ikki bir tomonlama chiziq bilan chizilgan ko'chalarda yo'nalishlar ustma-ust tushmasligi uchun ichki polosani toraytiradi (tashqi chet o'zgarmaydi). Uni o'zgartirgandan keyin `tiles` (avval `data/city_out` bo'shatiladi), `index`, `signals.py`, `divide.py`, `races.py` qayta ishga tushiriladi.
- `python3 data/landmarks2.py` konturlarni `public/landmarks.json` ga qo'shadi, `python3 data/statue.py` haykalni `public/statue.json` ga yasaydi.

### Navigator va taksi (2026-12-27)
- `data/nav.py` -> `public/nav.json`: butun shahar ko'cha grafi (trunk ... living_street, xizmat yo'llaridan faqat uzoqdagi manzil eshigigacha olib boradiganlari, 5-sinf), bir tomonlama yo'llar hisobga olingan, faqat bir-biriga yetib boriladigan qismi. `city.py` o'zgarsa qayta ishga tushiriladi (taxminan 30 soniya).
- `public/js/route.js`: `Streets` (grafni ochish, A* qidiruv) va `lay` (yo'lni o'ng tomondagi silliq chiziqqa va burilishlarga aylantirish). `public/js/nav.js`: `nav.to(x, z, nom)`, `nav.stop()`, holat `off|find|go|back|done|none`, `left`, `eta`, `turn`, `next`, `line`, `onchange`.
- `public/js/taxi.js`: `taxi.start()`, `skip()`, `stop()`, holat `off|find|pick|board|ride|leave|paid`. Haq: 5000 so'm va har km ga 2300 so'm, kamida 8000. Yulduz haydash ravonligi va vaqtga bog'liq, jami pul `store` dagi `taxi` da.
- Qidiruvdagi "Yo'nalish" `public/js/main.js` dagi `guide` ni chaqiradi; poyga boshlansa navigator va taksi to'xtaydi.

### Tez ochilish (2026-12-27)
Birinchi ekranga "past" darajasida 14 MB o'rniga taxminan 5,2 MB keladi (siqilgan holda), qolgani o'yin ochilgandan keyin `public/js/main.js` dagi `later()` orqali.
- `data/slim.py`: `public/tex/s/`, `public/people/s/` (yarim o'lchamli rasmlar, faqat "past" uchun), `public/cars/far.json` (8 mashinaning eng sodda ko'rinishi) va WebP barglar. `tex`, `people` yoki `cars` o'zgarsa, qayta ishga tushiring.
- `public/js/early.js`: `early(...)` fayllarni oldindan so'raydi, `get(url)` tayyor javobni oladi. `public/js/world.js` dagi `pictures()` rasmlarni birdan so'raydi, `sharpen()` yo'l rasmini to'liq o'lchamiga almashtiradi.
- `later()`: haydovchi mashinasining aniq modeli, odamlar, yaqindagi mashinalar (`Fleet.make`), ikkinchi osmon. Odamlar kelguncha taksi yo'lovchi qidirib turadi. Xato bo'lsa qayta so'raydi.
- `public/js/intro.js` dagi `ALL`: birinchi ekran uchun keladigan baytlar. Hajm o'zgarsa, yangilang.
- Yangi JS modul qo'shilsa, `index.html` dagi `modulepreload` ro'yxatiga ham qo'shing.
- `public/js/early.js` dagi `soon(url)`: uzoqdagi narsa (haykal) birinchi ekran ochilgandan keyin keladi; xiyobonga 700 m dan yaqin boshlansa, darrov.

### Tormoz va rul (2026-12-28)
`public/js/car.js`: tormoz bosib turilsa, mashina to'xtaydi va joyida turadi; orqaga yurish uchun tormozni qo'yib, yana bosiladi (`ready`, `held`). Tugma va klaviaturada rul bir zumda emas, 0,2 dan 0,5 soniyagacha buriladi (`turn`), tezlik oshgan sari sekinroq. Gazni qo'yib yuborganda dvigatel tormozlaydi. Orqa tormoz og'irlik kamayganda bo'shaydi. `public/js/input.js`: telefonda tormozning eng yengil bosilishi 70%.

### Kirganlar hisobi

- `public/js/hisob.js` brauzerda saqlangan tasodifiy raqamni `/hisob/men` ga yuboradi: ochilganda, har 2 daqiqada va yopilganda. Ism ham, IP manzil ham saqlanmaydi. `navigator.webdriver` (sinov brauzerlari) sanalmaydi.
- `src/worker.js` dagi `Hisob` kunlik sonlarni saqlaydi (kun Toshkent vaqti bilan). Raqamlar `/hisob` sahifasida, faqat egasining kaliti bilan (`/hisob#kalit`) ochiladi. Repoda kalitning SHA-256 xeshi turadi, xolos (`KEY_HASH`).

## Litsenziyalar

- Xarita: © OpenStreetMap ishtirokchilari, Overture Maps, [ODbL](https://opendatacommons.org/licenses/odbl/). `public/city.json` va `public/city/` shu ma'lumotdan olingan va o'sha ODbL shartlarida tarqatiladi.
- Sport kupe: [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), © Darmstadt Graphics Group, Eric Chadwick, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), o'zgartirilgan.
- Daraxtlar va ularning rasmlari: [EZ-Tree](https://github.com/dgreenheck/ez-tree), MIT (`licenses/ez-tree.txt`).
- Osmon, asfalt, trotuar, devor va tuproq rasmlari: [Poly Haven](https://polyhaven.com), CC0.
- Odam modellari: [MakeHuman](http://www.makehumancommunity.org) ma'lumotlari (`ara3d-data` npm paketi), CC0.
- Joylar ro'yxati (`public/places.json`): Overture Maps places, [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/), va OpenStreetMap, ODbL.
- Three.js: MIT (`licenses/three.txt`).
- Malibu, BYD Han, BYD Song Plus, BYD Seal (`public/cars/`): [Ddiaz Design](https://sketchfab.com/ddiaz-design), [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). O'yin uchun o'zgartirilgan (yengillashtirilgan, qayta bo'yalgan, davlat raqami qo'shilgan) va shu litsenziyada tarqatiladi. **Tijoratda ishlatib bo'lmaydi: bu modellar turganda saytda reklama va sotuv bo'lmasligi kerak.**
- Gentra: [uzb_rx7](https://sketchfab.com/uzbek_supra), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), xuddi shunday o'zgartirilgan.
- Cobalt: [uzb_rx7](https://sketchfab.com/3d-models/chevrolet-cobalt-ltz-6bbacfcb4c224acda978f5ee74554b58), Damas: [own.guest](https://sketchfab.com/3d-models/chevrolet-damas-70f8556e4b3840e7b975f0e000b54757), Kia K5: [dannzjs](https://sketchfab.com/3d-models/kia-optima-k5-6fc788c08348419d92588f2f541c5b50). Hammasi [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), xuddi shunday o'zgartirilgan.
- Maysa rasmi kod bilan chizilgan (`data/grass.py`).

Har bir qismning o'z litsenziyasi bor, bittasi hammasiga tegishli emas. Chevrolet, Kia va BYD nomlari egalarining tovar belgilari, loyiha bu kompaniyalar bilan bog'liq emas.
