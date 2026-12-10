// Regras de negócio do quadro Kanban — funções puras, sem acesso ao DOM.
// Por serem puras, podem ser testadas com `node --test` (veja tests/board.test.js).

export const COLUNAS = Object.freeze([
  { id: 'todo', titulo: 'A fazer' },
  { id: 'doing', titulo: 'Em andamento' },
  { id: 'done', titulo: 'Concluído' },
]);

export const PRIORIDADES = Object.freeze(['baixa', 'media', 'alta']);

const PESO_PRIORIDADE = { alta: 0, media: 1, baixa: 2 };

/** Cria um quadro vazio. */
export function criarQuadro() {
  return { versao: 1, tarefas: [] };
}

function gerarId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Normaliza e valida os dados de uma tarefa. Lança Error com mensagem amigável. */
export function validarTarefa(dados) {
  const titulo = String(dados?.titulo ?? '').trim();
  if (!titulo) throw new Error('O título é obrigatório.');
  if (titulo.length > 120) throw new Error('O título deve ter no máximo 120 caracteres.');

  const prioridade = dados.prioridade ?? 'media';
  if (!PRIORIDADES.includes(prioridade)) throw new Error(`Prioridade inválida: ${prioridade}`);

  const coluna = dados.coluna ?? 'todo';
  if (!COLUNAS.some((c) => c.id === coluna)) throw new Error(`Coluna inválida: ${coluna}`);

  const prazo = dados.prazo ? String(dados.prazo) : null;
  if (prazo && !/^\d{4}-\d{2}-\d{2}$/.test(prazo)) throw new Error('Prazo deve estar no formato AAAA-MM-DD.');

  const tags = [...new Set(
    (Array.isArray(dados.tags) ? dados.tags : String(dados.tags ?? '').split(','))
      .map((t) => String(t).trim().toLowerCase())
      .filter(Boolean),
  )];

  return {
    titulo,
    descricao: String(dados.descricao ?? '').trim(),
    prioridade,
    coluna,
    prazo,
    tags,
  };
}

/** Adiciona uma tarefa e retorna um NOVO quadro (imutável). */
export function adicionarTarefa(quadro, dados, agora = new Date()) {
  const valida = validarTarefa(dados);
  const tarefa = {
    id: gerarId(),
    ...valida,
    criadaEm: agora.toISOString(),
    concluidaEm: valida.coluna === 'done' ? agora.toISOString() : null,
  };
  return { ...quadro, tarefas: [...quadro.tarefas, tarefa] };
}

/** Atualiza campos de uma tarefa existente. */
export function editarTarefa(quadro, id, alteracoes, agora = new Date()) {
  const atual = quadro.tarefas.find((t) => t.id === id);
  if (!atual) throw new Error('Tarefa não encontrada.');

  const valida = validarTarefa({ ...atual, ...alteracoes });
  const atualizada = { ...atual, ...valida };
  atualizada.concluidaEm = definirConclusao(atual, valida.coluna, agora);

  return { ...quadro, tarefas: quadro.tarefas.map((t) => (t.id === id ? atualizada : t)) };
}

/** Move uma tarefa para outra coluna, opcionalmente antes de outra tarefa (para ordenação manual). */
export function moverTarefa(quadro, id, colunaDestino, antesDeId = null, agora = new Date()) {
  if (!COLUNAS.some((c) => c.id === colunaDestino)) throw new Error(`Coluna inválida: ${colunaDestino}`);

  const tarefa = quadro.tarefas.find((t) => t.id === id);
  if (!tarefa) throw new Error('Tarefa não encontrada.');

  const movida = {
    ...tarefa,
    coluna: colunaDestino,
    concluidaEm: definirConclusao(tarefa, colunaDestino, agora),
  };

  const restantes = quadro.tarefas.filter((t) => t.id !== id);
  let indice = antesDeId ? restantes.findIndex((t) => t.id === antesDeId) : -1;
  if (indice < 0) indice = restantes.length;
  restantes.splice(indice, 0, movida);

  return { ...quadro, tarefas: restantes };
}

/** Move a tarefa para a coluna anterior (-1) ou seguinte (+1). Usado pelos botões de teclado. */
export function moverParaColunaVizinha(quadro, id, direcao, agora = new Date()) {
  const tarefa = quadro.tarefas.find((t) => t.id === id);
  if (!tarefa) throw new Error('Tarefa não encontrada.');
  const i = COLUNAS.findIndex((c) => c.id === tarefa.coluna) + direcao;
  if (i < 0 || i >= COLUNAS.length) return quadro;
  return moverTarefa(quadro, id, COLUNAS[i].id, null, agora);
}

export function removerTarefa(quadro, id) {
  return { ...quadro, tarefas: quadro.tarefas.filter((t) => t.id !== id) };
}

function definirConclusao(tarefa, novaColuna, agora) {
  if (novaColuna !== 'done') return null;
  return tarefa.coluna === 'done' && tarefa.concluidaEm ? tarefa.concluidaEm : agora.toISOString();
}

/** Indica se a tarefa está atrasada (prazo vencido e ainda não concluída). */
export function estaAtrasada(tarefa, hoje = new Date()) {
  if (!tarefa.prazo || tarefa.coluna === 'done') return false;
  const dataHoje = hoje.toISOString().slice(0, 10);
  return tarefa.prazo < dataHoje;
}

/** Filtra por texto (título, descrição, tags) e por prioridade. */
export function filtrarTarefas(tarefas, { texto = '', prioridade = '' } = {}) {
  const termo = texto.trim().toLowerCase();
  return tarefas.filter((t) => {
    if (prioridade && t.prioridade !== prioridade) return false;
    if (!termo) return true;
    return (
      t.titulo.toLowerCase().includes(termo) ||
      t.descricao.toLowerCase().includes(termo) ||
      t.tags.some((tag) => tag.includes(termo))
    );
  });
}

/** Tarefas de uma coluna, mantendo a ordem manual. */
export function tarefasDaColuna(tarefas, colunaId) {
  return tarefas.filter((t) => t.coluna === colunaId);
}

/** Ordena por prioridade (alta primeiro) e depois por prazo. Não altera o array original. */
export function ordenarPorPrioridade(tarefas) {
  return [...tarefas].sort((a, b) => {
    const p = PESO_PRIORIDADE[a.prioridade] - PESO_PRIORIDADE[b.prioridade];
    if (p !== 0) return p;
    return (a.prazo ?? '9999-12-31').localeCompare(b.prazo ?? '9999-12-31');
  });
}

/** Estatísticas exibidas no topo do quadro. */
export function estatisticas(quadro, hoje = new Date()) {
  const total = quadro.tarefas.length;
  const porColuna = Object.fromEntries(COLUNAS.map((c) => [c.id, 0]));
  let atrasadas = 0;
  for (const t of quadro.tarefas) {
    porColuna[t.coluna] += 1;
    if (estaAtrasada(t, hoje)) atrasadas += 1;
  }
  const percentualConcluido = total === 0 ? 0 : Math.round((porColuna.done / total) * 100);
  return { total, porColuna, atrasadas, percentualConcluido };
}

/** Converte o quadro em JSON para exportação. */
export function exportarJson(quadro) {
  return JSON.stringify(quadro, null, 2);
}

/** Lê um JSON exportado, validando cada tarefa. Tarefas inválidas são descartadas e contadas. */
export function importarJson(texto) {
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw new Error('Arquivo inválido: não é um JSON.');
  }
  if (!dados || !Array.isArray(dados.tarefas)) throw new Error('Arquivo inválido: lista de tarefas não encontrada.');

  const ids = new Set();
  const tarefas = [];
  let descartadas = 0;
  for (const bruta of dados.tarefas) {
    try {
      const valida = validarTarefa(bruta);
      let id = typeof bruta.id === 'string' && bruta.id ? bruta.id : gerarId();
      if (ids.has(id)) id = gerarId();
      ids.add(id);
      tarefas.push({
        id,
        ...valida,
        criadaEm: bruta.criadaEm ?? new Date().toISOString(),
        concluidaEm: valida.coluna === 'done' ? bruta.concluidaEm ?? new Date().toISOString() : null,
      });
    } catch {
      descartadas += 1;
    }
  }
  return { quadro: { versao: 1, tarefas }, descartadas };
}
