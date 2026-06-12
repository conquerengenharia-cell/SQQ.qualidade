# SGQ — PBQP-h · ISO 9001:2015

Sistema de Gestão da Qualidade para consultoria PBQP-h e ISO 9001.

## Módulos

- **Dashboard** — visão geral com indicadores e pendências
- **Documentos** — controle de documentos (ISO 9001 cl. 7.5)
- **Procedimentos** — mapa de procedimentos obrigatórios e operacionais
- **Não conformidades** — registro e acompanhamento (ISO 9001 cl. 10.2)
- **Auditorias** — programa de auditorias internas (ISO 9001 cl. 9.2)
- **Indicadores** — KPIs de qualidade (ISO 9001 cl. 9.1)
- **Treinamentos** — registro de capacitações (ISO 9001 cl. 7.2)
- **Fornecedores** — qualificação de fornecedores (ISO 9001 cl. 8.4)

---

## Rodar localmente

```bash
npm install
npm start
# Acesse: http://localhost:3000
```

Requer Node.js 18+.

---

## Deploy gratuito no Render.com

### Passo 1 — Suba o código no GitHub
1. Crie uma conta em [github.com](https://github.com) (se ainda não tiver)
2. Crie um repositório novo (ex: `sgq-qualidade`)
3. Faça upload de todos os arquivos desta pasta para o repositório

### Passo 2 — Deploy no Render
1. Crie uma conta em [render.com](https://render.com) — gratuito, sem cartão
2. Clique em **New → Web Service**
3. Conecte seu repositório GitHub
4. Preencha as configurações:
   - **Name:** `sgq-qualidade`
   - **Environment:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
5. Vá em **Advanced → Add Disk:**
   - **Name:** `sgq-data`
   - **Mount Path:** `/opt/render/project/src/db`
   - **Size:** 1 GB
6. Clique em **Create Web Service**

Em 2–3 minutos o sistema estará online com uma URL pública (ex: `https://sgq-qualidade.onrender.com`).

### Observações
- O plano gratuito do Render hiberna após 15 min de inatividade (primeiro acesso pode demorar ~30s para acordar)
- O disco persistente garante que os dados não se percam entre reinicializações
- Para uso intensivo, o plano Starter ($7/mês) mantém o serviço sempre ativo

---

## Estrutura do projeto

```
sgq/
├── server.js          # Backend Node.js + Express + SQLite
├── package.json
├── render.yaml        # Configuração de deploy
├── db/                # Banco de dados SQLite (criado automaticamente)
└── public/
    └── index.html     # Frontend completo (HTML/CSS/JS)
```

---

## Tecnologias

- **Backend:** Node.js, Express, better-sqlite3
- **Frontend:** HTML5, CSS3, JavaScript puro
- **Banco de dados:** SQLite (arquivo local, sem servidor externo)
- **Deploy:** Render.com
