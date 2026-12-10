# Amigo Oculto 🎄

Sorteio de Natal com HTML + CSS + JS puro e Supabase (PostgreSQL).

## Estrutura

```
amigo-oculto/
├── index.html          # estrutura da página
├── css/
│   └── style.css       # estilos
├── js/
│   ├── config.js       # SUPABASE_URL e SUPABASE_ANON_KEY  ← edite aqui
│   ├── api.js          # chamadas RPC ao Supabase
│   ├── utils.js        # escape XSS, toast, clipboard, erros
│   ├── admin.js        # painel do administrador
│   ├── participante.js # tela de revelação
│   └── app.js          # roteador (ponto de entrada)
└── sql/
    └── sorteio.sql     # schema isolado amigo_oculto + funções ao_* (seguro p/ projeto compartilhado)
```

## Configuração

1. No Supabase: **SQL Editor** → cole `sql/sorteio.sql` → **Run**.
2. Em **Project Settings → API**, copie a *Project URL* e a chave *anon public*
   e cole em `js/config.js`.
3. Publique a pasta inteira em hospedagem estática com HTTPS
   (Vercel, Netlify, GitHub Pages, Cloudflare Pages).

> Como usa ES modules, não abra o `index.html` com duplo clique (`file://`).
> Para testar localmente: `npx serve .` ou `python3 -m http.server`.
