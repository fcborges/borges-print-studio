# Borges Print Studio 🌸

Plataforma de criação e precificação de peças para impressão 3D da Borges Print Lab.

## MVP disponível
- Dashboard responsivo em rosa e rosé
- Editor de base de chaveiro 3D com medidas personalizáveis e prévia em Three.js
- Exportação ASCII STL da **base** do chaveiro (texto em relevo ainda não implementado)
- Calculadora de custos e preço sugerido de venda
- Biblioteca de projetos no `localStorage`, separada pelo identificador da conta Google
- Login obrigatório pelo Google via Supabase Auth (PKCE); sem Facebook ou senha própria

## Instalar como aplicativo (PWA)
Abra o Studio pela URL HTTPS. Use o botão Instalar Studio na entrada ou no menu do painel. No Android/Chrome, também é possível instalar pelo menu do navegador; no iPhone/Safari, use Compartilhar > Adicionar à Tela de Início.

O PWA funciona online, preserva a autenticação Google e não sincroniza projetos entre dispositivos. O service worker não armazena respostas autenticadas, tokens ou projetos; apenas a página estática de aviso de desconexão.

## Rodar localmente
Requisitos: Node.js 20.19+.

```bash
npm install
cp .env.example .env.local
npm run dev
```

No Windows, copie manualmente `.env.example` para `.env.local`.

## Configurar Supabase Auth (obrigatório)
1. Crie um projeto no [Supabase](https://supabase.com).
2. Configure o Google em Authentication > Providers e desative os outros provedores não utilizados (incluindo Facebook e e-mail/senha).
3. Em Authentication > URL Configuration, adicione as URLs de produção e desenvolvimento autorizadas.
4. Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no Vercel ou `.env.local`.
5. **Nunca** inclua service role keys ou client secrets no frontend. Chaves públicas anon são adequadas ao cliente quando RLS é aplicado nas tabelas.

O painel só é exibido após a sessão do Supabase. Os projetos locais são separados por ID de usuário na interface; isso não é uma fronteira de segurança contra acesso direto ao armazenamento de um dispositivo compartilhado. Projetos anteriores à autenticação permanecem no armazenamento legado e não são atribuídos automaticamente a nenhuma conta. Não há sincronização em nuvem: ela exige migração com RLS.

## Deploy
No Vercel, importe o repositório, framework Vite, build `npm run build`, pasta `dist`. O Hobby destina-se a projetos pessoais/não comerciais; para exploração comercial, avalie Cloudflare Pages (o mesmo build estático funciona).

## Próximos passos
- Criar texto em relevo usando geometria real e fontes compatíveis (o campo nome atualmente só identifica o projeto).
- Implementar Supabase PostgreSQL com RLS, controle de acesso e armazenamento privado.
- Implementar litofanias, quadros de fotos e outros formatos.
- Testes automatizados e validação de geometria/manifold.

**Segurança:** repositório público; nenhuma credencial deve ser versionada.
