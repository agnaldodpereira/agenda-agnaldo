# Agenda Agnaldo — deploy no Vercel

Site estático (sem build), pronto para publicar. Nenhuma funcionalidade foi alterada — são os mesmos 3 arquivos do app, só reorganizados para deploy:

- `index.html` — o app (idêntico ao "Agenda Agnaldo.dc.html")
- `support.js` — runtime da UI
- `supabase-sync.js` — integração com o Supabase já configurado (mesma URL/anon key)

## Opção A — GitHub + Vercel (recomendado)

1. Crie um repositório no GitHub e suba o conteúdo desta pasta (`index.html`, `support.js`, `supabase-sync.js`, `vercel.json`) na raiz do repo.
2. Em https://vercel.com → **Add New… → Project** → importe esse repositório.
3. Framework preset: **Other** (site estático). Build command: vazio. Output directory: vazio (raiz).
4. Clique em **Deploy**. Pronto — cada novo push atualiza o site automaticamente.

## Opção B — Vercel CLI (sem GitHub)

1. Baixe/extraia esta pasta no seu computador.
2. Instale a CLI: `npm i -g vercel`
3. Na pasta extraída, rode: `vercel` (login na primeira vez) e depois `vercel --prod` para publicar em produção.

## Supabase

A chave anônima do Supabase já está embutida em `supabase-sync.js` (é pública/segura para uso no cliente, como já estava no projeto). Nenhuma variável de ambiente é necessária. Confirme apenas que, no painel do Supabase, em **Authentication → URL Configuration**, o domínio final do Vercel (ex: `seu-projeto.vercel.app`) esteja na lista de **Redirect URLs** / **Site URL** permitidas, para o login funcionar.
