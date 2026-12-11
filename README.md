# Sorteios 🎲 — Sistema Universal de Sorteios e Eventos

HTML + CSS + JS puro (ES modules) e Supabase (PostgreSQL). Sem login.

## Estrutura

```
sorteios/
├── index.html
├── manifest.webmanifest     # PWA: nome, cores e ícones
├── sw.js                    # PWA: service worker (cache offline do app)
├── icons/                   # ícones do app (192, 512, maskable, apple-touch)
├── css/
│   ├── style.css            # estilos gerais (claro/escuro)
│   └── telao.css            # modo telão
├── js/
│   ├── config.js            # SUPABASE_URL e SUPABASE_KEY  ← edite aqui
│   ├── pwa.js               # registra o service worker + botão Instalar
│   ├── app.js               # roteador (?t= / ?admin= / início)
│   ├── api.js               # chamadas RPC ao Supabase
│   ├── utils.js             # escape XSS, toast, clipboard, erros
│   ├── espaco.js            # "Meu Espaço" (chave de espaço)
│   ├── home.js · admin.js · participante.js        # telas
│   ├── index.js · amigo.js · brinde.js · telao.js · numeros.js · grupos.js   # modos de sorteio
│   └── itens.js · resultados.js                     # componentes
└── sql/
    └── sorteios.sql         # schema isolado "sorteios" + funções sz_*
```

## Guia rápido (4 passos)

1. **Banco:** no Supabase, abra **SQL Editor**, cole `sql/sorteios.sql` e execute
   (o aviso de "operação destrutiva" é só pelos `revoke`/`delete` do script; pode confirmar).
2. **Chaves:** em `js/config.js` confira `SUPABASE_URL` e `SUPABASE_KEY` (`sb_publishable_...`).
3. **Teste local (opcional):** dentro da pasta, rode `npx serve .` ou `python3 -m http.server`
   (ES modules não funcionam abrindo o arquivo com duplo clique).
4. **Publique** a pasta inteira em hospedagem estática com HTTPS (GitHub Pages, Vercel, Netlify...).

## Segurança e convivência com outros projetos

- Tabelas ficam no schema privado `sorteios` (fora da API), com RLS ligado e **sem políticas**.
- O frontend só chama 6 funções `public.sz_*` (`SECURITY DEFINER`). O prefixo evita conflito de nomes.
- Não mexe no schema `amigo_oculto` do projeto anterior nem em nada de outros projetos.
- A **Chave de Espaço** dá acesso aos eventos dela (inclusive aos links de administração):
  trate como senha.
- Para desinstalar, use os comandos comentados no fim do `sorteios.sql`.

## PWA (app instalável)

- Depois de publicado em HTTPS, o navegador oferece **Instalar** (botão 📲 no topo ou menu do navegador; no iPhone: Compartilhar → Adicionar à Tela de Início).
- O app abre mesmo sem internet, mas **os sorteios exigem conexão** (tudo roda no banco).
- Ao publicar uma versão nova, aumente `VERSAO` no topo do `sw.js` para limpar o cache antigo.
- Mantenha `sw.js` e `manifest.webmanifest` na raiz, ao lado do `index.html`, e `icons/` como pasta.
