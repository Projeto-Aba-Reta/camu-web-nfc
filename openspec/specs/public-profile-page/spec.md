# public-profile-page

## Purpose

Resolução e renderização da página pública `/{client}/{id}` — o destino da tag
NFC. Cobre a resolução da rota, a renderização no servidor, os blocos de
marketing do petshop e da Camu, os contatos do tutor, os estados de tag não
ativada e inativa, os metadados de compartilhamento e o comportamento no celular.

## Requirements

### Requirement: Resolução da rota pública

A plataforma SHALL servir a página pública na rota `/{client}/{id}`, onde `client` é o slug do tenant e
`id` é o código público do pet, sem exigir autenticação.

#### Scenario: Código válido de tenant ativo

- **WHEN** um visitante acessa `/petshop-amigo/a7Kd93` e existe um pet publicado com esse código no tenant `petshop-amigo`
- **THEN** a página do pet é exibida com os dados públicos e o branding do tenant

#### Scenario: Código inexistente

- **WHEN** o código informado não corresponde a nenhum pet do tenant
- **THEN** a resposta é 404 com uma página amigável, sem indicar se o código existe em outro tenant

#### Scenario: Código correto no tenant errado

- **WHEN** o código pertence a um pet de outro tenant que não o do slug da URL
- **THEN** a resposta é 404, garantindo que o código só resolve dentro do seu próprio tenant

#### Scenario: Código insensível a maiúsculas na URL

- **WHEN** o visitante digita o código com capitalização diferente da gravada
- **THEN** o comportamento é determinístico e documentado, resolvendo o pet correto ou retornando 404 de forma consistente

### Requirement: Renderização no servidor

A página pública SHALL ser renderizada no servidor e SHALL entregar o conteúdo principal sem depender de
requisições adicionais no cliente, para carregar rápido no celular logo após a leitura da tag.

#### Scenario: Conteúdo presente no HTML inicial

- **WHEN** a página pública é solicitada
- **THEN** nome do pet, contatos públicos e branding já vêm no HTML da primeira resposta

#### Scenario: Dados privados não trafegam

- **WHEN** o HTML da página pública é inspecionado
- **THEN** nenhum campo marcado como privado, nem dados de outros pets, estão presentes no documento

### Requirement: Bloco de marketing do cliente

A página pública SHALL exibir um bloco de marketing do tenant com logo, nome e links de contato
configurados no branding.

#### Scenario: Tenant com links configurados

- **WHEN** o tenant tem WhatsApp, Instagram e site configurados
- **THEN** os três links são exibidos no bloco do petshop e abrem o destino correspondente

#### Scenario: Tenant sem links configurados

- **WHEN** o tenant não configurou nenhum link
- **THEN** o bloco exibe apenas o nome e o logo do petshop, sem ícones quebrados ou links vazios

### Requirement: Bloco de marketing da Camu

A página pública SHALL exibir um bloco fixo da Camu, presente em todos os tenants, com chamada para
conhecer o produto.

#### Scenario: Bloco da Camu sempre presente

- **WHEN** qualquer página pública é exibida, independentemente do tenant
- **THEN** o bloco da Camu aparece com sua marca e um CTA que leva ao site da Camu

#### Scenario: Bloco da Camu não compete com o modo perdido

- **WHEN** o pet está em modo perdido
- **THEN** o bloco da Camu é exibido abaixo dos contatos do tutor, sem disputar atenção com o aviso de pet perdido

### Requirement: Contato do tutor

Quando houver telefone do tutor cadastrado, a página pública SHALL oferecer ações diretas de ligar e de
abrir conversa no WhatsApp.

#### Scenario: Telefone cadastrado

- **WHEN** o pet tem telefone do tutor e está publicado
- **THEN** a página exibe os botões "Ligar" e "WhatsApp" apontando para o número do tutor

#### Scenario: Sem telefone cadastrado

- **WHEN** o pet não tem telefone do tutor
- **THEN** os botões de contato não são exibidos e a página permanece com layout íntegro

### Requirement: Página de tag inativa

Quando a URL corresponder a uma tag desativada ou ainda não vinculada a um pet, a plataforma SHALL
exibir uma página de estado específica em vez do perfil.

#### Scenario: Tag emitida mas sem pet vinculado

- **WHEN** um visitante acessa a URL de uma tag ainda não vinculada a nenhum pet
- **THEN** é exibida uma página informando que a tag ainda não foi ativada, com o contato do petshop

#### Scenario: Tag desativada

- **WHEN** a tag correspondente à URL está desativada
- **THEN** é exibida uma página informando que a tag não está mais ativa, sem dados do pet

### Requirement: Metadados para compartilhamento

A página pública SHALL gerar título e metadados Open Graph próprios do pet, para que o link
compartilhado em redes sociais e mensageiros exiba prévia adequada.

#### Scenario: Compartilhamento de perfil publicado

- **WHEN** o link de um pet publicado é colado em um mensageiro
- **THEN** a prévia exibe o nome do pet, o nome do petshop e a foto do pet quando houver

#### Scenario: Perfil sem foto

- **WHEN** o pet não possui foto cadastrada
- **THEN** a prévia usa uma imagem padrão da plataforma em vez de ficar sem imagem

### Requirement: Página pública responsiva

A página pública SHALL ser projetada primeiro para telas de celular, já que o acesso principal ocorre por
aproximação da tag NFC ao aparelho.

#### Scenario: Acesso por celular

- **WHEN** a página é aberta em uma tela de 360 px de largura
- **THEN** o conteúdo é legível sem zoom, sem rolagem horizontal, e os botões de contato ficam acessíveis na primeira dobra
