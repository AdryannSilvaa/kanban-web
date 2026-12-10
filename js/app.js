// Camada de interface: liga o DOM às regras de negócio de board.js.
import {
  COLUNAS, adicionarTarefa, editarTarefa, removerTarefa, moverTarefa, moverParaColunaVizinha,
  filtrarTarefas, tarefasDaColuna, ordenarPorPrioridade, estatisticas, estaAtrasada,
  exportarJson, importarJson,
} from './board.js';
import { carregarQuadro, salvarQuadro, carregarTema, salvarTema, existeQuadroSalvo } from './storage.js';

const ROTULO_PRIORIDADE = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

const estado = {
  quadro: carregarQuadro(),
  filtro: { texto: '', prioridade: '' },
  ordenarPorPrioridade: false,
  editandoId: null,
};

const $ = (sel) => document.querySelector(sel);
const elQuadro = $('#quadro');
const dialogo = $('#dialogo-tarefa');
const form = $('#form-tarefa');
const erroForm = $('#erro-form');

function atualizar(novoQuadro) {
  estado.quadro = novoQuadro;
  salvarQuadro(novoQuadro);
  renderizar();
}

function formatarData(iso) {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

function renderizarEstatisticas() {
  const s = estatisticas(estado.quadro);
  const el = $('#estatisticas');
  el.replaceChildren();
  const itens = [
    ['Total', s.total],
    ...COLUNAS.map((c) => [c.titulo, s.porColuna[c.id]]),
    ['Atrasadas', s.atrasadas],
  ];
  for (const [rotulo, valor] of itens) {
    const span = document.createElement('span');
    span.className = 'estat';
    span.innerHTML = '<strong></strong> <small></small>';
    span.querySelector('strong').textContent = valor;
    span.querySelector('small').textContent = rotulo;
    el.append(span);
  }
  const barra = document.createElement('div');
  barra.className = 'progresso';
  barra.setAttribute('role', 'progressbar');
  barra.setAttribute('aria-valuenow', String(s.percentualConcluido));
  barra.setAttribute('aria-valuemin', '0');
  barra.setAttribute('aria-valuemax', '100');
  barra.title = `${s.percentualConcluido}% concluído`;
  barra.innerHTML = '<div></div>';
  barra.firstElementChild.style.width = `${s.percentualConcluido}%`;
  el.append(barra);
}

function criarCartao(tarefa) {
  const node = $('#tpl-cartao').content.firstElementChild.cloneNode(true);
  node.dataset.id = tarefa.id;
  node.classList.add(`prioridade-${tarefa.prioridade}`);
  if (estaAtrasada(tarefa)) node.classList.add('atrasada');

  node.querySelector('.prioridade').textContent = ROTULO_PRIORIDADE[tarefa.prioridade];
  node.querySelector('.prazo').textContent = tarefa.prazo ? `📅 ${formatarData(tarefa.prazo)}` : '';
  node.querySelector('.cartao-titulo').textContent = tarefa.titulo;
  const desc = node.querySelector('.cartao-descricao');
  desc.textContent = tarefa.descricao;
  desc.hidden = !tarefa.descricao;

  const ul = node.querySelector('.tags');
  for (const tag of tarefa.tags) {
    const li = document.createElement('li');
    li.textContent = `#${tag}`;
    ul.append(li);
  }

  const i = COLUNAS.findIndex((c) => c.id === tarefa.coluna);
  node.querySelector('[data-acao="esquerda"]').disabled = i === 0;
  node.querySelector('[data-acao="direita"]').disabled = i === COLUNAS.length - 1;
  return node;
}

function renderizarQuadro() {
  elQuadro.replaceChildren();
  let visiveis = filtrarTarefas(estado.quadro.tarefas, estado.filtro);
  if (estado.ordenarPorPrioridade) visiveis = ordenarPorPrioridade(visiveis);

  for (const coluna of COLUNAS) {
    const tarefas = tarefasDaColuna(visiveis, coluna.id);
    const sec = document.createElement('section');
    sec.className = 'coluna';
    sec.dataset.coluna = coluna.id;
    sec.setAttribute('aria-label', coluna.titulo);

    const h2 = document.createElement('h2');
    h2.textContent = `${coluna.titulo} `;
    const contador = document.createElement('span');
    contador.className = 'contador';
    contador.textContent = tarefas.length;
    h2.append(contador);

    const lista = document.createElement('div');
    lista.className = 'lista';
    if (tarefas.length === 0) {
      const vazio = document.createElement('p');
      vazio.className = 'vazio';
      vazio.textContent = 'Arraste tarefas para cá';
      lista.append(vazio);
    }
    for (const t of tarefas) lista.append(criarCartao(t));

    sec.append(h2, lista);
    elQuadro.append(sec);
  }
}

function renderizar() {
  renderizarEstatisticas();
  renderizarQuadro();
}

// ---------- Formulário ----------
function abrirFormulario(tarefa = null) {
  estado.editandoId = tarefa?.id ?? null;
  $('#titulo-dialogo').textContent = tarefa ? 'Editar tarefa' : 'Nova tarefa';
  form.reset();
  erroForm.textContent = '';
  if (tarefa) {
    form.titulo.value = tarefa.titulo;
    form.descricao.value = tarefa.descricao;
    form.prioridade.value = tarefa.prioridade;
    form.prazo.value = tarefa.prazo ?? '';
    form.tags.value = tarefa.tags.join(', ');
  }
  dialogo.showModal();
  form.titulo.focus();
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const dados = Object.fromEntries(new FormData(form));
  try {
    atualizar(estado.editandoId
      ? editarTarefa(estado.quadro, estado.editandoId, dados)
      : adicionarTarefa(estado.quadro, dados));
    dialogo.close();
  } catch (err) {
    erroForm.textContent = err.message;
  }
});

$('#btn-cancelar').addEventListener('click', () => dialogo.close());
$('#btn-nova').addEventListener('click', () => abrirFormulario());

// ---------- Ações dos cartões (delegação de eventos) ----------
elQuadro.addEventListener('click', (e) => {
  const botao = e.target.closest('button[data-acao]');
  if (!botao) return;
  const id = botao.closest('.cartao').dataset.id;
  const tarefa = estado.quadro.tarefas.find((t) => t.id === id);

  switch (botao.dataset.acao) {
    case 'editar':
      abrirFormulario(tarefa);
      break;
    case 'excluir':
      if (window.confirm(`Excluir "${tarefa.titulo}"?`)) atualizar(removerTarefa(estado.quadro, id));
      break;
    case 'esquerda':
      atualizar(moverParaColunaVizinha(estado.quadro, id, -1));
      break;
    case 'direita':
      atualizar(moverParaColunaVizinha(estado.quadro, id, +1));
      break;
    default:
  }
});

elQuadro.addEventListener('dblclick', (e) => {
  const cartao = e.target.closest('.cartao');
  if (cartao) abrirFormulario(estado.quadro.tarefas.find((t) => t.id === cartao.dataset.id));
});

// Atalhos de teclado no cartão focado: ← → movem de coluna, Enter edita, Delete exclui.
elQuadro.addEventListener('keydown', (e) => {
  const cartao = e.target.closest('.cartao');
  if (!cartao || e.target !== cartao) return;
  const id = cartao.dataset.id;
  const acoes = {
    ArrowLeft: () => atualizar(moverParaColunaVizinha(estado.quadro, id, -1)),
    ArrowRight: () => atualizar(moverParaColunaVizinha(estado.quadro, id, +1)),
    Enter: () => abrirFormulario(estado.quadro.tarefas.find((t) => t.id === id)),
    Delete: () => cartao.querySelector('[data-acao="excluir"]').click(),
  };
  if (acoes[e.key]) {
    e.preventDefault();
    acoes[e.key]();
    elQuadro.querySelector(`.cartao[data-id="${CSS.escape(id)}"]`)?.focus();
  }
});

// ---------- Arrastar e soltar ----------
let arrastandoId = null;

elQuadro.addEventListener('dragstart', (e) => {
  const cartao = e.target.closest('.cartao');
  if (!cartao) return;
  arrastandoId = cartao.dataset.id;
  cartao.classList.add('arrastando');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', arrastandoId);
});

elQuadro.addEventListener('dragend', (e) => {
  e.target.closest('.cartao')?.classList.remove('arrastando');
  elQuadro.querySelectorAll('.alvo').forEach((el) => el.classList.remove('alvo'));
  arrastandoId = null;
});

elQuadro.addEventListener('dragover', (e) => {
  const coluna = e.target.closest('.coluna');
  if (!coluna || !arrastandoId) return;
  e.preventDefault();
  elQuadro.querySelectorAll('.alvo').forEach((el) => el !== coluna && el.classList.remove('alvo'));
  coluna.classList.add('alvo');
});

elQuadro.addEventListener('drop', (e) => {
  const coluna = e.target.closest('.coluna');
  if (!coluna || !arrastandoId) return;
  e.preventDefault();
  // Solta antes do cartão que está sob o mouse (ou no fim da coluna).
  const cartaoAlvo = e.target.closest('.cartao');
  const antesDeId = cartaoAlvo && cartaoAlvo.dataset.id !== arrastandoId ? cartaoAlvo.dataset.id : null;
  atualizar(moverTarefa(estado.quadro, arrastandoId, coluna.dataset.coluna, antesDeId));
});

// ---------- Filtros ----------
$('#filtro-texto').addEventListener('input', (e) => {
  estado.filtro.texto = e.target.value;
  renderizarQuadro();
});
$('#filtro-prioridade').addEventListener('change', (e) => {
  estado.filtro.prioridade = e.target.value;
  renderizarQuadro();
});
$('#ordenar-prioridade').addEventListener('change', (e) => {
  estado.ordenarPorPrioridade = e.target.checked;
  renderizarQuadro();
});

// ---------- Exportar / importar ----------
$('#btn-exportar').addEventListener('click', () => {
  const blob = new Blob([exportarJson(estado.quadro)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), {
    href: url,
    download: `kanban-${new Date().toISOString().slice(0, 10)}.json`,
  });
  a.click();
  URL.revokeObjectURL(url);
});

$('#input-importar').addEventListener('change', async (e) => {
  const arquivo = e.target.files[0];
  if (!arquivo) return;
  try {
    const { quadro, descartadas } = importarJson(await arquivo.text());
    atualizar(quadro);
    if (descartadas) window.alert(`${descartadas} tarefa(s) inválida(s) foram ignoradas.`);
  } catch (err) {
    window.alert(err.message);
  } finally {
    e.target.value = '';
  }
});

// ---------- Tema ----------
function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  $('#btn-tema').textContent = tema === 'escuro' ? '☀️' : '🌙';
}
const temaInicial = carregarTema()
  ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro');
aplicarTema(temaInicial);
$('#btn-tema').addEventListener('click', () => {
  const novo = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro';
  aplicarTema(novo);
  salvarTema(novo);
});

// Exemplo inicial para quem abre pela primeira vez.
if (!existeQuadroSalvo()) {
  let q = estado.quadro;
  q = adicionarTarefa(q, { titulo: 'Bem-vindo ao Kanban Web 👋', descricao: 'Arraste os cartões entre as colunas ou use as setas ◀ ▶.', prioridade: 'media', tags: 'dica' });
  q = adicionarTarefa(q, { titulo: 'Criar API de estoque', prioridade: 'alta', coluna: 'doing', tags: 'csharp, api' });
  q = adicionarTarefa(q, { titulo: 'Publicar no GitHub Pages', prioridade: 'baixa', coluna: 'done', tags: 'deploy' });
  estado.quadro = q;
  salvarQuadro(q);
}

renderizar();
