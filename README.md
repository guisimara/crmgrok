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

## Fontes de dados e limitações
- **OpenStreetMap (Gratuito, ativo por padrão):** busca empresas reais por região ou região + nicho sem precisar de chave de API. Traz nome, categoria, endereço, telefone, horários, descrição, site e Instagram quando cadastrados no mapa.
- **Google Places API (Opcional):** configurando sua própria chave da **Google Places API (New)** em *Configurações*, a busca passa a puxar automaticamente **nota, quantidade de avaliações, quantidade de fotos, horários, descrição, link do site e link direto do Google Maps**.
- **Instagram (Bio fraca e consistência de postagens):** o Instagram exige login para leitura confiável de perfis e frequência de posts; por isso, esses dois filtros são marcados manualmente durante a revisão (com atalho de 1 clique para abrir a busca no Instagram) e ficam salvos no CRM.

## Como clonar e rodar a partir do GitHub

```bash
git clone https://github.com/guisimara/crmgrok.git
cd crmgrok
node server.js
```

Abra no navegador: **http://127.0.0.1:3456**

Não é preciso rodar `npm install`. O Node.js 18 ou superior basta.

Os prospects, notas, histórico de contatos e a chave da Google Places API ficam só na sua máquina, em `data/crm-db.json`. **Não faça commit desse arquivo.** Este repositório é público. O `.gitignore` já ignora `data/crm-db.json`, os outros arquivos de dados em `data/`, `node_modules/` e arquivos `.env`.
