(function () {
    'use strict';

    if (window.rating_fix_v2_installed) return;
    window.rating_fix_v2_installed = true;

    var manifest = {
        type: 'other',
        version: '2.0.0',
        name: 'Фікс рейтингів (Rating2)',
        description: 'Змушує плагін Rating2 перемальовувати рейтинг Лампи при кожному вході в картку',
        author: '@elixcat 🌚',
        component: 'rating_fix_v2'
    };

    Lampa.Manifest.plugins = manifest;

    function forceUpdate() {
        // Перевіряємо, чи існує глобальна функція a3 (вона є в rating2.js)
        // і чи вона є функцією
        if (typeof a3 === 'function') {
            try {
                // Викликаємо її. Вона застосує всі стилі до поточного DOM
                a3();
            } catch (e) {
                console.error('Rating Fix: Error calling a3()', e);
            }
        }
    }

    Lampa.Listener.follow('full', function (e) {
        if (e.type === 'complite') {
            // Робимо кілька спроб з різною затримкою, щоб гарантовано 
            // "піймати" момент після того, як rating2.js створить свої елементи
            setTimeout(forceUpdate, 100);
            setTimeout(forceUpdate, 300);
            setTimeout(forceUpdate, 800);
        }
    });

    // Також на всяк випадок при зміні активності (перехід між екранами)
    Lampa.Storage.listener.follow('change', function (e) {
        if (e.name === 'activity') {
            setTimeout(forceUpdate, 300);
            setTimeout(forceUpdate, 600);
        }
    });

    console.log('Rating Fix v2: Plugin loaded');

})();
