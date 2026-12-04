/*
 * UnhaTV para TizenBrew
 * A página já trata as teclas do controle Samsung; aqui só marcamos o ambiente.
 */
(function () {
  'use strict';
  if (window.__unhaTV) return;
  window.__unhaTV = true;
  document.documentElement.classList.add('tizenbrew');
})();
