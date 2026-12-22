# Borges Print Studio 🌸

Plataforma de criação e precificação de peças para impressão 3D da Borges Print Lab.

## MVP disponível
- Dashboard responsivo em rosa e rosé
- Editor de base de chaveiro 3D com medidas personalizáveis e prévia em Three.js
- Exportação ASCII STL da **base** do chaveiro (texto em relevo ainda não implementado)
- Calculadora de custos e preço sugerido de venda
- Biblioteca de projetos no `localStorage` do navegador
- Botões para autenticação social Google/Facebook via Supabase Auth, quando configurado

## Rodar localmente
Requisitos: Node.js 20.19+.

```bash
npm install
cp .env.example .env.local
npm run dev
```

No Windows, copie manualmente `.env.example` para `.env.local`.

## Configurar Supabase Auth (opcional)
1. Crie um projeto no [Supabase](https://supabase.com).
2. Configure Google e Facebook em Authentication > Providers (cada provedor exige seu próprio app OAuth).
3. Em Authentication > URL Configuration, adicione as URLs de produção e desenvolvimento autorizadas.
4. Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no Vercel ou `.env.local`.
5. **Nunca** inclua service role keys ou client secrets no frontend. Chaves públicas anon são adequadas ao cliente quando RLS é aplicado nas tabelas.

Nesta versão, o login social é opcional e os projetos são salvos apenas no navegador. Login não implica sincronização ou isolamento no banco; essas funcionalidades exigem migração com RLS.

## Deploy
No Vercel, importe o repositório, framework Vite, build `npm run build`, pasta `dist`. O Hobby destina-se a projetos pessoais/não comerciais; para exploração comercial, avalie Cloudflare Pages (o mesmo build estático funciona).

## Próximos passos
- Criar texto em relevo usando geometria real e fontes compatíveis (o campo nome atualmente só identifica o projeto).
- Implementar Supabase PostgreSQL com RLS, controle de acesso e armazenamento privado.
- Implementar litofanias, quadros de fotos e outros formatos.
- Testes automatizados e validação de geometria/manifold.

**Segurança:** repositório público; nenhuma credencial deve ser versionada.
