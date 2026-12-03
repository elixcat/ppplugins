(function () {
    'use strict';

    var style = document.createElement('style');
    style.innerHTML = `
        .time-badge {
            background-color: #3498DB;
            color: white;
            padding: 2px 8px;
            border-radius: 6px;
            margin-right: 8px;
            font-weight: bold;
            display: inline-block;
            vertical-align: middle;
        }
        .info-row {
            display: block;
            width: 100%;
            margin-bottom: 5px;
        }

        /* --- СТИЛІ ДЛЯ РЕЗЕРВУВАННЯ МІСЦЯ --- */
        
        .title-container {
            display: flex;
            flex-direction: column;
            height: 240px; 
            min-height: 240px; 
            margin-bottom: 15px;
        }

        .full-start-new__title {
            height: 120px; 
            display: flex;
            align-items: center;
            justify-content: flex-start;
            position: relative;
        }
        
        .full-start-new__title img.logo-image {
            max-height: 100px; 
            max-width: 100%;
            object-fit: contain;
            display: block;
            position: relative; 
            z-index: 2;
        }

        /* Оновлений стиль для плашки. ЗМІНІТЬ 0.6 на бажане значення прозорості */
        .logo-badge-wrapper {
            position: absolute;
            top: 50%;
            left: 0;
            transform: translateY(-50%);
            background-color: rgba(128, 128, 128, 0.4); /* <--- ОСЬ ТУТ ПРОЗОРІСТЬ */
            padding: 10px 16px; 
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            height: 110px; 
            max-width: 100%;
            z-index: 1;
        }
        
        .logo-badge-wrapper .logo-image {
            max-height: 100%; 
        }

        .original_title {
            height: 120px; 
            display: flex;
            flex-direction: column;
            justify-content: flex-start;
            align-items: flex-end;
        }
        
        .original_title > div {
            text-align: right;
            width: 100%;
            font-size: 1.2em; 
        }
        
        .original_title > div > div {
             height: 1.4em; 
             line-height: 1.4em; 
             margin-bottom: 1px; 
        }

        .empty-title-row {
            visibility: hidden;
        }

        .full-start-new__title.logo-pending {
            opacity: 0 !important;
            transition: none !important;
        }
        .full-start-new__title.logo-ready {
            opacity: 1 !important;
        }
    `;
    document.head.appendChild(style);

    // ==========================================
    // НАЛАШТУВАННЯ КЕШУ
    // ==========================================
    var CACHE_KEY = 'logo_cache_v1'; 
    var logoCache = Lampa.Storage.get(CACHE_KEY) || {};

    function getDaysWord(num) {
        var n = Math.abs(num) % 100;
        var n1 = n % 10;
        if (n > 10 && n < 20) return 'днів';
        if (n1 > 1 && n1 < 5) return 'дні';
        if (n1 === 1) return 'день';
        return 'днів';
    }

    function getCacheDaysValues() {
        var vals = {};
        for (var i = 1; i <= 10; i++) {
            vals[i] = i + " " + getDaysWord(i);
        }
        return vals;
    }

    function getScaleValues() {
        var vals = {};
        for (var i = 5; i <= 20; i++) {
            var val = (i / 10).toString();
            vals[val] = (i * 10) + "%";
        }
        return vals;
    }

    // ==========================================
    // ІНТЕРФЕЙС НАЛАШТУВАНЬ
    // ==========================================
    
    // Додаємо основний пункт "Логотипи замість назв"
    Lampa.SettingsApi.addParam({
        component: "interface",
        param: { name: "logo_glav", type: "select", values: { 1: "Приховати", 0: "Відображати" }, default: "0" },
        field: { name: "Логотипи замість назв", description: "Відображає логотипи фільмів замість тексту" }
    });
    
    Lampa.SettingsApi.addParam({
        component: "interface",
        param: { name: "logo_cache_days", type: "select", values: getCacheDaysValues(), default: "7" },
        field: { name: "Зберігати логотипи", description: "Скільки днів зберігати логотипи в кеші" }
    });

    // Додаємо кнопку, яка відкриває нове меню
    Lampa.SettingsApi.addParam({
        component: "interface",
        param: { type: "button" },
        field: { name: "Очистити кеш логотипів", description: "Видалити всі збережені логотипи" },
        onChange: function() {
            Lampa.Settings.create('logo_cache_confirm');
        }
    });

    // Створюємо компонент для підтвердження
    Lampa.Template.add('settings_logo_cache_confirm', `<div></div>`);
    
    Lampa.SettingsApi.addParam({
        component: 'logo_cache_confirm',
        param: { type: 'title' },
        field: { name: 'Ви впевнені?' } 
    });
    
    Lampa.SettingsApi.addParam({
        component: 'logo_cache_confirm',
        param: { name: 'logo_clear_confirm', type: 'select', values: { 1: 'Так, видалити', 0: 'Скасувати' }, default: '0' },
        field: { name: 'Очистити кеш логотипів', description: 'Це видалить усі збережені логотипи' },
        onChange: function(e) {
            if (e.value == 1) {
                Lampa.Storage.set(CACHE_KEY, {});
                Lampa.Noty.show('Кеш логотипів очищено');
                
                // Скидаємо перемикач назад, щоб можна було натиснути ще раз
                Lampa.Storage.set('logo_clear_confirm', 0);
                
                // Повертаємось назад в налаштування інтерфейсу
                Lampa.Settings.create('interface');
            } else {
                Lampa.Settings.create('interface');
            }
        }
    });

    Lampa.SettingsApi.addParam({
        component: "interface",
        param: { name: "logo_info_scale", type: "select", values: getScaleValues(), default: "1" },
        field: { name: "Масштаб інформації", description: "Масштаб для тексту." }
    });
    Lampa.SettingsApi.addParam({
        component: "interface",
        param: { name: "logo_time_scale", type: "select", values: getScaleValues(), default: "1" },
        field: { name: "Масштаб часу", description: "Масштаб тільки для плашки часу." }
    });

    if (window.logoplugin) return;
    window.logoplugin = true;

    // ==========================================
    // ЛОГІКА ПЛАГІНА
    // ==========================================

    function hideTitleText(el) {
        if (!el || el.classList.contains('logo-pending') || el.classList.contains('logo-ready')) return;
        el.classList.add('logo-pending');
        if (el.textContent && el.textContent.trim().length > 0) {
            el.dataset.originalTitle = el.textContent;
            el.textContent = '';
        }
    }

    var titleObserver = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
            var nodes = mutations[i].addedNodes;
            for (var j = 0; j < nodes.length; j++) {
                var node = nodes[j];
                if (node.nodeType !== 1) continue;

                if (node.classList && node.classList.contains('full-start-new__title')) {
                    hideTitleText(node);
                }
                var titles = node.querySelectorAll ? node.querySelectorAll('.full-start-new__title') : [];
                for (var t = 0; t < titles.length; t++) {
                    hideTitleText(titles[t]);
                }
            }
        }
    });

    titleObserver.observe(document.body, {
        childList: true,
        subtree: true
    });

    Lampa.Listener.follow('full', function (a) {
        if (a.type == 'complite' && "1" != Lampa.Storage.get("logo_glav")) {
            var movie = a.data.movie;
            var type = movie.name ? 'tv' : 'movie';
            var render = a.object.activity.render();
            var title = render.find(".full-start-new__title");
            var head = render.find(".full-start-new__head");
            var details = render.find(".full-start-new__details");

            if (!movie.id || !title.length) return;

            hideTitleText(title[0]);

            if (!render.find('.title-container').length) {
                title.wrap('<div class="title-container"></div>');
            }
            var container = render.find('.title-container');
            container.find('.original_title').remove();

            var lang = Lampa.Storage.get("language");
            var infoScale = parseFloat(Lampa.Storage.get("logo_info_scale", "1"));
            var timeScale = parseFloat(Lampa.Storage.get("logo_time_scale", "1"));
            var cacheDays = parseInt(Lampa.Storage.get("logo_cache_days", "7")) || 7;
            var CACHE_TTL = cacheDays * 24 * 60 * 60 * 1000;

            // === 1. Логіка Логотипу З КЕШЕМ ===
            var cacheKey = type + '_' + movie.id;
            var now = Date.now();
            var cachedData = logoCache[cacheKey];
            
            var size = "w780"; 

            function processLogoPath(logo_path) {
                if (!logo_path) {
                    if (title[0].dataset.originalTitle) {
                        title[0].textContent = title[0].dataset.originalTitle;
                    }
                    title[0].classList.remove('logo-pending');
                    title[0].classList.add('logo-ready');
                    return;
                }

                var logo_url = Lampa.TMDB.image("/t/p/" + (size === "original" ? "original" : size) + logo_path.replace(".svg", ".png"));

                function renderLogo(needBadge) {
                    var imgHtml = '<img class="logo-image" src="' + logo_url + '"/>';
                    var finalHtml;
                    if (needBadge) {
                        finalHtml = '<div class="logo-badge-wrapper">' + imgHtml + '</div>';
                    } else {
                        finalHtml = imgHtml;
                    }
                    title.html(finalHtml);
                    title[0].classList.remove('logo-pending');
                    title[0].classList.add('logo-ready');
                }

                if (cachedData && cachedData.needBadge !== undefined) {
                     renderLogo(cachedData.needBadge);
                     return;
                }

                var testImg = new Image();
                testImg.crossOrigin = "anonymous";
                testImg.onload = function () {
                    try {
                        var canvas = document.createElement('canvas');
                        var ctx = canvas.getContext('2d');
                        var w = canvas.width = Math.min(testImg.width, 200);
                        var h = canvas.height = Math.min(testImg.height, 100);
                        ctx.drawImage(testImg, 0, 0, w, h);
                        var data = ctx.getImageData(0, 0, w, h).data;
                        var totalBrightness = 0, totalSaturation = 0, visiblePixels = 0;
                        for (var i = 0; i < data.length; i += 4) {
                            var alpha = data[i + 3];
                            if (alpha < 50) continue;
                            var r = data[i], g = data[i + 1], b = data[i + 2];
                            var brightness = 0.299 * r + 0.587 * g + 0.114 * b;
                            var max = Math.max(r, g, b), min = Math.min(r, g, b);
                            var saturation = max === 0 ? 0 : (max - min) / max;
                            totalBrightness += brightness;
                            totalSaturation += saturation;
                            visiblePixels++;
                        }
                        
                        var needBadge = false;
                        if (visiblePixels > 0) {
                            var avgBrightness = totalBrightness / visiblePixels;
                            var avgSaturation = totalSaturation / visiblePixels;
                            needBadge = (avgBrightness < 120) && (avgSaturation < 0.35);
                        } else {
                            needBadge = true;
                        }

                        logoCache[cacheKey] = { path: logo_path, needBadge: needBadge, timestamp: now };
                        Lampa.Storage.set(CACHE_KEY, logoCache);

                        renderLogo(needBadge);
                    } catch (e) { 
                        renderLogo(false); 
                    }
                };
                testImg.onerror = function () { renderLogo(false); };
                testImg.src = logo_url;
            }

            if (cachedData && (now - cachedData.timestamp < CACHE_TTL)) {
                processLogoPath(cachedData.path);
            } else {
                var url = "http://apitmdb.cubnotrip.top/3/" + type + "/" + movie.id + "/images?api_key=" + Lampa.TMDB.key() + "&include_image_language=" + lang + ",en,null";
                $.get(url, function (response) {
                    var logo_path = (response.logos && response.logos.length > 0)
                        ? (response.logos.find(l => l.iso_639_1 == lang) || response.logos.find(l => l.iso_639_1 == 'en') || response.logos[0]).file_path
                        : null;
                    processLogoPath(logo_path);
                });
            }

            // === 2. Логіка Альтернативних Назв ===
            var orig = movie.original_title || movie.original_name;
            var altTitles = movie.alternative_titles || {};
            var alt = altTitles.titles || altTitles.results || [];
            
            var ru = '', en = '', uk = '';
            
            function findLang(list, codes) {
                var t = list.find(function (t) { return codes.indexOf(t.iso_3166_1) !== -1 || codes.indexOf(t.iso_639_1) !== -1; });
                return t && t.data && (t.data.title || t.data.name) || '';
            }

            function renderAltTitles(tr) {
                en = en || findLang(tr, ['US', 'en']);
                uk = uk || findLang(tr, ['UA', 'uk']);
                ru = ru || findLang(tr, ['RU', 'ru']);

                en = en || (alt.find(function (t) { return t.iso_3166_1 === 'US'; }) || {}).title || '';
                uk = uk || (alt.find(function (t) { return t.iso_3166_1 === 'UA'; }) || {}).title || '';
                ru = ru || (alt.find(function (t) { return t.iso_3166_1 === 'RU'; }) || {}).title || '';

                var countryFlag = function (code) {
                    if (!code) return '';
                    return ' <img src="https://flagcdn.com/' + code.toLowerCase() + '.svg" style="width:1.15em;height:auto;vertical-align:inherit;" alt="' + code.toUpperCase() + '">';
                };

                var originCountry = (movie.origin_country || [])[0] || '';
                
                var lines = [];
                
                if (orig) lines.push('<div>' + orig + countryFlag(originCountry) + '</div>');
                if (uk) lines.push('<div>' + uk + countryFlag('UA') + '</div>');
                if (ru) lines.push('<div>' + ru + countryFlag('RU') + '</div>');
                if (en && en !== orig) lines.push('<div>' + en + countryFlag('US') + '</div>');

                while (lines.length < 4) {
                    lines.push('<div class="empty-title-row">&nbsp;</div>');
                }

                container.append(
                    '<div class="original_title"><div>'
                    + lines.join('') + '</div></div>'
                );
            }

            var tmdbCacheKey = type + '_' + movie.id;
            window.__tmdbTranslationsCache = window.__tmdbTranslationsCache || {};
            
            if (window.__tmdbTranslationsCache[tmdbCacheKey]) {
                renderAltTitles(window.__tmdbTranslationsCache[tmdbCacheKey]);
            } else {
                Lampa.Api.sources.tmdb.get(
                    type + '/' + movie.id + '?append_to_response=translations',
                    {},
                    function (data) {
                        var tr = (data.translations && data.translations.translations) || [];
                        window.__tmdbTranslationsCache[tmdbCacheKey] = tr;
                        renderAltTitles(tr);
                    },
                    function (e) {
                        renderAltTitles([]);
                    }
                );
            }

            // === 3. Переміщення року та країни ===
            render.find(".full-start-new__tagline").remove();
            if (Lampa.Storage.get("logo_hide_year", true)) {
                var head_html = (head.html() || "");
                var details_html = details.html() || "";
                var time_match = details_html.match(/(\d{1,2}:\d{2})/);
                var time_html = time_match ? '<span class="time-badge" style="font-size:' + (timeScale * 100) + '%;">' + time_match[0] + '</span>' : '';
                var clean_details = details_html.replace(/(\d{1,2}:\d{2})\s?●\s?/, '').replace(/(\d{1,2}:\d{2})/, '').replace(/●/g, '   ●   ');
                details.html(
                    '<div class="info-row" style="font-size:' + (infoScale * 100) + '%;">' + time_html + clean_details + '</div>' +
                    '<div class="info-row" style="font-size:' + (infoScale * 100) + '%;">' + head_html + '</div>'
                );
                head.remove();
            }
        }
    });
})();
