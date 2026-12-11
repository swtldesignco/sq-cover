/*
 * Test double for the native Squarespace 7.1 header script.
 * Repeats what Squarespace does on a live site (checked 2026-12-11):
 *   - the burger toggles "header--menu-open" on <body> and "burger--active" on itself
 *   - folders move out of the root list and slide in as a second level
 * Not part of any install.
 */
(function () {
  'use strict';

  var list = document.querySelector('.header-menu-nav-list');
  var rootFolder = list.querySelector('[data-folder="root"]');
  rootFolder.classList.add('header-menu-nav-folder--active');

  // Squarespace lifts nested folders up to sit beside the root folder.
  var nested = rootFolder.querySelectorAll('.header-menu-nav-folder');
  for (var i = 0; i < nested.length; i++) { list.appendChild(nested[i]); }

  function closeFolders() {
    rootFolder.classList.remove('header-menu-nav-folder--open');
    var folders = list.querySelectorAll('.header-menu-nav-folder:not([data-folder="root"])');
    for (var j = 0; j < folders.length; j++) { folders[j].classList.remove('header-menu-nav-folder--active'); }
  }

  function toggleMenu() {
    var open = !document.body.classList.contains('header--menu-open');
    document.body.classList.toggle('header--menu-open', open);
    var buttons = document.querySelectorAll('.header-burger-btn');
    for (var k = 0; k < buttons.length; k++) {
      buttons[k].classList.toggle('burger--active', open);
      buttons[k].querySelector('.js-header-burger-open-title').hidden = open;
      buttons[k].querySelector('.js-header-burger-close-title').hidden = !open;
    }
    if (!open) { setTimeout(closeFolders, 600); }
  }

  document.addEventListener('click', function (event) {
    if (event.target.closest('.header-burger-btn')) {
      toggleMenu();
      return;
    }
    var folderLink = event.target.closest('.header-menu [data-folder-id]');
    if (folderLink) {
      event.preventDefault();
      var target = list.querySelector('[data-folder="' + folderLink.getAttribute('data-folder-id') + '"]');
      if (target) {
        rootFolder.classList.add('header-menu-nav-folder--open');
        target.classList.add('header-menu-nav-folder--active');
      }
      return;
    }
    if (event.target.closest('.header-menu [data-action="back"]')) {
      event.preventDefault();
      closeFolders();
    }
  });
})();
