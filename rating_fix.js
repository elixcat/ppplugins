(function () {
    'use strict';

    if (window.rating_fix_installed) return;
    window.rating_fix_installed = true;

    var manifest = {
        type: 'other',
        version: '1.0.1',
        name: 'Фікс рейтингів',
        description: 'Виправляє зникнення стилів рейтингу Лампи при повторному вході в картку',
        author: '@elixcat 🌚',
        component: 'rating_fix'
    };

    Lampa.Manifest.plugins = manifest;

    function fixLampaRating() {
        // Знаходимо всі блоки рейтингів на сторінці
        var rateLines = document.querySelectorAll('.full-start-new__rate-line, .full-start__rate-line');
        
        rateLines.forEach(function(line) {
            // Знаходимо саме рейтинг Лампи
            var lampaRate = line.querySelector('.rate--lampa');
            if (lampaRate) {
                // Примусово застосовуємо стиль, який ви хочете бачити
                // (той самий, що на першому скріншоті)
                lampaRate.style.setProperty('background', 'rgba(17, 17, 17, 0.9)', 'important');
                lampaRate.style.setProperty('color', 'rgba(52, 152, 219, 0.8)', 'important');
                lampaRate.style.setProperty('font-size', '12.37px', 'important');
                lampaRate.style.setProperty('margin-right', '0.3em', 'important');
            }
        });
    }

    Lampa.Listener.follow('full', function (e) {
        if (e.type === 'complite') {
            // Даємо час Lampa та rating2.js відмалювати все
            setTimeout(fixLampaRating, 100);
            setTimeout(fixLampaRating, 300);
            setTimeout(fixLampaRating, 800); // Додаткова спроба
        }
    });

    // Також на всяк випадок при зміні активності
    Lampa.Storage.listener.follow('change', function (e) {
        if (e.name === 'activity') {
            setTimeout(fixLampaRating, 300);
        }
    });

    console.log('Rating Fix: Plugin loaded');

})();
