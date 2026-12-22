/* ZV Acomodações — app das lojas (Capacitor)
   Funciona no celular (com os recursos nativos) e no navegador (para testes). */
(function () {
  'use strict';

  var SITE = 'https://www.zvacomodacoes.com.br/';
  var URL_DADOS = SITE + 'app/dados.json';
  var CAP = window.Capacitor || null;
  var NATIVO = !!(CAP && CAP.isNativePlatform && CAP.isNativePlatform());
  var P = (CAP && CAP.Plugins) || {};

  var dados = null;
  var favoritos = [];
  var guiaAtual = null;
  var guiaSalvoEm = null;

  /* ---------- utilidades ---------- */
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function foto(caminho) { return /^https?:/.test(caminho) ? caminho : SITE + caminho; }
  function tela() { return document.getElementById('tela'); }

  var timerAviso;
  function aviso(texto) {
    var el = document.getElementById('aviso');
    el.textContent = texto;
    el.classList.add('on');
    clearTimeout(timerAviso);
    timerAviso = setTimeout(function () { el.classList.remove('on'); }, 3200);
  }

  function vibrar() {
    if (NATIVO && P.Haptics) P.Haptics.impact({ style: 'LIGHT' }).catch(function () {});
  }

  function guardar(chave, valor) {
    var texto = JSON.stringify(valor);
    if (NATIVO && P.Preferences) return P.Preferences.set({ key: chave, value: texto });
    try { localStorage.setItem(chave, texto); } catch (e) {}
    return Promise.resolve();
  }
  function ler(chave) {
    if (NATIVO && P.Preferences) {
      return P.Preferences.get({ key: chave }).then(function (r) {
        try { return r && r.value ? JSON.parse(r.value) : null; } catch (e) { return null; }
      });
    }
    try { var v = localStorage.getItem(chave); return Promise.resolve(v ? JSON.parse(v) : null); }
    catch (e) { return Promise.resolve(null); }
  }

  // Abre WhatsApp, telefone, e-mail, mapas e Instagram fora do app
  function abrirFora(url) {
    if (NATIVO && P.AppLauncher) {
      return P.AppLauncher.openUrl({ url: url }).catch(function () { window.open(url, '_blank'); });
    }
    window.open(url, '_blank');
  }
  // Abre páginas da web dentro do app (Safari/Chrome embutido)
  function abrirPagina(url) {
    if (NATIVO && P.Browser) return P.Browser.open({ url: url, toolbarColor: '#0E0E0E' });
    window.open(url, '_blank');
  }
  function whats(texto) {
    abrirFora('https://wa.me/' + dados.empresa.whatsapp + '?text=' + encodeURIComponent(texto));
  }

  function icone(nome) {
    var d = {
      whats: '<path d="M21 12a8 8 0 0 1-11.8 7L4 20l1-5A8 8 0 1 1 21 12z"/>',
      compart: '<path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
      sino: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
      casa: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
      coracao: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>'
    }[nome];
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  }

  /* ---------- dados: site > cópia salva > cópia do app ---------- */
  function buscarComPrazo(url, ms) {
    return Promise.race([
      fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
      new Promise(function (_, rej) { setTimeout(function () { rej(new Error('tempo')); }, ms); })
    ]);
  }
  function carregarDados() {
    return buscarComPrazo(URL_DADOS, 6000)
      .then(function (d) {
        if (!d || !d.imoveis) throw new Error('vazio');
        guiaSalvoEm = new Date().toISOString();
        guardar('zv-dados', d); guardar('zv-dados-em', guiaSalvoEm);
        return d;
      })
      .catch(function () {
        return Promise.all([ler('zv-dados'), ler('zv-dados-em')]).then(function (r) {
          if (r[0] && r[0].imoveis) { guiaSalvoEm = r[1]; return r[0]; }
          return fetch('dados.json').then(function (x) { return x.json(); });
        });
      });
  }

  /* ---------- telas ---------- */
  function cartaoImovel(im) {
    var on = favoritos.indexOf(im.id) >= 0;
    var capa = im.fotos[0];
    return '' +
      '<article class="cartao" data-id="' + esc(im.id) + '">' +
        '<div class="foto">' +
          '<img src="' + esc(foto(capa[0])) + '" alt="' + esc(capa[1]) + '" loading="lazy">' +
          '<button class="fav' + (on ? ' on' : '') + '" data-acao="fav" aria-pressed="' + on + '" aria-label="' + (on ? 'Tirar dos favoritos' : 'Salvar nos favoritos') + '">' + icone('coracao') + '</button>' +
          '<button class="mais" data-acao="fotos">' + im.fotos.length + ' fotos</button>' +
        '</div>' +
        '<div class="cartao-corpo">' +
          '<span class="etiqueta">' + esc(im.regiao) + '</span>' +
          '<div class="nome">' + esc(im.nome) + '</div>' +
          '<p class="resumo">' + esc(im.resumo) + '</p>' +
          '<div class="botoes">' +
            '<button class="b b-ouro" data-acao="reservar">' + icone('whats') + 'Reservar com desconto</button>' +
            '<button class="b b-linha" data-acao="compartilhar">' + icone('compart') + 'Compartilhar</button>' +
            '<button class="b b-linha" data-acao="airbnb">Ver no Airbnb</button>' +
          '</div>' +
        '</div>' +
      '</article>';
  }

  var TELAS = {
    imoveis: function () {
      return '<span class="etiqueta">Acomodações</span>' +
        '<h1>Escolha a sua estadia</h1>' +
        '<p class="intro">Reservando direto pelo WhatsApp você não paga a taxa das plataformas.</p>' +
        dados.imoveis.map(cartaoImovel).join('');
    },

    favoritos: function () {
      var lista = dados.imoveis.filter(function (im) { return favoritos.indexOf(im.id) >= 0; });
      if (!lista.length) {
        return '<h1>Favoritos</h1><div class="vazio">' + icone('coracao') +
          '<p>Toque no coração de um imóvel para guardar aqui. Fica salvo no seu celular.</p>' +
          '<button class="b b-linha" data-ir="imoveis">Ver imóveis</button></div>';
      }
      return '<h1>Favoritos</h1><p class="intro">Os imóveis que você guardou.</p>' + lista.map(cartaoImovel).join('');
    },

    guia: function () {
      if (!guiaAtual) guiaAtual = dados.imoveis[0].id;
      var im = dados.imoveis.filter(function (x) { return x.id === guiaAtual; })[0] || dados.imoveis[0];
      var g = dados.guiaGeral || {};
      var dicas = (dados.dicas || {})[im.guia && im.guia.dicas] || null;
      var h = '<span class="etiqueta">Guia do hóspede</span><h1>Tudo para a sua estadia</h1>' +
        '<p class="intro">Funciona mesmo sem internet depois de aberto uma vez.' +
        (guiaSalvoEm ? '<br><span class="selo"><i></i>Guia salvo no celular</span>' : '') + '</p>' +
        '<div class="seletor" role="tablist">' + dados.imoveis.map(function (x) {
          return '<button class="chip' + (x.id === im.id ? ' on' : '') + '" data-guia="' + esc(x.id) + '" role="tab" aria-selected="' + (x.id === im.id) + '">' + esc(x.nome) + '</button>';
        }).join('') + '</div>';

      var horarios = [];
      if (im.guia && im.guia.checkin || g.checkin) horarios.push(['Check-in', (im.guia && im.guia.checkin) || g.checkin]);
      if (im.guia && im.guia.checkout || g.checkout) horarios.push(['Check-out', (im.guia && im.guia.checkout) || g.checkout]);
      if (horarios.length) {
        h += '<section class="cartao"><div class="cartao-corpo"><h2>Horários</h2><ul class="lista">' +
          horarios.map(function (x) { return '<li><span class="marca"></span><div><strong>' + esc(x[0]) + '</strong><br>' + esc(x[1]) + '</div></li>'; }).join('') +
          '</ul></div></section>';
      }

      h += '<section class="cartao"><div class="cartao-corpo"><h2>Chegada e Wi-Fi</h2><p>' + esc((im.guia && im.guia.acesso) || g.acesso) + '</p>' +
        '<div class="botoes"><button class="b b-ouro" data-acao-guia="duvida">' + icone('whats') + 'Falar com a ZV</button></div></div></section>';

      var regras = (im.guia && im.guia.regras) || g.regras;
      if (regras && regras.length) {
        h += '<section class="cartao"><div class="cartao-corpo"><h2>Regras da casa</h2><ul class="lista">' +
          regras.map(function (r) { return '<li><span class="marca"></span><div>' + esc(r) + '</div></li>'; }).join('') + '</ul></div></section>';
      }

      var saida = (im.guia && im.guia.saida) || g.saida;
      if (saida && saida.length) {
        h += '<section class="cartao"><div class="cartao-corpo"><h2>Na hora de sair</h2><ul class="lista">' +
          saida.map(function (r) { return '<li><span class="marca"></span><div>' + esc(r) + '</div></li>'; }).join('') + '</ul></div></section>';
      }

      if (dicas) {
        h += '<section class="cartao"><div class="cartao-corpo"><h2>Dicas de ' + esc(dicas.titulo) + '</h2><ul class="lista">' +
          dicas.itens.map(function (r) { return '<li><span class="marca"></span><div>' + esc(r) + '</div></li>'; }).join('') + '</ul></div></section>';
      }

      h += '<section class="cartao"><div class="cartao-corpo"><h2>Emergências</h2>' +
        (dados.emergencias || []).map(function (e) {
          return '<button class="linha-acao" data-ligar="' + esc(e[1]) + '"><span>' + esc(e[0]) + '<small>Ligar ' + esc(e[1]) + '</small></span><span class="seta">&#8250;</span></button>';
        }).join('') + '</div></section>';

      h += '<section class="cartao"><div class="cartao-corpo"><h2>Lembrete do check-in</h2>' +
        '<p class="intro">Avisamos no seu celular na véspera da chegada.</p>' +
        '<div class="campo"><label for="lem-data">Data do check-in</label><input type="date" id="lem-data"></div>' +
        '<div class="botoes"><button class="b b-ouro" data-acao-guia="lembrete">' + icone('sino') + 'Ativar lembrete</button></div>' +
        '</div></section>';
      return h;
    },

    proprietario: function () {
      return '<span class="etiqueta">Para proprietários</span><h1>Seu imóvel na palma da mão</h1>' +
        '<p class="intro">Veja o calendário do seu imóvel e bloqueie datas para usar quando quiser.</p>' +
        '<section class="cartao"><div class="cartao-corpo">' +
          '<button class="linha-acao" data-acao-prop="entrar"><span>Entrar na área do proprietário<small>Use o login e a senha enviados pela ZV</small></span><span class="seta">&#8250;</span></button>' +
          '<button class="linha-acao" data-acao-prop="senha"><span>Esqueci a senha<small>A ZV envia um novo acesso pelo WhatsApp</small></span><span class="seta">&#8250;</span></button>' +
        '</div></section>' +
        '<section class="cartao"><div class="cartao-corpo"><h2>Ainda não é cliente?</h2>' +
          '<p class="resumo">A ZV cuida de anúncios, preços, hóspedes, limpeza e manutenção. Você acompanha tudo por aqui.</p>' +
          '<div class="botoes"><button class="b b-ouro" data-acao-prop="captar">' + icone('whats') + 'Quero que meu imóvel renda mais</button>' +
          '<button class="b b-linha" data-acao-prop="saiba">Como funciona</button></div>' +
        '</div></section>';
    },

    contato: function () {
      var e = dados.empresa;
      return '<span class="etiqueta">Contato</span><h1>Fale com a ZV</h1>' +
        '<p class="intro">Atendimento ' + esc(e.atendimento.charAt(0).toLowerCase() + e.atendimento.slice(1)) + '.</p>' +
        '<section class="cartao"><div class="cartao-corpo">' +
          '<button class="linha-acao" data-contato="whats"><span>WhatsApp<small>(21) 97060-3757</small></span><span class="seta">&#8250;</span></button>' +
          '<button class="linha-acao" data-contato="ligar"><span>Ligar<small>(21) 97060-3757</small></span><span class="seta">&#8250;</span></button>' +
          '<button class="linha-acao" data-contato="email"><span>E-mail<small>' + esc(e.email) + '</small></span><span class="seta">&#8250;</span></button>' +
          '<button class="linha-acao" data-contato="insta"><span>Instagram<small>@zvacomodacoes</small></span><span class="seta">&#8250;</span></button>' +
          '<button class="linha-acao" data-contato="avaliar"><span>Avaliar no Google<small>Sua opinião ajuda outros hóspedes</small></span><span class="seta">&#8250;</span></button>' +
          '<button class="linha-acao" data-contato="site"><span>Site<small>zvacomodacoes.com.br</small></span><span class="seta">&#8250;</span></button>' +
        '</div></section>' +
        '<p class="resumo" style="text-align:center">ZV Administração e Consultoria Ltda</p>';
    }
  };

  var abaAtual = 'imoveis';
  function mostrar(aba) {
    abaAtual = aba;
    tela().innerHTML = TELAS[aba]();
    document.querySelectorAll('.abas button').forEach(function (b) {
      var on = b.getAttribute('data-aba') === aba;
      b.classList.toggle('ativa', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
    var chip = document.querySelector('.chip.on');
    if (chip && chip.scrollIntoView) chip.scrollIntoView({ inline: 'center', block: 'nearest' });
  }

  /* ---------- galeria ---------- */
  var gal = { fotos: [], i: 0 };
  function abrirGaleria(im, i) {
    gal.fotos = im.fotos; gal.i = i || 0;
    document.getElementById('galeria').hidden = false;
    pintarGaleria();
  }
  function pintarGaleria() {
    var g = document.getElementById('galeria');
    var f = gal.fotos[gal.i];
    g.querySelector('img').src = foto(f[0]);
    g.querySelector('img').alt = f[1];
    g.querySelector('.galeria-leg').textContent = f[1];
    g.querySelector('.galeria-cont').textContent = (gal.i + 1) + ' de ' + gal.fotos.length;
  }
  function moverGaleria(dir) {
    var n = gal.fotos.length;
    gal.i = ((gal.i + dir) % n + n) % n;
    pintarGaleria();
  }
  function fecharGaleria() { document.getElementById('galeria').hidden = true; }

  /* ---------- ações ---------- */
  function imovelDe(el) {
    var art = el.closest('[data-id]');
    var id = art && art.getAttribute('data-id');
    return dados.imoveis.filter(function (x) { return x.id === id; })[0];
  }

  function alternarFavorito(im, botao) {
    var i = favoritos.indexOf(im.id);
    if (i >= 0) favoritos.splice(i, 1); else favoritos.push(im.id);
    guardar('zv-favoritos', favoritos);
    vibrar();
    if (abaAtual === 'favoritos') { mostrar('favoritos'); return; }
    var on = i < 0;
    botao.classList.toggle('on', on);
    botao.setAttribute('aria-pressed', String(on));
    botao.setAttribute('aria-label', on ? 'Tirar dos favoritos' : 'Salvar nos favoritos');
    aviso(on ? 'Salvo nos favoritos' : 'Removido dos favoritos');
  }

  function compartilhar(im) {
    var texto = im.nome + ' (' + im.regiao + ') pela ZV Acomodações: ' + im.resumo + '.';
    var url = SITE + '#acomodacoes';
    if (NATIVO && P.Share) return P.Share.share({ title: im.nome, text: texto, url: url, dialogTitle: 'Compartilhar imóvel' }).catch(function () {});
    if (navigator.share) return navigator.share({ title: im.nome, text: texto, url: url }).catch(function () {});
    abrirFora('https://wa.me/?text=' + encodeURIComponent(texto + ' ' + url));
  }

  function ativarLembrete() {
    var campo = document.getElementById('lem-data');
    var im = dados.imoveis.filter(function (x) { return x.id === guiaAtual; })[0];
    if (!campo.value) { aviso('Escolha a data do check-in.'); campo.focus(); return; }
    var p = campo.value.split('-');
    var vespera = new Date(+p[0], +p[1] - 1, +p[2] - 1, 18, 0, 0);
    if (vespera.getTime() <= Date.now()) { aviso('Escolha uma data a partir de depois de amanhã.'); return; }
    if (!(NATIVO && P.LocalNotifications)) { aviso('O lembrete funciona no app instalado no celular.'); return; }
    var LN = P.LocalNotifications;
    LN.requestPermissions().then(function (r) {
      if (r.display !== 'granted') { aviso('Permita as notificações da ZV nos ajustes do celular.'); return; }
      return LN.schedule({ notifications: [{
        id: Math.floor(vespera.getTime() / 60000) % 2147483647,
        title: 'Amanhã é o seu check-in',
        body: im.nome + ': abra o guia da estadia e fale com a ZV se precisar de algo.',
        schedule: { at: vespera },
        extra: { aba: 'guia', imovel: im.id }
      }] }).then(function () {
        vibrar();
        aviso('Lembrete ativado para ' + vespera.toLocaleDateString('pt-BR') + ' às 18h.');
      });
    }).catch(function () { aviso('Não foi possível ativar o lembrete agora.'); });
  }

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('button, a');
    if (!el) return;

    var aba = el.getAttribute('data-aba') || el.getAttribute('data-ir');
    if (aba) { mostrar(aba); return; }

    var acao = el.getAttribute('data-acao');
    if (acao) {
      var im = imovelDe(el);
      if (acao === 'fav') alternarFavorito(im, el);
      else if (acao === 'fotos') abrirGaleria(im, 0);
      else if (acao === 'reservar') whats('Olá! Vim pelo app da ZV e quero reservar o ' + im.nome + '. Minhas datas são: ');
      else if (acao === 'compartilhar') compartilhar(im);
      else if (acao === 'airbnb') abrirPagina(im.airbnb);
      return;
    }

    var guia = el.getAttribute('data-guia');
    if (guia) { guiaAtual = guia; guardar('zv-guia', guia); mostrar('guia'); return; }

    var ag = el.getAttribute('data-acao-guia');
    if (ag === 'duvida') {
      var atual = dados.imoveis.filter(function (x) { return x.id === guiaAtual; })[0];
      whats('Olá! Estou com uma reserva no ' + atual.nome + ' e tenho uma dúvida: ');
      return;
    }
    if (ag === 'lembrete') { ativarLembrete(); return; }

    var ligar = el.getAttribute('data-ligar');
    if (ligar) { abrirFora('tel:' + ligar); return; }

    var ap = el.getAttribute('data-acao-prop');
    if (ap === 'entrar') { abrirPagina(dados.empresa.areaProprietario); return; }
    if (ap === 'senha') { whats('Olá! Sou proprietário e preciso de um novo acesso à área do proprietário da ZV.'); return; }
    if (ap === 'captar') { whats('Olá! Vim pelo app da ZV. Tenho um imóvel e quero saber como funciona a gestão por temporada.'); return; }
    if (ap === 'saiba') { abrirPagina(SITE + 'gestao-de-aluguel-por-temporada.html'); return; }

    var c = el.getAttribute('data-contato');
    if (c) {
      var e = dados.empresa;
      if (c === 'whats') whats('Olá! Vim pelo app da ZV Acomodações.');
      else if (c === 'ligar') abrirFora('tel:' + e.telefone);
      else if (c === 'email') abrirFora('mailto:' + e.email);
      else if (c === 'insta') abrirFora(e.instagram);
      else if (c === 'avaliar') abrirFora(e.avaliarGoogle);
      else if (c === 'site') abrirPagina(e.site);
    }
  });

  // galeria: botões, teclado e deslizar o dedo
  var g = document.getElementById('galeria');
  g.querySelector('.galeria-fechar').addEventListener('click', fecharGaleria);
  g.querySelectorAll('.galeria-nav button').forEach(function (b) {
    b.addEventListener('click', function () { moverGaleria(+b.getAttribute('data-dir')); });
  });
  var x0 = null;
  g.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  g.addEventListener('touchend', function (e) {
    if (x0 == null) return;
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) moverGaleria(dx < 0 ? 1 : -1);
    x0 = null;
  });
  document.addEventListener('keydown', function (e) {
    if (g.hidden) return;
    if (e.key === 'Escape') fecharGaleria();
    if (e.key === 'ArrowRight') moverGaleria(1);
    if (e.key === 'ArrowLeft') moverGaleria(-1);
  });

  /* ---------- início ---------- */
  function iniciar() {
    if (NATIVO) {
      if (P.StatusBar) { P.StatusBar.setStyle({ style: 'DARK' }).catch(function () {}); P.StatusBar.setBackgroundColor && P.StatusBar.setBackgroundColor({ color: '#0E0E0E' }).catch(function () {}); }
      if (P.App) {
        P.App.addListener('backButton', function () {
          if (!g.hidden) { fecharGaleria(); return; }
          if (abaAtual !== 'imoveis') { mostrar('imoveis'); return; }
          P.App.exitApp();
        });
      }
      if (P.LocalNotifications) {
        P.LocalNotifications.addListener('localNotificationActionPerformed', function (a) {
          var extra = a && a.notification && a.notification.extra;
          if (extra && extra.imovel) guiaAtual = extra.imovel;
          if (dados) mostrar('guia');
        });
      }
    }

    Promise.all([carregarDados(), ler('zv-favoritos'), ler('zv-guia')]).then(function (r) {
      dados = r[0];
      favoritos = Array.isArray(r[1]) ? r[1] : [];
      if (r[2]) guiaAtual = r[2];
      mostrar(abaAtual);
      if (NATIVO && P.SplashScreen) P.SplashScreen.hide().catch(function () {});
    }).catch(function () {
      tela().innerHTML = '<div class="vazio"><p>Não foi possível abrir agora. Verifique a internet e tente de novo.</p></div>';
    });
  }
  iniciar();
})();
