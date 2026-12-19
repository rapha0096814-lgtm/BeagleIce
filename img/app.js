/* =========================================================================
       1. AUTENTICACAO LOCAL (djb2 + localStorage)
       ========================================================================= */
    (function () {
      const USERS_KEY = 'beagle_usuarios';
      const SESSION_KEY = 'beagle_sessao';
      const PRIVATE_ROUTES = ['conta.html'];

      function hashSenha(str) {
        let hash = 5381;
        for (let i = 0; i < str.length; i++) {
          hash = ((hash << 5) + hash) + str.charCodeAt(i);
          hash = hash & 0xffffffff;
        }
        return 'djb2_' + (hash >>> 0).toString(16);
      }

      function getUsers() {
        try {
          const data = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
          return Array.isArray(data) ? data : [];
        } catch (e) {
          return [];
        }
      }

      function setUsers(users) {
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
      }

      function setSessao(sessao) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(sessao));
        window.__beagleUser = sessao;
      }

      function getSessao() {
        try {
          return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
        } catch (e) {
          return null;
        }
      }

      function limparSessao() {
        localStorage.removeItem(SESSION_KEY);
        window.__beagleUser = null;
      }

      function usuarioAtual() { return getSessao(); }
      function logado() { return Boolean(getSessao() && getSessao().id); }

      function logout() {
        limparSessao();
        showToast('Você saiu da sua conta.');
        if (window.navigate) window.navigate('index.html', true);
      }

      function rotaAtual() {
        const hash = (location.hash || '').replace(/^#/, '');
        return hash || window.__currentRoute || 'index.html';
      }

      function proteger() {
        const atual = rotaAtual();
        if (PRIVATE_ROUTES.includes(atual) && !logado()) {
          window.__currentRoute = 'login.html';
          return false;
        }
        return true;
      }

      function injetarUsuarioNoHeader() {
        const sessao = usuarioAtual();
        window.__beagleUser = sessao || null;

        const boxLogado = document.getElementById('user-logado');
        const btnEntrar = document.getElementById('btn-entrar');
        const nomeEl = document.getElementById('user-nome');
        const avatarEl = document.getElementById('user-avatar');
        const btnSair = document.getElementById('btn-sair');
        const btnSair2 = document.getElementById('btn-sair2');

        if (sessao && sessao.nome) {
          if (boxLogado) boxLogado.style.display = 'inline-flex';
          if (btnEntrar) btnEntrar.style.display = 'none';
          const primeiroNome = String(sessao.nome).trim().split(/\s+/)[0];
          if (nomeEl) nomeEl.textContent = 'Olá, ' + primeiroNome;
          if (avatarEl) avatarEl.textContent = primeiroNome.charAt(0).toUpperCase();
        } else {
          if (boxLogado) boxLogado.style.display = 'none';
          if (btnEntrar) btnEntrar.style.display = 'inline-flex';
        }

        [btnSair, btnSair2].forEach(function (btn) {
          if (btn && !btn.dataset.bound) {
            btn.dataset.bound = '1';
            btn.addEventListener('click', function () { logout(); });
          }
        });
      }

      window.BeagleAuth = {
        hashSenha,
        getUsers,
        setUsers,
        setSessao,
        getSessao,
        limparSessao,
        usuarioAtual,
        logado,
        logout,
        proteger,
        injetarUsuarioNoHeader
      };
    })();

    /* =========================================================================
       2. CATALOGO COMPLETO (TODOS OS PRODUTOS BASE + ITENS DAS FOTOS)
       ========================================================================= */
    const PRODUTOS = window.BEAGLE_PRODUCTS;

    /* =========================================================================
       3. CARRINHO POR USUARIO, TOAST E FALLBACK SVG VIA DOM
       ========================================================================= */
    if (!window.__beagleUser && window.BeagleAuth && window.BeagleAuth.usuarioAtual()) {
      window.__beagleUser = window.BeagleAuth.usuarioAtual();
    }

    function getUid() {
      const u = (window.BeagleAuth && window.BeagleAuth.usuarioAtual()) || window.__beagleUser;
      return (u && u.id) ? u.id : 'visitante';
    }

    function cartKey() { return 'beagle_cart_' + getUid(); }

    function getCarrinho() {
      try {
        const raw = JSON.parse(localStorage.getItem(cartKey()) || '[]');
        return Array.isArray(raw) ? raw : [];
      } catch (e) {
        return [];
      }
    }

    function setCarrinho(c) {
      localStorage.setItem(cartKey(), JSON.stringify(c));
      updateCartCount();
    }

    function updateCartCount() {
      const itens = getCarrinho();
      const totalQtd = itens.reduce((acc, item) => acc + (item.qtd || 1), 0);
      document.querySelectorAll('.cart-count').forEach((el) => { el.textContent = String(totalQtd); });
    }

    function showToast(msg) {
      const el = document.getElementById('toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(window.__toastTimer);
      window.__toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
    }

    function addCarrinhoById(id) {
      const p = PRODUTOS.find((item) => item.id === Number(id));
      if (!p) return;
      const carrinho = getCarrinho();
      const existente = carrinho.find((item) => item.id === p.id || item.nome === p.nome);
      if (existente) {
        existente.qtd += 1;
      } else {
        carrinho.push({ id: p.id, nome: p.nome, preco: Number(p.preco), qtd: 1 });
      }
      setCarrinho(carrinho);
      showToast(p.nome + ' adicionado ao carrinho.');
    }

    function formatBRL(v) {
      return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    function makeFallbackSvgDataUri(produto) {
      const label = String(produto.marca || produto.categoria || 'Beagle Ice').replace(/[<>&"]/g, '');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220"><rect width="320" height="220" fill="#EEF4FA"/><polygon points="160,26 204,52 204,104 160,130 116,104 116,52" fill="#0A4D8C"/><polygon points="160,44 188,60 188,96 160,112 132,96 132,60" fill="#00D4FF" fill-opacity="0.35"/><text x="160" y="168" font-family="Inter,sans-serif" font-size="16" font-weight="800" fill="#0A4D8C" text-anchor="middle">${label}</text><text x="160" y="192" font-family="Inter,sans-serif" font-size="12" font-weight="600" fill="#556070" text-anchor="middle">Beagle Ice</text></svg>`;
      return 'data:image/svg+xml,' + encodeURIComponent(svg);
    }

    function applyProductMedia() {
      const view = document.getElementById('app-view');
      if (!view) return;
      view.querySelectorAll('img[data-product-id]').forEach((img) => {
        const id = Number(img.getAttribute('data-product-id'));
        const p = PRODUTOS.find((item) => item.id === id);
        if (!p || !p.imagem) return;
        const fallbackUri = makeFallbackSvgDataUri(p);
        img.onerror = function () {
          this.onerror = null;
          this.src = fallbackUri;
        };
        img.src = p.imagem;
      });
    }

    /* =========================================================================
       4. ROTEADOR MULTI-PAGINA
       ========================================================================= */
    let estadoFiltro = { categoria: 'Todos', faixa: 'all', marca: 'Todos', ordem: 'relevantes', busca: '' };
    let produtoSelecionadoId = 20;
    let authModalMode = null;
    let authRecoverEmail = '';

    function navigate(route, replace) {
      window.__currentRoute = route;
      if (replace) {
        location.replace('#' + route);
      } else {
        location.hash = '#' + route;
      }
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function filtrarPorCategoria(cat) {
      estadoFiltro.categoria = cat;
      estadoFiltro.busca = '';
      navigate('produtos.html');
    }

    function handleBusca(e) {
      e.preventDefault();
      const input = document.getElementById('busca-input');
      estadoFiltro.busca = (input ? input.value : '').trim().toLowerCase();
      estadoFiltro.categoria = 'Todos';
      navigate('produtos.html');
    }

    function abrirProduto(id) {
      produtoSelecionadoId = Number(id);
      navigate('produto.html');
    }

    function cardProdutoHTML(p) {
      const mediaHtml = p.imagem
        ? `<img data-product-id="${p.id}" alt="${p.nome.replace(/"/g, '&quot;')}" loading="lazy" />`
        : `<span>${p.nome}</span>`;

      return `
        <article class="produto">
          <div class="produto-img ${p.imagem ? 'has-photo' : ''}" onclick="abrirProduto(${p.id})">
            <span class="produto-tag ${p.novo ? 'novo' : ''}">${p.tag}</span>
            ${mediaHtml}
          </div>
          <div class="produto-body">
            <span class="produto-cat">${p.categoria} — ${p.marca}</span>
            <h3 class="produto-title" onclick="abrirProduto(${p.id})">${p.nome}</h3>
            <div class="estrelas">${p.aval} | ${p.vendidos} vendidos</div>
            <div class="preco-antigo">${formatBRL(p.precoAntigo)}</div>
            <div class="preco">${formatBRL(p.preco)}</div>
            <div class="parcelas">${p.parcelas}</div>
            <button type="button" class="btn btn-primary btn-full" style="margin-top:auto;" onclick="addCarrinhoById(${p.id})">
              Adicionar ao Carrinho
            </button>
          </div>
        </article>
      `;
    }

    function renderLogin() {
      const jaLogado = window.BeagleAuth.logado();
      return `
        <div class="login-shell">
          <div class="login-card">
            <div class="login-brand">
              <img src="assets/beagle-ice-logo.svg" alt="Beagle Ice" width="64" height="64" style="filter:drop-shadow(0 6px 16px rgba(10,77,140,0.28));" />
              <div class="login-logo">Beagle <span>Ice</span></div>
            </div>
            <p class="login-sub">Acesse sua conta corporativa ou crie um cadastro gratuito</p>

            <div class="login-tabs" role="tablist">
              <button type="button" id="tab-entrar" class="login-tab active" onclick="trocarAbaLogin('entrar')">Entrar</button>
              <button type="button" id="tab-criar" class="login-tab" onclick="trocarAbaLogin('criar')">Criar Conta</button>
            </div>

            <div id="painel-entrar">
              <button type="button" class="btn-google" onclick="loginGoogleSimulado()">
                <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"/></svg>
                Continuar com Google
              </button>
              <div class="divisor">ou entre com seu e-mail</div>
              <form onsubmit="submitLogin(event)">
                <div class="campo">
                  <label for="login-email">E-mail</label>
                  <input id="login-email" type="email" required placeholder="cliente@empresa.com.br" />
                </div>
                <div class="campo">
                  <label for="login-senha">Senha</label>
                  <div class="senha-box">
                    <input id="login-senha" type="password" required placeholder="Digite sua senha" />
                    <button type="button" onclick="toggleSenha('login-senha', this)">Mostrar</button>
                  </div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;margin:10px 0 14px;">
                  <label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" checked /> Lembrar de mim</label>
                  <button type="button" onclick="recuperarSenha()" style="background:none;border:none;color:var(--azul-tech);font-weight:700;cursor:pointer;">Esqueci minha senha</button>
                </div>
                <button type="submit" class="btn btn-blue btn-full">Entrar na minha conta</button>
              </form>
              <p style="text-align:center;font-size:12px;margin-top:14px;">
                Não tem conta? <button type="button" onclick="trocarAbaLogin('criar')" style="background:none;border:none;color:var(--laranja-oferta);font-weight:700;cursor:pointer;">Cadastre-se grátis</button>
              </p>
            </div>

            <div id="painel-criar" style="display:none;">
              <button type="button" class="btn-google" onclick="loginGoogleSimulado()">
                <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"/></svg>
                Cadastrar com Google
              </button>
              <div class="divisor">ou preencha seus dados</div>
              <form onsubmit="submitCadastro(event)">
                <div class="campo"><label for="cad-nome">Nome completo</label><input id="cad-nome" type="text" required placeholder="Seu nome" /></div>
                <div class="campo"><label for="cad-email">E-mail</label><input id="cad-email" type="email" required placeholder="voce@exemplo.com.br" /></div>
                <div class="campo"><label for="cad-senha">Senha (mínimo 6 caracteres)</label><input id="cad-senha" type="password" required minlength="6" /></div>
                <div class="campo"><label for="cad-conf">Confirmar senha</label><input id="cad-conf" type="password" required minlength="6" /></div>
                <button type="submit" class="btn btn-primary btn-full">Criar minha conta</button>
              </form>
              <p style="text-align:center;font-size:12px;margin-top:14px;">
                Já possui cadastro? <button type="button" onclick="trocarAbaLogin('entrar')" style="background:none;border:none;color:var(--azul-tech);font-weight:700;cursor:pointer;">Fazer login</button>
              </p>
            </div>

            <div id="msg" class="msg ${jaLogado ? 'info' : ''}">${jaLogado ? 'Você já está autenticado. Você pode voltar para a Home.' : ''}</div>
            <p style="text-align:center;font-size:11px;color:var(--texto-muted);margin-top:18px;">Seus dados estão protegidos</p>
          </div>
        </div>
      `;
    }

    function trocarAbaLogin(aba) {
      const isEntrar = aba === 'entrar';
      document.getElementById('tab-entrar').classList.toggle('active', isEntrar);
      document.getElementById('tab-criar').classList.toggle('active', !isEntrar);
      document.getElementById('painel-entrar').style.display = isEntrar ? 'block' : 'none';
      document.getElementById('painel-criar').style.display = isEntrar ? 'none' : 'block';
      setMsgLogin('', '');
    }

    function setMsgLogin(tipo, texto) {
      const el = document.getElementById('msg');
      if (!el) return;
      el.className = tipo ? 'msg ' + tipo : 'msg';
      el.textContent = texto;
    }

    function toggleSenha(id, btn) {
      const inp = document.getElementById(id);
      if (!inp) return;
      const mostrar = inp.type === 'password';
      inp.type = mostrar ? 'text' : 'password';
      btn.textContent = mostrar ? 'Ocultar' : 'Mostrar';
    }

    function submitLogin(e) {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim().toLowerCase();
      const senha = document.getElementById('login-senha').value;
      const users = window.BeagleAuth.getUsers();
      const user = users.find((u) => u.email === email);

      if (!user) {
        setMsgLogin('erro', 'Conta não encontrada. Verifique o e-mail ou cadastre-se.');
        return;
      }
      if (user.senha !== window.BeagleAuth.hashSenha(senha)) {
        setMsgLogin('erro', 'Senha incorreta. Tente novamente.');
        return;
      }

      window.BeagleAuth.setSessao({ id: user.id, nome: user.nome, email: user.email, avatar: user.avatar, google: Boolean(user.google) });
      window.BeagleAuth.injetarUsuarioNoHeader();
      updateCartCount();
      setMsgLogin('sucesso', 'Login realizado com sucesso. Redirecionando...');
      setTimeout(() => navigate('index.html', true), 700);
    }

    function submitCadastro(e) {
      e.preventDefault();
      const nome = document.getElementById('cad-nome').value.trim();
      const email = document.getElementById('cad-email').value.trim().toLowerCase();
      const senha = document.getElementById('cad-senha').value;
      const conf = document.getElementById('cad-conf').value;

      if (senha.length < 6) {
        setMsgLogin('erro', 'A senha deve ter no mínimo 6 caracteres.');
        return;
      }
      if (senha !== conf) {
        setMsgLogin('erro', 'As senhas não coincidem.');
        return;
      }

      const users = window.BeagleAuth.getUsers();
      if (users.some((u) => u.email === email)) {
        setMsgLogin('erro', 'Este e-mail já está cadastrado.');
        return;
      }

      const novo = {
        id: 'usr_' + Date.now(),
        nome,
        email,
        senha: window.BeagleAuth.hashSenha(senha),
        avatar: nome.charAt(0).toUpperCase(),
        google: false,
        criadoEm: new Date().toISOString()
      };
      users.push(novo);
      window.BeagleAuth.setUsers(users);
      window.BeagleAuth.setSessao({ id: novo.id, nome: novo.nome, email: novo.email, avatar: novo.avatar, google: false });
      window.BeagleAuth.injetarUsuarioNoHeader();
      updateCartCount();
      setMsgLogin('sucesso', 'Conta criada com sucesso. Redirecionando...');
      setTimeout(() => navigate('index.html', true), 700);
    }

    function openAuthModal(mode) {
      authModalMode = mode;
      authRecoverEmail = '';
      const modal = document.getElementById('auth-modal');
      const title = document.getElementById('auth-modal-title');
      const desc = document.getElementById('auth-modal-desc');
      const form = modal.querySelector('form');
      if (mode === 'google') {
        title.textContent = 'Continuar com Google';
        desc.textContent = 'Informe seu e-mail Google para entrar ou criar sua conta automaticamente.';
        form.innerHTML = `
          <div class="campo">
            <label for="auth-modal-email">E-mail</label>
            <input id="auth-modal-email" type="email" required placeholder="voce@exemplo.com.br" />
          </div>
          <button type="submit" class="btn btn-blue btn-full">Confirmar</button>`;
      } else {
        title.textContent = 'Recuperar Senha';
        desc.textContent = 'Digite o e-mail cadastrado para redefinir sua senha.';
        form.innerHTML = `
          <div class="campo">
            <label for="auth-modal-email">E-mail cadastrado</label>
            <input id="auth-modal-email" type="email" required placeholder="voce@exemplo.com.br" />
          </div>
          <button type="submit" class="btn btn-blue btn-full">Continuar</button>`;
      }
      modal.classList.add('open');
      setTimeout(() => document.getElementById('auth-modal-email')?.focus(), 80);
    }

    function closeAuthModal() {
      document.getElementById('auth-modal').classList.remove('open');
      authModalMode = null;
      authRecoverEmail = '';
    }

    function submitAuthModal(e) {
      e.preventDefault();
      const emailInput = document.getElementById('auth-modal-email');
      const email = emailInput ? emailInput.value.trim().toLowerCase() : '';
      if (!email && authModalMode !== 'recover') return;
      const users = window.BeagleAuth.getUsers();

      if (authModalMode === 'google') {
        let user = users.find((u) => u.email === email);
        if (!user) {
          const nome = email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
          user = {
            id: 'usr_g_' + Date.now(),
            nome: nome || 'Usuário Google',
            email,
            senha: window.BeagleAuth.hashSenha('google_oauth'),
            avatar: (nome || 'G').charAt(0).toUpperCase(),
            google: true,
            criadoEm: new Date().toISOString()
          };
          users.push(user);
          window.BeagleAuth.setUsers(users);
        }
        window.BeagleAuth.setSessao({ id: user.id, nome: user.nome, email: user.email, avatar: user.avatar, google: true });
        window.BeagleAuth.injetarUsuarioNoHeader();
        updateCartCount();
        closeAuthModal();
        setMsgLogin('sucesso', 'Autenticado via Google. Redirecionando...');
        setTimeout(() => navigate('index.html', true), 700);
      } else if (authModalMode === 'recover') {
        if (!authRecoverEmail) {
          const idx = users.findIndex((u) => u.email === email);
          if (idx === -1) {
            setMsgLogin('erro', 'E-mail não encontrado. Use o e-mail informado no cadastro.');
            return;
          }
          authRecoverEmail = email;
          document.getElementById('auth-modal-title').textContent = 'Criar nova senha';
          document.getElementById('auth-modal-desc').textContent = 'Digite uma nova senha para ' + email + '.';
          const form = document.querySelector('#auth-modal form');
          form.innerHTML = `
            <div class="campo">
              <label for="auth-modal-new-password">Nova senha</label>
              <input id="auth-modal-new-password" type="password" minlength="6" required autocomplete="new-password" />
            </div>
            <div class="campo">
              <label for="auth-modal-confirm-password">Confirmar nova senha</label>
              <input id="auth-modal-confirm-password" type="password" minlength="6" required autocomplete="new-password" />
            </div>
            <button type="submit" class="btn btn-blue btn-full">Redefinir senha</button>`;
          setTimeout(() => document.getElementById('auth-modal-new-password')?.focus(), 80);
          return;
        }

        const novaSenha = document.getElementById('auth-modal-new-password').value;
        const confirmacao = document.getElementById('auth-modal-confirm-password').value;
        if (novaSenha.length < 6) {
          setMsgLogin('erro', 'A nova senha deve ter no mínimo 6 caracteres.');
          return;
        }
        if (novaSenha !== confirmacao) {
          setMsgLogin('erro', 'As novas senhas não coincidem.');
          return;
        }

        const idx = users.findIndex((u) => u.email === authRecoverEmail);
        if (idx === -1) {
          closeAuthModal();
          setMsgLogin('erro', 'Conta não encontrada. Tente novamente.');
          return;
        }
        users[idx].senha = window.BeagleAuth.hashSenha(novaSenha);
        users[idx].senhaRedefinidaEm = new Date().toISOString();
        window.BeagleAuth.setUsers(users);
        closeAuthModal();
        setMsgLogin('sucesso', 'Senha redefinida com sucesso. Faça login com a nova senha.');
      }
    }

    function loginGoogleSimulado() { openAuthModal('google'); }
    function recuperarSenha() { openAuthModal('recover'); }

    function renderHome() {
      const novidadesDestaques = [24, 25, 23, 29]
        .map((id) => PRODUTOS.find((p) => p.id === id))
        .filter(Boolean);

      const maisVendidos = [26, 30, 19, 17]
        .map((id) => PRODUTOS.find((p) => p.id === id))
        .filter(Boolean);

      const categorias = [
        { ic: '01', nome: 'Celulares', desc: 'Smartphones com IA e conectividade 5G' },
        { ic: '02', nome: 'Streaming & TV', desc: 'Roku, TV Box e entretenimento 4K' },
        { ic: '03', nome: 'TVs', desc: 'Smart TVs para todos os ambientes' },
        { ic: '04', nome: 'Projetores', desc: 'Cinema portátil Android e Wi-Fi' },
        { ic: '05', nome: 'Seguranca & RFID', desc: 'Leitores e ferramentas profissionais' },
        { ic: '06', nome: 'Áudio & Retrô', desc: 'Som portátil com design nostálgico' }
      ];

      return `
        <div class="container">
          <style>
            .hero .badge {
              background: linear-gradient(90deg, #e63946, #ff6b00);
              box-shadow: 0 8px 24px rgba(230, 57, 70, 0.28);
            }
          </style>
          <section class="hero">
            <div class="hero-grid-bg"></div>
            <div class="hero-content">
              <div>
                <span class="badge">Tecnologia e procedência garantida</span>
                <h1>Tudo que você precisa, em um só lugar.</h1>
                <p>Celulares, TVs, projetores e acessórios selecionados com informações claras, garantia de 12 meses e atendimento especializado.</p>
                <div class="hero-cta">
                  <button type="button" class="btn btn-primary" onclick="navigate('produtos.html')">Explorar produtos</button>
                  <a class="btn btn-outline" href="https://wa.me/5541988343733" target="_blank" rel="noopener noreferrer">Falar com especialista</a>
                </div>
              </div>
            </div>
          </section>

          <section class="selos">
            <div class="selos-grid">
              <div class="selo"><span class="ic">Frete</span><div><strong>Frete Grátis</strong><div style="font-size:12px;color:var(--texto-muted);">Acima de R$ 299</div></div></div>
              <div class="selo"><span class="ic">Dados</span><div><strong>Privacidade em foco</strong><div style="font-size:12px;color:var(--texto-muted);">Informações usadas com cuidado</div></div></div>
              <div class="selo"><span class="ic">Garantia</span><div><strong>Garantia 12 Meses</strong><div style="font-size:12px;color:var(--texto-muted);">Assistência oficial</div></div></div>
              <div class="selo"><span class="ic">Parcele</span><div><strong>12x Sem Juros</strong><div style="font-size:12px;color:var(--texto-muted);">Cartões selecionados</div></div></div>
            </div>
          </section>

          <section class="page-section">
            <div class="section-head">
              <h2 class="section-title">Compre por Categoria</h2>
              <button type="button" class="btn btn-outline" onclick="navigate('categorias.html')">Ver todas</button>
            </div>
            <div class="cat-grid">
              ${categorias.map((c) => `
                <button type="button" class="cat-card" onclick="filtrarPorCategoria('${c.nome}')">
                  <span class="ic">${c.ic}</span>
                  <h3>${c.nome}</h3>
                  <p>${c.desc}</p>
                </button>
              `).join('')}
            </div>

          </section>
        </div>

        <section class="page-section bg-cinza">
          <div class="container">
            <div class="section-head">
              <h2 class="section-title">Novidades e ofertas</h2>
              <button type="button" class="btn btn-outline" onclick="navigate('produtos.html')">Ver todos os produtos</button>
            </div>
            <div class="grid grid-4">${novidadesDestaques.map(cardProdutoHTML).join('')}</div>
          </div>
        </section>

        <section class="page-section">
          <div class="container">
            <div class="section-head">
              <h2 class="section-title">Mais Vendidos</h2>
            </div>
            <div class="grid grid-4">${maisVendidos.map(cardProdutoHTML).join('')}</div>

            <div class="section-head" style="margin-top:34px;">
              <h2 class="section-title">Quem Compra, Aprova</h2>
            </div>
            <div class="grid grid-3">
              <div class="depo">
                <div class="estrelas">5.0</div>
                <p style="font-size:14px;margin-top:8px;">Entrega antes do prazo, aparelho lacrado e nota fiscal emitida no mesmo dia.</p>
                <div class="autor"><span class="avatar">JP</span><div><strong>João Pedro</strong><div style="font-size:12px;color:var(--texto-muted);">São Paulo / SP</div></div></div>
              </div>
              <div class="depo">
                <div class="estrelas">5.0</div>
                <p style="font-size:14px;margin-top:8px;">Comprei o Galaxy A17 e o Roku Streaming Stick. Desempenho excelente e envio rápido.</p>
                <div class="autor"><span class="avatar">AC</span><div><strong>Ana Clara</strong><div style="font-size:12px;color:var(--texto-muted);">Rio de Janeiro / RJ</div></div></div>
              </div>
              <div class="depo">
                <div class="estrelas">5.0</div>
                <p style="font-size:14px;margin-top:8px;">Atendimento objetivo pelo WhatsApp e desconto real no PIX. Recomendo a Beagle Ice.</p>
                <div class="autor"><span class="avatar">MS</span><div><strong>Marcos Silva</strong><div style="font-size:12px;color:var(--texto-muted);">Curitiba / PR</div></div></div>
              </div>
            </div>

            <div class="cta-banner" style="margin-top:32px;">
              <div>
                <h2 style="font-size:24px;font-weight:800;">Compra segura, entrega rápida</h2>
                <p style="font-size:14px;opacity:0.92;">Atendimento para pessoas físicas e empresas em todo o Brasil.</p>
              </div>
              <button type="button" class="btn btn-primary" onclick="navigate('produtos.html')">Comprar Agora</button>
            </div>

            <div class="newsletter" style="margin-top:24px;">
              <div>
                <h3 style="font-size:18px;font-weight:800;">Receba Ofertas Exclusivas</h3>
                <p style="font-size:13px;color:var(--texto-muted);">Cadastre seu e-mail e libere o cupom da primeira compra.</p>
              </div>
              <form onsubmit="event.preventDefault();showToast('Cupom liberado: PRIMEIRA10');" style="display:flex;gap:10px;flex-wrap:wrap;">
                <input type="email" required placeholder="Seu e-mail" style="padding:10px 14px;border-radius:var(--radius);border:1.5px solid var(--borda);min-width:220px;" />
                <button type="submit" class="btn btn-blue">Quero Cupom</button>
              </form>
            </div>
          </div>
        </section>
      `;
    }

    function renderProdutos() {
      const cats = [
        'Todos',
        'Celulares',
        'Streaming & TV',
        'TVs',
        'Projetores',
        'Seguranca & RFID',
        'Áudio & Retrô',
        'Casa & Utilidades',
        'Fones',
        'Smartwatches',
        'Carregadores',
        'Notebooks',
        'Móveis'
      ];
      const marcas = ['Todos', ...Array.from(new Set(PRODUTOS.map((p) => p.marca)))];

      let lista = PRODUTOS.filter((p) => {
        if (estadoFiltro.categoria !== 'Todos' && p.categoria !== estadoFiltro.categoria) return false;
        if (estadoFiltro.marca !== 'Todos' && p.marca !== estadoFiltro.marca) return false;
        if (estadoFiltro.faixa === 'ate300' && p.preco > 300) return false;
        if (estadoFiltro.faixa === '300a1500' && (p.preco < 300 || p.preco > 1500)) return false;
        if (estadoFiltro.faixa === 'acima1500' && p.preco < 1500) return false;
        if (estadoFiltro.busca) {
          const alvo = (p.nome + ' ' + p.categoria + ' ' + p.marca + ' ' + (p.descricao || '')).toLowerCase();
          if (!alvo.includes(estadoFiltro.busca)) return false;
        }
        return true;
      });

      if (estadoFiltro.ordem === 'menor') lista.sort((a, b) => a.preco - b.preco);
      if (estadoFiltro.ordem === 'maior') lista.sort((a, b) => b.preco - a.preco);
      if (estadoFiltro.ordem === 'vendidos') lista.sort((a, b) => b.vendidos - a.vendidos);

      return `
        <div class="container page-section">
          <div class="section-head">
            <div>
              <div style="font-size:12px;color:var(--texto-muted);">Home &rsaquo; Produtos</div>
              <h1 class="section-title">Todos os Produtos (${lista.length})</h1>
            </div>
            <select class="ordenar" onchange="estadoFiltro.ordem=this.value;render();" style="padding:10px 14px;border-radius:var(--radius);border:1.5px solid var(--borda);background:#fff;font-weight:600;">
              <option value="relevantes" ${estadoFiltro.ordem==='relevantes'?'selected':''}>Mais relevantes</option>
              <option value="menor" ${estadoFiltro.ordem==='menor'?'selected':''}>Menor preço</option>
              <option value="maior" ${estadoFiltro.ordem==='maior'?'selected':''}>Maior preço</option>
              <option value="vendidos" ${estadoFiltro.ordem==='vendidos'?'selected':''}>Mais vendidos</option>
            </select>
          </div>

          <div class="loja-layout">
            <aside class="filtros">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <h3 style="font-size:16px;font-weight:800;">Filtros</h3>
                <button type="button" onclick="estadoFiltro={categoria:'Todos',faixa:'all',marca:'Todos',ordem:'relevantes',busca:''};render();" style="background:none;border:none;color:var(--azul-tech);font-size:12px;font-weight:700;cursor:pointer;">Limpar</button>
              </div>
              <div class="filtro-grupo">
                <h4>Categorias</h4>
                ${cats.map((c) => `<label><input type="radio" name="fcat" ${estadoFiltro.categoria===c?'checked':''} onchange="estadoFiltro.categoria='${c}';render();" /> ${c}</label>`).join('')}
              </div>
              <div class="filtro-grupo">
                <h4>Faixa de Preço</h4>
                <label><input type="radio" name="ffaixa" ${estadoFiltro.faixa==='all'?'checked':''} onchange="estadoFiltro.faixa='all';render();" /> Todos</label>
                <label><input type="radio" name="ffaixa" ${estadoFiltro.faixa==='ate300'?'checked':''} onchange="estadoFiltro.faixa='ate300';render();" /> Até R$ 300</label>
                <label><input type="radio" name="ffaixa" ${estadoFiltro.faixa==='300a1500'?'checked':''} onchange="estadoFiltro.faixa='300a1500';render();" /> R$ 300 a R$ 1.500</label>
                <label><input type="radio" name="ffaixa" ${estadoFiltro.faixa==='acima1500'?'checked':''} onchange="estadoFiltro.faixa='acima1500';render();" /> Acima de R$ 1.500</label>
              </div>
              <div class="filtro-grupo">
                <h4>Marca</h4>
                ${marcas.map((m) => `<label><input type="radio" name="fmarca" ${estadoFiltro.marca===m?'checked':''} onchange="estadoFiltro.marca='${m}';render();" /> ${m}</label>`).join('')}
              </div>
            </aside>
            <div>
              <div class="grid grid-3">
                ${lista.length ? lista.map(cardProdutoHTML).join('') : '<div class="card-box">Nenhum produto encontrado para o filtro selecionado.</div>'}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    function renderProdutoDetalhe() {
      const p = PRODUTOS.find((item) => item.id === produtoSelecionadoId) || PRODUTOS[0];
      const economia = Math.max(0, p.precoAntigo - p.preco);

      const galeriaHtml = p.imagem
        ? `<div class="galeria has-photo"><img data-product-id="${p.id}" alt="${p.nome.replace(/"/g, '&quot;')}" /></div>`
        : `<div class="galeria">${p.categoria} — ${p.marca}</div>`;

      const descricaoTexto = p.descricao || 'Linha selecionada pela Beagle Ice para alta performance diária, durabilidade estrutural e suporte completo.';

      const specsLista = (p.specs && p.specs.length) ? p.specs : [
        'Tela / Display: Alta taxa de atualização e fidelidade de cores',
        'Processador: Arquitetura eficiente para multitarefa',
        'Armazenamento / Memória: Configuração otimizada',
        'Bateria / Autonomia: Gerenciamento inteligente de energia',
        'Garantia: 12 meses contra defeitos de fabricação'
      ];

      return `
        <div class="container page-section">
          <div style="font-size:12px;color:var(--texto-muted);margin-bottom:14px;">Home &rsaquo; ${p.categoria} &rsaquo; ${p.nome}</div>
          <div class="produto-detalhe">
            ${galeriaHtml}
            <div class="card-box detalhe-info">
              <span class="badge">${p.tag} OFF</span>
              <h1 style="font-size:26px;font-weight:800;">${p.nome}</h1>
              <div class="estrelas">Nota informativa: ${p.aval} | Marca: ${p.marca}</div>
              <div class="preco-antigo">${formatBRL(p.precoAntigo)}</div>
              <div class="preco" style="font-size:30px;">${formatBRL(p.preco)}</div>
              <div class="parcelas">${p.parcelas}</div>
              <p style="font-size:13px;color:var(--laranja-oferta);font-weight:700;">Economize ${formatBRL(economia)} — oferta por tempo limitado</p>
              <ul class="beneficios-lista">
                <li>Frete calculado conforme endereço e peso</li>
                <li>Garantia oficial de 12 meses</li>
                <li>Compra segura com nota fiscal</li>
                <li>Parcelamento em até 12x sem juros</li>
                <li>Produto lacrado de fábrica</li>
              </ul>
              <div class="detalhe-cta">
                <button type="button" class="btn btn-primary" onclick="addCarrinhoById(${p.id})">Adicionar ao Carrinho</button>
                <a class="btn btn-green" href="https://wa.me/5541988343733" target="_blank" rel="noopener noreferrer">Comprar no WhatsApp</a>
              </div>
              <p style="font-size:12px;color:var(--texto-muted);">Pagamento seguro: Cartão, PIX, Boleto e PicPay</p>
            </div>
          </div>

          <div class="card-box" style="margin-top:24px;">
            <h2 style="font-size:18px;font-weight:800;margin-bottom:10px;">Descrição e Especificações Técnicas</h2>
            <p style="font-size:14px;color:var(--texto-muted);line-height:1.65;">${descricaoTexto}</p>
            <ul class="beneficios-lista">
              ${specsLista.map((item) => `<li>${item}</li>`).join('')}
            </ul>
          </div>

          <div class="grid grid-3" style="margin-top:18px;">
            <div class="depo"><strong>Compra verificada</strong><p style="font-size:13px;margin-top:6px;">Produto original, bem embalado e com desempenho consistente.</p></div>
            <div class="depo"><strong>Compra verificada</strong><p style="font-size:13px;margin-top:6px;">Chegou rápido e exatamente conforme o anunciado.</p></div>
            <div class="depo"><strong>Compra verificada</strong><p style="font-size:13px;margin-top:6px;">Excelente custo-benefício com desconto no PIX.</p></div>
          </div>
        </div>
      `;
    }

    function renderCategorias() {
      const lista = [
        ['Celulares e Smartphones', 'Celulares', 'Aparelhos 5G, Galaxy A17 com IA, dual chip e alta autonomia.'],
        ['Streaming & TV', 'Streaming & TV', 'Roku Streaming Stick 2025 e TV Box Stick Smart 4K HDMI.'],
        ['TVs e Smart TVs', 'TVs', 'Painéis HD e 4K HDR com Android TV e conectividade.'],
        ['Projetores Smart', 'Projetores', 'Mini projetores portáteis Android 11, Wi-Fi 6 e cinema até 150".'],
        ['Segurança & RFID', 'Seguranca & RFID', 'Leitores, duplicadores e ferramentas de pesquisa RFID.'],
        ['Áudio & Retrô', 'Áudio & Retrô', 'Rádio Retrô Bluetooth KA-1088, fones TWS e headsets.'],
        ['Casa & Utilidades', 'Casa & Utilidades', 'Relógios digitais de cabeceira e itens práticos para o lar.'],
        ['Smartwatches', 'Smartwatches', 'Monitoramento de atividades, GPS e notificações.'],
        ['Carregadores e Notebooks', 'Notebooks', 'Carregadores GaN, power banks e notebooks corporativos.']
      ];
      return `
        <div class="container page-section">
          <h1 class="section-title" style="margin-bottom:18px;">Categorias</h1>
          <div class="grid grid-3">
            ${lista.map(([titulo, cat, desc]) => `
              <div class="card-box">
                <span class="cat-card ic" style="display:inline-block;margin-bottom:10px;">${cat.toUpperCase()}</span>
                <h2 style="font-size:18px;font-weight:800;">${titulo}</h2>
                <p style="font-size:13px;color:var(--texto-muted);margin:8px 0 14px;">${desc}</p>
                <button type="button" class="btn btn-blue" onclick="filtrarPorCategoria('${cat}')">Ver produtos</button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    function renderCarrinho() {
      const itens = getCarrinho();
      const subtotal = itens.reduce((acc, item) => acc + item.preco * item.qtd, 0);
      const descontoPix = subtotal * 0.05;
      const total = subtotal - descontoPix;

      return `
        <div class="container page-section">
          <h1 class="section-title" style="margin-bottom:18px;">Meu Carrinho</h1>
          <div class="carrinho-layout">
            <div id="lista-carrinho">
              ${itens.length === 0 ? `
                <div class="card-box" style="text-align:center;padding:36px;">
                  <h2 style="font-size:20px;font-weight:800;">Seu carrinho está vazio</h2>
                  <p style="font-size:14px;color:var(--texto-muted);margin:8px 0 18px;">Adicione celulares, eletrônicos, móveis ou acessórios para calcular o desconto PIX.</p>
                  <button type="button" class="btn btn-blue" onclick="navigate('produtos.html')">Ver Produtos</button>
                </div>
              ` : itens.map((item, i) => `
                <div class="carrinho-item">
                  <div class="info">
                    <strong>${item.nome}</strong>
                    <div style="font-size:13px;color:var(--texto-muted);">Qtd: ${item.qtd} x ${formatBRL(item.preco)}</div>
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>${formatBRL(item.preco * item.qtd)}</strong>
                    <button type="button" class="qty-btn" aria-label="Diminuir quantidade de ${item.nome}" onclick="alterarQtdCarrinho(${i}, -1)">−</button>
                    <span aria-label="Quantidade">${item.qtd}</span>
                    <button type="button" class="qty-btn" aria-label="Aumentar quantidade de ${item.nome}" onclick="alterarQtdCarrinho(${i}, 1)">+</button>
                    <button type="button" class="btn btn-outline" style="padding:7px 12px;font-size:12px;" onclick="removerItemCarrinho(${i})">Remover</button>
                  </div>
                </div>
              `).join('')}
            </div>

            <aside class="resumo">
              <h2 style="font-size:18px;font-weight:800;margin-bottom:10px;">Resumo do Pedido</h2>
              <div class="linha"><span>Subtotal</span><span id="subtotal">${formatBRL(subtotal)}</span></div>
              <div class="linha"><span>Frete</span><span>Grátis</span></div>
              <div class="linha"><span>Desconto PIX (5%)</span><span id="desconto" style="color:#137A3A;font-weight:700;">-${formatBRL(descontoPix)}</span></div>
              <div class="linha total"><span>Total</span><span id="total">${formatBRL(total)}</span></div>
              <a class="btn btn-green btn-full" style="margin-top:14px;" href="https://wa.me/5541988343733" target="_blank" rel="noopener noreferrer">Finalizar pelo WhatsApp</a>
              <button type="button" class="btn btn-outline btn-full" style="margin-top:10px;" onclick="navigate('produtos.html')">Continuar Comprando</button>
            </aside>
          </div>
        </div>
      `;
    }

    function removerItemCarrinho(index) {
      const itens = getCarrinho();
      itens.splice(index, 1);
      setCarrinho(itens);
      render();
    }

    function alterarQtdCarrinho(index, delta) {
      const itens = getCarrinho();
      if (!itens[index]) return;
      itens[index].qtd = Math.max(1, (itens[index].qtd || 1) + delta);
      setCarrinho(itens);
      render();
    }

    function renderConta() {
      const u = window.BeagleAuth.usuarioAtual() || { nome: '-', email: '-', id: '-' };
      return `
        <div class="container page-section">
          <h1 class="section-title" style="margin-bottom:18px;">Minha Conta</h1>
          <div class="loja-layout">
            <div class="card-box">
              <h2 style="font-size:18px;font-weight:800;margin-bottom:12px;">Meus Dados</h2>
              <div class="campo"><label>Nome</label><input type="text" readonly value="${u.nome}" /></div>
              <div class="campo"><label>E-mail</label><input type="text" readonly value="${u.email}" /></div>
              <div class="campo"><label>ID da conta</label><input type="text" readonly value="${u.id}" /></div>
              <button id="btn-sair2" type="button" class="btn btn-outline btn-full" style="margin-top:8px;">Sair da Conta</button>
            </div>
            <div class="card-box">
              <h2 style="font-size:18px;font-weight:800;margin-bottom:12px;">Meus Pedidos</h2>
              <p style="font-size:14px;color:var(--texto-muted);margin-bottom:16px;">Nenhum pedido ainda.</p>
              <button type="button" class="btn btn-blue" onclick="navigate('produtos.html')">Ver Produtos</button>
            </div>
          </div>
        </div>
      `;
    }

    function renderSobre() {
      return `
        <div class="container page-section">
          <h1 class="section-title">Sobre a Beagle Ice</h1>
          <p style="margin-top:10px;max-width:780px;color:var(--texto-muted);">
            A Beagle Ice nasceu com o objetivo de conectar consumidores e empresas a celulares, eletrônicos, móveis e acessórios de procedência garantida.
          </p>
          <div class="grid grid-3" style="margin-top:20px;">
            <div class="card-box"><h3>Missão</h3><p style="font-size:13px;color:var(--texto-muted);margin-top:6px;">Entregar tecnologia e mobiliário com preço justo, transparência e agilidade.</p></div>
            <div class="card-box"><h3>Visão</h3><p style="font-size:13px;color:var(--texto-muted);margin-top:6px;">Ser referência nacional em confiança digital e atendimento corporativo.</p></div>
            <div class="card-box"><h3>Valores</h3><p style="font-size:13px;color:var(--texto-muted);margin-top:6px;">Conformidade fiscal, garantia real, segurança de dados e clareza.</p></div>
          </div>
        </div>
      `;
    }

    function renderContato() {
      return `
        <div class="container page-section">
          <h1 class="section-title" style="margin-bottom:18px;">Fale Conosco</h1>
          <div class="carrinho-layout">
            <div class="card-box">
              <h2 style="font-size:18px;font-weight:800;margin-bottom:10px;">Canais Oficiais</h2>
              <ul class="beneficios-lista">
                <li>WhatsApp: (41) 98834-3733</li>
                <li>E-mail: contato@beagleice.com.br</li>
                <li>Telefone: (41) 98834-3733</li>
                <li>Atendimento: Curitiba / PR</li>
                <li>Horário: Segunda a sexta, 8h às 19h</li>
              </ul>
            </div>
            <form id="form-contato" class="form-box" onsubmit="event.preventDefault();showToast('Mensagem enviada. Responderemos em breve.');this.reset();">
              <div class="campo"><label>Nome</label><input type="text" required /></div>
              <div class="campo"><label>WhatsApp</label><input type="text" required placeholder="(41) 98834-3733" /></div>
              <div class="campo"><label>E-mail</label><input type="email" required /></div>
              <div class="campo">
                <label>Assunto</label>
                <select><option>Orçamento / Compras</option><option>Pedido Corporativo (CNPJ)</option><option>Garantia e Suporte</option></select>
              </div>
              <div class="campo"><label>Mensagem</label><textarea rows="4" required></textarea></div>
              <button type="submit" class="btn btn-blue">Enviar Mensagem</button>
            </form>
          </div>
        </div>
      `;
    }

    function renderFaq() {
      const items = [
        ['Como comprar na Beagle Ice?', 'Faça login, adicione os produtos ao carrinho e finalize pelo PIX com 5% de desconto ou pelo WhatsApp.'],
        ['Qual o prazo de entrega?', 'O prazo varia conforme o CEP e modalidade, com despacho ágil após confirmação do pagamento.'],
        ['Os produtos são originais?', 'Sim. Todos os itens possuem procedência verificada e nota fiscal.'],
        ['Quais são as formas de pagamento?', 'Aceitamos PIX (5% de desconto), cartão de crédito em até 12x, boleto e PicPay.'],
        ['Como funciona a garantia?', 'Garantia de 12 meses contra defeitos de fabricação.']
      ];
      return `
        <div class="container page-section">
          <h1 class="section-title" style="margin-bottom:18px;">Perguntas Frequentes</h1>
          ${items.map(([q, a]) => `
            <div class="faq-item">
              <button type="button" class="faq-q" onclick="this.parentElement.classList.toggle('open')">
                <span>${q}</span><span>+</span>
              </button>
              <div class="faq-a">${a}</div>
            </div>
          `).join('')}
        </div>
      `;
    }

    function renderBlog() {
      const posts = [
        ['Galaxy A17 com IA vs Galaxy A54', 'Comparativo objetivo de tela Super AMOLED, recursos Gemini e custo-benefício.'],
        ['Roku Streaming Stick 2025 vs TV Box 4K', 'Qual escolher para modernizar sua TV com comando de voz ou Android.'],
        ['Rádio Retrô KA-1088 e Relógio Micgeek', 'Soluções práticas de áudio portátil e leitura clara para o dia a dia.']
      ];
      return `
        <div class="container page-section">
          <h1 class="section-title" style="margin-bottom:18px;">Blog da Beagle Ice</h1>
          <div class="grid grid-3">
            ${posts.map(([t, r]) => `
              <article class="card-box">
                <h2 style="font-size:17px;font-weight:800;">${t}</h2>
                <p style="font-size:13px;color:var(--texto-muted);margin:8px 0 14px;">${r}</p>
                <button type="button" class="btn btn-outline" onclick="showToast('Artigo completo em breve na central editorial.')">Ler Artigo</button>
              </article>
            `).join('')}
          </div>
        </div>
      `;
    }

    function renderLegal(titulo, secoes) {
      return `
        <div class="container page-section">
          <div class="card-box">
            <h1 class="section-title" style="margin-bottom:14px;">${titulo}</h1>
            ${secoes.map(([h, p]) => `<h2 style="font-size:16px;font-weight:700;margin-top:14px;color:var(--azul-tech);">${h}</h2><p style="font-size:14px;color:var(--texto-muted);margin-top:4px;">${p}</p>`).join('')}
          </div>
        </div>
      `;
    }

    function render404() {
      return `
        <div class="container page-section" style="text-align:center;padding:70px 16px;">
          <div class="card-box" style="max-width:480px;margin:0 auto;">
            <h1 style="font-size:56px;font-weight:800;color:var(--azul-tech);">404</h1>
            <p style="font-size:16px;color:var(--texto-muted);margin:10px 0 20px;">Página não encontrada.</p>
            <button type="button" class="btn btn-blue" onclick="navigate('index.html')">Voltar para a Home</button>
          </div>
        </div>
      `;
    }

    function render() {
      const ok = window.BeagleAuth.proteger();
      const route = ok ? (window.__currentRoute || (location.hash || '#index.html').replace(/^#/, '') || 'index.html') : 'login.html';
      const view = document.getElementById('app-view');

      document.querySelectorAll('.nav-link[data-route]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.route === route);
      });

      const legalPriv = [
        ['Quem somos', 'Beagle Ice — Atendimento em Curitiba/PR. Dados cadastrais disponíveis mediante solicitação.'],
        ['Dados coletados', 'Nome, e-mail e histórico local de navegação/carrinho.'],
        ['Direitos LGPD', 'Acesso, correção, portabilidade e exclusão mediante solicitação.'],
        ['Contato', 'contato@beagleice.com.br']
      ];
      const legalTermos = [
        ['Aceitação', 'Ao navegar na Beagle Ice você concorda com estes termos.'],
        ['Produtos e preços', 'Sujeitos a disponibilidade de estoque e promoções temporárias.'],
        ['Foro', 'Comarca de São Paulo - SP.']
      ];
      const legalTrocas = [
        ['Compromisso', 'Trocas e devoluções simples e transparentes.'],
        ['Prazo para solicitar (2 horas)', 'Divergências imediatas podem ser sinalizadas em até 2 horas após o recebimento.'],
        ['Condições', 'Produto lacrado ou com todos os acessórios e nota fiscal.']
      ];

      switch (route) {
        case 'login.html': view.innerHTML = renderLogin(); break;
        case 'index.html': view.innerHTML = renderHome(); break;
        case 'produtos.html': view.innerHTML = renderProdutos(); break;
        case 'produto.html': view.innerHTML = renderProdutoDetalhe(); break;
        case 'categorias.html': view.innerHTML = renderCategorias(); break;
        case 'carrinho.html': view.innerHTML = renderCarrinho(); break;
        case 'conta.html': view.innerHTML = renderConta(); break;
        case 'sobre.html': view.innerHTML = renderSobre(); break;
        case 'contato.html': view.innerHTML = renderContato(); break;
        case 'faq.html': view.innerHTML = renderFaq(); break;
        case 'blog.html': view.innerHTML = renderBlog(); break;
        case 'privacidade.html': view.innerHTML = renderLegal('Política de Privacidade', legalPriv); break;
        case 'termos.html': view.innerHTML = renderLegal('Termos de Uso', legalTermos); break;
        case 'trocas.html': view.innerHTML = renderLegal('Trocas e Devoluções', legalTrocas); break;
        default: view.innerHTML = render404(); break;
      }

      applyProductMedia();
      window.BeagleAuth.injetarUsuarioNoHeader();
      updateCartCount();
    }

    function toggleStructureModal(open) {
      document.getElementById('structure-modal').classList.toggle('open', open);
    }

    function copySitemap() {
      const xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.beagleice.com.br/</loc><priority>1.0</priority></url><url><loc>https://www.beagleice.com.br/produtos.html</loc><priority>0.9</priority></url><url><loc>https://www.beagleice.com.br/categorias.html</loc><priority>0.8</priority></url></urlset>';
      const ta = document.createElement('textarea');
      ta.value = xml;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('sitemap.xml copiado para a área de transferência.');
    }

    function downloadManifest() {
      const content = 'User-agent: *\nAllow: /\nSitemap: https://www.beagleice.com.br/sitemap.xml\n';
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'robots.txt';
      a.click();
      URL.revokeObjectURL(url);
      showToast('robots.txt baixado.');
    }

    window.addEventListener('hashchange', render);
    window.addEventListener('DOMContentLoaded', () => {
      document.querySelectorAll('.ano').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
      const initial = (location.hash || '').replace(/^#/, '');
      window.__currentRoute = initial || 'index.html';
      render();

      const menuMobile = document.getElementById('menu-mobile');
      const navPrincipal = document.getElementById('nav-principal');
      if (menuMobile && navPrincipal) {
        menuMobile.addEventListener('click', () => {
          const open = navPrincipal.classList.toggle('open');
          menuMobile.setAttribute('aria-expanded', String(open));
        });
      }

    });
