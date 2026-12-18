# ProspeQUIÃO CRM — Sistema Local de Prospecção e CRM

Sistema local para encontrar empresas por região (ou região + nicho), qualificar oportunidades de **Otimização de Google Meu Negócio (R$ 350 — foco em Ask Maps / Gemini)**, **Site Completo** e **Biosite para Instagram**, aprovar prospects e gerenciar o funil de vendas no CRM.

## Pré-requisito
- **Node.js 18 ou superior** (não precisa rodar `npm install` — zero dependências externas).
  - Para checar no Mac: abra o Terminal e digite `node -v`. Se não tiver, baixe a versão LTS em [nodejs.org](https://nodejs.org).

## Como rodar no Mac
1. Descompacte o arquivo `prospequiao-crm.zip`.
2. **Opção mais fácil (clique duplo):** clique duas vezes em `Iniciar_ProspeQUIAO.command`.
   - *Obs.: na primeira vez no macOS, se aparecer aviso de segurança, clique com o botão direito em `Iniciar_ProspeQUIAO.command` → **Abrir**.*
3. **Ou pelo Terminal:**
   ```bash
   cd prospequiao-crm
   node server.js
   ```
4. Abra no navegador: **http://127.0.0.1:3456**

## Onde ficam salvos os dados
- Todos os prospects, etapas do CRM, notas, histórico de contatos e configurações ficam salvos localmente em `data/crm-db.json`.
- Você também pode exportar em **CSV** ou **JSON** na aba **Configurações**.

## Score de oportunidade

O score fica entre **0 e 100**. Ele só sobe quando existe uma **deficiência confirmada** — pela fonte, quando ela é confiável para aquele campo, ou por uma marcação manual. Dado que a busca não trouxe aparece como **não verificado** e **não soma pontos**.

Se não houver nenhuma deficiência confirmada, o score pode ser **0**. Quando faltam vários campos, a ficha mostra **Pouca informação verificada**, para o zero não parecer uma oportunidade medida.

Pontos, só com ausência ou fraqueza confirmada:

- Sem site próprio: +32
- Só rede social ou Linktree: +24
- Sem horários: +14
- Sem descrição: +14
- Sem fotos ou menos de 5: +12
- Menos de 15 avaliações: +10
- Nota abaixo de 4,4: +8
- Bio fraca no Instagram: +12
- Instagram sem consistência: +10

O OpenStreetMap muitas vezes não envia site, horário, descrição ou fotos. Isso **não prova** que a empresa não tem esses dados — em especial, a ausência de site no OpenStreetMap não prova que a empresa não tem site. Nesses casos a interface mostra **Site não verificado** (e o equivalente para horários, descrição, fotos, avaliações e nota).

No detalhe do prospect, cada um desses campos tem uma opção simples:

- **Não verificado** — não entra no score
- **Confirmado: não tem site** / **sem horários** / **sem descrição** / **sem fotos ou menos de 5** — passa a contar
- Ou informe o valor (URL, texto ou quantidade)

A oferta de site só entra como necessidade quando a ausência do site está confirmada, ou quando o link é só rede social/Linktree. Se o site está não verificado, o sistema apenas indica que **vale conferir**.

Prospects já salvos são recalculados ao abrir o sistema. Notas, histórico, etapas e marcações manuais (incluindo bio e consistência do Instagram) são mantidos. Um “sem site” antigo vindo só do OpenStreetMap passa a ser não verificado. Cadastro manual ou Google Places que já registraram a ausência do site continuam confirmados.

## Fontes de dados e limites de resultados

- **OpenStreetMap Overpass (quando responde):** até **100** estabelecimentos no raio pedido, em torno do ponto da cidade (o geocodificador prefere o núcleo urbano, não o centro geométrico do município). A tentativa espera no máximo cerca de 7 segundos para não travar a tela. Se o Overpass não responder, a busca segue no Nominatim.
- **OpenStreetMap Nominatim (fallback):** no máximo **40** resultados por consulta (limite do serviço público). Com nicho, é uma consulta. **Só por região**, o sistema consulta várias categorias de comércio e serviço (restaurante, padaria, farmácia, supermercado, salão, oficina, clínica, academia, loja, dentista), com cerca de 1 segundo entre cada pedido, e remove duplicatas. A interface mostra quantos resultados vieram, a fonte e se o limite foi atingido.
- **Google Places API (Opcional):** com a sua chave da **Places API (New)** em *Configurações*, a busca de texto pagina com `nextPageToken` — até **3 páginas de 20**, no máximo **60** resultados. O perfil do Google confirma site e horários quando o campo não vem. A descrição editorial, a nota e as avaliações só contam se o valor vier na resposta. A API devolve no máximo **10 fotos**: quantidade abaixo de 5 só conta como “poucas fotos” quando a lista veio completa (menos que 10). Lista ausente fica como fotos não verificadas, e não vira zero.
- **Instagram (Bio fraca e consistência de postagens):** o Instagram exige login para leitura confiável de perfis e frequência de posts; por isso, esses dois filtros são marcados manualmente durante a revisão (com atalho de 1 clique para abrir a busca no Instagram) e ficam salvos no CRM. “Não verificado” não aumenta o score.

## Como clonar e rodar a partir do GitHub

```bash
git clone https://github.com/guisimara/crmgrok.git
cd crmgrok
node server.js
```

Abra no navegador: **http://127.0.0.1:3456**

Não é preciso rodar `npm install`. O Node.js 18 ou superior basta.

Os prospects, notas, histórico de contatos e a chave da Google Places API ficam só na sua máquina, em `data/crm-db.json`. **Não faça commit desse arquivo.** Este repositório é público. O `.gitignore` já ignora `data/crm-db.json`, os outros arquivos de dados em `data/`, `node_modules/` e arquivos `.env`.
