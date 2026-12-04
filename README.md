# Gestão de Carros

Aplicação pessoal para acompanhar os teus carros: abastecimentos (consumo e custo por km), revisões e as datas de inspeção, IUC e seguro. Funciona no telemóvel como uma app instalada, mesmo sem internet. Os dados ficam só no teu telemóvel.

## 1. Publicar no GitHub Pages

Faz isto num computador (arrastar pastas é mais simples).

1. Em github.com, cria um repositório novo (por exemplo `carros`), **público**. O repositório tem só o código; os teus dados nunca vão para lá.
2. Abre o repositório, **Add file → Upload files** e arrasta para lá **o conteúdo** desta pasta: `index.html`, `manifest.webmanifest`, `sw.js` e as pastas `css`, `js` e `icons`. Carrega em **Commit changes**.
3. Em **Settings → Pages**, em *Build and deployment* escolhe **Deploy from a branch**, ramo **main**, pasta **/ (root)**, e guarda.
4. Passado um ou dois minutos, a app está em `https://O-TEU-UTILIZADOR.github.io/carros/`.

## 2. Instalar no telemóvel

- **Android (Chrome):** abre o endereço, toca nos três pontos e em **Instalar app** (ou **Adicionar ao ecrã principal**).
- **iPhone (Safari):** toca em **Partilhar** e depois em **Adicionar ao ecrã principal**.

Abre a app uma vez com internet. A partir daí funciona offline.

## 3. Usar

- **Carros:** adiciona cada carro com o combustível, os km atuais, os vencimentos de inspeção, IUC e seguro e a regra de revisão (por defeito 15 000 km ou 12 meses).
- **Abastecer:** regista a data, os km, os litros e o valor pago. Cada abastecimento mostra o consumo (L/100 km) face ao anterior, e o painel mostra a média dos últimos. O cálculo assume que enches sempre o depósito, senão o valor deixa de ser fiável.
- **Revisões:** regista o que foi feito. A próxima revisão sai da regra do carro, a não ser que indiques outra.
- **Corrigir um engano:** em Abastecer, toca no abastecimento para o corrigir (o km tem de ficar entre o abastecimento anterior e o seguinte). Podes também apagar um abastecimento ou uma revisão com o ícone do lixo.
- **Observações:** os abastecimentos e as revisões têm um campo de observações opcional, que aparece nas listas e no relatório.
- **Painel:** uma janela quadrada por carro, com o vencimento mais urgente em pré-visualização. O carro mais urgente aparece primeiro. Toca numa janela para ver a informação completa desse carro (vencimentos por ordem, revisões, abastecimentos e totais).
- **Resumo (em Abastecer):** custo total, litros e consumo médio por mês ou por ano.
- **Relatório:** escolhe um carro ou todos. Podes vê-lo no ecrã, **exportar em CSV** (abre no Excel) ou **imprimir / guardar em PDF**.
- **Painel (detalhe):** Laranja a 30 dias do vencimento (ou a menos de 1 000 km numa revisão), vermelho quando já passou.

## 4. Cópia de segurança

Os dados ficam no navegador do telemóvel. Se limpares os dados do site ou trocares de telemóvel, perdes tudo, por isso exporta de vez em quando: **Carros → Exportar cópia** e guarda o ficheiro (por exemplo no iCloud ou no Google Drive). Para recuperar, **Carros → Importar cópia**.

## 5. Atualizar a app

Quando receberes uma versão nova (um zip novo):

1. Descompacta o zip.
2. No repositório do GitHub, **Add file → Upload files** e arrasta **todos** os ficheiros e pastas do zip (`index.html`, `manifest.webmanifest`, `sw.js`, `css`, `js`, `icons`). Os que já existem são substituídos e os novos são acrescentados. Carrega em **Commit changes**.
3. Espera um ou dois minutos. No telemóvel, fecha a app por completo e abre-a de novo, duas vezes, com internet.

Mudar só o número do `sw.js` **não** traz as novidades: o número só serve para o telemóvel perceber que há versão nova. Cada zip que recebes já traz o número atualizado em `const CACHE = 'gestao-carros-v…'`, por isso não precisas de o editar.

Se a app continuar igual, exporta primeiro uma cópia de segurança (**Carros → Exportar cópia**) e só depois limpa a cache da app (Definições do Android → Apps → a app → Armazenamento → **Limpar cache**, nunca "Limpar dados").
