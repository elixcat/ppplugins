(function () {
    'use strict';

    if (window.rating_fix_v3_installed) return;
    window.rating_fix_v3_installed = true;

    var manifest = {
        type: 'other',
        version: '3.0.0',
        name: 'Фікс рейтингу Лампи',
        description: 'Примусово застосовує стиль до рейтингу Лампи',
        author: '@elixcat 🌚',
        component: 'rating_fix_v3'
    };

    Lampa.Manifest.plugins = manifest;

    function fixLampaRate() {
        // Знаходимо всі блоки рейтингів на сторінці
        var rateLines = document.querySelectorAll('.full-start-new__rate-line, .full-start__rate-line');
        
        rateLines.forEach(function(line) {
            // Знаходимо саме рейтинг Лампи
            var lampaRate = line.querySelector('.rate--lampa');
            if (lampaRate) {
                // Застосовуємо стилі, які видно на скріншоті
                // (це ті самі стилі, що застосовує rating2.js)
                lampaRate.style.setProperty('background', 'rgba(17, 17, 17, 0.9)', 'important');
                lampaRate.style.setProperty('color', 'rgba(52, 152, 219, 0.8)', 'important');
                lampaRate.style.setProperty('font-size', '12.37px', 'important');
                lampaRate.style.setProperty('margin-right', '0.3em', 'important');
                lampaRate.style.setProperty('padding', '0 0.5em', 'important');
                lampaRate.style.setProperty('border-radius', '0.3em', 'important');
                lampaRate.style.setProperty('display', 'flex', 'important');
                lampaRate.style.setProperty('align-items', 'center', 'important');
                lampaRate.style.setProperty('justify-content', 'center', 'important');
                lampaRate.style.setProperty('height', '2em', 'important'); // Приблизна висота
            }
        });
    }

    Lampa.Listener.follow('full', function (e) {
        if (e.type === 'complite') {
            // Застосовуємо з невеликими затримками, щоб перекрити дії інших плагінів
            setTimeout(fixLampaRate, 100);
            setTimeout(fixLampaRate, 300);
            setTimeout(fixLampaRate, 800);
        }
    });

    // Також при зміні активності
    Lampa.Storage.listener.follow('change', function (e) {
        if (e.name === 'activity') {
            setTimeout(fixLampaRate, 300);
        }
    });

    console.log('Rating Fix v3: Plugin loaded');

})();
