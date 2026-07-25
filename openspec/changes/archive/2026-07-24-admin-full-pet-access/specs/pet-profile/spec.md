## MODIFIED Requirements

### Requirement: Cadastro e edição de pet

Um usuário autenticado de um tenant SHALL poder criar, editar e excluir pets do próprio tenant, e um
`camu_admin` SHALL poder fazer o mesmo em qualquer cliente, no contexto do cliente ativo. Cada pet SHALL
receber na criação um código público curto, aleatório e único dentro do tenant.

#### Scenario: Criação de pet

- **WHEN** um `client_admin` cria um pet informando o nome "Thor"
- **THEN** o pet é salvo no tenant do usuário, recebe um código público de 8 caracteres e aparece no dashboard como rascunho

#### Scenario: Nome é obrigatório

- **WHEN** o formulário de pet é enviado sem nome
- **THEN** a gravação é rejeitada com mensagem de validação no campo nome

#### Scenario: Exclusão de pet

- **WHEN** um `client_admin` exclui um pet
- **THEN** o pet e seus campos personalizados são removidos e a URL pública correspondente passa a responder 404

#### Scenario: Criação de pet por camu_admin

- **WHEN** um `camu_admin` com o cliente ativo "Petshop Amigo" cria um pet informando o nome "Thor"
- **THEN** o pet é salvo em "Petshop Amigo", recebe um código público de 8 caracteres único nesse cliente e
  a tag correspondente é emitida como vinculada

#### Scenario: Edição e exclusão de pet por camu_admin

- **WHEN** um `camu_admin` edita os dados de um pet do cliente ativo, publica o perfil e depois exclui outro
  pet do mesmo cliente
- **THEN** as operações são aceitas, a página pública reflete as alterações e a URL do pet excluído passa a
  responder 404

### Requirement: Foto do pet

O sistema SHALL permitir o upload de uma foto por pet, aceitando apenas imagens JPEG, PNG ou WebP de até
5 MB. O upload SHALL funcionar tanto para um usuário vinculado ao tenant quanto para um `camu_admin`
operando um cliente ativo, e o arquivo SHALL ser gravado sob o caminho do cliente dono do pet.

#### Scenario: Upload válido

- **WHEN** um usuário envia um JPEG de 2 MB como foto do pet
- **THEN** a imagem é armazenada e passa a ser exibida no dashboard e na página pública

#### Scenario: Arquivo acima do limite

- **WHEN** um usuário envia uma imagem de 12 MB
- **THEN** o upload é recusado com mensagem informando o limite de 5 MB e a foto anterior é mantida

#### Scenario: Tipo de arquivo não suportado

- **WHEN** um usuário envia um arquivo PDF no campo de foto
- **THEN** o upload é recusado antes do envio ao storage

#### Scenario: Upload por camu_admin

- **WHEN** um `camu_admin` com o cliente ativo "Petshop Amigo" envia a foto de um pet
- **THEN** o Storage aceita o arquivo sob o caminho de "Petshop Amigo" e a foto aparece na página pública do
  pet

### Requirement: Campos personalizados

Um usuário do tenant SHALL poder adicionar campos personalizados a um pet, cada um com rótulo, valor,
tipo (`text`, `phone`, `url` ou `date`), posição de exibição e indicador de visibilidade pública. Um
`camu_admin` SHALL poder gravar, alterar, reordenar e remover esses campos em pets de qualquer cliente,
no contexto do cliente ativo.

#### Scenario: Adição de campo personalizado

- **WHEN** o usuário adiciona o campo "Veterinário" com valor "Dra. Ana — (11) 90000-0000", tipo `phone` e visibilidade pública
- **THEN** o campo é salvo e passa a ser exibido na página pública, com o valor renderizado como link de chamada

#### Scenario: Campo marcado como privado

- **WHEN** o usuário marca um campo personalizado como não público
- **THEN** o campo continua visível no dashboard e na edição, mas é omitido da página pública e do HTML entregue ao visitante

#### Scenario: Reordenação de campos

- **WHEN** o usuário reordena os campos personalizados na tela de edição e salva
- **THEN** a página pública passa a exibir os campos na nova ordem

#### Scenario: Rótulo vazio é rejeitado

- **WHEN** o usuário tenta salvar um campo personalizado sem rótulo
- **THEN** a gravação é rejeitada e o campo é destacado no formulário

#### Scenario: Campos personalizados gravados por camu_admin

- **WHEN** um `camu_admin` adiciona, reordena e remove campos personalizados de um pet do cliente ativo
- **THEN** as três operações são aceitas pelo banco e a página pública reflete o estado final dos campos
  marcados como públicos
