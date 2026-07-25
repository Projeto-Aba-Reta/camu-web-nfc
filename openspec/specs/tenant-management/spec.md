# tenant-management

## Purpose

Cadastro dos clientes da Camu (petshops) como tenants isolados: slug público que
ocupa a raiz da URL gravada nas tags, branding aplicado às páginas públicas,
usuários vinculados com papel, e suspensão do cliente.

## Requirements

### Requirement: Cadastro de cliente (tenant)

A plataforma SHALL permitir que um administrador da Camu cadastre um cliente informando nome e slug, e
cada cliente SHALL ser um tenant isolado com seus próprios pets, usuários e branding.

#### Scenario: Criação de cliente com slug válido

- **WHEN** um `camu_admin` cria um cliente com nome "Petshop Amigo" e slug "petshop-amigo"
- **THEN** o cliente é criado com status `active` e passa a atender as URLs públicas `/petshop-amigo/...`

#### Scenario: Slug duplicado é rejeitado

- **WHEN** um `camu_admin` tenta criar um cliente com slug já usado por outro cliente
- **THEN** a operação é rejeitada com mensagem indicando que o slug já está em uso e nenhum registro é criado

#### Scenario: Slug com formato inválido é rejeitado

- **WHEN** o slug informado contém maiúsculas, espaços, acentos ou caracteres fora de `[a-z0-9-]`
- **THEN** a operação é rejeitada antes de chegar ao banco e o formato aceito é exibido ao usuário

### Requirement: Slug imutável após emissão de tags

O slug do cliente SHALL ser imutável depois que existir ao menos uma tag NFC emitida para o tenant,
porque a URL já está gravada fisicamente nas tags entregues.

#### Scenario: Tentativa de alterar slug com tags emitidas

- **WHEN** um usuário tenta alterar o slug de um tenant que possui tags emitidas
- **THEN** a alteração é bloqueada e a interface explica que as tags já gravadas deixariam de funcionar

#### Scenario: Alteração de slug antes de qualquer tag

- **WHEN** um `camu_admin` altera o slug de um tenant sem nenhuma tag emitida
- **THEN** o slug é atualizado e as URLs públicas passam a responder no novo caminho

### Requirement: Branding do cliente

Um `client_admin` SHALL poder configurar o branding do próprio tenant — logo, cor primária e links de
contato (WhatsApp, Instagram, site) — e um `camu_admin` SHALL poder configurar o branding de qualquer
cliente, no contexto do cliente ativo. Esse branding SHALL ser aplicado a todas as páginas públicas do
tenant.

#### Scenario: Atualização de branding reflete nas páginas públicas

- **WHEN** um `client_admin` salva um novo logo e cor primária
- **THEN** todas as páginas públicas dos pets daquele tenant passam a exibir o novo logo e a nova cor

#### Scenario: Branding não preenchido usa padrão da Camu

- **WHEN** um tenant não possui logo nem cor primária configurados
- **THEN** a página pública é renderizada com a identidade visual padrão da Camu, sem espaços vazios ou quebras

#### Scenario: Cor primária inválida é rejeitada

- **WHEN** o valor informado para cor primária não é um hexadecimal válido (`#RRGGBB`)
- **THEN** o formulário é rejeitado com mensagem de validação e o branding anterior é mantido

#### Scenario: Branding editado por camu_admin

- **WHEN** um `camu_admin` com o cliente ativo "Petshop Amigo" salva o logo, a cor primária e os links de
  contato desse cliente
- **THEN** a gravação é aceita, as páginas públicas de "Petshop Amigo" refletem o novo branding e a
  alteração fica registrada na auditoria de ações da Camu

#### Scenario: camu_admin não altera slug nem status pela tela de marca

- **WHEN** um `camu_admin` salva a tela de marca de um cliente
- **THEN** apenas os campos de branding são gravados, e slug e status continuam sendo alterados somente
  pelas telas da área da Camu

### Requirement: Usuários vinculados ao tenant

A plataforma SHALL permitir vincular usuários a um tenant com papel `client_admin` ou `client_member`, e
um usuário SHALL pertencer a exatamente um tenant.

#### Scenario: Vínculo de usuário a um tenant

- **WHEN** um `camu_admin` vincula um usuário existente ao tenant "Petshop Amigo" como `client_admin`
- **THEN** ao logar, esse usuário vê o dashboard com os pets de "Petshop Amigo"

#### Scenario: client_member não altera branding

- **WHEN** um usuário com papel `client_member` tenta salvar o branding do tenant
- **THEN** a operação é negada e a tela de branding é exibida em modo somente leitura

### Requirement: Suspensão de cliente

Um `camu_admin` SHALL poder suspender um tenant, e enquanto suspenso todas as páginas públicas daquele
tenant SHALL deixar de exibir dados dos pets.

#### Scenario: Página pública de tenant suspenso

- **WHEN** um visitante acessa `/petshop-amigo/a7Kd93` e o tenant "petshop-amigo" está suspenso
- **THEN** a página responde 404 sem revelar nenhum dado do pet ou do tutor

#### Scenario: Reativação do tenant

- **WHEN** um `camu_admin` reativa um tenant suspenso
- **THEN** as páginas públicas dos pets publicados voltam a ser exibidas normalmente
