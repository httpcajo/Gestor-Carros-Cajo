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
- **Corrigir um engano:** nas listas de abastecimentos e de revisões, toca em **Apagar** no registo errado e volta a registar.
- **Painel:** mostra o que vence primeiro. Laranja a 30 dias do vencimento (ou a menos de 1 000 km numa revisão), vermelho quando já passou.

## 4. Cópia de segurança

Os dados ficam no navegador do telemóvel. Se limpares os dados do site ou trocares de telemóvel, perdes tudo, por isso exporta de vez em quando: **Carros → Exportar cópia** e guarda o ficheiro (por exemplo no iCloud ou no Google Drive). Para recuperar, **Carros → Importar cópia**.

## 5. Atualizar a app

Se alterares algum ficheiro, abre `sw.js` e sobe o número em `const CACHE = 'gestao-carros-v1'` (para `v2`, `v3`...). Sem isso, os telemóveis continuam a usar a versão guardada.

## 6. Logótipos

Os logótipos das marcas de carros e o da Shell vêm do [Simple Icons](https://simpleicons.org) (ícones em domínio público; as marcas pertencem aos respetivos donos e aqui servem só para identificar o carro e o posto). Estão guardados na própria app, por isso aparecem também offline.

- Ao criar um carro escolhes a marca. Se não escolheres, a app tenta reconhecê-la pelo nome (por exemplo "Peugeot 2008" ou "VW Golf").
- Os símbolos de **BP, Repsol e Galp** vêm das imagens que forneceste (ficam em `tools/sources/`). O script `tools/make_station_images.py` tira-lhes o fundo, recorta o símbolo e gera `js/station-images.js`.
- Para refazer a lista de marcas: `tools/build_logos.mjs` (explicado no início do ficheiro).
