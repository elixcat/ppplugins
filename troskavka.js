(function() {
  'use strict';

  var Defined = {
    use_api: 'lampac',
    localhost: 'https://cinema.n8n-leoto.ru/sisi',
    framework: ''
  };

  // Стабільний id пристрою (для accsdb на сервері)
  var DEVICE_ID = Lampa.Storage.get('sisi_device_id', '');
  if (!DEVICE_ID) {
    DEVICE_ID = Lampa.Utils.uid(8).toLowerCase();
    Lampa.Storage.set('sisi_device_id', DEVICE_ID);
  }
  Lampa.Storage.set('sisi_unic_id', DEVICE_ID);
  Lampa.Storage.set('lampac_unic_id', DEVICE_ID);
  var luid = DEVICE_ID;
  var LOM_ID = DEVICE_ID; // сумісність зі старими зверненнями до LOM_ID

  Lampa.Lang.add({
    lampac_sisiname: {
      ru: 'Клубничка',
      en: 'Strawberry',
      uk: 'Троскавка',
      zh: '草莓'
    }
  });

  var network = new Lampa.Reguest();
  var preview_timer, preview_video;
  var SISI_SOURCE = 'sisi_lampac';
  var REQUEST_TIMEOUT = 10000;

  network.timeout(REQUEST_TIMEOUT);

  function sourceTitle(title) {
    return Lampa.Utils.capitalizeFirstLetter(title.split('.')[0]);
  }

  function isVIP(element) {
    return /vip.mp4/.test(element.video);
  }

    function getAndroidVersion() {
  if (Lampa.Platform.is('android')) {
    try {
      var current = AndroidJS.appVersion().split('-');
      return parseInt(current.pop());
    } catch (e) {
      return 0;
    }
  } else {
    return 0;
  }
}

var hostkey = 'https://cinema.n8n-leoto.ru'.replace('http://', '').replace('https://', '');

if (!window.rch_nws || !window.rch_nws[hostkey]) {
  if (!window.rch_nws) window.rch_nws = {};

  window.rch_nws[hostkey] = {
    type: Lampa.Platform.is('android') ? 'apk' : Lampa.Platform.is('tizen') ? 'cors' : undefined,
    startTypeInvoke: false,
    rchRegistry: false,
    apkVersion: getAndroidVersion()
  };
}

window.rch_nws[hostkey].typeInvoke = function rchtypeInvoke(host, call) {
  if (!window.rch_nws[hostkey].startTypeInvoke) {
    window.rch_nws[hostkey].startTypeInvoke = true;

    var check = function check(good) {
      window.rch_nws[hostkey].type = Lampa.Platform.is('android') ? 'apk' : good ? 'cors' : 'web';
      call();
    };

    if (Lampa.Platform.is('android') || Lampa.Platform.is('tizen')) check(true);
    else {
      var net = new Lampa.Reguest();
      net.silent('https://cinema.n8n-leoto.ru'.indexOf(location.host) >= 0 ? 'https://github.com/' : host + '/cors/check', function() {
        check(true);
      }, function() {
        check(false);
      }, false, {
        dataType: 'text'
      });
    }
  } else call();
};

window.rch_nws[hostkey].Registry = function RchRegistry(client, startConnection) {
  window.rch_nws[hostkey].typeInvoke('https://cinema.n8n-leoto.ru', function() {

    client.invoke("RchRegistry", {
      host: location.host,
      rchtype: Lampa.Platform.is('android') ? 'apk' : Lampa.Platform.is('tizen') ? 'cors' : (window.rch_nws[hostkey].type || 'web'),
      apkVersion: Lampa.Platform.is('android') ? (window.rch_nws[hostkey].apkVersion || 0) : 0,
      player: Lampa.Storage.field('player')
    });

    if (window.rch_nws[hostkey].rchRegistry)
      return;

    window.rch_nws[hostkey].rchRegistry = true;

    var handled = false;
    client.on('RchRegistry', function (clientIp, connectionId, rchtype) {
      if (startConnection && !handled) {
	    handled = true;
	    startConnection();
      }
    });

    client.on("RchClient", function(rchId, url, data, headers, returnHeaders) {
      var network = new Lampa.Reguest();
	  
	  function sendResult(uri, html) {
	    $.ajax({
	      url: 'https://cinema.n8n-leoto.ru/rch/' + uri + '?id=' + rchId,
	      type: 'POST',
	      data: html,
	      async: true,
	      cache: false,
	      contentType: false,
	      processData: false,
	      success: function(j) {},
	      error: function() {
	        client.invoke("RchResult", rchId, '');
	      }
	    });
	  }

      function result(html) {
        if (Lampa.Arrays.isObject(html) || Lampa.Arrays.isArray(html)) {
          html = JSON.stringify(html);
        }

        if (typeof CompressionStream !== 'undefined' && html && html.length > 1000) {
          var compressionStream = new CompressionStream('gzip');
          var encoder = new TextEncoder();
          var readable = new ReadableStream({
            start: function(controller) {
              controller.enqueue(encoder.encode(html));
              controller.close();
            }
          });
          var compressedStream = readable.pipeThrough(compressionStream);
          new Response(compressedStream).arrayBuffer()
            .then(function(compressedBuffer) {
              var compressedArray = new Uint8Array(compressedBuffer);
              if (compressedArray.length > html.length) {
                sendResult('result', html);
              } else {
                sendResult('gzresult', compressedArray);
              }
            })
            .catch(function() {
              sendResult('result', html);
            });

        } else {
          sendResult('result', html);
        }
      }

      if (url == 'eval') {
        console.log('RCH', url, data);
        result(eval(data));
      } else if (url == 'evalrun') {
        console.log('RCH', url, data);
        eval(data);
      } else if (url == 'ping') {
        result('pong');
      } else {
        console.log('RCH', url);
        network["native"](url, result, function(e) {
          console.log('RCH', 'result empty, ' + e.status);
          result('');
        }, data, {
          dataType: 'text',
          timeout: 1000 * 8,
          headers: headers,
          returnHeaders: returnHeaders
        });
      }
    });

    client.on('Connected', function(connectionId) {
      console.log('RCH', 'ConnectionId: ' + connectionId);
      window.rch_nws[hostkey].connectionId = connectionId;
    });
    client.on('Closed', function() {
      console.log('RCH', 'Connection closed');
    });
    client.on('Error', function(err) {
      console.log('RCH', 'error:', err);
    });
  });
};

  window.rch_nws[hostkey].typeInvoke('https://cinema.n8n-leoto.ru', function() {});

  function rchInvoke(json, call) {
    if (!window.nwsClient) 
      window.nwsClient = {};

    var client = window.nwsClient[hostkey];
    if (client && client.connectionId != null) {
      call();
    }
    else if (client) {
      console.log('RCH', 'Reconnecting...');
      client.reconnect(function() {
        call();
      });
    }
    else {
      window.nwsClient[hostkey] = new NativeWsClient(json.nws, {
        autoReconnect: true
      });

      window.nwsClient[hostkey].on('Connected', function(connectionId) {
        window.rch_nws[hostkey].Registry(window.nwsClient[hostkey], function() {
          call();
        });
      });

      window.nwsClient[hostkey].connect();
    }
  }

  function rchRun(json, call) {
    if (typeof NativeWsClient == 'undefined') {
      Lampa.Utils.putScript(["https://cinema.n8n-leoto.ru/js/nws-client-es5.js?v21042026"], function() {}, false, function() {
        rchInvoke(json, call);
      }, true);
    } else {
      rchInvoke(json, call);
    }
  }

  function modal(text) {
    var id = (Lampa.Storage.get('sisi_unic_id', LOM_ID) || LOM_ID).toLowerCase();
    var controller = Lampa.Controller.enabled().name;
    var content = sisiModalHtml(text, id);
    Lampa.Modal.open({
      title: 'Доступ ограничен',
      html: $(content),
      size: 'medium',
      onBack: function onBack() {
        Lampa.Modal.close();
        Lampa.Controller.toggle(controller);
      }
    });
  }

  function qualityDefault(qualitys) {
    var preferably = Lampa.Storage.get('video_quality_default', '1080') + 'p';
    var url;

    if (qualitys) {
      for (var q in qualitys) {
        if (q.indexOf(preferably) == 0) url = qualitys[q];
      }

      if (!url) url = qualitys[Lampa.Arrays.getKeys(qualitys)[0]];
    }

    return url;
  }

  function play(element) {
    var controller_enabled = Lampa.Controller.enabled().name;

    if (isVIP(element)) {
      return modal();
    }

    if (true && !element.history_uid && element.bookmark && Lampa.Storage.field('sisi_history')) {
      network.timeout(REQUEST_TIMEOUT);
      network.silent(Api.account(Defined.localhost + '/history/add'), function(e) {}, function() {}, JSON.stringify(element), {
        headers: {
          'Content-Type': 'application/json'
        }
      });
    }

    if (element.json) {
      Lampa.Loading.start(function() {
        network.clear();
        Lampa.Loading.stop();
      });
      Api.account(element.video + '&json=true');
      Api.qualitys(element.video, function(data) {
        if (data.error) {
          Lampa.Noty.show(Lampa.Lang.translate('torrent_parser_nofiles'));
          Lampa.Loading.stop();
          return;
        }

        var qualitys = data.qualitys || data;
        var recomends = data.recomends || [];
        Lampa.Loading.stop();

        for (var i in qualitys) {
          qualitys[i] = Api.account(qualitys[i], true);
        }

        var video = {
          title: element.name,
          url: Api.account(qualityDefault(qualitys), true),
          url_reserve: data.qualitys_proxy ? Api.account(qualityDefault(data.qualitys_proxy), true) : false,
          quality: qualitys,
          headers: data.headers_stream
        };
        Lampa.Player.play(video);

        if (recomends.length) {
          recomends.forEach(function(a) {
            a.title = Lampa.Utils.shortText(a.name, 50);
            a.icon = '<img class="size-youtube" src="' + a.picture + '" />';
            a.template = 'selectbox_icon';

            a.url = function(call) {
              if (a.json) {
                Api.qualitys(a.video, function(data) {
                  a.quality = data.qualitys;
                  a.url = Api.account(qualityDefault(data.qualitys), true);
                  if (data.qualitys_proxy) a.url_reserve = Api.account(qualityDefault(data.qualitys_proxy), true);
                  call();
                });
              } else {
                a.url = a.video;
                call();
              }
            };
          });
          Lampa.Player.playlist(recomends);
        } else {
          Lampa.Player.playlist([video]);
        }

        Lampa.Player.callback(function() {
          Lampa.Controller.toggle(controller_enabled);
        });
      }, function() {
        Lampa.Noty.show(Lampa.Lang.translate('torrent_parser_nofiles'));
        Lampa.Loading.stop();
      });
    } else {
      if (element.qualitys) {
        for (var i in element.qualitys) {
          element.qualitys[i] = Api.account(element.qualitys[i], true);
        }
      }

      var video = {
        title: element.name,
        url: Api.account(qualityDefault(element.qualitys) || element.video, true),
        url_reserve: Api.account(qualityDefault(element.qualitys_proxy) || element.video_reserve || '', true),
        quality: element.qualitys
      };
      Lampa.Player.play(video);
      Lampa.Player.playlist([video]);
      Lampa.Player.callback(function() {
        Lampa.Controller.toggle(controller_enabled);
      });
    }
  }

  function fixCards(json) {
    json.forEach(function(m) {
      m.background_image = m.picture;
      m.poster = m.picture;
      m.img = m.picture;
      m.name = Lampa.Utils.capitalizeFirstLetter(m.name).replace(/\&(.*?);/g, '');
    });
  }

  function pauseMedia(media) {
    if (!media || !media.length) return;
    var pausePromise;
    try {
      pausePromise = media[0].pause();
    } catch (e) {}
    if (pausePromise !== undefined) {
      pausePromise.then(function () {}).catch(function () {});
    }
  }

  function playMedia(media) {
    if (!media) return;
    var playPromise;
    try {
      playPromise = media.play();
    } catch (e) {}
    if (playPromise !== undefined) {
      playPromise.then(function () {}).catch(function () {});
    }
  }

  function hidePreview() {
    clearTimeout(preview_timer);

    if (preview_video) {
      pauseMedia(preview_video.find('video'));
      preview_video.addClass('hide');
      preview_video = false;
    }
  }

  function preview(target, element) {
    hidePreview();
    preview_timer = setTimeout(function () {
      if (!element.preview || !Lampa.Storage.field('sisi_preview')) return;
      var video = target.find('video');
      var container = target.find('.sisi-video-preview');

      if (!video.length) {
        video = document.createElement('video');
        container = document.createElement('div');
        container.className = 'sisi-video-preview';
        container.append(video);
        target.find('.card__view').append(container);
        video.src = element.preview;
        video.addEventListener('ended', function () {
          container.classList.add('hide');
        });
        video.load();
      } else {
        video = video[0];
        container = container[0];
      }

      preview_video = $(container);
      playMedia(video);
      $(container).removeClass('hide');
    }, 1500);
  }

  function fixList(list) {
    list.forEach(function(a) {
      if (!a.quality && a.time) a.quality = a.time;
    });
    return list;
  }

function menu$2(target, card_data) {
    if (!card_data.bookmark && !card_data.video) return;

    var cm = [];

    // 1. Схожі
    if (card_data.related) {
      cm.push({
        title: 'Схожі',
        related: true
      });
    }


    // 3. Модель (якщо є)
    if (card_data.model) {
      cm.push({
        title: card_data.model.name,
        model: true
      });
    }

    // 4. Видалити з цієї папки (лише всередині папки)
    if (card_data.sisi_folder_id) {
      cm.push({
        title: 'Видалити з цієї папки',
        remove_from_folder: true,
        folder_id: card_data.sisi_folder_id
      });
    }


    // 6. Історія
    if (card_data.history_uid) {
      cm.push({
        title: 'Видалити з історії',
        history: true
      });
    }

    // 7. Нова папка + список папок
    cm.push({
      title: 'В нову папку',
      new_folder: true
    });

    var myFolders = foldersList();
    myFolders.forEach(function (f) {
      cm.push({
        title: '📁 ' + f.title,
        folder_id: f.id
      });
    });

    Lampa.Select.show({
      title: 'Меню',
      items: cm,
      onSelect: function onSelect(m) {
        if (m.new_folder) {
          Lampa.Input.edit(
            {
              title: 'Назва папки',
              value: '',
              free: true,
              nosave: true
            },
            function (value) {
              Lampa.Controller.toggle('content');
              if (value && value.trim()) {
                var id = folderCreate(value.trim());
                Lampa.Noty.show('Створення...');
                folderAddVideo(id, card_data, function (added) {
                  Lampa.Noty.show(added
                    ? 'Створено «' + value.trim() + '» і додано відео'
                    : 'Створено, але відео вже було в папці');
                });
              }
            }
          );
        } else if (m.folder_id && m.remove_from_folder) {
          var videoName = card_data.name || card_data.title || 'відео';
          Lampa.Select.show({
            title: 'Видалити з папки?',
            items: [
              { title: 'Так, видалити', confirm: true },
              { title: 'Скасувати' }
            ],
            onSelect: function (c) {
              if (c.confirm) {
                folderRemoveVideo(m.folder_id, card_data, function () {
                  Lampa.Noty.show('Видалено з папки');
                });
                Lampa.Controller.toggle('content');
                var act = Lampa.Activity.active();
                if (act && act.url && String(act.url).indexOf('sisi_folder:') === 0) {
                  Lampa.Activity.replace({
                    url: act.url,
                    title: act.title,
                    component: act.component || ('sisi_view_' + Defined.use_api),
                    page: 1
                  });
                }
              } else {
                Lampa.Controller.toggle('content');
              }
            },
            onBack: function () {
              Lampa.Controller.toggle('content');
            }
          });
        } else if (m.folder_id) {
          Lampa.Noty.show('Додавання...');
          folderAddVideo(m.folder_id, card_data, function (added) {
            Lampa.Noty.show(added ? 'Додано в папку' : 'Вже є в цій папці');
          });
          Lampa.Controller.toggle('content');
        } else if (m.model) {
          Lampa.Activity.push({
            url: Defined.localhost.replace('/sisi', '') + '/' + card_data.model.uri,
            title: 'Модель - ' + card_data.model.name,
            component: 'sisi_view_' + Defined.use_api,
            page: 1
          });
        } else if (m.related) {
          Lampa.Activity.push({
            url: card_data.video + '&related=true',
            title: 'Схожі - ' + card_data.title,
            component: 'sisi_view_' + Defined.use_api,
            page: 1
          });
        } else if (m.history) {
          Api.history(card_data, function (status) {
            Lampa.Noty.show('Успішно');
          });
          Lampa.Controller.toggle('content');
        } else if (m.lampaplayer) {
          Lampa.Controller.toggle('content');
          play(card_data);
        } else if (m.server_bookmark) {
          Api.bookmark(card_data, !card_data.bookmark.uid, function (status) {
            Lampa.Noty.show('Успішно');
          });
          Lampa.Controller.toggle('content');
        } else {
          Lampa.Controller.toggle('content');
        }
      },
      onBack: function onBack() {
        Lampa.Controller.toggle('content');
      }
    });
  }

  var Utils = {
    sourceTitle: sourceTitle,
    play: play,
    fixCards: fixCards,
    isVIP: isVIP,
    preview: preview,
    hidePreview: hidePreview,
    fixList: fixList,
    menu: menu$2
  };
// ── Кастомні папки (гібрид: uid + локальний знімок) ──
  var FOLDERS_KEY = 'sisi_custom_folders';

  function folderSnapshot(element) {
    if (!element) return null;
    return {
      name: element.name || element.title || '',
      video: element.video || '',
      picture: element.picture || element.img || element.poster || '',
      preview: element.preview || '',
      time: element.time || element.quality || '',
      json: !!element.json,
      related: element.related || false,
      video_reserve: element.video_reserve || '',
      qualitys: element.qualitys || null,
      qualitys_proxy: element.qualitys_proxy || null,
      model: element.model || null,
      bookmark: {
        uid: (element.bookmark && element.bookmark.uid) ? element.bookmark.uid : '',
        site: (element.bookmark && element.bookmark.site) ? element.bookmark.site : '',
        href: (element.bookmark && element.bookmark.href) ? element.bookmark.href : ''
      }
    };
  }

  function folderItemKey(item) {
    if (!item) return null;
    if (typeof item === 'string') return 'uid:' + item;
    if (item.bookmark && item.bookmark.uid) return 'uid:' + item.bookmark.uid;
    if (item.video) return 'video:' + item.video;
    if (item.name) return 'name:' + String(item.name).toLowerCase();
    return null;
  }

  function foldersLoad() {
    var data = Lampa.Storage.get(FOLDERS_KEY, null);
    if (!data || !data.folders) {
      data = { folders: [], items: {} };
    }
    if (!data.items) data.items = {};

    // Міграція: голий uid-рядок → мінімальний знімок
    Object.keys(data.items).forEach(function (fid) {
      data.items[fid] = (data.items[fid] || []).map(function (v) {
        if (typeof v === 'string') {
          return { bookmark: { uid: v }, name: '', video: '', picture: '', _legacy: true };
        }
        if (v && typeof v === 'object') {
          if (!v.bookmark) v.bookmark = { uid: '' };
          return v;
        }
        return null;
      }).filter(Boolean);
    });

    return data;
  }

  function foldersSave(data) {
    Lampa.Storage.set(FOLDERS_KEY, data);
  }

  function foldersList() {
    return foldersLoad().folders;
  }

  function folderGetItems(folderId) {
    var data = foldersLoad();
    return data.items[folderId] || [];
  }

  // сумісність: раніше очікували масив uid
  function folderGetUids(folderId) {
    return folderGetItems(folderId).map(function (it) {
      if (typeof it === 'string') return it;
      return (it.bookmark && it.bookmark.uid) ? it.bookmark.uid : null;
    }).filter(Boolean);
  }

  function folderVideoUid(element) {
    if (element && element.bookmark && element.bookmark.uid) {
      return element.bookmark.uid;
    }
    return null;
  }

  function folderFindLocalIndex(list, element) {
    var key = folderItemKey(folderSnapshot(element) || element);
    if (!key) return -1;
    for (var i = 0; i < list.length; i++) {
      if (folderItemKey(list[i]) === key) return i;
    }
    // додатково по uid
    var uid = folderVideoUid(element);
    if (uid) {
      for (var j = 0; j < list.length; j++) {
        var it = list[j];
        if (typeof it === 'string' && it === uid) return j;
        if (it && it.bookmark && it.bookmark.uid === uid) return j;
      }
    }
    return -1;
  }

  function folderAddVideo(folderId, element, done) {
    function saveLocal() {
      var data = foldersLoad();
      if (!data.items[folderId]) data.items[folderId] = [];

      var snap = folderSnapshot(element);
      if (!snap) {
        if (done) done(false);
        return;
      }

      var idx = folderFindLocalIndex(data.items[folderId], element);
      if (idx === -1) {
        data.items[folderId].unshift(snap);
        foldersSave(data);
        if (done) done(true);
      } else {
        // оновлюємо знімок (свіжіше посилання / uid)
        data.items[folderId][idx] = snap;
        foldersSave(data);
        if (done) done(false);
      }
    }

    // Паралельно намагаємось покласти на серверні закладки (для свіжих URL)
    if (!element.bookmark) element.bookmark = {};

    try {
      Api.bookmark(element, true, function () {
        saveLocal();
      });
    } catch (e) {
      saveLocal();
    }
  }

  function folderUidStillUsed(uid, exceptFolderId, data) {
    if (!uid) return false;
    var used = false;
    Object.keys(data.items).forEach(function (fid) {
      if (fid === exceptFolderId) return;
      (data.items[fid] || []).forEach(function (it) {
        if (typeof it === 'string' && it === uid) used = true;
        if (it && it.bookmark && it.bookmark.uid === uid) used = true;
      });
    });
    return used;
  }

  function folderRemoveVideo(folderId, element, done) {
    var data = foldersLoad();
    if (!data.items[folderId]) {
      if (done) done(false);
      return false;
    }

    var uid = folderVideoUid(element);
    var before = data.items[folderId].length;
    var idx = folderFindLocalIndex(data.items[folderId], element);

    if (idx !== -1) {
      data.items[folderId].splice(idx, 1);
    } else if (uid) {
      data.items[folderId] = data.items[folderId].filter(function (it) {
        if (typeof it === 'string') return it !== uid;
        return !(it && it.bookmark && it.bookmark.uid === uid);
      });
    }

    foldersSave(data);
    var removed = data.items[folderId].length < before;

    if (removed && uid && !folderUidStillUsed(uid, folderId, data) && element.bookmark && element.bookmark.uid) {
      Api.bookmark(element, false, function () {
        if (done) done(true);
      });
    } else {
      if (done) done(removed);
    }

    return removed;
  }

  function folderCreate(title) {
    var data = foldersLoad();
    var id = 'f_' + Lampa.Utils.uid(8).toLowerCase();
    data.folders.push({ id: id, title: title });
    data.items[id] = [];
    foldersSave(data);
    return id;
  }

  function folderRename(folderId, newTitle) {
    var data = foldersLoad();
    var f = data.folders.filter(function (x) { return x.id === folderId; })[0];
    if (f) {
      f.title = newTitle;
      foldersSave(data);
      return true;
    }
    return false;
  }

  function folderDelete(folderId) {
    var data = foldersLoad();
    data.folders = data.folders.filter(function (x) { return x.id !== folderId; });
    delete data.items[folderId];
    foldersSave(data);
  }

  function getBookmarksUrl() {
    return Defined.localhost.replace(/\/?$/, '') + '/bookmarks';
  }

  function loadAllBookmarks(done) {
    var network = new Lampa.Reguest();
    network.timeout(REQUEST_TIMEOUT);

    var all = [];
    var page = 1;
    var maxPages = 30;

    function next() {
      var u = Lampa.Utils.addUrlComponent(getBookmarksUrl(), 'pg=' + page);
      network.silent(Api.account(u), function (json) {
        if (json && json.list && json.list.length) {
          all = all.concat(json.list);
        }
        var total = (json && json.total_pages) ? json.total_pages : 1;
        if (page < total && page < maxPages && json && json.list && json.list.length) {
          page++;
          next();
        } else {
          done(all);
        }
      }, function () {
        done(all);
      });
    }

    next();
  }

  function folderFindUidInBookmarks(element, done) {
    loadAllBookmarks(function (list) {
      var found = null;
      var name = (element.name || '').toLowerCase();
      var video = element.video || '';

      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        if (it.bookmark && it.bookmark.uid) {
          if (video && it.video === video) {
            found = it.bookmark.uid;
            break;
          }
          if (name && (it.name || '').toLowerCase() === name) {
            found = it.bookmark.uid;
            break;
          }
        }
      }
      done(found);
    });
  }

  function folderBuildViewJson(folderId, title, bookmarksList) {
    var items = folderGetItems(folderId);
    var byUid = {};
    var byVideo = {};
    var byName = {};

    (bookmarksList || []).forEach(function (item) {
      if (item.bookmark && item.bookmark.uid) byUid[item.bookmark.uid] = item;
      if (item.video) byVideo[item.video] = item;
      if (item.name) byName[String(item.name).toLowerCase()] = item;
    });

    var list = [];
    var data = foldersLoad();
    var changed = false;

    items.forEach(function (snap, index) {
      var live = null;
      var uid = (snap && snap.bookmark && snap.bookmark.uid) ? snap.bookmark.uid : (typeof snap === 'string' ? snap : '');

      if (uid && byUid[uid]) live = byUid[uid];
      else if (snap && snap.video && byVideo[snap.video]) live = byVideo[snap.video];
      else if (snap && snap.name && byName[String(snap.name).toLowerCase()]) live = byName[String(snap.name).toLowerCase()];

      if (live) {
        list.push(live);
        // підтягуємо свіжіший знімок локально
        var fresh = folderSnapshot(live);
        if (fresh && data.items[folderId] && data.items[folderId][index]) {
          data.items[folderId][index] = fresh;
          changed = true;
        }
      } else if (snap && !snap._legacy) {
        // Локальний знімок — папка не порожніє навіть без сервера
        list.push({
          name: snap.name,
          title: snap.name,
          video: snap.video,
          picture: snap.picture,
          img: snap.picture,
          poster: snap.picture,
          preview: snap.preview,
          time: snap.time,
          quality: snap.time,
          json: snap.json,
          related: snap.related,
          video_reserve: snap.video_reserve,
          qualitys: snap.qualitys,
          qualitys_proxy: snap.qualitys_proxy,
          model: snap.model,
          bookmark: snap.bookmark || {}
        });
      } else if (snap && snap._legacy && (snap.video || snap.name)) {
        list.push({
          name: snap.name,
          video: snap.video,
          picture: snap.picture,
          bookmark: snap.bookmark || {}
        });
      }
      // чистий legacy uid без даних — пропускаємо
    });

    if (changed) foldersSave(data);

    var json = {
      results: Utils.fixList(list),
      total_pages: 1,
      menu: [],
      url: 'sisi_folder:' + folderId
    };
    Utils.fixCards(json.results);
    sisiApplyGridParams(json);

    var handlers = sisiCardHandlers();
    json.results.forEach(function (element) {
      element.source = SISI_SOURCE;
      element.sisi_folder_id = folderId;
      element.params = {
        style: { name: 'collection' },
        emit: {
          onFocus: function (target) {
            handlers.onFocus(target, element);
          },
          onlyEnter: function (target, data) {
            handlers.onEnter(null, data || element);
          },
          onLong: function (target, data) {
            handlers.onMenu($(target), data || element);
          }
        }
      };
    });

    return Lampa.Utils.addSource(json, SISI_SOURCE);
  }

  function sisiCardHandlers() {
    return {
      onMenu: function (target, card_data) {
        return Utils.menu(target, card_data);
      },
      onEnter: function (card, element) {
        Utils.hidePreview();
        Utils.play(element);
      },
      onFocus: function (target, element) {
        Utils.preview($(target), element);
      }
    };
  }

  function sisiApplyGridParams(target) {
    var cols = parseInt(Lampa.Storage.get('sisi_grid', '3'), 10) || 3;
    if (cols < 2) cols = 2;
    if (cols > 6) cols = 6;

    target.params = target.params || {};
    Lampa.Arrays.extend(target.params, {
      items: {
        mapping: 'grid',
        cols: cols,
        view: cols,
        align_left: true
      }
    });
    return target;
  }

  function mapPlaylistLine(line) {
    var handlers = sisiCardHandlers();

    line.url = line.url || '';
    Utils.fixCards(line.results);
    sisiApplyGridParams(line);

    line.results.forEach(function (element) {
      element.source = SISI_SOURCE;
      element.params = {
        style: { name: 'collection' },
        emit: {
          onFocus: function (target) {
            handlers.onFocus(target, element);
          },
          onlyEnter: function (target, data) {
            handlers.onEnter(null, data || element);
          },
          onLong: function (target, data) {
            handlers.onMenu($(target), data || element);
          }
        }
      };
    });

    return Lampa.Utils.addSource(line, SISI_SOURCE);
  }

  function normalizeViewJson(json) {
    json.results = Utils.fixList(json.list);
    json.total_pages = json.total_pages || 30;
    delete json.list;
    Utils.fixCards(json.results);
    sisiApplyGridParams(json);

    var handlers = sisiCardHandlers();

    json.results.forEach(function (element) {
      element.source = SISI_SOURCE;
      element.params = {
        style: { name: 'collection' },
        emit: {
          onFocus: function (target) {
            handlers.onFocus(target, element);
          },
          onlyEnter: function (target, data) {
            handlers.onEnter(null, data || element);
          },
          onLong: function (target, data) {
            handlers.onMenu($(target), data || element);
          }
        }
      };
    });

    return Lampa.Utils.addSource(json, SISI_SOURCE);
  }

  function processViewMenu(menu) {
    if (!menu) return;

    var titleMap = {
      'сортировка': 'Сортування',
      'сортировка видео': 'Сортування відео',
      'категория': 'Категорія',
      'категории': 'Категорії',
      'категории видео': 'Категорії відео',
      'ориентация': 'Орієнтація',
      'качество': 'Якість',
      'продолжительность': 'Тривалість',
      'длительность': 'Тривалість',
      'производитель': 'Виробник',
      'канал': 'Канал',
      'теги': 'Теги',
      'год': 'Рік',
      'страна': 'Країна',
      'поиск': 'Пошук',
      'найти': 'Знайти'
    };

    var subtitleMap = {
      'newest': 'Нові',
      'oldest': 'Старі',
      'most viewed': 'Популярні',
      'mostviewed': 'Популярні',
      'top rated': 'Топ',
      'toprated': 'Топ',
      'longest': 'Найдовші',
      'shortest': 'Найкоротші',
      'all': 'Будь-який',
      'любой': 'Будь-який'
    };

    menu.forEach(function (m) {
      var spl = m.title.split(':');
      var main = spl[0].trim();
      var key = main.toLowerCase();

      m.title = titleMap[key] || Lampa.Utils.capitalizeFirstLetter(main);

      if (spl[1]) {
        var sub = spl[1].trim();
        var subKey = sub.toLowerCase();
        sub = subtitleMap[subKey] || sub.replace(/all/i, 'Будь-який');
        m.subtitle = Lampa.Utils.capitalizeFirstLetter(sub);
      }

      if (m.submenu) {
        m.submenu.forEach(function (s) {
          var st = (s.title || '').trim();
          var sk = st.toLowerCase();
          st = subtitleMap[sk] || titleMap[sk] || st.replace(/all/i, 'Будь-який');
          s.title = Lampa.Utils.capitalizeFirstLetter(st);
        });
      }
    });
  }

  function sisiShowEmpty(comp, er) {
    var empty = new Lampa.Empty({
      descr: typeof er == 'string' ? er : Lampa.Lang.translate('empty_text_two')
    });

    Lampa.Activity.all().forEach(function (active) {
      if (comp.activity == active.activity) {
        active.activity.render().find('.activity__body > div')[0].appendChild(empty.render(true));
      }
    });

    comp.start = empty.start.bind(empty);
    comp.activity.loader(false);
    comp.activity.toggle();
  }

  function sisiViewFilter(menu, object) {
    if (!menu) return;

    var items = menu.filter(function (m) {
      return !m.search_on;
    });
    var search = menu.find(function (m) {
      return m.search_on;
    });

    if (!search) search = object.search_start;
    if (!items.length && !search) return;

    if (search) {
      Lampa.Arrays.insert(items, 0, {
        title: 'Знайти',
        onSelect: function onSelect() {
          $('body').addClass('ambience--enable');
          Lampa.Input.edit(
            {
              title: 'Пошук',
              value: '',
              free: true,
              nosave: true
            },
            function (value) {
              $('body').removeClass('ambience--enable');
              Lampa.Controller.toggle('content');

              if (value) {
                var separator = search.playlist_url.indexOf('?') !== -1 ? '&' : '?';
                Lampa.Activity.push({
                  url: search.playlist_url + separator + 'search=' + encodeURIComponent(value),
                  title: 'Пошук - ' + value,
                  component: 'sisi_view_' + Defined.use_api,
                  search_start: search,
                  page: 1
                });
              }
            }
          );
        }
      });
    }

    Lampa.Select.show({
      title: 'Фільтр',
      items: items,
      onBack: function onBack() {
        Lampa.Controller.toggle('content');
      },
      onSelect: function onSelect(a) {
        menu.forEach(function (m) {
          m.selected = m == a;
        });

        if (a.submenu) {
          Lampa.Select.show({
            title: a.title,
            items: a.submenu,
            onBack: function onBack() {
              sisiViewFilter(menu, object);
            },
            onSelect: function onSelect(b) {
              Lampa.Activity.push({
                title: object.title,
                url: b.playlist_url,
                component: 'sisi_view_' + Defined.use_api,
                page: 1
              });
            }
          });
        } else {
          sisiViewFilter(menu, object);
        }
      }
    });
  }

  function suspendSisiActivity() {
    Utils.hidePreview();
  }

  var menu$1;

  function ApiPWA() {
    var _this = this;

    var network = new Lampa.Reguest();
    network.timeout(REQUEST_TIMEOUT);

    this.menu = function(success, error) {
      if (menu$1) return success(menu$1);
      DotNet.invokeMethodAsync("JinEnergy", 'sisi', '').then(function(data) {
        if (data) {
          menu$1 = data;
          success(menu$1);
        } else {
          error(data.msg);
        }
      })["catch"](function() {
        console.log('Sisi', 'no load menu');
        error();
      });
    };

this.view = function(params, success, error, waiting_rch) {
      // Локальна папка (дані з серверних закладок)
      if (params.url && params.url.indexOf('sisi_folder:') === 0) {
        var folderId = params.url.replace('sisi_folder:', '');
        var f = foldersList().filter(function (x) { return x.id === folderId; })[0];
        var title = f ? f.title : 'Папка';

        loadAllBookmarks(function (list) {
          success(folderBuildViewJson(folderId, title, list));
        });
        return;
      }

      var u = this.account(Lampa.Utils.addUrlComponent(params.url, 'pg=' + (params.page || 1)));
      DotNet.invokeMethodAsync("JinEnergy", u.path, u.query).then(function(json) {
        if (json.list) {
          success(normalizeViewJson(json));
        } else {
          error();
        }
      })["catch"](function() {
        console.log('Sisi', 'no load', u.path + '+' + u.query);
        error();
      });
    };

    this.bookmark = function(element, add, call) {
      call(true);
    };

    this.account = function(u, join) {
      if (join) {
        if (Defined.use_api == 'lampac' && u.indexOf(Defined.localhost.replace('/sisi', '')) == -1) return u;
      }

      var unic_id = Lampa.Storage.get('sisi_unic_id', LOM_ID) || LOM_ID;
      var uid = Lampa.Storage.get('lampac_unic_id', LOM_ID) || LOM_ID;
      var email = Lampa.Storage.get('account', {}).email;

      if (u.indexOf('box_mac=') == -1) u = Lampa.Utils.addUrlComponent(u, 'box_mac=' + unic_id);

      if (email) {
        if (u.indexOf('account_email=') == -1) u = Lampa.Utils.addUrlComponent(u, 'account_email=' + encodeURIComponent(email));
      }

      if (uid) {
        if (u.indexOf('uid=') == -1) u = Lampa.Utils.addUrlComponent(u, 'uid=' + encodeURIComponent(uid));
      }

      if (u.indexOf('token=') == -1) {
        var token = '';
        if (token != '') u = Lampa.Utils.addUrlComponent(u, 'token=');
      }

      if (join) return u;
      return {
        path: u.split('?')[0],
        query: u.split('?')[1]
      };
    };

    this.playlist = function(add_url_query, oncomplite, error) {
      var load = function load() {
        var status = new Lampa.Status(menu$1.length);

        status.onComplite = function(data) {
          var items = [];
          menu$1.forEach(function(m) {
            if (data[m.playlist_url] && data[m.playlist_url].results.length) items.push(data[m.playlist_url]);
          });
          if (items.length) oncomplite(items);
          else error();
        };

        menu$1.forEach(function(m, i) {
          var separator = m.playlist_url.indexOf('?') !== -1 ? '&' : '?';
          var url_query = add_url_query.indexOf('?') !== -1 || add_url_query.indexOf('&') !== -1 ? add_url_query.substring(1) : add_url_query;
          var u = _this.account(m.playlist_url + separator + url_query);

          var b = false;
          var w = setTimeout(function() {
            b = true;
            status.error();
          }, 1000 * 8);
          DotNet.invokeMethodAsync("JinEnergy", u.path, u.query).then(function(json) {
            clearTimeout(w);
            if (b) return;

            if (json.list) {
              json.title = Utils.sourceTitle(m.title);
              json.results = Utils.fixList(json.list);
              json.url = m.playlist_url;
              delete json.list;
              status.append(m.playlist_url, mapPlaylistLine(json));
            } else {
              status.error();
            }
          })["catch"](function() {
            console.log('Sisi', 'no load', u.path + '+' + u.query);
            clearTimeout(w);
            status.error();
          });
        });
      };

      if (menu$1) load();
      else {
        _this.menu(load, error);
      }
    };

    this.main = function(params, oncomplite, error) {
      this.playlist('', oncomplite, error);
    };

    this.search = function(params, oncomplite, error) {
      this.playlist('?search=' + encodeURIComponent(params.query), oncomplite, error);
    };

    this.qualitys = function(video_url, oncomplite, error) {
      var u = this.account(video_url + '&json=true');
      DotNet.invokeMethodAsync("JinEnergy", u.path, u.query).then(oncomplite)["catch"](function(e) {
        console.log('Sisi', 'no load', u.path + '+' + u.query);
        error();
      });
    };

    this.clear = function() {
      network.clear();
    };
  }

  var ApiPWA$1 = new ApiPWA();

  var menu;

  function ApiHttp() {
    var _this = this;

    var network = new Lampa.Reguest();
    network.timeout(REQUEST_TIMEOUT);

    this.menu = function(success, error) {
      if (menu) return success(menu);
      var url = this.account(Defined.localhost);
        url += (url.indexOf('?') === -1 ? '?' : '&') + 'rchtype=' + ((window.rch_nws && window.rch_nws[hostkey] ? window.rch_nws[hostkey].type : window.rch && window.rch[hostkey] ? window.rch[hostkey].type : '') || '');
      network.silent(url, function(data) {
        if (data.channels) {
          var blacklist = [
            'youjizz', 'crocotube',
            'xdsgay', 'xmrgay', 'phubgay', 'gayporntube', 'phubtrans',
            'sexporno', 'fpo', 'familyporn', 'uporno', 'xasiat', 'sexxxxhub',
            'pornve', 'perfectdamen', '3movs', 'vporno', 'ebasos', 'lenkino',
            'ebun', 'jopa', 'porno666', 'trahkino', 'beeg', 'porn4days',
            'pornk', 'huyamba', 'yaeby', '24rolika', 'xxxperevod', 'pornone',
            'porndig', 'oxax', 'chaturbate', 'tizam', 'xnxx', 'spankbang', 'ebalovo'
          ];

          menu = data.channels.filter(function (m) {
            var title = (m.title || '').toLowerCase();
            var url = (m.playlist_url || '').toLowerCase();

            for (var i = 0; i < blacklist.length; i++) {
              if (title.indexOf(blacklist[i]) !== -1 || url.indexOf(blacklist[i]) !== -1) {
                return false;
              }
            }
            return true;
          });

          success(menu);
        } else {
          error(data.msg);
        }
}, error);
    };

    this.view = function(params, success, error, waiting_rch) {
      // Локальна папка (дані з серверних закладок)
      if (params.url && params.url.indexOf('sisi_folder:') === 0) {
        var folderId = params.url.replace('sisi_folder:', '');
        var f = foldersList().filter(function (x) { return x.id === folderId; })[0];
        var title = f ? f.title : 'Папка';

        loadAllBookmarks(function (list) {
          success(folderBuildViewJson(folderId, title, list));
        });
        return;
      }
      var u = Lampa.Utils.addUrlComponent(params.url, 'pg=' + (params.page || 1));
      network.silent(this.account(u), function(json) {
        if (json.rch) {
          if (waiting_rch){
            error();
            return;
          }
          rchRun(json, function() {
            _this.view(params, success, error, true);
          });
        } else if (json.accsdb) {
          error();
          Lampa.Noty.show(json.denymsg || json.msg, {style: 'error', time: 8000});
        } else if (json.list) {
          success(normalizeViewJson(json));
        } else {
          error();
        }
      }, error);
    };

    this.bookmark = function(element, add, call) {
      var u = Defined.localhost + '/bookmark/' + (add ? 'add' : 'remove?id=' + element.bookmark.uid);
      network.silent(this.account(u), function(e) {
        call(true);
      }, function() {
        call(false);
      }, JSON.stringify(element), {
        headers: {
          'Content-Type': 'application/json'
        }
      });
    };

    this.history = function(element, call) {
      var u = Defined.localhost + '/history/remove?id=' + element.history_uid;
      network.silent(this.account(u), function(e) {
        call(true);
      }, function() {
        call(false);
      });
    };

    this.account = function(u) {
      u = u.replace(/^[\?&]+/, '');
      u = u.replace(/[\?&]+$/, '');

      if (u.replace(/[\?&]+$/, '').indexOf('https://cinema.n8n-leoto.ru'.replace(/https:/, '').replace(/http:/, '')) === -1)
        return u;

      var unic_id = Lampa.Storage.get('sisi_unic_id', LOM_ID) || LOM_ID;
      var uid = Lampa.Storage.get('lampac_unic_id', LOM_ID) || LOM_ID;
      var email = Lampa.Storage.get('account', {}).email;

      if (u.indexOf('box_mac=') === -1)
        u = Lampa.Utils.addUrlComponent(u, 'box_mac=' + unic_id);

      if (email) {
        if (u.indexOf('account_email=') === -1)
          u = Lampa.Utils.addUrlComponent(u, 'account_email=' + encodeURIComponent(email));
      }

      if (uid) {
        if (u.indexOf('uid=') === -1)
          u = Lampa.Utils.addUrlComponent(u, 'uid=' + encodeURIComponent(uid));
      }

      if (u.indexOf('token=') === -1) {
        var token = '';
        if (token != '') u = Lampa.Utils.addUrlComponent(u, 'token=');
      }

      var profile_id = Lampa.Storage.get('lampac_profile_id', '');
      if (profile_id != '') u = Lampa.Utils.addUrlComponent(u, 'profile_id=' + profile_id);

      if (u.indexOf('nws_id=') === -1) {
        var nws_id = Lampa.Storage.get('lampac_nws_id', '');
        if (nws_id) u = Lampa.Utils.addUrlComponent(u, 'nws_id=' + encodeURIComponent(nws_id));
      }

      return u;
    };

    this.playlist = function(add_url_query, oncomplite, error) {
      var load = function load() {
        var status = new Lampa.Status(menu.length);

        status.onComplite = function(data) {
          var items = [];
          menu.forEach(function(m) {
            if (data[m.playlist_url] && data[m.playlist_url].results.length) items.push(data[m.playlist_url]);
          });
          if (items.length) oncomplite(items);
          else error();
        };

        menu.forEach(function(m) {
          function loadThis() {
            var separator = m.playlist_url.indexOf('?') !== -1 ? '&' : '?';
            network.silent(_this.account(m.playlist_url.replace(/[\?&]+$/, '') + separator + add_url_query.replace(/^[\?&]+/, '')), function(json) {
              if (json.rch) {
                rchRun(json, function() {
                  loadThis();
                });
              } else if (json.accsdb) {
                status.error();
                Lampa.Noty.show(json.denymsg || json.msg, {style: 'error', time: 8000});
              } else if (json.list) {
                json.title = Utils.sourceTitle(m.title);
                json.results = Utils.fixList(json.list);
                json.url = m.playlist_url;
                delete json.list;
                status.append(m.playlist_url, mapPlaylistLine(json));
              } else {
                status.error();
              }
            }, status.error.bind(status));
          }

          loadThis();
        });
      };

      if (menu) load();
      else {
        _this.menu(load, error);
      }
    };

    this.main = function(params, oncomplite, error) {
      this.playlist('', oncomplite, error);
    };

    this.search = function(params, oncomplite, error) {
      this.playlist('?search=' + encodeURIComponent(params.query), oncomplite, error);
    };

    this.qualitys = function(video_url, oncomplite, error, waiting_rch) {
      network.silent(this.account(video_url + '&json=true'), function(json) {
        if (json.rch) {
          if (waiting_rch) {
            error();
            return;
          }
          rchRun(json, function() {
            _this.qualitys(video_url, oncomplite, error, true);
          });
        } else if (json.accsdb) {
          error();
          Lampa.Noty.show(json.denymsg || json.msg, {style: 'error', time: 8000});
        } else oncomplite(json);
      }, error);
    };

    this.clear = function() {
      network.clear();
    };
  }

  var ApiHttp$1 = new ApiHttp();

  var Api = ApiHttp$1; //Defined.use_api == 'pwa' ? ApiPWA$1 : ApiHttp$1;

  function Sisi(object) {
    var comp = Lampa.Maker.make('Main', object);

    comp.use({
      onCreate: function () {
        Api.main(
          object,
          function (data) {
            this.build(Lampa.Utils.addSource(data, SISI_SOURCE));
          }.bind(this),
          function (er) {
            sisiShowEmpty(this, er);
          }.bind(this)
        );
      },
      onInstance: function (line, data) {
        line.use({
          onMore: function () {
            Lampa.Activity.push({
              url: data.url,
              title: data.title,
              component: 'sisi_view_' + Defined.use_api,
              page: 2
            });
          }
        });
      },
      onPause: suspendSisiActivity,
      onStop: suspendSisiActivity,
      onDestroy: suspendSisiActivity
    });

    return comp;
  }

  function View(object) {
    sisiApplyGridParams(object);

    var menu;
    var comp = Lampa.Maker.make('Category', object, function (module) {
      module.toggle(Lampa.Maker.module('Category').MASK.base, 'Pagination');
    });

    function openSearch() {
      var search = null;
      if (menu && menu.length) {
        for (var i = 0; i < menu.length; i++) {
          if (menu[i].search_on) {
            search = menu[i];
            break;
          }
        }
      }
      if (!search) search = object.search_start;

      if (!search || !search.playlist_url) {
        Lampa.Noty.show('Пошук на цій сторінці недоступний');
        return;
      }

      $('body').addClass('ambience--enable');
      Lampa.Input.edit(
        {
          title: 'Пошук',
          value: '',
          free: true,
          nosave: true
        },
        function (value) {
          $('body').removeClass('ambience--enable');
          Lampa.Controller.toggle('content');

          if (value) {
            var separator = search.playlist_url.indexOf('?') !== -1 ? '&' : '?';
            Lampa.Activity.push({
              url: search.playlist_url + separator + 'search=' + encodeURIComponent(value),
              title: 'Пошук - ' + value,
              component: 'sisi_view_' + Defined.use_api,
              search_start: search,
              page: 1
            });
          }
        }
      );
    }

    comp.filter = function () {
      sisiViewFilter(menu, object);
    };

    comp.openSearch = openSearch;

    comp.use({
      onCreate: function () {
        Api.view(
          object,
          function (data) {
            menu = data.menu;
            processViewMenu(menu);
            this.build(data);

            if (!data.results.length && object.url.indexOf('/bookmarks') !== -1) {
              Lampa.Noty.show('Утримуйте ОК на відео, щоб додати до закладок.', {
                time: 10000
              });
            }
          }.bind(this),
          function (er) {
            sisiShowEmpty(this, er);
          }.bind(this)
        );
      },
      onNext: function (resolve, reject) {
        Api.view(object, resolve, reject);
      },
      onRight: function () {
        comp.filter();
      },
      onPause: suspendSisiActivity,
      onStop: suspendSisiActivity,
      onDestroy: suspendSisiActivity
    });

    return comp;
  }

  var Search = {
    title: 'Троскавка',
    search: function search(params, oncomplite) {
      network.timeout(REQUEST_TIMEOUT);
      network.silent(
        'https://cinema.n8n-leoto.ru/rch/check/connected',
        function (json) {
          if (json.rch) {
            rchRun(json, function () {
              Api.search(params, function (data) {
                oncomplite(Lampa.Utils.addSource(data, SISI_SOURCE));
              });
            });
          } else {
            Api.search(params, function (data) {
              oncomplite(Lampa.Utils.addSource(data, SISI_SOURCE));
            });
          }
        },
        function () {
          oncomplite([]);
        }
      );
    },
    onCancel: function onCancel() {
      Api.clear();
    },
    params: {
      lazy: true,
      align_left: true
    },
    onMore: function onMore(params, close) {
      close();
      var url = Lampa.Utils.addUrlComponent(params.data.url, 'search=' + encodeURIComponent(params.query));
      Lampa.Activity.push({
        url: url,
        title: 'Пошук - ' + params.query,
        component: 'sisi_view_' + Defined.use_api,
        page: 2
      });
    },
    onSelect: function onSelect(params, close) {
      Utils.play(params.element);
    }
  };


  // ── UI assets: CSS + HTML fragments ──
  function sisiCssHtml() {
    return [
      '<style>',
      "@charset 'UTF-8';",
      '/* ── card video preview ── */',
      '.sisi-video-preview {',
      '  position: absolute;',
      '  width: 100%;',
      '  height: 100%;',
      '  left: 0;',
      '  top: 0;',
      '  overflow: hidden;',
      '  border-radius: 1em;',
      '}',
      '.sisi-video-preview video {',
      '  position: absolute;',
      '  width: 100%;',
      '  height: 100%;',
      '  left: 0;',
      '  top: 0;',
      '  object-fit: cover;',
      '}',
      '/* ── menu PWA badge ── */',
      '.sisi-menu-pwa-badge {',
      '  position: absolute;',
      '  right: -0.3em;',
      '  bottom: -0.5em;',
      '  color: #fff;',
      '  padding: 0.2em 0.4em;',
      '  font-size: 0.6em;',
      '  border-radius: 0.5em;',
      '  font-weight: 900;',
      '  text-transform: uppercase;',
      '}',
      '</style>'
    ].join('\n');
  }

  var SISI_ICON_SVG = [
    '<svg width="200" height="243" viewBox="0 0 200 243" fill="none" xmlns="http://www.w3.org/2000/svg">',
    '  <path d="M187.714 130.727C206.862 90.1515 158.991 64.2019 100.983 64.2019C42.9759 64.2019 -4.33044 91.5669 10.875 130.727C26.0805 169.888 63.2501 235.469 100.983 234.997C138.716 234.526 168.566 171.303 187.714 130.727Z" stroke="currentColor" stroke-width="15"/>',
    '  <path d="M102.11 62.3146C109.995 39.6677 127.46 28.816 169.692 24.0979C172.514 56.1811 135.338 64.2018 102.11 62.3146Z" stroke="currentColor" stroke-width="15"/>',
    '  <path d="M90.8467 62.7863C90.2285 34.5178 66.0667 25.0419 31.7127 33.063C28.8904 65.1461 68.8826 62.7863 90.8467 62.7863Z" stroke="currentColor" stroke-width="15"/>',
    '  <path d="M100.421 58.5402C115.627 39.6677 127.447 13.7181 85.2149 9C82.3926 41.0832 83.5258 35.4214 100.421 58.5402Z" stroke="currentColor" stroke-width="15"/>',
    '  <rect x="39.0341" y="98.644" width="19.1481" height="30.1959" rx="9.57407" fill="currentColor"/>',
    '  <rect x="90.8467" y="92.0388" width="19.1481" height="30.1959" rx="9.57407" fill="currentColor"/>',
    '  <rect x="140.407" y="98.644" width="19.1481" height="30.1959" rx="9.57407" fill="currentColor"/>',
    '  <rect x="116.753" y="139.22" width="19.1481" height="30.1959" rx="9.57407" fill="currentColor"/>',
    '  <rect x="64.9404" y="139.22" width="19.1481" height="30.1959" rx="9.57407" fill="currentColor"/>',
    '  <rect x="93.0994" y="176.021" width="19.1481" height="30.1959" rx="9.57407" fill="currentColor"/>',
    '</svg>'
  ].join('\n');

  var SISI_FILTER_BUTTON = [
    '<div class="head__action head__settings selector">',
    '  <svg height="36" viewBox="0 0 38 36" fill="none" xmlns="http://www.w3.org/2000/svg">',
    '    <rect x="1.5" y="1.5" width="35" height="33" rx="1.5" stroke="currentColor" stroke-width="3"></rect>',
    '    <rect x="7" y="8" width="24" height="3" rx="1.5" fill="currentColor"></rect>',
    '    <rect x="7" y="16" width="24" height="3" rx="1.5" fill="currentColor"></rect>',
    '    <rect x="7" y="25" width="24" height="3" rx="1.5" fill="currentColor"></rect>',
    '    <circle cx="13.5" cy="17.5" r="3.5" fill="currentColor"></circle>',
    '    <circle cx="23.5" cy="26.5" r="3.5" fill="currentColor"></circle>',
    '    <circle cx="21.5" cy="9.5" r="3.5" fill="currentColor"></circle>',
    '  </svg>',
    '</div>'
  ].join('\n');

  function sisiMenuItemHtml(title) {
    return [
      '<li class="menu__item selector" data-action="sisi">',
      '  <div class="menu__ico">',
      '    ' + SISI_ICON_SVG,
      '  </div>',
      '  <div class="menu__text">' + title + '</div>',
      '</li>'
    ].join('\n');
  }

  function sisiModalHtml(text, boxMac) {
    return [
      '<div class="about">',
      '  <div>' + (text || 'Добавьте идентификатор устройства в init.conf') + '</div>',
      '  <div class="about__contacts">',
      '    <div>',
      '      <small>unic_id</small><br>',
      '      ' + luid,
      '    </div>',
      '    <div>',
      '      <small>box_mac</small><br>',
      '      ' + boxMac,
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');
  }

  function injectSisiAssets() {
    if (window.sisi_assets_injected) return;
    window.sisi_assets_injected = true;
    $('body').append(sisiCssHtml());
  }


  function startPlugin() {
    injectSisiAssets();
    window['plugin_sisi_' + Defined.use_api + '_ready'] = true;
    Lampa.Storage.set('sisi_unic_id', DEVICE_ID);
    Lampa.Storage.set('lampac_unic_id', DEVICE_ID);
    var unic_id = DEVICE_ID;

    Lampa.Component.add('sisi_' + Defined.use_api, Sisi);
    Lampa.Component.add('sisi_view_' + Defined.use_api, View);
    // addSourceSearch();
    Lampa.Search.addSource(Search);

    function addFilter() {
      var activi;
      var timer;
      var filterButton;
      var searchButton;
      var sitesButton;

      function openFilter() {
        if (!activi) return;
        var comp = activi.activity.component;
        if (comp && typeof comp.filter === 'function') comp.filter();
      }

      function openSearchBtn() {
        if (!activi) return;
        var comp = activi.activity.component;
        if (comp && typeof comp.openSearch === 'function') comp.openSearch();
      }

      // Порядок addIcon зворотний → на екрані: пошук · фільтр · полуничка

      // 3. Список сайтів — іконка як у меню плагіна
      var sitesSvg = SISI_ICON_SVG
        .replace('width="200"', 'width="36"')
        .replace('height="243"', 'height="36"');
      // на випадок, якщо replace не зловить — запасний viewBox лишається, height у addIcon піджене

      sitesButton = Lampa.Head.addIcon(sitesSvg, function () {
        openSitesList();
      });
      sitesButton.addClass('head__sisi-sites');
      sitesButton.hide();

      // 2. Фільтр
      var filterSvg = SISI_FILTER_BUTTON.match(/<svg[\s\S]*<\/svg>/);
      filterButton = Lampa.Head.addIcon(filterSvg ? filterSvg[0] : '', openFilter);
      filterButton.addClass('head__settings');
      filterButton.hide();

      // 1. Пошук
      var searchSvg = [
        '<svg height="36" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">',
        '  <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/>',
        '  <path d="M20 20L16.5 16.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
        '</svg>'
      ].join('');
      searchButton = Lampa.Head.addIcon(searchSvg, openSearchBtn);
      searchButton.addClass('head__search');
      searchButton.hide();

      function setVisible(show) {
        if (show) {
          filterButton.show();
          sitesButton.show();
        } else {
          filterButton.hide();
          searchButton.hide();
          sitesButton.hide();
          activi = false;
        }
      }

      Lampa.Listener.follow('activity', function (e) {
        if (e.type == 'start') activi = e.object;

        clearTimeout(timer);
        timer = setTimeout(function () {
          if (activi && activi.component !== 'sisi_view_' + Defined.use_api) {
            setVisible(false);
          }
        }, 1000);

        if (e.type == 'start' && e.component == 'sisi_view_' + Defined.use_api) {
          var isFolder = activi.url && String(activi.url).indexOf('sisi_folder:') === 0;
          filterButton.show();
          sitesButton.show();
          if (isFolder) searchButton.hide();
          else searchButton.show();
          activi = e.object;
        }
      });
    }

    function addSettings() {
      if (window.sisi_add_param_ready) return;
      window.sisi_add_param_ready = true;
      Lampa.SettingsApi.addComponent({
        component: 'sisi',
        name: Lampa.Lang.translate('lampac_sisiname'),
        icon: SISI_ICON_SVG
      });
      Lampa.SettingsApi.addParam({
        component: 'sisi',
        param: {
          name: 'sisi_preview',
          type: 'trigger',
          values: '',
          "default": true
        },
        field: {
          name: 'Передперегляд',
          description: 'Показувати передпегляд при наведенні на картку'
        },
        onRender: function onRender(item) {}
      });
      Lampa.SettingsApi.addParam({
        component: 'sisi',
        param: {
          name: 'sisi_history',
          type: 'trigger',
          values: '',
          "default": true
        },
        field: {
          name: 'Історія',
          description: 'Зберігати історію переглядів'
        },
        onRender: function onRender(item) {}
      });
      Lampa.SettingsApi.addParam({
        component: 'sisi',
        param: {
          name: 'sisi_grid',
          type: 'select',
          values: {
            '2': '📱 4×6  ·  📺 4×3',
            '3': '📱 2×4  ·  📺 3×2',
            '4': '📱 3×5  ·  📺 4×3',
            '5': '📱 4×6  ·  📺 5×3',
            '6': '📱 5×7  ·  📺 6×3'
          },
          "default": '3'
        },
        field: {
          name: 'Сітка відео',
          description: 'Портрет / ландшафт. Зміна після перезаходу на сторінку'
        },
        onRender: function onRender(item) {}
      });
    }
    function openSitesList() {
      if (!Lampa.ParentalControl) {
        Lampa.ParentalControl = {
          query: function (success) {
            if (typeof success === 'function') success();
          }
        };
      }

      Lampa.ParentalControl.query(function () {
        Api.menu(function (data) {
          var items = [];

          var myFolders = foldersList();
          myFolders.forEach(function (f) {
            items.push({
              title: '📁 ' + f.title,
              sisi_folder: true,
              folder_id: f.id,
              folder_title: f.title
            });
          });

          data.forEach(function (a) {
            a.title = Utils.sourceTitle(a.title);
            if (/истори/i.test(a.title || '')) a.title = 'Історія';
          });

          var channels = data.filter(function (m) {
            var title = (m.title || '').toLowerCase();
            var url = (m.playlist_url || '').toLowerCase();
            return title.indexOf('заклад') === -1 &&
                   title.indexOf('bookmark') === -1 &&
                   url.indexOf('bookmark') === -1;
          });

          items = items.concat(channels);

          Lampa.Select.show({
            title: 'Сайти',
            items: items,
            onSelect: function (a) {
              if (a.sisi_folder) {
                Lampa.Activity.push({
                  url: 'sisi_folder:' + a.folder_id,
                  title: a.folder_title,
                  component: 'sisi_view_' + Defined.use_api,
                  page: 1
                });
              } else if (a.playlist_url) {
                Lampa.Activity.push({
                  url: a.playlist_url,
                  title: a.title,
                  component: 'sisi_view_' + Defined.use_api,
                  page: 1
                });
              } else {
                Lampa.Activity.push({
                  url: '',
                  title: Lampa.Lang.translate('lampac_sisiname'),
                  component: 'sisi_' + Defined.use_api,
                  page: 1
                });
              }
            },
            onLong: function (a) {
              if (!a.sisi_folder) return;

              Lampa.Select.show({
                title: a.folder_title,
                items: [
                  { title: 'Перейменувати', action: 'rename' },
                  { title: 'Видалити папку', action: 'delete' }
                ],
                onSelect: function (m) {
                  if (m.action === 'rename') {
                    Lampa.Input.edit(
                      {
                        title: 'Нова назва',
                        value: a.folder_title,
                        free: true,
                        nosave: true
                      },
                      function (value) {
                        Lampa.Controller.toggle('menu');
                        if (value && value.trim()) {
                          folderRename(a.folder_id, value.trim());
                          Lampa.Noty.show('Перейменовано');
                        }
                      }
                    );
                  } else if (m.action === 'delete') {
                    Lampa.Select.show({
                      title: 'Видалити «' + a.folder_title + '»?',
                      items: [
                        { title: 'Так, видалити', confirm: true },
                        { title: 'Скасувати' }
                      ],
                      onSelect: function (c) {
                        Lampa.Controller.toggle('menu');
                        if (c.confirm) {
                          folderDelete(a.folder_id);
                          Lampa.Noty.show('Папку видалено');
                        }
                      },
                      onBack: function () {
                        Lampa.Controller.toggle('menu');
                      }
                    });
                  }
                },
                onBack: function () {
                  Lampa.Controller.toggle('menu');
                }
              });
            },
            onBack: function () {
              Lampa.Controller.toggle('content');
            }
          });
        }, function (e) {
          if (typeof e == 'string') modal(e);
        });
      }, function () {});
    }

    function add() {
      var button = $(sisiMenuItemHtml(Lampa.Lang.translate('lampac_sisiname')));

      if (Defined.use_api == 'pwa') {
        var pw = $('<div class="sisi-menu-pwa-badge">p</div>');
        button.find('.menu__ico').css('position', 'relative').append(pw);
      }

      button.on('hover:enter', function () {
        openSitesList();
      });
      $('.menu .menu__list').eq(0).append(button);
    }

    function init() {
      if (window.lampa_settings.sisi_app) {
        Api.menu(function (data) {
          data.forEach(function (a) {
            a.title = Utils.sourceTitle(a.title);

            Lampa.Menu.addButton('<img src="./img/icons/settings/more.svg">', a.title, function () {
              if (a.playlist_url) {
                Lampa.Activity.push({
                  url: a.playlist_url,
                  title: a.title,
                  component: 'sisi_view_' + Defined.use_api,
                  page: 1
                });
              } else {
                Lampa.Activity.push({
                  url: '',
                  title: Lampa.Lang.translate('lampac_sisiname'),
                  component: 'sisi_' + Defined.use_api,
                  page: 1
                });
              }
            });
          });
        });
      } else {
        add();
      }

      addFilter();
      addSettings();
    }

    if (window.appready) init();
    else {
      Lampa.Listener.follow('app', function(e) {
        if (e.type == 'ready') init();
      });
    }
  }

  if (!window['plugin_sisi_' + Defined.use_api + '_ready']) {
    startPlugin();
  }

})();
