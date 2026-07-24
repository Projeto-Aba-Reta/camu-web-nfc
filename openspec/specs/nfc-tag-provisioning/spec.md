# nfc-tag-provisioning

## Purpose

Ciclo de vida dos códigos gravados nas tags NFC: formato do código público,
emissão de lotes pela Camu, vínculo tag ↔ pet, desativação e a garantia de que um
código nunca é reciclado — a URL já está fisicamente na tag entregue ao cliente.

## Requirements

### Requirement: Formato do código público

O código público usado na URL SHALL ter 8 caracteres gerados aleatoriamente a partir de um alfabeto sem
caracteres visualmente ambíguos, e SHALL ser único dentro do tenant.

#### Scenario: Código gerado é não sequencial

- **WHEN** dois pets são criados em sequência no mesmo tenant
- **THEN** os códigos gerados não são adjacentes nem deriváveis um do outro

#### Scenario: Alfabeto sem ambiguidade

- **WHEN** um código é gerado
- **THEN** ele não contém caracteres facilmente confundíveis entre si (como `0`/`O` e `1`/`l`), para permitir digitação manual

#### Scenario: Colisão de código no mesmo tenant

- **WHEN** o código gerado já existe no tenant
- **THEN** o sistema gera outro código automaticamente, sem falhar a operação para o usuário

### Requirement: Emissão de lote de tags

Um `camu_admin` SHALL poder emitir um lote de códigos para um tenant antes de os pets existirem, e cada
código emitido SHALL nascer com status `unassigned`.

#### Scenario: Emissão de lote

- **WHEN** um `camu_admin` emite 100 tags para o tenant "petshop-amigo"
- **THEN** são criados 100 códigos únicos com status `unassigned`, todos exportáveis como lista de URLs completas para gravação nas tags

#### Scenario: Exportação das URLs do lote

- **WHEN** o `camu_admin` exporta um lote emitido
- **THEN** a exportação contém a URL completa de cada tag no formato `https://<domínio>/{client}/{id}`

### Requirement: Vínculo entre tag e pet

Uma tag `unassigned` SHALL poder ser vinculada a um pet do mesmo tenant, e a partir do vínculo a URL da
tag SHALL resolver para o perfil desse pet.

#### Scenario: Vínculo de tag a pet

- **WHEN** um `client_admin` vincula a tag de código `a7Kd93` ao pet "Thor"
- **THEN** a tag passa a status `assigned` e a URL `/petshop-amigo/a7Kd93` exibe o perfil do Thor

#### Scenario: Tag já vinculada

- **WHEN** um usuário tenta vincular a outro pet uma tag já `assigned`
- **THEN** a operação é rejeitada, exigindo desvincular explicitamente antes

#### Scenario: Vínculo entre tenants diferentes

- **WHEN** um usuário tenta vincular uma tag do tenant A a um pet do tenant B
- **THEN** a operação é rejeitada

### Requirement: Ciclo de vida da tag

Uma tag SHALL poder ser desativada, e um código SHALL nunca ser reutilizado por outro pet após ter sido
desvinculado.

#### Scenario: Desativação de tag

- **WHEN** um `camu_admin` desativa uma tag
- **THEN** a URL correspondente passa a exibir a página de tag inativa, sem dados do pet

#### Scenario: Código não é reciclado

- **WHEN** uma tag é desvinculada de um pet
- **THEN** o código não volta ao pool de códigos disponíveis para novos pets, evitando que uma tag antiga em circulação passe a apontar para outro animal

#### Scenario: Reativação de tag desativada

- **WHEN** um `camu_admin` reativa uma tag desativada que continua vinculada a um pet publicado
- **THEN** a URL volta a exibir o perfil desse pet
