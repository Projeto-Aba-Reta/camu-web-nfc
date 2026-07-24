# Procedimento operacional de gravação das tags

A gravação é irreversível na prática: a tag sai da Camu com a URL dentro e vai
para a coleira de um animal. Este documento é o passo a passo da emissão até a
entrega.

## Pré-requisitos

- Domínio definitivo em produção e `NEXT_PUBLIC_SITE_URL` configurada
  ([deploy](deploy.md)).
- Cliente criado em `/admin` com o slug definitivo. Depois da primeira tag
  emitida o slug fica bloqueado — a interface recusa a alteração.

## 1. Emitir o lote

1. Entrar em `/admin` como `camu_admin`.
2. Abrir o cliente e, na seção **Tags**, informar a quantidade e emitir.
3. Cada código nasce com status `unassigned`: a tag já funciona e mostra a
   página "tag ainda não ativada" com o contato do petshop até ser vinculada a
   um pet.

## 2. Exportar as URLs

Na lista de lotes, **Exportar URLs (CSV)**. O arquivo tem duas colunas:

```
codigo,url
a7kd93xy,https://<dominio>/petshop-amigo/a7kd93xy
```

A coluna `url` é o conteúdo exato do registro NDEF de cada tag. A coluna
`codigo` serve para a impressão de fallback.

## 3. Gravar

Usando o gravador NFC (app de gravação ou encoder de mesa):

1. Tipo de registro: **URI / URL**.
2. Conteúdo: a linha `url` correspondente, completa, com `https://`.
3. **Bloquear a tag (lock)** depois de gravar. Uma tag regravável na coleira do
   animal pode ser reescrita por qualquer celular.
4. Gravar o código visível na tag (impressão ou etiqueta) para o caso de a
   leitura NFC falhar — o alfabeto do código foi escolhido para ser lido em voz
   alta e digitado sem ambiguidade.

## 4. Conferência por amostragem

A cada lote, testar ao menos 3 tags — a primeira, uma do meio e a última:

- aproximar de um celular Android e de um iPhone;
- confirmar que abre a URL certa e a página carrega;
- confirmar que a tag está bloqueada (o gravador deve recusar reescrita).

Qualquer divergência: descartar a tag e regravar a partir do CSV. Nunca
reaproveitar um código já gravado em outra tag física.

## 5. Entrega e ativação

1. Entregar as tags ao petshop com a lista de códigos do lote.
2. O petshop cadastra o pet em `/app` — o cadastro gera um código próprio — ou
   pede à Camu para vincular uma tag do lote ao pet em `/admin`.
3. Enquanto a tag não estiver vinculada, a URL mostra a página de tag não
   ativada, com o WhatsApp do petshop.

## Regras que não mudam

- **Um código nunca é reaproveitado.** Desvincular libera a tag física para
  outro pet, mas o código jamais é reciclado para um cadastro novo — todo pet
  novo recebe um código gerado na hora.
- **Tag perdida ou clonada** se resolve desativando a tag em `/admin`: a URL
  passa a mostrar "tag inativa", sem nenhum dado do pet.
- **Slug do cliente é imutável** depois da primeira emissão. Mudar quebraria
  todas as tags já entregues.
