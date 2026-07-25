/**
 * O pacote `server-only` lança na importação fora do ambiente React Server, o
 * que impediria qualquer teste de importar módulos marcados com ele. Sob teste,
 * o marcador não tem o que proteger — o bundler do Next é quem o interpreta.
 */
export {};
