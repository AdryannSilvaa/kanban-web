// Persistência no localStorage, protegida contra navegadores sem acesso ao storage (modo privado, iframes...).
import { criarQuadro, importarJson } from './board.js';

const CHAVE = 'kanban-web:quadro';
const CHAVE_TEMA = 'kanban-web:tema';

export function carregarQuadro() {
  try {
    const texto = localStorage.getItem(CHAVE);
    if (!texto) return criarQuadro();
    return importarJson(texto).quadro;
  } catch {
    return criarQuadro();
  }
}

export function salvarQuadro(quadro) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(quadro));
  } catch {
    /* sem storage: o quadro continua funcionando só em memória */
  }
}

export function carregarTema() {
  try {
    return localStorage.getItem(CHAVE_TEMA);
  } catch {
    return null;
  }
}

export function salvarTema(tema) {
  try {
    localStorage.setItem(CHAVE_TEMA, tema);
  } catch {
    /* ignora */
  }
}

/** Indica se já existe um quadro salvo (usado para mostrar o exemplo só na primeira visita). */
export function existeQuadroSalvo() {
  try {
    return localStorage.getItem(CHAVE) !== null;
  } catch {
    return true;
  }
}
