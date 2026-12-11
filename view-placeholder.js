// まだ作っていない画面
App.views = App.views || {};
(function () {
  const { el } = App.ui;
  function make(title, ico, step, text) {
    return {
      title,
      render(root) {
        root.appendChild(el('div', { class: 'placeholder' },
          el('div', { class: 'ico' }, ico),
          el('p', null, step + 'で作ります'),
          el('p', { class: 'small' }, text)
        ));
      },
    };
  }
})();
