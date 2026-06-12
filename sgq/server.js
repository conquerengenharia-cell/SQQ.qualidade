const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── In-memory DB with file persistence (JSON) ─────────────────────
const DB_FILE = path.join(__dirname, 'db', 'sgq.json');
const dbDir = path.join(__dirname, 'db');
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

let db = {
  documentos: [],
  nao_conformidades: [],
  auditorias: [],
  treinamentos: [],
  fornecedores: [],
  _seq: { documentos: 1, nao_conformidades: 1, auditorias: 1, treinamentos: 1, fornecedores: 1 }
};

// Load from file if exists
if (fs.existsSync(DB_FILE)) {
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch(e) {}
}

function save() {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// Seed if empty
function seedTable(table, rows) {
  if (db[table].length === 0) {
    rows.forEach(r => {
      r.id = db._seq[table]++;
      r.criado_em = new Date().toISOString();
      db[table].push(r);
    });
    save();
  }
}

seedTable('documentos', [
  { codigo:'MQ-01', titulo:'Manual da Qualidade', tipo:'Manual', revisao:'Rev.02', responsavel:'Dir. Técnico', data_emissao:'2024-01-10', proxima_revisao:'2025-01-10', status:'Vigente' },
  { codigo:'PQ-01', titulo:'Controle de documentos e registros', tipo:'Procedimento', revisao:'Rev.03', responsavel:'RD', data_emissao:'2024-02-01', proxima_revisao:'2025-02-01', status:'Vigente' },
  { codigo:'PQ-02', titulo:'Auditorias internas', tipo:'Procedimento', revisao:'Rev.02', responsavel:'RD', data_emissao:'2024-02-01', proxima_revisao:'2025-02-01', status:'Vigente' },
  { codigo:'PQ-03', titulo:'Controle de não conformidades', tipo:'Procedimento', revisao:'Rev.01', responsavel:'RD', data_emissao:'2024-03-01', proxima_revisao:'2025-03-01', status:'Em revisão' },
  { codigo:'IT-01', titulo:'Execução de alvenaria', tipo:'Instrução de trabalho', revisao:'Rev.02', responsavel:'Engenheiro', data_emissao:'2024-04-01', proxima_revisao:'2025-04-01', status:'Vigente' },
  { codigo:'FR-01', titulo:'Registro de inspeção de serviço', tipo:'Formulário', revisao:'Rev.01', responsavel:'Eng. Obra', data_emissao:'2024-04-01', proxima_revisao:'2025-04-01', status:'Vigente' },
]);
seedTable('nao_conformidades', [
  { numero:'NC-005', descricao:'Ausência de registro de inspeção em laje', origem:'Auditoria interna', grau:'Maior', responsavel:'Eng. Silva', acao_corretiva:'Implementar checklist diário de inspeção', prazo:'2025-06-10', status:'Aberta' },
  { numero:'NC-006', descricao:'Fornecedor não qualificado na lista aprovada', origem:'Auditoria interna', grau:'Menor', responsavel:'RD', acao_corretiva:'Qualificar fornecedor ou substituir', prazo:'2025-06-30', status:'Em andamento' },
  { numero:'NC-007', descricao:'Procedimento não seguido na execução de revestimento', origem:'Inspeção de obra', grau:'Crítica', responsavel:'Mestre', acao_corretiva:'Retreinamento imediato da equipe', prazo:'2025-06-20', status:'Aberta' },
]);
seedTable('auditorias', [
  { numero:'AI-2025-001', data:'2025-03-15', auditor:'Carlos Mendes', area:'Gestão de documentos', escopo:'Cláusulas 7.5 e 8.4', ncs_encontradas:1, status:'Concluída' },
  { numero:'AI-2025-002', data:'2025-05-20', auditor:'Ana Ribeiro', area:'Execução de obra', escopo:'Cláusulas 8.1 e 8.5', ncs_encontradas:2, status:'Concluída' },
  { numero:'AI-2025-003', data:'2025-07-10', auditor:'Carlos Mendes', area:'Compras e fornecedores', escopo:'Cláusula 8.4', ncs_encontradas:0, status:'Planejada' },
]);
seedTable('treinamentos', [
  { nome:'Integração ao SGQ', data:'2025-01-10', instrutor:'RD', carga_horaria:'4h', participantes:'12 funcionários', eficacia:92 },
  { nome:'Execução de revestimentos', data:'2025-02-15', instrutor:'Eng. Silva', carga_horaria:'8h', participantes:'6 pedreiros', eficacia:85 },
  { nome:'Uso de EPIs', data:'2025-03-01', instrutor:'SESMT', carga_horaria:'2h', participantes:'20 funcionários', eficacia:95 },
]);
seedTable('fornecedores', [
  { razao_social:'Concretão Ltda', cnpj:'12.345.678/0001-90', produto_servico:'Concreto usinado', avaliacao:9.0, status:'Qualificado' },
  { razao_social:'Aço Norte', cnpj:'23.456.789/0001-01', produto_servico:'Aço / ferragem', avaliacao:8.5, status:'Qualificado' },
  { razao_social:'Cal & Areia ME', cnpj:'34.567.890/0001-12', produto_servico:'Argamassa', avaliacao:6.0, status:'Em avaliação' },
]);

// ── Generic CRUD ─────────────────────────────────────────────────
function crud(table, fields) {
  const router = express.Router();
  router.get('/', (req, res) => res.json([...db[table]].reverse()));
  router.post('/', (req, res) => {
    const row = { id: db._seq[table]++, criado_em: new Date().toISOString() };
    fields.forEach(f => { if (req.body[f] !== undefined) row[f] = req.body[f]; });
    db[table].push(row);
    save();
    res.json(row);
  });
  router.put('/:id', (req, res) => {
    const idx = db[table].findIndex(r => r.id == req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'Not found' });
    fields.forEach(f => { if (req.body[f] !== undefined) db[table][idx][f] = req.body[f]; });
    save();
    res.json(db[table][idx]);
  });
  router.delete('/:id', (req, res) => {
    db[table] = db[table].filter(r => r.id != req.params.id);
    save();
    res.json({ ok: true });
  });
  return router;
}

app.use('/api/documentos', crud('documentos', ['codigo','titulo','tipo','revisao','responsavel','data_emissao','proxima_revisao','status']));
app.use('/api/ncs', crud('nao_conformidades', ['numero','descricao','origem','grau','responsavel','acao_corretiva','prazo','status']));
app.use('/api/auditorias', crud('auditorias', ['numero','data','auditor','area','escopo','ncs_encontradas','status']));
app.use('/api/treinamentos', crud('treinamentos', ['nome','data','instrutor','carga_horaria','participantes','eficacia']));
app.use('/api/fornecedores', crud('fornecedores', ['razao_social','cnpj','produto_servico','avaliacao','status']));

app.get('/api/dashboard', (req, res) => {
  const ncsAbertas = db.nao_conformidades.filter(n => n.status !== 'Fechada');
  const audsAno = db.auditorias.filter(a => (a.data||'').startsWith('2025'));
  const avgEficacia = db.treinamentos.length
    ? Math.round(db.treinamentos.reduce((s,t) => s + (Number(t.eficacia)||0), 0) / db.treinamentos.length)
    : 0;
  res.json({
    docs: { total: db.documentos.length, revisao: db.documentos.filter(d => d.status === 'Em revisão').length },
    ncs: { total: ncsAbertas.length, criticas: ncsAbertas.filter(n => n.grau === 'Crítica').length },
    auds: { total: audsAno.length, concluidas: audsAno.filter(a => a.status === 'Concluída').length },
    eficacia: avgEficacia,
  });
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`SGQ rodando em http://localhost:${PORT}`));
