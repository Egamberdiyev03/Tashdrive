// The languages of the game. The key is the Uzbek sentence itself, so the code stays readable and a text without a translation still shows, in Uzbek.
//   tr('Poyga bekor qilindi')      tr('{name} chiqib ketdi', { name })      put(element, key, values): the same, and it follows a switch of language
// Street and place names and the signs in the streets are left as the city writes them.
export const LANGS = { uz: ['UZ', 'O‘zbekcha'], ru: ['RU', 'Русский'], en: ['EN', 'English'] };
const D = {
  /* menu */
  'Toshkent haydash': ['Ташкент за рулём', 'Drive Tashkent'],
  'Til': ['Язык', 'Language'],
  'Xarita yuklanmoqda': ['Загружается карта', 'Loading the map'],
  'Butun Toshkent: istalgan ko‘chadan boshlang': ['Весь Ташкент: начните с любой улицы', 'All of Tashkent: start on any street'],
  'Oldingi mashina': ['Предыдущая машина', 'Previous car'], 'Keyingi mashina': ['Следующая машина', 'Next car'],
  'Rang': ['Цвет', 'Colour'], 'Rang {n}': ['Цвет {n}', 'Colour {n}'], 'Odam': ['Герой', 'Driver'], 'Odam {n}': ['Герой {n}', 'Driver {n}'],
  'Vaqt': ['Время', 'Time'], 'Kun': ['День', 'Day'], 'Oqshom': ['Вечер', 'Dusk'], 'Tun': ['Ночь', 'Night'],
  'Grafika': ['Графика', 'Graphics'], 'Past': ['Низкая', 'Low'], 'O‘rta': ['Средняя', 'Medium'], 'Yuqori': ['Высокая', 'High'],
  'Rul': ['Руль', 'Steering'], 'Yumshoq': ['Мягкий', 'Soft'], 'O‘rta (rul)': ['Средний', 'Medium', 'O‘rta'], 'O‘tkir': ['Острый', 'Sharp'],
  'Xaritadan joy tanlash': ['Выбрать на карте', 'Pick on the map'], 'Poyga': ['Гонка', 'Race'], 'Haydash': ['Поехали', 'Drive'], 'Menyu': ['Меню', 'Menu'],
  'W A S D yoki strelkalar: haydash. Probel: qo‘l tormozi. C: kamera. R: yo‘lga qaytish. L: chiroqlar. G: uzoq chiroq. Q va X: burilish chirog‘i. Z: avariya chirog‘i. H: signal. M: xarita. F: do‘st yoniga. E: mashinadan tushish va minish. Piyoda: Shift yugurish, probel sakrash, sichqoncha bilan atrofga qarash.': [
    'W A S D или стрелки: езда. Пробел: ручник. C: камера. R: вернуться на дорогу. L: фары. G: дальний свет. Q и X: поворотники. Z: аварийка. H: сигнал. M: карта. F: к другу. E: выйти из машины и сесть. Пешком: Shift бег, пробел прыжок, мышь осмотреться.',
    'W A S D or arrows: drive. Space: handbrake. C: camera. R: back to the road. L: lights. G: high beam. Q and X: turn signals. Z: hazard lights. H: horn. M: map. F: go to a friend. E: get out and in. On foot: Shift to run, Space to jump, mouse to look around.'],
  'Xarita va modellar mualliflari': ['Авторы карты и моделей', 'Map and model credits'], 'Xarita: ©': ['Карта: ©', 'Map: ©'], 'ishtirokchilari,': ['(участники),', 'contributors,'], '(ODbL). Sport kupe:': ['(ODbL). Спорткупе:', '(ODbL). Sports coupe:'],
  ', o‘zgartirilgan. Mashinalar (Sketchfab, o‘yin uchun yengillashtirilgan):': [', изменено. Машины (Sketchfab, облегчены для игры):', ', modified. Cars (Sketchfab, simplified for the game):'],
  'va': ['и', 'and'], '. Daraxtlar: EZ-Tree (MIT).': ['. Деревья: EZ-Tree (MIT).', '. Trees: EZ-Tree (MIT).'],
  /* the first screen */
  'Taksi: yo‘lovchini oling va manziliga olib boring': ['Такси: заберите пассажира и отвезите его по адресу', 'Taxi: pick up a passenger and take them where they need to go'],
  'Navigator: xaritadan joy tanlang, u yo‘l ko‘rsatadi': ['Навигатор: выберите место на карте, он покажет дорогу', 'Navigator: pick a place on the map and it shows the way'],
  'Poyga: botlar yoki do‘stlaringiz bilan': ['Гонка: с ботами или с друзьями', 'Race: against bots or your friends'],
  'Do‘stingizni chaqiring va shaharda birga haydang': ['Позовите друга и катайтесь по городу вместе', 'Invite a friend and drive around the city together'],
  'Rul sizga qulay bo‘lsin: menyuda chambarak yoki tugmalarni tanlang': ['Рулите как удобно: в меню есть колесо и кнопки', 'Steer your way: choose the wheel or buttons in the menu'],
  /* cars */
  'Sport kupe': ['Спорткупе', 'Sports coupe'], 'Yuklanmoqda': ['Загружается', 'Loading'], 'Bu mashina yuklanmadi. Internetni tekshirib, qayta tanlang.': ['Машина не загрузилась. Проверьте интернет и выберите снова.', 'This car did not load. Check your internet and pick it again.'],
  '{n} ot kuchi, old yuritma': ['{n} л. с., передний привод', '{n} hp, front-wheel drive'], '{n} ot kuchi, orqa yuritma': ['{n} л. с., задний привод', '{n} hp, rear-wheel drive'],
  '{n} ot kuchi, gibrid, old yuritma': ['{n} л. с., гибрид, передний привод', '{n} hp, hybrid, front-wheel drive'], '{n} ot kuchi, elektr, orqa yuritma': ['{n} л. с., электро, задний привод', '{n} hp, electric, rear-wheel drive'], '{n} ot kuchi, elektr, to‘liq yuritma': ['{n} л. с., электро, полный привод', '{n} hp, electric, all-wheel drive'],
  /* friends */
  'Ismingiz': ['Ваше имя', 'Your name'], 'Do‘stni chaqirish': ['Позвать друга', 'Invite a friend'], 'O‘yin havolasi': ['Ссылка на игру', 'Link to the game'], 'Nusxalash': ['Копировать', 'Copy'], 'Nusxalandi': ['Скопировано', 'Copied'], 'Belgilandi': ['Выделено', 'Selected'],
  'Taklif Claude ilovasida emas, faqat brauzerda yuboriladi. Buni bir marta qilasiz:': ['Приглашение отправляется только в браузере, не в приложении Claude. Это нужно сделать один раз:', 'Invitations are sent from a browser, not from the Claude app. You do this once:'],
  'Shu havolani nusxalang.': ['Скопируйте эту ссылку.', 'Copy this link.'], 'Chrome’ning manzil qatoriga qo‘ying va Claude hisobingizga kiring.': ['Вставьте её в адресную строку Chrome и войдите в свой аккаунт Claude.', 'Paste it into the address bar of Chrome and sign in to your Claude account.'],
  'Eng tepadagi Share belgisini': ['Нажмите значок Share', 'Tap the Share icon'], 'bosing, «Add people» joyiga do‘stingizning emailini yozing va «Invite»ni bosing.': ['наверху, впишите почту друга в «Add people» и нажмите «Invite».', 'at the top, type your friend’s email in “Add people” and tap “Invite”.'],
  'Do‘stingiz emaildagi «View invitation»ni brauzerda ochib, Claude hisobiga kiradi.': ['Друг открывает «View invitation» из письма в браузере и входит в свой аккаунт Claude.', 'Your friend opens “View invitation” from the email in a browser and signs in to Claude.'], 'Keyin o‘yinni yana shu ilovada ochsangiz bo‘ladi.': ['Потом игру снова можно открывать в этом приложении.', 'After that you can open the game in this app again.'],
  'Do‘stlar bilan ulanmoqda': ['Подключаемся к друзьям', 'Connecting to friends'], 'Birga haydash uchun ikkalangiz ham Claude hisobingizga kirgan bo‘lishingiz va do‘stingiz taklif qilingan bo‘lishi kerak.': ['Чтобы ездить вместе, оба должны войти в Claude, а друг должен быть приглашён.', 'To drive together, you both need to be signed in to Claude and your friend must be invited.'],
  'Hozir shaharda yolg‘izsiz. Do‘stingiz o‘yinni ochsa, uning mashinasi shu yerda ko‘rinadi.': ['Сейчас вы в городе одни. Когда друг откроет игру, его машина появится здесь.', 'You are alone in the city now. When a friend opens the game, their car shows up here.'],
  '{name} shaharda. Yoniga borish': ['{name} в городе. Поехать к другу', '{name} is in the city. Go there'], 'Ikkinchi qurilmangiz ulandi': ['Ваше второе устройство подключилось', 'Your second device is connected'], '{name} o‘yinga kirdi': ['{name} теперь в игре', '{name} joined the game'], '{name} chiqib ketdi': ['{name} больше не в игре', '{name} left the game'], 'Do‘st': ['Друг', 'Friend'],
  /* friends on the public site, where a link is enough */
  'Shu havolani do‘stingizga yuboring:': ['Отправьте эту ссылку другу:', 'Send this link to your friend:'], 'Toshkentda birga haydaymiz': ['Поехали вместе по Ташкенту', 'Let’s drive around Tashkent together'],
  'Birga haydash uchun havolani do‘stingizga yuboring. U ochsa, mashinasi shu yerda ko‘rinadi.': ['Чтобы ездить вместе, отправьте другу ссылку. Когда он её откроет, его машина появится здесь.', 'To drive together, send your friend the link. When they open it, their car shows up here.'],
  'Bu xona to‘lgan. Yangi xona uchun o‘yinni havolasiz qayta oching.': ['Эта комната заполнена. Для новой откройте игру заново без ссылки.', 'This room is full. For a new one, open the game again without the link.'], 'Do‘stlar bilan ulanib bo‘lmadi. Sahifani yangilab ko‘ring.': ['Не удалось подключиться к друзьям. Обновите страницу.', 'Could not connect to friends. Try reloading the page.'],
  /* driving */
  'O‘yin maydoni': ['Поле игры', 'Game view'], 'Xarita': ['Карта', 'Map'], 'Kamera': ['Камера', 'Camera'], 'Yo‘lga': ['Сброс', 'Reset'], 'Ovoz': ['Звук', 'Sound'], 'Chiroqlar': ['Фары', 'Lights'], 'Chapga burilish chirog‘i': ['Левый поворотник', 'Left turn signal'], 'O‘ngga burilish chirog‘i': ['Правый поворотник', 'Right turn signal'], 'Yaqin chiroq': ['Ближний свет', 'Low beam'], 'Uzoq chiroq': ['Дальний свет', 'High beam'], 'Avariya chirog‘i': ['Аварийка', 'Hazard lights'], 'Signal': ['Сигнал', 'Horn'],
  'km/soat': ['км/ч', 'km/h'], 'Gaz': ['Газ', 'Gas'], 'Tormoz': ['Тормоз', 'Brake'], 'Qo‘l torm.': ['Ручник', 'Handbrake'], 'Tushish': ['Выйти', 'Get out'], 'Mashinani chaqirish': ['Вызвать машину', 'Call the car'], 'Mashinaga minish': ['Сесть в машину', 'Get in'], 'Yurish': ['Ходьба', 'Walk'], 'Sakrash': ['Прыжок', 'Jump'],
  'AYL/DAQ': ['ОБ/МИН', 'RPM'], 'QUVVAT': ['МОЩНОСТЬ', 'POWER'], 'BATAREYA': ['БАТАРЕЯ', 'BATTERY'], 'YOQILG‘I': ['ТОПЛИВО', 'FUEL'],
  'Mashina ag‘darildi. Hozir g‘ildiragiga turadi': ['Машина перевернулась. Сейчас встанет на колёса', 'The car rolled over. It will be back on its wheels in a moment'], 'Motor tutayapti. Mashina sekinlashdi': ['Мотор дымится. Машина едет медленнее', 'The engine is smoking. The car is slower now'], 'Mashina qattiq shikastlandi. «Yo‘lga» tugmasi uni tuzatadi': ['Машина сильно повреждена. Её починит кнопка «Сброс»', 'The car is badly damaged. The “Reset” button repairs it'],
  'Mashina yonyapti, uzoqroq turing': ['Машина горит, отойдите подальше', 'The car is on fire, stay away from it'], 'Mashina yonyapti! Hozir portlaydi': ['Машина горит! Сейчас взорвётся', 'The car is on fire! It is about to blow up'], 'Yangi mashina tayyor': ['Новая машина готова', 'Your new car is ready'], 'Portlash sizni yiqitdi': ['Вас сбило взрывом', 'The blast knocked you down'], 'Mashina turtib yubordi. Ehtiyot bo‘ling': ['Вас сбила машина. Осторожнее', 'A car knocked you over. Be careful'], 'Avval mashinani to‘xtating': ['Сначала остановите машину', 'Stop the car first'],
  '{name} tomon': ['Едем: {name}', 'Going to {name}'], 'Yo‘lga chiqdik': ['Выезжаем', 'On our way'], 'Toshkent': ['Ташкент', 'Tashkent'], 'Bu joy yuklanmadi. Internetni tekshirib, qayta urinib ko‘ring.': ['Это место не загрузилось. Проверьте интернет и попробуйте снова.', 'This place did not load. Check your internet and try again.'], 'Internet uzildi, yo‘l kutilmoqda': ['Нет интернета, ждём дорогу', 'Offline, waiting for the road'], 'Yo‘l yuklanmoqda': ['Загружается дорога', 'Loading the road'],
  'Mashinalar': ['Машины', 'Cars'], 'Odamlar': ['Люди', 'People'], 'Orqaga yurish uchun tormozni qo‘yib yuborib, yana bosing': ['Чтобы поехать назад, отпустите тормоз и нажмите снова', 'To reverse, let go of the brake and press it again'], 'Odamlar yuklanmoqda': ['Люди ещё загружаются', 'The people are still loading'], 'Ko‘chalar yuklanmoqda': ['Загружаются улицы', 'Loading the streets'], 'Yorug‘lik': ['Свет', 'Light'], 'Yo‘llar': ['Дороги', 'Roads'], 'Binolar': ['Здания', 'Buildings'], 'Yodgorliklar': ['Памятники', 'Landmarks'], 'Daraxtlar': ['Деревья', 'Trees'], 'Ko‘cha jihozlari': ['Улицы города', 'Street furniture'],
  'Videokarta to‘xtab qoldi. Sahifani yangilang yoki grafikani «Past» qiling.': ['Видеокарта перестала отвечать. Обновите страницу или выберите графику «Низкая».', 'The graphics stopped responding. Reload the page or set graphics to “Low”.'], 'O‘yin ochilmadi: {why}': ['Игра не открылась: {why}', 'The game did not open: {why}'], 'internet uzildi': ['нет интернета', 'no internet'],
  /* map */
  'Toshkent xaritasi': ['Карта Ташкента', 'Map of Tashkent'], 'Joy qidirish': ['Найти место', 'Find a place'], 'Yopish': ['Закрыть', 'Close'], 'Kerakli joyni bosing. Surish va yaqinlashtirish mumkin.': ['Нажмите на нужное место. Карту можно двигать и приближать.', 'Tap the place you want. Drag and zoom the map.'], 'Bunday joy topilmadi': ['Такого места нет', 'No such place'], 'Bu yer shahar chegarasidan tashqarida': ['Это за границей города', 'This is outside the city'],
  'Mashhur joylar': ['Известные места', 'Famous places'], 'Metro': ['Метро', 'Metro'], 'Madaniyat': ['Культура', 'Culture'], 'Davlat idoralari': ['Госучреждения', 'Government'], 'Ta’lim': ['Учёба', 'Education'], 'IT va korxonalar': ['IT и компании', 'IT and companies'], 'Mehmonxonalar': ['Гостиницы', 'Hotels'], 'Savdo': ['Торговля', 'Shopping'], 'Bog‘ va sport': ['Парки и спорт', 'Parks and sport'], 'Transport': ['Транспорт', 'Transport'], 'Shifoxonalar': ['Больницы', 'Hospitals'],
  /* races */
  'Yolg‘izsiz, beshta bot bilan poyga qilasiz. Do‘stingiz o‘yinga kirsa, u bilan poyga bo‘ladi.': ['Вы одни, гонка будет с пятью ботами. Если друг зайдёт в игру, гонка будет с ним.', 'You are alone, so you race five bots. When a friend joins the game, you race them.'], 'Shaharda: {names}. Yo‘nalishni tanlang, ular poygaga chaqiriladi.': ['В городе: {names}. Выберите маршрут, и они получат вызов.', 'In the city: {names}. Pick a route and they will be invited.'], '{km}, eng yaxshi vaqtingiz {time}': ['{km}, ваше лучшее время {time}', '{km}, your best time {time}'],
  'Chiqish': ['Выйти', 'Leave'], 'Poygadan chiqdingiz': ['Вы вышли из гонки', 'You left the race'], 'Start joyi yuklanmadi. Qayta urinib ko‘ring': ['Старт не загрузился. Попробуйте ещё раз', 'The start did not load. Try again'], 'Poyga taklifi': ['Вызов на гонку', 'Race invitation'], 'Poyga natijasi': ['Итоги гонки', 'Race result'], 'Yana bir bor': ['Ещё раз', 'Again'], 'Boshlash': ['Начать', 'Start'], 'Kutilmoqda': ['Ждём', 'Waiting'],
  'Startda: siz va {names}': ['На старте: вы и {names}', 'At the start: you and {names}'], 'Do‘stlaringizga taklif ketdi: {names}': ['Вызов отправлен: {names}', 'Invitation sent to: {names}'], 'Hozir shaharda do‘stingiz yo‘q': ['Сейчас друзей в городе нет', 'No friends are in the city now'], 'Startdasiz. {name} poygani boshlashini kuting': ['Вы на старте. Ждите, когда {name} начнёт гонку', 'You are at the start. Wait for {name} to begin'], 'Poyga bekor qilindi': ['Гонка отменена', 'The race was cancelled'], 'Poyga allaqachon boshlangan': ['Гонка уже началась', 'The race has already started'],
  '{name} poygaga chaqiryapti: {a} – {b}, {km}': ['{name} зовёт на гонку: {a} – {b}, {km}', '{name} invites you to a race: {a} – {b}, {km}'], 'Qo‘shilish': ['Участвовать', 'Join'], 'Yo‘q': ['Нет', 'No'], 'HAYDANG!': ['ВПЕРЁД!', 'GO!'], 'Marra': ['Финиш', 'Finish'], 'Siz': ['Вы', 'You'], 'yo‘lda': ['в пути', 'on the road'], 'Birinchi bo‘ldingiz!': ['Вы первый!', 'You won!'], '{n}-o‘rin': ['{n}-е место', 'Place {n}'], '{a} – {b}: {time}': ['{a} – {b}: {time}', '{a} – {b}: {time}'], '{a} – {b}: {time}. Bu sizning eng yaxshi vaqtingiz': ['{a} – {b}: {time}. Это ваше лучшее время', '{a} – {b}: {time}. This is your best time'],
  'Yo‘nalishdan chiqdingiz. «Yo‘lga» tugmasi qaytaradi': ['Вы сбились с маршрута. Вернёт кнопка «Сброс»', 'You left the route. The “Reset” button takes you back'], 'Poyga paytida mashinadan tushib bo‘lmaydi': ['Во время гонки из машины не выйти', 'You cannot get out during a race'],
  'Chambarak': ['Колесо', 'Wheel'], 'Tugmalar': ['Кнопки', 'Buttons'], 'Burilish': ['Поворот', 'Turning'], 'Rul tugmalari': ['Кнопки руля', 'Steering buttons'],
  /* navigator and taxi */
  'Yozuvni yopish': ['Скрыть надпись', 'Hide the message'], 'Boshqa yo‘lovchi': ['Другой пассажир', 'Another passenger'], 'Taksidan chiqish': ['Выйти из такси', 'Leave taxi mode'], 'Masofa': ['Расстояние', 'Distance'],
  'Yana {km} piyoda': ['Ещё {km} пешком', '{km} more on foot'], 'Mashina yo‘li shu yerda tugaydi. {name}: yana {km} piyoda': ['Дорога для машин кончается здесь. {name}: ещё {km} пешком', 'The road for cars ends here. {name}: {km} more on foot'],
  'Tanlangan joy': ['Выбранное место', 'Chosen place'],
  'Sizdan {km} uzoqda': ['{km} от вас', '{km} from you'],
  'Yo‘nalish': ['Маршрут', 'Directions'],
  'Shu yerga o‘tish': ['Перенестись сюда', 'Jump here'],
  'Yo‘nalishni to‘xtatish': ['Остановить маршрут', 'Stop directions'],
  'To‘g‘ri yuring': ['Езжайте прямо', 'Go straight'],
  'Chapga buriling': ['Поверните налево', 'Turn left'],
  'O‘ngga buriling': ['Поверните направо', 'Turn right'],
  'Chaproqqa yuring': ['Держитесь левее', 'Keep left'],
  'O‘ngroqqa yuring': ['Держитесь правее', 'Keep right'],
  'Orqaga qayriling': ['Развернитесь', 'Make a U-turn'],
  'Manzil': ['Пункт назначения', 'Destination'],
  'Yo‘l qidirilmoqda': ['Ищем маршрут', 'Finding the way'],
  'Yangi yo‘l qidirilmoqda': ['Ищем новый маршрут', 'Finding a new way'],
  'Yetib keldingiz': ['Вы приехали', 'You have arrived'],
  'Bu yerga yo‘l topilmadi': ['Маршрут сюда не найден', 'No way found to this place'],
  '{n} so‘m': ['{n} сум', '{n} soum'],
  '{n} daq': ['{n} мин', '{n} min'],
  '{h} soat {n} daq': ['{h} ч {n} мин', '{h} h {n} min'],
  'Taksi': ['Такси', 'Taxi'],
  'Yo‘lovchi qidirilmoqda': ['Ищем пассажира', 'Finding a passenger'],
  '{name} sizni kutyapti': ['{name} ждёт вас', '{name} is waiting for you'],
  '{name} o‘tiryapti': ['{name} садится в машину', '{name} is getting in'],
  '{name} mashinada': ['{name} в машине', '{name} is on board'],
  '{name} tushyapti': ['{name} выходит', '{name} is getting out'],
  'Safar natijasi': ['Итог поездки', 'Trip result'],
  'Baho: {n}': ['Оценка: {n}', 'Rating: {n}'],
  'Yo‘l haqi': ['За поездку', 'Fare'],
  'Choychaqa': ['Чаевые', 'Tip'],
  'Yo‘lda': ['В пути', 'On the road'],
  'Jami safarlar': ['Всего поездок', 'Trips in total'],
  'Jami topildi': ['Всего заработано', 'Earned in total'],
  'Keyingi yo‘lovchi': ['Следующий пассажир', 'Next passenger'],
  'Tugatish': ['Закончить', 'Finish'],
  'Yo‘l chetida kutyapman': ['Жду у обочины', 'I am waiting at the roadside'],
  'Shu yerdaman, yonimda to‘xtang': ['Я здесь, остановитесь рядом', 'I am here, stop next to me'],
  'Assalomu alaykum!': ['Здравствуйте!', 'Hello!'],
  'Manzilim: {place}': ['Мне нужно: {place}', 'I am going to {place}'],
  '{name} metrosi': ['метро {name}', '{name} metro'],
  'Sekinroq, qo‘rqib ketdim!': ['Потише, я пугаюсь!', 'Slower, that scared me!'],
  'Ehtiyot bo‘ling, iltimos!': ['Осторожнее, пожалуйста!', 'Please be careful!'],
  'Buncha keskin tormoz bermang': ['Не тормозите так резко', 'Don’t brake so hard'],
  'Juda tez ketyapsiz': ['Вы едете слишком быстро', 'You are going too fast'],
  'Yetib keldik, chetga to‘xtating': ['Приехали, остановитесь у обочины', 'We are here, pull over'],
  'Rahmat, yaxshi yetib keldik!': ['Спасибо, хорошо доехали!', 'Thank you, that was a good ride!'],
  'Rahmat, sog‘ bo‘ling': ['Спасибо, всего доброго', 'Thanks, take care'],
  'Bir amallab yetib keldik': ['Кое-как доехали', 'We just about made it'],
  'Mashina ishdan chiqdi. Yo‘lovchi boshqa taksi chaqirdi': ['Машина сломалась. Пассажир вызвал другое такси', 'The car broke down. The passenger called another taxi'],
  'Boshqa joyga o‘tdingiz. Buyurtma bekor bo‘ldi': ['Вы переместились в другое место. Заказ отменён', 'You jumped to another place. The order is cancelled'],
  'Yo‘lovchini turtib yubordingiz. Buyurtma bekor bo‘ldi': ['Вы сбили пассажира. Заказ отменён', 'You knocked the passenger down. The order is cancelled'],
  'Yo‘lovchidan uzoqlashdingiz. Yangi buyurtma qidirilmoqda': ['Вы отъехали от пассажира. Ищем новый заказ', 'You drove away from the passenger. Finding a new order'],
  'Xarita yuklanmadi. Internetni tekshiring': ['Карта не загрузилась. Проверьте интернет', 'The map did not load. Check your internet'],
  'Bu joyga yo‘l topilmadi': ['Маршрут к этому месту не найден', 'No way found to that place'],
  'Manzilga yetib keldingiz': ['Вы приехали на место', 'You have reached the place'],
  '{n} m': ['{n} м', '{n} m'], '{n} km': ['{n} км', '{n} km'],
};
const AT = { ru: 0, en: 1, uz: 2 }, ATTR = ['aria-label', 'title', 'placeholder'], KEEP = 'td-lang', heard = [], live = new Map(), fixed = [];
export let lang = 'uz'; try { const l = localStorage.getItem(KEEP); if (LANGS[l]) lang = l; } catch {}
if (LANGS[window.__cfg?.lang]) lang = window.__cfg.lang;

export function tr(key, v) { const s = D[key]?.[AT[lang]] ?? key; return v ? s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m) : s; }
export const num = (x, d = 1) => { const s = x.toFixed(d); return lang === 'en' ? s : s.replace('.', ','); };
export const dist = m => (m < 995 ? tr('{n} m', { n: Math.round(m / 10) * 10 }) : tr('{n} km', { n: num(m / 1000) }));
/** Write a text into an element; it is written again when the language changes, unless something else has been put there since. */
export function put(el, key, v) { const s = tr(key, v); el.textContent = s; live.set(el, [key, v, s]); }
/** The same for a label that is read aloud. */
export function aria(el, key, v) { el.setAttribute('aria-label', tr(key, v)); fixed.push([el, key, 'aria-label', '', v]); }
export const onLang = f => { heard.push(f); };
export function setLang(l) { if (!LANGS[l]) return; lang = l; try { localStorage.setItem(KEEP, l); } catch {} write(); for (const f of heard) f(l); }

/* ---------- the texts that stand in index.html ---------- */
function collect(root) {
  for (const e of root.querySelectorAll('*')) for (const a of ATTR) { const k = e.getAttribute(a); if (D[k]) fixed.push([e, k, a]); }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, s = n.data, k = n.parentElement.dataset.key ?? s.trim(); if (D[k]) fixed.push([n, k, s.match(/^\s*/)[0], s.match(/\s*$/)[0]]); }
}
function write() {
  document.documentElement.lang = lang; for (const [n, k, a, z, v] of fixed) if (n.nodeType === 3) n.data = a + tr(k) + z; else n.setAttribute(a, tr(k, v));
  for (const [e, [k, v, s]] of live) if (!e.isConnected || e.textContent !== s) live.delete(e); else put(e, k, v);
  document.querySelectorAll('#lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === lang));
}
const box = document.querySelector('#lang'); if (box) for (const [l, [short, name]] of Object.entries(LANGS)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.l = b.lang = l; b.textContent = short; b.title = name; b.setAttribute('aria-label', name); b.onclick = () => setLang(l); box.append(b); }
if (document.body) { collect(document.body); write(); }
