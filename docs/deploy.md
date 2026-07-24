# Deploy e domínio

A ordem aqui não é burocracia: a URL fica gravada fisicamente na tag e vai para
a mão do cliente. Depois disso ela não muda.

## 1. Definir o domínio — bloqueia tudo o mais

Escolha entre `camu3d.com.br/{client}/{code}` e um subdomínio próprio
(`tag.camu3d.com.br/...`). Considerações:

- **Comprimento**: o código já tem 8 caracteres; um domínio curto encurta a URL
  impressa como fallback na tag.
- **Isolamento**: subdomínio próprio permite mover a aplicação sem tocar no site
  institucional, e evita que uma rota nova do site colida com um slug de
  cliente.
- **Reservados**: as rotas `login`, `app`, `admin` e `api` já não podem ser
  slugs. Qualquer rota nova na raiz do domínio entra nessa lista para sempre.

Configure o domínio na Vercel **antes** de gravar qualquer tag.

## 2. Variáveis de ambiente de produção

Na Vercel (Project → Settings → Environment Variables), para Production:

| Variável | Origem |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API (secreta) |
| `NEXT_PUBLIC_SITE_URL` | domínio definitivo, sem barra final |

`NEXT_PUBLIC_SITE_URL` alimenta a exportação de URLs das tags e os metadados
Open Graph. Um valor errado aqui produz um lote inteiro de tags inúteis.

## 3. Migrations no projeto Supabase de produção

```bash
supabase link --project-ref <ref-de-producao>
npm run db:push
```

Confira depois, no SQL Editor, que RLS está habilitada em todas as tabelas:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public' and tablename like 'camu_nfc_%';
```

Todas devem aparecer com `rowsecurity = true`.

Crie o primeiro `camu_admin` manualmente: cadastre o usuário em Authentication →
Users e insira o id em `camu_nfc_platform_admins`.

## 4. Verificação antes de liberar a emissão

1. Criar um cliente de teste em `/admin` e emitir um lote pequeno.
2. Gravar 2 ou 3 tags com URLs desse lote (ver
   [gravação das tags](gravacao-tags.md)).
3. Em um celular real, com rede móvel (não Wi-Fi):
   - aproximar a tag e confirmar que o perfil aparece rápido;
   - conferir legibilidade sem zoom e sem rolagem horizontal;
   - tocar em "Ligar" e "WhatsApp" e confirmar que abrem com o número certo;
   - ativar o modo perdido no dashboard e confirmar que o banner aparece em
     segundos.
4. Colar o link em um mensageiro (WhatsApp e Telegram) e conferir a prévia:
   nome do pet, nome do petshop e foto — ou a imagem padrão quando o pet não tem
   foto.

Só depois disso liberar a emissão de lotes para clientes.

## Rollback

Enquanto nenhuma tag física estiver em circulação, o rollback é o redeploy da
versão anterior. Depois disso, a rota `/{client}/{code}` e os códigos já
emitidos passam a ser compromisso permanente: um rollback pode mudar o que a
página mostra, nunca o formato da URL.
