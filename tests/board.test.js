import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  criarQuadro, adicionarTarefa, editarTarefa, moverTarefa, moverParaColunaVizinha, removerTarefa,
  filtrarTarefas, ordenarPorPrioridade, estatisticas, estaAtrasada, exportarJson, importarJson, validarTarefa,
} from '../js/board.js';

const AGORA = new Date('2026-12-10T12:00:00Z');

function quadroComTarefas() {
  let q = criarQuadro();
  q = adicionarTarefa(q, { titulo: 'API', prioridade: 'alta', tags: 'csharp, Backend', prazo: '2026-12-01' }, AGORA);
  q = adicionarTarefa(q, { titulo: 'Tela de login', prioridade: 'baixa', coluna: 'doing' }, AGORA);
  q = adicionarTarefa(q, { titulo: 'Deploy', prioridade: 'media', coluna: 'done' }, AGORA);
  return q;
}

test('adiciona tarefa normalizando tags e mantendo o quadro original intacto', () => {
  const vazio = criarQuadro();
  const q = adicionarTarefa(vazio, { titulo: '  Estudar  ', tags: 'JS, js, css' }, AGORA);
  assert.equal(vazio.tarefas.length, 0);
  assert.equal(q.tarefas.length, 1);
  assert.equal(q.tarefas[0].titulo, 'Estudar');
  assert.deepEqual(q.tarefas[0].tags, ['js', 'css']);
  assert.equal(q.tarefas[0].coluna, 'todo');
});

test('valida campos obrigatórios e formatos', () => {
  assert.throws(() => validarTarefa({ titulo: '   ' }), /obrigatório/);
  assert.throws(() => validarTarefa({ titulo: 'x', prioridade: 'urgente' }), /Prioridade inválida/);
  assert.throws(() => validarTarefa({ titulo: 'x', coluna: 'arquivo' }), /Coluna inválida/);
  assert.throws(() => validarTarefa({ titulo: 'x', prazo: '10/12/2026' }), /AAAA-MM-DD/);
});

test('mover para "Concluído" registra a data de conclusão e voltar limpa', () => {
  let q = quadroComTarefas();
  const id = q.tarefas[0].id;
  q = moverTarefa(q, id, 'done', null, AGORA);
  assert.equal(q.tarefas.find((t) => t.id === id).concluidaEm, AGORA.toISOString());
  q = moverTarefa(q, id, 'todo', null, AGORA);
  assert.equal(q.tarefas.find((t) => t.id === id).concluidaEm, null);
});

test('mover antes de outra tarefa respeita a ordem manual', () => {
  let q = quadroComTarefas();
  const [api, login] = q.tarefas;
  q = moverTarefa(q, api.id, 'doing', login.id, AGORA);
  const doing = q.tarefas.filter((t) => t.coluna === 'doing').map((t) => t.titulo);
  assert.deepEqual(doing, ['API', 'Tela de login']);
});

test('setas movem para a coluna vizinha e param nas bordas', () => {
  let q = quadroComTarefas();
  const id = q.tarefas[0].id;
  q = moverParaColunaVizinha(q, id, -1, AGORA);
  assert.equal(q.tarefas.find((t) => t.id === id).coluna, 'todo');
  q = moverParaColunaVizinha(q, id, +1, AGORA);
  assert.equal(q.tarefas.find((t) => t.id === id).coluna, 'doing');
});

test('editar e remover tarefa', () => {
  let q = quadroComTarefas();
  const id = q.tarefas[1].id;
  q = editarTarefa(q, id, { titulo: 'Tela de cadastro', prioridade: 'alta' }, AGORA);
  assert.equal(q.tarefas[1].titulo, 'Tela de cadastro');
  assert.equal(q.tarefas[1].prioridade, 'alta');
  q = removerTarefa(q, id);
  assert.equal(q.tarefas.length, 2);
  assert.throws(() => editarTarefa(q, id, { titulo: 'x' }), /não encontrada/);
});

test('filtra por texto (incluindo tags) e prioridade', () => {
  const { tarefas } = quadroComTarefas();
  assert.equal(filtrarTarefas(tarefas, { texto: 'backend' }).length, 1);
  assert.equal(filtrarTarefas(tarefas, { texto: 'LOGIN' }).length, 1);
  assert.equal(filtrarTarefas(tarefas, { prioridade: 'media' })[0].titulo, 'Deploy');
});

test('ordena por prioridade e depois por prazo', () => {
  const { tarefas } = quadroComTarefas();
  assert.deepEqual(ordenarPorPrioridade(tarefas).map((t) => t.prioridade), ['alta', 'media', 'baixa']);
});

test('estatísticas contam colunas, atrasadas e percentual concluído', () => {
  const s = estatisticas(quadroComTarefas(), AGORA);
  assert.equal(s.total, 3);
  assert.deepEqual(s.porColuna, { todo: 1, doing: 1, done: 1 });
  assert.equal(s.atrasadas, 1);
  assert.equal(s.percentualConcluido, 33);
});

test('tarefa concluída nunca está atrasada', () => {
  assert.equal(estaAtrasada({ prazo: '2020-01-01', coluna: 'done' }, AGORA), false);
  assert.equal(estaAtrasada({ prazo: '2020-01-01', coluna: 'todo' }, AGORA), true);
  assert.equal(estaAtrasada({ prazo: null, coluna: 'todo' }, AGORA), false);
});

test('exportar e importar preserva as tarefas e descarta as inválidas', () => {
  const q = quadroComTarefas();
  const json = JSON.parse(exportarJson(q));
  json.tarefas.push({ titulo: '' }, { titulo: 'ok', prioridade: 'xyz' });
  const { quadro, descartadas } = importarJson(JSON.stringify(json));
  assert.equal(quadro.tarefas.length, 3);
  assert.equal(descartadas, 2);
  assert.deepEqual(quadro.tarefas.map((t) => t.titulo), ['API', 'Tela de login', 'Deploy']);
});

test('importar rejeita arquivo que não é JSON de quadro', () => {
  assert.throws(() => importarJson('não é json'), /não é um JSON/);
  assert.throws(() => importarJson('{"x":1}'), /lista de tarefas/);
});
