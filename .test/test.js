const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require(path.join('jsdom'));

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const errs = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => errs.push('jsdomError: ' + (e.detail ? e.detail.stack : e.message)));
vc.on('error', (...a) => errs.push('console.error: ' + a.join(' ')));

const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'https://example.test/',
  virtualConsole: vc,
});
const { window } = dom;
const { document } = window;

// тестовые заглушки того, чего в jsdom нет (в браузере это нативно)
window.HTMLElement.prototype.scrollIntoView = function () {};
window.Element.prototype.scrollIntoView = function () {};
window.print = function () {};
window.matchMedia = window.matchMedia || function () { return { matches: false }; };

const $ = s => document.querySelector(s);
const norm = t => String(t).replace(/[\u00a0\u202f\u2009]/g, ' ');
const luminance = hex => {
  const rgb = hex.replace('#','').match(/../g).map(x => parseInt(x, 16) / 255)
    .map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
};
const contrast = (a,b) => { const x=luminance(a), y=luminance(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
const $$ = s => [...document.querySelectorAll(s)];
const click = el => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
const type = (el, v) => { el.value = v; el.dispatchEvent(new window.Event('input', { bubbles: true })); };
const change = (el, v) => { el.value = v; el.dispatchEvent(new window.Event('change', { bubbles: true })); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const T0 = Date.now();

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
};

(async () => {

  console.log('\n0. ЗАСТАВКА');
  const cssAll = [...document.querySelectorAll('style')].map(e => e.textContent).join('\n');
  ok('заставка есть в DOM', !!$('#splash'));
  ok('заставка видима при загрузке (нет классов gone/out)',
     !$('#splash').classList.contains('gone') && !$('#splash').classList.contains('out'));
  ok('заставка — фиксированный слой поверх всего (z-index 500)',
     /\.splash\{[^}]*position:fixed/.test(cssAll) && /\.splash\{[^}]*z-index:500/.test(cssAll));
  ok('фон заставки — фирменный красный #d6001c', /\.splash\{[^}]*#d6001c/i.test(cssAll));
  ok('есть анимация логотипа (@keyframes spMark)', /@keyframes spMark/.test(cssAll));
  ok('есть посимвольная анимация названия (@keyframes spLetter)', /@keyframes spLetter/.test(cssAll));
  ok('название «заказпро» из 8 букв', $$('#splash .sp-name span').length === 8 &&
     $('#splash .sp-name').textContent === 'заказпро', $('#splash .sp-name').textContent);
  ok('у букв каскадные задержки 0.12–0.54 с',
     /\.sp-name span:nth-child\(1\)\{animation-delay:\.12s\}/.test(cssAll) &&
     /\.sp-name span:nth-child\(8\)\{animation-delay:\.54s\}/.test(cssAll));
  ok('есть прогресс-линия на 4.7 с', !!$('#splash .sp-line i') && /animation:barGrow 4\.7s/.test(cssAll));
  ok('есть кольцо-спиннер (@keyframes spSpin)', !!$('#splash .sp-ring') && /@keyframes spSpin/.test(cssAll));
  ok('есть счётчик процентов', !!$('#spPct') && /^\d+%$/.test($('#spPct').textContent), $('#spPct').textContent);
  const st = $('#splash').getAttribute('style') || '';
  ok('у заставки нет дублирующих инлайн-стилей', st === '', st);
  ok('заставка использует высоту видимой области телефона', /\.splash\{height:var\(--app-height\)\}/.test(cssAll));
  ok('критические стили заставки находятся в CSS',
     /\.splash\{[^}]*position:fixed/.test(cssAll) && /\.splash\{[^}]*inset:0/.test(cssAll));
  ok('кнопка «Пропустить» убрана из заставки', !$('#spSkip') && !/Пропустить/.test($('#splash').textContent));
  ok('в CSS не осталось стилей .sp-skip', !/\.sp-skip/.test(cssAll));
  ok('скролл страницы заблокирован на время заставки', document.body.classList.contains('splash-on'));
  ok('заставка объявлена как status для скринридеров', $('#splash').getAttribute('role') === 'status');
  ok('текст статуса загрузки виден', /Готовим демо|Загружаем/.test($('#spTxt').textContent), $('#spTxt').textContent);

  console.log('\n1. ЗАГРУЗКА');
  ok('нет ошибок выполнения при загрузке', errs.length === 0, errs.join(' | '));
  ok('лента заказов отрендерилась', $$('#orderList .ord').length > 0, 'карточек: ' + $$('#orderList .ord').length);
  ok('пагинация 8 карточек на десктопе', $$('#orderList .ord').length === 8, 'факт: ' + $$('#orderList .ord').length);
  ok('счётчик демо-задач не пустой', /Примеров задач: \d+/.test($('#feedCount').textContent), $('#feedCount').textContent);
  ok('10 категорий с ценами', $$('#catGrid .cat').length === 10, String($$('#catGrid .cat').length));
  ok('3 горячих заказа в герое', $$('#heroFeed .mini').length === 3, String($$('#heroFeed .mini').length));
  ok('8 мастеров в каталоге', $$('#masterList .mst').length === 8, String($$('#masterList .mst').length));
  ok('селект категорий заполнен', $$('#fCat option').length === 11, String($$('#fCat option').length));
  ok('8 табов гайда', $$('#guideTabs button').length === 8, String($$('#guideTabs button').length));
  ok('4 промпта с кнопкой копирования', $$('.prompt .copy').length === 4, String($$('.prompt .copy').length));

  console.log('\n2. ФИЛЬТРЫ И ПОИСК');
  const all = $$('#orderList .ord').length;
  click($$('#catGrid .cat')[1]);            // Клининг
  ok('клик по категории показывает скелетон', $$('#orderList .sk').length === 3,
     'скелетонов: ' + $$('#orderList .sk').length);
  await sleep(340);
  const cleaned = $$('#orderList .ord').length;
  ok('после скелетона лента отфильтрована', cleaned > 0 && cleaned < all, `было ${all}, стало ${cleaned}`);
  ok('фильтр синхронизирован с селектом', $('#fCat').value === 'clean', $('#fCat').value);
  ok('карточка категории подсвечена', $$('#catGrid .cat')[1].classList.contains('on'));
  click($('#fReset')); await sleep(340);
  ok('сброс возвращает все заказы', $$('#orderList .ord').length === all, String($$('#orderList .ord').length));

  type($('#fQ'), 'кухн'); await sleep(540);
  ok('поиск по тексту работает', $$('#orderList .ord').length === 2, String($$('#orderList .ord').length));
  ok('поиск нашёл оба совпадения', /кухонный гарнитур/i.test($('#orderList').textContent) && /Генеральная уборка/.test($('#orderList').textContent));
  type($('#fQ'), 'квввв'); await sleep(540);
  ok('пустая выдача показывает заглушку', !!$('#orderList .empty'));
  type($('#fQ'), ''); await sleep(540);

  change($('#fCat'), 'it'); await sleep(340);
  ok('фильтр по категории через селект', $$('#orderList .ord').length === 3, String($$('#orderList .ord').length));
  change($('#fCat'), ''); await sleep(340);

  type($('#fBudget'), '60000'); await sleep(340);
  ok('фильтр по бюджету отсекает дешёвые', $$('#orderList .ord').length === 2, String($$('#orderList .ord').length));
  ok('подпись бюджета обновилась', norm($('#fBudgetV').textContent) === '60 000 ₽', $('#fBudgetV').textContent);
  click($('#fReset')); await sleep(60);

  $$('input[name=ftype]')[1].checked = true;
  $$('input[name=ftype]')[1].dispatchEvent(new window.Event('change', { bubbles: true })); await sleep(340);
  ok('фильтр «срочные» работает', $$('#orderList .ord').length === 6, String($$('#orderList .ord').length));
  click($('#fReset')); await sleep(60);

  change($('#fSort'), 'price_desc'); await sleep(340);
  const prices = $$('#orderList .ord .price').map(e => parseInt(e.textContent.replace(/\D/g, ''), 10));
  ok('сортировка по убыванию бюджета', prices[0] >= prices[1] && prices[0] === 78000, prices.join(','));
  change($('#fSort'), 'new'); await sleep(340);

  console.log('\n3. МОДАЛКИ');
  // Окно обновления может открыться по таймеру во время длинной группы фильтров.
  // В браузере оно перекрывает меню; для изолированной проверки закрываем его.
  if ($('#ovlVer').classList.contains('on')) { click($('#ovlVer [data-close]')); await sleep(320); }
  window.localStorage.setItem('zp-ver', JSON.stringify('1.6'));
  click($('#burger')); await sleep(60);
  ok('бургер открывает меню', $('#ovlMenu').classList.contains('on'));
  click($('#ovlMenu [data-close]')); await sleep(60);
  ok('меню закрывается', !$('#ovlMenu').classList.contains('on'));

  click($('.hdr [data-open="newOrder"]')); await sleep(60);
  // В jsdom синтетический клик может совпасть с окончанием 5-секундной заставки,
  // когда автоматически открывается «Что нового». В реальном браузере заставка
  // перехватывает касания; в тесте просто закрываем служебное окно и повторяем.
  if ($('#ovlVer').classList.contains('on') && !$('#ovlNew').classList.contains('on')) {
    click($('#ovlVer [data-close]')); click($('.hdr [data-open="newOrder"]')); await sleep(60);
  }
  ok('кнопка «+ Заказ» открывает форму (маппинг data-open)', $('#ovlNew').classList.contains('on'));
  click($('#ovlNew [data-close]')); await sleep(60);

  click($('#orderList .ord')); await sleep(60);
  ok('клик по заказу открывает карточку', $('#ovlOrder').classList.contains('on'));
  ok('в карточке есть бюджет', /\d[\d ]* ₽/.test($('#oBody').textContent));
  ok('в карточке есть требования', /Требования/.test($('#oBody').textContent));
  type($('#oMsg'), 'к');
  click($('#oSend')); await sleep(60);
  ok('короткий отклик не проходит валидацию', $('#ovlOrder').classList.contains('on') && $('#oMsg').classList.contains('bad'));
  const before = $$('#orderList .ord')[0].textContent;
  type($('#oMsg'), 'Здравствуйте, готов взять заказ сегодня, опыт 8 лет.');
  click($('#oSend')); await sleep(60);
  ok('отклик отправлен и модалка закрыта', !$('#ovlOrder').classList.contains('on'));
  ok('появился тост', $('#toast').classList.contains('on'), $('#toast').textContent);
  ok('в ленте появился бейдж сохранённого отклика', /отклик сохранён/.test($('#orderList').textContent));
  ok('карточка явно помечена демонстрационной отметкой', /демо-отметка/.test(before));

  click($('#masterList .mst')); await sleep(60);
  ok('профиль мастера открывается', $('#ovlMaster').classList.contains('on'));
  ok('в профиле есть отзывы', /Отзывы/.test($('#mBody').textContent));
  click($('#mFav')); await sleep(60);
  ok('мастер добавляется в локальное избранное', JSON.parse(window.localStorage.getItem('zp-favorites')).length === 1);
  click($('#mInvite')); await sleep(60);
  ok('приглашение закрывает модалку', !$('#ovlMaster').classList.contains('on'));

  click($$('[data-mc]')[1]); await sleep(60);
  ok('фильтр мастеров по категории', $$('#masterList .mst').length > 0 && $$('#masterList .mst').length < 8, String($$('#masterList .mst').length));
  click($$('[data-mc]')[0]); await sleep(60);

  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

  console.log('\n4. НОВЫЙ ЗАКАЗ');
  click($('.hdr [data-open="newOrder"]')); await sleep(60);
  click($('#nSubmit')); await sleep(60);
  ok('пустая форма не публикуется', $('#ovlNew').classList.contains('on') && $$('.err').some(e => e.style.display === 'block'));
  type($('#nTitle'), 'Тестовый заказ для проверки');
  type($('#nDesc'), 'Нужно проверить, что форма публикации заказа работает корректно и заказ попадает в ленту.');
  type($('#nPrice'), '5000');
  click($('#nSubmit')); await sleep(80);
  ok('заказ опубликован и модалка закрыта', !$('#ovlNew').classList.contains('on'));
  ok('новый заказ в начале ленты', /Тестовый заказ/.test($$('#orderList .ord')[0].textContent));
  ok('форма очищена после публикации', $('#nTitle').value === '');
  ok('счётчик вырос на 1', /Примеров задач: 18/.test($('#feedCount').textContent), $('#feedCount').textContent);

  console.log('\n5. ГАЙД');
  ok('первый раздел виден по умолчанию', $('.gp[data-g="1"]').classList.contains('on'));
  click($$('#guideTabs button')[2]); await sleep(60);
  ok('переключение на раздел «Телеграм»', $('.gp[data-g="3"]').classList.contains('on') && !$('.gp[data-g="1"]').classList.contains('on'));
  ok('в разделе есть промпт квалификатора', /квалификатор лидов/i.test($('.gp[data-g="3"] .prompt p').textContent));
  click($$('.gp[data-g="3"] .copy')[0]); await sleep(60);
  ok('кнопка копирования не роняет скрипт', errs.length === 0, errs.join(' | '));
  click($$('#guideTabs button')[7]); await sleep(60);
  ok('переключение на «Быстрый старт»', $('.gp[data-g="8"]').classList.contains('on'));

  console.log('\n6. ИИ-КВАЛИФИКАТОР');
  ok('пример подставлен в поле', $('#leadIn').value.split('\n').length === 6, String($('#leadIn').value.split('\n').length));
  click($('#runAi')); await sleep(80);
  const rows = $$('#aiOut .leadrow');
  ok('обработано 6 сообщений', rows.length === 6, String(rows.length));
  ok('мета-статистика посчитана', /Обработано: <b>6<\/b>/.test($('#aiMeta').innerHTML) || /Обработано/.test($('#aiMeta').textContent), $('#aiMeta').textContent);
  const scores = rows.map(r => parseInt(r.querySelector('.score').textContent, 10));
  ok('сортировка по убыванию оценки', scores.every((s, i) => i === 0 || scores[i - 1] >= s), scores.join(','));
  ok('первый лид горячий (5/5)', scores[0] === 5, 'оценка: ' + scores[0]);
  ok('самый холодный лид — обсуждение', scores[scores.length - 1] <= 2, 'оценка: ' + scores[scores.length - 1]);
  ok('черновики только для тёплых и горячих', $$('#aiOut .leadrow-d').length === rows.length - rows.filter((_, i) => scores[i] < 3).length);
  ok('в черновике подставлен @username', /Здравствуйте, @/.test($('#aiOut .leadrow-d').textContent), $('#aiOut .leadrow-d').textContent.slice(0, 60));
  ok('в черновике подставлена ниша', /ремонт квартир под ключ/.test($('#aiOut .leadrow-d').textContent));
  ok('кнопка копирования таблицы появилась', $('#copyTable').style.display === 'block');
  click($('#copyTable')); await sleep(60);
  ok('копирование таблицы без ошибок', errs.length === 0, errs.join(' | '));
  click($('#clearAi')); await sleep(60);
  ok('очистка работает', $$('#aiOut .leadrow').length === 0 && $('#copyTable').style.display === 'none');
  $('#leadIn').value = '';
  click($('#runAi')); await sleep(60);
  ok('пустой ввод не роняет демо', $$('#aiOut .leadrow').length === 0 && $('#toast').classList.contains('on'));

  console.log('\n7. КАЛЬКУЛЯТОР');
  type($('#msgIn'), '120'); type($('#minIn'), '45');
  const manual = (120 * 45 * 22 / 3600);
  const expect = (manual - 20 * 60 * 22 / 3600).toFixed(1).replace('.', ',');
  ok('экономия посчитана верно (' + expect + ' ч)', $('#saveH').textContent === expect, $('#saveH').textContent);
  ok('текст калькулятора обновился', /Ручной перебор/.test($('#calcTxt').textContent));
  type($('#msgIn'), '500');
  ok('пересчёт при движении ползунка', parseFloat($('#saveH').textContent.replace(',', '.')) > parseFloat(expect.replace(',', '.')), $('#saveH').textContent);

  console.log('\n8. ТЕМА / АДАПТИВ / СЕРВИС');
  const t0 = document.documentElement.getAttribute('data-theme');
  click($('#themeBtn')); await sleep(60);
  ok('тема переключается', document.documentElement.getAttribute('data-theme') !== t0, document.documentElement.getAttribute('data-theme'));
  const themeIcon = $('#themeBtn use') && $('#themeBtn use').getAttribute('href');
  ok('иконка темы обновилась', themeIcon === '#i-sun', String(themeIcon));
  click($('#themeBtn')); await sleep(60);

  Object.defineProperty(window, 'innerWidth', { value: 500, configurable: true });
  window.dispatchEvent(new window.Event('resize')); await sleep(300);
  ok('на мобильной ширине 6 карточек на страницу', $$('#orderList .ord').length === 6, String($$('#orderList .ord').length));
  Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
  window.dispatchEvent(new window.Event('resize')); await sleep(300);
  ok('на десктопе снова 8 карточек', $$('#orderList .ord').length === 8, String($$('#orderList .ord').length));

  click($$('#heroChips .chip')[0]); await sleep(80);
  ok('чип подставляет задачу в форму', $('#qTitle').value.length > 5, $('#qTitle').value);
  $('#qTitle').value = '';

  console.log('\n9. ЖИВАЯ ЛЕНТА');
  await sleep(360); // ждём завершения скелетона (210 мс)
  const n0 = $$('#orderList .ord').length;
  ok('лента отрисована после скелетона', n0 === 8, String(n0));
  ok('скелетон убран', $$('#orderList .sk').length === 0);

  console.log('\n10. ОТСУТСТВИЕ ВНЕШНИХ ЗАВИСИМОСТЕЙ');
  ok('нет внешних <link>', $$('link[rel=stylesheet]').length === 0);
  ok('нет внешних <script src>', $$('script[src]').length === 0);
  ok('нет внешних изображений', $$('img[src^=http]').length === 0);
  ok('есть viewport meta', /width=device-width/.test($('meta[name=viewport]').content));
  ok('viewport учитывает вырезы и экранную клавиатуру',
     /viewport-fit=cover/.test($('meta[name=viewport]').content) &&
     /interactive-widget=resizes-content/.test($('meta[name=viewport]').content));
  ok('основная логика остаётся встроенной без внешних скриптов', html.length > 90000, html.length + ' байт');


  console.log('\n12. СОБСТВЕННАЯ СИСТЕМА ДИЗАЙН-ТОКЕНОВ');
  const css = [...document.querySelectorAll('style')].map(e => e.textContent).join('\n');
  ok('фирменный красный #d6001c', /#d6001c/i.test(css));
  ok('состояния красного hover/pressed (#ff3335 / #ff0002)', /#ff3335/i.test(css) && /#ff0002/i.test(css));
  // палитра проверяется по объявлениям токенов, а не по поиску подстроки
  const tok = (name) => (css.match(new RegExp('--' + name + ':\\s*([^;]+);')) || [])[1];
  ok('фон страницы — светло-красный #f9f3f4', tok('bg') === '#f9f3f4', String(tok('bg')));
  ok('акцент переведён с синего на красный', tok('accent') === '#d6001c', String(tok('accent')));
  ok('синего акцента #0070ff в стилях не осталось', !/#0070ff/i.test(css));
  ok('старого фона #f1f4f9 не осталось', !/#f1f4f9/i.test(css));
  ok('глубокий красный #9c0013 объявлен', tok('red-deep') === '#9c0013', String(tok('red-deep')));
  ok('градиент заставки вынесен в токен --grad-red', /--grad-red:radial-gradient\(125% 105% at 50% -12%,#ff3340 0%,#d6001c 46%,#9c0013 100%\)/.test(css));
  ok('тени с красным подтоном: 0 4px 12px #9c00131a', tok('sh1') === '0 4px 12px #9c00131a', String(tok('sh1')));
  ok('тени с красным подтоном: 0 8px 16px #9c001326', tok('sh2') === '0 8px 16px #9c001326', String(tok('sh2')));
  ok('тени с красным подтоном: 0 12px 24px #9c001338', tok('sh3') === '0 12px 24px #9c001338', String(tok('sh3')));
  ok('старых сине-серых теней #7090b0 не осталось', !/#7090b0/i.test(css));
  ok('базовый easing cubic-bezier(.25,.1,.25,1)', /cubic-bezier\(\.25,\.1,\.25,1\)/.test(css));
  ok('easing leopard cubic-bezier(.35,.1,.1,1)', /cubic-bezier\(\.35,\.1,\.1,1\)/.test(css));
  ok('шрифтовой стек начинается с системного Helvetica Neue', /--sans:"Helvetica Neue"/.test(css));
  ok('кнопки: radius 12px', /--r:12px/.test(css));
  ok('нажатие кнопки scale(.96)', /\.btn:active:not\(:disabled\)\{transform:scale\(\.96\)\}/.test(css));
  ok('есть prefers-reduced-motion', /prefers-reduced-motion/.test(css));
  ok('старых indigo-токенов не осталось', !/--brand:#4f46e5/.test(css));

  console.log('\n13. КАРТОЧКА ЗАКАЗА');
  const c0 = $('#orderList .ord');
  ok('карточка — семантический article', c0.tagName === 'ARTICLE', c0.tagName);
  ok('заголовок карточки доступен с клавиатуры отдельной кнопкой',
     c0.querySelector('.ord-t').tagName === 'BUTTON');
  ok('есть кнопка «Откликнуться»', !!c0.querySelector('.ord-act'));
  ok('есть строка заказчика', !!c0.querySelector('.ord-co') && c0.querySelector('.ord-co').textContent.trim().length > 4,
     c0.querySelector('.ord-co') && c0.querySelector('.ord-co').textContent);
  ok('у заказчика показана форма регистрации', !!c0.querySelector('.ord-co .entity-pill'));
  ok('есть мета-строка с категорией и сроком', /·/.test(c0.querySelector('.ord-meta').textContent));
  ok('чипы-теги вместо старых эмодзи-меток', c0.querySelectorAll('.tag').length >= 1);
  ok('в ленте нет вложенных <button> внутри <button>', !$('#orderList button.ord'));

  console.log('\n14. АНИМАЦИИ И МИКРОВЗАИМОДЕЙСТВИЯ');
  ok('карточки получили класс появления (rv-in)', $$('#orderList .ord.rv-in').length > 0,
     String($$('#orderList .ord.rv-in').length));
  const srt = $$('#sorts .srt');
  ok('4 чипа сортировки', srt.length === 4, String(srt.length));
  click(srt[1]); await sleep(340);
  ok('клик по «Дороже» меняет сортировку', $('#fSort').value === 'price_desc', $('#fSort').value);
  ok('чип сортировки подсвечен', srt[1].classList.contains('on'));
  const p2 = $$('#orderList .ord .price').map(e => parseInt(norm(e.textContent).replace(/\D/g, ''), 10));
  ok('лента пересортирована по убыванию', p2[0] >= p2[1] && p2[0] === 78000, p2.join(','));
  change($('#fCat'), 'clean'); await sleep(40);
  ok('скелетон показывается при смене фильтра', $$('#orderList .sk').length === 3, String($$('#orderList .sk').length));
  await sleep(320);
  ok('скелетон сменяется реальными карточками', $$('#orderList .ord').length > 0 && $$('#orderList .sk').length === 0);
  click($('#fReset')); await sleep(340);

  const btnP = $('.hdr .btn-p');
  btnP.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 40, clientY: 30 }));
  await sleep(30);
  ok('ripple создаётся по нажатию', !!$('.rip'), String($$('.rip').length));
  await sleep(620);
  ok('ripple убирается из DOM', $$('.rip').length === 0);

  Object.defineProperty(window, 'scrollY', { value: 200, configurable: true });
  window.dispatchEvent(new window.Event('scroll')); await sleep(40);
  ok('шапка получает тень при скролле', $('.hdr').classList.contains('scrolled'));
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  window.dispatchEvent(new window.Event('scroll')); await sleep(40);
  ok('тень снимается наверху страницы', !$('.hdr').classList.contains('scrolled'));

  await sleep(1200);
  ok('счётчик примеров заказов досчитал (count-up)', norm($('#stOrders').textContent) === '17', $('#stOrders').textContent);
  ok('счётчик демо-профилей досчитал (count-up)', norm($('#stMasters').textContent) === '8', $('#stMasters').textContent);

  console.log('\n15. ДОСТУПНОСТЬ НОВОЙ РАЗМЕТКИ');
  ok('каждая карточка заказа имеет отдельную кнопку-заголовок',
     $$('#orderList .ord').every(o => o.tagName === 'ARTICLE' && o.querySelector('button.ord-t')));
  ok('у кнопок карточек есть понятный текст', $$('.ord-act').every(b => /^(Откликнуться|Управлять)$/.test(b.textContent.trim())));
  ok('нет карточек без заголовка', $$('#orderList .ord').every(o => o.querySelector('.ord-t').textContent.length > 5));


  console.log('\n16. ЗАСТАВКА: АВТОСКРЫТИЕ И ПОВТОР');
  const waited = 5900 - (Date.now() - T0);
  if (waited > 0) await sleep(waited);
  ok('через 5 с заставка скрыта (класс .gone)', $('#splash') && $('#splash').classList.contains('gone'));
  ok('скрытая заставка не показывается (display:none!important в CSS)',
     /\.splash\.gone\{display:none!important\}/.test(cssAll));
  ok('после скрытия инлайн-стиль display:none выставлен', $('#splash').style.display === 'none');
  ok('блокировка скролла снята', !document.body.classList.contains('splash-on'));
  ok('заставка помечена aria-hidden', $('#splash').getAttribute('aria-hidden') === 'true');
  ok('страница осталась рабочей после заставки', $$('#orderList .ord').length > 0);

  // повторный показ собран вместе с документами в едином правовом центре
  const hub = $('.footer-hub-btn');
  ok('в подвале одна общая вкладка правового центра', !!hub && /Правовой центр и настройки/.test(hub.textContent));
  click(hub); await sleep(60);
  ok('единая вкладка открывает правовой центр', $('#ovlLegal').classList.contains('on'));
  const trg = $('#ovlLegal [data-splash]');
  ok('кнопка заставки находится внутри общей вкладки', !!trg && /заставку/i.test(trg.textContent), trg && trg.textContent.trim());
  click(trg); await sleep(60);
  ok('из общей вкладки заставка показывается снова', !$('#splash').classList.contains('gone') &&
     !$('#splash').classList.contains('out'));
  ok('скролл снова заблокирован', document.body.classList.contains('splash-on'));
  ok('статус загрузки сброшен на первый', /Готовим демо/.test($('#spTxt').textContent), $('#spTxt').textContent);

  // кнопки пропуска больше нет — заставка закрывается только по таймеру
  ok('после повторного показа скролл заблокирован', document.body.classList.contains('splash-on'));
  await sleep(5600);
  ok('повторно показанная заставка закрылась по таймеру 5 с', $('#splash').classList.contains('gone'));
  ok('скролл разблокирован после закрытия', !document.body.classList.contains('splash-on'));

  // отдельный экземпляр DOM — чистая загрузка без ошибок
  const vc2 = new VirtualConsole();
  const errs2 = [];
  vc2.on('jsdomError', e => errs2.push(String(e.detail || e.message)));
  const dom2 = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://e.test/', virtualConsole: vc2 });
  const w2 = dom2.window, d2 = w2.document;
  ok('при чистой загрузке заставка видима (без .gone)', !!d2.querySelector('#splash') &&
     !d2.querySelector('#splash').classList.contains('gone'));
  ok('процент отрисован с нуля', /^\d+%$/.test(d2.querySelector('#spPct').textContent),
     d2.querySelector('#spPct').textContent);
  await sleep(5600);
  ok('процент доходит до 100%', d2.querySelector('#spPct').textContent === '100%',
     d2.querySelector('#spPct').textContent);
  ok('заставка закрылась после отсчёта', d2.querySelector('#splash').classList.contains('gone'));
  ok('инлайн-display снят только при скрытии', d2.querySelector('#splash').style.display === 'none');
  ok('window.showSplash доступна для повторного показа', typeof w2.showSplash === 'function');
  ok('чистая загрузка без ошибок', errs2.length === 0, errs2.join(' | '));
  dom2.window.close();

  // ГЛАВНОЕ: отсчёт не должен идти, пока страница не видима (панель предпросмотра в фоне)
  const vc3 = new VirtualConsole();
  const errs3 = [];
  vc3.on('jsdomError', e => errs3.push(String(e.detail || e.message)));
  const dom3 = new JSDOM(html, { runScripts: 'dangerously', url: 'https://e.test/', virtualConsole: vc3 }); // без pretendToBeVisual → prerender
  const w3 = dom3.window, d3 = w3.document;
  ok('в скрытой вкладке страница считается невидимой', d3.visibilityState !== 'visible', d3.visibilityState);
  await sleep(6500);
  ok('заставка НЕ исчезает, пока страницу не показали (ждёт 6.5 с)',
     !!d3.querySelector('#splash') && !d3.querySelector('#splash').classList.contains('gone'));
  ok('процент не двигается в фоне', d3.querySelector('#spPct').textContent === '0%',
     d3.querySelector('#spPct').textContent);
  // «показываем» страницу — отсчёт должен пойти и завершиться
  Object.defineProperty(d3, 'visibilityState', { value: 'visible', configurable: true });
  Object.defineProperty(d3, 'hidden', { value: false, configurable: true });
  d3.dispatchEvent(new w3.Event('visibilitychange'));
  await sleep(300);
  ok('после показа страницы отсчёт пошёл', d3.querySelector('#spPct').textContent !== '0%',
     d3.querySelector('#spPct').textContent);
  await sleep(5600);
  ok('заставка закрылась через 5 с после показа', d3.querySelector('#splash').classList.contains('gone'));
  ok('третий экземпляр без ошибок', errs3.length === 0, errs3.join(' | '));
  dom3.window.close();


  console.log('\n17. ЕДИНЫЙ КРАСНЫЙ СТИЛЬ (как у заставки)');
  ok('шапка — красный градиент', /\.hdr\{[^}]*linear-gradient\(100deg,#d6001c/.test(cssAll));
  ok('знак логотипа белый с красным текстом (как на заставке)',
     /\.logo-m\{[^}]*background:#fff[^}]*color:var\(--red\)/.test(cssAll));
  ok('герой использует тот же градиент, что и заставка', /\.hero\{[^}]*background:var\(--grad-red\)/.test(cssAll));
  ok('у героя есть свечение и зерно', /\.hero::before\{/.test(cssAll) && /\.hero::after\{/.test(cssAll));
  ok('зерно героя совпадает с заставкой (22px, radial-gradient)',
     /\.hero::after\{[^}]*background-size:22px 22px/.test(cssAll) &&
     /\.sp-grain\{[^}]*background-size:22px 22px/.test(cssAll));
  ok('заголовок героя белый', /\.hero h1\{[^}]*color:#fff/.test(cssAll));
  ok('нижняя навигация красная', /\.bnav\{[^}]*linear-gradient\(100deg,#d6001c/.test(cssAll));
  ok('активный пункт нижней навигации — белая плашка', /\.bn\.on\{color:var\(--red\);background:#fff\}/.test(cssAll));
  ok('подвал — глубокий красный с зерном', /footer\{[^}]*linear-gradient\(160deg,#b80018/.test(cssAll) && /footer::before\{/.test(cssAll));
  ok('тост красный', /#toast\{[^}]*background:var\(--red\)/.test(cssAll));
  ok('чип «срочно» — сплошной красный', /\.tag\.u\{background:var\(--red\);color:#fff\}/.test(cssAll));
  ok('аватары мастеров — красный градиент', /\.ava\{[^}]*linear-gradient\(135deg,#ff3340,#9c0013\)/.test(cssAll));
  ok('калькулятор — красный градиент', /\.calc-out\{[^}]*background:var\(--grad-red\)/.test(cssAll));
  ok('белая кнопка на красном (.btn-w) существует', /\.btn-w\{background:#fff;color:var\(--red\)\}/.test(cssAll));
  ok('в тёмной теме градиент тоже красный', /\[data-theme="dark"\][^}]*--grad-red:radial-gradient\(125% 105% at 50% -12%,#850013/.test(cssAll));
  ok('в ночной теме усилен контраст основного и вторичного текста',
     /--t1:#fff8f9; --t2:#e2c8cc; --t3:#b9959b/.test(cssAll));
  ok('даже приглушённый текст ночной темы проходит WCAG AA на карточках',
     contrast('#b9959b','#1d1416') >= 4.5, contrast('#b9959b','#1d1416').toFixed(2));
  ok('белые карточки героя заменены адаптивной поверхностью темы',
     /\.hero-card\{background:var\(--surface\)/.test(cssAll) && /\.qform\{background:var\(--surface\)/.test(cssAll) &&
     /\.stat\{background:var\(--surface\)/.test(cssAll) && /\.sb\{[^}]*background:var\(--surface\)/.test(cssAll));
  ok('для ночной темы отдельно настроены поля и выбранные вкладки',
     /\[data-theme="dark"\] \.inp/.test(cssAll) && /\[data-theme="dark"\] \.bn\.on/.test(cssAll));
  ok('meta theme-color красный', $('meta[name=theme-color]').getAttribute('content') === '#d6001c',
     $('meta[name=theme-color]').getAttribute('content'));
  const hdr = $('.hdr');
  ok('шапка на месте и содержит логотип', !!hdr && !!hdr.querySelector('.logo-m'));
  ok('кнопка темы в шапке есть', !!$('#themeBtn'));


  console.log('\n18. КЛИЕНТООРИЕНТИРОВАННАЯ СТРУКТУРА');
  const order = [...document.querySelectorAll('main section, main .hero, main > div')].map(e => e.id).filter(Boolean);
  ok('первый экран — до ленты заказов', order.indexOf('prices') > -1 && order.indexOf('feed') > -1 &&
     order.indexOf('prices') < order.indexOf('feed'), order.join(' → '));
  ok('форма постановки задачи на первом экране', !!$('#qForm') && !!$('#qTitle'));
  ok('в форме есть категория, город и бюджет', !!$('#qCat') && !!$('#qCity') && !!$('#qBudget'));
  ok('в форме есть честная кнопка сохранения демо', /Сохранить в демо/.test($('#qForm').textContent));
  ok('есть блок ограничений и принципов из 4 пунктов', $$('.trust .tr').length === 4, String($$('.trust .tr').length));
  ok('есть карточка сценария демонстрации из 3 шагов', $$('.hero-card .nx').length === 3, String($$('.hero-card .nx').length));
  ok('в карточках категорий есть цена «от … ₽»', $$('#catGrid .cat-p').length === 10 &&
     /от \d[\d ]* ₽/.test($('#catGrid').textContent), $('#catGrid .cat-p') && $('#catGrid .cat-p').textContent);
  ok('у категорий есть популярные задачи', $$('#catGrid .cat-a').length === 10);
  ok('есть блок возражений', $$('.objections .ob').length === 3, String($$('.objections .ob').length));
  ok('есть отзывы заказчиков', $$('#revList .rev').length === 6, String($$('#revList .rev').length));
  // 6 отзывов × 5 звёзд; часть пустая — значит оценка считается, а не захардкожена
  ok('в отзывах есть оценка и услуга',
     $$('#revList .stars use').length === 30 && $$('#revList .stars use[href="#i-star-o"]').length > 0 &&
     /Кухня ИКЕА/.test($('#revList').textContent),
     $$('#revList .stars use').length + ' звёзд, пустых ' + $$('#revList .stars use[href="#i-star-o"]').length);
  ok('есть общий рейтинг', !!$('.rate-big') && /4\.9/.test($('.rate-big').textContent));
  ok('раздел «Мастерам» отделён и идёт после отзывов',
     !!$('#pros') && order.indexOf('pros') > order.indexOf('reviews'), order.join(' → '));
  ok('лента заказов внутри пути мастера (после #pros)', order.indexOf('feed') > order.indexOf('pros'));
  ok('гайд — в пути мастера (после #pros)', order.indexOf('guide') > order.indexOf('pros'));
  ok('FAQ из 8 вопросов', $$('#faqList .fq').length === 8, String($$('#faqList .fq').length));
  ok('первый вопрос FAQ раскрыт', $('#faqList .fq').classList.contains('on'));
  ok('у кнопок FAQ есть aria-expanded', $$('#faqList .fq-q').every(b => b.hasAttribute('aria-expanded')));
  ok('есть финальный призыв', !!$('#cta') && /Проверьте сценарий/.test($('#cta').textContent));
  ok('в подвале три понятные колонки', $$('footer .fgrid h4').length === 3 &&
     /Заказчикам/.test($('footer .fgrid').textContent) && /Мастерам/.test($('footer .fgrid').textContent) &&
     /Помощь/.test($('footer .fgrid').textContent));
  ok('липкий CTA для телефона в разметке', !!$('#stick') && /Создать демо-задачу/.test($('#stick').textContent));
  ok('в шапке CTA — «Разместить задачу»', /Разместить задачу/.test($('.hdr .btn-p').textContent));

  // иконки нижней навигации: линейные SVG, наследуют цвет (белые на красном)
  const bns = $$('.bnav .bn');
  ok('в нижней навигации 5 пунктов', bns.length === 5, String(bns.length));
  ok('подписи: Главная, Заказы, Задача, Мастера, Кабинет',
     bns.map(b => b.querySelector(':scope > span').textContent.trim()).join(',') === 'Главная,Заказы,Задача,Мастера,Кабинет',
     bns.map(b => b.querySelector(':scope > span').textContent.trim()).join(','));
  click($('.bn[data-tab="orders"]')); await sleep(60);
  ok('клик переключает активную нижнюю вкладку', $('.bn[data-tab="orders"]').classList.contains('on') &&
     $('.bn[data-tab="orders"]').getAttribute('aria-current') === 'page');
  ok('у каждого пункта SVG-иконка', bns.every(b => b.querySelector('i.bi svg')),
     String(bns.filter(b => b.querySelector('i.bi svg')).length));
  ok('иконки красятся через currentColor (значит белые на красном)',
     bns.every(b => b.querySelector('svg').getAttribute('stroke') === 'currentColor'));
  ok('иконки — контурные, без заливки', bns.every(b => b.querySelector('svg').getAttribute('fill') === 'none'));
  ok('эмодзи в нижней навигации не осталось',
     !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test($('.bnav').textContent));
  ok('иконки скрыты от скринридеров (aria-hidden)', bns.every(b => b.querySelector('svg').getAttribute('aria-hidden') === 'true'));
  ok('подписи пунктов не пустые', bns.every(b => b.textContent.trim().length > 3));
  ok('в CSS задан размер иконок', /\.bn svg\{width:22px;height:22px/.test(cssAll));
  ok('навигация ведёт по пути клиента', /#prices/.test($('#nav').innerHTML) && /#faq/.test($('#nav').innerHTML) &&
     /#pros/.test($('#nav').innerHTML));

  // поведение: публикация задачи с первого экрана
  $('#qTitle').value = 'Повесить карниз и шторы в гостиной';
  $('#qCat').value = 'remont';
  $('#qBudget').value = '3 000 – 10 000 ₽';
  $('#qAgree').checked = true;   // с ver 1.1 без согласия данные не принимаем
  $('#qForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(400); // ждём завершения скелетона
  ok('задача с первого экрана попала в ленту', /Повесить карниз/.test($('#orderList').textContent));
  // общий счётчик растёт ещё и от «живой ленты», поэтому проверяем именно свою задачу
  ok('своя задача в ленте ровно одна (без дублей)',
     $$('#orderList .ord').filter(o => /Повесить карниз/.test(o.textContent)).length === 1,
     String($$('#orderList .ord').filter(o => /Повесить карниз/.test(o.textContent)).length));
  ok('своя задача стоит первой в ленте', /Повесить карниз/.test($('#orderList .ord .ord-t').textContent));
  ok('форма очищена после публикации', $('#qTitle').value === '');
  ok('показан тост об успехе', $('#toast').classList.contains('on'), $('#toast').textContent);

  // валидация формы
  $('#qTitle').value = 'мало';
  $('#qForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(60);
  ok('короткая задача не публикуется', $('#qErr').classList.contains('on'));
  $('#qTitle').value = 'Достаточно длинное описание задачи';
  $('#qTitle').dispatchEvent(new window.Event('input', { bubbles: true }));
  ok('ошибка снимается при вводе', !$('#qErr').classList.contains('on'));
  $('#qTitle').value = '';

  // FAQ-аккордеон
  const q2 = $$('#faqList .fq-q')[2];
  click(q2); await sleep(60);
  ok('клик по вопросу раскрывает его', q2.parentNode.classList.contains('on'));
  ok('остальные вопросы сворачиваются', $$('#faqList .fq.on').length === 1);
  ok('aria-expanded обновляется', q2.getAttribute('aria-expanded') === 'true' &&
     $$('#faqList .fq-q')[0].getAttribute('aria-expanded') === 'false');

  // карточка цены открывает форму с выбранной категорией
  click($$('#catGrid .cat')[1]); await sleep(80);
  ok('клик по цене открывает форму задачи', $('#ovlNew').classList.contains('on'));
  ok('категория предзаполнена', $('#nCat').value === $$('#catGrid .cat')[1].getAttribute('data-price'), $('#nCat').value);
  click($('#ovlNew [data-close]')); await sleep(60);

  // кнопка «я мастер» сразу показывает нужный кабинет, а не прячет его внизу страницы
  click($('#qPro')); await sleep(80);
  ok('кнопка «я мастер» открывает вход в кабинет исполнителя',
     $('#ovlAuth').classList.contains('on') && /исполнителя/i.test($('#accSubtitle').textContent));
  click($('#ovlAuth [data-close]')); await sleep(340);
  window.localStorage.removeItem('zp-intended-role');

  console.log('\n19. SVG-ИКОНКИ ВМЕСТО ЭМОДЗИ');
{
  const syms = new Set($$('symbol').map(s => s.id));
  ok('есть спрайт с символами', syms.size >= 40, String(syms.size));
  const uses = $$('use');
  ok('все <use> указывают на существующие символы',
     uses.every(u => syms.has(u.getAttribute('href').slice(1))),
     String(uses.filter(u => !syms.has(u.getAttribute('href').slice(1))).length) + ' битых');
  ok('иконок в DOM больше сотни', uses.length > 100, String(uses.length));

  const vis = $$('.vi');
  ok('иконки невидимы для скринридеров (aria-hidden)', vis.every(v => v.getAttribute('aria-hidden') === 'true'));
  ok('иконки красятся через currentColor', $$('symbol').length > 0 && /stroke:currentColor/.test(cssAll));
  ok('эмодзи-иконок в разметке не осталось',
     !/[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F2FF}]/u.test($('body').textContent),
     ($('body').textContent.match(/[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F2FF}]/gu) || []).join(''));

  ok('у всех 10 категорий своя иконка', $$('#catGrid .cat-i svg.vi').length === 10,
     String($$('#catGrid .cat-i svg.vi').length));
  ok('иконки категорий различаются',
     new Set($$('#catGrid .cat-i use').map(u => u.getAttribute('href'))).size === 10);
  ok('иконки в чипах категорий', $$('#mCat .chip svg.vi').length === 10,
     String($$('#mCat .chip svg.vi').length));
  ok('в блоке доверия иконки, а не эмодзи', $$('.tr-i svg.vi').length === 4,
     String($$('.tr-i svg.vi').length));
  ok('в шагах «как это работает» иконки', $$('.step .ic svg.vi').length === 4,
     String($$('.step .ic svg.vi').length));
  ok('кнопки «закрыть» с иконкой', $$('[data-close] .vi, .iconbtn .vi').length >= 5);
  ok('звёзды рейтинга собраны из SVG', $$('.stars use[href="#i-star"]').length >= 30,
     String($$('.stars use[href="#i-star"]').length));
  ok('пустые звёзды — контурные', $$('use[href="#i-star-o"]').length > 0,
     String($$('use[href="#i-star-o"]').length));
  ok('галочки верификации — SVG', $$('.vf svg.vi').length >= 6, String($$('.vf svg.vi').length));
  ok('теги карточки заказа с иконками', $$('#orderList .tag svg.vi').length > 0,
     String($$('#orderList .tag svg.vi').length));
  // тема к этому моменту светлая (её переключали раньше) — проверяем оба состояния
  ok('в светлой теме иконка — луна', $('#themeBtn use').getAttribute('href') === '#i-moon',
     $('#themeBtn use').getAttribute('href'));
  click($('#themeBtn')); await sleep(60);
  ok('в тёмной теме иконка — солнце', $('#themeBtn use').getAttribute('href') === '#i-sun',
     $('#themeBtn use').getAttribute('href'));
  click($('#themeBtn')); await sleep(60);
  ok('иконка темы вернулась к луне', $('#themeBtn use').getAttribute('href') === '#i-moon');
  ok('в меню иконки у каждого пункта', $$('.stk-n svg.vi').length >= 7,
     String($$('.stk-n svg.vi').length));
  ok('спрайт не занимает места', /\.sprite\{position:absolute;width:0;height:0/.test(cssAll));
}

console.log('\n20. VER 1.6: МОБИЛЬНАЯ ВЕРСИЯ, ПРАВО, ДВА ЛОКАЛЬНЫХ КАБИНЕТА');
{
  // --- версия и список изменений
  ok('в подвале указана версия 1.6', $('#fVer').textContent === 'ver 1.6', $('#fVer').textContent);
  ok('версия 1.6 продублирована в метаданных приложения', $('meta[name="application-version"]').getAttribute('content') === '1.6');
  ok('список изменений отрисован', $$('#clList .cl li').length >= 6,
     String($$('#clList .cl li').length));
  ok('в списке есть заголовок ver 1.2', /ver 1\.2/.test($('#clList').textContent));
  ok('в окне обновления есть инструкции для iPhone и Android',
     /iPhone/.test($('#ovlVer').textContent) && /Android/.test($('#ovlVer').textContent) &&
     /старый ярлык/i.test($('#ovlVer').textContent));

  // --- iOS / Android
  ok('подключён web app manifest', $('link[rel="manifest"]').getAttribute('href') === 'manifest.webmanifest');
  ok('есть Apple touch icon', $('link[rel="apple-touch-icon"]').getAttribute('href') === 'apple-touch-icon.png');
  ok('мобильные иконки существуют',
     ['apple-touch-icon.png','icon-192.png','icon-512.png','icon.svg','manifest.webmanifest']
       .every(f => fs.existsSync(path.join(root, f))));
  ok('safe-area учитывает все четыре стороны',
     ['top','right','bottom','left'].every(side => cssAll.includes('safe-area-inset-' + side)));
  ok('поля на телефоне имеют шрифт 16px против автозума Safari',
     /\.inp,select\.inp,textarea\.inp,\.qf-f select,#aPhone\{font-size:16px\}/.test(cssAll));
  ok('элементы управления имеют мобильную зону нажатия 44px', /min-height:44px/.test(cssAll));
  ok('бюджет вызывает цифровую клавиатуру', $('#nPrice').getAttribute('inputmode') === 'numeric');
  ok('SMS-код поддерживает one-time-code',
     $$('#authStep2 .cd').some(i => i.getAttribute('autocomplete') === 'one-time-code') &&
     $$('#authStep2 .cd').every(i => i.getAttribute('inputmode') === 'numeric'));
  ok('мобильная клавиатура учтена через VisualViewport', /window\.visualViewport/.test(html));

  // --- согласие на cookie
  ok('баннер согласия есть в разметке', !!$('#cbar'));
  ok('есть кнопки «Принять» и «Только необходимые»', !!$('#cAll') && !!$('#cOnly'));
  await sleep(1400);
  ok('баннер показывается сам', $('#cbar').classList.contains('on'));
  click($('#cAll')); await sleep(60);
  ok('после принятия баннер скрыт', !$('#cbar').classList.contains('on'));
  ok('ознакомление записано с датой и версией',
     JSON.parse(window.localStorage.getItem('zp-consent')).ver === '1.6' &&
     !!JSON.parse(window.localStorage.getItem('zp-consent')).at);

  // --- юридические документы
  ok('есть политика обработки ПДн', !!$('#ovlPolicy') && /152-ФЗ/.test($('#ovlPolicy').textContent));
  ok('шаблон согласия оформлен отдельным документом и честно помечен',
     /Незаполненный шаблон/.test($('#ovlConsent').textContent) &&
     /оформляется отдельно/i.test($('#ovlConsent').textContent));
  ok('в документах отмечены незаполненные реквизиты', /\[ИНН\]/.test($('#ovlPolicy').textContent));
  ok('в политике есть пункт про локализацию', /Локализация/.test($('#ovlPolicy').textContent));
  ok('в политике есть пункт про cookie', /Cookie/.test($('#ovlPolicy').textContent));
  ok('разрозненные ссылки подвала собраны в одну вкладку',
     $$('.footer-legal > *').length === 1 && $$('footer [data-doc], footer [data-splash]').length === 0,
     'элементов: '+$$('.footer-legal > *').length);
  click($('.footer-hub-btn')); await sleep(60);
  ok('в общей вкладке собраны заставка и документы',
     !!$('#ovlLegal [data-splash]') && $$('#ovlLegal [data-doc]').length === 4);
  click($('#ovlLegal [data-doc="policy"]')); await sleep(60);
  ok('политика открывается из общей вкладки', $('#ovlPolicy').classList.contains('on'));
  click($('#ovlPolicy [data-close]')); await sleep(60);

  // --- чекбокс согласия не предзаполнен (152-ФЗ ст. 9)
  // 152-ФЗ ст. 9: галочка не должна быть проставлена заранее. Проверяем разметку,
  // а не состояние — к этому моменту предыдущие тесты уже ставили галочку вручную.
  ok('в разметке нет заранее проставленной галочки согласия',
     !/<input[^>]*id="qAgree"[^>]*checked/i.test(html) &&
     !/<input[^>]*id="aAgree"[^>]*checked/i.test(html));

  // --- форма задачи без согласия
  const ordBefore = $$('#orderList .ord').length;
  $('#qTitle').value = 'Проверить работу согласия на обработку данных';
  $('#qAgree').checked = false;
  $('#qForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(400);
  ok('без согласия задача НЕ публикуется',
     !$$('#orderList .ord').some(o => /Проверить работу согласия/.test(o.textContent)));
  ok('показана ошибка про согласие', $('#qAgreeErr').classList.contains('on'));
  $('#qAgree').checked = true;
  $('#qForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(400);
  ok('с согласием задача публикуется',
     $$('#orderList .ord').some(o => /Проверить работу согласия/.test(o.textContent)));
  ok('факт согласия попал в журнал',
     (JSON.parse(window.localStorage.getItem('zp-consent-log')) || []).some(x => x.where === 'task'));

  // --- аккаунт
  click($('#accBtn')); await sleep(60);
  ok('модалка аккаунта открывается', $('#ovlAuth').classList.contains('on'));
  $('#aPhone').value = '89001234567';
  $('#aPhone').dispatchEvent(new window.Event('input', { bubbles: true }));
  ok('номер приводится к маске +7', $('#aPhone').value === '+7 900 123-45-67', $('#aPhone').value);
  click($('#aSend')); await sleep(60);
  ok('без подтверждения локального сохранения код не создаётся', /локальное сохранение/i.test($('#aErr').textContent));
  $('#aAgree').checked = true;
  $('#aPhone').value = '+7 900';
  $('#aPhone').dispatchEvent(new window.Event('input', { bubbles: true }));
  click($('#aSend')); await sleep(60);
  ok('короткий номер отклоняется', $('#aErr').classList.contains('on'));
  $('#aPhone').value = '89001234567';
  $('#aPhone').dispatchEvent(new window.Event('input', { bubbles: true }));
  click($('#aSend')); await sleep(60);
  ok('шаг ввода кода показан', $('#authStep2').style.display !== 'none');
  const code = $('#aDemoCode').textContent;
  ok('код — 4 цифры', /^\d{4}$/.test(code), code);
  ok('демо-режим подписан честно', /SMS не отправлялась/.test($('#aDemoBox').textContent) &&
     /сервера и шлюза нет/.test($('#aDemoBox').textContent));
  ok('есть таймер повторной отправки', /Повторная отправка через \d+ с/.test($('#aResend').textContent),
     $('#aResend').textContent);
  const cds = $$('#authStep2 .cd');
  ok('полей для кода четыре', cds.length === 4, String(cds.length));
  '0000'.split('').forEach((c, i) => { cds[i].value = c; });
  click($('#aVerify')); await sleep(60);
  ok('неверный код отклоняется', /Неверный код/.test($('#aCodeErr').textContent));
  ok('поля кода очищаются после ошибки', cds.every(i => i.value === ''));
  code.split('').forEach((c, i) => { cds[i].value = c; });
  click($('#aVerify')); await sleep(60);
  ok('аккаунт сохранён', !!JSON.parse(window.localStorage.getItem('zp-acc')));
  ok('показан локальный демо-аккаунт', /Локальный демо-аккаунт/.test($('#accState').textContent));
  ok('журнал подтверждений содержит auth',
     (JSON.parse(window.localStorage.getItem('zp-consent-log')) || []).some(x => x.where === 'auth'));

  // --- полноценный локальный кабинет заказчика
  ok('панель кабинета показана после входа', $('#cabinetPanel').style.display !== 'none');
  ok('переключатель явно показывает заказчика и исполнителя',
     $$('#cabRoleSwitch [data-cab-role]').length === 2 && /Я заказчик/.test($('#cabRoleSwitch').textContent) && /Я исполнитель/.test($('#cabRoleSwitch').textContent));
  ok('в кабинете заказчика 7 разделов', $$('#cabTabs [data-cab-tab]').length === 7,
     String($$('#cabTabs [data-cab-tab]').length));
  click($('[data-cab-tab="orders"]')); await sleep(60);
  ok('раздел «Мои заявки» показывает сохранённые заявки', $$('#cabBody .app-card').length >= 3,
     String($$('#cabBody .app-card').length));
  ok('заявки переживают работу интерфейса в localStorage',
     (JSON.parse(window.localStorage.getItem('zp-my-orders')) || []).length >= 3);

  // профиль и форма регистрации
  click($('[data-cab-tab="profile"]')); await sleep(60);
  type($('#cabName'), 'ООО Тестовый заказчик');
  type($('#cabCity'), 'Казань');
  change($('#cabEntityType'), 'ooo');
  type($('#cabInn'), '1650001234');
  type($('#cabActivity'), 'Ремонт и обслуживание офисов');
  click($('[data-cab-profile-save]')); await sleep(60);
  const savedProfile = JSON.parse(window.localStorage.getItem('zp-profile'));
  ok('профиль сохраняет имя и форму регистрации',
     savedProfile.name === 'ООО Тестовый заказчик' && savedProfile.entityType === 'ooo' && savedProfile.inn === '1650001234');

  // баланс заказчика: пополнение 1:1 и резерв бюджета
  click($('[data-cab-tab="finance"]')); await sleep(60);
  ok('в балансе заказчика явно указано пополнение без комиссии', /без комиссии/i.test($('#cabBody').textContent));
  type($('#customerTopupAmount'), '30000');
  click($('[data-finance-customer-topup]')); await sleep(60);
  let finance = JSON.parse(window.localStorage.getItem('zp-finance'));
  ok('30 000 ₽ зачисляются заказчику ровно 1:1',
     finance.customerBalance === 30000 && finance.customerDeposited === 30000,
     JSON.stringify(finance));
  click($('[data-cab-tab="orders"]')); await sleep(60);
  const fundButton = $('[data-cab-fund-order]');
  ok('у незарезервированной заявки есть действие бюджета', !!fundButton);
  click(fundButton); await sleep(60);
  finance = JSON.parse(window.localStorage.getItem('zp-finance'));
  ok('бюджет заявки переносится из доступного баланса в резерв',
     finance.customerReserved > 0 && finance.customerBalance < 30000,
     JSON.stringify(finance));
  const reserveBeforeNew = finance.customerReserved;
  click($('.hdr [data-open="newOrder"]')); await sleep(80);
  type($('#nTitle'), 'Автоматически зарезервированный заказ');
  type($('#nDesc'), 'Проверяем обязательное резервирование бюджета зарегистрированного заказчика при публикации.');
  type($('#nPrice'), '5000');
  click($('#nSubmit')); await sleep(100);
  const fundedOrder = (JSON.parse(window.localStorage.getItem('zp-my-orders')) || []).find(o => o.title === 'Автоматически зарезервированный заказ');
  finance = JSON.parse(window.localStorage.getItem('zp-finance'));
  ok('новая заявка зарегистрированного заказчика автоматически резервирует весь бюджет',
     fundedOrder && fundedOrder.funded === 5000 && finance.customerReserved === reserveBeforeNew + 5000,
     JSON.stringify({ fundedOrder, finance }));
  click($('#accBtn')); await sleep(80);
  click($(`[data-cab-pay-customer="${fundedOrder.id}"]`)); await sleep(60);
  ok('заказчик может зафиксировать оплату из ранее созданного резерва', $('#ovlPayment').classList.contains('on'));
  $('#paymentConfirm').checked = true;
  $('#paymentForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(420);
  let pendingOrder = (JSON.parse(window.localStorage.getItem('zp-my-orders')) || []).find(o => o.id === fundedOrder.id);
  let settlements = JSON.parse(window.localStorage.getItem('zp-settlements')) || [];
  finance = JSON.parse(window.localStorage.getItem('zp-finance'));
  ok('подтверждение заказчика хранится отдельно и ещё не списывает резерв',
     pendingOrder && pendingOrder.paymentStatus === 'none' && finance.customerReserved === reserveBeforeNew + 5000 &&
     settlements.some(s => s.orderId === String(fundedOrder.id) && s.customer.confirmed && !s.master.confirmed),
     JSON.stringify({ pendingOrder, settlements, finance }));
  click($('#cabRoleSwitch [data-cab-role="master"]')); await sleep(80);
  click($('[data-cab-tab="finance"]')); await sleep(60);
  const customerSettlementCard = $$('.settlement-card').find(c => /Автоматически зарезервированный заказ/.test(c.textContent));
  ok('исполнитель видит ожидающую сверку заказчика в своём кабинете',
     !!customerSettlementCard && /Ждём исполнителя/.test(customerSettlementCard.textContent));
  click(customerSettlementCard.querySelector('[data-settlement-open]')); await sleep(60);
  ok('в форме показаны независимые состояния двух сторон',
     $$('#paymentParties .payment-party').length === 2 && /Подтверждено/.test($('#paymentParties').textContent) && /Ожидается/.test($('#paymentParties').textContent));
  $('#paymentConfirm').checked = true;
  $('#paymentForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(420);
  const paidOrder = (JSON.parse(window.localStorage.getItem('zp-my-orders')) || []).find(o => o.id === fundedOrder.id);
  finance = JSON.parse(window.localStorage.getItem('zp-finance'));
  settlements = JSON.parse(window.localStorage.getItem('zp-settlements')) || [];
  ok('только совпадение двух подтверждений погашает резерв и завершает заявку',
     paidOrder && paidOrder.paymentStatus === 'paid' && paidOrder.status === 'done' && finance.customerReserved === reserveBeforeNew &&
     settlements.some(s => s.orderId === String(fundedOrder.id) && s.finalizedAt),
     JSON.stringify({ paidOrder, finance, settlements }));
  click($('#cabRoleSwitch [data-cab-role="customer"]')); await sleep(80);
  click($('[data-cab-tab="analytics"]')); await sleep(60);
  ok('статистика заказчика показывает оборот, средний бюджет и критерии',
     /оборот бюджетов/i.test($('#cabBody').textContent) && /средний бюджет/i.test($('#cabBody').textContent) && /категориям/i.test($('#cabBody').textContent));
  click($('[data-cab-tab="favorites"]')); await sleep(60);
  ok('избранный мастер показан с уникальным фото', $$('#cabBody .fav-card').length === 1 &&
     /^assets\/avatars\//.test($('#cabBody .fav-card img').getAttribute('src')));

  // отдельный кабинет исполнителя
  click($('#cabRoleSwitch [data-cab-role="master"]')); await sleep(80);
  ok('переключение открывает обзор исполнителя',
     $('#cabRoleSwitch [data-cab-role="master"]').classList.contains('on') && /Кабинет исполнителя/.test($('#cabBody').textContent));
  ok('у исполнителя свои 7 вкладок',
     $$('#cabTabs [data-cab-tab]').length === 7 && !!$('[data-cab-tab="jobs"]') && !!$('[data-cab-tab="replies"]'));
  click($('[data-cab-tab="replies"]')); await sleep(60);
  ok('раздел исполнителя показывает локальный отклик', $$('#cabBody .app-card').length >= 1 &&
     /не отправлялись на сервер/i.test($('#cabBody').textContent));
  const acceptJob = $('[data-cab-job-accept]');
  ok('из отклика можно добавить заказ в работу', !!acceptJob);
  click(acceptJob); await sleep(60);
  let jobsNow = JSON.parse(window.localStorage.getItem('zp-master-jobs')) || [];
  ok('заказ появился в работе исполнителя', jobsNow.length === 1 && $$('#cabBody .app-card').length === 1);

  // Изолируем исполнительскую часть от зачисления по предыдущей проверке заказчика.
  finance = JSON.parse(window.localStorage.getItem('zp-finance'));
  Object.assign(finance, { masterBalance:0, masterDebt:0, masterEarned:0, masterCash:0, masterCashOffset:0, masterCommission:0, masterWithdrawn:0 });
  window.localStorage.setItem('zp-finance', JSON.stringify(finance));
  const acceptedJob = jobsNow[0];
  const payJob = $('[data-cab-pay-master]');
  click(payJob); await sleep(60);
  ok('у исполнителя открывается форма фиксации оплаты', $('#ovlPayment').classList.contains('on'));
  ok('форма объясняет независимые подтверждения и спор при несовпадении',
     /Заказчик отдельно подтверждает/.test($('#ovlPayment').textContent) && /Исполнитель подтверждает отдельно/.test($('#ovlPayment').textContent) &&
     /Расхождение блокирует вывод/.test($('#ovlPayment').textContent) && /как исполнитель/.test($('#paymentConfirmText').textContent));
  change($('#paymentMethod'), 'cash');
  $('#paymentConfirm').checked = true;
  $('#paymentForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(420);
  finance = JSON.parse(window.localStorage.getItem('zp-finance'));
  settlements = JSON.parse(window.localStorage.getItem('zp-settlements')) || [];
  const cashPending = settlements.find(s => s.orderId === String(acceptedJob.orderId) && !s.finalizedAt);
  ok('подтверждение исполнителя не начисляет доход до ответа заказчика',
     cashPending && cashPending.master.confirmed && !cashPending.customer.confirmed && finance.masterEarned === 0 && finance.masterDebt === 0,
     JSON.stringify({ cashPending, finance }));
  type($('#masterWithdrawAmount'), '100'); click($('[data-finance-withdraw]')); await sleep(40);
  ok('ожидающее подтверждение блокирует учебный вывод', /завершите двухстороннюю сверку/i.test($('#toast').textContent), $('#toast').textContent);

  // Заказчик намеренно указывает другую сумму: расчёт не проводится, появляется спор.
  click($('#cabRoleSwitch [data-cab-role="customer"]')); await sleep(80);
  click($('[data-cab-tab="finance"]')); await sleep(60);
  let cashSettlementCard = $$('.settlement-card').find(c => c.textContent.includes(acceptedJob.title));
  ok('заказчик видит подтверждение исполнителя в очереди сверки', !!cashSettlementCard && /Ждём заказчика/.test(cashSettlementCard.textContent));
  click(cashSettlementCard.querySelector('[data-settlement-open]')); await sleep(60);
  type($('#paymentAmount'), String(Math.max(100, acceptedJob.price - 100)));
  change($('#paymentMethod'), 'cash'); $('#paymentConfirm').checked = true;
  $('#paymentForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(420);
  finance = JSON.parse(window.localStorage.getItem('zp-finance'));
  settlements = JSON.parse(window.localStorage.getItem('zp-settlements')) || [];
  let disputed = settlements.find(s => s.id === cashPending.id);
  ok('несовпадение суммы создаёт спор без движения баланса',
     disputed && disputed.status === 'dispute' && /Расхождение/.test(disputed.reason) && finance.masterEarned === 0 && finance.masterDebt === 0,
     JSON.stringify({ disputed, finance }));

  // Заказчик исправляет только свою запись; совпадение завершает расчёт один раз.
  cashSettlementCard = $$('.settlement-card').find(c => c.textContent.includes(acceptedJob.title));
  click(cashSettlementCard.querySelector('[data-settlement-open]')); await sleep(60);
  type($('#paymentAmount'), String(acceptedJob.price));
  change($('#paymentMethod'), 'cash'); $('#paymentConfirm').checked = true;
  $('#paymentForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(420);
  finance = JSON.parse(window.localStorage.getItem('zp-finance'));
  settlements = JSON.parse(window.localStorage.getItem('zp-settlements')) || [];
  disputed = settlements.find(s => s.id === cashPending.id);
  ok('совпавшая наличная оплата входит в оборот и завершается один раз',
     disputed && disputed.finalizedAt && finance.masterEarned === acceptedJob.price && finance.masterCash === acceptedJob.price &&
     finance.transactions.some(t => t.kind === 'cash'), JSON.stringify({ disputed, finance }));
  ok('при нулевом балансе вся наличная сумма становится задолженностью по зачёту',
     finance.masterBalance === 0 && finance.masterDebt === acceptedJob.price && finance.masterCashOffset === acceptedJob.price,
     JSON.stringify(finance));

  click($('#cabRoleSwitch [data-cab-role="master"]')); await sleep(80);
  click($('[data-cab-tab="finance"]')); await sleep(60);
  type($('#masterWithdrawAmount'), '100'); click($('[data-finance-withdraw]')); await sleep(40);
  ok('задолженность по наличному зачёту блокирует учебный вывод', /Сначала погасите/.test($('#toast').textContent), $('#toast').textContent);
  type($('#masterTopupAmount'), String(acceptedJob.price)); click($('[data-finance-master-topup]')); await sleep(60);
  finance = JSON.parse(window.localStorage.getItem('zp-finance'));
  ok('пополнение исполнителя сначала полностью гасит наличный зачёт',
     finance.masterDebt === 0 && finance.masterBalance === 0, JSON.stringify(finance));

  // Переход через бесплатный порог: 9 500 + 2 000, комиссия 450 ₽; баланса 2 450 ₽ хватает на principal + fee.
  finance.masterEarned = 9500; finance.masterBalance = 2450; finance.masterDebt = 0; finance.masterCommission = 0;
  const cashOffsetBeforeThreshold = finance.masterCashOffset;
  window.localStorage.setItem('zp-finance', JSON.stringify(finance));
  const jobsForThreshold = JSON.parse(window.localStorage.getItem('zp-master-jobs')) || [];
  jobsForThreshold.push({ id:'job-threshold', orderId:'threshold', title:'Заказ для проверки порога', city:'Казань', cat:'remont',
    price:2000, customer:'ООО Проверка', customerType:'ooo', status:'accepted', paidAmount:0, paymentMethod:'', acceptedAt:new Date().toISOString() });
  window.localStorage.setItem('zp-master-jobs', JSON.stringify(jobsForThreshold));
  click($('[data-cab-tab="jobs"]')); await sleep(60);
  click($('[data-cab-pay-master="job-threshold"]')); await sleep(60);
  change($('#paymentMethod'), 'cash'); $('#paymentConfirm').checked = true;
  $('#paymentForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(420);
  type($('#masterWithdrawAmount'), '100'); click($('[data-finance-withdraw]')); await sleep(40);
  ok('новая несверенная операция снова блокирует вывод', /завершите двухстороннюю сверку/i.test($('#toast').textContent));
  click($('#cabRoleSwitch [data-cab-role="customer"]')); await sleep(80);
  click($('[data-cab-tab="finance"]')); await sleep(60);
  const thresholdCard = $$('.settlement-card').find(c => /Заказ для проверки порога/.test(c.textContent));
  click(thresholdCard.querySelector('[data-settlement-open]')); await sleep(60);
  change($('#paymentMethod'), 'cash'); $('#paymentConfirm').checked = true;
  $('#paymentForm').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await sleep(420);
  finance = JSON.parse(window.localStorage.getItem('zp-finance'));
  ok('после порога комиссия равна 30% только от превышения',
     finance.masterEarned === 11500 && finance.masterCommission === 450,
     JSON.stringify(finance));
  ok('при достаточном балансе списываются наличный principal и комиссия без долга',
     finance.masterBalance === 0 && finance.masterDebt === 0 && finance.masterCashOffset === cashOffsetBeforeThreshold + 2000,
     JSON.stringify(finance));
  click($('#cabRoleSwitch [data-cab-role="master"]')); await sleep(80);
  click($('[data-cab-tab="finance"]')); await sleep(60);
  ok('тариф показывает бесплатные отклики, порог 10 000 ₽ и 30%',
     /0 ₽/.test($('#cabBody').textContent) && /10 000 ₽/.test(norm($('#cabBody').textContent)) && /30%/.test($('#cabBody').textContent));
  ok('формула комиссии применяется только к превышению порога',
     /taxableAfter-taxableBefore/.test(html) && /COMMISSION_RATE=\.30/.test(html));
  click($('[data-cab-tab="analytics"]')); await sleep(60);
  ok('статистика исполнителя показывает доход, средний чек и наличные',
     /подтверждённый оборот/i.test($('#cabBody').textContent) && /средний чек/i.test($('#cabBody').textContent) && /наличными/i.test($('#cabBody').textContent));
  click($('[data-cab-tab="privacy"]')); await sleep(60);
  ok('в разделе данных есть экспорт и полное удаление', !!$('[data-cab-export]') && !!$('[data-cab-delete-all]'));
  ok('в кабинете видны четыре правовых документа', $$('#cabBody [data-doc]').length === 4,
     String($$('#cabBody [data-doc]').length));
  ok('счётчик активности кабинета показан', $('#cabBadge').style.display === 'grid' && $('#cabBadge').textContent.trim() !== '');

  click($('#aOut')); await sleep(60);
  ok('выход из аккаунта работает', window.localStorage.getItem('zp-acc') === null);
  ok('выход не удаляет заявки пользователя', (JSON.parse(window.localStorage.getItem('zp-my-orders')) || []).length >= 3);
}

console.log('\n21. VER 1.6: НАВИГАЦИЯ, ПОРТРЕТЫ, ПРАВОВАЯ ПРОЗРАЧНОСТЬ');
{
  const avatarDir = path.join(root, 'assets', 'avatars');
  const avatarFiles = fs.readdirSync(avatarDir).filter(f => /\.jpg$/i.test(f)).sort();
  ok('есть ровно 10 локальных портретов', avatarFiles.length === 10, avatarFiles.join(', '));
  ok('все портреты непустые', avatarFiles.every(f => fs.statSync(path.join(avatarDir, f)).size > 5000));
  ok('на странице используются 10 разных файлов без повторов', (() => {
    const src = [...$$('#masterList .ava.photo img'), ...$$('#revList .rev-a.photo img')].map(i => i.getAttribute('src'));
    return src.length === 10 && new Set(src).size === 10;
  })());
  ok('есть женские и мужские вымышленные профили',
     avatarFiles.some(f => /marina|elena|olga/.test(f)) && avatarFiles.some(f => /artem|ildar|dmitry|denis/.test(f)));
  ok('все изображения локальные', $$('img').every(i => !/^https?:/.test(i.getAttribute('src') || '')));
  ok('у всех исполнителей указана форма работы', $$('#masterList .mst .entity-pill').length === 8,
     String($$('#masterList .mst .entity-pill').length));

  click($('[data-open="legal"]')); await sleep(60);
  ok('правовой центр открывается', $('#ovlLegal').classList.contains('on'));
  ok('правовой центр не обещает юридическую неуязвимость', /Нельзя гарантировать/.test($('#ovlLegal').textContent));
  ok('правовой центр перечисляет ключевые законы',
     /152-ФЗ/.test($('#ovlLegal').textContent) && /2300-1/.test($('#ovlLegal').textContent) &&
     /54-ФЗ/.test($('#ovlLegal').textContent) && /38-ФЗ/.test($('#ovlLegal').textContent));
  ok('боевые реквизиты явно не выдуманы', /\[ИНН\]/.test($('#ovlPolicy').textContent) && /не готов/.test($('#ovlPolicy').textContent));
  ok('нет недоказуемых обещаний возврата и поддержки',
     !/Вернём деньги|Паспорта проверены|Поддержка 24\/7/.test(document.body.textContent));
  const legalClose = $('#ovlLegal [data-close]');
  click(legalClose);
  ok('при закрытии модалка получает плавное состояние closing', $('#ovlLegal').classList.contains('closing'));
  await sleep(340);
  ok('состояние closing снимается после анимации', !$('#ovlLegal').classList.contains('closing'));

  click($('.bn[data-tab="cabinet"]')); await sleep(60);
  ok('вкладка «Кабинет» открывает аккаунт и становится активной',
     $('#ovlAuth').classList.contains('on') && $('.bn[data-tab="cabinet"]').classList.contains('on'));
  ok('активна ровно одна нижняя вкладка', $$('.bnav .bn.on').length === 1, String($$('.bnav .bn.on').length));
  click($('#ovlAuth [data-close]')); await sleep(340);

  ok('инженерная карта правовой готовности добавлена в репозиторий',
     fs.existsSync(path.join(root, 'LEGAL-READINESS-RU.md')) &&
     /152-ФЗ/.test(fs.readFileSync(path.join(root, 'LEGAL-READINESS-RU.md'), 'utf8')));

  // Проверяем восстановление локальных заявок в новом экземпляре страницы.
  const savedOrders = window.localStorage.getItem('zp-my-orders');
  const savedReplies = window.localStorage.getItem('zp-my-replies');
  const savedSettlements = window.localStorage.getItem('zp-settlements');
  const vc4 = new VirtualConsole(); const errs4 = [];
  vc4.on('jsdomError', e => errs4.push(String(e.detail || e.message)));
  const dom4 = new JSDOM(html, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://persist.test/', virtualConsole: vc4,
    beforeParse(w) {
      w.localStorage.setItem('zp-my-orders', savedOrders);
      w.localStorage.setItem('zp-my-replies', savedReplies);
      w.localStorage.setItem('zp-settlements', savedSettlements);
    }
  });
  ok('локальные заявки восстанавливаются после перезагрузки',
     [...dom4.window.document.querySelectorAll('#orderList .ord')].some(o => /Тестовый заказ|Повесить карниз/.test(o.textContent)));
  ok('двухсторонние сверки сохраняются между перезагрузками',
     (JSON.parse(dom4.window.localStorage.getItem('zp-settlements')) || []).some(s => !!s.finalizedAt));
  ok('перезагрузка локального состояния не вызывает ошибок', errs4.length === 0, errs4.join(' | '));
  dom4.window.close();
}

console.log('\n11. ОШИБКИ ЗА ВСЁ ВРЕМЯ ТЕСТА');
  ok('ни одной ошибки выполнения', errs.length === 0, errs.join(' | '));

  console.log('\n══════════════════════════════════');
  console.log(`  ИТОГ: ${pass} пройдено, ${fail} провалено`);
  console.log('══════════════════════════════════\n');
  process.exit(fail ? 1 : 0);
})();
