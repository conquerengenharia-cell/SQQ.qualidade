const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── PostgreSQL via pg ─────────────────────────────────────────────
const { Pool } = require('pg');
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
});

async function query(sql, params = []) {
  const client = await pool.connect();
  try { return await client.query(sql, params); }
  finally { client.release(); }
}

// ── Schema ────────────────────────────────────────────────────────
async function initDB() {
  await query(`
    CREATE TABLE IF NOT EXISTS documentos (
      id SERIAL PRIMARY KEY,
      codigo TEXT NOT NULL,
      titulo TEXT NOT NULL,
      tipo TEXT NOT NULL,
      revisao TEXT NOT NULL,
      responsavel TEXT NOT NULL,
      data_emissao TEXT,
      proxima_revisao TEXT,
      status TEXT DEFAULT 'Vigente',
      criado_em TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS nao_conformidades (
      id SERIAL PRIMARY KEY,
      numero TEXT NOT NULL,
      descricao TEXT NOT NULL,
      origem TEXT NOT NULL,
      grau TEXT NOT NULL,
      responsavel TEXT NOT NULL,
      acao_corretiva TEXT,
      prazo TEXT,
      status TEXT DEFAULT 'Aberta',
      criado_em TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS auditorias (
      id SERIAL PRIMARY KEY,
      numero TEXT NOT NULL,
      data TEXT NOT NULL,
      auditor TEXT NOT NULL,
      area TEXT NOT NULL,
      escopo TEXT,
      ncs_encontradas INTEGER DEFAULT 0,
      status TEXT DEFAULT 'Planejada',
      criado_em TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS treinamentos (
      id SERIAL PRIMARY KEY,
      nome TEXT NOT NULL,
      data TEXT NOT NULL,
      instrutor TEXT NOT NULL,
      carga_horaria TEXT,
      participantes TEXT,
      eficacia INTEGER,
      criado_em TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS fornecedores (
      id SERIAL PRIMARY KEY,
      razao_social TEXT NOT NULL,
      cnpj TEXT,
      produto_servico TEXT NOT NULL,
      avaliacao NUMERIC,
      status TEXT DEFAULT 'Em avaliação',
      criado_em TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Seed
  const { rows: docs } = await query('SELECT COUNT(*) as c FROM documentos');
  if (docs[0].c == 0) {
    await query(`INSERT INTO documentos (codigo,titulo,tipo,revisao,responsavel,data_emissao,proxima_revisao,status) VALUES
      ('MQ-01','Manual da Qualidade','Manual','Rev.02','Dir. Técnico','2024-01-10','2025-01-10','Vigente'),
      ('PQ-01','Controle de documentos e registros','Procedimento','Rev.03','RD','2024-02-01','2025-02-01','Vigente'),
      ('PQ-02','Auditorias internas','Procedimento','Rev.02','RD','2024-02-01','2025-02-01','Vigente'),
      ('PQ-03','Controle de não conformidades','Procedimento','Rev.01','RD','2024-03-01','2025-03-01','Em revisão'),
      ('IT-01','Execução de alvenaria','Instrução de trabalho','Rev.02','Engenheiro','2024-04-01','2025-04-01','Vigente'),
      ('FR-01','Registro de inspeção de serviço','Formulário','Rev.01','Eng. Obra','2024-04-01','2025-04-01','Vigente')`);
  }
  const { rows: ncs } = await query('SELECT COUNT(*) as c FROM nao_conformidades');
  if (ncs[0].c == 0) {
    await query(`INSERT INTO nao_conformidades (numero,descricao,origem,grau,responsavel,acao_corretiva,prazo,status) VALUES
      ('NC-005','Ausência de registro de inspeção em laje','Auditoria interna','Maior','Eng. Silva','Implementar checklist diário','2025-06-10','Aberta'),
      ('NC-006','Fornecedor não qualificado na lista aprovada','Auditoria interna','Menor','RD','Qualificar ou substituir fornecedor','2025-06-30','Em andamento'),
      ('NC-007','Procedimento não seguido na execução de revestimento','Inspeção de obra','Crítica','Mestre','Retreinamento imediato da equipe','2025-06-20','Aberta')`);
  }
  const { rows: auds } = await query('SELECT COUNT(*) as c FROM auditorias');
  if (auds[0].c == 0) {
    await query(`INSERT INTO auditorias (numero,data,auditor,area,escopo,ncs_encontradas,status) VALUES
      ('AI-2025-001','2025-03-15','Carlos Mendes','Gestão de documentos','Cláusulas 7.5 e 8.4',1,'Concluída'),
      ('AI-2025-002','2025-05-20','Ana Ribeiro','Execução de obra','Cláusulas 8.1 e 8.5',2,'Concluída'),
      ('AI-2025-003','2025-07-10','Carlos Mendes','Compras e fornecedores','Cláusula 8.4',0,'Planejada')`);
  }
  const { rows: trei } = await query('SELECT COUNT(*) as c FROM treinamentos');
  if (trei[0].c == 0) {
    await query(`INSERT INTO treinamentos (nome,data,instrutor,carga_horaria,participantes,eficacia) VALUES
      ('Integração ao SGQ','2025-01-10','RD','4h','12 funcionários',92),
      ('Execução de revestimentos','2025-02-15','Eng. Silva','8h','6 pedreiros',85),
      ('Uso de EPIs','2025-03-01','SESMT','2h','20 funcionários',95)`);
  }
  const { rows: forn } = await query('SELECT COUNT(*) as c FROM fornecedores');
  if (forn[0].c == 0) {
    await query(`INSERT INTO fornecedores (razao_social,cnpj,produto_servico,avaliacao,status) VALUES
      ('Concretão Ltda','12.345.678/0001-90','Concreto usinado',9.0,'Qualificado'),
      ('Aço Norte','23.456.789/0001-01','Aço / ferragem',8.5,'Qualificado'),
      ('Cal & Areia ME','34.567.890/0001-12','Argamassa',6.0,'Em avaliação')`);
  }
  console.log('Banco de dados pronto.');
}

// ── CRUD factory ──────────────────────────────────────────────────
function crud(table, fields) {
  const router = express.Router();
  router.get('/', async (req, res) => {
    const { rows } = await query(`SELECT * FROM ${table} ORDER BY id DESC`);
    res.json(rows);
  });
  router.post('/', async (req, res) => {
    const cols = fields.filter(f => req.body[f] !== undefined);
    const vals = cols.map(c => req.body[c]);
    const placeholders = cols.map((_,i) => `$${i+1}`).join(',');
    const { rows } = await query(
      `INSERT INTO ${table} (${cols.join(',')}) VALUES (${placeholders}) RETURNING *`, vals
    );
    res.json(rows[0]);
  });
  router.put('/:id', async (req, res) => {
    const cols = fields.filter(f => req.body[f] !== undefined);
    const vals = cols.map(c => req.body[c]);
    const set = cols.map((c,i) => `${c}=$${i+1}`).join(',');
    const { rows } = await query(
      `UPDATE ${table} SET ${set} WHERE id=$${cols.length+1} RETURNING *`,
      [...vals, req.params.id]
    );
    res.json(rows[0]);
  });
  router.delete('/:id', async (req, res) => {
    await query(`DELETE FROM ${table} WHERE id=$1`, [req.params.id]);
    res.json({ ok: true });
  });
  return router;
}

app.use('/api/documentos', crud('documentos', ['codigo','titulo','tipo','revisao','responsavel','data_emissao','proxima_revisao','status']));
app.use('/api/ncs', crud('nao_conformidades', ['numero','descricao','origem','grau','responsavel','acao_corretiva','prazo','status']));
app.use('/api/auditorias', crud('auditorias', ['numero','data','auditor','area','escopo','ncs_encontradas','status']));
app.use('/api/treinamentos', crud('treinamentos', ['nome','data','instrutor','carga_horaria','participantes','eficacia']));
app.use('/api/fornecedores', crud('fornecedores', ['razao_social','cnpj','produto_servico','avaliacao','status']));

app.get('/api/dashboard', async (req, res) => {
  const { rows: [docs] } = await query(`SELECT COUNT(*) as total, SUM(CASE WHEN status='Em revisão' THEN 1 ELSE 0 END) as revisao FROM documentos`);
  const { rows: [ncs] } = await query(`SELECT COUNT(*) as total, SUM(CASE WHEN grau='Crítica' THEN 1 ELSE 0 END) as criticas FROM nao_conformidades WHERE status != 'Fechada'`);
  const { rows: [auds] } = await query(`SELECT COUNT(*) as total, SUM(CASE WHEN status='Concluída' THEN 1 ELSE 0 END) as concluidas FROM auditorias WHERE data LIKE '2025%'`);
  const { rows: [trei] } = await query(`SELECT ROUND(AVG(eficacia)) as media FROM treinamentos`);
  res.json({ docs, ncs, auds, eficacia: Number(trei.media) || 0 });
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

initDB().then(() => {
  app.listen(PORT, () => console.log(`SGQ rodando em http://localhost:${PORT}`));
}).catch(err => {
  console.error('Erro ao iniciar banco:', err);
  process.exit(1);
});
